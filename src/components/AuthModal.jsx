import React, { useState } from 'react';
import { Lock, Phone, User, X } from 'lucide-react';

export default function AuthModal({ isOpen, onClose, onLogin, onRegister }) {
  const [mode, setMode] = useState('login');
  const [nombre, setNombre] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [telefono, setTelefono] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res =
      mode === 'login'
        ? await onLogin(telefono, password)
        : await onRegister({ nombre, apellidos, telefono, password });
    setLoading(false);

    if (res.success) {
      onClose();
    } else {
      setError(res.message || 'Ha ocurrido un error.');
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
            {mode === 'login' ? 'Acceder a tu cuenta' : 'Crear cuenta nueva'}
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 6,
            padding: 4,
            backgroundColor: 'var(--bg-subtle)',
            borderRadius: 'var(--radius-sm)',
            marginBottom: 16
          }}
        >
          <button
            type="button"
            className={`btn btn-sm ${mode === 'login' ? 'btn-secondary' : 'btn-ghost'}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Ya tengo cuenta
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === 'register' ? 'btn-secondary' : 'btn-ghost'}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Soy nueva
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'register' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label className="field-label" htmlFor="auth-nombre">
                  Nombre
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="auth-nombre"
                    type="text"
                    className="field-input"
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="María"
                  />
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="auth-apellidos">
                  Apellidos
                </label>
                <input
                  id="auth-apellidos"
                  type="text"
                  className="field-input"
                  required
                  value={apellidos}
                  onChange={(e) => setApellidos(e.target.value)}
                  placeholder="Pérez"
                />
              </div>
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="auth-tel">
              Teléfono móvil
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Phone size={15} style={{ color: 'var(--ink-muted)' }} />
              <input
                id="auth-tel"
                type="tel"
                className="field-input tabular"
                required
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="600 123 456"
              />
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="auth-pass">
              Contraseña
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Lock size={15} style={{ color: 'var(--ink-muted)' }} />
              <input
                id="auth-pass"
                type="password"
                className="field-input"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          </div>

          {error && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: '#F8EAE7',
                border: '1px solid #DEC4BF',
                color: 'var(--terracotta)',
                fontSize: '0.85rem'
              }}
            >
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
            <User size={16} strokeWidth={1.6} />
            <span>
              {loading
                ? 'Un momento...'
                : mode === 'login'
                ? 'Entrar'
                : 'Registrarme y continuar'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
