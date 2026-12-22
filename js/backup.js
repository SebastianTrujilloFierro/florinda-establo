// Florinda · Establo — copias de seguridad, importación y CSV

import {
  BACKUP_FORMAT, SCHEMA_VERSION, APP_NAME, normalizeAnimal, normalizeGroup, normalizeSettings,
  categoryLabel, statusLabel, markTypeLabel, markPlaceLabel, healthTypeInfo, reproTypeInfo, formatAge, milkByDate, milkTotals
} from './model.js';
import { blobToBase64, base64ToBlob, downloadBlob, fileTimestamp, formatBytes } from './utils.js';
import * as db from './db.js';

/* ---------------- Construcción / validación ---------------- */
export async function buildBackup(rawData) {
  const { settings, groups, animals, media } = rawData;
  const mediaOut = [];
  for (const m of media || []) {
    const item = {
      id: m.id, animalId: m.animalId, type: m.type, mime: m.mime, name: m.name,
      size: m.size, caption: m.caption || '', createdAt: m.createdAt, updatedAt: m.updatedAt
    };
    if (m.blob) {
      try {
        item.dataBase64 = await blobToBase64(m.blob);
      } catch {
        item.dataBase64 = '';
      }
    }
    mediaOut.push(item);
  }
  return {
    format: BACKUP_FORMAT,
    version: SCHEMA_VERSION,
    app: APP_NAME,
    exportedAt: new Date().toISOString(),
    data: {
      settings: normalizeSettings(settings || {}),
      groups: (groups || []).map(normalizeGroup),
      animals: (animals || []).map(normalizeAnimal),
      media: mediaOut
    }
  };
}

export function validateBackup(input) {
  const errors = [];
  let backup = input;
  if (typeof input === 'string') {
    const text = input.replace(/^\uFEFF/, '').trim();
    if (!text) return { ok: false, errors: ['El archivo está vacío.'], summary: null };
    try { backup = JSON.parse(text); }
    catch { return { ok: false, errors: ['El archivo no contiene JSON válido. Asegúrate de elegir la copia .ganado.json completa.'], summary: null }; }
  }
  if (!backup || typeof backup !== 'object') {
    return { ok: false, errors: ['El archivo está vacío o no es una copia de Florinda.'], summary: null };
  }
  if (backup.format !== BACKUP_FORMAT) {
    errors.push('El archivo no tiene el formato de copia de Florinda (falta "florinda-backup").');
  }
  if (!Number.isFinite(Number(backup.version))) {
    errors.push('La copia no indica su versión.');
  } else if (Number(backup.version) > SCHEMA_VERSION) {
    errors.push(`La copia es de una versión más nueva (v${backup.version}) que esta app (v${SCHEMA_VERSION}). Actualiza la app antes de importar.`);
  }
  const data = backup.data;
  if (!data || typeof data !== 'object') {
    errors.push('La copia no contiene datos.');
  } else {
    if (!Array.isArray(data.animals)) errors.push('Faltan los animales en la copia.');
    if (!Array.isArray(data.groups)) errors.push('Faltan los grupos en la copia.');
    if (data.media != null && !Array.isArray(data.media)) errors.push('El campo de medios no es válido.');
    if (Array.isArray(data.animals)) {
      const ids = new Set();
      for (const a of data.animals) {
        if (!a || typeof a !== 'object') { errors.push('Hay un animal con formato inválido.'); break; }
        if (!a.id) { errors.push('Hay un animal sin identificador.'); break; }
        if (ids.has(a.id)) { errors.push('Hay animales duplicados en la copia.'); break; }
        ids.add(a.id);
      }
    }
  }
  const ok = errors.length === 0;
  const summary = ok ? {
    app: backup.app || APP_NAME,
    exportedAt: backup.exportedAt || '',
    version: Number(backup.version),
    animals: data.animals.length,
    groups: data.groups.length,
    media: Array.isArray(data.media) ? data.media.length : 0,
    settings: !!data.settings
  } : null;
  return { ok, errors, summary, backup: ok ? backup : null };
}

