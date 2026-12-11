import { describe, expect, it } from 'vitest';
import {
  buildAppointmentSegments,
  canPlaceAppointment,
  getAvailableSlots,
  getOpeningWindows,
  timeToMinutes
} from './scheduling';

const BASE_CONFIG = {
  intervaloMinutos: 15,
  maxSimultaneasExposicion: 3,
  horariosSemanales: {
    '1': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '20:00' },
    '2': { abierto: true, apertura: '09:30', pausaInicio: '14:00', pausaFin: '16:00', cierre: '20:00' },
    '6': { abierto: true, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '14:00' },
    '0': { abierto: false, apertura: '09:30', pausaInicio: null, pausaFin: null, cierre: '14:00' }
  }
};

const SERVICIO_TINTE = {
  id: 'srv-tinte',
  nombre: 'Coloración natural de raíz',
  precio: 48,
  duracionAplicacion: 20,
  duracionExposicion: 35,
  duracionAcabado: 25
};

const SERVICIO_CORTE = {
  id: 'srv-corte',
  nombre: 'Corte en seco o mantenimiento',
  precio: 20,
  duracionAplicacion: 30,
  duracionExposicion: 0,
  duracionAcabado: 0
};

describe('Motor de horarios con tiempos de exposición', () => {
  it('divide correctamente un servicio en 3 tramos (aplicación, exposición libre, acabado)', () => {
    const start = timeToMinutes('10:00');
    const segs = buildAppointmentSegments(start, [SERVICIO_TINTE]);

    expect(segs.horaInicio).toBe('10:00');
    expect(segs.horaFin).toBe('11:20');
    expect(segs.duracionTotal).toBe(80);
    expect(segs.tramosActivos).toEqual([
      { startMin: 600, endMin: 620, tipo: 'aplicacion' }, // 10:00 - 10:20
      { startMin: 655, endMin: 680, tipo: 'acabado' }     // 10:55 - 11:20
    ]);
    expect(segs.tramosExposicion).toEqual([
      { startMin: 620, endMin: 655, tipo: 'exposicion', servicioId: 'srv-tinte', servicioNombre: 'Coloración natural de raíz' }
    ]);
  });

  it('permite encajar un corte de 30 min dentro del tiempo de exposición del tinte', () => {
    const segsTinte = buildAppointmentSegments(timeToMinutes('10:00'), [SERVICIO_TINTE]);
    const reservas = [
      {
        id: 'res-tinte',
        profesionalId: 'yadira',
        fecha: '2026-12-14', // Lunes
        horaInicio: segsTinte.horaInicio,
        horaFin: segsTinte.horaFin,
        tramosActivos: segsTinte.tramosActivos,
        tramosExposicion: segsTinte.tramosExposicion,
        estado: 'confirmada'
      }
    ];

    // A las 10:20 la exposición va de 10:20 a 10:55 (35 min): cabe un corte de 30 min (10:20 - 10:50)
    const cabe1020 = canPlaceAppointment({
      dateStr: '2026-12-14',
      startMin: timeToMinutes('10:20'),
      selectedServices: [SERVICIO_CORTE],
      profesionalId: 'yadira',
      reservations: reservas,
      config: BASE_CONFIG
    });
    expect(cabe1020.available).toBe(true);
    expect(cabe1020.fitsInsideExposureGap).toBe(true);

    // A las 10:30 acabaría a las 11:00 -> solapa con el lavado a las 10:55 -> debe rechazarse
    const cabe1030 = canPlaceAppointment({
      dateStr: '2026-12-14',
      startMin: timeToMinutes('10:30'),
      selectedServices: [SERVICIO_CORTE],
      profesionalId: 'yadira',
      reservations: reservas,
      config: BASE_CONFIG
    });
    expect(cabe1030.available).toBe(false);

    // A las 10:00 está aplicando el tinte -> rechazado
    const cabe1000 = canPlaceAppointment({
      dateStr: '2026-12-14',
      startMin: timeToMinutes('10:00'),
      selectedServices: [SERVICIO_CORTE],
      profesionalId: 'yadira',
      reservations: reservas,
      config: BASE_CONFIG
    });
    expect(cabe1000.available).toBe(false);
  });

  it('permite dos tintes escalonados si sus tramos activos no chocan', () => {
    // Primer tinte: 09:30 -> app 09:30-09:50, exp 09:50-10:25, acabado 10:25-10:50
    const tinte1 = buildAppointmentSegments(timeToMinutes('09:30'), [SERVICIO_TINTE]);
    const reservas = [
      {
        id: 'res-1',
        profesionalId: 'yadira',
        fecha: '2026-12-14',
        horaInicio: tinte1.horaInicio,
        horaFin: tinte1.horaFin,
        tramosActivos: tinte1.tramosActivos,
        tramosExposicion: tinte1.tramosExposicion,
        estado: 'confirmada'
      }
    ];

    // Segundo tinte a las 09:55 -> app 09:55-10:15 (libre), exp 10:15-10:50 (libre), acabado 10:50-11:15 (libre justo al terminar tinte1!)
    const tinte2Ok = canPlaceAppointment({
      dateStr: '2026-12-14',
      startMin: timeToMinutes('09:55'),
      selectedServices: [SERVICIO_TINTE],
      profesionalId: 'yadira',
      reservations: reservas,
      config: BASE_CONFIG
    });
    expect(tinte2Ok.available).toBe(true);
    expect(tinte2Ok.fitsInsideExposureGap).toBe(true);

    // Segundo tinte a las 10:00 -> acabado 10:55-11:20? No, app 10:00-10:20, exp 10:20-10:55, acabado 10:55-11:20 (sí cabe!)
    // En cambio a las 09:45 -> app 09:45-10:05 choca con app 09:30-09:50 -> debe rechazarse
    const tinte2Choca = canPlaceAppointment({
      dateStr: '2026-12-14',
      startMin: timeToMinutes('09:45'),
      selectedServices: [SERVICIO_TINTE],
      profesionalId: 'yadira',
      reservations: reservas,
      config: BASE_CONFIG
    });
    expect(tinte2Choca.available).toBe(false);
  });

  it('respeta pausas de mediodía, domingos cerrados y excepciones', () => {
    // Martes tiene pausa 14:00 - 16:00
    const ventanasMartes = getOpeningWindows('2026-12-15', BASE_CONFIG);
    expect(ventanasMartes).toEqual([
      { start: timeToMinutes('09:30'), end: timeToMinutes('14:00') },
      { start: timeToMinutes('16:00'), end: timeToMinutes('20:00') }
    ]);

    // Un corte de 30 min a las 13:45 cruzaría la pausa de 14:00 -> rechazado
    const cruzaPausa = canPlaceAppointment({
      dateStr: '2026-12-15',
      startMin: timeToMinutes('13:45'),
      selectedServices: [SERVICIO_CORTE],
      profesionalId: 'yadira',
      reservations: [],
      config: BASE_CONFIG
    });
    expect(cruzaPausa.available).toBe(false);

    // Domingo cerrado
    const ventanasDomingo = getOpeningWindows('2026-12-13', BASE_CONFIG);
    expect(ventanasDomingo).toEqual([]);

    // Excepción de día cerrado
    const ventanasFestivo = getOpeningWindows('2026-12-14', BASE_CONFIG, [
      { fecha: '2026-12-14', abierto: false, motivo: 'Festivo local' }
    ]);
    expect(ventanasFestivo).toEqual([]);
  });

  it('calcula slots con múltiples profesionales en paralelo', () => {
    const segsCorte = buildAppointmentSegments(timeToMinutes('10:00'), [SERVICIO_CORTE]);
    const reservas = [
      {
        id: 'res-p1',
        profesionalId: 'pro-1',
        fecha: '2026-12-14',
        horaInicio: segsCorte.horaInicio,
        horaFin: segsCorte.horaFin,
        tramosActivos: segsCorte.tramosActivos,
        tramosExposicion: [],
        estado: 'confirmada'
      }
    ];

    const slots = getAvailableSlots({
      dateStr: '2026-12-14',
      selectedServices: [SERVICIO_CORTE],
      profesionalId: 'any',
      profesionales: [
        { id: 'pro-1', nombre: 'Yadira', activo: true },
        { id: 'pro-2', nombre: 'Laura', activo: true }
      ],
      reservations: reservas,
      config: BASE_CONFIG,
      nowDate: new Date(2026, 11, 14, 8, 0, 0)
    });

    const slot1000 = slots.find((s) => s.horaInicio === '10:00');
    expect(slot1000).toBeDefined();
    expect(slot1000.profesionalId).toBe('pro-2');
  });

  it('propone el minuto exacto de inicio de exposición (10:20) aunque la rejilla sea cada 15 min', () => {
    // Tinte a las 10:00 -> app 10:00-10:20, exp 10:20-10:55 (35 min), acabado 10:55-11:20
    const segsTinte = buildAppointmentSegments(timeToMinutes('10:00'), [SERVICIO_TINTE]);
    const reservas = [
      {
        id: 'res-tinte-exacto',
        profesionalId: 'yadira',
        fecha: '2026-12-14',
        horaInicio: segsTinte.horaInicio,
        horaFin: segsTinte.horaFin,
        tramosActivos: segsTinte.tramosActivos,
        tramosExposicion: segsTinte.tramosExposicion,
        estado: 'confirmada'
      }
    ];

    const slots = getAvailableSlots({
      dateStr: '2026-12-14',
      selectedServices: [SERVICIO_CORTE],
      profesionalId: 'yadira',
      profesionales: [{ id: 'yadira', nombre: 'Yadira', activo: true }],
      reservations: reservas,
      config: BASE_CONFIG, // intervaloMinutos: 15
      nowDate: new Date(2026, 11, 14, 8, 0, 0)
    });

    const slot1020 = slots.find((s) => s.horaInicio === '10:20');
    expect(slot1020).toBeDefined();
    expect(slot1020.fitsInsideExposureGap).toBe(true);

    // También debe proponer el minuto exacto tras terminar el acabado (11:20)
    const slot1120 = slots.find((s) => s.horaInicio === '11:20');
    expect(slot1120).toBeDefined();
    expect(slot1120.fitsInsideExposureGap).toBe(false);
  });
});
