import React from 'react';
import { Leaf, MapPin, Phone } from 'lucide-react';
import { sanitizeExternalUrl } from '../utils/security';

export default function Footer({ config, onOpenLegal }) {
  const mapsHref = sanitizeExternalUrl(config?.googleMapsUrl, '#');

  return (
    <footer
      style={{
        borderTop: '1px solid var(--border-hairline)',
        backgroundColor: 'var(--bg-surface)',
        padding: '24px 0',
        marginTop: 24
      }}
    >
      <div
        className="container-editorial"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          fontSize: '0.85rem',
          color: 'var(--ink-secondary)'
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Leaf size={15} strokeWidth={1.6} style={{ color: 'var(--olive)' }} />
            <span>
              <strong style={{ color: 'var(--ink-primary)' }}>
                {config?.nombreSalon || 'Yadira Nature'}
              </strong>{' '}
              · {config?.textoFooter || config?.subtitulo || 'Peluquería Natural y Vegana'}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            <a
              href={mapsHref}
              target="_blank"
              rel="noreferrer"
              className="salon-meta-item salon-meta-link"
            >
              <MapPin size={14} strokeWidth={1.6} />
              <span>{config?.direccion}</span>
            </a>
            <a
              href={`tel:${(config?.telefono || '656423857').replace(/\s+/g, '')}`}
              className="salon-meta-item salon-meta-link tabular"
            >
              <Phone size={14} strokeWidth={1.6} />
              <span>{config?.telefono}</span>
            </a>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px 18px',
            paddingTop: 10,
            borderTop: '1px solid var(--border-hairline)',
            fontSize: '0.8rem',
            color: 'var(--ink-muted)'
          }}
        >
          {[
            { id: 'aviso', label: 'Aviso Legal' },
            { id: 'privacidad', label: 'Política de Privacidad' },
            { id: 'cookies', label: 'Política de Cookies' },
            { id: 'condiciones', label: 'Condiciones de Reserva' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenLegal?.(item.id)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'inherit',
                cursor: 'pointer',
                textDecoration: 'underline',
                textUnderlineOffset: 3,
                fontSize: 'inherit'
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </footer>
  );
}
