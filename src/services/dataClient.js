import { createClient } from '@supabase/supabase-js';
import {
  buildAppointmentSegments,
  canPlaceAppointment,
  formatLocalDate,
  getAvailableSlots,
  timeToMinutes
} from '../utils/scheduling';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const KEYS = {
  USERS: 'yadira_nature_users_v1',
  PROS: 'yadira_nature_profesionales_v1',
  SERVICES: 'yadira_nature_servicios_v1',
  CONFIG: 'yadira_nature_config_v1',
  EXCEPTIONS: 'yadira_nature_exceptions_v1',
  RESERVATIONS: 'yadira_nature_reservations_v1',
  WAITLIST: 'yadira_nature_waitlist_v1',
  NOTIFICATIONS: 'yadira_nature_notifications_v1',
  CURRENT_USER: 'yadira_nature_current_user_v1'
};

export const DEFAULT_CONFIG = {
  nombreSalon: 'Yadira Nature',
  subtitulo: 'Peluquería Natural y Vegana',
  direccion: 'C. Ausiàs March, 10, 46191 Vilamarxant, Valencia',
  googleMapsUrl:
    'https://www.google.com/maps/place/Yadira+Nature/@39.570762,-0.627575,20z',
  telefono: '656 42 38 57',
  valoracion: 5.0,
  numResenas: 24,
  avisoEspecial: '',
  intervaloMinutos: 15,
  maxSimultaneasExposicion: 3,
  horariosSemanales: {
    '1': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '20:00' },
    '2': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '20:00' },
    '3': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '20:00' },
    '4': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '20:00' },
    '5': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '20:00' },
    '6': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '14:00' },
    '0': { abierto: false, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '14:00' }
  }
};

export const DEFAULT_PROFESIONALES = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    nombre: 'Yadira',
    especialidad: 'Directora · Coloración Orgánica y Estilismo Natural',
    colorIdentificador: '#3C4F37',
    activo: true,
    orden: 1
  }
];

export const DEFAULT_SERVICIOS = [
  {
    id: 'srv-hidratacion',
    categoria: 'Tratamientos y Spa',
    nombre: 'Hidratación botánica y secado',
    descripcion:
      'Mascarilla nutritiva de argán, aloe y karité bajo calor suave para devolver elasticidad y brillo natural.',
    precio: 35,
    imagenUrl: '/images/srv-hidratacion.jpg',
    duracionAplicacion: 15,
    duracionExposicion: 15,
    duracionAcabado: 15,
    activo: true,
    orden: 1
  },
  {
    id: 'srv-color-raiz',
    categoria: 'Coloración Orgánica',
    nombre: 'Coloración natural de raíz',
    descripcion:
      'Tinte vegano sin amoníaco ni PPD con aceites ecológicos. Aplicación en raíz, exposición y lavado con secado.',
    precio: 48,
    imagenUrl: '/images/srv-coloracion.jpg',
    duracionAplicacion: 20,
    duracionExposicion: 35,
    duracionAcabado: 25,
    activo: true,
    orden: 2
  },
  {
    id: 'srv-color-completa',
    categoria: 'Coloración Orgánica',
    nombre: 'Coloración natural completa',
    descripcion:
      'Coloración botánica de raíz a puntas con cobertura total y brillo sedoso. Incluye exposición de 40 min y acabado.',
    precio: 65,
    imagenUrl: '/images/srv-coloracion.jpg',
    duracionAplicacion: 25,
    duracionExposicion: 40,
    duracionAcabado: 25,
    activo: true,
    orden: 3
  },
  {
    id: 'srv-barros',
    categoria: 'Coloración Orgánica',
    nombre: 'Barros y plantas tintóreas',
    descripcion:
      'Coloración 100 % vegetal a base de henna, índigo y plantas ayurvédicas que fortalecen la fibra capilar.',
    precio: 58,
    imagenUrl: '/images/srv-coloracion.jpg',
    duracionAplicacion: 25,
    duracionExposicion: 45,
    duracionAcabado: 25,
    activo: true,
    orden: 4
  },
  {
    id: 'srv-corte-secado',
    categoria: 'Cortes',
    nombre: 'Corte y secado natural',
    descripcion:
      'Asesoramiento personalizado, lavado botánico sin sulfatos, corte adaptado a tu caída y secado natural.',
    precio: 32,
    imagenUrl: '/images/srv-corte.jpg',
    duracionAplicacion: 45,
    duracionExposicion: 0,
    duracionAcabado: 0,
    activo: true,
    orden: 5
  },
  {
    id: 'srv-corte-rapido',
    categoria: 'Cortes',
    nombre: 'Corte en seco o mantenimiento',
    descripcion:
      'Repaso de puntas, flequillo o corte ligero manteniendo la forma natural del cabello.',
    precio: 20,
    imagenUrl: '/images/srv-corte.jpg',
    duracionAplicacion: 30,
    duracionExposicion: 0,
    duracionAcabado: 0,
    activo: true,
    orden: 6
  },
  {
    id: 'srv-corte-infantil',
    categoria: 'Cortes',
    nombre: 'Corte infantil',
    descripcion:
      'Corte suave y cómodo para niños y niñas hasta 10 años con productos 100 % vegetales.',
    precio: 14,
    imagenUrl: '/images/srv-corte.jpg',
    duracionAplicacion: 25,
    duracionExposicion: 0,
    duracionAcabado: 0,
    activo: true,
    orden: 7
  },
  {
    id: 'srv-mechas-balayage',
    categoria: 'Mechas y Luz',
    nombre: 'Balayage orgánico y matiz',
    descripcion:
      'Iluminación suave sin decolorantes agresivos, exposición controlada, matiz botánico y acabado luminoso.',
    precio: 85,
    imagenUrl: '/images/srv-mechas.jpg',
    duracionAplicacion: 45,
    duracionExposicion: 40,
    duracionAcabado: 30,
    activo: true,
    orden: 8
  },
  {
    id: 'srv-babylights',
    categoria: 'Mechas y Luz',
    nombre: 'Babylights media melena',
    descripcion:
      'Reflejos finos y naturales para aportar dimensión con pigmentos veganos respetuosos.',
    precio: 68,
    imagenUrl: '/images/srv-mechas.jpg',
    duracionAplicacion: 35,
    duracionExposicion: 35,
    duracionAcabado: 25,
    activo: true,
    orden: 9
  },
  {
    id: 'srv-reparador',
    categoria: 'Tratamientos y Spa',
    nombre: 'Tratamiento reparador profundo',
    descripcion:
      'Reconstrucción vegana con proteínas vegetales y aceites esenciales prensados en frío.',
    precio: 50,
    imagenUrl: '/images/srv-tratamiento.jpg',
    duracionAplicacion: 20,
    duracionExposicion: 25,
    duracionAcabado: 20,
    activo: true,
    orden: 10
  },
  {
    id: 'srv-alisado-organico',
    categoria: 'Tratamientos y Spa',
    nombre: 'Alisado orgánico sin formol',
    descripcion:
      'Alisado vegano con ácidos orgánicos y aminoácidos que elimina el encrespamiento de forma duradera.',
    precio: 110,
    imagenUrl: '/images/srv-hidratacion.jpg',
    duracionAplicacion: 45,
    duracionExposicion: 45,
    duracionAcabado: 45,
    activo: true,
    orden: 11
  },
  {
    id: 'srv-peinado',
    categoria: 'Peinados',
    nombre: 'Lavado y peinado natural',
    descripcion:
      'Lavado relajante con masaje craneal, ondas suaves o brushing natural duradero.',
    precio: 22,
    imagenUrl: '/images/srv-corte.jpg',
    duracionAplicacion: 35,
    duracionExposicion: 0,
    duracionAcabado: 0,
    activo: true,
    orden: 12
  }
];

