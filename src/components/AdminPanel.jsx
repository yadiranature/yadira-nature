import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Bell,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  Palette,
  Plus,
  Save,
  Scissors,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
  UserPlus,
  Users,
  X
} from 'lucide-react';
import {
  formatDuration,
  formatLocalDate,
  getOpeningWindows,
  minutesToTime,
  timeToMinutes
} from '../utils/scheduling';
import { compressImageFile, escapeCsvCell, sanitizeImageSrc } from '../utils/security';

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

const THEME_OPTIONS = [
  { id: 'olivo', name: 'Olivo y Lino', swatch: ['#F4F1EA', '#3C4F37', '#B58457'] },
  { id: 'arcilla', name: 'Arcilla Mediterránea', swatch: ['#F6F0EA', '#8A4F38', '#B58457'] },
  { id: 'salvia', name: 'Salvia y Arena', swatch: ['#EFF3EE', '#4A6354', '#9C7D5A'] },
  { id: 'bosque', name: 'Bosque Suave', swatch: ['#EFECE5', '#2E4234', '#A37549'] }
];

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
  onUpdateReservationStatus,
  onCancelReservation,
  onDeleteReservation,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  onResetPassword,
  onBlockUser,
  onUnblockUser,
  onDeleteWaitlist,
  onOpenLegal
}) {
  const [subTab, setSubTab] = useState('agenda');
  const [agendaDate, setAgendaDate] = useState(() => formatLocalDate(new Date()));
  const [agendaProId, setAgendaProId] = useState(() => profesionales?.[0]?.id || '');

  // Estado formulario cita manual / bloqueo
  const [manualOpen, setManualOpen] = useState(false);
  const [manualMode, setManualMode] = useState('cita');
  const [manualHora, setManualHora] = useState('10:00');
  const [manualServiceId, setManualServiceId] = useState(() => servicios?.[0]?.id || '');
  const [manualSelectedUserId, setManualSelectedUserId] = useState('');
  const [manualNombre, setManualNombre] = useState('');
  const [manualTel, setManualTel] = useState('');
  const [manualNotas, setManualNotas] = useState('');
  const [manualDuracionBloqueo, setManualDuracionBloqueo] = useState(30);
  const [manualFeedback, setManualFeedback] = useState(null);

  // Estado editor de servicio
  const [editingSrv, setEditingSrv] = useState(null);
  const [srvUploadError, setSrvUploadError] = useState('');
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

  // Borrador editable de configuración / diseño / legal (protegido frente a recargas)
  const [cfgDraft, setRawCfgDraft] = useState(() => JSON.parse(JSON.stringify(config)));
  const [cfgDirty, setCfgDirty] = useState(false);
  const [cfgSavedMsg, setCfgSavedMsg] = useState('');
  const [salonPhotoError, setSalonPhotoError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null);

  const setCfgDraft = (updater) => {
    setCfgDirty(true);
    setRawCfgDraft(updater);
  };

  useEffect(() => {
    if (!cfgDirty) {
      setRawCfgDraft(JSON.parse(JSON.stringify(config)));
    }
  }, [config, cfgDirty]);

  // Excepciones y profesionales
  const [excForm, setExcForm] = useState({
    fecha: formatLocalDate(new Date()),
    abierto: false,
    horaApertura: '09:30',
    pausaInicio: '',
    pausaFin: '',
    horaCierre: '14:00',
    motivo: ''
  });
  const [proForm, setProForm] = useState({ nombre: '', especialidad: '' });

  // Clientas
  const [userSearch, setUserSearch] = useState('');
  const [newUserForm, setNewUserForm] = useState({ nombre: '', apellidos: '', telefono: '' });
  const [editingUser, setEditingUser] = useState(null);
  const [blockingUser, setBlockingUser] = useState(null);
  const [blockDays, setBlockDays] = useState(14);
  const [blockReason, setBlockReason] = useState('No asistencia sin aviso previo');
  const [userFeedback, setUserFeedback] = useState('');

  useEffect(() => {
    const anyModalOpen = Boolean(
      editingSrv || manualOpen || editingUser || blockingUser || confirmAction
    );
    if (!anyModalOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setEditingSrv(null);
        setManualOpen(false);
        setEditingUser(null);
        setBlockingUser(null);
        setConfirmAction(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editingSrv, manualOpen, editingUser, blockingUser, confirmAction]);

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
      if (r.estado === 'cancelada') return false;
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

  async function saveDraft(label = 'Cambios guardados y aplicados.') {
    const res = await onSaveConfig(cfgDraft);
    if (!res || res.success !== false) {
      setCfgDirty(false);
      setCfgSavedMsg(label);
      setTimeout(() => setCfgSavedMsg(''), 3500);
    }
  }

  function handleExportCsv() {
    const rows = [
      ['Fecha', 'Inicio', 'Fin', 'Clienta', 'Teléfono', 'Servicios', 'Precio (€)', 'Estado', 'Notas']
    ];
    for (const { res } of timelineItems) {
      rows.push([
        res.fecha,
        res.horaInicio,
        res.horaFin,
        res.nombreCliente,
        res.telefonoCliente || '',
        res.esBloqueo
          ? res.motivoBloqueo || 'Bloqueo'
          : (res.serviciosDetalle || []).map((s) => s.nombre).join(' + '),
        Number(res.precioTotal || 0).toFixed(2),
        res.estado,
        res.notas || ''
      ]);
    }
    const csvContent =
      '\uFEFF' + rows.map((row) => row.map((cell) => escapeCsvCell(cell)).join(';')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agenda-yadira-nature-${agendaDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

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
      setManualFeedback('Indica tratamiento, nombre de clienta y teléfono.');
      return;
    }

    const res = await onCreateReservation({
      usuarioId: manualSelectedUserId || null,
      profesionalId: selectedAgendaPro?.id,
      nombreCliente: manualNombre.trim(),
      telefonoCliente: manualTel.trim(),
      fecha: agendaDate,
      horaInicio: manualHora,
      selectedServices: [srv],
      notas: manualNotas,
      creadaPorAdmin: true,
      esNoRegistrado: !manualSelectedUserId
    });
    if (res.success) {
      setManualOpen(false);
      setManualSelectedUserId('');
      setManualNombre('');
      setManualTel('');
      setManualNotas('');
    } else {
      setManualFeedback(res.message);
    }
  }

  async function handleUploadSalonPhoto(e) {
    setSalonPhotoError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 600, 0.84);
      setCfgDraft((prev) => ({ ...prev, fotoSalonUrl: dataUrl }));
    } catch (err) {
      setSalonPhotoError(err.message);
    }
  }

  async function handleUploadServicePhoto(e) {
    setSrvUploadError('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, 520, 0.82);
      setSrvForm((prev) => ({ ...prev, imagenUrl: dataUrl }));
    } catch (err) {
      setSrvUploadError(err.message);
    }
  }

  function startEditServicio(srv) {
    setEditingSrv(srv.id);
    setSrvUploadError('');
    setSrvForm({ ...srv });
  }

  function startNewServicio() {
    setEditingSrv('NEW');
    setSrvUploadError('');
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
            Panel de control · {config?.nombreSalon || 'Yadira Nature'}
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
            Control completo de tu agenda, tiempos de exposición, diseño de la web, datos legales y clientas.
          </p>
        </div>
      </div>

      {(!config?.datosLegales?.nif ||
        config.datosLegales.nif.toLowerCase().includes('pendiente')) && (
        <div
          className="salon-notice"
          style={{
            marginTop: 0,
            marginBottom: 16,
            justifyContent: 'space-between',
            flexWrap: 'wrap'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={16} strokeWidth={1.7} style={{ flexShrink: 0 }} />
            <span>
              Recuerda completar tu <strong>NIF / CIF</strong> antes de publicar el enlace oficial del salón.
            </span>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setSubTab('legal')}
          >
            Completar en Legal
          </button>
        </div>
      )}

      {/* Subnavegación de 6 áreas */}
      <div className="category-pills" style={{ marginBottom: 22 }}>
        {[
          { id: 'agenda', label: 'Agenda y citas', icon: Calendar },
          { id: 'servicios', label: 'Servicios y tiempos', icon: Scissors },
          { id: 'diseno', label: 'Diseño y textos web', icon: Palette },
          { id: 'horarios', label: 'Horarios y equipo', icon: Clock },
          { id: 'legal', label: 'Legal (España)', icon: ShieldCheck },
          {
            id: 'clientas',
            label: `Clientas y espera (${waitlist.filter((w) => w.estado === 'en_espera').length})`,
            icon: Users
          }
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

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: '0.78rem', marginLeft: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: 'var(--olive)' }} />
                  Atendiendo (ocupada)
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span className="exposure-pattern" style={{ width: 12, height: 12, borderRadius: 3 }} />
                  Exposición (hueco libre)
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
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
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleExportCsv}
                disabled={timelineItems.length === 0}
              >
                <Download size={14} />
                <span>Exportar CSV</span>
              </button>
            </div>
          </div>

          {/* Timeline visual */}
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
                <div className="timeline-scroll-hint">
                  Desliza horizontalmente para ver toda la jornada.
                </div>
                <div style={{ overflowX: 'auto', paddingBottom: 6 }}>
                  <div style={{ minWidth: 680 }}>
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
                        const leftPct = ((minMark - timelineRange.start) / timelineRange.total) * 100;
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
                              const leftPct = ((start - timelineRange.start) / timelineRange.total) * 100;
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

                {/* Lista detallada de citas */}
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
                        {!res.esBloqueo && (res.tramosExposicion?.length > 0 || res.tramosActivos?.length > 0) && (() => {
                          const sMin = timeToMinutes(res.horaInicio);
                          const eMin = Math.max(sMin + 1, timeToMinutes(res.horaFin));
                          const totMin = eMin - sMin;
                          return (
                            <div
                              style={{
                                position: 'relative',
                                marginTop: 8,
                                height: 8,
                                width: '100%',
                                maxWidth: 260,
                                borderRadius: 999,
                                overflow: 'hidden',
                                backgroundColor: 'var(--bg-subtle)',
                                border: '1px solid var(--border-hairline)'
                              }}
                              aria-label="Distribución de tramos activos y exposición"
                            >
                              {(res.tramosActivos || []).map((seg, i) => (
                                <span
                                  key={`ma-${i}`}
                                  style={{
                                    position: 'absolute',
                                    top: 0,
                                    bottom: 0,
                                    left: `${((seg.startMin - sMin) / totMin) * 100}%`,
                                    width: `${((seg.endMin - seg.startMin) / totMin) * 100}%`,
                                    backgroundColor: 'var(--olive)'
                                  }}
                                />
                              ))}
                              {(res.tramosExposicion || []).map((seg, i) => (
                                <span
                                  key={`me-${i}`}
                                  className="exposure-pattern"
                                  style={{
                                    position: 'absolute',
                                    top: 0,
                                    bottom: 0,
                                    border: 'none',
                                    left: `${((seg.startMin - sMin) / totMin) * 100}%`,
                                    width: `${((seg.endMin - seg.startMin) / totMin) * 100}%`
                                  }}
                                />
                              ))}
                            </div>
                          );
                        })()}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                        {!res.esBloqueo ? (
                          <>
                            <select
                              className="field-select"
                              style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
                              value={res.estado}
                              onChange={(e) => onUpdateReservationStatus(res.id, e.target.value)}
                            >
                              <option value="confirmada">Confirmada</option>
                              <option value="completada">Completada</option>
                              <option value="no_asistida">No asistida</option>
                              <option value="cancelada">Cancelada</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() =>
                                setConfirmAction({
                                  title: 'Cancelar cita',
                                  message: `¿Seguro que quieres cancelar la cita de ${res.nombreCliente} (${res.horaInicio}–${res.horaFin})? Se liberará el hueco y se avisará si hay alguien en lista de espera.`,
                                  confirmLabel: 'Sí, cancelar cita',
                                  danger: true,
                                  onConfirm: () => onCancelReservation(res.id)
                                })
                              }
                            >
                              Cancelar
                            </button>
                          </>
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
              Edita tus tratamientos, precios, orden, visibilidad o sube tus propias fotos reales.
            </p>
            <button type="button" className="btn btn-primary btn-sm" onClick={startNewServicio}>
              <Plus size={14} />
              <span>Añadir tratamiento</span>
            </button>
          </div>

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
                    opacity: srv.activo === false ? 0.6 : 1,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 14
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 240 }}>
                    <img
                      src={sanitizeImageSrc(srv.imagenUrl, '/images/srv-tratamiento.jpg')}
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
                        #{srv.orden} · {srv.nombre}{' '}
                        <span style={{ fontWeight: 400, color: 'var(--ink-muted)', fontSize: '0.82rem' }}>
                          ({srv.categoria}) {srv.activo === false ? '· Oculto' : ''}
                        </span>
                      </div>
                      <div className="tabular" style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
                        {Number(srv.precio).toFixed(0)} € · {formatDuration(tot)} ({app}m +{' '}
                        {exp > 0 ? `${exp}m exp. libre` : '0m exp.'} + {aca}m)
                      </div>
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

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSaveServicio({ ...srv, activo: srv.activo === false })}
                      title={srv.activo === false ? 'Mostrar en la web' : 'Ocultar temporalmente'}
                    >
                      {srv.activo === false ? <Eye size={14} /> : <EyeOff size={14} />}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        onSaveServicio({
                          ...srv,
                          id: '',
                          nombre: `${srv.nombre} (copia)`,
                          orden: servicios.length + 1
                        })
                      }
                      title="Duplicar tratamiento"
                    >
                      <Copy size={14} />
                    </button>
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
                      onClick={() =>
                        setConfirmAction({
                          title: 'Eliminar tratamiento',
                          message: `¿Seguro que quieres eliminar "${srv.nombre}"? Si solo quieres ocultarlo temporalmente puedes usar el icono del ojo.`,
                          confirmLabel: 'Sí, eliminar',
                          danger: true,
                          onConfirm: () => onDeleteServicio(srv.id)
                        })
                      }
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

      {/* 3. DISEÑO Y TEXTOS WEB (CMS) */}
      {subTab === 'diseno' && (
        <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <h2 className="font-serif" style={{ margin: '0 0 6px', fontSize: '1.22rem', fontWeight: 500 }}>
              Personalización de tu página web
            </h2>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              Cambia la fotografía principal, los colores botánicos, los textos de bienvenida, redes y pie de página.
            </p>
          </div>

          {/* Paletas */}
          <div>
            <div className="field-label">Paleta de color artesanal</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
              {THEME_OPTIONS.map((t) => {
                const active = (cfgDraft.temaVisual || 'olivo') === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className="surface-card"
                    style={{
                      padding: 12,
                      textAlign: 'left',
                      cursor: 'pointer',
                      borderColor: active ? 'var(--olive)' : 'var(--border-hairline)',
                      backgroundColor: active ? 'var(--bg-selected)' : 'var(--bg-surface)'
                    }}
                    onClick={() => setCfgDraft({ ...cfgDraft, temaVisual: t.id })}
                  >
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      {t.swatch.map((hex) => (
                        <span
                          key={hex}
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 999,
                            backgroundColor: hex,
                            border: '1px solid var(--border-strong)'
                          }}
                        />
                      ))}
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{t.name}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Foto del salón */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
            <img
              src={sanitizeImageSrc(cfgDraft.fotoSalonUrl, '/images/salon-avatar.jpg')}
              alt="Foto del salón"
              className="salon-avatar"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="field-label" style={{ margin: 0 }}>Fotografía circular principal del salón</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} />
                  <span>Subir foto del salón</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={handleUploadSalonPhoto}
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setCfgDraft({ ...cfgDraft, fotoSalonUrl: '/images/yadira-ilustracion.jpg' })}
                >
                  Usar ilustración de Yadira
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setCfgDraft({ ...cfgDraft, fotoSalonUrl: '/images/salon-avatar.jpg' })}
                >
                  Foto del interior
                </button>
              </div>
              {salonPhotoError && (
                <span style={{ color: 'var(--terracotta)', fontSize: '0.82rem' }}>{salonPhotoError}</span>
              )}
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label className="field-label">Nombre del salón</label>
              <input
                type="text"
                className="field-input"
                value={cfgDraft.nombreSalon || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, nombreSalon: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Subtítulo</label>
              <input
                type="text"
                className="field-input"
                value={cfgDraft.subtitulo || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, subtitulo: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Teléfono visible</label>
              <input
                type="text"
                className="field-input tabular"
                value={cfgDraft.telefono || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, telefono: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">WhatsApp (9 dígitos para botón directo)</label>
              <input
                type="text"
                className="field-input tabular"
                value={cfgDraft.whatsappNumero || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, whatsappNumero: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Dirección</label>
              <input
                type="text"
                className="field-input"
                value={cfgDraft.direccion || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, direccion: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Enlace de Google Maps</label>
              <input
                type="url"
                className="field-input"
                value={cfgDraft.googleMapsUrl || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, googleMapsUrl: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Instagram (URL completa, opcional)</label>
              <input
                type="url"
                className="field-input"
                placeholder="https://www.instagram.com/..."
                value={cfgDraft.instagramUrl || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, instagramUrl: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Email de contacto</label>
              <input
                type="email"
                className="field-input"
                value={cfgDraft.emailContacto || ''}
                onChange={(e) => setCfgDraft({ ...cfgDraft, emailContacto: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Valoración (1,0 a 5,0)</label>
              <input
                type="number"
                min={1}
                max={5}
                step="0.1"
                className="field-input tabular"
                value={cfgDraft.valoracion || 5.0}
                onChange={(e) => setCfgDraft({ ...cfgDraft, valoracion: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="field-label">Número de reseñas</label>
              <input
                type="number"
                min={0}
                className="field-input tabular"
                value={cfgDraft.numResenas ?? 24}
                onChange={(e) => setCfgDraft({ ...cfgDraft, numResenas: Number(e.target.value) })}
              />
            </div>
          </div>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.88rem',
              color: 'var(--ink-secondary)',
              cursor: 'pointer'
            }}
          >
            <input
              type="checkbox"
              checked={cfgDraft.mostrarValoracion !== false}
              onChange={(e) => setCfgDraft({ ...cfgDraft, mostrarValoracion: e.target.checked })}
            />
            <span>Mostrar valoración y enlace a reseñas de Google en la cabecera</span>
          </label>

          <div>
            <label className="field-label">Descripción breve bajo el título</label>
            <textarea
              rows={2}
              className="field-textarea"
              value={cfgDraft.descripcionSalon || ''}
              onChange={(e) => setCfgDraft({ ...cfgDraft, descripcionSalon: e.target.value })}
            />
          </div>

          <div>
            <label className="field-label">Aviso destacado en cabecera (dejar vacío para ocultar)</label>
            <input
              type="text"
              className="field-input"
              placeholder="Ej.: Cerrado por festivo el próximo lunes"
              value={cfgDraft.avisoEspecial || ''}
              onChange={(e) => setCfgDraft({ ...cfgDraft, avisoEspecial: e.target.value })}
            />
          </div>

          <div>
            <label className="field-label">Texto del pie de página</label>
            <input
              type="text"
              className="field-input"
              value={cfgDraft.textoFooter || ''}
              onChange={(e) => setCfgDraft({ ...cfgDraft, textoFooter: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => saveDraft('Diseño y textos guardados.')}>
              <Save size={14} />
              <span>Guardar diseño y textos</span>
            </button>
            {cfgSavedMsg && <span style={{ color: 'var(--olive)', fontSize: '0.88rem' }}>{cfgSavedMsg}</span>}
          </div>
        </div>
      )}

      {/* 4. HORARIOS, REGLAS DE RESERVA Y EQUIPO */}
      {subTab === 'horarios' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="surface-card" style={{ padding: 20 }}>
            <h2 className="font-serif" style={{ margin: '0 0 14px', fontSize: '1.2rem', fontWeight: 500 }}>
              Horarios de apertura y reglas de reserva
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                gap: 12,
                marginBottom: 16
              }}
            >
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
              <div>
                <label className="field-label">Antelación mín. para cancelar (horas)</label>
                <input
                  type="number"
                  min={0}
                  max={72}
                  className="field-input tabular"
                  value={cfgDraft.horasAntelacionCancelacion ?? 12}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, horasAntelacionCancelacion: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="field-label">Antelación máx. de agenda (días)</label>
                <input
                  type="number"
                  min={7}
                  max={180}
                  className="field-input tabular"
                  value={cfgDraft.diasMaxReserva ?? 60}
                  onChange={(e) =>
                    setCfgDraft({ ...cfgDraft, diasMaxReserva: Number(e.target.value) })
                  }
                />
              </div>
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
                  <div key={key} className="schedule-day-row">
                    <div className="schedule-day-head">
                      <strong style={{ fontSize: '0.9rem', alignSelf: 'center' }}>{label}</strong>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.84rem', alignSelf: 'center' }}>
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
                    </div>
                    <div className="schedule-time-field">
                      <label>Apertura</label>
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
                    </div>
                    <div className="schedule-time-field">
                      <label>Pausa inicio</label>
                      <input
                        type="time"
                        disabled={!day.abierto}
                        className="field-input tabular"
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
                    </div>
                    <div className="schedule-time-field">
                      <label>Pausa fin</label>
                      <input
                        type="time"
                        disabled={!day.abierto}
                        className="field-input tabular"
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
                    </div>
                    <div className="schedule-time-field">
                      <label>Cierre</label>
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
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => saveDraft('Horarios y reglas guardados.')}
              >
                <Save size={14} />
                <span>Guardar horarios y reglas</span>
              </button>
              {cfgSavedMsg && <span style={{ color: 'var(--olive)', fontSize: '0.88rem' }}>{cfgSavedMsg}</span>}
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
                      onClick={() =>
                        setConfirmAction({
                          title: 'Eliminar profesional',
                          message: `¿Seguro que quieres quitar a ${p.nombre} del equipo del salón?`,
                          confirmLabel: 'Sí, quitar',
                          danger: true,
                          onConfirm: () => onDeleteProfesional(p.id)
                        })
                      }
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

      {/* 5. DATOS LEGALES ESPAÑA (LSSI-CE / RGPD / LOPDGDD) */}
      {subTab === 'legal' && (
        <div className="surface-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <h2 className="font-serif" style={{ margin: '0 0 4px', fontSize: '1.22rem', fontWeight: 500 }}>
                Datos fiscales y textos legales (España)
              </h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                Cumple con la LSSI-CE, RGPD y LOPDGDD rellenando tus datos reales. Se actualizan al instante en todos los avisos legales.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenLegal?.('aviso')}
            >
              <FileText size={14} />
              <span>Previsualizar textos legales</span>
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div>
              <label className="field-label">Titular / Razón social</label>
              <input
                type="text"
                className="field-input"
                value={cfgDraft.datosLegales?.titular || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    datosLegales: { ...cfgDraft.datosLegales, titular: e.target.value }
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">NIF / CIF (obligatorio LSSI-CE)</label>
              <input
                type="text"
                className="field-input tabular"
                placeholder="Ej.: 12345678A o B12345678"
                value={cfgDraft.datosLegales?.nif || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    datosLegales: { ...cfgDraft.datosLegales, nif: e.target.value }
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Domicilio fiscal / profesional</label>
              <input
                type="text"
                className="field-input"
                value={cfgDraft.datosLegales?.domicilio || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    datosLegales: { ...cfgDraft.datosLegales, domicilio: e.target.value }
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Email de privacidad (derechos RGPD)</label>
              <input
                type="email"
                className="field-input"
                value={cfgDraft.datosLegales?.emailRgpd || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    datosLegales: { ...cfgDraft.datosLegales, emailRgpd: e.target.value }
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Teléfono legal</label>
              <input
                type="text"
                className="field-input tabular"
                value={cfgDraft.datosLegales?.telefonoLegal || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    datosLegales: { ...cfgDraft.datosLegales, telefonoLegal: e.target.value }
                  })
                }
              />
            </div>
            <div>
              <label className="field-label">Registro / Actividad profesional</label>
              <input
                type="text"
                className="field-input"
                value={cfgDraft.datosLegales?.registro || ''}
                onChange={(e) =>
                  setCfgDraft({
                    ...cfgDraft,
                    datosLegales: { ...cfgDraft.datosLegales, registro: e.target.value }
                  })
                }
              />
            </div>
          </div>

          <div>
            <label className="field-label">Condiciones adicionales de reserva y cancelación</label>
            <textarea
              rows={3}
              className="field-textarea"
              value={cfgDraft.datosLegales?.condicionesReserva || ''}
              onChange={(e) =>
                setCfgDraft({
                  ...cfgDraft,
                  datosLegales: { ...cfgDraft.datosLegales, condicionesReserva: e.target.value }
                })
              }
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => saveDraft('Datos legales guardados.')}
            >
              <Save size={14} />
              <span>Guardar datos legales</span>
            </button>
            {cfgSavedMsg && <span style={{ color: 'var(--olive)', fontSize: '0.88rem' }}>{cfgSavedMsg}</span>}
          </div>
        </div>
      )}

      {/* 6. CLIENTAS Y LISTA DE ESPERA */}
      {subTab === 'clientas' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="surface-card" style={{ padding: 18 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 14 }}>
              <input
                type="search"
                className="field-input"
                style={{ maxWidth: 360 }}
                placeholder="Buscar clienta por nombre o teléfono..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
              />
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))',
                  gap: 8,
                  alignItems: 'center'
                }}
              >
                <input
                  type="text"
                  className="field-input"
                  placeholder="Nombre"
                  value={newUserForm.nombre}
                  onChange={(e) => setNewUserForm({ ...newUserForm, nombre: e.target.value })}
                />
                <input
                  type="text"
                  className="field-input"
                  placeholder="Apellidos"
                  value={newUserForm.apellidos}
                  onChange={(e) => setNewUserForm({ ...newUserForm, apellidos: e.target.value })}
                />
                <input
                  type="tel"
                  className="field-input tabular"
                  placeholder="Teléfono"
                  value={newUserForm.telefono}
                  onChange={(e) => setNewUserForm({ ...newUserForm, telefono: e.target.value })}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  style={{ height: 42 }}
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
                      onClick={() => setEditingUser({ ...u })}
                    >
                      <Edit3 size={13} />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={async () => {
                        await onResetPassword(u.id, u.telefono);
                        setUserFeedback(`Contraseña de ${u.nombre} restablecida a su teléfono (${u.telefono}).`);
                      }}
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
                            onClick={() => onUnblockUser(u.id)}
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
                          onClick={() =>
                            setConfirmAction({
                              title: 'Eliminar cuenta de clienta',
                              message: `¿Seguro que quieres eliminar permanentemente a ${u.nombre} ${u.apellidos} (${u.telefono}) y sus citas vinculadas?`,
                              confirmLabel: 'Sí, eliminar cuenta',
                              danger: true,
                              onConfirm: () => onDeleteUser(u.id)
                            })
                          }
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
                        {(w.serviciosDetalle || []).map((s) => s.nombre).join(' + ')} · Preferencia:{' '}
                        {w.preferenciaHoraria} · Estado: {w.estado}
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
        </div>
      )}

      {/* MODAL: EDITAR / AÑADIR TRATAMIENTO Y TIEMPOS DE EXPOSICIÓN */}
      {editingSrv && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Editar tratamiento y tiempos de exposición"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingSrv(null);
          }}
        >
          <form onSubmit={handleSubmitServicio} className="modal-panel modal-panel-wide">
            <div className="modal-header-sticky">
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 500 }}>
                {editingSrv === 'NEW' ? 'Nuevo tratamiento' : `Editar: ${srvForm.nombre}`}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingSrv(null)}
                aria-label="Cerrar editor"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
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
                  <label className="field-label">Orden en lista</label>
                  <input
                    type="number"
                    min={1}
                    className="field-input tabular"
                    value={srvForm.orden || 1}
                    onChange={(e) => setSrvForm({ ...srvForm, orden: Number(e.target.value) })}
                  />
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

              {/* Bloque visual de los 3 tiempos */}
              <div
                style={{
                  padding: 14,
                  backgroundColor: 'var(--bg-subtle)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Tiempos en 3 fases</span>
                  <span className="tabular" style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                    Estancia total:{' '}
                    <strong style={{ color: 'var(--ink-primary)' }}>
                      {formatDuration(
                        Number(srvForm.duracionAplicacion || 0) +
                          Number(srvForm.duracionExposicion || 0) +
                          Number(srvForm.duracionAcabado || 0)
                      )}
                    </strong>
                  </span>
                </div>

                {/* Barra proporcional en vivo */}
                {(() => {
                  const app = Math.max(0, Number(srvForm.duracionAplicacion || 0));
                  const exp = Math.max(0, Number(srvForm.duracionExposicion || 0));
                  const aca = Math.max(0, Number(srvForm.duracionAcabado || 0));
                  const tot = Math.max(1, app + exp + aca);
                  return (
                    <div>
                      <div
                        style={{
                          height: 12,
                          borderRadius: 999,
                          overflow: 'hidden',
                          display: 'flex',
                          border: '1px solid var(--border-hairline)',
                          backgroundColor: 'var(--bg-surface)'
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
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6, fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                        <span>Aplicación: {app}m (ocupada)</span>
                        <span>Exposición: {exp}m (libre)</span>
                        <span>Lavado/Acabado: {aca}m (ocupada)</span>
                      </div>
                    </div>
                  );
                })()}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
                  <div>
                    <label className="field-label">1. Aplicación (min)</label>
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
                    <label className="field-label">2. Exposición libre (min)</label>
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
                    <label className="field-label">3. Lavado/Acabado (min)</label>
                    <input
                      type="number"
                      min={0}
                      step={5}
                      className="field-input tabular"
                      value={srvForm.duracionAcabado}
                      onChange={(e) => setSrvForm({ ...srvForm, duracionAcabado: Number(e.target.value) })}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                <img
                  src={sanitizeImageSrc(srvForm.imagenUrl, '/images/srv-tratamiento.jpg')}
                  alt="Vista previa"
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 10,
                    objectFit: 'cover',
                    border: '1px solid var(--border-hairline)'
                  }}
                />
                <div style={{ flex: 1, minWidth: 180 }}>
                  <label className="field-label">Foto predefinida</label>
                  <select
                    className="field-select"
                    value={srvForm.imagenUrl.startsWith('data:') ? '' : srvForm.imagenUrl}
                    onChange={(e) => setSrvForm({ ...srvForm, imagenUrl: e.target.value })}
                  >
                    {srvForm.imagenUrl.startsWith('data:') && <option value="">Foto propia subida</option>}
                    {IMAGE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label">O subir foto propia</label>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />
                    <span>Subir imagen</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={handleUploadServicePhoto}
                    />
                  </label>
                </div>
              </div>
              {srvUploadError && (
                <div style={{ color: 'var(--terracotta)', fontSize: '0.84rem' }}>{srvUploadError}</div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 4 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  <Save size={15} />
                  <span>Guardar tratamiento</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingSrv(null)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: NUEVA CITA MANUAL / BLOQUEAR FRANJA */}
      {manualOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Nueva cita manual o bloqueo"
          onClick={(e) => {
            if (e.target === e.currentTarget) setManualOpen(false);
          }}
        >
          <form onSubmit={handleSaveManual} className="modal-panel modal-panel-wide">
            <div className="modal-header-sticky">
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 500 }}>
                {manualMode === 'cita'
                  ? `Nueva cita manual (${agendaDate})`
                  : `Bloquear franja (${agendaDate})`}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setManualOpen(false)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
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
                      <label className="field-label">Clienta registrada (opcional)</label>
                      <select
                        className="field-select"
                        value={manualSelectedUserId}
                        onChange={(e) => {
                          const uid = e.target.value;
                          setManualSelectedUserId(uid);
                          const u = users.find((item) => item.id === uid);
                          if (u) {
                            setManualNombre(`${u.nombre} ${u.apellidos}`);
                            setManualTel(u.telefono);
                          }
                        }}
                      >
                        <option value="">Nueva / sin cuenta</option>
                        {users.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nombre} {u.apellidos} ({u.telefono})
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

              <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
                  <Check size={15} />
                  <span>Guardar</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setManualOpen(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: EDITAR CLIENTA */}
      {editingUser && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Editar clienta"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingUser(null);
          }}
        >
          <div className="modal-panel">
            <div className="modal-header-sticky">
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 500 }}>
                Editar clienta
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setEditingUser(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label">Nombre</label>
                <input
                  type="text"
                  className="field-input"
                  value={editingUser.nombre}
                  onChange={(e) => setEditingUser({ ...editingUser, nombre: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Apellidos</label>
                <input
                  type="text"
                  className="field-input"
                  value={editingUser.apellidos}
                  onChange={(e) => setEditingUser({ ...editingUser, apellidos: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Teléfono</label>
                <input
                  type="tel"
                  className="field-input tabular"
                  value={editingUser.telefono}
                  onChange={(e) => setEditingUser({ ...editingUser, telefono: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Rol</label>
                <select
                  className="field-select"
                  value={editingUser.rol}
                  onChange={(e) => setEditingUser({ ...editingUser, rol: e.target.value })}
                >
                  <option value="cliente">Clienta</option>
                  <option value="admin">Administradora</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={async () => {
                    const res = await onUpdateUser(editingUser.id, editingUser);
                    if (res.success) {
                      setEditingUser(null);
                      setUserFeedback('Datos de clienta actualizados.');
                    } else {
                      setUserFeedback(res.message);
                    }
                  }}
                >
                  <Save size={15} />
                  <span>Guardar cambios</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingUser(null)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: BLOQUEAR CLIENTA */}
      {blockingUser && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Bloquear clienta temporalmente"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBlockingUser(null);
          }}
        >
          <div className="modal-panel">
            <div className="modal-header-sticky">
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.22rem', fontWeight: 500 }}>
                Bloquear a {blockingUser.nombre}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setBlockingUser(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label className="field-label">Duración del bloqueo (días)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  className="field-input tabular"
                  value={blockDays}
                  onChange={(e) => setBlockDays(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label">Motivo visible</label>
                <input
                  type="text"
                  className="field-input"
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-danger-outline"
                  style={{ flex: 1 }}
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
                  <Lock size={15} />
                  <span>Confirmar bloqueo</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setBlockingUser(null)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMACIÓN SEGURA DE ACCIONES DESTRUCTIVAS */}
      {confirmAction && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={confirmAction.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmAction(null);
          }}
        >
          <div className="modal-panel">
            <div className="modal-header-sticky">
              <h3 className="font-serif" style={{ margin: 0, fontSize: '1.2rem', fontWeight: 500 }}>
                {confirmAction.title}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmAction(null)}
                aria-label="Cerrar"
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ margin: '0 0 18px', fontSize: '0.92rem', color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
              {confirmAction.message}
            </p>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className={`btn ${confirmAction.danger ? 'btn-danger-outline' : 'btn-primary'}`}
                style={{ flex: 1 }}
                onClick={async () => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await fn();
                }}
              >
                {confirmAction.confirmLabel || 'Confirmar'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmAction(null)}
              >
                Volver
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
