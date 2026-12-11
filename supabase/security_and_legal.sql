-- ==============================================================================
-- MIGRACIÓN DE SEGURIDAD, LEGALIDAD (ESPAÑA) Y CMS: YADIRA NATURE
-- Proyecto: piykrpxuxfbqphpuzoal
-- 1. Esquema privado para sesiones y control anti-fuerza bruta
-- 2. Contraseñas cifradas con bcrypt (pgcrypto)
-- 3. RLS cerrado por defecto (cero fuga de datos personales vía REST anon)
-- 4. Funciones RPC validadas en servidor con search_path seguro
-- 5. Campos legales LSSI-CE / RGPD / LOPDGDD y personalización CMS
-- ==============================================================================

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

-- 1. Tablas privadas (no expuestas a Data API REST)
CREATE TABLE IF NOT EXISTS private.user_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_yn_private_sessions_user ON private.user_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_yn_private_sessions_expires ON private.user_sessions(expires_at);

CREATE TABLE IF NOT EXISTS private.login_attempts (
    telefono TEXT PRIMARY KEY,
    failed_count INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

REVOKE ALL ON ALL TABLES IN SCHEMA private FROM PUBLIC, anon, authenticated;

-- 2. Ampliar columnas en tablas públicas
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS privacidad_aceptada_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS version_legal_aceptada TEXT DEFAULT '1.0';

-- Actualizar consentimiento inicial para cuentas existentes (solo marca de versión)
UPDATE public.profiles
SET privacidad_aceptada_at = COALESCE(privacidad_aceptada_at, created_at),
    version_legal_aceptada = COALESCE(version_legal_aceptada, '1.0')
WHERE privacidad_aceptada_at IS NULL;

-- Permitir estado 'no_asistida' en reservas
ALTER TABLE public.reservas DROP CONSTRAINT IF EXISTS reservas_estado_check;
ALTER TABLE public.reservas
    ADD CONSTRAINT reservas_estado_check
    CHECK (estado IN ('confirmada', 'cancelada', 'completada', 'bloqueada', 'no_asistida'));

-- Ampliar salon_config con CMS completo, apariencia, reglas y datos legales España
ALTER TABLE public.salon_config
    ADD COLUMN IF NOT EXISTS foto_salon_url TEXT NOT NULL DEFAULT '/images/salon-avatar.jpg',
    ADD COLUMN IF NOT EXISTS tema_visual TEXT NOT NULL DEFAULT 'olivo',
    ADD COLUMN IF NOT EXISTS descripcion_salon TEXT NOT NULL DEFAULT 'Peluquería natural, orgánica y vegana en Vilamarxant. Coloración sin amoníaco, barros, tratamientos botánicos y cuidado respetuoso del cabello.',
    ADD COLUMN IF NOT EXISTS email_contacto TEXT NOT NULL DEFAULT 'hola@yadiranature.es',
    ADD COLUMN IF NOT EXISTS instagram_url TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS whatsapp_numero TEXT NOT NULL DEFAULT '656423857',
    ADD COLUMN IF NOT EXISTS texto_footer TEXT NOT NULL DEFAULT 'Peluquería Natural y Vegana · Cuidado capilar respetuoso en Vilamarxant',
    ADD COLUMN IF NOT EXISTS horas_antelacion_cancelacion INT NOT NULL DEFAULT 12,
    ADD COLUMN IF NOT EXISTS dias_max_reserva INT NOT NULL DEFAULT 60,
    ADD COLUMN IF NOT EXISTS datos_legales JSONB NOT NULL DEFAULT '{
      "titular": "Yadira Esteve · Yadira Nature",
      "nif": "Pendiente de completar en Panel Yadira",
      "domicilio": "C. Ausiàs March, 10, 46191 Vilamarxant, Valencia",
      "emailRgpd": "hola@yadiranature.es",
      "telefonoLegal": "656 42 38 57",
      "registro": "Actividad profesional en España",
      "condicionesReserva": "Las citas pueden cancelarse o modificarse desde tu área personal con la antelación mínima configurada por el salón. En caso de no asistencia reiterada sin aviso previo, el salón podrá restringir temporalmente la reserva online."
    }'::jsonb;

-- 3. Migrar contraseñas existentes a bcrypt (salt cost 10)
UPDATE public.profiles
SET password_hash = extensions.crypt(password_hash, extensions.gen_salt('bf', 10)),
    updated_at = NOW()
WHERE password_hash IS NOT NULL
  AND password_hash NOT LIKE '$2%';

-- 4. Cerrar políticas RLS y permisos directos de REST API
DO $$
DECLARE
    pol RECORD;
BEGIN
    FOR pol IN
        SELECT schemaname, tablename, policyname
        FROM pg_policies
        WHERE schemaname = 'public'
          AND tablename IN (
            'profiles', 'profesionales', 'servicios', 'salon_config',
            'excepciones_horario', 'reservas', 'lista_espera', 'notificaciones'
          )
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
END $$;

REVOKE ALL ON TABLE
    public.profiles,
    public.profesionales,
    public.servicios,
    public.salon_config,
    public.excepciones_horario,
    public.reservas,
    public.lista_espera,
    public.notificaciones
FROM PUBLIC, anon, authenticated;

-- Permitir SELECT público ÚNICAMENTE en tablas de catálogo/configuración no personales
GRANT SELECT ON TABLE
    public.servicios,
    public.profesionales,
    public.salon_config,
    public.excepciones_horario
TO anon, authenticated;

CREATE POLICY yn_public_read_servicios ON public.servicios FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY yn_public_read_profesionales ON public.profesionales FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY yn_public_read_salon_config ON public.salon_config FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY yn_public_read_excepciones ON public.excepciones_horario FOR SELECT TO anon, authenticated USING (true);

