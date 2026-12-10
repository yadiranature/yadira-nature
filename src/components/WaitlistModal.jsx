import React, { useEffect, useState } from 'react';
import { BellPlus, X } from 'lucide-react';

export default function WaitlistModal({
  isOpen,
  fecha,
  selectedServices,
  currentUser,
  onClose,
  onSubmit
}) {
  const [preferencia, setPreferencia] = useState('cualquiera');
  const [notas, setNotas] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    await onSubmit({
      usuarioId: currentUser?.id,
      nombre: currentUser ? `${currentUser.nombre} ${currentUser.apellidos}` : 'Clienta',
      telefono: currentUser?.telefono || '',
      fecha,
      serviciosDetalle: selectedServices,
      preferenciaHoraria: preferencia,
      notas
    });
    setSaving(false);
    onClose();
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 12
          }}
        >
          <h2 className="font-serif" style={{ margin: 0, fontSize: '1.3rem', fontWeight: 500 }}>
            Lista de espera
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.9rem', color: 'var(--ink-secondary)', marginTop: 0 }}>
          Si alguna clienta cancela el día <strong>{fecha}</strong> y tu tratamiento cabe, recibirás
          un aviso automático aquí en la web.
        </p>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="field-label">Preferencia de franja</label>
            <select
              className="field-select"
              value={preferencia}
              onChange={(e) => setPreferencia(e.target.value)}
            >
              <option value="cualquiera">Cualquier hora del día</option>
              <option value="manana">Por la mañana (antes de 14:00)</option>
              <option value="tarde">Por la tarde (a partir de 14:00)</option>
            </select>
          </div>

          <div>
            <label className="field-label">Observaciones (opcional)</label>
            <input
              type="text"
              className="field-input"
              placeholder="Ej.: mejor a partir de las 17:00"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={saving}>
            <BellPlus size={15} strokeWidth={1.6} />
            <span>{saving ? 'Apuntando...' : 'Confirmar lista de espera'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
