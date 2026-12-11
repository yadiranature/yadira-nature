// Motor de cálculo de horarios con tiempos de exposición (3 fases por servicio)

export function timeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const parts = hhmm.trim().split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

export function minutesToTime(totalMinutes) {
  const safe = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (m === 0) return `${h} h`;
  return `${h} h ${m} min`;
}

export function formatLocalDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseLocalDate(dateStr) {
  const [y, m, d] = (dateStr || '').split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function rangesOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Devuelve las franjas de apertura continuas [{ start, end }] para una fecha concreta.
 */
export function getOpeningWindows(dateStr, config, exceptions = []) {
  if (!dateStr || !config) return [];
  const exception = (exceptions || []).find((ex) => ex.fecha === dateStr);

  if (exception) {
    if (!exception.abierto) return [];
    const openMin = timeToMinutes(exception.horaApertura || '09:30');
    const closeMin = timeToMinutes(exception.horaCierre || '20:00');
    if (closeMin <= openMin) return [];

    if (exception.pausaInicio && exception.pausaFin) {
      const pStart = timeToMinutes(exception.pausaInicio);
      const pEnd = timeToMinutes(exception.pausaFin);
      if (pStart > openMin && pEnd > pStart && pEnd < closeMin) {
        return [
          { start: openMin, end: pStart },
          { start: pEnd, end: closeMin }
        ];
      }
    }
    return [{ start: openMin, end: closeMin }];
  }

  const d = parseLocalDate(dateStr);
  const dayKey = String(d.getDay());
  const horarios = config.horariosSemanales || {};
  const dayCfg = horarios[dayKey];

  if (!dayCfg || !dayCfg.abierto) return [];

  const openMin = timeToMinutes(dayCfg.apertura || '09:30');
  const closeMin = timeToMinutes(dayCfg.cierre || '20:00');
  if (closeMin <= openMin) return [];

  if (dayCfg.pausaInicio && dayCfg.pausaFin) {
    const pStart = timeToMinutes(dayCfg.pausaInicio);
    const pEnd = timeToMinutes(dayCfg.pausaFin);
    if (pStart > openMin && pEnd > pStart && pEnd < closeMin) {
      return [
        { start: openMin, end: pStart },
        { start: pEnd, end: closeMin }
      ];
    }
  }

  return [{ start: openMin, end: closeMin }];
}

/**
 * Construye los tramos activos, de exposición y detallados de uno o varios servicios
 * comenzando en `startMin`.
 */
export function buildAppointmentSegments(startMin, selectedServices = []) {
  let cursor = startMin;
  const rawActive = [];
  const tramosExposicion = [];
  const tramosDetallados = [];

  for (const srv of selectedServices) {
    const durApp = Math.max(0, Number(srv.duracionAplicacion ?? srv.duracion_aplicacion ?? srv.duracion ?? 0));
    const durExp = Math.max(0, Number(srv.duracionExposicion ?? srv.duracion_exposicion ?? 0));
    const durAca = Math.max(0, Number(srv.duracionAcabado ?? srv.duracion_acabado ?? 0));

    if (durApp > 0) {
      const seg = {
        startMin: cursor,
        endMin: cursor + durApp,
        tipo: 'aplicacion',
        servicioId: srv.id,
        servicioNombre: srv.nombre
      };
      rawActive.push(seg);
      tramosDetallados.push(seg);
      cursor += durApp;
    }

    if (durExp > 0) {
      const seg = {
        startMin: cursor,
        endMin: cursor + durExp,
        tipo: 'exposicion',
        servicioId: srv.id,
        servicioNombre: srv.nombre
      };
      tramosExposicion.push(seg);
      tramosDetallados.push(seg);
      cursor += durExp;
    }

    if (durAca > 0) {
      const seg = {
        startMin: cursor,
        endMin: cursor + durAca,
        tipo: 'acabado',
        servicioId: srv.id,
        servicioNombre: srv.nombre
      };
      rawActive.push(seg);
      tramosDetallados.push(seg);
      cursor += durAca;
    }
  }

  // Fusionar tramos activos contiguos
  const tramosActivos = [];
  for (const seg of rawActive) {
    const prev = tramosActivos[tramosActivos.length - 1];
    if (prev && prev.endMin === seg.startMin) {
      prev.endMin = seg.endMin;
    } else {
      tramosActivos.push({ startMin: seg.startMin, endMin: seg.endMin, tipo: seg.tipo });
    }
  }

  return {
    startMin,
    endMin: cursor,
    horaInicio: minutesToTime(startMin),
    horaFin: minutesToTime(cursor),
    duracionTotal: cursor - startMin,
    tramosActivos,
    tramosExposicion,
    tramosDetallados,
    tieneExposicion: tramosExposicion.length > 0
  };
}

export function getReservationActiveSegments(res) {
  if (Array.isArray(res.tramosActivos) && res.tramosActivos.length > 0) {
    return res.tramosActivos.map((s) => ({
      startMin: Number(s.startMin),
      endMin: Number(s.endMin)
    }));
  }
  const s = timeToMinutes(res.horaInicio);
  const e = timeToMinutes(res.horaFin);
  return e > s ? [{ startMin: s, endMin: e }] : [];
}

export function getReservationExposureSegments(res) {
  if (Array.isArray(res.tramosExposicion) && res.tramosExposicion.length > 0) {
    return res.tramosExposicion.map((s) => ({
      startMin: Number(s.startMin),
      endMin: Number(s.endMin)
    }));
  }
  return [];
}

/**
 * Comprueba si una cita con los servicios elegidos cabe a `startMin` para `profesionalId`.
 */
export function canPlaceAppointment({
  dateStr,
  startMin,
  selectedServices,
  profesionalId,
  reservations = [],
  config,
  exceptions = [],
  nowDate = null
}) {
  if (!selectedServices || selectedServices.length === 0) {
    return { available: false, fitsInsideExposureGap: false, reason: 'Sin servicios seleccionados' };
  }

  const segments = buildAppointmentSegments(startMin, selectedServices);
  if (segments.duracionTotal <= 0) {
    return { available: false, fitsInsideExposureGap: false, reason: 'Duración inválida' };
  }

  // 1. Verificar que cabe dentro de una única ventana de apertura
  const windows = getOpeningWindows(dateStr, config, exceptions);
  const fitsWindow = windows.some((w) => startMin >= w.start && segments.endMin <= w.end);
  if (!fitsWindow) {
    return { available: false, fitsInsideExposureGap: false, reason: 'Fuera de horario' };
  }

  // 2. Si es hoy, no permitir horas pasadas
  if (nowDate) {
    const todayStr = formatLocalDate(nowDate);
    if (dateStr < todayStr) {
      return { available: false, fitsInsideExposureGap: false, reason: 'Fecha pasada' };
    }
    if (dateStr === todayStr) {
      const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
      if (startMin <= nowMin) {
        return { available: false, fitsInsideExposureGap: false, reason: 'Hora pasada' };
      }
    }
  }

  // 3. Filtrar reservas activas del mismo día y profesional
  const sameDayActive = (reservations || []).filter((r) => {
    if (r.fecha !== dateStr) return false;
    if (r.estado !== 'confirmada' && r.estado !== 'bloqueada') return false;
    if (!profesionalId || !r.profesionalId) return true;
    return r.profesionalId === profesionalId;
  });

  let fitsInsideExposureGap = false;

  for (const existing of sameDayActive) {
    const exActive = getReservationActiveSegments(existing);
    for (const candSeg of segments.tramosActivos) {
      for (const exSeg of exActive) {
        if (rangesOverlap(candSeg.startMin, candSeg.endMin, exSeg.startMin, exSeg.endMin)) {
          return {
            available: false,
            fitsInsideExposureGap: false,
            reason: 'Solapamiento con atención activa'
          };
        }
      }
    }

    const exExposure = getReservationExposureSegments(existing);
    for (const candSeg of segments.tramosActivos) {
      for (const expSeg of exExposure) {
        if (rangesOverlap(candSeg.startMin, candSeg.endMin, expSeg.startMin, expSeg.endMin)) {
          fitsInsideExposureGap = true;
        }
      }
    }
  }

  // 4. Límite máximo de clientas simultáneas en exposición en el salón
  const maxExp = Number(config?.maxSimultaneasExposicion || 3);
  for (const candExp of segments.tramosExposicion) {
    // Comprobar en cada punto de cambio dentro del tramo de exposición
    const points = [candExp.startMin];
    for (const existing of sameDayActive) {
      for (const exExp of getReservationExposureSegments(existing)) {
        if (exExp.startMin > candExp.startMin && exExp.startMin < candExp.endMin) {
          points.push(exExp.startMin);
        }
      }
    }
    for (const pt of points) {
      let concurrent = 1;
      for (const existing of sameDayActive) {
        for (const exExp of getReservationExposureSegments(existing)) {
          if (pt >= exExp.startMin && pt < exExp.endMin) {
            concurrent += 1;
          }
        }
      }
      if (concurrent > maxExp) {
        return {
          available: false,
          fitsInsideExposureGap: false,
          reason: 'Aforo máximo de exposición alcanzado'
        };
      }
    }
  }

  return {
    available: true,
    fitsInsideExposureGap,
    segments
  };
}

/**
 * Genera todos los horarios disponibles para un día y servicios dados.
 */
export function getAvailableSlots({
  dateStr,
  selectedServices,
  profesionalId = 'any',
  profesionales = [],
  reservations = [],
  config,
  exceptions = [],
  nowDate = new Date()
}) {
  if (!dateStr || !selectedServices || selectedServices.length === 0 || !config) return [];

  const windows = getOpeningWindows(dateStr, config, exceptions);
  if (windows.length === 0) return [];

  const step = Math.max(5, Number(config.intervaloMinutos || 15));
  const activePros = (profesionales || []).filter((p) => p.activo !== false);
  const targetPros =
    profesionalId && profesionalId !== 'any'
      ? activePros.filter((p) => p.id === profesionalId)
      : activePros;

  const prosToCheck = targetPros.length > 0 ? targetPros : [{ id: null, nombre: 'Yadira' }];

  // Inicios exactos de exposición y fin de tramos activos de citas existentes en ese día
  const sameDayActive = (reservations || []).filter(
    (r) => r.fecha === dateStr && (r.estado === 'confirmada' || r.estado === 'bloqueada')
  );
  const dynamicStarts = [];
  for (const r of sameDayActive) {
    for (const exp of getReservationExposureSegments(r)) {
      dynamicStarts.push(exp.startMin);
    }
    for (const act of getReservationActiveSegments(r)) {
      dynamicStarts.push(act.endMin);
    }
  }

  const slots = [];
  for (const w of windows) {
    const candidateSet = new Set();
    for (let startMin = w.start; startMin < w.end; startMin += step) {
      candidateSet.add(startMin);
    }
    for (const dynMin of dynamicStarts) {
      if (dynMin >= w.start && dynMin < w.end) {
        candidateSet.add(dynMin);
      }
    }
    const candidates = Array.from(candidateSet).sort((a, b) => a - b);

    for (const startMin of candidates) {
      let chosen = null;
      for (const pro of prosToCheck) {
        const res = canPlaceAppointment({
          dateStr,
          startMin,
          selectedServices,
          profesionalId: pro.id,
          reservations,
          config,
          exceptions,
          nowDate
        });
        if (res.available) {
          chosen = {
            startMin,
            horaInicio: minutesToTime(startMin),
            horaFin: res.segments.horaFin,
            profesionalId: pro.id,
            profesionalNombre: pro.nombre,
            fitsInsideExposureGap: res.fitsInsideExposureGap,
            segments: res.segments
          };
          break;
        }
      }
      if (chosen) {
        slots.push(chosen);
      }
    }
  }

  return slots;
}
