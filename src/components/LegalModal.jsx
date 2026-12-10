import React, { useEffect } from 'react';
import { ShieldCheck, X } from 'lucide-react';

const TABS = [
  { id: 'privacidad', label: 'Privacidad (RGPD)' },
  { id: 'aviso', label: 'Aviso Legal' },
  { id: 'cookies', label: 'Cookies' },
  { id: 'condiciones', label: 'Condiciones de Cita' }
];

export default function LegalModal({ isOpen, activeDoc = 'privacidad', onChangeDoc, config, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const legal = config?.datosLegales || {};
  const titular = legal.titular || config?.nombreSalon || 'Yadira Nature';
  const nif = legal.nif || 'Pendiente de completar';
  const domicilio = legal.domicilio || config?.direccion || 'C. Ausiàs March, 10, 46191 Vilamarxant, Valencia';
  const email = legal.emailRgpd || config?.emailContacto || 'hola@yadiranature.es';
  const tel = legal.telefonoLegal || config?.telefono || '656 42 38 57';
  const horasCancel = Number(config?.horasAntelacionCancelacion ?? 12);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Información legal">
      <div className="modal-panel modal-panel-wide">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={18} strokeWidth={1.7} style={{ color: 'var(--olive)' }} />
            <h2 className="font-serif" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 500 }}>
              Información legal y privacidad
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="category-pills" style={{ marginBottom: 16 }}>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`category-pill ${activeDoc === t.id ? 'is-active' : ''}`}
              onClick={() => onChangeDoc(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          style={{
            fontSize: '0.9rem',
            lineHeight: 1.65,
            color: 'var(--ink-secondary)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}
        >
          {activeDoc === 'aviso' && (
            <>
              <p style={{ margin: 0 }}>
                En cumplimiento del artículo 10 de la <strong>Ley 34/2002, de 11 de julio, de Servicios de la Sociedad de la Información y de Comercio Electrónico (LSSI-CE)</strong>, se facilitan los datos identificativos del titular de este sitio web:
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li><strong>Titular / Denominación:</strong> {titular}</li>
                <li><strong>NIF / CIF:</strong> {nif}</li>
                <li><strong>Domicilio profesional:</strong> {domicilio}</li>
                <li><strong>Teléfono de contacto:</strong> {tel}</li>
                <li><strong>Correo electrónico:</strong> {email}</li>
                {legal.registro && <li><strong>Actividad:</strong> {legal.registro}</li>}
              </ul>
              <p style={{ margin: 0 }}>
                <strong>Propiedad intelectual:</strong> Los textos, fotografías, diseños y logotipos del sitio web pertenecen a su titular o cuentan con autorización de uso, quedando prohibida su reproducción no autorizada.
              </p>
              <p style={{ margin: 0 }}>
                <strong>Legislación aplicable:</strong> El presente aviso legal se rige por la normativa española vigente. Para cualquier controversia serán competentes los juzgados y tribunales del domicilio del consumidor conforme a la normativa española de consumo.
              </p>
            </>
          )}

          {activeDoc === 'privacidad' && (
            <>
              <p style={{ margin: 0 }}>
                De conformidad con el <strong>Reglamento (UE) 2016/679 (RGPD)</strong> y la <strong>Ley Orgánica 3/2018 (LOPDGDD)</strong>, te informamos sobre el tratamiento de tus datos personales:
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li><strong>Responsable del tratamiento:</strong> {titular} ({nif}), con domicilio en {domicilio} y correo de contacto {email}.</li>
                <li><strong>Finalidad:</strong> Gestionar tu cuenta de clienta, tramitar reservas de peluquería y estética, gestionar la lista de espera y enviarte avisos internos sobre huecos disponibles.</li>
                <li><strong>Base jurídica:</strong> Ejecución de la relación de servicio y reserva solicitada (art. 6.1.b RGPD) y tu consentimiento expreso al registrarte (art. 6.1.a RGPD).</li>
                <li><strong>Conservación:</strong> Mientras mantengas tu cuenta activa o durante los plazos legalmente exigibles. Puedes eliminar tu cuenta en cualquier momento desde «Mis datos».</li>
                <li><strong>Destinatarios y alojamiento:</strong> No cedemos tus datos a terceros con fines comerciales. La infraestructura técnica se aloja en Supabase (región UE Irlanda `eu-west-1`) y Vercel bajo cláusulas contractuales tipo y garantías europeas.</li>
                <li><strong>Tus derechos (ARSOPOL):</strong> Tienes derecho a acceder, rectificar, suprimir, oponerte, limitar el tratamiento y portar tus datos. Puedes descargar una copia o eliminar tu cuenta directamente desde tu perfil, o escribir a {email}. Asimismo, puedes presentar una reclamación ante la <strong>Agencia Española de Protección de Datos (aepd.es)</strong>.</li>
              </ul>
            </>
          )}

          {activeDoc === 'cookies' && (
            <>
              <p style={{ margin: 0 }}>
                En cumplimiento del artículo 22.2 de la <strong>LSSI-CE</strong> y de la <strong>Guía sobre el uso de las cookies de la AEPD</strong>, te informamos con total transparencia:
              </p>
              <p style={{ margin: 0 }}>
                Este sitio web <strong>no utiliza cookies publicitarias, ni de análisis, ni rastreadores de terceros</strong>. Únicamente empleamos almacenamiento local técnico estrictamente necesario en tu navegador (`localStorage`) para:
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li>Mantener tu sesión iniciada de forma segura mediante un token cifrado (`yadira_nature_session_token_v1`).</li>
                <li>Recordar que ya has leído este aviso informativo (`yadira_nature_cookie_ack_v1`).</li>
              </ul>
              <p style={{ margin: 0 }}>
                Al tratarse exclusivamente de almacenamiento técnico imprescindible para el servicio solicitado por la usuaria (art. 22.2 LSSI-CE), no se realiza ningún seguimiento comercial entre sitios web.
              </p>
            </>
          )}

          {activeDoc === 'condiciones' && (
            <>
              <p style={{ margin: 0 }}>
                <strong>Condiciones generales de reserva y cancelación en {config?.nombreSalon || 'Yadira Nature'}:</strong>
              </p>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                <li><strong>Precios y duración:</strong> Los precios y tiempos mostrados son orientativos según el largo y características del cabello. El tiempo en salón incluye aplicación, exposición (cuando procede) y acabado.</li>
                <li><strong>Antelación para cancelar online:</strong> Puedes cancelar tus citas desde «Mis citas» con al menos <strong>{horasCancel} horas</strong> de antelación. Pasado ese plazo, ponte en contacto con el salón en el {tel}.</li>
                <li><strong>Lista de espera:</strong> Al apuntarte a un día completo, el sistema te avisará automáticamente en la web si otro turno liberado encaja con tu tratamiento.</li>
              </ul>
              {legal.condicionesReserva && (
                <p style={{ margin: 0 }}>{legal.condicionesReserva}</p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
