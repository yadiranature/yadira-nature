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
  USERS: 'yadira_nature_users_v2',
  PROS: 'yadira_nature_profesionales_v1',
  SERVICES: 'yadira_nature_servicios_v1',
  CONFIG: 'yadira_nature_config_v2',
  EXCEPTIONS: 'yadira_nature_exceptions_v1',
  RESERVATIONS: 'yadira_nature_reservations_v1',
  WAITLIST: 'yadira_nature_waitlist_v1',
  NOTIFICATIONS: 'yadira_nature_notifications_v1',
  CURRENT_USER: 'yadira_nature_current_user_v2',
  SESSION_TOKEN: 'yadira_nature_session_token_v1'
};

export const LEGAL_VERSION = '1.0';

export const DEFAULT_CONFIG = {
  nombreSalon: 'Yadira Nature',
  subtitulo: 'Peluquería Natural y Vegana',
  descripcionSalon:
    'Peluquería natural, orgánica y vegana en Vilamarxant. Coloración sin amoníaco, barros, tratamientos botánicos y cuidado respetuoso del cabello.',
  direccion: 'C. Ausiàs March, 10, 46191 Vilamarxant, Valencia',
  googleMapsUrl:
    'https://www.google.com/maps/place/Yadira+Nature/@39.570762,-0.627575,20z',
  telefono: '656 42 38 57',
  emailContacto: 'hola@yadiranature.es',
  instagramUrl: '',
  whatsappNumero: '656423857',
  fotoSalonUrl: '/images/salon-avatar.jpg',
  temaVisual: 'olivo',
  textoFooter: 'Peluquería Natural y Vegana · Cuidado capilar respetuoso en Vilamarxant',
  valoracion: 5.0,
  numResenas: 24,
  mostrarValoracion: true,
  avisoEspecial: '',
  intervaloMinutos: 15,
  maxSimultaneasExposicion: 3,
  horasAntelacionCancelacion: 12,
  diasMaxReserva: 60,
  datosLegales: {
    titular: 'Yadira Esteve · Yadira Nature',
    nif: 'Pendiente de completar en Panel Yadira',
    domicilio: 'C. Ausiàs March, 10, 46191 Vilamarxant, Valencia',
    emailRgpd: 'hola@yadiranature.es',
    telefonoLegal: '656 42 38 57',
    registro: 'Actividad profesional en España',
    condicionesReserva:
      'Las citas pueden cancelarse o modificarse desde tu área personal con la antelación mínima configurada por el salón. En caso de no asistencia reiterada sin aviso previo, el salón podrá restringir temporalmente la reserva online.'
  },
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

// Datos locales solo para desarrollo sin Supabase configurado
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
    motivoBloqueo: '',
    privacidadAceptadaAt: new Date().toISOString()
  }
];

function cleanPhone(tel) {
  return (tel || '').toString().replace(/\D/g, '').trim();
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

function getSessionToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(KEYS.SESSION_TOKEN) || '';
}

function setSessionToken(token) {
  if (typeof window === 'undefined') return;
  if (token) localStorage.setItem(KEYS.SESSION_TOKEN, token);
  else localStorage.removeItem(KEYS.SESSION_TOKEN);
}