-- 5. Funciones auxiliares privadas
CREATE OR REPLACE FUNCTION private.clean_phone(p_tel TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT regexp_replace(COALESCE(p_tel, ''), '\D', '', 'g');
$$;

CREATE OR REPLACE FUNCTION private.resolve_session_user(p_token TEXT)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_hash TEXT;
    v_user public.profiles;
BEGIN
    IF p_token IS NULL OR length(trim(p_token)) < 20 THEN
        RETURN NULL;
    END IF;

    v_hash := encode(extensions.digest(trim(p_token), 'sha256'), 'hex');

    -- Limpiar sesiones expiradas oportunamente
    DELETE FROM private.user_sessions WHERE expires_at <= NOW();

    SELECT p.*
    INTO v_user
    FROM private.user_sessions s
    JOIN public.profiles p ON p.id = s.user_id
    WHERE s.token_hash = v_hash
      AND s.expires_at > NOW()
    LIMIT 1;

    RETURN v_user;
END;
$$;

CREATE OR REPLACE FUNCTION private.require_admin(p_token TEXT)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL OR v_user.rol <> 'admin' THEN
        RAISE EXCEPTION 'Acceso denegado: se requieren permisos de administradora.';
    END IF;
    RETURN v_user;
END;
$$;

CREATE OR REPLACE FUNCTION private.time_to_min(p_t TIME)
RETURNS INT
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT (EXTRACT(HOUR FROM p_t)::INT * 60) + EXTRACT(MINUTE FROM p_t)::INT;
$$;

CREATE OR REPLACE FUNCTION private.notify_waitlist_for_date(p_fecha DATE)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_cfg public.salon_config;
    v_exc public.excepciones_horario;
    v_day_key TEXT;
    v_day_cfg JSONB;
    v_abierto BOOLEAN;
    v_open_min INT;
    v_close_min INT;
    v_pausa_ini INT := NULL;
    v_pausa_fin INT := NULL;
    v_step INT;
    v_wl RECORD;
    v_pro RECORD;
    v_srv JSONB;
    v_cursor INT;
    v_start INT;
    v_dur_app INT;
    v_dur_exp INT;
    v_dur_aca INT;
    v_active_segs JSONB;
    v_fits BOOLEAN;
    v_found_slot TEXT;
    v_found_end TEXT;
    v_res RECORD;
    v_seg JSONB;
    v_ex_seg JSONB;
    v_conflict BOOLEAN;
BEGIN
    SELECT * INTO v_cfg FROM public.salon_config WHERE id = 1;
    IF NOT FOUND THEN RETURN; END IF;
    v_step := GREATEST(5, COALESCE(v_cfg.intervalo_minutos, 15));

    SELECT * INTO v_exc FROM public.excepciones_horario WHERE fecha = p_fecha;
    IF FOUND THEN
        IF NOT v_exc.abierto THEN RETURN; END IF;
        v_open_min := private.time_to_min(COALESCE(v_exc.hora_apertura, '09:30'::TIME));
        v_close_min := private.time_to_min(COALESCE(v_exc.hora_cierre, '20:00'::TIME));
        IF v_exc.pausa_inicio IS NOT NULL AND v_exc.pausa_fin IS NOT NULL THEN
            v_pausa_ini := private.time_to_min(v_exc.pausa_inicio);
            v_pausa_fin := private.time_to_min(v_exc.pausa_fin);
        END IF;
    ELSE
        v_day_key := EXTRACT(DOW FROM p_fecha)::INT::TEXT;
        v_day_cfg := v_cfg.horarios_semanales -> v_day_key;
        v_abierto := COALESCE((v_day_cfg->>'abierto')::BOOLEAN, FALSE);
        IF NOT v_abierto THEN RETURN; END IF;
        v_open_min := private.time_to_min((v_day_cfg->>'apertura')::TIME);
        v_close_min := private.time_to_min((v_day_cfg->>'cierre')::TIME);
        IF (v_day_cfg->>'pausaInicio') IS NOT NULL AND (v_day_cfg->>'pausaInicio') <> '' AND
           (v_day_cfg->>'pausaFin') IS NOT NULL AND (v_day_cfg->>'pausaFin') <> '' THEN
            v_pausa_ini := private.time_to_min((v_day_cfg->>'pausaInicio')::TIME);
            v_pausa_fin := private.time_to_min((v_day_cfg->>'pausaFin')::TIME);
        END IF;
    END IF;

    IF v_close_min <= v_open_min THEN RETURN; END IF;

    FOR v_wl IN
        SELECT * FROM public.lista_espera
        WHERE fecha = p_fecha AND estado = 'en_espera'
        ORDER BY created_at ASC
    LOOP
        v_found_slot := NULL;

        FOR v_pro IN
            SELECT id FROM public.profesionales WHERE activo = TRUE ORDER BY orden ASC
        LOOP
            FOR v_start IN
                SELECT DISTINCT cand_min
                FROM (
                    SELECT generate_series(v_open_min, v_close_min - 1, v_step) AS cand_min
                    UNION
                    SELECT (seg->>'startMin')::INT AS cand_min
                    FROM public.reservas r,
                         jsonb_array_elements(COALESCE(r.tramos_exposicion, '[]'::jsonb)) AS seg
                    WHERE r.fecha = p_fecha
                      AND r.estado IN ('confirmada', 'bloqueada')
                      AND (r.profesional_id IS NULL OR r.profesional_id = v_pro.id)
                    UNION
                    SELECT (seg->>'endMin')::INT AS cand_min
                    FROM public.reservas r,
                         jsonb_array_elements(COALESCE(r.tramos_activos, '[]'::jsonb)) AS seg
                    WHERE r.fecha = p_fecha
                      AND r.estado IN ('confirmada', 'bloqueada')
                      AND (r.profesional_id IS NULL OR r.profesional_id = v_pro.id)
                ) all_cands
                WHERE cand_min >= v_open_min AND cand_min < v_close_min
                ORDER BY cand_min ASC
            LOOP
                -- Preferencia horaria
                IF (v_wl.preferencia_horaria = 'manana' AND v_start >= 840) OR
                   (v_wl.preferencia_horaria = 'tarde' AND v_start < 840) THEN
                    CONTINUE;
                END IF;

                -- Construir tramos activos del candidato
                v_cursor := v_start;
                v_active_segs := '[]'::jsonb;
                FOR v_srv IN SELECT * FROM jsonb_array_elements(COALESCE(v_wl.servicios_detalle, '[]'::jsonb))
                LOOP
                    v_dur_app := GREATEST(0, COALESCE((v_srv->>'duracionAplicacion')::INT, (v_srv->>'duracion_aplicacion')::INT, 0));
                    v_dur_exp := GREATEST(0, COALESCE((v_srv->>'duracionExposicion')::INT, (v_srv->>'duracion_exposicion')::INT, 0));
                    v_dur_aca := GREATEST(0, COALESCE((v_srv->>'duracionAcabado')::INT, (v_srv->>'duracion_acabado')::INT, 0));

                    IF v_dur_app > 0 THEN
                        v_active_segs := v_active_segs || jsonb_build_object('startMin', v_cursor, 'endMin', v_cursor + v_dur_app);
                        v_cursor := v_cursor + v_dur_app;
                    END IF;
                    v_cursor := v_cursor + v_dur_exp;
                    IF v_dur_aca > 0 THEN
                        v_active_segs := v_active_segs || jsonb_build_object('startMin', v_cursor, 'endMin', v_cursor + v_dur_aca);
                        v_cursor := v_cursor + v_dur_aca;
                    END IF;
                END LOOP;

                -- Comprobar que cabe en ventana continua
                IF v_pausa_ini IS NOT NULL AND v_pausa_fin IS NOT NULL AND v_pausa_fin > v_pausa_ini THEN
                    v_fits := (v_start >= v_open_min AND v_cursor <= v_pausa_ini) OR (v_start >= v_pausa_fin AND v_cursor <= v_close_min);
                ELSE
                    v_fits := (v_start >= v_open_min AND v_cursor <= v_close_min);
                END IF;

                IF v_fits AND v_cursor > v_start THEN
                    v_conflict := FALSE;
                    FOR v_res IN
                        SELECT tramos_activos FROM public.reservas
                        WHERE fecha = p_fecha
                          AND estado IN ('confirmada', 'bloqueada')
                          AND (profesional_id IS NULL OR profesional_id = v_pro.id)
                    LOOP
                        FOR v_seg IN SELECT * FROM jsonb_array_elements(v_active_segs)
                        LOOP
                            FOR v_ex_seg IN SELECT * FROM jsonb_array_elements(COALESCE(v_res.tramos_activos, '[]'::jsonb))
                            LOOP
                                IF (v_seg->>'startMin')::INT < (v_ex_seg->>'endMin')::INT AND
                                   (v_ex_seg->>'startMin')::INT < (v_seg->>'endMin')::INT THEN
                                    v_conflict := TRUE;
                                    EXIT;
                                END IF;
                            END LOOP;
                            IF v_conflict THEN EXIT; END IF;
                        END LOOP;
                        IF v_conflict THEN EXIT; END IF;
                    END LOOP;

                    IF NOT v_conflict THEN
                        v_found_slot := lpad((v_start / 60)::TEXT, 2, '0') || ':' || lpad((v_start % 60)::TEXT, 2, '0');
                        v_found_end := lpad((v_cursor / 60)::TEXT, 2, '0') || ':' || lpad((v_cursor % 60)::TEXT, 2, '0');
                        EXIT;
                    END IF;
                END IF;
            END LOOP;

            IF v_found_slot IS NOT NULL THEN EXIT; END IF;
        END LOOP;

        IF v_found_slot IS NOT NULL THEN
            INSERT INTO public.notificaciones (usuario_id, telefono, titulo, mensaje, leida, tipo, datos)
            VALUES (
                v_wl.usuario_id,
                v_wl.telefono,
                'Hueco disponible en Yadira Nature',
                'Se ha liberado un hueco el ' || to_char(p_fecha, 'DD/MM/YYYY') || ' a las ' || v_found_slot || ' para tu tratamiento.',
                FALSE,
                'hueco_libre',
                jsonb_build_object(
                    'fecha', p_fecha::TEXT,
                    'horaInicio', v_found_slot,
                    'horaFin', v_found_end,
                    'serviciosDetalle', v_wl.servicios_detalle,
                    'waitlistId', v_wl.id
                )
            );

            UPDATE public.lista_espera
            SET estado = 'notificado',
                notificado_at = NOW(),
                hueco_liberado = jsonb_build_object('fecha', p_fecha::TEXT, 'horaInicio', v_found_slot),
                updated_at = NOW()
            WHERE id = v_wl.id;
        END IF;
    END LOOP;
END;
$$;

-- ==============================================================================
-- 6. FUNCIONES RPC PÚBLICAS (API SEGURA)
-- ==============================================================================

-- Disponibilidad anónima: solo devuelve tramos ocupados sin ningún dato personal
CREATE OR REPLACE FUNCTION public.yn_get_public_availability(
    p_fecha_desde DATE DEFAULT CURRENT_DATE,
    p_fecha_hasta DATE DEFAULT (CURRENT_DATE + 90)
)
RETURNS TABLE (
    id UUID,
    profesional_id UUID,
    fecha DATE,
    hora_inicio TIME,
    hora_fin TIME,
    tramos_activos JSONB,
    tramos_exposicion JSONB,
    estado TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
    SELECT
        r.id,
        r.profesional_id,
        r.fecha,
        r.hora_inicio,
        r.hora_fin,
        r.tramos_activos,
        r.tramos_exposicion,
        r.estado
    FROM public.reservas r
    WHERE r.estado IN ('confirmada', 'bloqueada')
      AND r.fecha BETWEEN COALESCE(p_fecha_desde, CURRENT_DATE) AND COALESCE(p_fecha_hasta, CURRENT_DATE + 90)
    ORDER BY r.fecha ASC, r.hora_inicio ASC;
$$;

-- Inicio de sesión con protección anti-fuerza bruta y tokens SHA-256
CREATE OR REPLACE FUNCTION public.yn_login(p_telefono TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_tel TEXT;
    v_pass TEXT;
    v_attempt private.login_attempts;
    v_user public.profiles;
    v_raw_token TEXT;
    v_token_hash TEXT;
BEGIN
    v_tel := private.clean_phone(p_telefono);
    v_pass := trim(COALESCE(p_password, ''));

    IF length(v_tel) < 9 OR v_pass = '' THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Introduce tu teléfono y tu contraseña.');
    END IF;

    SELECT * INTO v_attempt FROM private.login_attempts WHERE telefono = v_tel;
    IF FOUND AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > NOW() THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Demasiados intentos fallidos. Espera 15 minutos antes de volver a intentarlo.'
        );
    END IF;

    SELECT * INTO v_user FROM public.profiles WHERE telefono = v_tel LIMIT 1;

    IF v_user.id IS NULL OR v_user.password_hash IS NULL OR
       extensions.crypt(v_pass, v_user.password_hash) <> v_user.password_hash THEN
        INSERT INTO private.login_attempts (telefono, failed_count, locked_until, updated_at)
        VALUES (v_tel, 1, NULL, NOW())
        ON CONFLICT (telefono) DO UPDATE
        SET failed_count = CASE
                WHEN private.login_attempts.locked_until IS NOT NULL AND private.login_attempts.locked_until <= NOW() THEN 1
                ELSE private.login_attempts.failed_count + 1
            END,
            locked_until = CASE
                WHEN (CASE
                    WHEN private.login_attempts.locked_until IS NOT NULL AND private.login_attempts.locked_until <= NOW() THEN 1
                    ELSE private.login_attempts.failed_count + 1
                END) >= 8 THEN NOW() + INTERVAL '15 minutes'
                ELSE NULL
            END,
            updated_at = NOW();

        RETURN jsonb_build_object('success', FALSE, 'message', 'Teléfono o contraseña incorrectos.');
    END IF;

    DELETE FROM private.login_attempts WHERE telefono = v_tel;

    v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');

    INSERT INTO private.user_sessions (token_hash, user_id, expires_at)
    VALUES (v_token_hash, v_user.id, NOW() + INTERVAL '30 days');

    RETURN jsonb_build_object(
        'success', TRUE,
        'token', v_raw_token,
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

-- Registro con consentimiento expreso RGPD obligatorio y bcrypt
CREATE OR REPLACE FUNCTION public.yn_register(
    p_nombre TEXT,
    p_apellidos TEXT,
    p_telefono TEXT,
    p_password TEXT,
    p_acepta_privacidad BOOLEAN DEFAULT FALSE,
    p_version_legal TEXT DEFAULT '1.0'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_tel TEXT;
    v_pass TEXT;
    v_user public.profiles;
    v_raw_token TEXT;
    v_token_hash TEXT;
BEGIN
    IF NOT COALESCE(p_acepta_privacidad, FALSE) THEN
        RETURN jsonb_build_object(
            'success', FALSE,
            'message', 'Debes aceptar la Política de Privacidad y Condiciones de Reserva para registrarte.'
        );
    END IF;

    v_tel := private.clean_phone(p_telefono);
    v_pass := trim(COALESCE(p_password, ''));

    IF trim(COALESCE(p_nombre, '')) = '' OR trim(COALESCE(p_apellidos, '')) = '' OR length(v_tel) < 9 THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Completa nombre, apellidos y un teléfono válido.');
    END IF;

    IF length(v_pass) < 6 THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'La contraseña debe tener al menos 6 caracteres.');
    END IF;

    IF EXISTS (SELECT 1 FROM public.profiles WHERE telefono = v_tel) THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Ya existe una cuenta registrada con ese teléfono.');
    END IF;

    INSERT INTO public.profiles (
        nombre, apellidos, telefono, rol, password_hash,
        privacidad_aceptada_at, version_legal_aceptada
    )
    VALUES (
        trim(p_nombre),
        trim(p_apellidos),
        v_tel,
        'cliente',
        extensions.crypt(v_pass, extensions.gen_salt('bf', 10)),
        NOW(),
        COALESCE(NULLIF(trim(p_version_legal), ''), '1.0')
    )
    RETURNING * INTO v_user;

    v_raw_token := encode(extensions.gen_random_bytes(32), 'hex');
    v_token_hash := encode(extensions.digest(v_raw_token, 'sha256'), 'hex');
    INSERT INTO private.user_sessions (token_hash, user_id, expires_at)
    VALUES (v_token_hash, v_user.id, NOW() + INTERVAL '30 days');

    RETURN jsonb_build_object(
        'success', TRUE,
        'token', v_raw_token,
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

CREATE OR REPLACE FUNCTION public.yn_logout(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
BEGIN
    IF p_token IS NOT NULL AND trim(p_token) <> '' THEN
        DELETE FROM private.user_sessions
        WHERE token_hash = encode(extensions.digest(trim(p_token), 'sha256'), 'hex');
    END IF;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_get_session(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('valid', FALSE);
    END IF;

    -- Desbloquear automáticamente si caducó
    IF v_user.bloqueado AND v_user.bloqueado_hasta IS NOT NULL AND v_user.bloqueado_hasta <= NOW() THEN
        UPDATE public.profiles
        SET bloqueado = FALSE, bloqueado_hasta = NULL, motivo_bloqueo = NULL
        WHERE id = v_user.id;
        v_user.bloqueado := FALSE;
        v_user.bloqueado_hasta := NULL;
        v_user.motivo_bloqueo := NULL;
    END IF;

    RETURN jsonb_build_object(
        'valid', TRUE,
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

-- RGPD Derecho de Acceso y Portabilidad
CREATE OR REPLACE FUNCTION public.yn_export_my_data(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_citas JSONB;
    v_espera JSONB;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Sesión no válida.');
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'fecha', fecha,
        'horaInicio', to_char(hora_inicio, 'HH24:MI'),
        'horaFin', to_char(hora_fin, 'HH24:MI'),
        'servicios', servicios_detalle,
        'precioTotal', precio_total,
        'estado', estado,
        'notas', notas,
        'creadaEn', created_at
    ) ORDER BY fecha DESC, hora_inicio DESC), '[]'::jsonb)
    INTO v_citas
    FROM public.reservas
    WHERE usuario_id = v_user.id OR telefono_cliente = v_user.telefono;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'fecha', fecha,
        'preferenciaHoraria', preferencia_horaria,
        'estado', estado,
        'creadaEn', created_at
    ) ORDER BY created_at DESC), '[]'::jsonb)
    INTO v_espera
    FROM public.lista_espera
    WHERE usuario_id = v_user.id OR telefono = v_user.telefono;

    RETURN jsonb_build_object(
        'success', TRUE,
        'exportacion', jsonb_build_object(
            'exportadoEn', NOW(),
            'perfil', jsonb_build_object(
                'nombre', v_user.nombre,
                'apellidos', v_user.apellidos,
                'telefono', v_user.telefono,
                'privacidadAceptadaAt', v_user.privacidad_aceptada_at,
                'versionLegalAceptada', v_user.version_legal_aceptada,
                'altaCuenta', v_user.created_at
            ),
            'citas', v_citas,
            'listaEspera', v_espera
        )
    );
END;
$$;

-- RGPD Derecho de Supresión (olvido)
CREATE OR REPLACE FUNCTION public.yn_delete_my_account(p_token TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Sesión no válida.');
    END IF;

    IF v_user.rol = 'admin' THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'La cuenta administradora no puede eliminarse desde aquí por seguridad del salón.');
    END IF;

    IF trim(COALESCE(p_password, '')) = '' OR
       extensions.crypt(trim(p_password), v_user.password_hash) <> v_user.password_hash THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Contraseña incorrecta. Confirma tu contraseña para eliminar la cuenta.');
    END IF;

    DELETE FROM public.notificaciones WHERE usuario_id = v_user.id OR telefono = v_user.telefono;
    DELETE FROM public.lista_espera WHERE usuario_id = v_user.id OR telefono = v_user.telefono;
    DELETE FROM public.profiles WHERE id = v_user.id;

    RETURN jsonb_build_object('success', TRUE);
END;
$$;

-- Citas de la clienta autenticada
CREATE OR REPLACE FUNCTION public.yn_get_my_reservations(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_rows JSONB;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN '[]'::jsonb;
    END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', r.id,
        'usuarioId', r.usuario_id,
        'profesionalId', r.profesional_id,
        'nombreCliente', r.nombre_cliente,
        'telefonoCliente', r.telefono_cliente,
        'esBloqueo', r.es_bloqueo,
        'fecha', r.fecha,
        'horaInicio', to_char(r.hora_inicio, 'HH24:MI'),
        'horaFin', to_char(r.hora_fin, 'HH24:MI'),
        'serviciosDetalle', r.servicios_detalle,
        'tramosActivos', r.tramos_activos,
        'tramosExposicion', r.tramos_exposicion,
        'duracionTotal', r.duracion_total,
        'precioTotal', r.precio_total,
        'estado', r.estado,
        'notas', r.notas,
        'createdAt', r.created_at
    ) ORDER BY r.fecha ASC, r.hora_inicio ASC), '[]'::jsonb)
    INTO v_rows
    FROM public.reservas r
    WHERE r.es_bloqueo = FALSE
      AND (r.usuario_id = v_user.id OR r.telefono_cliente = v_user.telefono);

    RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_create_reservation(p_token TEXT, p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_cfg public.salon_config;
    v_is_admin BOOLEAN;
    v_creada_por_admin BOOLEAN;
    v_es_bloqueo BOOLEAN;
    v_fecha DATE;
    v_hora_inicio TIME;
    v_hora_fin TIME;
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
    v_hora_fin := (p_payload->>'horaFin')::TIME;

    IF NOT v_creada_por_admin AND NOT v_es_bloqueo THEN
        IF v_fecha > (CURRENT_DATE + COALESCE(v_cfg.dias_max_reserva, 60)) THEN
            RETURN jsonb_build_object('success', FALSE, 'message', 'Esa fecha supera la antelación máxima permitida.');
        END IF;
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
        NULLIF(p_payload->>'profesionalId', '')::UUID,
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
        COALESCE(p_payload->'serviciosDetalle', '[]'::jsonb),
        COALESCE(p_payload->'tramosActivos', '[]'::jsonb),
        COALESCE(p_payload->'tramosExposicion', '[]'::jsonb),
        GREATEST(5, COALESCE((p_payload->>'duracionTotal')::INT, 30)),
        GREATEST(0, COALESCE((p_payload->>'precioTotal')::NUMERIC, 0)),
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

CREATE OR REPLACE FUNCTION public.yn_cancel_reservation(p_token TEXT, p_reservation_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_res public.reservas;
    v_cfg public.salon_config;
    v_cita_ts TIMESTAMPTZ;
    v_horas_ant INT;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Sesión no válida.');
    END IF;

    SELECT * INTO v_res FROM public.reservas WHERE id = p_reservation_id;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Cita no encontrada.');
    END IF;

    IF v_user.rol <> 'admin' AND v_res.usuario_id IS DISTINCT FROM v_user.id AND v_res.telefono_cliente IS DISTINCT FROM v_user.telefono THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'No puedes cancelar una cita que no te pertenece.');
    END IF;

    IF v_user.rol <> 'admin' THEN
        SELECT * INTO v_cfg FROM public.salon_config WHERE id = 1;
        v_horas_ant := COALESCE(v_cfg.horas_antelacion_cancelacion, 12);
        v_cita_ts := ((v_res.fecha::TEXT || ' ' || to_char(v_res.hora_inicio, 'HH24:MI:SS'))::TIMESTAMP AT TIME ZONE 'Europe/Madrid');
        IF v_horas_ant > 0 AND (v_cita_ts - NOW()) < make_interval(hours => v_horas_ant) THEN
            RETURN jsonb_build_object(
                'success', FALSE,
                'message', 'Solo puedes cancelar online con al menos ' || v_horas_ant || ' h de antelación. Llama o escribe al salón.'
            );
        END IF;
    END IF;

    UPDATE public.reservas
    SET estado = 'cancelada', updated_at = NOW()
    WHERE id = p_reservation_id;

    PERFORM private.notify_waitlist_for_date(v_res.fecha);

    RETURN jsonb_build_object('success', TRUE);
END;
$$;

-- Lista de espera y notificaciones del usuario
CREATE OR REPLACE FUNCTION public.yn_get_my_waitlist(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_rows JSONB;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN RETURN '[]'::jsonb; END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', w.id,
        'usuarioId', w.usuario_id,
        'nombre', w.nombre,
        'telefono', w.telefono,
        'fecha', w.fecha,
        'serviciosDetalle', w.servicios_detalle,
        'duracionTotal', w.duracion_total,
        'preferenciaHoraria', w.preferencia_horaria,
        'estado', w.estado,
        'huecoLiberado', w.hueco_liberado,
        'notas', w.notas,
        'createdAt', w.created_at
    ) ORDER BY w.created_at DESC), '[]'::jsonb)
    INTO v_rows
    FROM public.lista_espera w
    WHERE w.usuario_id = v_user.id OR w.telefono = v_user.telefono;

    RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_join_waitlist(p_token TEXT, p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_id UUID;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Inicia sesión para apuntarte a la lista de espera.');
    END IF;

    INSERT INTO public.lista_espera (
        usuario_id, nombre, telefono, fecha, servicios_detalle,
        duracion_total, preferencia_horaria, estado, notas
    )
    VALUES (
        v_user.id,
        v_user.nombre || ' ' || v_user.apellidos,
        v_user.telefono,
        (p_payload->>'fecha')::DATE,
        COALESCE(p_payload->'serviciosDetalle', '[]'::jsonb),
        GREATEST(10, COALESCE((p_payload->>'duracionTotal')::INT, 30)),
        COALESCE(NULLIF(p_payload->>'preferenciaHoraria', ''), 'cualquiera'),
        'en_espera',
        COALESCE(p_payload->>'notas', '')
    )
    RETURNING id INTO v_id;

    RETURN jsonb_build_object('success', TRUE, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_delete_waitlist(p_token TEXT, p_waitlist_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN
        RETURN jsonb_build_object('success', FALSE);
    END IF;

    IF v_user.rol = 'admin' THEN
        DELETE FROM public.lista_espera WHERE id = p_waitlist_id;
    ELSE
        DELETE FROM public.lista_espera
        WHERE id = p_waitlist_id
          AND (usuario_id = v_user.id OR telefono = v_user.telefono);
    END IF;

    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_get_my_notifications(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
    v_rows JSONB;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN RETURN '[]'::jsonb; END IF;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', n.id,
        'usuarioId', n.usuario_id,
        'telefono', n.telefono,
        'titulo', n.titulo,
        'mensaje', n.mensaje,
        'leida', n.leida,
        'tipo', n.tipo,
        'datos', n.datos,
        'createdAt', n.created_at
    ) ORDER BY n.created_at DESC), '[]'::jsonb)
    INTO v_rows
    FROM public.notificaciones n
    WHERE n.usuario_id = v_user.id OR n.telefono = v_user.telefono;

    RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_mark_notification_read(p_token TEXT, p_notification_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_user public.profiles;
BEGIN
    v_user := private.resolve_session_user(p_token);
    IF v_user.id IS NULL THEN RETURN jsonb_build_object('success', FALSE); END IF;

    UPDATE public.notificaciones
    SET leida = TRUE
    WHERE id = p_notification_id
      AND (usuario_id = v_user.id OR telefono = v_user.telefono);

    RETURN jsonb_build_object('success', TRUE);
END;
$$;

-- ==============================================================================
-- 7. FUNCIONES RPC EXCLUSIVAS DE ADMINISTRADORA (YADIRA)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.yn_admin_get_dashboard(p_token TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_admin public.profiles;
    v_reservations JSONB;
    v_users JSONB;
    v_waitlist JSONB;
BEGIN
    v_admin := private.require_admin(p_token);

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', r.id,
        'usuarioId', r.usuario_id,
        'profesionalId', r.profesional_id,
        'esNoRegistrado', r.es_no_registrado,
        'nombreCliente', r.nombre_cliente,
        'telefonoCliente', r.telefono_cliente,
        'esBloqueo', r.es_bloqueo,
        'motivoBloqueo', r.motivo_bloqueo,
        'fecha', r.fecha,
        'horaInicio', to_char(r.hora_inicio, 'HH24:MI'),
        'horaFin', to_char(r.hora_fin, 'HH24:MI'),
        'serviciosDetalle', r.servicios_detalle,
        'tramosActivos', r.tramos_activos,
        'tramosExposicion', r.tramos_exposicion,
        'duracionTotal', r.duracion_total,
        'precioTotal', r.precio_total,
        'estado', r.estado,
        'notas', r.notas,
        'creadaPorAdmin', r.creada_por_admin,
        'createdAt', r.created_at
    ) ORDER BY r.fecha ASC, r.hora_inicio ASC), '[]'::jsonb)
    INTO v_reservations FROM public.reservas r;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', u.id,
        'nombre', u.nombre,
        'apellidos', u.apellidos,
        'telefono', u.telefono,
        'rol', u.rol,
        'bloqueado', u.bloqueado,
        'bloqueadoHasta', u.bloqueado_hasta,
        'motivoBloqueo', COALESCE(u.motivo_bloqueo, ''),
        'privacidadAceptadaAt', u.privacidad_aceptada_at,
        'createdAt', u.created_at
    ) ORDER BY u.nombre ASC), '[]'::jsonb)
    INTO v_users FROM public.profiles u;

    SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'id', w.id,
        'usuarioId', w.usuario_id,
        'nombre', w.nombre,
        'telefono', w.telefono,
        'fecha', w.fecha,
        'serviciosDetalle', w.servicios_detalle,
        'duracionTotal', w.duracion_total,
        'preferenciaHoraria', w.preferencia_horaria,
        'estado', w.estado,
        'huecoLiberado', w.hueco_liberado,
        'notas', w.notas,
        'createdAt', w.created_at
    ) ORDER BY w.created_at DESC), '[]'::jsonb)
    INTO v_waitlist FROM public.lista_espera w;

    RETURN jsonb_build_object(
        'reservations', v_reservations,
        'users', v_users,
        'waitlist', v_waitlist
    );
