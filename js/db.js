// Florinda · Establo — capa de persistencia local (IndexedDB)

import {
  APP_NAME, SCHEMA_VERSION, defaultGroups, defaultSettings, normalizeGroup, normalizeSettings,
  normalizeAnimal, createAnimal, demoData, DEFAULT_GROUP_IDS
} from './model.js';
import { uid, nowISO, toDateISO } from './utils.js';

const DB_NAME = 'florinda-establo';
const DB_VERSION = 1;
export const STORES = ['settings', 'groups', 'animals', 'media', 'meta'];

let dbPromise = null;

function openDB() {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB no está disponible en este navegador.'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('groups')) db.createObjectStore('groups', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('animals')) {
        const s = db.createObjectStore('animals', { keyPath: 'id' });
        s.createIndex('groupId', 'groupId', { unique: false });
        s.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains('media')) {
        const s = db.createObjectStore('media', { keyPath: 'id' });
        s.createIndex('animalId', 'animalId', { unique: false });
      }
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('No se pudo abrir la base de datos.'));
    req.onblocked = () => reject(new Error('La base de datos está bloqueada por otra pestaña.'));
  });
  return dbPromise;
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Error en la transacción.'));
    tx.onabort = () => reject(tx.error || new Error('Transacción cancelada.'));
  });
}

function reqToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Error de lectura/escritura.'));
  });
}

async function withStore(storeName, mode, fn) {
  const db = await openDB();
  const tx = db.transaction(storeName, mode);
  const store = tx.objectStore(storeName);
  const result = await fn(store);
  await txDone(tx);
  return result;
}

export async function getAll(storeName) {
  return withStore(storeName, 'readonly', (s) => reqToPromise(s.getAll()));
}

export async function getOne(storeName, key) {
  return withStore(storeName, 'readonly', (s) => reqToPromise(s.get(key)));
}

export async function putOne(storeName, value) {
  return withStore(storeName, 'readwrite', async (s) => {
    await reqToPromise(s.put(value));
    return value;
  });
}

export async function deleteOne(storeName, key) {
  return withStore(storeName, 'readwrite', (s) => reqToPromise(s.delete(key)));
}

export async function clearStore(storeName) {
  return withStore(storeName, 'readwrite', (s) => reqToPromise(s.clear()));
}

export async function putMany(storeName, values) {
  if (!values?.length) return 0;
  return withStore(storeName, 'readwrite', async (s) => {
    for (const v of values) s.put(v);
    return values.length;
  });
}

/* ---------------- Inicialización ---------------- */
export async function getSettings() {
  const row = await getOne('settings', 'app');
  return normalizeSettings(row?.data || {});
}

export async function saveSettings(patch = {}) {
  const current = await getSettings();
  const next = normalizeSettings({ ...current, ...patch });
  await putOne('settings', { key: 'app', data: next });
  return next;
}

export async function listGroups() {
  const groups = await getAll('groups');
  return groups.sort((a, b) => (a.order ?? 99) - (b.order ?? 99) || String(a.name).localeCompare(String(b.name), 'es'));
}

export async function saveGroup(data) {
  const group = normalizeGroup(data);
  await putOne('groups', group);
  return group;
}

export async function deleteGroup(id, moveToGroupId = null) {
  const animals = await listAnimals();
  const affected = animals.filter((a) => a.groupId === id);
  if (affected.length && !moveToGroupId) {
    throw new Error('El grupo tiene animales. Indica a qué grupo moverlos antes de eliminarlo.');
  }
  if (affected.length && moveToGroupId) {
    const target = await getOne('groups', moveToGroupId);
    if (!target) throw new Error('El grupo destino no existe.');
    const updated = affected.map((a) => normalizeAnimal({ ...a, groupId: moveToGroupId, updatedAt: nowISO() }));
    await putMany('animals', updated);
  }
  await deleteOne('groups', id);
  return affected.length;
}

export async function reorderGroups(orderedIds = []) {
  const groups = await listGroups();
  const map = new Map(groups.map((g) => [g.id, g]));
  let i = 0;
  for (const id of orderedIds) {
    const g = map.get(id);
    if (g) { g.order = i++; g.updatedAt = nowISO(); await putOne('groups', g); }
  }
}

/* ---------------- Animales ---------------- */
export async function listAnimals() {
  const animals = await getAll('animals');
  return animals.map(normalizeAnimal);
}

export async function getAnimal(id) {
  const a = await getOne('animals', id);
  return a ? normalizeAnimal(a) : null;
}

export async function saveAnimal(data) {
  const animal = normalizeAnimal({ ...data, updatedAt: nowISO() });
  if (!animal.createdAt) animal.createdAt = nowISO();
  await putOne('animals', animal);
  return animal;
}

export async function deleteAnimal(id) {
  const media = await listMedia(id);
  await putManyDelete('media', media.map((m) => m.id));
  await deleteOne('animals', id);
}

async function putManyDelete(storeName, keys) {
  if (!keys?.length) return;
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const k of keys) store.delete(k);
  await txDone(tx);
}

