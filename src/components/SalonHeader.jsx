import React from 'react';
import { Camera, Clock, Info, MapPin, MessageCircle, Phone, Star } from 'lucide-react';
import { sanitizeExternalUrl, sanitizeImageSrc } from '../utils/security';

export default function SalonHeader({ config }) {
  const todayKey = String(new Date().getDay());
  const todaySchedule = config?.horariosSemanales?.[todayKey];

  const todayText = todaySchedule?.abierto
    ? todaySchedule.pausaInicio && todaySchedule.pausaFin
      ? `Hoy ${todaySchedule.apertura}–${todaySchedule.pausaInicio} y ${todaySchedule.pausaFin}–${todaySchedule.cierre}`
      : `Hoy ${todaySchedule.apertura}–${todaySchedule.cierre}`
    : 'Hoy cerrado';

  const mapsHref = sanitizeExternalUrl(config?.googleMapsUrl, '#');
  const igHref = sanitizeExternalUrl(config?.instagramUrl, '');
  const waNum = (config?.whatsappNumero || '').replace(/\D/g, '');
  const fotoSrc = sanitizeImageSrc(config?.fotoSalonUrl, '/images/salon-avatar.jpg');

  return (
    <section aria-label="Información del salón">
      <div className="surface-card salon-header-card">
        <div className="salon-identity">
          <img
            src={fotoSrc}
            alt={config?.nombreSalon || 'Yadira Nature'}
            className="salon-avatar"
          />
          <div>
            <h1 className="salon-name">{config?.nombreSalon || 'Yadira Nature'}</h1>
            <p className="salon-subtitle">
              {config?.subtitulo || 'Peluquería Natural y Vegana'}
            </p>
            {config?.descripcionSalon && (
              <p
                style={{
                  margin: '0 0 8px',
                  fontSize: '0.84rem',
                  color: 'var(--ink-muted)',
                  maxWidth: 560,
                  lineHeight: 1.4
                }}
              >
                {config.descripcionSalon}
              </p>
            )}
            <div className="salon-meta-row">
              {config?.mostrarValoracion !== false && (() => {
                const nota = Math.min(5, Math.max(1, Number(config?.valoracion || 5)));
                const llenas = Math.round(nota);
                return (
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noreferrer"
                    className="salon-meta-item salon-meta-link tabular"
                    title="Ver reseñas reales en Google Maps"
                  >
                    <strong style={{ color: 'var(--ink-primary)' }}>
                      {nota.toFixed(1).replace('.', ',')}
                    </strong>
                    <span style={{ display: 'inline-flex', gap: 2, color: '#C68B2C' }}>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <Star
                          key={i}
                          size={13}
                          fill={i <= llenas ? '#C68B2C' : 'none'}
                          strokeWidth={1.6}
                        />
                      ))}
                    </span>
                    <span>({config?.numResenas ?? 24} en Google)</span>
                  </a>
                );
              })()}

              <a
                href={mapsHref}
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
          <div style={{ display: 'flex', gap: 12 }}>
            {waNum.length >= 9 && (
              <a
                href={`https://wa.me/34${waNum.slice(-9)}`}
                target="_blank"
                rel="noreferrer"
                className="salon-meta-item salon-meta-link"
              >
                <MessageCircle size={14} strokeWidth={1.6} />
                <span>WhatsApp</span>
              </a>
            )}
            {igHref && (
              <a
                href={igHref}
                target="_blank"
                rel="noreferrer"
                className="salon-meta-item salon-meta-link"
              >
                <Camera size={14} strokeWidth={1.6} />
                <span>Instagram</span>
              </a>
            )}
          </div>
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
