-- ==============================================================================
-- AUDITORÍA FINAL PREVENTIVA: ENDURECIMIENTO DE SERVIDOR Y SUPABASE ADVISORS
-- Proyecto: piykrpxuxfbqphpuzoal
-- ==============================================================================

-- 1. Fijar search_path en funciones auxiliares y trigger (elimina WARNs del Security Advisor)
ALTER FUNCTION public.check_active_segments_overlap()
    SET search_path = public, private, extensions, pg_temp;

ALTER FUNCTION private.clean_phone(TEXT)
    SET search_path = public, private, extensions, pg_temp;

ALTER FUNCTION private.time_to_min(TIME)
    SET search_path = public, private, extensions, pg_temp;

-- 2. Propagar cambios de nombre y teléfono a citas futuras, lista de espera y avisos
CREATE OR REPLACE FUNCTION public.yn_update_profile(
    p_token TEXT,
    p_nombre TEXT,
    p_apellidos TEXT,
    p_telefono TEXT,
    p_current_password TEXT DEFAULT '',
    p_new_password TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_tel TEXT;
    v_new_pass TEXT;
    v_cur_pass TEXT;
    v_new_hash TEXT;
    v_full_name TEXT;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Sesión no válida o caducada.');
    END IF;

    v_tel := private.clean_phone(p_telefono);
    IF trim(COALESCE(p_nombre, '')) = '' OR trim(COALESCE(p_apellidos, '')) = '' OR length(v_tel) < 9 THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Nombre, apellidos y teléfono válido son obligatorios.');
    END IF;

    IF EXISTS (SELECT 1 FROM public.profiles WHERE telefono = v_tel AND id <> v_user.id) THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Ese teléfono ya está registrado en otra cuenta.');
    END IF;

    v_new_pass := trim(COALESCE(p_new_password, ''));
    v_cur_pass := trim(COALESCE(p_current_password, ''));
    v_new_hash := v_user.password_hash;

    IF v_new_pass <> '' THEN
        IF length(v_new_pass) < 6 THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'La nueva contraseña debe tener al menos 6 caracteres.');
        END IF;
        IF v_cur_pass = '' OR extensions.crypt(v_cur_pass, v_user.password_hash) <> v_user.password_hash THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'La contraseña actual no coincide.');
        END IF;
        v_new_hash := extensions.crypt(v_new_pass, extensions.gen_salt('bf', 10));
    END IF;

    UPDATE public.profiles
    SET nombre = trim(p_nombre),
        apellidos = trim(p_apellidos),
        telefono = v_tel,
        password_hash = v_new_hash,
        updated_at = NOW()
    WHERE id = v_user.id
    RETURNING * INTO v_user;

    v_full_name := v_user.nombre || ' ' || v_user.apellidos;

    UPDATE public.reservas
    SET nombre_cliente = v_full_name,
        telefono_cliente = v_user.telefono,
        updated_at = NOW()
    WHERE usuario_id = v_user.id
      AND fecha >= CURRENT_DATE
      AND estado = 'confirmada';

    UPDATE public.lista_espera
    SET nombre = v_full_name,
        telefono = v_user.telefono,
        updated_at = NOW()
    WHERE usuario_id = v_user.id
      AND estado IN ('en_espera', 'notificado');

    UPDATE public.notificaciones
    SET telefono = v_user.telefono
    WHERE usuario_id = v_user.id
      AND leida = FALSE;

    RETURN jsonb_build_object(
        'success', TRUE,
        'message', 'Datos actualizados correctamente.',
        'user', jsonb_build_object(
            'id', v_user.id,
            'nombre', v_user.nombre,
            'apellidos', v_user.apellidos,
            'telefono', v_user.telefono,
            'rol', v_user.rol,
            'bloqueado', v_user.bloqueado,
            'bloqueadoHasta', v_user.bloqueado_hasta,
            'motivoBloqueo', COALESCE(v_user.motivo_bloqueo, ''),
            'privacidadAceptadaAt', v_user.privacidad_aceptada_at
        )
    );
