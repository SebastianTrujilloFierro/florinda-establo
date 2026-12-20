// Florinda · Establo — carga, compresión y URLs de fotos y videos

import { uid, nowISO, formatBytes } from './utils.js';
import * as db from './db.js';

const MAX_IMAGE_SIDE = 1600;
const MAX_THUMB_SIDE = 420;
const IMAGE_QUALITY = 0.82;
const THUMB_QUALITY = 0.72;
export const MAX_VIDEO_BYTES = 120 * 1024 * 1024;

const urlCache = new Map();

export function mediaUrl(media) {
  if (!media?.blob) return '';
  const key = `${media.id}:${media.updatedAt || ''}`;
  if (urlCache.has(key)) return urlCache.get(key);
  const url = URL.createObjectURL(media.blob);
  urlCache.set(key, url);
  return url;
}

export function releaseMediaUrls() {
  for (const url of urlCache.values()) {
    try { URL.revokeObjectURL(url); } catch { /* nada */ }
  }
  urlCache.clear();
}

async function loadBitmap(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      return await createImageBitmap(file);
    }
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('No se pudo abrir la imagen.')); };
    img.src = url;
  });
}

function drawScaled(source, maxSide) {
  const sw = source.width || source.naturalWidth || 0;
  const sh = source.height || source.naturalHeight || 0;
  if (!sw || !sh) throw new Error('La imagen no tiene dimensiones válidas.');
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#071318';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

function canvasToBlob(canvas, type = 'image/jpeg', quality = IMAGE_QUALITY) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo comprimir la imagen.'));
    }, type, quality);
  });
}

/** Comprime una imagen y devuelve {blob, thumb, width, height}. */
export async function compressImage(file, { maxSide = MAX_IMAGE_SIDE, quality = IMAGE_QUALITY } = {}) {
  const source = await loadBitmap(file);
  try {
    const main = drawScaled(source, maxSide);
    const blob = await canvasToBlob(main, 'image/jpeg', quality);
    const thumbCanvas = drawScaled(source, MAX_THUMB_SIDE);
    const thumbBlob = await canvasToBlob(thumbCanvas, 'image/jpeg', THUMB_QUALITY);
    const thumb = await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result || ''));
      r.onerror = () => resolve('');
      r.readAsDataURL(thumbBlob);
    });
    return { blob, thumb, width: main.width, height: main.height };
  } finally {
    if (typeof source.close === 'function') {
      try { source.close(); } catch { /* nada */ }
    }
  }
}

/**
 * Convierte un File (foto o video) en un registro de medios listo para guardar.
 * Lanza Error con mensaje en español si no es compatible.
 */
export async function fileToMediaRecord(file, animalId) {
  if (!file) throw new Error('No se seleccionó ningún archivo.');
  const isImage = (file.type || '').startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
  const isVideo = (file.type || '').startsWith('video/') || /\.(mp4|webm|mov|m4v|3gp|mkv)$/i.test(file.name || '');

  if (isImage) {
    let processed;
    try {
      processed = await compressImage(file);
    } catch {
      throw new Error(`No se pudo procesar la imagen "${file.name || 'foto'}". Prueba con JPG, PNG o WebP.`);
    }
    return {
      id: uid('med'),
      animalId,
      type: 'photo',
      mime: 'image/jpeg',
      name: file.name || 'foto.jpg',
      size: processed.blob.size,
      blob: processed.blob,
      thumb: processed.thumb,
      caption: '',
      createdAt: nowISO(),
      updatedAt: nowISO()
    };
  }

  if (isVideo) {
    if (file.size > MAX_VIDEO_BYTES) {
      throw new Error(`El video pesa ${formatBytes(file.size)} y el límite es ${formatBytes(MAX_VIDEO_BYTES)}. Recórtalo o usa un enlace/nota.`);
    }
    return {
      id: uid('med'),
      animalId,
      type: 'video',
      mime: file.type || 'video/mp4',
      name: file.name || 'video.mp4',
      size: file.size,
      blob: file,
      thumb: '',
      caption: '',
      createdAt: nowISO(),
      updatedAt: nowISO()
    };
  }

  throw new Error('Formato no compatible. Usa una foto (JPG, PNG, WebP) o un video (MP4, WebM, MOV).');
}

/** Guarda un archivo como medio del animal. Si es la primera foto, la marca como portada. */
export async function saveMediaFile(file, animalId, { caption = '' } = {}) {
  const record = await fileToMediaRecord(file, animalId);
  record.caption = caption;
  await db.saveMedia(record);
  const animal = await db.getAnimal(animalId);
  if (animal && record.type === 'photo' && !animal.coverMediaId) {
    animal.coverMediaId = record.id;
    animal.updatedAt = nowISO();
    await db.saveAnimal(animal);
  }
  return record;
}

export function isImage(file) {
  return (file?.type || '').startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file?.name || '');
}

export function isVideo(file) {
  return (file?.type || '').startsWith('video/') || /\.(mp4|webm|mov|m4v|3gp|mkv)$/i.test(file?.name || '');
}