const INITIAL_USERS = [
  {
    id: 'admin-yadira-nature',
    nombre: 'Yadira',
    apellidos: 'Esteve',
    telefono: '656423857',
    rol: 'admin',
    password: 'memoriadepez.2',
    bloqueado: false,
    bloqueadoHasta: null,
    motivoBloqueo: ''
  },
  {
    id: 'cli-ejemplo-1',
    nombre: 'Laura',
    apellidos: 'Navarro Gil',
    telefono: '611223344',
    rol: 'cliente',
    password: 'password123',
    bloqueado: false,
    bloqueadoHasta: null,
    motivoBloqueo: ''
  },
  {
    id: 'cli-ejemplo-2',
    nombre: 'María',
    apellidos: 'Pérez Soler',
    telefono: '622334455',
    rol: 'cliente',
    password: 'password123',
    bloqueado: false,
    bloqueadoHasta: null,
    motivoBloqueo: ''
  }
];

function cleanPhone(tel) {
  return (tel || '').toString().replace(/\D/g, '').trim();
}

function getNextBusinessDayStr() {
  const d = new Date();
  // Si es domingo (0), mover a lunes
  if (d.getDay() === 0) d.setDate(d.getDate() + 1);
  return formatLocalDate(d);
}

function buildInitialReservations() {
  const fechaEjemplo = getNextBusinessDayStr();
  const srvColor = DEFAULT_SERVICIOS.find((s) => s.id === 'srv-color-completa');
  const srvCorte = DEFAULT_SERVICIOS.find((s) => s.id === 'srv-corte-rapido');

  const segColor = buildAppointmentSegments(timeToMinutes('10:00'), [srvColor]);
  const segCorte = buildAppointmentSegments(timeToMinutes('10:30'), [srvCorte]);

  return [
    {
      id: 'res-demo-1',
      usuarioId: 'cli-ejemplo-1',
      profesionalId: DEFAULT_PROFESIONALES[0].id,
      profesionalNombre: 'Yadira',
      esNoRegistrado: false,
      nombreCliente: 'Laura Navarro Gil',
      telefonoCliente: '611223344',
      esBloqueo: false,
      motivoBloqueo: '',
      fecha: fechaEjemplo,
      horaInicio: segColor.horaInicio,
      horaFin: segColor.horaFin,
      serviciosDetalle: [srvColor],
      tramosActivos: segColor.tramosActivos,
      tramosExposicion: segColor.tramosExposicion,
      duracionTotal: segColor.duracionTotal,
      precioTotal: srvColor.precio,
      estado: 'confirmada',
      notas: 'Cita de muestra: durante la exposición (10:25–11:05) queda hueco libre.',
      creadaPorAdmin: false,
      createdAt: new Date().toISOString()
    },
    {
      id: 'res-demo-2',
      usuarioId: 'cli-ejemplo-2',
      profesionalId: DEFAULT_PROFESIONALES[0].id,
      profesionalNombre: 'Yadira',
      esNoRegistrado: false,
      nombreCliente: 'María Pérez Soler',
      telefonoCliente: '622334455',
      esBloqueo: false,
      motivoBloqueo: '',
      fecha: fechaEjemplo,
      horaInicio: segCorte.horaInicio,
      horaFin: segCorte.horaFin,
      serviciosDetalle: [srvCorte],
      tramosActivos: segCorte.tramosActivos,
      tramosExposicion: segCorte.tramosExposicion,
      duracionTotal: segCorte.duracionTotal,
      precioTotal: srvCorte.precio,
      estado: 'confirmada',
      notas: 'Encajada dentro de la exposición del tinte de las 10:00.',
      creadaPorAdmin: false,
      createdAt: new Date().toISOString()
    }
  ];
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

export function ensureInitialStorage() {
  if (typeof window === 'undefined') return;
  if (!localStorage.getItem(KEYS.USERS)) writeJson(KEYS.USERS, INITIAL_USERS);
  if (!localStorage.getItem(KEYS.PROS)) writeJson(KEYS.PROS, DEFAULT_PROFESIONALES);
  if (!localStorage.getItem(KEYS.SERVICES)) writeJson(KEYS.SERVICES, DEFAULT_SERVICIOS);
  if (!localStorage.getItem(KEYS.CONFIG)) writeJson(KEYS.CONFIG, DEFAULT_CONFIG);
  if (!localStorage.getItem(KEYS.EXCEPTIONS)) writeJson(KEYS.EXCEPTIONS, []);
  if (!localStorage.getItem(KEYS.RESERVATIONS)) writeJson(KEYS.RESERVATIONS, buildInitialReservations());
  if (!localStorage.getItem(KEYS.WAITLIST)) writeJson(KEYS.WAITLIST, []);
  if (!localStorage.getItem(KEYS.NOTIFICATIONS)) writeJson(KEYS.NOTIFICATIONS, []);
}

if (typeof window !== 'undefined') {
  ensureInitialStorage();
}

function emitUpdate(name = 'yadira_data_updated') {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(name));
  }
}

