import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BellPlus,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Phone,
  Plus,
  Sparkles,
  User,
  X
} from 'lucide-react';
import {
  buildAppointmentSegments,
  formatDuration,
  formatLocalDate,
  getAvailableSlots,
  getOpeningWindows,
  parseLocalDate
} from '../utils/scheduling';

import { sanitizeImageSrc } from '../utils/security';

const WEEKDAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTHS_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function formatFullSpanishDate(dateStr) {
  if (!dateStr) return '';
  const d = parseLocalDate(dateStr);
  return d.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
}

export default function BookingFlow({
  config,
  servicios,
  profesionales,
  reservations,
  exceptions,
  currentUser,
  onConfirmReservation,
  onOpenAuth,
  onOpenProfile,
  onOpenWaitlist,
  initialPrefill = null,
  onClearPrefill
}) {
  const activeServices = useMemo(
    () => (servicios || []).filter((s) => s.activo !== false),
    [servicios]
  );

  const categories = useMemo(() => {
    const cats = ['Todos'];
    for (const s of activeServices) {
      if (s.categoria && !cats.includes(s.categoria)) cats.push(s.categoria);
    }
    return cats;
  }, [activeServices]);

  const activePros = useMemo(
    () => (profesionales || []).filter((p) => p.activo !== false),
    [profesionales]
  );

  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [selectedServiceIds, setSelectedServiceIds] = useState(() => {
    if (initialPrefill?.serviciosDetalle?.length) {
      return initialPrefill.serviciosDetalle.map((s) => s.id);
    }
    return [];
  });
  const [catalogExpanded, setCatalogExpanded] = useState(
    () => !(initialPrefill?.serviciosDetalle?.length > 0)
  );
  const [selectedProId, setSelectedProId] = useState('any');
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedDate, setSelectedDate] = useState(() => {
    if (initialPrefill?.fecha) return initialPrefill.fecha;
    const today = new Date();
    return formatLocalDate(today);
  });
  const [selectedSlot, setSelectedSlot] = useState(
    initialPrefill?.horaInicio ? { horaInicio: initialPrefill.horaInicio } : null
  );
  const [notas, setNotas] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const ticketRef = useRef(null);
  const userPickedDateRef = useRef(false);

  useEffect(() => {
    if (!initialPrefill) return;
    if (initialPrefill.serviciosDetalle?.length) {
      setSelectedServiceIds(initialPrefill.serviciosDetalle.map((s) => s.id));
      setCatalogExpanded(false);
    }
    if (initialPrefill.fecha) {
      const today = new Date();
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const target = parseLocalDate(initialPrefill.fecha);
      const targetStart = new Date(target.getFullYear(), target.getMonth(), target.getDate());
      const diffDays = Math.floor((targetStart - todayStart) / (1000 * 60 * 60 * 24));
      setWeekOffset(Math.max(0, Math.floor(diffDays / 7)));
      setSelectedDate(initialPrefill.fecha);
      userPickedDateRef.current = true;
    }
    if (initialPrefill.horaInicio) {
      setSelectedSlot({ horaInicio: initialPrefill.horaInicio });
    }
  }, [initialPrefill]);

  const selectedServices = useMemo(
    () => activeServices.filter((s) => selectedServiceIds.includes(s.id)),
    [activeServices, selectedServiceIds]
  );

  const filteredServices = useMemo(() => {
    if (selectedCategory === 'Todos') return activeServices;
    return activeServices.filter((s) => s.categoria === selectedCategory);
  }, [activeServices, selectedCategory]);

  // Calcular los 7 días visibles a partir de hoy + weekOffset * 7 respetando diasMaxReserva
  const maxWeeks = Math.max(1, Math.floor(Number(config?.diasMaxReserva || 60) / 7));
  const visibleDays = useMemo(() => {
    const today = new Date();
    const todayStr = formatLocalDate(today);
    const maxD = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() + Number(config?.diasMaxReserva || 60)
    );
    const maxStr = formatLocalDate(maxD);
    const list = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + weekOffset * 7 + i);
      const dateStr = formatLocalDate(d);
      const windows = getOpeningWindows(dateStr, config, exceptions);
      const isOpen = windows.length > 0 && dateStr >= todayStr && dateStr <= maxStr;
      const slots =
        isOpen && selectedServices.length > 0
          ? getAvailableSlots({
              dateStr,
              selectedServices,
              profesionalId: selectedProId,
              profesionales: activePros,
              reservations,
              config,
              exceptions
            })
          : [];
      list.push({
        dateStr,
        weekday: WEEKDAYS_SHORT[d.getDay()],
        dayLabel: `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`,
        isOpen,
        hasSlots: slots.length > 0
      });
    }
    return list;
  }, [weekOffset, config, exceptions, selectedServices, selectedProId, activePros, reservations]);

  const selectedDateIsOpen = useMemo(
    () => getOpeningWindows(selectedDate, config, exceptions).length > 0,
    [selectedDate, config, exceptions]
  );

  // Si la clienta entra un domingo, festivo o fuera de horario y aún no eligió día manual,
  // preseleccionar el primer día abierto con huecos disponibles
  useEffect(() => {
    if (userPickedDateRef.current || initialPrefill?.fecha || selectedServices.length === 0) {
      return;
    }
    const today = new Date();
    const currentOpen = getOpeningWindows(selectedDate, config, exceptions).length > 0;
    const currentHasSlots =
      currentOpen &&
      getAvailableSlots({
        dateStr: selectedDate,
        selectedServices,
        profesionalId: selectedProId,
        profesionales: activePros,
        reservations,
        config,
        exceptions
      }).length > 0;

    if (currentHasSlots) return;

    for (let i = 0; i < 14; i += 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const dStr = formatLocalDate(d);
      if (getOpeningWindows(dStr, config, exceptions).length === 0) continue;
      const slots = getAvailableSlots({
        dateStr: dStr,
        selectedServices,
        profesionalId: selectedProId,
        profesionales: activePros,
        reservations,
        config,
        exceptions
      });
      if (slots.length > 0) {
        setWeekOffset(Math.floor(i / 7));
        setSelectedDate(dStr);
        setSelectedSlot(null);
        break;
      }
    }
  }, [selectedDate, selectedServices, selectedProId, activePros, reservations, config, exceptions, initialPrefill]);

  // Asegurar fecha válida si la actual está cerrada
  const daySlots = useMemo(() => {
    if (!selectedDate || selectedServices.length === 0) return [];
    return getAvailableSlots({
      dateStr: selectedDate,
      selectedServices,
      profesionalId: selectedProId,
      profesionales: activePros,
      reservations,
      config,
      exceptions
    });
  }, [selectedDate, selectedServices, selectedProId, activePros, reservations, config, exceptions]);

  const morningSlots = useMemo(
    () => daySlots.filter((s) => s.startMin < 14 * 60),
    [daySlots]
  );
  const afternoonSlots = useMemo(
    () => daySlots.filter((s) => s.startMin >= 14 * 60),
    [daySlots]
  );

  const totalPrice = useMemo(
    () => selectedServices.reduce((acc, s) => acc + Number(s.precio || 0), 0),
    [selectedServices]
  );

  const previewSegments = useMemo(() => {
    if (selectedServices.length === 0) return null;
    const baseMin = selectedSlot?.startMin ?? 600;
    return buildAppointmentSegments(baseMin, selectedServices);
  }, [selectedServices, selectedSlot]);

  function toggleService(id) {
    setFeedback(null);
    setSelectedSlot(null);
    if (onClearPrefill) onClearPrefill();
    setSelectedServiceIds((prev) => {
      const adding = !prev.includes(id);
      const next = adding ? [...prev, id] : prev.filter((item) => item !== id);
      if (adding) {
        setCatalogExpanded(false);
      } else if (next.length === 0) {
        setCatalogExpanded(true);
      }
      return next;
    });
  }

  async function handleConfirm() {
    setFeedback(null);
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (selectedServices.length === 0 || !selectedDate || !selectedSlot) {
      setFeedback({ type: 'error', text: 'Elige tratamiento, fecha y hora para confirmar.' });
      return;
    }

    setSubmitting(true);
    const matchedSlot =
      daySlots.find((s) => s.horaInicio === selectedSlot.horaInicio) || selectedSlot;
    const res = await onConfirmReservation({
      usuarioId: currentUser.id,
      profesionalId: matchedSlot.profesionalId || activePros[0]?.id,
      nombreCliente: `${currentUser.nombre} ${currentUser.apellidos}`.trim(),
      telefonoCliente: currentUser.telefono,
      fecha: selectedDate,
      horaInicio: matchedSlot.horaInicio,
      selectedServices,
      notas
    });
    setSubmitting(false);

    if (res.success) {
      setSelectedSlot(null);
      setNotas('');
      setFeedback({
        type: 'success',
        text: `Cita confirmada para el ${formatFullSpanishDate(selectedDate)} a las ${matchedSlot.horaInicio}.`
      });
    } else {
      setFeedback({ type: 'error', text: res.message || 'No se pudo completar la reserva.' });
    }
  }

  return (
    <div className="booking-grid">
      {/* COLUMNA IZQUIERDA: Pasos 1, 2 y 3 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        {/* PASO 1: Tratamientos */}
        <section>
          <div
            className="step-header"
            style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="step-badge">1</span>
              <h2 className="step-title">
                {selectedServices.length > 0 && !catalogExpanded
                  ? 'Tratamiento seleccionado'
                  : 'Selecciona un tratamiento'}
              </h2>
            </div>

            {selectedServices.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCatalogExpanded((v) => !v)}
              >
                {catalogExpanded ? (
                  <>
                    <ChevronDown size={14} strokeWidth={1.7} style={{ transform: 'rotate(180deg)' }} />
                    <span>Minimizar lista</span>
                  </>
                ) : (
                  <>
                    <Plus size={14} strokeWidth={1.7} />
                    <span>Cambiar / añadir otro</span>
                  </>
                )}
              </button>
            )}
          </div>

          {!catalogExpanded && selectedServices.length > 0 ? (
            <div className="service-list">
              {selectedServices.map((srv) => {
                const totalMin =
                  Number(srv.duracionAplicacion || 0) +
                  Number(srv.duracionExposicion || 0) +
                  Number(srv.duracionAcabado || 0);
                return (
                  <div
                    key={srv.id}
                    className="service-card is-selected"
                    style={{ cursor: 'default' }}
                  >
                    <img
                      src={sanitizeImageSrc(srv.imagenUrl, '/images/srv-tratamiento.jpg')}
                      alt={srv.nombre}
                      className="service-thumb"
                      style={{ width: 52, height: 52 }}
                    />
                    <div className="service-body">
                      <div className="service-name">{srv.nombre}</div>
                      <div className="service-meta tabular">
                        <span>{formatDuration(totalMin)}</span>
                        <span>·</span>
                        <strong style={{ color: 'var(--ink-primary)' }}>
                          {Number(srv.precio).toFixed(0)} €
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => toggleService(srv.id)}
                      aria-label={`Quitar ${srv.nombre}`}
                      title="Quitar tratamiento"
                    >
                      <X size={16} strokeWidth={1.8} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              <div className="category-pills">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`category-pill ${selectedCategory === cat ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="service-list">
                {filteredServices.map((srv) => {
                  const isSelected = selectedServiceIds.includes(srv.id);
                  const totalMin =
                    Number(srv.duracionAplicacion || 0) +
                    Number(srv.duracionExposicion || 0) +
                    Number(srv.duracionAcabado || 0);

                  return (
                    <button
                      key={srv.id}
                      type="button"
                      className={`service-card ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => toggleService(srv.id)}
                    >
                      <img
                        src={sanitizeImageSrc(srv.imagenUrl, '/images/srv-tratamiento.jpg')}
                        alt={srv.nombre}
                        className="service-thumb"
                      />
                      <div className="service-body">
                        <div className="service-name">{srv.nombre}</div>
                        <div className="service-meta tabular">
                          <span>{formatDuration(totalMin)}</span>
                          <span>·</span>
                          <strong style={{ color: 'var(--ink-primary)' }}>
                            {Number(srv.precio).toFixed(0)} €
                          </strong>
                        </div>
                        {srv.descripcion && <p className="service-desc">{srv.descripcion}</p>}
                      </div>
                      <span className="service-check" aria-hidden="true">
                        <Check size={14} strokeWidth={2.5} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* PASO 2: Fecha */}
        <section>
          <div className="week-nav">
            <div className="step-header" style={{ marginBottom: 0 }}>
              <span className="step-badge">2</span>
              <h2 className="step-title">Selecciona una fecha</h2>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={weekOffset === 0}
                onClick={() => setWeekOffset((w) => Math.max(0, w - 1))}
                aria-label="Semana anterior"
              >
                <ChevronLeft size={16} strokeWidth={1.6} />
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={weekOffset >= maxWeeks}
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Semana siguiente"
              >
                <ChevronRight size={16} strokeWidth={1.6} />
              </button>
            </div>
          </div>

          {activePros.length > 1 && (
            <div style={{ marginBottom: 12 }}>
              <label className="field-label" htmlFor="pro-selector">
                Profesional
              </label>
              <select
                id="pro-selector"
                className="field-select"
                value={selectedProId}
                onChange={(e) => {
                  setSelectedProId(e.target.value);
                  setSelectedSlot(null);
                }}
              >
                <option value="any">Cualquier profesional disponible</option>
                {activePros.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} — {p.especialidad}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="date-strip">
            {visibleDays.map((day) => {
              const isSel = selectedDate === day.dateStr;
              return (
                <button
                  key={day.dateStr}
                  type="button"
                  disabled={!day.isOpen}
                  className={`date-pill ${isSel ? 'is-selected' : ''} ${
                    day.isOpen && !day.hasSlots ? 'is-full' : ''
                  }`}
                  onClick={() => {
                    userPickedDateRef.current = true;
                    setSelectedDate(day.dateStr);
                    setSelectedSlot(null);
                    setFeedback(null);
                  }}
                >
                  <span className="date-weekday">{day.weekday}</span>
                  <span className="date-daynum tabular">{day.dayLabel}</span>
                  <span className="date-status-dot" />
                </button>
              );
            })}
          </div>
        </section>

        {/* PASO 3: Hora */}
        <section>
          <div className="step-header">
            <span className="step-badge">3</span>
            <h2 className="step-title">Elige una hora</h2>
          </div>

          {selectedServices.length === 0 ? (
            <div className="surface-card" style={{ padding: 18, color: 'var(--ink-secondary)' }}>
              Selecciona al menos un tratamiento arriba para ver los horarios disponibles.
            </div>
          ) : !selectedDateIsOpen ? (
            <div className="surface-card" style={{ padding: 20, color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
              El salón permanece cerrado el{' '}
              <strong style={{ color: 'var(--ink-primary)' }}>
                {formatFullSpanishDate(selectedDate)}
              </strong>
              . Selecciona otro día abierto arriba para ver los horarios disponibles.
            </div>
          ) : daySlots.length === 0 ? (
            <div
              className="surface-card"
              style={{
                padding: 20,
                display: 'flex',
                flexDirection: 'column',
                gap: 12
              }}
            >
              <div style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>
                No quedan huecos compatibles el{' '}
                <strong style={{ color: 'var(--ink-primary)' }}>
                  {formatFullSpanishDate(selectedDate)}
                </strong>{' '}
                para la duración de este tratamiento ({formatDuration(previewSegments?.duracionTotal || 0)}).
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenWaitlist(selectedDate, selectedServices)}
                >
                  <BellPlus size={15} strokeWidth={1.6} />
                  <span>Apuntarme a la lista de espera de este día</span>
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {morningSlots.length > 0 && (
                <div>
                  <div className="field-label">Mañana</div>
                  <div className="time-grid">
                    {morningSlots.map((slot) => {
                      const isSel = selectedSlot?.horaInicio === slot.horaInicio;
                      return (
                        <button
                          key={slot.horaInicio}
                          type="button"
                          className={`time-pill tabular ${isSel ? 'is-selected' : ''}`}
                          onClick={() => {
                            setSelectedSlot(slot);
                            setFeedback(null);
                          }}
                        >
                          {slot.horaInicio}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {afternoonSlots.length > 0 && (
                <div>
                  <div className="field-label">Tarde</div>
                  <div className="time-grid">
                    {afternoonSlots.map((slot) => {
                      const isSel = selectedSlot?.horaInicio === slot.horaInicio;
                      return (
                        <button
                          key={slot.horaInicio}
                          type="button"
                          className={`time-pill tabular ${isSel ? 'is-selected' : ''}`}
                          onClick={() => {
                            setSelectedSlot(slot);
                            setFeedback(null);
                          }}
                        >
                          {slot.horaInicio}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* COLUMNA DERECHA: Ticket resumen "Tu cita" */}
      <aside ref={ticketRef} className="surface-card ticket-card" aria-label="Resumen de tu cita">
        <h2 className="ticket-title">Tu cita</h2>

        {selectedServices.length === 0 ? (
          <p style={{ color: 'var(--ink-secondary)', fontSize: '0.92rem', margin: 0 }}>
            Aún no has elegido ningún tratamiento.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {selectedServices.map((srv) => {
              const mins =
                Number(srv.duracionAplicacion || 0) +
                Number(srv.duracionExposicion || 0) +
                Number(srv.duracionAcabado || 0);
              return (
                <div
                  key={srv.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12
                  }}
                >
                  <img
                    src={sanitizeImageSrc(srv.imagenUrl, '/images/srv-tratamiento.jpg')}
                    alt={srv.nombre}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 8,
                      objectFit: 'cover',
                      border: '1px solid var(--border-hairline)',
                      flexShrink: 0
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.93rem' }}>{srv.nombre}</div>
                    <div
                      className="tabular"
                      style={{
                        fontSize: '0.82rem',
                        color: 'var(--ink-secondary)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5
                      }}
                    >
                      <Clock size={13} strokeWidth={1.6} />
                      <span>{formatDuration(mins)}</span>
                    </div>
                  </div>
                  <div className="tabular" style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                    {Number(srv.precio).toFixed(0)} €
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <hr className="ticket-divider" />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.92rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Calendar size={15} strokeWidth={1.6} style={{ color: 'var(--ink-secondary)' }} />
            <span style={{ textTransform: 'capitalize' }}>
              {selectedDate ? formatFullSpanishDate(selectedDate) : 'Elige un día'}
            </span>
          </div>
          <div
            className="tabular"
            style={{ display: 'flex', alignItems: 'center', gap: 8 }}
          >
            <Clock size={15} strokeWidth={1.6} style={{ color: 'var(--ink-secondary)' }} />
            <span>
              {selectedSlot
                ? `${selectedSlot.horaInicio}${
                    previewSegments ? ` — ${previewSegments.horaFin}` : ''
                  }`
                : 'Elige una hora'}
            </span>
          </div>
          {previewSegments && (
            <div
              className="tabular"
              style={{
                fontSize: '0.82rem',
                color: 'var(--ink-muted)',
                paddingLeft: 23
              }}
            >
              Estancia total aprox.: {formatDuration(previewSegments.duracionTotal)}
            </div>
          )}
        </div>

        <hr className="ticket-divider" />

        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between'
          }}
        >
          <span style={{ color: 'var(--ink-secondary)', fontSize: '0.93rem' }}>Precio aprox.</span>
          <span className="ticket-price tabular">{totalPrice.toFixed(0)} €</span>
        </div>

        <hr className="ticket-divider" />

        {/* Datos de la clienta */}
        <div style={{ marginBottom: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 8
            }}
          >
            <span style={{ fontWeight: 600, fontSize: '0.93rem' }}>Tus datos</span>
            {currentUser && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onOpenProfile}
                aria-label="Editar mis datos"
              >
                <Pencil size={14} strokeWidth={1.6} />
              </button>
            )}
          </div>

          {currentUser ? (
            <div
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                fontSize: '0.88rem'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <User size={14} strokeWidth={1.6} style={{ color: 'var(--ink-secondary)' }} />
                <span>
                  {currentUser.nombre} {currentUser.apellidos}
                </span>
              </div>
              <div
                className="tabular"
                style={{ display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <Phone size={14} strokeWidth={1.6} style={{ color: 'var(--ink-secondary)' }} />
                <span>{currentUser.telefono}</span>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-secondary btn-full btn-sm"
              onClick={onOpenAuth}
            >
              <User size={15} strokeWidth={1.6} />
              <span>Inicia sesión o créate cuenta en 10 s</span>
            </button>
          )}
        </div>

        {currentUser && (
          <div style={{ marginBottom: 14 }}>
            <label className="field-label" htmlFor="notas-cita">
              Nota para Yadira (opcional)
            </label>
            <input
              id="notas-cita"
              type="text"
              className="field-input"
              placeholder="Ej.: cabello largo, alergia o preferencia"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          </div>
        )}

        {feedback && (
          <div
            style={{
              marginBottom: 12,
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              border:
                feedback.type === 'success' ? '1px solid #9CB294' : '1px solid #DEC4BF',
              backgroundColor: feedback.type === 'success' ? 'var(--bg-selected)' : '#F8EAE7',
              color: feedback.type === 'success' ? 'var(--olive)' : 'var(--terracotta)',
              fontSize: '0.86rem'
            }}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="button"
          className="btn btn-primary btn-full"
          disabled={submitting || selectedServices.length === 0 || !selectedSlot}
          onClick={handleConfirm}
        >
          <Sparkles size={16} strokeWidth={1.6} />
          <span>
            {submitting
              ? 'Guardando tu cita...'
              : currentUser
              ? 'Confirmar cita'
              : 'Entrar y confirmar cita'}
          </span>
        </button>

        <p
          style={{
            margin: '10px 0 0',
            textAlign: 'center',
            fontSize: '0.78rem',
            color: 'var(--ink-muted)'
          }}
        >
          Podrás consultar o cancelar tus citas desde la pestaña «Mis citas».
        </p>
      </aside>

      {/* Barra fija inferior en móvil */}
      {selectedServices.length > 0 && (
        <div className="mobile-booking-bar" aria-label="Acceso rápido a tu cita">
          <div style={{ minWidth: 0 }}>
            <div className="tabular" style={{ fontWeight: 600, fontSize: '0.94rem' }}>
              {totalPrice.toFixed(0)} € · {formatDuration(previewSegments?.duracionTotal || 0)}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {selectedSlot
                ? `${selectedDate} · ${selectedSlot.horaInicio}`
                : `${selectedServices.length} ${selectedServices.length === 1 ? 'tratamiento' : 'tratamientos'} · elige hora`}
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => ticketRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            {selectedSlot ? 'Ir a confirmar' : 'Ver tu cita'}
          </button>
        </div>
      )}
    </div>
  );
}
