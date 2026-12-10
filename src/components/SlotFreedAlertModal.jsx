import React, { useEffect } from 'react';
import { Bell, CalendarCheck, Check, X } from 'lucide-react';

export default function SlotFreedAlertModal({
  isOpen,
  notifications,
  onClose,
  onMarkRead,
  onBookFromNotification
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel modal-panel-wide">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14
          }}
        >
          <h2 className="font-serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 500 }}>
            Avisos de huecos y citas
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {notifications.length === 0 ? (
          <p style={{ color: 'var(--ink-secondary)', margin: '8px 0' }}>
            No tienes avisos pendientes en este momento.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {notifications.map((n) => (
              <div
                key={n.id}
                className="surface-card"
                style={{
                  padding: 14,
                  backgroundColor: n.leida ? 'var(--bg-surface)' : 'var(--bg-selected)',
                  borderColor: n.leida ? 'var(--border-hairline)' : 'var(--olive)'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                  <Bell size={15} strokeWidth={1.6} />
                  <span>{n.titulo}</span>
                </div>
                <p style={{ margin: '6px 0 10px', fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>
                  {n.mensaje}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {n.tipo === 'hueco_libre' && n.datos?.fecha && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        onMarkRead(n.id);
                        onBookFromNotification(n.datos);
                        onClose();
                      }}
                    >
                      <CalendarCheck size={14} strokeWidth={1.6} />
                      <span>Ir a reservar este hueco</span>
                    </button>
                  )}
                  {!n.leida && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onMarkRead(n.id)}
                    >
                      <Check size={14} strokeWidth={1.6} />
                      <span>Marcar como leído</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