function mapReservationFromDb(row) {
  return {
    id: row.id,
    usuarioId: row.usuario_id,
    profesionalId: row.profesional_id || DEFAULT_PROFESIONALES[0].id,
    esNoRegistrado: Boolean(row.es_no_registrado),
    nombreCliente: row.nombre_cliente || '',
    telefonoCliente: row.telefono_cliente || '',
    esBloqueo: Boolean(row.es_bloqueo),
    motivoBloqueo: row.motivo_bloqueo || '',
    fecha: row.fecha,
    horaInicio: (row.hora_inicio || '').slice(0, 5),
    horaFin: (row.hora_fin || '').slice(0, 5),
    serviciosDetalle: Array.isArray(row.servicios_detalle) ? row.servicios_detalle : [],
    tramosActivos: Array.isArray(row.tramos_activos) ? row.tramos_activos : [],
    tramosExposicion: Array.isArray(row.tramos_exposicion) ? row.tramos_exposicion : [],
    duracionTotal: Number(row.duracion_total || 0),
    precioTotal: Number(row.precio_total || 0),
    estado: row.estado,
    notas: row.notas || '',
    creadaPorAdmin: Boolean(row.creada_por_admin),
    createdAt: row.created_at
  };
}

function mapServiceFromDb(row) {
  return {
    id: row.id,
    categoria: row.categoria,
    nombre: row.nombre,
    descripcion: row.descripcion || '',
    precio: Number(row.precio || 0),
    imagenUrl: row.imagen_url || '/images/srv-tratamiento.jpg',
    duracionAplicacion: Number(row.duracion_aplicacion || 30),
    duracionExposicion: Number(row.duracion_exposicion || 0),
    duracionAcabado: Number(row.duracion_acabado || 0),
    activo: row.activo !== false,
    orden: Number(row.orden || 1)
  };
}

