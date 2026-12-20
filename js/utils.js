// Florinda · Establo — utilidades generales

export function uid(prefix = 'id') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function nowISO() {
  return new Date().toISOString();
}

/** Devuelve 'YYYY-MM-DD' en hora local. */
export function toDateISO(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Convierte 'YYYY-MM-DD' (o ISO) a Date local a medianoche; null si es inválida. */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
  const s = String(value).trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function addDays(value, days) {
  const d = parseDate(value);
  if (!d) return null;
  d.setDate(d.getDate() + Math.round(Number(days) || 0));
  return d;
}

export function daysBetween(from, to = new Date()) {
  const a = parseDate(from);
  const b = parseDate(to);
  if (!a || !b) return null;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

export function num(value, fallback = 0) {
  if (value === '' || value == null) return fallback;
  const n = Number(String(value).replace(',', '.'));
  return Number.isFinite(n) ? n : fallback;
}

export function int(value, fallback = 0) {
  return Math.trunc(num(value, fallback));
}

export function sum(values) {
  return (values || []).reduce((acc, v) => acc + (Number(v) || 0), 0);
}

export function avg(values) {
  const arr = (values || []).filter((v) => Number.isFinite(Number(v)));
  return arr.length ? sum(arr) / arr.length : 0;
}

export function uniq(values) {
  return Array.from(new Set(values || []));
}

export function deepClone(value) {
  if (typeof structuredClone === 'function') {
    try { return structuredClone(value); } catch { /* cae a JSON */ }
  }
  return JSON.parse(JSON.stringify(value));
}

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function slugify(value) {
  return normalizeText(value).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function sortBy(list, keyFn, dir = 'asc') {
  const mul = dir === 'desc' ? -1 : 1;
  return [...(list || [])].sort((a, b) => {
    const ka = typeof keyFn === 'function' ? keyFn(a) : a?.[keyFn];
    const kb = typeof keyFn === 'function' ? keyFn(b) : b?.[keyFn];
    if (ka == null && kb == null) return 0;
    if (ka == null) return 1;
    if (kb == null) return -1;
    if (typeof ka === 'number' && typeof kb === 'number') return (ka - kb) * mul;
    return String(ka).localeCompare(String(kb), 'es', { numeric: true, sensitivity: 'base' }) * mul;
  });
}

export function groupBy(list, keyFn) {
  const map = new Map();
  for (const item of list || []) {
    const key = typeof keyFn === 'function' ? keyFn(item) : item?.[keyFn];
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return map;
}

export function safeJsonParse(text, fallback = null) {
  try { return JSON.parse(text); } catch { return fallback; }
}

/* ---------------- Archivos / blobs ---------------- */
export async function blobToBase64(blob) {
  if (typeof FileReader !== 'undefined') {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const idx = result.indexOf(',');
        resolve(idx >= 0 ? result.slice(idx + 1) : result);
      };
      reader.onerror = () => reject(reader.error || new Error('No se pudo leer el archivo'));
      reader.readAsDataURL(blob);
    });
  }
  // Entornos sin FileReader (Node/tests)
  if (typeof blob?.arrayBuffer === 'function') {
    const buf = await blob.arrayBuffer();
    if (typeof Buffer !== 'undefined') return Buffer.from(buf).toString('base64');
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary);
  }
  throw new Error('No se pudo leer el archivo para convertirlo a base64.');
}

export function base64ToBlob(base64, mime = 'application/octet-stream') {
  const clean = String(base64 || '').replace(/^data:[^;]+;base64,/, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export function dataUrlToBlob(dataUrl) {
  const [head, body] = String(dataUrl || '').split(',');
  const mime = /data:([^;]+)/.exec(head || '')?.[1] || 'application/octet-stream';
  return base64ToBlob(body || '', mime);
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadText(filename, text, mime = 'text/plain;charset=utf-8') {
  downloadBlob(filename, new Blob([text], { type: mime }));
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el archivo'));
    reader.readAsText(file);
  });
}

export function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function fileTimestamp(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}`;
}