/** Fusiona dos listas por id usando updatedAt más reciente (función pura, testeable). */
export function mergeById(current = [], incoming = []) {
  const map = new Map((current || []).map((x) => [x.id, x]));
  let added = 0;
  let updated = 0;
  let skipped = 0;
  for (const inc of incoming || []) {
    if (!inc?.id) continue;
    const cur = map.get(inc.id);
    if (!cur) { map.set(inc.id, inc); added++; continue; }
    const tInc = Date.parse(inc.updatedAt || '') || 0;
    const tCur = Date.parse(cur.updatedAt || '') || 0;
    if (tInc > tCur) { map.set(inc.id, { ...inc, createdAt: cur.createdAt || inc.createdAt }); updated++; }
    else skipped++;
  }
  return { items: Array.from(map.values()), added, updated, skipped };
}

function hydrateMedia(media = []) {
  const out = [];
  for (const m of media) {
    if (!m?.id) continue;
    const { dataBase64, ...meta } = m;
    if (!dataBase64) continue;
    let blob;
    try { blob = base64ToBlob(dataBase64, m.mime || 'application/octet-stream'); }
    catch { continue; }
    out.push({ ...meta, blob, size: meta.size || blob.size });
  }
  return out;
}

export async function importBackup(input, { mode = 'merge' } = {}) {
  const res = validateBackup(input);
  if (!res.ok) throw new Error(res.errors.join(' '));
  const backup = res.backup;
  const data = {
    settings: backup.data.settings || {},
    groups: (backup.data.groups || []).map(normalizeGroup),
    animals: (backup.data.animals || []).map(normalizeAnimal),
    media: hydrateMedia(backup.data.media || [])
  };
  const stats = await db.importRawData(data, { mode });
  try { await db.saveSettings({ lastImportAt: new Date().toISOString() }); } catch { /* no crítico */ }
  return { ...stats, mode, summary: res.summary };
}

/* ---------------- Exportar archivo ---------------- */
export async function createBackupFile() {
  const raw = await db.exportRawData();
  const backup = await buildBackup(raw);
  const json = JSON.stringify(backup);
  const filename = `florinda-copia-${fileTimestamp()}.ganado.json`;
  return { backup, json, filename, size: new Blob([json]).size };
}

function isNativePlatform() {
  return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
}

