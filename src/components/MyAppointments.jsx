import React, { useMemo, useState } from 'react';
import { Bell, Calendar, Clock, Plus, Trash2, XCircle } from 'lucide-react';
import { formatDuration, formatLocalDate, parseLocalDate } from '../utils/scheduling';
import { canClientCancel } from '../utils/security';

export default function MyAppointments({
  currentUser,
  config,
  reservations,
  waitlist,
  onCancelReservation,
  onDeleteWaitlist,
  onGoToBooking
}) {
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const todayStr = formatLocalDate(new Date());
  const minHours = Number(config?.horasAntelacionCancelacion ?? 12);

  const myReservations = useMemo(() => {
    if (!currentUser) return [];
    const cleanTel = (currentUser.telefono || '').replace(/\D/g, '');
    return (reservations || [])
      .filter(
        (r) =>
          !r.esBloqueo &&
          (r.usuarioId === currentUser.id ||
            (r.telefonoCliente || '').replace(/\D/g, '') === cleanTel)
      )
      .sort((a, b) => `${a.fecha} ${a.horaInicio}`.localeCompare(`${b.fecha} ${b.horaInicio}`));
  }, [reservations, currentUser]);

  const upcoming = useMemo(
    () => myReservations.filter((r) => r.estado === 'confirmada' && r.fecha >= todayStr),
    [myReservations, todayStr]
  );

  const history = useMemo(
    () =>
      myReservations
        .filter((r) => r.estado !== 'confirmada' || r.fecha < todayStr)
        .reverse(),
    [myReservations, todayStr]
  );

  const myWaitlist = useMemo(() => {
    if (!currentUser) return [];
    const cleanTel = (currentUser.telefono || '').replace(/\D/g, '');
    return (waitlist || []).filter(
      (w) =>
        (w.estado === 'en_espera' || w.estado === 'notificado') &&
        (w.usuarioId === currentUser.id ||
          (w.telefono || '').replace(/\D/g, '') === cleanTel)
    );
  }, [waitlist, currentUser]);

  return (
    <div style={{ paddingTop: 24, paddingBottom: 56, display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12
        }}
      >
        <div>
          <h1 className="font-serif" style={{ margin: 0, fontSize: '1.75rem', fontWeight: 500 }}>
            Mis citas en {config?.nombreSalon || 'Yadira Nature'}
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)', fontSize: '0.92rem' }}>
            Puedes tener varias citas programadas a la vez. Cancelación online disponible con al menos {minHours} h de antelación.
          </p>
        </div>

        <button type="button" className="btn btn-primary btn-sm" onClick={onGoToBooking}>
          <Plus size={15} strokeWidth={1.7} />
          <span>Pedir otra cita</span>
        </button>
      </div>

      {cancelError && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            backgroundColor: '#F8EAE7',
            border: '1px solid #DEC4BF',
            color: 'var(--terracotta)',
            fontSize: '0.88rem'
          }}
        >
          {cancelError}
        </div>
      )}

      {/* Próximas citas activas */}
      <section>
        <h2 className="font-serif" style={{ fontSize: '1.2rem', fontWeight: 500, marginBottom: 12 }}>
          Próximas citas ({upcoming.length})
        </h2>

        {upcoming.length === 0 ? (
          <div className="surface-card" style={{ padding: 24, color: 'var(--ink-secondary)' }}>
            No tienes citas próximas reservadas.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 14 }}>
            {upcoming.map((res) => {
              const d = parseLocalDate(res.fecha);
              const fechaTxt = d.toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'long'
              });
              const nombresSrv = (res.serviciosDetalle || []).map((s) => s.nombre).join(' + ');
              const cancelCheck = canClientCancel(res.fecha, res.horaInicio, minHours);

              return (
                <article
                  key={res.id}
                  className="surface-card"
                  style={{
                    padding: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: 14
                  }}
                >
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 8
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          padding: '3px 9px',
                          borderRadius: 999,
                          backgroundColor: 'var(--bg-selected)',
                          color: 'var(--olive)'
                        }}
                      >
                        Confirmada
                      </span>
                      <span className="tabular" style={{ fontWeight: 600 }}>
                        {Number(res.precioTotal || 0).toFixed(0)} €
                      </span>
                    </div>

                    <div style={{ fontWeight: 600, fontSize: '1.02rem', marginBottom: 6 }}>
                      {nombresSrv || 'Tratamiento en salón'}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        fontSize: '0.88rem',
                        color: 'var(--ink-secondary)'
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, textTransform: 'capitalize' }}>
                        <Calendar size={14} strokeWidth={1.6} />
                        {fechaTxt}
                      </span>
                      <span className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Clock size={14} strokeWidth={1.6} />
                        {res.horaInicio} — {res.horaFin} ({formatDuration(res.duracionTotal)})
                      </span>
                    </div>
                  </div>

                  {!cancelCheck.allowed ? (
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      Faltan menos de {minHours} h. Para cancelar llama al {config?.telefono || '656 42 38 57'}.
                    </div>
                  ) : confirmCancelId === res.id ? (
                    <div
                      style={{
                        padding: 10,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: '#F8EAE7',
                        border: '1px solid #DEC4BF',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}
                    >
                      <span style={{ fontSize: '0.84rem', color: 'var(--terracotta)' }}>
                        ¿Seguro que quieres liberar esta cita?
                      </span>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={async () => {
                            setCancelError('');
                            const r = await onCancelReservation(res.id);
                            if (r && !r.success) setCancelError(r.message);
                            setConfirmCancelId(null);
                          }}
                        >
                          Sí, cancelar
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setConfirmCancelId(null)}
                        >
                          Mantener
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-sm"
                      onClick={() => setConfirmCancelId(res.id)}
                    >
                      <XCircle size={15} strokeWidth={1.6} />
                      <span>Cancelar cita</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Lista de espera */}
      {myWaitlist.length > 0 && (
        <section>
          <h2 className="font-serif" style={{ fontSize: '1.2rem', fontWeight: 500, marginBottom: 12 }}>
            Lista de espera activa
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {myWaitlist.map((w) => (
              <div
                key={w.id}
                className="surface-card"
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <Bell size={15} strokeWidth={1.6} style={{ color: 'var(--olive)' }} />
                    <span>
                      {w.fecha} · {(w.serviciosDetalle || []).map((s) => s.nombre).join(' + ')}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                    Estado:{' '}
                    {w.estado === 'notificado'
                      ? 'Hueco liberado (revisa tus avisos)'
                      : 'En espera de cancelación'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => onDeleteWaitlist(w.id)}
                >
                  <Trash2 size={15} strokeWidth={1.6} />
                  <span>Quitar</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Historial */}
      {history.length > 0 && (
        <section>
          <h2 className="font-serif" style={{ fontSize: '1.2rem', fontWeight: 500, marginBottom: 12 }}>
            Historial
          </h2>
          <div className="surface-card" style={{ overflow: 'hidden' }}>
            {history.map((res, idx) => (
              <div
                key={res.id}
                style={{
                  padding: '13px 18px',
                  borderTop: idx > 0 ? '1px solid var(--border-hairline)' : 'none',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10
                }}
              >
                <div>
                  <div style={{ fontWeight: 500 }}>
                    {(res.serviciosDetalle || []).map((s) => s.nombre).join(' + ') || 'Servicio'}
                  </div>
                  <div className="tabular" style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)' }}>
                    {res.fecha} · {res.horaInicio} — {res.horaFin}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: '0.78rem',
                    padding: '3px 9px',
                    borderRadius: 999,
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--ink-secondary)'
                  }}
                >
                  {res.estado === 'cancelada'
                    ? 'Cancelada'
                    : res.estado === 'no_asistida'
                    ? 'No asistida'
                    : 'Realizada'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
