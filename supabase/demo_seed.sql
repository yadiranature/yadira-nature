-- ==============================================================================
-- CARGA DE USUARIAS Y CITAS FICTICIAS DE DEMOSTRACIÓN - YADIRA NATURE
-- Permite visualizar en vivo los encajes de tintes + tiempos de exposición.
-- Contraseña de todas las clientas ficticias: password123
-- Para borrarlo todo antes de entregar a Yadira, ejecutar: supabase/limpiar_demo.sql
-- ==============================================================================

CREATE OR REPLACE FUNCTION pg_temp.add_demo_res(
    p_pro_id UUID,
    p_user_id UUID,
    p_nombre TEXT,
    p_tel TEXT,
    p_fecha DATE,
    p_hora_inicio TIME,
    p_srv_id TEXT,
    p_nota TEXT
)
RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
    v_srv public.servicios;
    v_start INT;
    v_cursor INT;
    v_act JSONB := '[]'::jsonb;
    v_exp JSONB := '[]'::jsonb;
    v_det JSONB;
BEGIN
    SELECT * INTO v_srv FROM public.servicios WHERE id = p_srv_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Servicio % no encontrado', p_srv_id;
    END IF;

    v_start := (EXTRACT(HOUR FROM p_hora_inicio)::INT * 60) + EXTRACT(MINUTE FROM p_hora_inicio)::INT;
    v_cursor := v_start;

    IF v_srv.duracion_aplicacion > 0 THEN
        v_act := v_act || jsonb_build_object('startMin', v_cursor, 'endMin', v_cursor + v_srv.duracion_aplicacion, 'tipo', 'aplicacion');
        v_cursor := v_cursor + v_srv.duracion_aplicacion;
    END IF;
    IF v_srv.duracion_exposicion > 0 THEN
        v_exp := v_exp || jsonb_build_object('startMin', v_cursor, 'endMin', v_cursor + v_srv.duracion_exposicion, 'tipo', 'exposicion', 'servicioId', v_srv.id, 'servicioNombre', v_srv.nombre);
        v_cursor := v_cursor + v_srv.duracion_exposicion;
    END IF;
    IF v_srv.duracion_acabado > 0 THEN
        v_act := v_act || jsonb_build_object('startMin', v_cursor, 'endMin', v_cursor + v_srv.duracion_acabado, 'tipo', 'acabado');
        v_cursor := v_cursor + v_srv.duracion_acabado;
    END IF;

    v_det := jsonb_build_array(jsonb_build_object(
        'id', v_srv.id,
        'nombre', v_srv.nombre,
        'precio', v_srv.precio,
        'imagenUrl', v_srv.imagen_url,
        'duracionAplicacion', v_srv.duracion_aplicacion,
        'duracionExposicion', v_srv.duracion_exposicion,
        'duracionAcabado', v_srv.duracion_acabado
    ));

    INSERT INTO public.reservas (
        usuario_id, profesional_id, es_no_registrado, nombre_cliente, telefono_cliente,
        es_bloqueo, fecha, hora_inicio, hora_fin, servicios_detalle,
        tramos_activos, tramos_exposicion, duracion_total, precio_total, estado, notas
    ) VALUES (
        p_user_id, p_pro_id, FALSE, p_nombre, p_tel,
        FALSE, p_fecha, p_hora_inicio, make_time(v_cursor / 60, v_cursor % 60, 0), v_det,
        v_act, v_exp, (v_cursor - v_start), v_srv.precio, 'confirmada', p_nota
    );
END;
$$;

DO $$
DECLARE
    v_pro_id UUID;
    v_pass_hash TEXT;
    u_laura UUID;
    u_maria UUID;
    u_carmen UUID;
    u_sofia UUID;
    u_elena UUID;
    u_paula UUID;