function utf8ToBase64(text) {
  const bytes = new TextEncoder().encode(String(text));
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function saveNativeFile(filename, text) {
  const plugins = window.Capacitor?.Plugins || {};
  const Filesystem = plugins.Filesystem;
  const Share = plugins.Share;
  if (!Filesystem || !Share) throw new Error('Los complementos nativos de archivos no están disponibles');
  await Filesystem.writeFile({ path: filename, data: utf8ToBase64(text), directory: 'CACHE', recursive: true });
  const { uri } = await Filesystem.getUri({ path: filename, directory: 'CACHE' });
  await Share.share({ title: filename, text: 'Archivo de Florinda · Establo', url: uri, dialogTitle: 'Guardar o compartir' });
  return uri;
}

export async function exportBackupFile() {
  const { json, filename, size, backup } = await createBackupFile();
  if (isNativePlatform()) {
    await saveNativeFile(filename, json);
  } else {
    downloadBlob(filename, new Blob([json], { type: 'application/json' }));
  }
  await db.saveSettings({ lastBackupAt: new Date().toISOString() });
  return { filename, size, backup, native: isNativePlatform(), method: isNativePlatform() ? 'share' : 'download' };
}

/**
 * Guarda la copia en la nube (Google Drive u otra app) usando el selector del sistema.
 * No usa credenciales de Google: abre el menú de compartir/guardar del dispositivo.
 * Si el navegador no permite compartir archivos, descarga el archivo y devuelve method=download.
 */
export async function saveBackupToCloudFile() {
  const { json, filename, size, backup } = await createBackupFile();
  const blob = new Blob([json], { type: 'application/json' });

  if (isNativePlatform()) {
    await saveNativeFile(filename, json);
    await db.saveSettings({ lastBackupAt: new Date().toISOString() });
    return { filename, size, backup, native: true, method: 'share' };
  }

  const file = new File([blob], filename, { type: 'application/json' });
  let canShareFiles = false;
  try {
    canShareFiles = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
  } catch { canShareFiles = false; }
  if (canShareFiles) {
    try {
      await navigator.share({
        files: [file],
        title: filename,
        text: 'Copia de seguridad de Florinda · Establo'
      });
      await db.saveSettings({ lastBackupAt: new Date().toISOString() });
      return { filename, size, backup, native: false, method: 'share' };
    } catch (err) {
      if (err?.name === 'AbortError') return { filename, size, backup, native: false, method: 'cancelled' };
      // Si falla el share con archivos, se descarga para que el usuario lo suba a Drive.
    }
  }

  downloadBlob(filename, blob);
  await db.saveSettings({ lastBackupAt: new Date().toISOString() });
  return { filename, size, backup, native: false, method: 'download' };
}

export async function readBackupFromFile(file) {
  if (!file) return { ok: false, errors: ['No se seleccionó ningún archivo.'], summary: null };
  let text = '';
  if (typeof file.text === 'function') {
    try { text = await file.text(); } catch { text = ''; }
  }
  if (!text) {
    text = await new Promise((resolve, reject) => {
      try {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('No se pudo leer el archivo. Intenta copiarlo de nuevo a Descargas o Memoria interna.'));
        reader.readAsText(file);
      } catch {
        reject(new Error('No se pudo leer el archivo. Intenta copiarlo de nuevo a Descargas o Memoria interna.'));
      }
    });
  }
  return validateBackup(text);
}