END;
$$;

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

CREATE OR REPLACE FUNCTION public.yn_admin_save_servicio(p_token TEXT, p_srv JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_id TEXT;
BEGIN
    PERFORM private.require_admin(p_token);
    v_id := COALESCE(NULLIF(trim(p_srv->>'id'), ''), 'srv-' || extract(epoch from now())::BIGINT::TEXT);

    INSERT INTO public.servicios (
        id, categoria, nombre, descripcion, precio, imagen_url,
        duracion_aplicacion, duracion_exposicion, duracion_acabado,
        activo, orden, updated_at
    )
    VALUES (
        v_id,
        COALESCE(NULLIF(trim(p_srv->>'categoria'), ''), 'General'),
        trim(p_srv->>'nombre'),
        COALESCE(p_srv->>'descripcion', ''),
        GREATEST(0, COALESCE((p_srv->>'precio')::NUMERIC, 0)),
        COALESCE(NULLIF(p_srv->>'imagenUrl', ''), '/images/srv-tratamiento.jpg'),
        GREATEST(5, COALESCE((p_srv->>'duracionAplicacion')::INT, 15)),
        GREATEST(0, COALESCE((p_srv->>'duracionExposicion')::INT, 0)),
        GREATEST(0, COALESCE((p_srv->>'duracionAcabado')::INT, 0)),
        COALESCE((p_srv->>'activo')::BOOLEAN, TRUE),
        COALESCE((p_srv->>'orden')::INT, 1),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE
    SET categoria = EXCLUDED.categoria,
        nombre = EXCLUDED.nombre,
        descripcion = EXCLUDED.descripcion,
        precio = EXCLUDED.precio,
        imagen_url = EXCLUDED.imagen_url,
        duracion_aplicacion = EXCLUDED.duracion_aplicacion,
        duracion_exposicion = EXCLUDED.duracion_exposicion,
        duracion_acabado = EXCLUDED.duracion_acabado,
        activo = EXCLUDED.activo,
        orden = EXCLUDED.orden,
        updated_at = NOW();

    RETURN jsonb_build_object('success', TRUE, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_delete_servicio(p_token TEXT, p_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
BEGIN
    PERFORM private.require_admin(p_token);
    DELETE FROM public.servicios WHERE id = p_id;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_save_profesional(p_token TEXT, p_pro JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_id UUID;
BEGIN
    PERFORM private.require_admin(p_token);
    v_id := COALESCE(NULLIF(p_pro->>'id', '')::UUID, gen_random_uuid());

    INSERT INTO public.profesionales (id, nombre, especialidad, color_identificador, activo, orden)
    VALUES (
        v_id,
        trim(p_pro->>'nombre'),
        COALESCE(NULLIF(trim(p_pro->>'especialidad'), ''), 'Estilista'),
        COALESCE(NULLIF(p_pro->>'colorIdentificador', ''), '#3C4F37'),
        COALESCE((p_pro->>'activo')::BOOLEAN, TRUE),
        COALESCE((p_pro->>'orden')::INT, 1)
    )
    ON CONFLICT (id) DO UPDATE
    SET nombre = EXCLUDED.nombre,
        especialidad = EXCLUDED.especialidad,
        color_identificador = EXCLUDED.color_identificador,
        activo = EXCLUDED.activo,
        orden = EXCLUDED.orden;

    RETURN jsonb_build_object('success', TRUE, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_delete_profesional(p_token TEXT, p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
BEGIN
    PERFORM private.require_admin(p_token);
    IF (SELECT count(*) FROM public.profesionales WHERE id <> p_id AND activo = TRUE) = 0 THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Debe quedar al menos una profesional activa.');
    END IF;
    DELETE FROM public.profesionales WHERE id = p_id;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_save_exception(p_token TEXT, p_exc JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_abierto BOOLEAN := COALESCE((p_exc->>'abierto')::BOOLEAN, FALSE);
BEGIN
    PERFORM private.require_admin(p_token);
    INSERT INTO public.excepciones_horario (fecha, abierto, hora_apertura, pausa_inicio, pausa_fin, hora_cierre, motivo)
    VALUES (
        (p_exc->>'fecha')::DATE,
        v_abierto,
        CASE WHEN v_abierto THEN NULLIF(p_exc->>'horaApertura', '')::TIME ELSE NULL END,
        CASE WHEN v_abierto THEN NULLIF(p_exc->>'pausaInicio', '')::TIME ELSE NULL END,
        CASE WHEN v_abierto THEN NULLIF(p_exc->>'pausaFin', '')::TIME ELSE NULL END,
        CASE WHEN v_abierto THEN NULLIF(p_exc->>'horaCierre', '')::TIME ELSE NULL END,
        COALESCE(p_exc->>'motivo', '')
    )
    ON CONFLICT (fecha) DO UPDATE
    SET abierto = EXCLUDED.abierto,
        hora_apertura = EXCLUDED.hora_apertura,
        pausa_inicio = EXCLUDED.pausa_inicio,
        pausa_fin = EXCLUDED.pausa_fin,
        hora_cierre = EXCLUDED.hora_cierre,
        motivo = EXCLUDED.motivo;

    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_delete_exception(p_token TEXT, p_fecha DATE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
BEGIN
    PERFORM private.require_admin(p_token);
    DELETE FROM public.excepciones_horario WHERE fecha = p_fecha;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_update_reservation_status(p_token TEXT, p_id UUID, p_estado TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_fecha DATE;
BEGIN
    PERFORM private.require_admin(p_token);
    IF p_estado NOT IN ('confirmada', 'cancelada', 'completada', 'bloqueada', 'no_asistida') THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Estado no válido.');
    END IF;

    UPDATE public.reservas
    SET estado = p_estado, updated_at = NOW()
    WHERE id = p_id
    RETURNING fecha INTO v_fecha;

    IF p_estado = 'cancelada' AND v_fecha IS NOT NULL THEN
        PERFORM private.notify_waitlist_for_date(v_fecha);
    END IF;

    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_delete_reservation(p_token TEXT, p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_fecha DATE;
BEGIN
    PERFORM private.require_admin(p_token);
    DELETE FROM public.reservas WHERE id = p_id RETURNING fecha INTO v_fecha;
    IF v_fecha IS NOT NULL THEN
        PERFORM private.notify_waitlist_for_date(v_fecha);
    END IF;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_add_user(
    p_token TEXT,
    p_nombre TEXT,
    p_apellidos TEXT,
    p_telefono TEXT,
    p_password TEXT DEFAULT '',
    p_rol TEXT DEFAULT 'cliente'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_tel TEXT;
    v_pass TEXT;
    v_id UUID;
BEGIN
    PERFORM private.require_admin(p_token);
    v_tel := private.clean_phone(p_telefono);
    IF trim(COALESCE(p_nombre, '')) = '' OR trim(COALESCE(p_apellidos, '')) = '' OR length(v_tel) < 9 THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Nombre, apellidos y teléfono válido son obligatorios.');
    END IF;
    IF EXISTS (SELECT 1 FROM public.profiles WHERE telefono = v_tel) THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Ya existe una cuenta con ese teléfono.');
    END IF;

    v_pass := COALESCE(NULLIF(trim(p_password), ''), v_tel);
    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES (
        trim(p_nombre),
        trim(p_apellidos),
        v_tel,
        CASE WHEN p_rol = 'admin' THEN 'admin' ELSE 'cliente' END,
        extensions.crypt(v_pass, extensions.gen_salt('bf', 10)),
        NOW(),
        '1.0'
    )
    RETURNING id INTO v_id;

    RETURN jsonb_build_object('success', TRUE, 'id', v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_update_user(
    p_token TEXT,
    p_user_id UUID,
    p_nombre TEXT,
    p_apellidos TEXT,
    p_telefono TEXT,
    p_rol TEXT DEFAULT 'cliente'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_tel TEXT;
BEGIN
    PERFORM private.require_admin(p_token);
    v_tel := private.clean_phone(p_telefono);
    IF EXISTS (SELECT 1 FROM public.profiles WHERE telefono = v_tel AND id <> p_user_id) THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'Ese teléfono ya pertenece a otra clienta.');
    END IF;
    UPDATE public.profiles
    SET nombre = trim(p_nombre),
        apellidos = trim(p_apellidos),
        telefono = v_tel,
        rol = CASE WHEN p_rol = 'admin' THEN 'admin' ELSE 'cliente' END,
        updated_at = NOW()
    WHERE id = p_user_id;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_delete_user(p_token TEXT, p_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_admin public.profiles;
BEGIN
    v_admin := private.require_admin(p_token);
    IF v_admin.id = p_user_id THEN
        RETURN jsonb_build_object('success', FALSE, 'message', 'No puedes eliminar tu propia cuenta administradora.');
    END IF;
    DELETE FROM public.profiles WHERE id = p_user_id;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_reset_password(p_token TEXT, p_user_id UUID, p_telefono TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
DECLARE
    v_pass TEXT;
BEGIN
    PERFORM private.require_admin(p_token);
    v_pass := private.clean_phone(p_telefono);
    UPDATE public.profiles
    SET password_hash = extensions.crypt(v_pass, extensions.gen_salt('bf', 10)),
        updated_at = NOW()
    WHERE id = p_user_id;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

CREATE OR REPLACE FUNCTION public.yn_admin_set_block(
    p_token TEXT,
    p_user_id UUID,
    p_bloquear BOOLEAN,
    p_dias INT DEFAULT 14,
    p_motivo TEXT DEFAULT 'No asistencia sin aviso previo'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private, extensions, pg_temp
AS $$
BEGIN
    PERFORM private.require_admin(p_token);
    IF p_bloquear THEN
        UPDATE public.profiles
        SET bloqueado = TRUE,
            bloqueado_hasta = NOW() + make_interval(days => GREATEST(1, COALESCE(p_dias, 14))),
            motivo_bloqueo = COALESCE(NULLIF(trim(p_motivo), ''), 'No asistencia sin aviso previo'),
            updated_at = NOW()
        WHERE id = p_user_id;
    ELSE
        UPDATE public.profiles
        SET bloqueado = FALSE,
            bloqueado_hasta = NULL,
            motivo_bloqueo = NULL,
            updated_at = NOW()
        WHERE id = p_user_id;
    END IF;
    RETURN jsonb_build_object('success', TRUE);
END;
$$;

-- Permisos de ejecución para los RPCs públicos
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
    public.yn_get_public_availability(DATE, DATE),
    public.yn_login(TEXT, TEXT),
    public.yn_register(TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT),
    public.yn_logout(TEXT),
    public.yn_get_session(TEXT),
    public.yn_update_profile(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT),
    public.yn_export_my_data(TEXT),
    public.yn_delete_my_account(TEXT, TEXT),
    public.yn_get_my_reservations(TEXT),
    public.yn_create_reservation(TEXT, JSONB),
    public.yn_cancel_reservation(TEXT, UUID),
    public.yn_get_my_waitlist(TEXT),
    public.yn_join_waitlist(TEXT, JSONB),
    public.yn_delete_waitlist(TEXT, UUID),
    public.yn_get_my_notifications(TEXT),
    public.yn_mark_notification_read(TEXT, UUID),
    public.yn_admin_get_dashboard(TEXT),
    public.yn_admin_save_config(TEXT, JSONB),
    public.yn_admin_save_servicio(TEXT, JSONB),
    public.yn_admin_delete_servicio(TEXT, TEXT),
    public.yn_admin_save_profesional(TEXT, JSONB),
    public.yn_admin_delete_profesional(TEXT, UUID),
    public.yn_admin_save_exception(TEXT, JSONB),
    public.yn_admin_delete_exception(TEXT, DATE),
    public.yn_admin_update_reservation_status(TEXT, UUID, TEXT),
    public.yn_admin_delete_reservation(TEXT, UUID),
    public.yn_admin_add_user(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT),
    public.yn_admin_update_user(TEXT, UUID, TEXT, TEXT, TEXT, TEXT),
    public.yn_admin_delete_user(TEXT, UUID),
    public.yn_admin_reset_password(TEXT, UUID, TEXT),
    public.yn_admin_set_block(TEXT, UUID, BOOLEAN, INT, TEXT)
TO anon, authenticated;
