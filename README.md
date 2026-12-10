# Yadira Nature · Peluquería Natural y Vegana (Vilamarxant)

Aplicación web independiente de gestión de citas para **Yadira Nature** (C. Ausiàs March, 10, 46191 Vilamarxant, Valencia).

## Características principales

- **Motor inteligente con tiempos de exposición (3 fases por tratamiento):**
  1. **Aplicación** (peluquera ocupada).
  2. **Exposición / espera** (peluquera libre para atender a otra clienta, por ejemplo un corte o el inicio de otro tinte).
  3. **Lavado y acabado** (peluquera ocupada).
- **Múltiples citas futuras por clienta:** a diferencia de otras instalaciones, cada clienta puede reservar varias citas futuras, gestionarlas y cancelarlas desde «Mis citas».
- **Lista de espera y avisos internos:** cuando se cancela una cita, el sistema verifica si los tratamientos en espera caben en el hueco liberado (incluyendo tramos de exposición) y avisa dentro de la web.
- **Panel de Yadira:**
  - Línea de tiempo visual del día diferenciando tramos activos (atendiendo) y tramos de exposición (libres).
  - Editor completo de servicios con sus 3 duraciones, precios, categorías y fotografías.
  - Horarios por día de la semana (continuos o partidos), festivos/excepciones, equipo de profesionales, gestión de clientas y bloqueos temporales.

## Base de datos independiente en Supabase

1. Crea un proyecto nuevo llamado `yadira-nature` en tu organización de Supabase:
   `https://supabase.com/dashboard/org/hlauimqdfrctideoyzfx`
2. Abre el **SQL Editor** de ese proyecto y ejecuta el contenido íntegro de [`supabase/schema.sql`](supabase/schema.sql).
3. Copia `.env.example` a `.env` y añade `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

*(Mientras no añadas `.env`, la aplicación funciona en modo local híbrido usando `localStorage` bajo claves propias `yadira_nature_*` totalmente independientes).*

## Comandos locales

```bash
npm install
npm test
npm run dev
npm run build
```

## Credenciales iniciales de prueba

- **Administradora (Yadira):** Teléfono `656423857` · Contraseña `memoriadepez.2`
- **Clienta de ejemplo:** Teléfono `611223344` · Contraseña `password123`