BEGIN
    -- 1. Limpiar demo previa para permitir re-ejecución limpia
    DELETE FROM public.notificaciones WHERE telefono IN ('600111001','600111002','600111003','600111004','600111005','600111006');
    DELETE FROM public.lista_espera WHERE telefono IN ('600111001','600111002','600111003','600111004','600111005','600111006');
    DELETE FROM public.reservas WHERE telefono_cliente IN ('600111001','600111002','600111003','600111004','600111005','600111006') OR notas LIKE '[DEMO]%';
    DELETE FROM public.profiles WHERE telefono IN ('600111001','600111002','600111003','600111004','600111005','600111006');

    SELECT id INTO v_pro_id FROM public.profesionales WHERE activo = TRUE ORDER BY orden ASC LIMIT 1;
    v_pass_hash := extensions.crypt('password123', extensions.gen_salt('bf', 10));

    -- 2. Crear 6 clientas ficticias
    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES ('Laura', 'Navarro Gil', '600111001', 'cliente', v_pass_hash, NOW(), '1.0') RETURNING id INTO u_laura;

    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES ('María', 'Pérez Soler', '600111002', 'cliente', v_pass_hash, NOW(), '1.0') RETURNING id INTO u_maria;

    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES ('Carmen', 'Vidal Roig', '600111003', 'cliente', v_pass_hash, NOW(), '1.0') RETURNING id INTO u_carmen;

    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES ('Sofía', 'Martínez Llopis', '600111004', 'cliente', v_pass_hash, NOW(), '1.0') RETURNING id INTO u_sofia;

    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES ('Elena', 'Gómez Serra', '600111005', 'cliente', v_pass_hash, NOW(), '1.0') RETURNING id INTO u_elena;

    INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash, privacidad_aceptada_at, version_legal_aceptada)
    VALUES ('Paula', 'Romero Ferrer', '600111006', 'cliente', v_pass_hash, NOW(), '1.0') RETURNING id INTO u_paula;

    -- 3. Hoy Viernes 11 dic (tarde): dos pares tinte + corte encajados en exposicion
    PERFORM pg_temp.add_demo_res(v_pro_id, u_laura,  'Laura Navarro Gil',     '600111001', '2026-12-11', '16:00', 'srv-color-completa', '[DEMO] Tinte completo con 40 min exposicion libre (16:25-17:05)');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_maria,  'María Pérez Soler',     '600111002', '2026-12-11', '16:25', 'srv-corte-rapido',   '[DEMO] Corte encajado dentro de la exposicion de Laura');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_carmen, 'Carmen Vidal Roig',     '600111003', '2026-12-11', '17:30', 'srv-color-raiz',     '[DEMO] Tinte raiz con 35 min exposicion libre (17:50-18:25)');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_sofia,  'Sofía Martínez Llopis', '600111004', '2026-12-11', '17:50', 'srv-corte-infantil', '[DEMO] Corte infantil encajado en exposicion de Carmen');

    -- 4. Sábado 12 dic (mañana): balayage + corte en medio + segunda cita de Laura + lista de espera
    PERFORM pg_temp.add_demo_res(v_pro_id, u_elena,  'Elena Gómez Serra',     '600111005', '2026-12-12', '09:30', 'srv-mechas-balayage','[DEMO] Balayage con 40 min exposicion libre (10:15-10:55)');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_paula,  'Paula Romero Ferrer',   '600111006', '2026-12-12', '10:15', 'srv-corte-rapido',   '[DEMO] Corte encajado durante el Balayage de Elena');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_laura,  'Laura Navarro Gil',     '600111001', '2026-12-12', '11:30', 'srv-hidratacion',    '[DEMO] Segunda cita futura de Laura (multiples citas permitidas)');

    INSERT INTO public.lista_espera (
        usuario_id, nombre, telefono, fecha, servicios_detalle, duracion_total, preferencia_horaria, estado, notas
    )
    SELECT
        u_sofia,
        'Sofía Martínez Llopis',
        '600111004',
        '2026-12-12',
        jsonb_build_array(jsonb_build_object(
            'id', s.id, 'nombre', s.nombre, 'precio', s.precio,
            'duracionAplicacion', s.duracion_aplicacion,
            'duracionExposicion', s.duracion_exposicion,
            'duracionAcabado', s.duracion_acabado
        )),
        s.duracion_aplicacion + s.duracion_exposicion + s.duracion_acabado,
        'manana',
        'en_espera',
        '[DEMO] Solicitud en lista de espera para probar aviso automatico al cancelar'
    FROM public.servicios s WHERE s.id = 'srv-corte-secado';

    -- 5. Lunes 14 dic (mañana): dos tintes escalonados + barros con hueco libre a las 12:25
    PERFORM pg_temp.add_demo_res(v_pro_id, u_carmen, 'Carmen Vidal Roig',     '600111003', '2026-12-14', '09:30', 'srv-color-raiz', '[DEMO] Primer tinte de manana (exp 09:50-10:25)');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_maria,  'María Pérez Soler',     '600111002', '2026-12-14', '09:55', 'srv-color-raiz', '[DEMO] Segundo tinte escalonado sin solapamiento activo');
    PERFORM pg_temp.add_demo_res(v_pro_id, u_elena,  'Elena Gómez Serra',     '600111005', '2026-12-14', '12:00', 'srv-barros',     '[DEMO] Barros: deja hueco libre exacto 12:25-13:10 para probar reserva');
END $$;
