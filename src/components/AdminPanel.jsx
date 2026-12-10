import React, { useMemo, useState } from 'react';
import {
  Ban,
  Bell,
  Calendar,
  Check,
  Clock,
  Edit3,
  KeyRound,
  Lock,
  Plus,
  Save,
  Scissors,
  ShieldAlert,
  Trash2,
  Unlock,
  UserPlus,
  Users
} from 'lucide-react';
import {
  formatDuration,
  formatLocalDate,
  getOpeningWindows,
  minutesToTime,
  timeToMinutes
} from '../utils/scheduling';

const DAY_NAMES = [
  { key: '1', label: 'Lunes' },
  { key: '2', label: 'Martes' },
  { key: '3', label: 'Miércoles' },
  { key: '4', label: 'Jueves' },
  { key: '5', label: 'Viernes' },
  { key: '6', label: 'Sábado' },
  { key: '0', label: 'Domingo' }
];

const IMAGE_OPTIONS = [
  { label: 'Hidratación / Melena brillante', value: '/images/srv-hidratacion.jpg' },
  { label: 'Coloración orgánica', value: '/images/srv-coloracion.jpg' },
  { label: 'Corte y peinado', value: '/images/srv-corte.jpg' },
  { label: 'Mechas / Balayage', value: '/images/srv-mechas.jpg' },
  { label: 'Ritual Spa / Botánico', value: '/images/srv-tratamiento.jpg' }
];

/**
 * Asigna carriles horizontales a las citas del día cuando coinciden en tiempo total
 * (por ejemplo, una en exposición y otra en corte) para que nunca se tapen en el timeline.
 */
function assignTimelineLanes(dayReservations) {
  const sorted = [...dayReservations].sort(
    (a, b) => timeToMinutes(a.horaInicio) - timeToMinutes(b.horaInicio)
  );
  const laneEnds = [];
  return sorted.map((res) => {
    const start = timeToMinutes(res.horaInicio);
    const end = timeToMinutes(res.horaFin);
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(end);
    } else {
      laneEnds[lane] = end;
    }
    return { res, lane, start, end };
  });
}