/* ---------------- CSV ---------------- */
export function csvCell(value) {
  const s = value == null ? '' : String(value);
  if (/[",\r\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCSV(headers, rows) {
  const lines = [headers.map(csvCell).join(',')];
  for (const row of rows || []) lines.push(row.map(csvCell).join(','));
  return '\uFEFF' + lines.join('\r\n');
}

function animalLookup(animals = []) {
  const map = new Map(animals.map((a) => [a.id, a]));
  return (id) => (id ? map.get(id)?.name || map.get(id)?.number || '' : '');
}

export function sortAnimalsByGroup(animals = [], groups = []) {
  const order = new Map((groups || []).map((g, i) => [g.id, Number.isFinite(Number(g.order)) ? Number(g.order) : i]));
  return [...(animals || [])].sort((a, b) => {
    const ga = order.has(a.groupId) ? order.get(a.groupId) : Number.MAX_SAFE_INTEGER;
    const gb = order.has(b.groupId) ? order.get(b.groupId) : Number.MAX_SAFE_INTEGER;
    if (ga !== gb) return ga - gb;
    return String(a.name || a.number || '').localeCompare(String(b.name || b.number || ''), 'es', { numeric: true });
  });
}

export function animalsCSV(animals = [], groups = []) {
  const sortedAnimals = sortAnimalsByGroup(animals, groups);
  const gMap = new Map(groups.map((g) => [g.id, g.name]));
  const nameOf = animalLookup(animals);
  const headers = ['Grupo', 'Nombre', 'Numero', 'Arete', 'Raza', 'Sexo', 'Categoria', 'Color', 'Fecha nacimiento', 'Edad', 'Estado', 'Dueno', 'Duenos anteriores', 'Madre', 'Padre', 'Marcas', 'Notas', 'Litros totales'];
  const rows = sortedAnimals.map((a) => [
    gMap.get(a.groupId) || '',
    a.name, a.number, a.tag, a.breed,
    a.sex === 'M' ? 'Macho' : 'Hembra',
    categoryLabel(a.category), a.color, a.birthDate,
    a.birthDate ? formatAge(a.birthDate) : '',
    statusLabel(a.status), a.owner,
    (a.previousOwners || []).map((p) => `${p.name || '?'}${p.from || p.to ? ` (${p.from || '?'} a ${p.to || '?'})` : ''}`).join(' | '),
    a.motherId ? nameOf(a.motherId) : (a.externalMother || ''),
    a.fatherId ? nameOf(a.fatherId) : (a.externalFather || ''),
    (a.marks || []).map((m) => `${markPlaceLabel(m.place)} · ${markTypeLabel(m.type)}: ${m.value}`).join(' | '),
    a.notes,
    milkTotals(a.milk?.records || []).total.toFixed(2)
  ]);
  return toCSV(headers, rows);
}

export function milkCSV(animals = []) {
  const headers = ['Fecha', 'Animal', 'Numero', 'Manana (L)', 'Tarde (L)', 'Total (L)', 'Notas'];
  const rows = [];
  for (const a of animals) {
    for (const r of milkByDate(a.milk?.records || [])) {
      const notes = (a.milk?.records || []).filter((x) => x.date === r.date && x.notes).map((x) => x.notes).join(' | ');
      rows.push([r.date, a.name, a.number, r.am, r.pm, r.total, notes]);
    }
  }
  rows.sort((x, y) => String(y[0]).localeCompare(String(x[0])));
  return toCSV(headers, rows);
}

export function healthCSV(animals = []) {
  const headers = ['Animal', 'Numero', 'Fecha', 'Tipo', 'Producto', 'Dosis', 'Veterinario', 'Retiro leche (dias)', 'Retiro carne (dias)', 'Proximo control', 'Notas'];
  const rows = [];
  for (const a of animals) {
    for (const h of a.health || []) {
      rows.push([a.name, a.number, h.date, healthTypeInfo(h.type).label, h.product, h.dose, h.vet, h.withdrawalMilkDays, h.withdrawalMeatDays, h.nextDate, h.notes]);
    }
  }
  rows.sort((x, y) => String(y[2]).localeCompare(String(x[2])));
  return toCSV(headers, rows);
}

export function weightsCSV(animals = []) {
  const headers = ['Animal', 'Numero', 'Fecha', 'Peso (kg)', 'Notas'];
  const rows = [];
  for (const a of animals) {
    for (const w of a.weights || []) rows.push([a.name, a.number, w.date, w.kg, w.notes]);
  }
  rows.sort((x, y) => String(y[2]).localeCompare(String(x[2])));
  return toCSV(headers, rows);
}

export function reproductionCSV(animals = []) {
  const nameOf = animalLookup(animals);
  const headers = ['Animal', 'Numero', 'Fecha', 'Tipo', 'Toro', 'Resultado', 'Fecha probable parto', 'Notas'];
  const rows = [];
  for (const a of animals) {
    for (const r of a.reproduction || []) {
      rows.push([a.name, a.number, r.date, reproTypeInfo(r.type).label, r.bullId ? nameOf(r.bullId) : r.bullExternal, r.result, r.dueDate, r.notes]);
    }
  }
  rows.sort((x, y) => String(y[2]).localeCompare(String(x[2])));
  return toCSV(headers, rows);
}

export async function exportCSV(kind = 'animals') {
  const [animals, groups] = await Promise.all([db.listAnimals(), db.listGroups()]);
  const stamp = fileTimestamp();
  let csv = '';
  let filename = '';
  const types = {
    animals: () => [animalsCSV(animals, groups), `florinda-animales-${stamp}.csv`],
    milk: () => [milkCSV(animals), `florinda-leche-${stamp}.csv`],
    health: () => [healthCSV(animals), `florinda-salud-${stamp}.csv`],
    weights: () => [weightsCSV(animals), `florinda-pesos-${stamp}.csv`],
    reproduction: () => [reproductionCSV(animals), `florinda-reproduccion-${stamp}.csv`]
  };
  [csv, filename] = (types[kind] || types.animals)();
  if (isNativePlatform()) {
    await saveNativeFile(filename, csv);
  } else {
    downloadBlob(filename, new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  }
  return { filename, size: new Blob([csv]).size, native: isNativePlatform() };
}

export { formatBytes };
