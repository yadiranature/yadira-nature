import React, { useEffect, useState } from 'react';
import { Download, Save, Trash2, X } from 'lucide-react';

export default function ProfileModal({
  isOpen,
  currentUser,
  onClose,
  onSave,
  onExportData,
  onDeleteAccount
}) {
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [feedback, setFeedback] = useState(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    if (currentUser) {
      setNombre(currentUser.nombre || '');
      setApellidos(currentUser.apellidos || '');
      setTelefono(currentUser.telefono || '');
      setCurrentPassword('');
      setNewPassword('');
      setFeedback(null);
      setConfirmDeleteOpen(false);
      setDeletePassword('');
    }
  }, [currentUser, isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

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

  async function handleDownloadJson() {
    const res = await onExportData();
    if (!res.success) {
      setFeedback({ type: 'error', text: res.message || 'Error al exportar tus datos.' });
      return;
    }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mis-datos-yadira-nature.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmDelete() {
    setFeedback(null);
    const res = await onDeleteAccount(deletePassword);
    if (res.success) {
      onClose();
    } else {
      setFeedback({ type: 'error', text: res.message || 'No se pudo eliminar tu cuenta.' });
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Mis datos personales">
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
            Mis datos y privacidad
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">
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
            Cambiar contraseña (opcional, mín. 6 caracteres)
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

        <hr className="ticket-divider" />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--ink-secondary)' }}>
            Derechos RGPD (Acceso, Portabilidad y Supresión)
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm btn-full"
            onClick={handleDownloadJson}
          >
            <Download size={14} strokeWidth={1.6} />
            <span>Descargar mis datos (JSON)</span>
          </button>

          {currentUser.rol !== 'admin' && !confirmDeleteOpen && (
            <button
              type="button"
              className="btn btn-danger-outline btn-sm btn-full"
              onClick={() => setConfirmDeleteOpen(true)}
            >
              <Trash2 size={14} strokeWidth={1.6} />
              <span>Eliminar mi cuenta permanentemente</span>
            </button>
          )}

          {confirmDeleteOpen && (
            <div
              style={{
                padding: 12,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: '#F8EAE7',
                border: '1px solid #DEC4BF',
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}
            >
              <div style={{ fontSize: '0.83rem', color: 'var(--terracotta)' }}>
                Se eliminará tu perfil, tu historial y tu lista de espera de forma irreversible. Confirma con tu contraseña:
              </div>
              <input
                type="password"
                className="field-input"
                placeholder="Tu contraseña actual"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  onClick={handleConfirmDelete}
                >
                  Confirmar baja definitiva
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setConfirmDeleteOpen(false)}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