END;
$$;

-- 3. Endurecer yn_create_reservation: recalcular precio, duración y tramos reales en servidor
CREATE OR REPLACE FUNCTION public.yn_create_reservation(p_token TEXT, p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_cfg public.salon_config;
    v_exc public.excepciones_horario;
    v_is_admin BOOLEAN;
    v_creada_por_admin BOOLEAN;
    v_es_bloqueo BOOLEAN;
    v_fecha DATE;
    v_hora_inicio TIME;
    v_hora_fin TIME;
    v_cita_ts TIMESTAMPTZ;
    v_start_min INT;
    v_cursor INT;
    v_srv_item JSONB;
    v_srv_row public.servicios;
    v_srv_detalle JSONB := '[]'::jsonb;
    v_tramos_activos JSONB := '[]'::jsonb;
    v_tramos_exposicion JSONB := '[]'::jsonb;
    v_precio_total NUMERIC := 0;
    v_duracion_total INT := 0;
    v_pro_id UUID;
    v_day_key TEXT;
    v_day_cfg JSONB;
    v_open_min INT;
    v_close_min INT;
    v_pausa_ini INT := NULL;
    v_pausa_fin INT := NULL;
    v_fits BOOLEAN := FALSE;
    v_exp JSONB;
    v_concurrent INT;
    v_max_exp INT;
    v_row public.reservas;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Inicia sesión para confirmar tu cita.');
    END IF;

    v_is_admin := (v_user.rol = 'admin');
    v_creada_por_admin := COALESCE((p_payload->>'creadaPorAdmin')::BOOLEAN, FALSE) AND v_is_admin;
    v_es_bloqueo := COALESCE((p_payload->>'esBloqueo')::BOOLEAN, FALSE) AND v_is_admin;

    IF NOT v_creada_por_admin AND NOT v_es_bloqueo THEN
        IF v_user.bloqueado AND (v_user.bloqueado_hasta IS NULL OR v_user.bloqueado_hasta > NOW()) THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'message', 'Tu cuenta está temporalmente restringida (' || COALESCE(v_user.motivo_bloqueo, 'inasistencia') || '). Contacta con el salón.'
            );
        END IF;
    END IF;

    SELECT * INTO v_cfg FROM public.salon_config WHERE id = 1;
    v_fecha := (p_payload->>'fecha')::DATE;
    v_hora_inicio := (p_payload->>'horaInicio')::TIME;
    v_pro_id := NULLIF(p_payload->>'profesionalId', '')::UUID;

    IF v_pro_id IS NULL THEN
        SELECT id INTO v_pro_id FROM public.profesionales WHERE activo = TRUE ORDER BY orden ASC LIMIT 1;
    END IF;

    IF NOT v_creada_por_admin AND NOT v_es_bloqueo THEN
        -- Validar fecha/hora futura en zona horaria España
        v_cita_ts := ((v_fecha::TEXT || ' ' || to_char(v_hora_inicio, 'HH24:MI:SS'))::TIMESTAMP AT TIME ZONE 'Europe/Madrid');
        IF v_cita_ts <= NOW() THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'No puedes reservar en una fecha u hora que ya ha pasado.');
        END IF;

        IF v_fecha > (CURRENT_DATE + COALESCE(v_cfg.dias_max_reserva, 60)) THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'Esa fecha supera la antelación máxima permitida.');
        END IF;

        -- Recalcular servicios, precio y tramos reales directamente desde public.servicios
        v_start_min := private.time_to_min(v_hora_inicio);
        v_cursor := v_start_min;

        FOR v_srv_item IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'serviciosDetalle', '[]'::jsonb))
        LOOP
            SELECT * INTO v_srv_row
            FROM public.servicios
            WHERE id = COALESCE(v_srv_item->>'id', '')
              AND activo = TRUE;

            IF NOT FOUND THEN
                RETURN jsonb_build_object('success', FALSE, 'message', 'Uno de los tratamientos seleccionados ya no está disponible.');
            END IF;

            v_srv_detalle := v_srv_detalle || jsonb_build_object(
                'id', v_srv_row.id,
                'nombre', v_srv_row.nombre,
                'precio', v_srv_row.precio,
                'imagenUrl', v_srv_row.imagen_url,
                'duracionAplicacion', v_srv_row.duracion_aplicacion,
                'duracionExposicion', v_srv_row.duracion_exposicion,
                'duracionAcabado', v_srv_row.duracion_acabado
            );
            v_precio_total := v_precio_total + v_srv_row.precio;

            IF v_srv_row.duracion_aplicacion > 0 THEN
                v_tramos_activos := v_tramos_activos || jsonb_build_object(
                    'startMin', v_cursor,
                    'endMin', v_cursor + v_srv_row.duracion_aplicacion,
                    'tipo', 'aplicacion'
                );
                v_cursor := v_cursor + v_srv_row.duracion_aplicacion;
            END IF;

            IF v_srv_row.duracion_exposicion > 0 THEN
                v_tramos_exposicion := v_tramos_exposicion || jsonb_build_object(
                    'startMin', v_cursor,
                    'endMin', v_cursor + v_srv_row.duracion_exposicion,
                    'tipo', 'exposicion',
                    'servicioId', v_srv_row.id,
                    'servicioNombre', v_srv_row.nombre
                );
                v_cursor := v_cursor + v_srv_row.duracion_exposicion;
            END IF;

            IF v_srv_row.duracion_acabado > 0 THEN
                v_tramos_activos := v_tramos_activos || jsonb_build_object(
                    'startMin', v_cursor,
                    'endMin', v_cursor + v_srv_row.duracion_acabado,
                    'tipo', 'acabado'
                );
                v_cursor := v_cursor + v_srv_row.duracion_acabado;
            END IF;
        END LOOP;

        v_duracion_total := v_cursor - v_start_min;
        IF v_duracion_total <= 0 THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'Debes seleccionar al menos un tratamiento activo.');
        END IF;
        v_hora_fin := make_time(v_cursor / 60, v_cursor % 60, 0);

        -- Comprobar horario de apertura del salón para ese día
        SELECT * INTO v_exc FROM public.excepciones_horario WHERE fecha = v_fecha;
        IF FOUND THEN
            IF NOT v_exc.abierto THEN
                RETURN jsonb_build_object('success', FALSE, 'message', 'El salón permanece cerrado en esa fecha.');
            END IF;
            v_open_min := private.time_to_min(COALESCE(v_exc.hora_apertura, '09:30'::TIME));
            v_close_min := private.time_to_min(COALESCE(v_exc.hora_cierre, '20:00'::TIME));
            IF v_exc.pausa_inicio IS NOT NULL AND v_exc.pausa_fin IS NOT NULL THEN
                v_pausa_ini := private.time_to_min(v_exc.pausa_inicio);
                v_pausa_fin := private.time_to_min(v_exc.pausa_fin);
            END IF;
        ELSE
            v_day_key := EXTRACT(DOW FROM v_fecha)::INT::TEXT;
            v_day_cfg := v_cfg.horarios_semanales -> v_day_key;
            IF NOT COALESCE((v_day_cfg->>'abierto')::BOOLEAN, FALSE) THEN
                RETURN jsonb_build_object('success', FALSE, 'message', 'El salón permanece cerrado ese día de la semana.');
            END IF;
            v_open_min := private.time_to_min((v_day_cfg->>'apertura')::TIME);
            v_close_min := private.time_to_min((v_day_cfg->>'cierre')::TIME);
            IF (v_day_cfg->>'pausaInicio') IS NOT NULL AND (v_day_cfg->>'pausaInicio') <> '' AND
               (v_day_cfg->>'pausaFin') IS NOT NULL AND (v_day_cfg->>'pausaFin') <> '' THEN
                v_pausa_ini := private.time_to_min((v_day_cfg->>'pausaInicio')::TIME);
                v_pausa_fin := private.time_to_min((v_day_cfg->>'pausaFin')::TIME);
            END IF;
        END IF;

        IF v_pausa_ini IS NOT NULL AND v_pausa_fin IS NOT NULL AND v_pausa_fin > v_pausa_ini THEN
            v_fits := (v_start_min >= v_open_min AND v_cursor <= v_pausa_ini) OR
                      (v_start_min >= v_pausa_fin AND v_cursor <= v_close_min);
        ELSE
            v_fits := (v_start_min >= v_open_min AND v_cursor <= v_close_min);
        END IF;

        IF NOT v_fits THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'La cita completa no cabe dentro del horario de apertura.');
        END IF;

        -- Comprobar aforo máximo simultáneo en exposición
        v_max_exp := COALESCE(v_cfg.max_simultaneas_exposicion, 3);
        FOR v_exp IN SELECT * FROM jsonb_array_elements(v_tramos_exposicion)
        LOOP
            SELECT 1 + count(*)
            INTO v_concurrent
            FROM public.reservas r
            WHERE r.fecha = v_fecha
              AND r.estado IN ('confirmada', 'bloqueada')
              AND (v_pro_id IS NULL OR r.profesional_id IS NULL OR r.profesional_id = v_pro_id)
              AND EXISTS (
                  SELECT 1 FROM jsonb_array_elements(COALESCE(r.tramos_exposicion, '[]'::jsonb)) ex_exp
                  WHERE (v_exp->>'startMin')::INT < (ex_exp->>'endMin')::INT
                    AND (ex_exp->>'startMin')::INT < (v_exp->>'endMin')::INT
              );
            IF v_concurrent > v_max_exp THEN
                RETURN jsonb_build_object('success', FALSE, 'message', 'Se ha alcanzado el máximo de clientas en exposición para esa hora.');
            END IF;
        END LOOP;
    ELSE
        -- Alta manual o bloqueo desde administradora
        v_hora_fin := (p_payload->>'horaFin')::TIME;
        v_srv_detalle := COALESCE(p_payload->'serviciosDetalle', '[]'::jsonb);
        v_tramos_activos := COALESCE(p_payload->'tramosActivos', '[]'::jsonb);
        v_tramos_exposicion := COALESCE(p_payload->'tramosExposicion', '[]'::jsonb);
        v_duracion_total := GREATEST(5, COALESCE((p_payload->>'duracionTotal')::INT, 30));
        v_precio_total := GREATEST(0, COALESCE((p_payload->>'precioTotal')::NUMERIC, 0));
    END IF;

    INSERT INTO public.reservas (
        usuario_id,
        profesional_id,
        es_no_registrado,
        nombre_cliente,
        telefono_cliente,
        es_bloqueo,
        motivo_bloqueo,
        fecha,
        hora_inicio,
        hora_fin,
        servicios_detalle,
        tramos_activos,
        tramos_exposicion,
        duracion_total,
        precio_total,
        estado,
        notas,
        creada_por_admin
    )
    VALUES (
        CASE WHEN v_es_bloqueo THEN NULL WHEN v_creada_por_admin THEN NULLIF(p_payload->>'usuarioId', '')::UUID ELSE v_user.id END,
        v_pro_id,
        CASE WHEN v_creada_por_admin THEN COALESCE((p_payload->>'esNoRegistrado')::BOOLEAN, TRUE) ELSE FALSE END,
        CASE
            WHEN v_es_bloqueo THEN COALESCE(NULLIF(p_payload->>'motivoBloqueo', ''), 'Franja bloqueada')
            WHEN v_creada_por_admin THEN COALESCE(p_payload->>'nombreCliente', v_user.nombre || ' ' || v_user.apellidos)
            ELSE v_user.nombre || ' ' || v_user.apellidos
        END,
        CASE
            WHEN v_es_bloqueo THEN ''
            WHEN v_creada_por_admin THEN private.clean_phone(p_payload->>'telefonoCliente')
            ELSE v_user.telefono
        END,
        v_es_bloqueo,
        COALESCE(p_payload->>'motivoBloqueo', ''),
        v_fecha,
        v_hora_inicio,
        v_hora_fin,
        v_srv_detalle,
        v_tramos_activos,
        v_tramos_exposicion,
        v_duracion_total,
        v_precio_total,
        CASE WHEN v_es_bloqueo THEN 'bloqueada' ELSE 'confirmada' END,
        COALESCE(p_payload->>'notas', ''),
        v_creada_por_admin
    )
    RETURNING * INTO v_row;

    RETURN jsonb_build_object('success', TRUE, 'id', v_row.id);
