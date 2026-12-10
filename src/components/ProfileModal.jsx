import React, { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';

export default function ProfileModal({ isOpen, currentUser, onClose, onSave }) {
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (currentUser) {
      setNombre(currentUser.nombre || '');
      setApellidos(currentUser.apellidos || '');
      setTelefono(currentUser.telefono || '');
      setCurrentPassword('');
      setNewPassword('');
      setFeedback(null);
    }
  }, [currentUser, isOpen]);

  if (!isOpen || !currentUser) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback(null);
    const res = await onSave({
      id: currentUser.id,
      nombre,
      apellidos,
      telefono,
      currentPassword,
      newPassword
    });
    if (res.success) {
      setFeedback({ type: 'success', text: res.message || 'Perfil actualizado.' });
      setCurrentPassword('');
      setNewPassword('');
    } else {
      setFeedback({ type: 'error', text: res.message || 'No se pudo actualizar.' });
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-panel">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14
          }}
        >
          <h2 className="font-serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 500 }}>
            Mis datos
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label className="field-label">Nombre</label>
              <input
                type="text"
                className="field-input"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Apellidos</label>
              <input
                type="text"
                className="field-input"
                required
                value={apellidos}
                onChange={(e) => setApellidos(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="field-label">Teléfono</label>
            <input
              type="tel"
              className="field-input tabular"
              required
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
            />
          </div>

          <hr className="ticket-divider" style={{ margin: '4px 0' }} />

          <div style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
            Cambiar contraseña (opcional)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label className="field-label">Actual</label>
              <input
                type="password"
                className="field-input"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Nueva</label>
              <input
                type="password"
                className="field-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>

          {feedback && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: feedback.type === 'success' ? 'var(--bg-selected)' : '#F8EAE7',
                color: feedback.type === 'success' ? 'var(--olive)' : 'var(--terracotta)',
                fontSize: '0.85rem'
              }}
            >
              {feedback.text}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full">
            <Save size={15} strokeWidth={1.6} />
            <span>Guardar cambios</span>
          </button>
        </form>
      </div>
    </div>
  );
}