export const dataApi = {
  isSupabaseConnected() {
    return Boolean(supabase);
  },

  getCurrentUser() {
    return readJson(KEYS.CURRENT_USER, null);
  },

  logout() {
    localStorage.removeItem(KEYS.CURRENT_USER);
    emitUpdate('yadira_user_updated');
    return { success: true };
  },

  async login(telefono, password) {
    const tel = cleanPhone(telefono);
    const pass = (password || '').trim();
    if (!tel || !pass) {
      return { success: false, message: 'Introduce tu teléfono y tu contraseña.' };
    }

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('telefono', tel)
          .eq('password_hash', pass)
          .maybeSingle();
        if (!error && data) {
          const user = {
            id: data.id,
            nombre: data.nombre,
            apellidos: data.apellidos,
            telefono: data.telefono,
            rol: data.rol,
            bloqueado: Boolean(data.bloqueado),
            bloqueadoHasta: data.bloqueado_hasta || null,
            motivoBloqueo: data.motivo_bloqueo || ''
          };
          writeJson(KEYS.CURRENT_USER, user);
          emitUpdate('yadira_user_updated');
          return { success: true, user };
        }
      } catch (e) {
        console.warn('Fallo login Supabase, usando respaldo local', e);
      }
    }

    const users = readJson(KEYS.USERS, []);
    const found = users.find(
      (u) => cleanPhone(u.telefono) === tel && (u.password || '').trim() === pass
    );
    if (!found) {
      return {
        success: false,
        message: 'Teléfono o contraseña incorrectos. Revísalo e inténtalo de nuevo.'
      };
    }

    const sessionUser = { ...found };
    delete sessionUser.password;
    writeJson(KEYS.CURRENT_USER, sessionUser);
    emitUpdate('yadira_user_updated');
    return { success: true, user: sessionUser };
  },

  async register({ nombre, apellidos, telefono, password }) {
    const tel = cleanPhone(telefono);
    if (!nombre?.trim() || !apellidos?.trim() || tel.length < 9 || !password?.trim()) {
      return {
        success: false,
        message: 'Completa nombre, apellidos, un teléfono válido (9 dígitos) y contraseña.'
      };
    }

    if (supabase) {
      try {
        const { data: existing } = await supabase
          .from('profiles')
          .select('id')
          .eq('telefono', tel)
          .maybeSingle();
        if (existing) {
          return { success: false, message: 'Ya existe una cuenta registrada con ese teléfono.' };
        }
        const { data, error } = await supabase
          .from('profiles')
          .insert({
            nombre: nombre.trim(),
            apellidos: apellidos.trim(),
            telefono: tel,
            password_hash: password.trim(),
            rol: 'cliente'
          })
          .select()
          .single();
        if (!error && data) {
          const user = {
            id: data.id,
            nombre: data.nombre,
            apellidos: data.apellidos,
            telefono: data.telefono,
            rol: data.rol,
            bloqueado: false
          };
          writeJson(KEYS.CURRENT_USER, user);
          emitUpdate('yadira_user_updated');
          return { success: true, user };
        }
      } catch (e) {
        console.warn('Error registro Supabase, usando respaldo local', e);
      }
    }

    const users = readJson(KEYS.USERS, []);
    if (users.some((u) => cleanPhone(u.telefono) === tel)) {
      return { success: false, message: 'Ya existe una cuenta registrada con ese teléfono.' };
    }

    const newUser = {
      id: `cli-${Date.now()}`,
      nombre: nombre.trim(),
      apellidos: apellidos.trim(),
      telefono: tel,
      rol: 'cliente',
      password: password.trim(),
      bloqueado: false,
      bloqueadoHasta: null,
      motivoBloqueo: ''
    };
    users.push(newUser);
    writeJson(KEYS.USERS, users);

    const sessionUser = { ...newUser };
    delete sessionUser.password;
    writeJson(KEYS.CURRENT_USER, sessionUser);
    emitUpdate('yadira_user_updated');
    return { success: true, user: sessionUser };
  },

  async updateProfile({ id, nombre, apellidos, telefono, currentPassword, newPassword }) {
    const tel = cleanPhone(telefono);
    if (!id || !nombre?.trim() || !apellidos?.trim() || tel.length < 9) {
      return { success: false, message: 'Nombre, apellidos y teléfono válido son obligatorios.' };
    }

    if (supabase) {
      try {
        const { data: dup } = await supabase
          .from('profiles')
          .select('id')
          .eq('telefono', tel)
          .neq('id', id)
          .maybeSingle();
        if (dup) {
          return { success: false, message: 'Ese teléfono ya está en uso por otra clienta.' };
        }

        const updatePayload = {
          nombre: nombre.trim(),
          apellidos: apellidos.trim(),
          telefono: tel,
          updated_at: new Date().toISOString()
        };

        if (newPassword?.trim()) {
          if (currentPassword?.trim()) {
            const { data: check } = await supabase
              .from('profiles')
              .select('password_hash')
              .eq('id', id)
              .single();
            if (check && check.password_hash !== currentPassword.trim()) {
              return { success: false, message: 'La contraseña actual no coincide.' };
            }
          }
          updatePayload.password_hash = newPassword.trim();
        }

        const { data, error } = await supabase
          .from('profiles')
          .update(updatePayload)
          .eq('id', id)
          .select()
          .single();

        if (!error && data) {
          const user = {
            id: data.id,
            nombre: data.nombre,
            apellidos: data.apellidos,
            telefono: data.telefono,
            rol: data.rol,
            bloqueado: Boolean(data.bloqueado),
            bloqueadoHasta: data.bloqueado_hasta || null,
            motivoBloqueo: data.motivo_bloqueo || ''
          };
          writeJson(KEYS.CURRENT_USER, user);
          emitUpdate('yadira_user_updated');
          return { success: true, user, message: 'Datos actualizados correctamente.' };
        }
      } catch (e) {
        console.warn('Error updateProfile Supabase', e);
      }
    }

    const users = readJson(KEYS.USERS, []);
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return { success: false, message: 'Cuenta no encontrada.' };
    if (users.some((u) => u.id !== id && cleanPhone(u.telefono) === tel)) {
      return { success: false, message: 'Ese teléfono ya está registrado en otra cuenta.' };
    }
    if (newPassword?.trim() && currentPassword?.trim()) {
      if ((users[idx].password || '').trim() !== currentPassword.trim()) {
        return { success: false, message: 'La contraseña actual no coincide.' };
      }
    }

    users[idx] = {
      ...users[idx],
      nombre: nombre.trim(),
      apellidos: apellidos.trim(),
      telefono: tel,
      password: newPassword?.trim() ? newPassword.trim() : users[idx].password
    };
    writeJson(KEYS.USERS, users);

    const sessionUser = { ...users[idx] };
    delete sessionUser.password;
    writeJson(KEYS.CURRENT_USER, sessionUser);
    emitUpdate('yadira_user_updated');
    return { success: true, user: sessionUser, message: 'Datos actualizados correctamente.' };
  },

  async getConfig() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('salon_config')
          .select('*')
          .eq('id', 1)
          .single();
        if (!error && data) {
          return {
            nombreSalon: data.nombre_salon,
            subtitulo: data.subtitulo,
            direccion: data.direccion,
            googleMapsUrl: data.google_maps_url,
            telefono: data.telefono,
            valoracion: Number(data.valoracion || 5.0),
            numResenas: Number(data.num_resenas || 24),
            avisoEspecial: data.aviso_especial || '',
            intervaloMinutos: Number(data.intervalo_minutos || 15),
            maxSimultaneasExposicion: Number(data.max_simultaneas_exposicion || 3),
            horariosSemanales: data.horarios_semanales || DEFAULT_CONFIG.horariosSemanales
          };
        }
      } catch (e) {
        console.warn('Fallback local getConfig', e);
      }
    }
    return readJson(KEYS.CONFIG, DEFAULT_CONFIG);
  },

  async saveConfig(newConfig) {
    if (supabase) {
      try {
        await supabase
          .from('salon_config')
          .update({
            nombre_salon: newConfig.nombreSalon,
            subtitulo: newConfig.subtitulo,
            direccion: newConfig.direccion,
            google_maps_url: newConfig.googleMapsUrl,
            telefono: newConfig.telefono,
            aviso_especial: newConfig.avisoEspecial || '',
            intervalo_minutos: Number(newConfig.intervaloMinutos || 15),
            max_simultaneas_exposicion: Number(newConfig.maxSimultaneasExposicion || 3),
            horarios_semanales: newConfig.horariosSemanales,
            updated_at: new Date().toISOString()
          })
          .eq('id', 1);
      } catch (e) {
        console.warn('Error guardando config Supabase', e);
      }
    }
    writeJson(KEYS.CONFIG, newConfig);
    emitUpdate();
    return { success: true };
  },

  async getProfesionales() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('profesionales')
          .select('*')
          .order('orden', { ascending: true });
        if (!error && data && data.length > 0) {
          return data.map((p) => ({
            id: p.id,
            nombre: p.nombre,
            especialidad: p.especialidad,
            colorIdentificador: p.color_identificador || '#3C4F37',
            activo: p.activo !== false,
            orden: Number(p.orden || 1)
          }));
        }
      } catch (e) {
        console.warn('Fallback local getProfesionales', e);
      }
    }
    return readJson(KEYS.PROS, DEFAULT_PROFESIONALES);
  },

  async saveProfesional(pro) {
    const pros = await this.getProfesionales();
    const record = {
      id: pro.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `pro-${Date.now()}`),
      nombre: pro.nombre.trim(),
      especialidad: (pro.especialidad || 'Estilista').trim(),
      colorIdentificador: pro.colorIdentificador || '#3C4F37',
      activo: pro.activo !== false,
      orden: Number(pro.orden || pros.length + 1)
    };

    if (supabase) {
      try {
        await supabase.from('profesionales').upsert({
          id: record.id,
          nombre: record.nombre,
          especialidad: record.especialidad,
          color_identificador: record.colorIdentificador,
          activo: record.activo,
          orden: record.orden
        });
      } catch (e) {
        console.warn('Error saveProfesional Supabase', e);
      }
    }

    const idx = pros.findIndex((p) => p.id === record.id);
    if (idx !== -1) pros[idx] = record;
    else pros.push(record);
    writeJson(KEYS.PROS, pros);
    emitUpdate();
    return { success: true, profesional: record };
  },

  async deleteProfesional(id) {
    const pros = (await this.getProfesionales()).filter((p) => p.id !== id);
    if (pros.length === 0) {
      return { success: false, message: 'Debe haber al menos una profesional activa en el salón.' };
    }
    if (supabase) {
      try {
        await supabase.from('profesionales').delete().eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    writeJson(KEYS.PROS, pros);
    emitUpdate();
    return { success: true };
  },

  async getServicios() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('servicios')
          .select('*')
          .order('orden', { ascending: true });
        if (!error && data && data.length > 0) {
          return data.map(mapServiceFromDb);
        }
      } catch (e) {
        console.warn('Fallback local getServicios', e);
      }
    }
    return readJson(KEYS.SERVICES, DEFAULT_SERVICIOS).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  },

  async saveServicio(srv) {
    const list = await this.getServicios();
    const record = {
      id: srv.id || `srv-${Date.now()}`,
      categoria: (srv.categoria || 'General').trim(),
      nombre: srv.nombre.trim(),
      descripcion: (srv.descripcion || '').trim(),
      precio: Number(srv.precio || 0),
      imagenUrl: srv.imagenUrl || '/images/srv-tratamiento.jpg',
      duracionAplicacion: Math.max(5, Number(srv.duracionAplicacion || 15)),
      duracionExposicion: Math.max(0, Number(srv.duracionExposicion || 0)),
      duracionAcabado: Math.max(0, Number(srv.duracionAcabado || 0)),
      activo: srv.activo !== false,
      orden: Number(srv.orden || list.length + 1)
    };

    if (supabase) {
      try {
        await supabase.from('servicios').upsert({
          id: record.id,
          categoria: record.categoria,
          nombre: record.nombre,
          descripcion: record.descripcion,
          precio: record.precio,
          imagen_url: record.imagenUrl,
          duracion_aplicacion: record.duracionAplicacion,
          duracion_exposicion: record.duracionExposicion,
          duracion_acabado: record.duracionAcabado,
          activo: record.activo,
          orden: record.orden,
          updated_at: new Date().toISOString()
        });
      } catch (e) {
        console.warn('Error saveServicio Supabase', e);
      }
    }

    const idx = list.findIndex((s) => s.id === record.id);
    if (idx !== -1) list[idx] = record;
    else list.push(record);
    writeJson(KEYS.SERVICES, list);
    emitUpdate();
    return { success: true, servicio: record };
  },

  async deleteServicio(id) {
    if (supabase) {
      try {
        await supabase.from('servicios').delete().eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    const list = (await this.getServicios()).filter((s) => s.id !== id);
    writeJson(KEYS.SERVICES, list);
    emitUpdate();
    return { success: true };
  },

  async getExceptions() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('excepciones_horario')
          .select('*')
          .order('fecha', { ascending: true });
        if (!error && data) {
          return data.map((ex) => ({
            id: ex.id,
            fecha: ex.fecha,
            abierto: Boolean(ex.abierto),
            horaApertura: ex.hora_apertura ? ex.hora_apertura.slice(0, 5) : '09:30',
            pausaInicio: ex.pausa_inicio ? ex.pausa_inicio.slice(0, 5) : null,
            pausaFin: ex.pausa_fin ? ex.pausa_fin.slice(0, 5) : null,
            horaCierre: ex.hora_cierre ? ex.hora_cierre.slice(0, 5) : '14:00',
            motivo: ex.motivo || ''
          }));
        }
      } catch (e) {
        console.warn('Fallback local getExceptions', e);
      }
    }
    return readJson(KEYS.EXCEPTIONS, []);
  },

  async saveException(ex) {
    const record = {
      id: ex.id || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `exc-${Date.now()}`),
      fecha: ex.fecha,
      abierto: Boolean(ex.abierto),
      horaApertura: ex.abierto ? ex.horaApertura || '09:30' : null,
      pausaInicio: ex.abierto && ex.pausaInicio ? ex.pausaInicio : null,
      pausaFin: ex.abierto && ex.pausaFin ? ex.pausaFin : null,
      horaCierre: ex.abierto ? ex.horaCierre || '14:00' : null,
      motivo: (ex.motivo || '').trim()
    };

    if (supabase) {
      try {
        await supabase.from('excepciones_horario').upsert(
          {
            fecha: record.fecha,
            abierto: record.abierto,
            hora_apertura: record.horaApertura,
            pausa_inicio: record.pausaInicio,
            pausa_fin: record.pausaFin,
            hora_cierre: record.horaCierre,
            motivo: record.motivo
          },
          { onConflict: 'fecha' }
        );
      } catch (e) {
        console.warn('Error saveException Supabase', e);
      }
    }

    const list = await this.getExceptions();
    const idx = list.findIndex((item) => item.fecha === record.fecha);
    if (idx !== -1) list[idx] = record;
    else list.push(record);
    writeJson(KEYS.EXCEPTIONS, list);
    emitUpdate();
    return { success: true };
  },

  async deleteException(fechaOrId) {
    if (supabase) {
      try {
        await supabase.from('excepciones_horario').delete().or(`id.eq.${fechaOrId},fecha.eq.${fechaOrId}`);
      } catch (e) {
        console.warn(e);
      }
    }
    const list = (await this.getExceptions()).filter((e) => e.id !== fechaOrId && e.fecha !== fechaOrId);
    writeJson(KEYS.EXCEPTIONS, list);
    emitUpdate();
    return { success: true };
  },

  async getReservations() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('reservas')
          .select('*')
          .order('fecha', { ascending: true })
          .order('hora_inicio', { ascending: true });
        if (!error && data) {
          return data.map(mapReservationFromDb);
        }
      } catch (e) {
        console.warn('Fallback local getReservations', e);
      }
    }
    return readJson(KEYS.RESERVATIONS, []);
  },

  async getUserBlockedStatus(usuarioId, telefono) {
    const tel = cleanPhone(telefono);
    const users = await this.getUsers();
    const user = users.find((u) => (usuarioId && u.id === usuarioId) || (tel && cleanPhone(u.telefono) === tel));
    if (!user || !user.bloqueado) return { isBlocked: false };

    if (user.bloqueadoHasta && new Date(user.bloqueadoHasta).getTime() <= Date.now()) {
      await this.unblockUser(user.id, user.telefono);
      return { isBlocked: false };
    }
    return {
      isBlocked: true,
      bloqueadoHasta: user.bloqueadoHasta,
      motivo: user.motivoBloqueo || 'Cuenta bloqueada temporalmente por inasistencia'
    };
  },

  async createReservation({
    usuarioId = null,
    profesionalId,
    nombreCliente,
    telefonoCliente,
    fecha,
    horaInicio,
    selectedServices,
    notas = '',
    creadaPorAdmin = false,
    esNoRegistrado = false,
    esBloqueo = false,
    motivoBloqueo = ''
  }) {
    if (!fecha || !horaInicio) {
      return { success: false, message: 'Selecciona una fecha y una hora válidas.' };
    }

    // Comprobar si la clienta está bloqueada (salvo si la agenda Yadira manualmente o es un bloqueo de franja)
    if (!creadaPorAdmin && !esBloqueo && (usuarioId || telefonoCliente)) {
      const blk = await this.getUserBlockedStatus(usuarioId, telefonoCliente);
      if (blk.isBlocked) {
        return {
          success: false,
          message: `Tu cuenta está temporalmente restringida (${blk.motivo}). Contacta con el salón.`
        };
      }
    }

    const [config, exceptions, reservations, profesionales] = await Promise.all([
      this.getConfig(),
      this.getExceptions(),
      this.getReservations(),
      this.getProfesionales()
    ]);

    const targetPro =
      profesionalId ||
      (profesionales.find((p) => p.activo !== false) || DEFAULT_PROFESIONALES[0]).id;

    const servicesForCalc = esBloqueo
      ? [
          {
            id: 'bloqueo',
            nombre: motivoBloqueo || 'Franja bloqueada',
            precio: 0,
            duracionAplicacion: selectedServices?.[0]?.duracionAplicacion || 30,
            duracionExposicion: 0,
            duracionAcabado: 0
          }
        ]
      : selectedServices;

    const startMin = timeToMinutes(horaInicio);
    const check = canPlaceAppointment({
      dateStr: fecha,
      startMin,
      selectedServices: servicesForCalc,
      profesionalId: targetPro,
      reservations,
      config,
      exceptions,
      nowDate: creadaPorAdmin ? null : new Date()
    });

    if (!check.available) {
      return {
        success: false,
        message: 'Este horario acaba de ocuparse o no encaja con los tiempos activos. Elige otra hora.'
      };
    }

    const segs = check.segments;
    const precioTotal = esBloqueo
      ? 0
      : servicesForCalc.reduce((acc, s) => acc + Number(s.precio || 0), 0);

    const proObj = profesionales.find((p) => p.id === targetPro);
    const newId =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `res-${Date.now()}`;

    const record = {
      id: newId,
      usuarioId: esBloqueo || esNoRegistrado ? null : usuarioId,
      profesionalId: targetPro,
      profesionalNombre: proObj?.nombre || 'Yadira',
      esNoRegistrado,
      nombreCliente: esBloqueo ? motivoBloqueo || 'Franja bloqueada' : nombreCliente,
      telefonoCliente: cleanPhone(telefonoCliente),
      esBloqueo,
      motivoBloqueo,
      fecha,
      horaInicio: segs.horaInicio,
      horaFin: segs.horaFin,
      serviciosDetalle: servicesForCalc,
      tramosActivos: segs.tramosActivos,
      tramosExposicion: segs.tramosExposicion,
      duracionTotal: segs.duracionTotal,
      precioTotal,
      estado: esBloqueo ? 'bloqueada' : 'confirmada',
      notas: notas.trim(),
      creadaPorAdmin,
      createdAt: new Date().toISOString()
    };

    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('reservas')
          .insert({
            id: record.id,
            usuario_id: record.usuarioId,
            profesional_id: record.profesionalId,
            es_no_registrado: record.esNoRegistrado,
            nombre_cliente: record.nombreCliente,
            telefono_cliente: record.telefonoCliente,
            es_bloqueo: record.esBloqueo,
            motivo_bloqueo: record.motivoBloqueo,
            fecha: record.fecha,
            hora_inicio: `${record.horaInicio}:00`,
            hora_fin: `${record.horaFin}:00`,
            servicios_detalle: record.serviciosDetalle,
            tramos_activos: record.tramosActivos,
            tramos_exposicion: record.tramosExposicion,
            duracion_total: record.duracionTotal,
            precio_total: record.precioTotal,
            estado: record.estado,
            notas: record.notas,
            creada_por_admin: record.creadaPorAdmin
          })
          .select()
          .single();

        if (error) {
          return {
            success: false,
            message: error.message || 'No se pudo confirmar la reserva por un conflicto de horario.'
          };
        }
        if (data) {
          const mapped = mapReservationFromDb(data);
          emitUpdate();
          return { success: true, reservation: mapped };
        }
      } catch (e) {
        console.warn('Error insertando reserva Supabase', e);
      }
    }

    const current = readJson(KEYS.RESERVATIONS, []);
    current.push(record);
    writeJson(KEYS.RESERVATIONS, current);
    emitUpdate();
    return { success: true, reservation: record };
  },

  async cancelReservation(reservationId) {
    const reservations = await this.getReservations();
    const target = reservations.find((r) => r.id === reservationId);
    if (!target) return { success: false, message: 'Cita no encontrada.' };

    if (supabase) {
      try {
        await supabase
          .from('reservas')
          .update({ estado: 'cancelada', updated_at: new Date().toISOString() })
          .eq('id', reservationId);
      } catch (e) {
        console.warn('Error cancelReservation Supabase', e);
      }
    }

    const localRes = readJson(KEYS.RESERVATIONS, []);
    const idx = localRes.findIndex((r) => r.id === reservationId);
    if (idx !== -1) {
      localRes[idx] = { ...localRes[idx], estado: 'cancelada' };
      writeJson(KEYS.RESERVATIONS, localRes);
    }

    // Comprobar lista de espera de ese día para avisar automáticamente si ya cabe
    await this.notifyWaitlistForDate(target.fecha);
    emitUpdate();
    return { success: true };
  },

  async deleteReservation(reservationId) {
    const reservations = await this.getReservations();
    const target = reservations.find((r) => r.id === reservationId);

    if (supabase) {
      try {
        await supabase.from('reservas').delete().eq('id', reservationId);
      } catch (e) {
        console.warn(e);
      }
    }
    const localRes = readJson(KEYS.RESERVATIONS, []).filter((r) => r.id !== reservationId);
    writeJson(KEYS.RESERVATIONS, localRes);
    if (target?.fecha) {
      await this.notifyWaitlistForDate(target.fecha);
    }
    emitUpdate();
    return { success: true };
  },

  // Lista de Espera y Avisos internos
  async getWaitlist() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('lista_espera')
          .select('*')
          .order('created_at', { ascending: true });
        if (!error && data) {
          return data.map((w) => ({
            id: w.id,
            usuarioId: w.usuario_id,
            nombre: w.nombre,
            telefono: w.telefono,
            fecha: w.fecha,
            serviciosDetalle: Array.isArray(w.servicios_detalle) ? w.servicios_detalle : [],
            duracionTotal: Number(w.duracion_total || 30),
            preferenciaHoraria: w.preferencia_horaria || 'cualquiera',
            estado: w.estado,
            huecoLiberado: w.hueco_liberado,
            notas: w.notas || '',
            createdAt: w.created_at
          }));
        }
      } catch (e) {
        console.warn('Fallback local getWaitlist', e);
      }
    }
    return readJson(KEYS.WAITLIST, []);
  },

  async joinWaitlist({ usuarioId, nombre, telefono, fecha, serviciosDetalle, preferenciaHoraria = 'cualquiera', notas = '' }) {
    const duracionTotal = (serviciosDetalle || []).reduce(
      (acc, s) =>
        acc +
        Number(s.duracionAplicacion || 0) +
        Number(s.duracionExposicion || 0) +
        Number(s.duracionAcabado || 0),
      0
    );
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `wl-${Date.now()}`;
    const record = {
      id,
      usuarioId: usuarioId || null,
      nombre: nombre.trim(),
      telefono: cleanPhone(telefono),
      fecha,
      serviciosDetalle: serviciosDetalle || [],
      duracionTotal,
      preferenciaHoraria,
      estado: 'en_espera',
      huecoLiberado: null,
      notas: notas.trim(),
      createdAt: new Date().toISOString()
    };

    if (supabase) {
      try {
        await supabase.from('lista_espera').insert({
          id: record.id,
          usuario_id: record.usuarioId,
          nombre: record.nombre,
          telefono: record.telefono,
          fecha: record.fecha,
          servicios_detalle: record.serviciosDetalle,
          duracion_total: record.duracionTotal,
          preferencia_horaria: record.preferenciaHoraria,
          estado: 'en_espera',
          notas: record.notas
        });
      } catch (e) {
        console.warn('Error joinWaitlist Supabase', e);
      }
    }

    const list = readJson(KEYS.WAITLIST, []);
    list.push(record);
    writeJson(KEYS.WAITLIST, list);
    emitUpdate();
    return { success: true, item: record };
  },

  async updateWaitlistStatus(id, estado) {
    if (supabase) {
      try {
        await supabase
          .from('lista_espera')
          .update({ estado, updated_at: new Date().toISOString() })
          .eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    const list = readJson(KEYS.WAITLIST, []).map((w) => (w.id === id ? { ...w, estado } : w));
    writeJson(KEYS.WAITLIST, list);
    emitUpdate();
    return { success: true };
  },

  async deleteWaitlistItem(id) {
    if (supabase) {
      try {
        await supabase.from('lista_espera').delete().eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    const list = readJson(KEYS.WAITLIST, []).filter((w) => w.id !== id);
    writeJson(KEYS.WAITLIST, list);
    emitUpdate();
    return { success: true };
  },

  async notifyWaitlistForDate(fecha) {
    const [waitlist, config, exceptions, reservations, profesionales] = await Promise.all([
      this.getWaitlist(),
      this.getConfig(),
      this.getExceptions(),
      this.getReservations(),
      this.getProfesionales()
    ]);

    const pending = waitlist.filter((w) => w.fecha === fecha && w.estado === 'en_espera');
    if (pending.length === 0) return;

    for (const item of pending) {
      if (!item.serviciosDetalle || item.serviciosDetalle.length === 0) continue;
      const slots = getAvailableSlots({
        dateStr: fecha,
        selectedServices: item.serviciosDetalle,
        profesionalId: 'any',
        profesionales,
        reservations,
        config,
        exceptions
      });

      const matching = slots.filter((sl) => {
        if (item.preferenciaHoraria === 'manana') return sl.startMin < 14 * 60;
        if (item.preferenciaHoraria === 'tarde') return sl.startMin >= 14 * 60;
        return true;
      });

      if (matching.length > 0) {
        const bestSlot = matching[0];
        await this.createNotification({
          usuarioId: item.usuarioId,
          telefono: item.telefono,
          titulo: 'Hueco disponible en Yadira Nature',
          mensaje: `Se ha liberado un hueco el ${fecha} a las ${bestSlot.horaInicio} para tu tratamiento.`,
          tipo: 'hueco_libre',
          datos: {
            fecha,
            horaInicio: bestSlot.horaInicio,
            horaFin: bestSlot.horaFin,
            serviciosDetalle: item.serviciosDetalle,
            waitlistId: item.id
          }
        });
        await this.updateWaitlistStatus(item.id, 'notificado');
      }
    }
  },

  async getNotificationsForUser(telefono) {
    const tel = cleanPhone(telefono);
    if (!tel) return [];
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('notificaciones')
          .select('*')
          .eq('telefono', tel)
          .order('created_at', { ascending: false });
        if (!error && data) {
          return data.map((n) => ({
            id: n.id,
            usuarioId: n.usuario_id,
            telefono: n.telefono,
            titulo: n.titulo,
            mensaje: n.mensaje,
            leida: Boolean(n.leida),
            tipo: n.tipo,
            datos: n.datos || {},
            createdAt: n.created_at
          }));
        }
      } catch (e) {
        console.warn('Fallback local getNotifications', e);
      }
    }
    return readJson(KEYS.NOTIFICATIONS, [])
      .filter((n) => cleanPhone(n.telefono) === tel)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  },

  async createNotification({ usuarioId = null, telefono, titulo, mensaje, tipo = 'info', datos = {} }) {
    const tel = cleanPhone(telefono);
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `not-${Date.now()}`;
    const record = {
      id,
      usuarioId,
      telefono: tel,
      titulo,
      mensaje,
      leida: false,
      tipo,
      datos,
      createdAt: new Date().toISOString()
    };

    if (supabase) {
      try {
        await supabase.from('notificaciones').insert({
          id: record.id,
          usuario_id: record.usuarioId,
          telefono: record.telefono,
          titulo: record.titulo,
          mensaje: record.mensaje,
          leida: false,
          tipo: record.tipo,
          datos: record.datos
        });
      } catch (e) {
        console.warn(e);
      }
    }

    const list = readJson(KEYS.NOTIFICATIONS, []);
    list.push(record);
    writeJson(KEYS.NOTIFICATIONS, list);
    emitUpdate();
    return { success: true };
  },

  async markNotificationRead(id) {
    if (supabase) {
      try {
        await supabase.from('notificaciones').update({ leida: true }).eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    const list = readJson(KEYS.NOTIFICATIONS, []).map((n) => (n.id === id ? { ...n, leida: true } : n));
    writeJson(KEYS.NOTIFICATIONS, list);
    emitUpdate();
    return { success: true };
  },

  // Gestión de clientas (Admin)
  async getUsers() {
    if (supabase) {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .order('nombre', { ascending: true });
        if (!error && data) {
          return data.map((u) => ({
            id: u.id,
            nombre: u.nombre,
            apellidos: u.apellidos,
            telefono: u.telefono,
            rol: u.rol,
            bloqueado: Boolean(u.bloqueado),
            bloqueadoHasta: u.bloqueado_hasta || null,
            motivoBloqueo: u.motivo_bloqueo || '',
            createdAt: u.created_at
          }));
        }
      } catch (e) {
        console.warn('Fallback local getUsers', e);
      }
    }
    return readJson(KEYS.USERS, []);
  },

  async addUser({ nombre, apellidos, telefono, password, rol = 'cliente' }) {
    const tel = cleanPhone(telefono);
    if (!nombre?.trim() || !apellidos?.trim() || tel.length < 9) {
      return { success: false, message: 'Nombre, apellidos y teléfono válido son obligatorios.' };
    }
    const users = await this.getUsers();
    if (users.some((u) => cleanPhone(u.telefono) === tel)) {
      return { success: false, message: 'Ya existe una cuenta con ese teléfono.' };
    }
    const pass = password?.trim() || tel;
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `cli-${Date.now()}`;
    const record = {
      id,
      nombre: nombre.trim(),
      apellidos: apellidos.trim(),
      telefono: tel,
      rol,
      password: pass,
      bloqueado: false,
      bloqueadoHasta: null,
      motivoBloqueo: ''
    };

    if (supabase) {
      try {
        await supabase.from('profiles').insert({
          id: record.id,
          nombre: record.nombre,
          apellidos: record.apellidos,
          telefono: record.telefono,
          rol: record.rol,
          password_hash: pass
        });
      } catch (e) {
        console.warn(e);
      }
    }

    const localUsers = readJson(KEYS.USERS, []);
    localUsers.push(record);
    writeJson(KEYS.USERS, localUsers);
    emitUpdate();
    return { success: true, user: record };
  },

  async updateUser(id, { nombre, apellidos, telefono, rol }) {
    const tel = cleanPhone(telefono);
    if (supabase) {
      try {
        await supabase
          .from('profiles')
          .update({
            nombre: nombre.trim(),
            apellidos: apellidos.trim(),
            telefono: tel,
            rol
          })
          .eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    const localUsers = readJson(KEYS.USERS, []);
    const idx = localUsers.findIndex((u) => u.id === id);
    if (idx !== -1) {
      localUsers[idx] = {
        ...localUsers[idx],
        nombre: nombre.trim(),
        apellidos: apellidos.trim(),
        telefono: tel,
        rol
      };
      writeJson(KEYS.USERS, localUsers);
    }
    emitUpdate();
    return { success: true };
  },

  async deleteUser(id) {
    if (supabase) {
      try {
        await supabase.from('profiles').delete().eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    writeJson(
      KEYS.USERS,
      readJson(KEYS.USERS, []).filter((u) => u.id !== id)
    );
    emitUpdate();
    return { success: true };
  },

  async resetPassword(id, telefono) {
    const pass = cleanPhone(telefono);
    if (supabase) {
      try {
        await supabase.from('profiles').update({ password_hash: pass }).eq('id', id);
      } catch (e) {
        console.warn(e);
      }
    }
    const localUsers = readJson(KEYS.USERS, []);
    const idx = localUsers.findIndex((u) => u.id === id);
    if (idx !== -1) {
      localUsers[idx].password = pass;
      writeJson(KEYS.USERS, localUsers);
    }
    return { success: true, nuevoPassword: pass };
  },

  async blockUser({ userId, telefono, dias = 14, motivo = 'No asistencia sin aviso previo' }) {
    const until = new Date();
    until.setDate(until.getDate() + (parseInt(dias, 10) || 14));
    const hastaISO = until.toISOString();
    const tel = cleanPhone(telefono);

    if (supabase) {
      try {
        await supabase
          .from('profiles')
          .update({
            bloqueado: true,
            bloqueado_hasta: hastaISO,
            motivo_bloqueo: motivo
          })
          .eq('id', userId);
      } catch (e) {
        console.warn(e);
      }
    }
    const localUsers = readJson(KEYS.USERS, []).map((u) =>
      u.id === userId || (tel && cleanPhone(u.telefono) === tel)
        ? { ...u, bloqueado: true, bloqueadoHasta: hastaISO, motivoBloqueo: motivo }
        : u
    );
    writeJson(KEYS.USERS, localUsers);
    emitUpdate();
    return { success: true };
  },

  async unblockUser(userId, telefono) {
    const tel = cleanPhone(telefono);
    if (supabase) {
      try {
        await supabase
          .from('profiles')
          .update({ bloqueado: false, bloqueado_hasta: null, motivo_bloqueo: null })
          .eq('id', userId);
      } catch (e) {
        console.warn(e);
      }
    }
    const localUsers = readJson(KEYS.USERS, []).map((u) =>
      u.id === userId || (tel && cleanPhone(u.telefono) === tel)
        ? { ...u, bloqueado: false, bloqueadoHasta: null, motivoBloqueo: '' }
        : u
    );
    writeJson(KEYS.USERS, localUsers);
    emitUpdate();
    return { success: true };
  }
};