EXCEPTION
    WHEN OTHERS THEN
        RETURN jsonb_build_object('success', FALSE, 'message', SQLERRM);
END;
$$;

-- 4. Control de visibilidad de valoración manual en cabecera
ALTER TABLE public.salon_config
    ADD COLUMN IF NOT EXISTS mostrar_valoracion BOOLEAN NOT NULL DEFAULT TRUE;

CREATE OR REPLACE FUNCTION public.yn_admin_save_config(p_token TEXT, p_cfg JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
BEGIN
    PERFORM private.require_admin(p_token);

    UPDATE public.salon_config
    SET nombre_salon = COALESCE(NULLIF(p_cfg->>'nombreSalon', ''), nombre_salon),
        subtitulo = COALESCE(p_cfg->>'subtitulo', subtitulo),
        direccion = COALESCE(p_cfg->>'direccion', direccion),
        google_maps_url = COALESCE(p_cfg->>'googleMapsUrl', google_maps_url),
        telefono = COALESCE(p_cfg->>'telefono', telefono),
        valoracion = COALESCE((p_cfg->>'valoracion')::NUMERIC, valoracion),
        num_resenas = COALESCE((p_cfg->>'numResenas')::INT, num_resenas),
        mostrar_valoracion = COALESCE((p_cfg->>'mostrarValoracion')::BOOLEAN, mostrar_valoracion),
        aviso_especial = COALESCE(p_cfg->>'avisoEspecial', ''),
        intervalo_minutos = COALESCE((p_cfg->>'intervaloMinutos')::INT, intervalo_minutos),
        max_simultaneas_exposicion = COALESCE((p_cfg->>'maxSimultaneasExposicion')::INT, max_simultaneas_exposicion),
        horarios_semanales = COALESCE(p_cfg->'horariosSemanales', horarios_semanales),
        foto_salon_url = COALESCE(NULLIF(p_cfg->>'fotoSalonUrl', ''), foto_salon_url),
        tema_visual = COALESCE(NULLIF(p_cfg->>'temaVisual', ''), tema_visual),
        descripcion_salon = COALESCE(p_cfg->>'descripcionSalon', descripcion_salon),
        email_contacto = COALESCE(p_cfg->>'emailContacto', email_contacto),
        instagram_url = COALESCE(p_cfg->>'instagramUrl', instagram_url),
        whatsapp_numero = COALESCE(p_cfg->>'whatsappNumero', whatsapp_numero),
        texto_footer = COALESCE(p_cfg->>'textoFooter', texto_footer),
        horas_antelacion_cancelacion = GREATEST(0, COALESCE((p_cfg->>'horasAntelacionCancelacion')::INT, horas_antelacion_cancelacion)),
        dias_max_reserva = GREATEST(7, COALESCE((p_cfg->>'diasMaxReserva')::INT, dias_max_reserva)),
        datos_legales = COALESCE(p_cfg->'datosLegales', datos_legales),
        updated_at = NOW()
    WHERE id = 1;

    RETURN jsonb_build_object('success', TRUE);
END;
$$;
