import { describe, expect, it } from 'vitest';
import {
  canClientCancel,
  escapeCsvCell,
  sanitizeExternalUrl,
  sanitizeImageSrc
} from './security';

describe('Utilidades de seguridad y validación legal', () => {
  it('bloquea URLs peligrosas y acepta solo http/https o rutas locales', () => {
    expect(sanitizeExternalUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>')).toBe('');
    expect(sanitizeExternalUrl('https://instagram.com/yadiranature')).toBe(
      'https://instagram.com/yadiranature'
    );
    expect(sanitizeExternalUrl('/images/salon-avatar.jpg')).toBe('/images/salon-avatar.jpg');
  });

  it('valida fuentes de imagen permitidas', () => {
    expect(sanitizeImageSrc('/images/srv-corte.jpg')).toBe('/images/srv-corte.jpg');
    expect(sanitizeImageSrc('javascript:alert(1)', '/fallback.jpg')).toBe('/fallback.jpg');
    expect(sanitizeImageSrc('data:image/svg+xml;base64,PHN2Zz4=', '/fallback.jpg')).toBe(
      '/fallback.jpg'
    );
    expect(sanitizeImageSrc('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(
      'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    );
  });

  it('comprueba correctamente la antelación mínima de cancelación', () => {
    const now = new Date(2026, 11, 14, 10, 0, 0); // 14 dic 10:00
    // Cita a las 18:00 del mismo día (8h de margen) con mínimo de 12h -> denegada
    expect(canClientCancel('2026-12-14', '18:00', 12, now).allowed).toBe(false);
    // Cita al día siguiente a las 12:00 (26h de margen) con mínimo de 12h -> permitida
    expect(canClientCancel('2026-12-15', '12:00', 12, now).allowed).toBe(true);
    // Con 0h de antelación -> permitida
    expect(canClientCancel('2026-12-14', '10:30', 0, now).allowed).toBe(true);
  });

  it('neutraliza inyección de fórmulas en exportación CSV', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('Laura "La" Navarro')).toBe('""Laura ""La"" Navarro""'.replace(/^""/, '"').replace(/""$/, '"'));
    expect(escapeCsvCell('Corte normal')).toBe('"Corte normal"');
  });
});