export function ensureInitialStorage() {
  if (typeof window === 'undefined' || supabase) return;
  if (!localStorage.getItem(KEYS.USERS)) writeJson(KEYS.USERS, INITIAL_USERS);
  if (!localStorage.getItem(KEYS.PROS)) writeJson(KEYS.PROS, DEFAULT_PROFESIONALES);
  if (!localStorage.getItem(KEYS.SERVICES)) writeJson(KEYS.SERVICES, DEFAULT_SERVICIOS);
  if (!localStorage.getItem(KEYS.CONFIG)) writeJson(KEYS.CONFIG, DEFAULT_CONFIG);
  if (!localStorage.getItem(KEYS.EXCEPTIONS)) writeJson(KEYS.EXCEPTIONS, []);
  if (!localStorage.getItem(KEYS.RESERVATIONS)) writeJson(KEYS.RESERVATIONS, []);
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

function mapConfigFromDb(row) {
  return {
    nombreSalon: row.nombre_salon || DEFAULT_CONFIG.nombreSalon,
    subtitulo: row.subtitulo || DEFAULT_CONFIG.subtitulo,
    descripcionSalon: row.descripcion_salon ?? DEFAULT_CONFIG.descripcionSalon,
    direccion: row.direccion || DEFAULT_CONFIG.direccion,
    googleMapsUrl: row.google_maps_url || DEFAULT_CONFIG.googleMapsUrl,
    telefono: row.telefono || DEFAULT_CONFIG.telefono,
    emailContacto: row.email_contacto ?? DEFAULT_CONFIG.emailContacto,
    instagramUrl: row.instagram_url ?? '',
    whatsappNumero: row.whatsapp_numero ?? DEFAULT_CONFIG.whatsappNumero,
    fotoSalonUrl: row.foto_salon_url || DEFAULT_CONFIG.fotoSalonUrl,
    temaVisual: row.tema_visual || 'olivo',
    textoFooter: row.texto_footer ?? DEFAULT_CONFIG.textoFooter,
    valoracion: Number(row.valoracion || 5.0),
    numResenas: Number(row.num_resenas || 24),
    mostrarValoracion: row.mostrar_valoracion !== false,
    avisoEspecial: row.aviso_especial || '',
    intervaloMinutos: Number(row.intervalo_minutos || 15),
    maxSimultaneasExposicion: Number(row.max_simultaneas_exposicion || 3),
    horasAntelacionCancelacion: Number(row.horas_antelacion_cancelacion ?? 12),
    diasMaxReserva: Number(row.dias_max_reserva ?? 60),
    datosLegales: {
      ...DEFAULT_CONFIG.datosLegales,
      ...(row.datos_legales || {})
    },
    horariosSemanales: row.horarios_semanales || DEFAULT_CONFIG.horariosSemanales
  };
}

export const dataApi = {
  isSupabaseConnected() {
    return Boolean(supabase);
  },

  getCurrentUser() {
    if (supabase && !getSessionToken()) {
      localStorage.removeItem(KEYS.CURRENT_USER);
      return null;
    }
    return readJson(KEYS.CURRENT_USER, null);
  },

  async refreshSession() {
    if (!supabase) return this.getCurrentUser();
    const token = getSessionToken();
    if (!token) {
      localStorage.removeItem(KEYS.CURRENT_USER);
      return null;
    }
    const { data, error } = await supabase.rpc('yn_get_session', { p_token: token });
    if (error || !data?.valid) {
      setSessionToken('');
      localStorage.removeItem(KEYS.CURRENT_USER);
      return null;
    }
    writeJson(KEYS.CURRENT_USER, data.user);
    return data.user;
  },

  async logout() {
    const token = getSessionToken();
    if (supabase && token) {
      try {
        await supabase.rpc('yn_logout', { p_token: token });
      } catch {
        // Ignorar errores de red al cerrar sesión
      }
    }
    setSessionToken('');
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
      const { data, error } = await supabase.rpc('yn_login', {
        p_telefono: tel,
        p_password: pass
      });
      if (error) {
        return { success: false, message: 'No se pudo conectar con el servidor.' };
      }
      if (!data?.success) {
        return { success: false, message: data?.message || 'Credenciales incorrectas.' };
      }
      setSessionToken(data.token);
      writeJson(KEYS.CURRENT_USER, data.user);
      emitUpdate('yadira_user_updated');
      return { success: true, user: data.user };
    }

    const users = readJson(KEYS.USERS, []);
    const found = users.find(
      (u) => cleanPhone(u.telefono) === tel && (u.password || '').trim() === pass
    );
    if (!found) {
      return { success: false, message: 'Teléfono o contraseña incorrectos.' };
    }
    const sessionUser = { ...found };
    delete sessionUser.password;
    writeJson(KEYS.CURRENT_USER, sessionUser);
    emitUpdate('yadira_user_updated');
    return { success: true, user: sessionUser };
  },

  async register({ nombre, apellidos, telefono, password, aceptaPrivacidad }) {
    if (!aceptaPrivacidad) {
      return {
        success: false,
        message: 'Debes aceptar la Política de Privacidad y las Condiciones de Reserva.'
      };
    }
    const tel = cleanPhone(telefono);
    if (!nombre?.trim() || !apellidos?.trim() || tel.length < 9 || (password || '').trim().length < 6) {
      return {
        success: false,
        message: 'Completa tus datos (teléfono de 9 dígitos y contraseña de al menos 6 caracteres).'
      };
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('yn_register', {
        p_nombre: nombre.trim(),
        p_apellidos: apellidos.trim(),
        p_telefono: tel,
        p_password: password.trim(),
        p_acepta_privacidad: true,
        p_version_legal: LEGAL_VERSION
      });
      if (error) {
        return { success: false, message: 'No se pudo completar el registro.' };
      }
      if (!data?.success) {
        return { success: false, message: data?.message || 'Error al registrar.' };
      }
      setSessionToken(data.token);
      writeJson(KEYS.CURRENT_USER, data.user);
      emitUpdate('yadira_user_updated');
      return { success: true, user: data.user };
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
      motivoBloqueo: '',
      privacidadAceptadaAt: new Date().toISOString()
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
    if (!nombre?.trim() || !apellidos?.trim() || tel.length < 9) {
      return { success: false, message: 'Nombre, apellidos y teléfono válido son obligatorios.' };
    }

    if (supabase) {
      const { data, error } = await supabase.rpc('yn_update_profile', {
        p_token: getSessionToken(),
        p_nombre: nombre.trim(),
        p_apellidos: apellidos.trim(),
        p_telefono: tel,
        p_current_password: currentPassword || '',
        p_new_password: newPassword || ''
      });
      if (error || !data?.success) {
        return { success: false, message: data?.message || 'No se pudo actualizar tu perfil.' };
      }
      writeJson(KEYS.CURRENT_USER, data.user);
      emitUpdate('yadira_user_updated');
      return { success: true, user: data.user, message: data.message };
    }

    const users = readJson(KEYS.USERS, []);
    const idx = users.findIndex((u) => u.id === id);
    if (idx === -1) return { success: false, message: 'Cuenta no encontrada.' };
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

  async exportMyData() {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_export_my_data', {
        p_token: getSessionToken()
      });
      if (error || !data?.success) {
        return { success: false, message: data?.message || 'No se pudieron exportar tus datos.' };
      }
      return { success: true, data: data.exportacion };
    }
    const user = this.getCurrentUser();
    const res = readJson(KEYS.RESERVATIONS, []).filter((r) => r.usuarioId === user?.id);
    return { success: true, data: { perfil: user, citas: res } };
  },

  async deleteMyAccount(password) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_delete_my_account', {
        p_token: getSessionToken(),
        p_password: password
      });
      if (error || !data?.success) {
        return { success: false, message: data?.message || 'No se pudo eliminar la cuenta.' };
      }
      setSessionToken('');
      localStorage.removeItem(KEYS.CURRENT_USER);
      emitUpdate('yadira_user_updated');
      return { success: true };
    }
    const user = this.getCurrentUser();
    writeJson(
      KEYS.USERS,
      readJson(KEYS.USERS, []).filter((u) => u.id !== user?.id)
    );
    localStorage.removeItem(KEYS.CURRENT_USER);
    emitUpdate('yadira_user_updated');
    return { success: true };
  },

  async getConfig() {
    if (supabase) {
      const { data, error } = await supabase
        .from('salon_config')
        .select('*')
        .eq('id', 1)
        .single();
      if (!error && data) return mapConfigFromDb(data);
    }
    return readJson(KEYS.CONFIG, DEFAULT_CONFIG);
  },

  async saveConfig(newConfig) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_save_config', {
        p_token: getSessionToken(),
        p_cfg: newConfig
      });
      if (error || !data?.success) {
        return { success: false, message: error?.message || 'No autorizado para guardar configuración.' };
      }
      emitUpdate();
      return { success: true };
    }
    writeJson(KEYS.CONFIG, newConfig);
    emitUpdate();
    return { success: true };
  },

  async getProfesionales() {
    if (supabase) {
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
    }
    return readJson(KEYS.PROS, DEFAULT_PROFESIONALES);
  },

  async saveProfesional(pro) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_save_profesional', {
        p_token: getSessionToken(),
        p_pro: pro
      });
      if (error || !data?.success) return { success: false, message: error?.message };
      emitUpdate();
      return { success: true };
    }
    const pros = await this.getProfesionales();
    const record = {
      id: pro.id || `pro-${Date.now()}`,
      nombre: pro.nombre.trim(),
      especialidad: (pro.especialidad || 'Estilista').trim(),
      colorIdentificador: pro.colorIdentificador || '#3C4F37',
      activo: pro.activo !== false,
      orden: Number(pro.orden || pros.length + 1)
    };
    const idx = pros.findIndex((p) => p.id === record.id);
    if (idx !== -1) pros[idx] = record;
    else pros.push(record);
    writeJson(KEYS.PROS, pros);
    emitUpdate();
    return { success: true };
  },

  async deleteProfesional(id) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_delete_profesional', {
        p_token: getSessionToken(),
        p_id: id
      });
      if (error || !data?.success) return { success: false, message: data?.message || error?.message };
      emitUpdate();
      return { success: true };
    }
    const pros = (await this.getProfesionales()).filter((p) => p.id !== id);
    if (pros.length === 0) return { success: false, message: 'Debe quedar al menos una profesional.' };
    writeJson(KEYS.PROS, pros);
    emitUpdate();
    return { success: true };
  },

  async getServicios() {
    if (supabase) {
      const { data, error } = await supabase
        .from('servicios')
        .select('*')
        .order('orden', { ascending: true });
      if (!error && data && data.length > 0) {
        return data.map(mapServiceFromDb);
      }
    }
    return readJson(KEYS.SERVICES, DEFAULT_SERVICIOS).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  },

  async saveServicio(srv) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_save_servicio', {
        p_token: getSessionToken(),
        p_srv: srv
      });
      if (error || !data?.success) return { success: false, message: error?.message };
      emitUpdate();
      return { success: true };
    }
    const list = await this.getServicios();
    const record = {
      ...srv,
      id: srv.id || `srv-${Date.now()}`,
      precio: Number(srv.precio || 0),
      duracionAplicacion: Math.max(5, Number(srv.duracionAplicacion || 15)),
      duracionExposicion: Math.max(0, Number(srv.duracionExposicion || 0)),
      duracionAcabado: Math.max(0, Number(srv.duracionAcabado || 0)),
      activo: srv.activo !== false
    };
    const idx = list.findIndex((s) => s.id === record.id);
    if (idx !== -1) list[idx] = record;
    else list.push(record);
    writeJson(KEYS.SERVICES, list);
    emitUpdate();
    return { success: true };
  },

  async deleteServicio(id) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_delete_servicio', {
        p_token: getSessionToken(),
        p_id: id
      });
      if (error || !data?.success) return { success: false };
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.SERVICES,
      (await this.getServicios()).filter((s) => s.id !== id)
    );
    emitUpdate();
    return { success: true };
  },

  async getExceptions() {
    if (supabase) {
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
    }
    return readJson(KEYS.EXCEPTIONS, []);
  },

  async saveException(ex) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_save_exception', {
        p_token: getSessionToken(),
        p_exc: ex
      });
      if (error || !data?.success) return { success: false };
      emitUpdate();
      return { success: true };
    }
    const list = await this.getExceptions();
    const idx = list.findIndex((i) => i.fecha === ex.fecha);
    if (idx !== -1) list[idx] = ex;
    else list.push(ex);
    writeJson(KEYS.EXCEPTIONS, list);
    emitUpdate();
    return { success: true };
  },

  async deleteException(fecha) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_delete_exception', {
        p_token: getSessionToken(),
        p_fecha: fecha
      });
      if (error || !data?.success) return { success: false };
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.EXCEPTIONS,
      (await this.getExceptions()).filter((e) => e.fecha !== fecha && e.id !== fecha)
    );
    emitUpdate();
    return { success: true };
  },

  // Disponibilidad anónima (para el calendario público sin exponer datos de clientas)
  async getPublicAvailability() {
    if (supabase) {
      const today = new Date();
      const maxDate = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 120);
      const { data, error } = await supabase.rpc('yn_get_public_availability', {
        p_fecha_desde: formatLocalDate(today),
        p_fecha_hasta: formatLocalDate(maxDate)
      });
      if (!error && Array.isArray(data)) {
        return data.map((r) => ({
          id: r.id,
          profesionalId: r.profesional_id || DEFAULT_PROFESIONALES[0].id,
          fecha: r.fecha,
          horaInicio: (r.hora_inicio || '').slice(0, 5),
          horaFin: (r.hora_fin || '').slice(0, 5),
          tramosActivos: r.tramos_activos || [],
          tramosExposicion: r.tramos_exposicion || [],
          estado: r.estado
        }));
      }
      return [];
    }
    return readJson(KEYS.RESERVATIONS, []);
  },

  async getMyReservations() {
    if (supabase) {
      const token = getSessionToken();
      if (!token) return [];
      const { data, error } = await supabase.rpc('yn_get_my_reservations', { p_token: token });
      if (!error && Array.isArray(data)) return data;
      return [];
    }
    const user = this.getCurrentUser();
    if (!user) return [];
    return readJson(KEYS.RESERVATIONS, []).filter((r) => r.usuarioId === user.id);
  },

  async getAdminDashboard() {
    if (supabase) {
      const token = getSessionToken();
      if (!token) return { reservations: [], users: [], waitlist: [] };
      const { data, error } = await supabase.rpc('yn_admin_get_dashboard', { p_token: token });
      if (!error && data) {
        return {
          reservations: data.reservations || [],
          users: data.users || [],
          waitlist: data.waitlist || []
        };
      }
      return { reservations: [], users: [], waitlist: [] };
    }
    return {
      reservations: readJson(KEYS.RESERVATIONS, []),
      users: readJson(KEYS.USERS, []),
      waitlist: readJson(KEYS.WAITLIST, [])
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
    const [config, exceptions, availability, profesionales] = await Promise.all([
      this.getConfig(),
      this.getExceptions(),
      this.getPublicAvailability(),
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
      reservations: availability,
      config,
      exceptions,
      nowDate: creadaPorAdmin ? null : new Date()
    });

    if (!check.available) {
      return {
        success: false,
        message: 'Este horario acaba de ocuparse o no encaja con los tiempos activos.'
      };
    }

    const segs = check.segments;
    const precioTotal = esBloqueo
      ? 0
      : servicesForCalc.reduce((acc, s) => acc + Number(s.precio || 0), 0);

    if (supabase) {
      const { data, error } = await supabase.rpc('yn_create_reservation', {
        p_token: getSessionToken(),
        p_payload: {
          usuarioId,
          profesionalId: targetPro,
          nombreCliente,
          telefonoCliente,
          fecha,
          horaInicio: segs.horaInicio,
          horaFin: segs.horaFin,
          serviciosDetalle: servicesForCalc,
          tramosActivos: segs.tramosActivos,
          tramosExposicion: segs.tramosExposicion,
          duracionTotal: segs.duracionTotal,
          precioTotal,
          notas,
          creadaPorAdmin,
          esNoRegistrado,
          esBloqueo,
          motivoBloqueo
        }
      });
      if (error || !data?.success) {
        return { success: false, message: data?.message || error?.message || 'Error al guardar cita.' };
      }
      emitUpdate();
      return { success: true };
    }

    const current = readJson(KEYS.RESERVATIONS, []);
    current.push({
      id: `res-${Date.now()}`,
      usuarioId,
      profesionalId: targetPro,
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
      notas,
      creadaPorAdmin,
      createdAt: new Date().toISOString()
    });
    writeJson(KEYS.RESERVATIONS, current);
    emitUpdate();
    return { success: true };
  },

  async cancelReservation(reservationId) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_cancel_reservation', {
        p_token: getSessionToken(),
        p_reservation_id: reservationId
      });
      if (error || !data?.success) {
        return { success: false, message: data?.message || 'No se pudo cancelar la cita.' };
      }
      emitUpdate();
      return { success: true };
    }
    const list = readJson(KEYS.RESERVATIONS, []).map((r) =>
      r.id === reservationId ? { ...r, estado: 'cancelada' } : r
    );
    writeJson(KEYS.RESERVATIONS, list);
    emitUpdate();
    return { success: true };
  },

  async updateReservationStatus(id, estado) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_update_reservation_status', {
        p_token: getSessionToken(),
        p_id: id,
        p_estado: estado
      });
      if (error || !data?.success) return { success: false, message: data?.message };
      emitUpdate();
      return { success: true };
    }
    const list = readJson(KEYS.RESERVATIONS, []).map((r) => (r.id === id ? { ...r, estado } : r));
    writeJson(KEYS.RESERVATIONS, list);
    emitUpdate();
    return { success: true };
  },

  async deleteReservation(id) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_delete_reservation', {
        p_token: getSessionToken(),
        p_id: id
      });
      if (error || !data?.success) return { success: false };
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.RESERVATIONS,
      readJson(KEYS.RESERVATIONS, []).filter((r) => r.id !== id)
    );
    emitUpdate();
    return { success: true };
  },

  async getMyWaitlist() {
    if (supabase) {
      const token = getSessionToken();
      if (!token) return [];
      const { data, error } = await supabase.rpc('yn_get_my_waitlist', { p_token: token });
      return !error && Array.isArray(data) ? data : [];
    }
    const user = this.getCurrentUser();
    return readJson(KEYS.WAITLIST, []).filter((w) => w.usuarioId === user?.id);
  },

  async joinWaitlist({ fecha, serviciosDetalle, preferenciaHoraria = 'cualquiera', notas = '' }) {
    const duracionTotal = (serviciosDetalle || []).reduce(
      (acc, s) =>
        acc +
        Number(s.duracionAplicacion || 0) +
        Number(s.duracionExposicion || 0) +
        Number(s.duracionAcabado || 0),
      0
    );
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_join_waitlist', {
        p_token: getSessionToken(),
        p_payload: { fecha, serviciosDetalle, duracionTotal, preferenciaHoraria, notas }
      });
      if (error || !data?.success) return { success: false, message: data?.message };
      emitUpdate();
      return { success: true };
    }
    const user = this.getCurrentUser();
    const list = readJson(KEYS.WAITLIST, []);
    list.push({
      id: `wl-${Date.now()}`,
      usuarioId: user?.id,
      nombre: `${user?.nombre || ''} ${user?.apellidos || ''}`.trim(),
      telefono: user?.telefono || '',
      fecha,
      serviciosDetalle,
      duracionTotal,
      preferenciaHoraria,
      estado: 'en_espera',
      notas,
      createdAt: new Date().toISOString()
    });
    writeJson(KEYS.WAITLIST, list);
    emitUpdate();
    return { success: true };
  },

  async deleteWaitlistItem(id) {
    if (supabase) {
      await supabase.rpc('yn_delete_waitlist', {
        p_token: getSessionToken(),
        p_waitlist_id: id
      });
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.WAITLIST,
      readJson(KEYS.WAITLIST, []).filter((w) => w.id !== id)
    );
    emitUpdate();
    return { success: true };
  },

  async getNotificationsForUser() {
    if (supabase) {
      const token = getSessionToken();
      if (!token) return [];
      const { data, error } = await supabase.rpc('yn_get_my_notifications', { p_token: token });
      return !error && Array.isArray(data) ? data : [];
    }
    const user = this.getCurrentUser();
    return readJson(KEYS.NOTIFICATIONS, []).filter((n) => n.telefono === user?.telefono);
  },

  async markNotificationRead(id) {
    if (supabase) {
      await supabase.rpc('yn_mark_notification_read', {
        p_token: getSessionToken(),
        p_notification_id: id
      });
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.NOTIFICATIONS,
      readJson(KEYS.NOTIFICATIONS, []).map((n) => (n.id === id ? { ...n, leida: true } : n))
    );
    emitUpdate();
    return { success: true };
  },

  async addUser({ nombre, apellidos, telefono, password, rol = 'cliente' }) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_add_user', {
        p_token: getSessionToken(),
        p_nombre: nombre,
        p_apellidos: apellidos,
        p_telefono: telefono,
        p_password: password || '',
        p_rol: rol
      });
      if (error || !data?.success) {
        return { success: false, message: data?.message || error?.message };
      }
      emitUpdate();
      return { success: true };
    }
    const users = readJson(KEYS.USERS, []);
    users.push({
      id: `cli-${Date.now()}`,
      nombre,
      apellidos,
      telefono: cleanPhone(telefono),
      rol,
      password: password || cleanPhone(telefono)
    });
    writeJson(KEYS.USERS, users);
    emitUpdate();
    return { success: true };
  },

  async updateUser(id, { nombre, apellidos, telefono, rol }) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_update_user', {
        p_token: getSessionToken(),
        p_user_id: id,
        p_nombre: nombre,
        p_apellidos: apellidos,
        p_telefono: telefono,
        p_rol: rol
      });
      if (error || !data?.success) return { success: false, message: data?.message };
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.USERS,
      readJson(KEYS.USERS, []).map((u) =>
        u.id === id ? { ...u, nombre, apellidos, telefono: cleanPhone(telefono), rol } : u
      )
    );
    emitUpdate();
    return { success: true };
  },

  async deleteUser(id) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_delete_user', {
        p_token: getSessionToken(),
        p_user_id: id
      });
      if (error || !data?.success) return { success: false, message: data?.message };
      emitUpdate();
      return { success: true };
    }
    writeJson(
      KEYS.USERS,
      readJson(KEYS.USERS, []).filter((u) => u.id !== id)
    );
    emitUpdate();
    return { success: true };
  },

  async resetPassword(id, telefono) {
    if (supabase) {
      const { data, error } = await supabase.rpc('yn_admin_reset_password', {
        p_token: getSessionToken(),
        p_user_id: id,
        p_telefono: telefono
      });
      if (error || !data?.success) return { success: false };
      return { success: true };
    }
    return { success: true };
  },

  async blockUser({ userId, dias = 14, motivo = 'No asistencia sin aviso previo' }) {
    if (supabase) {
      await supabase.rpc('yn_admin_set_block', {
        p_token: getSessionToken(),
        p_user_id: userId,
        p_bloquear: true,
        p_dias: Number(dias || 14),
        p_motivo: motivo
      });
      emitUpdate();
      return { success: true };
    }
    emitUpdate();
    return { success: true };
  },

  async unblockUser(userId) {
    if (supabase) {
      await supabase.rpc('yn_admin_set_block', {
        p_token: getSessionToken(),
        p_user_id: userId,
        p_bloquear: false,
        p_dias: 0,
        p_motivo: ''
      });
      emitUpdate();
      return { success: true };
    }
    emitUpdate();
    return { success: true };
  }
};
