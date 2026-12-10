// Utilidades de sanitización, validación, compresión segura de imágenes y exportación CSV

/**
 * Permite únicamente enlaces externos seguros (http://, https://) o rutas relativas (/...).
 * Bloquea javascript:, vbscript:, data:, etc.
 */
export function sanitizeExternalUrl(url, fallback = '') {
  if (!url || typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/**
 * Valida fuentes de imagen permitidas: rutas locales (/images/...), HTTPS o Data URL de imagen segura.
 */
export function sanitizeImageSrc(src, fallback = '/images/srv-tratamiento.jpg') {
  if (!src || typeof src !== 'string') return fallback;
  const trimmed = src.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/')) return trimmed;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    // Limitar tamaño aproximado (~450 KB en base64)
    if (trimmed.length <= 620000) return trimmed;
    return fallback;
  }
  return sanitizeExternalUrl(trimmed, fallback);
}

/**
 * Comprime una imagen seleccionada por la administradora en navegador de forma segura.
 */
export function compressImageFile(file, maxWidth = 720, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No se ha seleccionado ningún archivo.'));
      return;
    }
    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Formato no permitido. Usa JPG, PNG o WebP.'));
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      reject(new Error('La imagen supera los 6 MB máximos permitidos.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Archivo de imagen inválido.'));
      img.onload = () => {
        const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Comprueba si una clienta cumple la antelación mínima (en horas) para cancelar online.
 */
export function canClientCancel(fecha, horaInicio, horasAntelacion = 12, nowDate = new Date()) {
  const minHours = Math.max(0, Number(horasAntelacion ?? 12));
  if (minHours === 0) return { allowed: true, hoursLeft: Infinity };
  if (!fecha || !horaInicio) return { allowed: false, hoursLeft: 0 };

  const [y, m, d] = fecha.split('-').map(Number);
  const [hh, mm] = horaInicio.split(':').map(Number);
  const apptDate = new Date(y, (m || 1) - 1, d || 1, hh || 0, mm || 0, 0, 0);
  const diffHours = (apptDate.getTime() - nowDate.getTime()) / (1000 * 60 * 60);

  return {
    allowed: diffHours >= minHours,
    hoursLeft: Math.max(0, Math.round(diffHours * 10) / 10)
  };
}

/**
 * Neutraliza fórmulas peligrosas (=, +, -, @, tab) y escapa comillas para CSV seguro en Excel.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}
