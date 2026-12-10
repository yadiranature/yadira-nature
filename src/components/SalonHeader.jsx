import React from 'react';
import { Clock, Info, MapPin, Phone, Star } from 'lucide-react';

export default function SalonHeader({ config }) {
  const todayKey = String(new Date().getDay());
  const todaySchedule = config?.horariosSemanales?.[todayKey];

  const todayText = todaySchedule?.abierto
    ? todaySchedule.pausaInicio && todaySchedule.pausaFin
      ? `Hoy ${todaySchedule.apertura}–${todaySchedule.pausaInicio} y ${todaySchedule.pausaFin}–${todaySchedule.cierre}`
      : `Hoy ${todaySchedule.apertura}–${todaySchedule.cierre}`
    : 'Hoy cerrado';

  return (
    <section aria-label="Información del salón">
      <div className="surface-card salon-header-card">
        <div className="salon-identity">
          <img
            src="/images/salon-avatar.jpg"
            alt={config?.nombreSalon || 'Yadira Nature'}
            className="salon-avatar"
          />
          <div>
            <h1 className="salon-name">{config?.nombreSalon || 'Yadira Nature'}</h1>
            <p className="salon-subtitle">
              {config?.subtitulo || 'Peluquería Natural y Vegana'}
            </p>
            <div className="salon-meta-row">
              <span className="salon-meta-item tabular">
                <strong style={{ color: 'var(--ink-primary)' }}>
                  {Number(config?.valoracion || 5).toFixed(1).replace('.', ',')}
                </strong>
                <span style={{ display: 'inline-flex', gap: 2, color: '#C68B2C' }}>
                  {[0, 1, 2, 3, 4].map((i) => (
                    <Star key={i} size={13} fill="#C68B2C" strokeWidth={1.5} />
                  ))}
                </span>
                <span>({config?.numResenas || 24})</span>
              </span>

              <a
                href={config?.googleMapsUrl}
                target="_blank"
                rel="noreferrer"
                className="salon-meta-item salon-meta-link"
              >
                <MapPin size={14} strokeWidth={1.6} />
                <span>{config?.direccion || 'C. Ausiàs March, 10, Vilamarxant'}</span>
              </a>
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            fontSize: '0.86rem',
            color: 'var(--ink-secondary)'
          }}
        >
          <span className="salon-meta-item tabular">
            <Clock size={14} strokeWidth={1.6} />
            <span>{todayText}</span>
          </span>
          <a
            href={`tel:${(config?.telefono || '656423857').replace(/\s+/g, '')}`}
            className="salon-meta-item salon-meta-link tabular"
          >
            <Phone size={14} strokeWidth={1.6} />
            <span>{config?.telefono || '656 42 38 57'}</span>
          </a>
        </div>
      </div>

      {config?.avisoEspecial && config.avisoEspecial.trim() !== '' && (
        <div className="salon-notice">
          <Info size={16} strokeWidth={1.7} style={{ flexShrink: 0 }} />
          <span>{config.avisoEspecial}</span>
        </div>
      )}
    </section>
  );
}
