import React from 'react';
import { Cookie } from 'lucide-react';

export default function CookieBanner({ visible, onAccept, onOpenPolicy }) {
  if (!visible) return null;

  return (
    <aside className="cookie-banner" aria-label="Aviso sobre cookies y almacenamiento técnico">
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, flex: 1, minWidth: 220 }}>
        <Cookie size={18} strokeWidth={1.6} style={{ color: 'var(--olive)', flexShrink: 0, marginTop: 2 }} />
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.45 }}>
          Usamos únicamente almacenamiento técnico imprescindible para mantener tu sesión y tus citas.{' '}
          <strong>No usamos cookies publicitarias ni de rastreo.</strong>{' '}
          <button
            type="button"
            onClick={onOpenPolicy}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              color: 'var(--olive)',
              textDecoration: 'underline',
              cursor: 'pointer',
              fontSize: 'inherit'
            }}
          >
            Leer Política de Cookies
          </button>
        </p>
      </div>

      <button type="button" className="btn btn-primary btn-sm" onClick={onAccept}>
        Entendido
      </button>
    </aside>
  );
}
