-- ==============================================================================
-- ESQUEMA DE BASE DE DATOS INDEPENDIENTE: YADIRA NATURE (Vilamarxant)
-- Compatible con Supabase PostgreSQL (https://supabase.com/dashboard/org/hlauimqdfrctideoyzfx)
-- Soporta tiempos de exposición (3 fases por servicio) y múltiples citas por clienta.
-- ==============================================================================

-- 1. Tabla de Perfiles / Clientas y Administradoras
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE,
    nombre TEXT NOT NULL,
    apellidos TEXT NOT NULL,
    telefono TEXT NOT NULL UNIQUE,
    rol TEXT NOT NULL CHECK (rol IN ('cliente', 'admin')) DEFAULT 'cliente',
    password_hash TEXT NOT NULL,
    bloqueado BOOLEAN NOT NULL DEFAULT FALSE,
    bloqueado_hasta TIMESTAMPTZ,
    motivo_bloqueo TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_yn_profiles_telefono ON public.profiles(telefono);

-- 2. Tabla de Profesionales del Salón
CREATE TABLE IF NOT EXISTS public.profesionales (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre TEXT NOT NULL,
    especialidad TEXT NOT NULL DEFAULT 'Estilista y Coloración Orgánica',
    color_identificador TEXT NOT NULL DEFAULT '#3C4F37',
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    orden INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabla de Servicios en 3 Fases (Aplicación + Exposición libre + Lavado/Acabado)
CREATE TABLE IF NOT EXISTS public.servicios (
    id TEXT PRIMARY KEY,
    categoria TEXT NOT NULL,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    precio NUMERIC(8,2) NOT NULL DEFAULT 0.00,
    imagen_url TEXT NOT NULL DEFAULT '/images/srv-tratamiento.jpg',
    duracion_aplicacion INT NOT NULL CHECK (duracion_aplicacion > 0),
    duracion_exposicion INT NOT NULL DEFAULT 0 CHECK (duracion_exposicion >= 0),
    duracion_acabado INT NOT NULL DEFAULT 0 CHECK (duracion_acabado >= 0),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    orden INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabla de Configuración del Salón (Fila única id = 1)
CREATE TABLE IF NOT EXISTS public.salon_config (
    id INT PRIMARY KEY DEFAULT 1,
    nombre_salon TEXT NOT NULL DEFAULT 'Yadira Nature',
    subtitulo TEXT NOT NULL DEFAULT 'Peluquería Natural y Vegana',
    direccion TEXT NOT NULL DEFAULT 'C. Ausiàs March, 10, 46191 Vilamarxant, Valencia',
    google_maps_url TEXT NOT NULL DEFAULT 'https://www.google.com/maps/place/Yadira+Nature/@39.570762,-0.627575,20z',
    telefono TEXT NOT NULL DEFAULT '656 42 38 57',
    valoracion NUMERIC(2,1) NOT NULL DEFAULT 5.0,
    num_resenas INT NOT NULL DEFAULT 24,
    aviso_especial TEXT NOT NULL DEFAULT '',
    intervalo_minutos INT NOT NULL DEFAULT 15 CHECK (intervalo_minutos IN (10, 15, 20, 30)),
    max_simultaneas_exposicion INT NOT NULL DEFAULT 3 CHECK (max_simultaneas_exposicion BETWEEN 1 AND 10),
    horarios_semanales JSONB NOT NULL DEFAULT '{
      "1": {"abierto": true,  "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "20:00"},
      "2": {"abierto": true,  "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "20:00"},
      "3": {"abierto": true,  "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "20:00"},
      "4": {"abierto": true,  "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "20:00"},
      "5": {"abierto": true,  "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "20:00"},
      "6": {"abierto": true,  "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "14:00"},
      "0": {"abierto": false, "apertura": "09:30", "pausaInicio": null, "pausaFin": null, "cierre": "14:00"}
    }'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT yn_salon_config_single_row CHECK (id = 1)
);

-- 5. Tabla de Excepciones de Horario (Festivos, vacaciones o horarios especiales)
CREATE TABLE IF NOT EXISTS public.excepciones_horario (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    fecha DATE NOT NULL UNIQUE,
    abierto BOOLEAN NOT NULL DEFAULT FALSE,
    hora_apertura TIME,
    pausa_inicio TIME,
    pausa_fin TIME,
    hora_cierre TIME,
    motivo TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Tabla de Reservas (Sin UNIQUE(fecha, hora_inicio) para permitir encajar citas en exposición)
CREATE TABLE IF NOT EXISTS public.reservas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    profesional_id UUID REFERENCES public.profesionales(id) ON DELETE SET NULL,
    es_no_registrado BOOLEAN NOT NULL DEFAULT FALSE,
    nombre_cliente TEXT,
    telefono_cliente TEXT,
    es_bloqueo BOOLEAN NOT NULL DEFAULT FALSE,
    motivo_bloqueo TEXT,
    fecha DATE NOT NULL,
    hora_inicio TIME NOT NULL,
    hora_fin TIME NOT NULL,
    servicios_detalle JSONB NOT NULL DEFAULT '[]'::jsonb,
    tramos_activos JSONB NOT NULL DEFAULT '[]'::jsonb,
    tramos_exposicion JSONB NOT NULL DEFAULT '[]'::jsonb,
    duracion_total INT NOT NULL DEFAULT 30,
    precio_total NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    estado TEXT NOT NULL CHECK (estado IN ('confirmada', 'cancelada', 'completada', 'bloqueada')) DEFAULT 'confirmada',
    notas TEXT NOT NULL DEFAULT '',
    creada_por_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_yn_reservas_prof_fecha_activas
ON public.reservas(profesional_id, fecha)
WHERE estado IN ('confirmada', 'bloqueada');

CREATE INDEX IF NOT EXISTS idx_yn_reservas_usuario
ON public.reservas(usuario_id, fecha DESC);

-- Función trigger para garantizar en base de datos que dos tramos activos
-- de la misma profesional en el mismo día nunca se solapen
CREATE OR REPLACE FUNCTION public.check_active_segments_overlap()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
    existing_row RECORD;
    new_seg JSONB;
    ex_seg JSONB;
    n_start INT;
    n_end INT;
    e_start INT;
    e_end INT;
BEGIN
    IF NEW.estado NOT IN ('confirmada', 'bloqueada') THEN
        RETURN NEW;
    END IF;

    FOR existing_row IN
        SELECT id, tramos_activos
        FROM public.reservas
        WHERE fecha = NEW.fecha
          AND id IS DISTINCT FROM NEW.id
          AND estado IN ('confirmada', 'bloqueada')
          AND (
              (NEW.profesional_id IS NULL AND profesional_id IS NULL)
              OR profesional_id = NEW.profesional_id
          )
    LOOP
        FOR new_seg IN SELECT * FROM jsonb_array_elements(COALESCE(NEW.tramos_activos, '[]'::jsonb))
        LOOP
            n_start := (new_seg->>'startMin')::INT;
            n_end := (new_seg->>'endMin')::INT;

            FOR ex_seg IN SELECT * FROM jsonb_array_elements(COALESCE(existing_row.tramos_activos, '[]'::jsonb))
            LOOP
                e_start := (ex_seg->>'startMin')::INT;
                e_end := (ex_seg->>'endMin')::INT;

                IF n_start < e_end AND e_start < n_end THEN
                    RAISE EXCEPTION 'Conflicto de horario: el tramo activo (% - %) se solapa con otra cita existente.', n_start, n_end;
                END IF;
            END LOOP;
        END LOOP;
    END LOOP;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_yn_check_active_segments ON public.reservas;
CREATE TRIGGER trg_yn_check_active_segments
BEFORE INSERT OR UPDATE ON public.reservas
FOR EACH ROW
EXECUTE FUNCTION public.check_active_segments_overlap();

-- 7. Tabla de Lista de Espera
CREATE TABLE IF NOT EXISTS public.lista_espera (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    fecha DATE NOT NULL,
    servicios_detalle JSONB NOT NULL DEFAULT '[]'::jsonb,
    duracion_total INT NOT NULL DEFAULT 30,
    preferencia_horaria TEXT NOT NULL DEFAULT 'cualquiera' CHECK (preferencia_horaria IN ('cualquiera', 'manana', 'tarde')),
    estado TEXT NOT NULL CHECK (estado IN ('en_espera', 'notificado', 'asignado', 'cancelado')) DEFAULT 'en_espera',
    notificado_at TIMESTAMPTZ,
    hueco_liberado JSONB,
    notas TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_yn_lista_espera_fecha_estado
ON public.lista_espera(fecha, estado);

-- 8. Tabla de Notificaciones Internas Web
CREATE TABLE IF NOT EXISTS public.notificaciones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    usuario_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    telefono TEXT NOT NULL,
    titulo TEXT NOT NULL,
    mensaje TEXT NOT NULL,
    leida BOOLEAN NOT NULL DEFAULT FALSE,
    tipo TEXT NOT NULL DEFAULT 'hueco_libre',
    datos JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_yn_notificaciones_telefono
ON public.notificaciones(telefono, leida, created_at DESC);

-- Permisos API REST (Data API) y Políticas RLS
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profesionales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.servicios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.salon_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.excepciones_horario ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reservas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lista_espera ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'profiles',
        'profesionales',
        'servicios',
        'salon_config',
        'excepciones_horario',
        'reservas',
        'lista_espera',
        'notificaciones'
    ]
    LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = tbl AND policyname = 'yn_select_' || tbl) THEN
            EXECUTE format('CREATE POLICY yn_select_%I ON public.%I FOR SELECT TO anon, authenticated USING (true)', tbl, tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = tbl AND policyname = 'yn_insert_' || tbl) THEN
            EXECUTE format('CREATE POLICY yn_insert_%I ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true)', tbl, tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = tbl AND policyname = 'yn_update_' || tbl) THEN
            EXECUTE format('CREATE POLICY yn_update_%I ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true)', tbl, tbl);
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = tbl AND policyname = 'yn_delete_' || tbl) THEN
            EXECUTE format('CREATE POLICY yn_delete_%I ON public.%I FOR DELETE TO anon, authenticated USING (true)', tbl, tbl);
        END IF;
    END LOOP;
END $$;

-- ==============================================================================
-- DATOS INICIALES (SEMILLA)
-- ==============================================================================

-- Configuración del salón
INSERT INTO public.salon_config (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- Administradora principal: Yadira Esteve
INSERT INTO public.profiles (nombre, apellidos, telefono, rol, password_hash)
VALUES ('Yadira', 'Esteve', '656423857', 'admin', 'memoriadepez.2')
ON CONFLICT (telefono) DO UPDATE
SET rol = 'admin', nombre = 'Yadira', apellidos = 'Esteve', password_hash = 'memoriadepez.2';

-- Profesional por defecto
INSERT INTO public.profesionales (id, nombre, especialidad, color_identificador, activo, orden)
VALUES (
    '11111111-1111-4111-8111-111111111111',
    'Yadira',
    'Directora · Coloración Orgánica y Estilismo Natural',
    '#3C4F37',
    TRUE,
    1
)
ON CONFLICT (id) DO NOTHING;

-- Catálogo inicial de servicios naturales y veganos (100% editable desde el Panel de Yadira)
INSERT INTO public.servicios (id, categoria, nombre, descripcion, precio, imagen_url, duracion_aplicacion, duracion_exposicion, duracion_acabado, activo, orden)
VALUES
    ('srv-corte-secado', 'Cortes', 'Corte y secado natural', 'Asesoramiento personalizado, lavado botánico sin sulfatos, corte adaptado a tu rizo o caída y secado natural.', 32.00, '/images/srv-corte.jpg', 45, 0, 0, TRUE, 1),
    ('srv-corte-rapido', 'Cortes', 'Corte en seco o mantenimiento', 'Repaso de puntas, flequillo o corte ligero manteniendo la forma natural del cabello.', 20.00, '/images/srv-corte.jpg', 30, 0, 0, TRUE, 2),
    ('srv-corte-infantil', 'Cortes', 'Corte infantil', 'Corte suave y cómodo para niños y niñas hasta 10 años con productos 100 % vegetales.', 14.00, '/images/srv-corte.jpg', 25, 0, 0, TRUE, 3),
    ('srv-color-raiz', 'Coloración Orgánica', 'Coloración natural de raíz', 'Tinte vegano sin amoníaco ni PPD con aceites ecológicos. Aplicación en raíz, tiempo de exposición libre y lavado + secado.', 48.00, '/images/srv-coloracion.jpg', 20, 35, 25, TRUE, 4),
    ('srv-color-completa', 'Coloración Orgánica', 'Coloración natural completa', 'Coloración botánica de raíz a puntas con cobertura total y brillo sedoso. Incluye exposición de 40 min y secado.', 65.00, '/images/srv-coloracion.jpg', 25, 40, 25, TRUE, 5),
    ('srv-barros', 'Coloración Orgánica', 'Barros y plantas tintóreas', 'Coloración 100 % vegetal a base de henna, índigo y plantas ayurvédicas que fortalecen la fibra capilar.', 58.00, '/images/srv-coloracion.jpg', 25, 45, 25, TRUE, 6),
    ('srv-mechas-balayage', 'Mechas y Luz', 'Balayage orgánico y matiz', 'Iluminación suave sin decolorantes agresivos, exposición controlada, matiz botánico y acabado luminoso.', 85.00, '/images/srv-mechas.jpg', 45, 40, 30, TRUE, 7),
    ('srv-babylights', 'Mechas y Luz', 'Babylights media melena', 'Reflejos finos y naturales para aportar dimensión con pigmentos veganos respetuosos.', 68.00, '/images/srv-mechas.jpg', 35, 35, 25, TRUE, 8),
    ('srv-hidratacion', 'Tratamientos y Spa', 'Hidratación botánica y secado', 'Mascarilla nutritiva de argán, aloe y manteca de karité bajo calor suave para devolver elasticidad y suavidad.', 35.00, '/images/srv-hidratacion.jpg', 15, 15, 15, TRUE, 9),
    ('srv-reparador', 'Tratamientos y Spa', 'Tratamiento reparador profundo', 'Reconstrucción vegana con proteínas vegetales y aceites esenciales prensados en frío.', 50.00, '/images/srv-tratamiento.jpg', 20, 25, 20, TRUE, 10),
    ('srv-alisado-organico', 'Tratamientos y Spa', 'Alisado orgánico sin formol', 'Alisado vegano con ácidos orgánicos y aminoácidos que elimina el encrespamiento de forma duradera.', 110.00, '/images/srv-hidratacion.jpg', 45, 45, 45, TRUE, 11),
    ('srv-peinado', 'Peinados', 'Lavado y peinado natural', 'Lavado relajante con masaje craneal, ondas suaves o brushing natural duradero.', 22.00, '/images/srv-corte.jpg', 35, 0, 0, TRUE, 12)
ON CONFLICT (id) DO NOTHING;