export default function AdminPanel({
  config,
  servicios,
  profesionales,
  reservations,
  exceptions,
  users,
  waitlist,
  onSaveConfig,
  onSaveServicio,
  onDeleteServicio,
  onSaveProfesional,
  onDeleteProfesional,
  onSaveException,
  onDeleteException,
  onCreateReservation,
  onCancelReservation,
  onDeleteReservation,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onResetPassword,
  onBlockUser,
  onUnblockUser,
  onDeleteWaitlist
}) {
  const [subTab, setSubTab] = useState('agenda');
  const [agendaDate, setAgendaDate] = useState(() => formatLocalDate(new Date()));
  const [agendaProId, setAgendaProId] = useState(() => profesionales?.[0]?.id || '');

  // Estado formulario nueva cita / bloqueo manual
  const [manualOpen, setManualOpen] = useState(false);
  const [manualMode, setManualMode] = useState('cita'); // 'cita' | 'bloqueo'
  const [manualHora, setManualHora] = useState('10:00');
  const [manualServiceId, setManualServiceId] = useState(() => servicios?.[0]?.id || '');
  const [manualNombre, setManualNombre] = useState('');
  const [manualTel, setManualTel] = useState('');
  const [manualNotas, setManualNotas] = useState('');
  const [manualDuracionBloqueo, setManualDuracionBloqueo] = useState(30);
  const [manualFeedback, setManualFeedback] = useState(null);

  // Estado editor de servicio
  const [editingSrv, setEditingSrv] = useState(null);
  const [srvForm, setSrvForm] = useState({
    id: '',
    categoria: 'Tratamientos y Spa',
    nombre: '',
    descripcion: '',
    precio: 35,
    imagenUrl: '/images/srv-tratamiento.jpg',
    duracionAplicacion: 20,
    duracionExposicion: 0,
    duracionAcabado: 0,
    activo: true,
    orden: (servicios?.length || 0) + 1
  });

  // Estado configuración local editable
  const [cfgDraft, setCfgDraft] = useState(() => JSON.parse(JSON.stringify(config)));
  const [cfgSavedMsg, setCfgSavedMsg] = useState('');

  // Estado nueva excepción
  const [excForm, setExcForm] = useState({
    fecha: formatLocalDate(new Date()),
    abierto: false,
    horaApertura: '09:30',
    pausaInicio: '',
    pausaFin: '',
    horaCierre: '14:00',
    motivo: ''
  });

  // Estado nueva profesional
  const [proForm, setProForm] = useState({ nombre: '', especialidad: '' });

  // Estado clientas
  const [userSearch, setUserSearch] = useState('');
  const [newUserForm, setNewUserForm] = useState({ nombre: '', apellidos: '', telefono: '' });
  const [blockingUser, setBlockingUser] = useState(null);
  const [blockDays, setBlockDays] = useState(14);
  const [blockReason, setBlockReason] = useState('No asistencia sin aviso previo');
  const [userFeedback, setUserFeedback] = useState('');

  const activePros = useMemo(
    () => (profesionales || []).filter((p) => p.activo !== false),
    [profesionales]
  );

  const selectedAgendaPro = useMemo(
    () => activePros.find((p) => p.id === agendaProId) || activePros[0],
    [activePros, agendaProId]
  );

  const dayReservations = useMemo(() => {
    return (reservations || []).filter((r) => {
      if (r.fecha !== agendaDate) return false;
      if (r.estado !== 'confirmada' && r.estado !== 'bloqueada') return false;
      if (!selectedAgendaPro) return true;
      return !r.profesionalId || r.profesionalId === selectedAgendaPro.id;
    });
  }, [reservations, agendaDate, selectedAgendaPro]);

  const timelineItems = useMemo(() => assignTimelineLanes(dayReservations), [dayReservations]);
  const laneCount = useMemo(
    () => Math.max(1, ...timelineItems.map((i) => i.lane + 1)),
    [timelineItems]
  );

  const dayWindows = useMemo(
    () => getOpeningWindows(agendaDate, config, exceptions),
    [agendaDate, config, exceptions]
  );

  const timelineRange = useMemo(() => {
    const start = dayWindows.length > 0 ? Math.min(...dayWindows.map((w) => w.start)) : 9 * 60 + 30;
    const end = dayWindows.length > 0 ? Math.max(...dayWindows.map((w) => w.end)) : 20 * 60;
    return { start, end, total: Math.max(60, end - start) };
  }, [dayWindows]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return (users || []).filter((u) => {
      if (!q) return true;
      return (
        `${u.nombre} ${u.apellidos}`.toLowerCase().includes(q) ||
        (u.telefono || '').includes(q)
      );
    });
  }, [users, userSearch]);

  async function handleSaveManual(e) {
    e.preventDefault();
    setManualFeedback(null);
    if (manualMode === 'bloqueo') {
      const res = await onCreateReservation({
        profesionalId: selectedAgendaPro?.id,
        fecha: agendaDate,
        horaInicio: manualHora,
        selectedServices: [{ duracionAplicacion: Number(manualDuracionBloqueo || 30) }],
        creadaPorAdmin: true,
        esBloqueo: true,
        motivoBloqueo: manualNotas || 'Franja bloqueada por Yadira'
      });
      if (res.success) {
        setManualOpen(false);
        setManualNotas('');
      } else {
        setManualFeedback(res.message);
      }
      return;
    }

    const srv = servicios.find((s) => s.id === manualServiceId);
    if (!srv || !manualNombre.trim() || !manualTel.trim()) {
      setManualFeedback('Indica servicio, nombre de clienta y teléfono.');
      return;
    }

    const res = await onCreateReservation({
      profesionalId: selectedAgendaPro?.id,
      nombreCliente: manualNombre.trim(),
      telefonoCliente: manualTel.trim(),
      fecha: agendaDate,
      horaInicio: manualHora,
      selectedServices: [srv],
      notas: manualNotas,
      creadaPorAdmin: true,
      esNoRegistrado: true
    });
    if (res.success) {
      setManualOpen(false);
      setManualNombre('');
      setManualTel('');
      setManualNotas('');
    } else {
      setManualFeedback(res.message);
    }
  }

  function startEditServicio(srv) {
    setEditingSrv(srv.id);
    setSrvForm({ ...srv });
  }

  function startNewServicio() {
    setEditingSrv('NEW');
    setSrvForm({
      id: '',
      categoria: 'Tratamientos y Spa',
      nombre: '',
      descripcion: '',
      precio: 35,
      imagenUrl: '/images/srv-tratamiento.jpg',
      duracionAplicacion: 20,
      duracionExposicion: 0,
      duracionAcabado: 0,
      activo: true,
      orden: (servicios?.length || 0) + 1
    });
  }

  async function handleSubmitServicio(e) {
    e.preventDefault();
    await onSaveServicio(srvForm);
    setEditingSrv(null);
  }

  return (
    <div style={{ paddingTop: 24, paddingBottom: 60 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 18
        }}
      >
        <div>
          <h1 className="font-serif" style={{ margin: 0, fontSize: '1.75rem', fontWeight: 500 }}>
            Panel de gestión · Yadira Nature
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
            Agenda con tiempos de exposición, catálogo editable, horarios, clientas y lista de espera.
          </p>
        </div>
      </div>

      {/* Subnavegación */}
      <div className="category-pills" style={{ marginBottom: 22 }}>
        {[
          { id: 'agenda', label: 'Agenda y citas', icon: Calendar },
          { id: 'servicios', label: 'Servicios y tiempos', icon: Scissors },
          { id: 'horarios', label: 'Horarios y equipo', icon: Clock },
          { id: 'clientas', label: 'Clientas', icon: Users },
          { id: 'espera', label: `Lista de espera (${waitlist.filter((w) => w.estado === 'en_espera').length})`, icon: Bell }
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={`category-pill ${subTab === tab.id ? 'is-active' : ''}`}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              onClick={() => setSubTab(tab.id)}
            >
              <Icon size={14} strokeWidth={1.6} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. AGENDA Y CITAS */}
      {subTab === 'agenda' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            className="surface-card"
            style={{
              padding: 16,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
              <input
                type="date"
                className="field-input tabular"
                style={{ width: 'auto' }}
                value={agendaDate}
                onChange={(e) => setAgendaDate(e.target.value)}
              />
              {activePros.length > 1 && (
                <select
                  className="field-select"
                  style={{ width: 'auto' }}
                  value={selectedAgendaPro?.id || ''}
                  onChange={(e) => setAgendaProId(e.target.value)}
                >
                  {activePros.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              )}

              {/* Leyenda visual */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.78rem', marginLeft: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 3,
                      backgroundColor: 'var(--olive)'
                    }}
                  />
                  Atendiendo (ocupada)
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span
                    className="exposure-pattern"
                    style={{ width: 12, height: 12, borderRadius: 3 }}
                  />
                  Exposición (hueco libre)
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setManualMode('cita');
                  setManualOpen(true);
                  setManualFeedback(null);
                }}
              >
                <Plus size={14} />
                <span>Nueva cita manual</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setManualMode('bloqueo');
                  setManualOpen(true);
                  setManualFeedback(null);
                }}
              >
                <Ban size={14} />
                <span>Bloquear franja</span>
              </button>
            </div>
          </div>

          {manualOpen && (
            <form
              onSubmit={handleSaveManual}
              className="surface-card"
              style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <div style={{ fontWeight: 600 }}>
                {manualMode === 'cita'
                  ? `Añadir cita manual (${agendaDate})`
                  : `Bloquear franja (${agendaDate})`}
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                  gap: 10
                }}
              >
                <div>
                  <label className="field-label">Hora de inicio</label>
                  <input
                    type="time"
                    className="field-input tabular"
                    value={manualHora}
                    onChange={(e) => setManualHora(e.target.value)}
                    required
                  />
                </div>

                {manualMode === 'cita' ? (
                  <>
                    <div>
                      <label className="field-label">Tratamiento</label>
                      <select
                        className="field-select"
                        value={manualServiceId}
                        onChange={(e) => setManualServiceId(e.target.value)}
                      >
                        {servicios.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nombre} ({s.duracionAplicacion}+{s.duracionExposicion}+{s.duracionAcabado} min)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="field-label">Nombre de clienta</label>
                      <input
                        type="text"
                        className="field-input"
                        value={manualNombre}
                        onChange={(e) => setManualNombre(e.target.value)}
                        placeholder="Ej.: Ana López"
                        required
                      />
                    </div>
                    <div>
                      <label className="field-label">Teléfono</label>
                      <input
                        type="tel"
                        className="field-input tabular"
                        value={manualTel}
                        onChange={(e) => setManualTel(e.target.value)}
                        placeholder="600 000 000"
                        required
                      />
                    </div>
                  </>
                ) : (
                  <div>
                    <label className="field-label">Duración del bloqueo (min)</label>
                    <input
                      type="number"
                      min={10}
                      max={480}
                      step={5}
                      className="field-input tabular"
                      value={manualDuracionBloqueo}
                      onChange={(e) => setManualDuracionBloqueo(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label className="field-label">
                    {manualMode === 'cita' ? 'Nota (opcional)' : 'Motivo del bloqueo'}
                  </label>
                  <input
                    type="text"
                    className="field-input"
                    value={manualNotas}
                    onChange={(e) => setManualNotas(e.target.value)}
                    placeholder={manualMode === 'cita' ? 'Observaciones' : 'Ej.: Descanso / Recado'}
                  />
                </div>
              </div>

              {manualFeedback && (
                <div style={{ color: 'var(--terracotta)', fontSize: '0.86rem' }}>{manualFeedback}</div>
              )}

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Check size={14} />
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setManualOpen(false)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          {/* Timeline visual de tramos */}
          <div className="surface-card" style={{ padding: 20 }}>
            <h2 className="font-serif" style={{ margin: '0 0 14px', fontSize: '1.18rem', fontWeight: 500 }}>
              Línea de tiempo del día ({dayWindows.length === 0 ? 'Salón cerrado' : dayWindows.map((w) => `${minutesToTime(w.start)}–${minutesToTime(w.end)}`).join(' · ')})
            </h2>

            {timelineItems.length === 0 ? (
              <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
                No hay citas ni bloqueos registrados para este día.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Timeline gráfico horizontal proporcional */}
                <div style={{ overflowX: 'auto', paddingBottom: 6 }}>
                  <div style={{ minWidth: 680 }}>
                    {/* Marcas horarias */}
                    <div
                      className="tabular"
                      style={{
                        position: 'relative',
                        height: 22,
                        borderBottom: '1px solid var(--border-hairline)',
                        fontSize: '0.75rem',
                        color: 'var(--ink-muted)',
                        marginBottom: 8
                      }}
                    >
                      {Array.from({
                        length: Math.floor(timelineRange.total / 60) + 1
                      }).map((_, idx) => {
                        const minMark = Math.ceil(timelineRange.start / 60) * 60 + idx * 60;
                        if (minMark > timelineRange.end) return null;
                        const leftPct =
                          ((minMark - timelineRange.start) / timelineRange.total) * 100;
                        return (
                          <span
                            key={minMark}
                            style={{
                              position: 'absolute',
                              left: `${leftPct}%`,
                              transform: 'translateX(-50%)'
                            }}
                          >
                            {minutesToTime(minMark)}
                          </span>
                        );
                      })}
                    </div>

                    {/* Carriles */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {Array.from({ length: laneCount }).map((_, laneIdx) => {
                        const itemsInLane = timelineItems.filter((it) => it.lane === laneIdx);
                        return (
                          <div
                            key={laneIdx}
                            style={{
                              position: 'relative',
                              height: 54,
                              backgroundColor: 'var(--bg-subtle)',
                              borderRadius: 'var(--radius-sm)',
                              border: '1px solid var(--border-hairline)'
                            }}
                          >
                            {itemsInLane.map(({ res, start, end }) => {
                              const leftPct =
                                ((start - timelineRange.start) / timelineRange.total) * 100;
                              const widthPct = ((end - start) / timelineRange.total) * 100;
                              const activos = res.tramosActivos || [{ startMin: start, endMin: end }];
                              const expos = res.tramosExposicion || [];
                              const totalCita = Math.max(1, end - start);

                              return (
                                <div
                                  key={res.id}
                                  title={`${res.nombreCliente} (${res.horaInicio}–${res.horaFin})`}
                                  style={{
                                    position: 'absolute',
                                    top: 4,
                                    bottom: 4,
                                    left: `${leftPct}%`,
                                    width: `${widthPct}%`,
                                    borderRadius: 6,
                                    overflow: 'hidden',
                                    display: 'flex'
                                  }}
                                >
                                  {res.esBloqueo ? (
                                    <div
                                      className="blocked-segment-block"
                                      style={{
                                        width: '100%',
                                        height: '100%',
                                        padding: '4px 8px',
                                        fontSize: '0.74rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        whiteSpace: 'nowrap',
                                        overflow: 'hidden'
                                      }}
                                    >
                                      {res.motivoBloqueo || 'Bloqueado'}
                                    </div>
                                  ) : (
                                    <>
                                      {/* Renderizar los tramos activos y exposición posicionados dentro del bloque */}
                                      {activos.map((seg, i) => {
                                        const segL = ((seg.startMin - start) / totalCita) * 100;
                                        const segW = ((seg.endMin - seg.startMin) / totalCita) * 100;
                                        return (
                                          <div
                                            key={`a-${i}`}
                                            className="active-segment-block"
                                            style={{
                                              position: 'absolute',
                                              left: `${segL}%`,
                                              width: `${segW}%`,
                                              top: 0,
                                              bottom: 0,
                                              padding: '3px 6px',
                                              fontSize: '0.72rem',
                                              fontWeight: 600,
                                              overflow: 'hidden',
                                              whiteSpace: 'nowrap'
                                            }}
                                          >
                                            {i === 0 ? res.nombreCliente.split(' ')[0] : 'Lav.'}
                                          </div>
                                        );
                                      })}
                                      {expos.map((seg, i) => {
                                        const segL = ((seg.startMin - start) / totalCita) * 100;
                                        const segW = ((seg.endMin - seg.startMin) / totalCita) * 100;
                                        return (
                                          <div
                                            key={`e-${i}`}
                                            className="exposure-pattern"
                                            style={{
                                              position: 'absolute',
                                              left: `${segL}%`,
                                              width: `${segW}%`,
                                              top: 0,
                                              bottom: 0,
                                              padding: '3px 6px',
                                              fontSize: '0.7rem',
                                              overflow: 'hidden',
                                              whiteSpace: 'nowrap',
                                              display: 'flex',
                                              alignItems: 'center'
                                            }}
                                          >
                                            Exp. libre
                                          </div>
                                        );
                                      })}
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Lista detallada de citas del día */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {timelineItems.map(({ res }) => (
                    <div
                      key={res.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--border-hairline)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10
                      }}
                    >
                      <div>
                        <div className="tabular" style={{ fontWeight: 600 }}>
                          {res.horaInicio} — {res.horaFin} · {res.nombreCliente}
                          {res.telefonoCliente ? ` (${res.telefonoCliente})` : ''}
                        </div>
                        <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                          {res.esBloqueo
                            ? `Bloqueo: ${res.motivoBloqueo || 'Franja no disponible'}`
                            : (res.serviciosDetalle || []).map((s) => s.nombre).join(' + ')}
                          {res.tramosExposicion?.length > 0 && (
                            <span style={{ color: '#7D5A34', marginLeft: 8 }}>
                              (Exposición libre:{' '}
                              {res.tramosExposicion
                                .map((e) => `${minutesToTime(e.startMin)}–${minutesToTime(e.endMin)}`)
                                .join(', ')}
                              )
                            </span>
                          )}
                        </div>
                        {res.notas && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                            Nota: {res.notas}
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: 8 }}>
                        {!res.esBloqueo ? (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => onCancelReservation(res.id)}
                          >
                            Cancelar cita
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onDeleteReservation(res.id)}
                          >
                            Quitar bloqueo
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. SERVICIOS Y TIEMPOS */}
      {subTab === 'servicios' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
              Configura cada servicio en 3 tiempos. El tramo de <strong>Exposición</strong> queda libre para atender a otra clienta.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={startNewServicio}>
              <Plus size={14} />
              <span>Añadir tratamiento</span>
            </button>
          </div>

          {editingSrv && (
            <form
              onSubmit={handleSubmitServicio}
              className="surface-card"
              style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}
            >
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.15rem', fontWeight: 500 }}>
                {editingSrv === 'NEW' ? 'Nuevo tratamiento' : `Editando: ${srvForm.nombre}`}
              </h3>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
                <div>
                  <label className="field-label">Nombre</label>
                  <input
                    type="text"
                    className="field-input"
                    required
                    value={srvForm.nombre}
                    onChange={(e) => setSrvForm({ ...srvForm, nombre: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Categoría</label>
                  <input
                    type="text"
                    className="field-input"
                    required
                    value={srvForm.categoria}
                    onChange={(e) => setSrvForm({ ...srvForm, categoria: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Precio (€)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    className="field-input tabular"
                    required
                    value={srvForm.precio}
                    onChange={(e) => setSrvForm({ ...srvForm, precio: e.target.value })}
                  />
                </div>
                <div>
                  <label className="field-label">Fotografía</label>
                  <select
                    className="field-select"
                    value={srvForm.imagenUrl}
                    onChange={(e) => setSrvForm({ ...srvForm, imagenUrl: e.target.value })}
                  >
                    {IMAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="field-label">Descripción</label>
                <input
                  type="text"
                  className="field-input"
                  value={srvForm.descripcion}
                  onChange={(e) => setSrvForm({ ...srvForm, descripcion: e.target.value })}
                />
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: 12,
                  padding: 14,
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-sm)'
                }}
              >
                <div>
                  <label className="field-label">1. Aplicación (min · ocupada)</label>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    className="field-input tabular"
                    required
                    value={srvForm.duracionAplicacion}
                    onChange={(e) => setSrvForm({ ...srvForm, duracionAplicacion: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="field-label">2. Exposición (min · hueco libre)</label>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    className="field-input tabular"
                    value={srvForm.duracionExposicion}
                    onChange={(e) => setSrvForm({ ...srvForm, duracionExposicion: Number(e.target.value) })}
                  />
                </div>
                <div>
                  <label className="field-label">3. Lavado/Acabado (min · ocupada)</label>
                  <input
                    type="number"
                    min={0}
                    step={5}
                    className="field-input tabular"
                    value={srvForm.duracionAcabado}
                    onChange={(e) => setSrvForm({ ...srvForm, duracionAcabado: Number(e.target.value) })}
                  />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <span className="field-label">Total en salón</span>
                  <strong className="tabular" style={{ fontSize: '1.05rem' }}>
                    {formatDuration(
                      Number(srvForm.duracionAplicacion || 0) +
                        Number(srvForm.duracionExposicion || 0) +
                        Number(srvForm.duracionAcabado || 0)
                    )}
                  </strong>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Save size={14} />
                  <span>Guardar tratamiento</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setEditingSrv(null)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {servicios.map((srv) => {
              const app = Number(srv.duracionAplicacion || 0);
              const exp = Number(srv.duracionExposicion || 0);
              const aca = Number(srv.duracionAcabado || 0);
              const tot = Math.max(1, app + exp + aca);

              return (
                <div
                  key={srv.id}
                  className="surface-card"
                  style={{
                    padding: 14,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 240 }}>
                    <img
                      src={srv.imagenUrl}
                      alt={srv.nombre}
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 8,
                        objectFit: 'cover',
                        border: '1px solid var(--border-hairline)'
                      }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600 }}>
                        {srv.nombre}{' '}
                        <span style={{ fontWeight: 400, color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                          ({srv.categoria})
                        </span>
                      </div>
                      <div className="tabular" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                        {Number(srv.precio).toFixed(0)} € · {formatDuration(tot)} ({app}m +{' '}
                        {exp > 0 ? `${exp}m exp. libre` : '0m exp.'} + {aca}m)
                      </div>
                      {/* Barra visual proporcional */}
                      <div
                        style={{
                          marginTop: 6,
                          height: 7,
                          borderRadius: 999,
                          overflow: 'hidden',
                          display: 'flex',
                          maxWidth: 260,
                          border: '1px solid var(--border-hairline)'
                        }}
                      >
                        <div style={{ width: `${(app / tot) * 100}%`, backgroundColor: 'var(--olive)' }} />
                        {exp > 0 && (
                          <div className="exposure-pattern" style={{ width: `${(exp / tot) * 100}%`, border: 'none' }} />
                        )}
                        {aca > 0 && (
                          <div style={{ width: `${(aca / tot) * 100}%`, backgroundColor: '#5B7054' }} />
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => startEditServicio(srv)}
                    >
                      <Edit3 size={14} />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => onDeleteServicio(srv.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. HORARIOS, EXCEPCIONES Y EQUIPO */}
      {subTab === 'horarios' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="surface-card" style={{ padding: 20 }}>
            <h2 className="font-serif" style={{ margin: '0 0 14px', fontSize: '1.2rem', fontWeight: 500 }}>
              Datos del salón y horario semanal
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: 12,
                marginBottom: 16
              }}
            >
              <div>
                <label className="field-label">Teléfono visible</label>
                <input
                  type="text"
                  className="field-input tabular"
                  value={cfgDraft.telefono}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, telefono: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Dirección</label>
                <input
                  type="text"
                  className="field-input"
                  value={cfgDraft.direccion}
                  onChange={(e) => setCfgDraft({ ...cfgDraft, direccion: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Intervalo entre horas</label>
                <select
                  className="field-select tabular"
                  value={cfgDraft.intervaloMinutos}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, intervaloMinutos: Number(e.target.value) })
                  }
                >
                  <option value={10}>Cada 10 min</option>
                  <option value={15}>Cada 15 min</option>
                  <option value={20}>Cada 20 min</option>
                  <option value={30}>Cada 30 min</option>
                </select>
              </div>
              <div>
                <label className="field-label">Máx. clientas en exposición a la vez</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  className="field-input tabular"
                  value={cfgDraft.maxSimultaneasExposicion || 3}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, maxSimultaneasExposicion: Number(e.target.value) })
                  }
                />
              </div>
            </div>

            <div style={{ marginBottom: 18 }}>
              <label className="field-label">Aviso destacado en cabecera (dejar vacío para ocultar)</label>
              <input
                type="text"
                className="field-input"
                placeholder="Ej.: Cerrado por festivo el próximo lunes"
                value={cfgDraft.avisoEspecial || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, avisoEspecial: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {DAY_NAMES.map(({ key, label }) => {
                const day = cfgDraft.horariosSemanales?.[key] || {
                  abierto: false,
                  apertura: '09:30',
                  pausaInicio: null,
                  pausaFin: null,
                  cierre: '20:00'
                };
                return (
                  <div
                    key={key}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '110px 90px repeat(4, minmax(90px, 1fr))',
                      gap: 8,
                      alignItems: 'center',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-subtle)',
                      overflowX: 'auto'
                    }}
                  >
                    <strong style={{ fontSize: '0.88rem' }}>{label}</strong>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(day.abierto)}
                        onChange={(e) =>
                          setCfgDraft({
                            ...cfgDraft,
                            horariosSemanales: {
                              ...cfgDraft.horariosSemanales,
                              [key]: { ...day, abierto: e.target.checked }
                            }
                          })
                        }
                      />
                      Abierto
                    </label>
                    <input
                      type="time"
                      disabled={!day.abierto}
                      className="field-input tabular"
                      value={day.apertura || '09:30'}
                      onChange={(e) =>
                        setCfgDraft({
                          ...cfgDraft,
                          horariosSemanales: {
                            ...cfgDraft.horariosSemanales,
                            [key]: { ...day, apertura: e.target.value }
                          }
                        })
                      }
                    />
                    <input
                      type="time"
                      disabled={!day.abierto}
                      className="field-input tabular"
                      title="Inicio pausa mediodía (opcional)"
                      value={day.pausaInicio || ''}
                      onChange={(e) =>
                        setCfgDraft({
                          ...cfgDraft,
                          horariosSemanales: {
                            ...cfgDraft.horariosSemanales,
                            [key]: { ...day, pausaInicio: e.target.value || null }
                          }
                        })
                      }
                    />
                    <input
                      type="time"
                      disabled={!day.abierto}
                      className="field-input tabular"
                      title="Fin pausa mediodía (opcional)"
                      value={day.pausaFin || ''}
                      onChange={(e) =>
                        setCfgDraft({
                          ...cfgDraft,
                          horariosSemanales: {
                            ...cfgDraft.horariosSemanales,
                            [key]: { ...day, pausaFin: e.target.value || null }
                          }
                        })
                      }
                    />
                    <input
                      type="time"
                      disabled={!day.abierto}
                      className="field-input tabular"
                      value={day.cierre || '20:00'}
                      onChange={(e) =>
                        setCfgDraft({
                          ...cfgDraft,
                          horariosSemanales: {
                            ...cfgDraft.horariosSemanales,
                            [key]: { ...day, cierre: e.target.value }
                          }
                        })
                      }
                    />
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  await onSaveConfig(cfgDraft);
                  setCfgSavedMsg('Configuración guardada.');
                  setTimeout(() => setCfgSavedMsg(''), 3000);
                }}
              >
                <Save size={14} />
                <span>Guardar configuración y horario</span>
              </button>
              {cfgSavedMsg && (
                <span style={{ color: 'var(--olive)', fontSize: '0.88rem' }}>{cfgSavedMsg}</span>
              )}
            </div>
          </div>

          {/* Excepciones */}
          <div className="surface-card" style={{ padding: 20 }}>
            <h2 className="font-serif" style={{ margin: '0 0 12px', fontSize: '1.18rem', fontWeight: 500 }}>
              Festivos y horarios especiales
            </h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                gap: 10,
                marginBottom: 14
              }}
            >
              <input
                type="date"
                className="field-input tabular"
                value={excForm.fecha}
                onChange={(e) => setExcForm({ ...excForm, fecha: e.target.value })}
              />
              <select
                className="field-select"
                value={excForm.abierto ? 'open' : 'closed'}
                onChange={(e) => setExcForm({ ...excForm, abierto: e.target.value === 'open' })}
              >
                <option value="closed">Cerrado todo el día</option>
                <option value="open">Horario especial</option>
              </select>
              {excForm.abierto && (
                <>
                  <input
                    type="time"
                    className="field-input tabular"
                    value={excForm.horaApertura}
                    onChange={(e) => setExcForm({ ...excForm, horaApertura: e.target.value })}
                  />
                  <input
                    type="time"
                    className="field-input tabular"
                    value={excForm.horaCierre}
                    onChange={(e) => setExcForm({ ...excForm, horaCierre: e.target.value })}
                  />
                </>
              )}
              <input
                type="text"
                className="field-input"
                placeholder="Motivo (ej. Festivo)"
                value={excForm.motivo}
                onChange={(e) => setExcForm({ ...excForm, motivo: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  await onSaveException(excForm);
                  setExcForm({ ...excForm, motivo: '' });
                }}
              >
                <Plus size={14} />
                <span>Guardar excepción</span>
              </button>
            </div>

            {exceptions.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {exceptions.map((ex) => (
                  <div
                    key={ex.fecha}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '8px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-hairline)',
                      fontSize: '0.88rem'
                    }}
                  >
                    <span>
                      <strong className="tabular">{ex.fecha}</strong> ·{' '}
                      {ex.abierto ? `${ex.horaApertura}–${ex.horaCierre}` : 'Cerrado'}{' '}
                      {ex.motivo ? `(${ex.motivo})` : ''}
                    </span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDeleteException(ex.fecha)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Equipo */}
          <div className="surface-card" style={{ padding: 20 }}>
            <h2 className="font-serif" style={{ margin: '0 0 12px', fontSize: '1.18rem', fontWeight: 500 }}>
              Equipo del salón
            </h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
              <input
                type="text"
                className="field-input"
                style={{ maxWidth: 200 }}
                placeholder="Nombre"
                value={proForm.nombre}
                onChange={(e) => setProForm({ ...proForm, nombre: e.target.value })}
              />
              <input
                type="text"
                className="field-input"
                style={{ maxWidth: 260 }}
                placeholder="Especialidad"
                value={proForm.especialidad}
                onChange={(e) => setProForm({ ...proForm, especialidad: e.target.value })}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={async () => {
                  if (!proForm.nombre.trim()) return;
                  await onSaveProfesional(proForm);
                  setProForm({ nombre: '', especialidad: '' });
                }}
              >
                <UserPlus size={14} />
                <span>Añadir profesional</span>
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {profesionales.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-hairline)'
                  }}
                >
                  <div>
                    <strong>{p.nombre}</strong>{' '}
                    <span style={{ color: 'var(--ink-secondary)', fontSize: '0.86rem' }}>
                      · {p.especialidad}
                    </span>
                  </div>
                  {profesionales.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onDeleteProfesional(p.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. CLIENTAS */}
      {subTab === 'clientas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="surface-card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', marginBottom: 14 }}>
              <input
                type="search"
                className="field-input"
                style={{ maxWidth: 320 }}
                placeholder="Buscar por nombre o teléfono..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <input
                  type="text"
                  className="field-input"
                  style={{ width: 130 }}
                  placeholder="Nombre"
                  value={newUserForm.nombre}
                  onChange={(e) => setNewUserForm({ ...newUserForm, nombre: e.target.value })}
                />
                <input
                  type="text"
                  className="field-input"
                  style={{ width: 140 }}
                  placeholder="Apellidos"
                  value={newUserForm.apellidos}
                  onChange={(e) => setNewUserForm({ ...newUserForm, apellidos: e.target.value })}
                />
                <input
                  type="tel"
                  className="field-input tabular"
                  style={{ width: 130 }}
                  placeholder="Teléfono"
                  value={newUserForm.telefono}
                  onChange={(e) => setNewUserForm({ ...newUserForm, telefono: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={async () => {
                    const res = await onAddUser(newUserForm);
                    if (res.success) {
                      setNewUserForm({ nombre: '', apellidos: '', telefono: '' });
                      setUserFeedback('Clienta añadida (su contraseña inicial es su teléfono).');
                    } else {
                      setUserFeedback(res.message);
                    }
                  }}
                >
                  <UserPlus size={14} />
                  <span>Alta clienta</span>
                </button>
              </div>
            </div>

            {userFeedback && (
              <div style={{ marginBottom: 12, fontSize: '0.86rem', color: 'var(--olive)' }}>
                {userFeedback}
              </div>
            )}

            {blockingUser && (
              <div
                style={{
                  padding: 14,
                  marginBottom: 14,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: '#F8EAE7',
                  border: '1px solid #DEC4BF',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 10
                }}
              >
                <span style={{ fontSize: '0.88rem' }}>
                  Bloquear a <strong>{blockingUser.nombre}</strong> durante:
                </span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  className="field-input tabular"
                  style={{ width: 80 }}
                  value={blockDays}
                  onChange={(e) => setBlockDays(e.target.value)}
                />
                <span>días · Motivo:</span>
                <input
                  type="text"
                  className="field-input"
                  style={{ maxWidth: 240 }}
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={async () => {
                    await onBlockUser({
                      userId: blockingUser.id,
                      telefono: blockingUser.telefono,
                      dias: blockDays,
                      motivo: blockReason
                    });
                    setBlockingUser(null);
                  }}
                >
                  Confirmar bloqueo
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setBlockingUser(null)}
                >
                  Cancelar
                </button>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-hairline)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {u.nombre} {u.apellidos}{' '}
                      {u.rol === 'admin' && (
                        <span
                          style={{
                            fontSize: '0.73rem',
                            padding: '2px 7px',
                            borderRadius: 999,
                            backgroundColor: 'var(--bg-selected)',
                            color: 'var(--olive)'
                          }}
                        >
                          Admin
                        </span>
                      )}
                      {u.bloqueado && (
                        <span
                          style={{
                            fontSize: '0.73rem',
                            padding: '2px 7px',
                            borderRadius: 999,
                            backgroundColor: '#F8EAE7',
                            color: 'var(--terracotta)',
                            marginLeft: 6
                          }}
                        >
                          Bloqueada ({u.motivoBloqueo})
                        </span>
                      )}
                    </div>
                    <div className="tabular" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      {u.telefono}
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={async () => {
                        await onResetPassword(u.id, u.telefono);
                        setUserFeedback(`Contraseña de ${u.nombre} restablecida a su teléfono (${u.telefono}).`);
                      }}
                      title="Restablecer contraseña al número de teléfono"
                    >
                      <KeyRound size={13} />
                      <span>Reset clave</span>
                    </button>

                    {u.rol !== 'admin' && (
                      <>
                        {u.bloqueado ? (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => onUnblockUser(u.id, u.telefono)}
                          >
                            <Unlock size={13} />
                            <span>Desbloquear</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => setBlockingUser(u)}
                          >
                            <Lock size={13} />
                            <span>Bloquear</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => onDeleteUser(u.id)}
                          title="Eliminar cuenta"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. LISTA DE ESPERA */}
      {subTab === 'espera' && (
        <div className="surface-card" style={{ padding: 20 }}>
          <h2 className="font-serif" style={{ margin: '0 0 12px', fontSize: '1.2rem', fontWeight: 500 }}>
            Solicitudes en lista de espera
          </h2>
          {waitlist.length === 0 ? (
            <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
              No hay ninguna clienta en lista de espera actualmente.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {waitlist.map((w) => (
                <div
                  key={w.id}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-hairline)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {w.nombre} ({w.telefono}) · <span className="tabular">{w.fecha}</span>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                      {(w.serviciosDetalle || []).map((s) => s.nombre).join(' + ')} · Preferencia: {w.preferenciaHoraria} · Estado: {w.estado}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onDeleteWaitlist(w.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