/* ---------------- Medios ---------------- */
export async function listMedia(animalId = null) {
  const all = await getAll('media');
  const list = animalId ? all.filter((m) => m.animalId === animalId) : all;
  return list.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

export async function getMedia(id) {
  return getOne('media', id);
}

export async function saveMedia(item) {
  const media = {
    id: item.id || uid('med'),
    animalId: item.animalId || '',
    type: item.type === 'video' ? 'video' : 'photo',
    mime: item.mime || item.blob?.type || 'application/octet-stream',
    name: item.name || 'archivo',
    size: Number(item.size) || item.blob?.size || 0,
    blob: item.blob || null,
    thumb: item.thumb || '',
    caption: item.caption || '',
    createdAt: item.createdAt || nowISO(),
    updatedAt: nowISO()
  };
  await putOne('media', media);
  return media;
}

export async function deleteMedia(id) {
  const media = await getOne('media', id);
  await deleteOne('media', id);
  if (media?.animalId) {
    const animal = await getAnimal(media.animalId);
    if (animal && animal.coverMediaId === id) {
      const rest = (await listMedia(media.animalId)).filter((m) => m.id !== id && m.type === 'photo');
      animal.coverMediaId = rest[0]?.id || '';
      animal.updatedAt = nowISO();
      await putOne('animals', animal);
    }
  }
}

export async function setCoverMedia(animalId, mediaId) {
  const animal = await getAnimal(animalId);
  if (!animal) throw new Error('Animal no encontrado.');
  animal.coverMediaId = mediaId || '';
  animal.updatedAt = nowISO();
  await putOne('animals', animal);
  return animal;
}

/* ---------------- Volcado / importación directa ---------------- */
export async function exportRawData() {
  const [settings, groups, animals, media] = await Promise.all([
    getSettings(), listGroups(), listAnimals(), listMedia()
  ]);
  return { settings, groups, animals, media };
}

export async function importRawData(data, { mode = 'merge' } = {}) {
  if (mode === 'replace') {
    await Promise.all([clearStore('groups'), clearStore('animals'), clearStore('media')]);
    await putMany('groups', (data.groups || []).map(normalizeGroup));
    await putMany('animals', (data.animals || []).map(normalizeAnimal));
    await putMany('media', data.media || []);
    const settings = normalizeSettings(data.settings || {});
    await putOne('settings', { key: 'app', data: settings });
    return { groups: data.groups?.length || 0, animals: data.animals?.length || 0, media: data.media?.length || 0, settings: 1 };
  }

  // Fusionar: gana el updatedAt más reciente; si no existe, se agrega.
  const [curGroups, curAnimals, curMedia] = await Promise.all([listGroups(), listAnimals(), listMedia()]);
  const gMap = new Map(curGroups.map((g) => [g.id, g]));
  let gAdded = 0, gUpdated = 0;
  for (const raw of data.groups || []) {
    const inc = normalizeGroup(raw);
    const cur = gMap.get(inc.id);
    if (!cur) { gMap.set(inc.id, inc); gAdded++; }
    else if (String(inc.updatedAt || '') > String(cur.updatedAt || '')) {
      gMap.set(inc.id, { ...inc, createdAt: cur.createdAt || inc.createdAt });
      gUpdated++;
    }
  }

  const aMap = new Map(curAnimals.map((a) => [a.id, a]));
  let aAdded = 0, aUpdated = 0;
  for (const raw of data.animals || []) {
    const inc = normalizeAnimal(raw);
    const cur = aMap.get(inc.id);
    if (!cur) { aMap.set(inc.id, inc); aAdded++; }
    else if (String(inc.updatedAt || '') > String(cur.updatedAt || '')) {
      aMap.set(inc.id, { ...inc, createdAt: cur.createdAt || inc.createdAt });
      aUpdated++;
    }
  }

  const mMap = new Map(curMedia.map((m) => [m.id, m]));
  let mAdded = 0;
  for (const raw of data.media || []) {
    if (!raw?.id || !raw.blob) continue;
    if (!mMap.has(raw.id)) { mMap.set(raw.id, raw); mAdded++; }
  }

  // Asegurar que los grupos referenciados existan
  for (const a of aMap.values()) {
    if (a.groupId && !gMap.has(a.groupId)) {
      gMap.set(a.groupId, normalizeGroup({ id: a.groupId, name: 'Grupo importado', color: '#69b7ff' }));
    }
  }
  if (!gMap.size) defaultGroups().forEach((g) => gMap.set(g.id, g));

  await Promise.all([clearStore('groups'), clearStore('animals'), clearStore('media')]);
  await putMany('groups', Array.from(gMap.values()));
  await putMany('animals', Array.from(aMap.values()));
  await putMany('media', Array.from(mMap.values()));

  const curSettings = await getSettings();
  if (data.settings && String(data.settings.updatedAt || '') > String(curSettings.updatedAt || '')) {
    await putOne('settings', { key: 'app', data: normalizeSettings(data.settings) });
  }
  return { groups: gAdded + gUpdated, animals: aAdded + aUpdated, media: mAdded };
}

/* ---------------- Arranque / demo ---------------- */
export async function ensureDefaults() {
  const [groups, settingsRow, meta] = await Promise.all([
    getAll('groups'), getOne('settings', 'app'), getOne('meta', 'schema')
  ]);
  if (!groups.length) await putMany('groups', defaultGroups());
  if (!settingsRow) await putOne('settings', { key: 'app', data: defaultSettings() });
  if (!meta) await putOne('meta', { key: 'schema', version: SCHEMA_VERSION, app: APP_NAME, initializedAt: nowISO() });
  return true;
}

function demoPortrait(animal) {
  const palettes = {
    'ani_florinda': ['#12343d', '#45f1de'],
    'ani_luna': ['#3a2e1e', '#ffb454'],
    'ani_trueno': ['#2a2d3f', '#b58cff'],
    'ani_margarita': ['#16332a', '#7dffa8'],
    'ani_roble': ['#1b2530', '#69b7ff'],
    'ani_canela': ['#3a2a1d', '#ff9f5a']
  };
  const [bg, accent] = palettes[animal.id] || ['#12343d', '#45f1de'];
  const num = String(animal.number || '').replace(/[<>&"]/g, '');
  const name = String(animal.name || '').replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
    <defs><radialGradient id="b" cx="50%" cy="38%" r="75%"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#050c10"/></radialGradient></defs>
    <rect width="640" height="480" fill="url(#b)"/>
    <g opacity=".18" stroke="${accent}" stroke-width="2"><path d="M0 120h640M0 240h640M0 360h640M160 0v480M320 0v480M480 0v480"/></g>
    <g transform="translate(170 90) scale(1.15)" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round">
      <path d="M72 108C52 96 46 76 54 62c18 4 34 16 44 34"/><path d="M228 108c20-12 26-32 18-46-18 4-34 16-44 34"/>
      <path d="M60 138c-24-4-42 6-50 22 20 12 42 10 60-2"/><path d="M240 138c24-4 42 6 50 22-20 12-42 10-60-2"/>
      <path d="M84 100c-10 26-8 64 8 90 14 24 32 36 54 36s40-12 54-36c16-26 18-64 8-90-16-20-36-28-62-28s-46 8-62 28Z"/>
      <circle cx="116" cy="148" r="8" fill="${accent}" stroke="none"/><circle cx="184" cy="148" r="8" fill="${accent}" stroke="none"/>
      <path d="M108 192c0-14 14-20 34-20s34 6 34 20c0 18-14 28-34 28s-34-10-34-28Z" fill="#081419"/>
      <circle cx="128" cy="194" r="5" fill="${accent}" stroke="none"/><circle cx="164" cy="194" r="5" fill="${accent}" stroke="none"/>
    </g>
    <text x="320" y="430" text-anchor="middle" fill="${accent}" font-family="ui-monospace,monospace" font-size="30" font-weight="800" letter-spacing="4">${name.toUpperCase()}</text>
    <text x="320" y="462" text-anchor="middle" fill="#9bc7c3" font-family="ui-monospace,monospace" font-size="20" letter-spacing="3">N.º ${num}</text>
  </svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

export async function loadDemoData({ replace = false } = {}) {
  const demo = demoData();
  if (replace) {
    await Promise.all([clearStore('groups'), clearStore('animals'), clearStore('media')]);
    await putOne('settings', { key: 'app', data: normalizeSettings(demo.settings) });
  }
  const existingGroups = await listGroups();
  if (!existingGroups.length) await putMany('groups', demo.groups);
  await putMany('animals', demo.animals);
  const media = [];
  for (const a of demo.animals) {
    const blob = demoPortrait(a);
    const id = uid('med');
    media.push({
      id, animalId: a.id, type: 'photo', mime: 'image/svg+xml',
      name: `${a.name || a.number || 'animal'}.svg`, size: blob.size, blob,
      caption: 'Retrato de ejemplo', createdAt: nowISO(), updatedAt: nowISO()
    });
    a.coverMediaId = id;
    await putOne('animals', normalizeAnimal(a));
  }
  if (media.length) await putMany('media', media);
  return demo;
}

export async function storageEstimate() {
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      return { usage: est.usage || 0, quota: est.quota || 0 };
    }
  } catch { /* ignorar */ }
  return { usage: 0, quota: 0 };
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* ignorar */ }
  return false;
}

export async function getCounts() {
  const [groups, animals, media] = await Promise.all([getAll('groups'), getAll('animals'), getAll('media')]);
  return { groups: groups.length, animals: animals.length, media: media.length };
}

export async function resetAll() {
  await Promise.all([clearStore('groups'), clearStore('animals'), clearStore('media'), clearStore('settings'), clearStore('meta')]);
  await ensureDefaults();
  return true;
}

export { DEFAULT_GROUP_IDS, createAnimal, toDateISO };
