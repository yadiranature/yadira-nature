import React from 'react';
import { Leaf, MapPin, Phone } from 'lucide-react';

export default function Footer({ config }) {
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
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 14,
          fontSize: '0.86rem',
          color: 'var(--ink-secondary)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Leaf size={15} strokeWidth={1.6} style={{ color: 'var(--olive)' }} />
          <span>
            <strong style={{ color: 'var(--ink-primary)' }}>
              {config?.nombreSalon || 'Yadira Nature'}
            </strong>{' '}
            · {config?.subtitulo || 'Peluquería Natural y Vegana'}
          </span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
          <a
            href={config?.googleMapsUrl}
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
    </footer>
  );
}
