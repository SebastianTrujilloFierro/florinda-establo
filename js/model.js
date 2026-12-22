// Florinda · Establo — modelo de datos, cálculos y validaciones

import { uid, nowISO, parseDate, toDateISO, addDays, daysBetween, num, int, sum } from './utils.js';

export const APP_NAME = 'Florinda';
export const SCHEMA_VERSION = 1;
export const BACKUP_FORMAT = 'florinda-backup';
export const GESTATION_DAYS = 283;

export const DEFAULT_GROUP_IDS = {
  lecheria: 'grp_lecheria',
  cria: 'grp_cria',
  engorde: 'grp_engorde',
  toros: 'grp_toros',
  enfermeria: 'grp_enfermeria'
};

export const GROUP_COLORS = ['#45f1de', '#7dffa8', '#ffb454', '#b58cff', '#ff6170', '#69b7ff', '#ff8fd0', '#d4e157'];
export const GROUP_ICONS = ['milk', 'baby', 'scale', 'cow', 'heart', 'shield', 'star', 'layers'];

export const CATEGORIES = [
  { id: 'vaca', label: 'Vaca', sex: 'F', icon: 'cow' },
  { id: 'toro', label: 'Toro', sex: 'M', icon: 'cow' },
  { id: 'novilla', label: 'Novilla', sex: 'F', icon: 'cow' },
  { id: 'novillo', label: 'Novillo', sex: 'M', icon: 'cow' },
  { id: 'ternera', label: 'Ternera', sex: 'F', icon: 'baby' },
  { id: 'ternero', label: 'Ternero', sex: 'M', icon: 'baby' },
  { id: 'buey', label: 'Buey', sex: 'M', icon: 'cow' }
];

export const STATUSES = [
  { id: 'active', label: 'Activo', color: 'green', icon: 'check' },
  { id: 'sold', label: 'Vendido', color: 'amber', icon: 'tag' },
  { id: 'dead', label: 'Fallecido', color: 'red', icon: 'alert' },
  { id: 'culled', label: 'Descartado', color: 'violet', icon: 'archive' }
];

export const MARK_TYPES = [
  { id: 'arete', label: 'Arete' },
  { id: 'hierro', label: 'Hierro / marca' },
  { id: 'tatuaje', label: 'Tatuaje' },
  { id: 'microchip', label: 'Microchip' },
  { id: 'otro', label: 'Otra marca' }
];

export const MARK_PLACES = [
  { id: 'cabeza', label: 'Cabeza / frente' },
  { id: 'oreja_izq', label: 'Oreja izquierda' },
  { id: 'oreja_der', label: 'Oreja derecha' },
  { id: 'cuello', label: 'Cuello / papada' },
  { id: 'lomo', label: 'Lomo / espalda' },
  { id: 'costado_izq', label: 'Costado izquierdo' },
  { id: 'costado_der', label: 'Costado derecho' },
  { id: 'grupa', label: 'Grupa / cadera' },
  { id: 'patas', label: 'Patas / pezuñas' },
  { id: 'otro', label: 'Otra zona' }
];

const MARK_TYPE_IDS = new Set(MARK_TYPES.map((t) => t.id));
const MARK_PLACE_IDS = new Set(MARK_PLACES.map((p) => p.id));
const MARK_DRAWING_RE = /^data:image\/(?:png|jpe?g|webp);base64,/i;

export function normalizeMark(m = {}) {
  return {
    id: m.id || uid('mrk'),
    type: MARK_TYPE_IDS.has(m.type) ? m.type : 'arete',
    place: MARK_PLACE_IDS.has(m.place) ? m.place : '',
    value: String(m.value || ''),
    notes: String(m.notes || ''),
    drawing: typeof m.drawing === 'string' && MARK_DRAWING_RE.test(m.drawing) ? m.drawing : ''
  };
}

export function markPlaceLabel(id) {
  if (!id) return 'Sin ubicación';
  return MARK_PLACES.find((p) => p.id === id)?.label || 'Otra zona';
}

export function sortMarks(marks = []) {
  const placeOrder = new Map(MARK_PLACES.map((p, i) => [p.id, i]));
  const typeOrder = new Map(MARK_TYPES.map((t, i) => [t.id, i]));
  return [...marks].sort((a, b) => {
    const pa = placeOrder.has(a.place) ? placeOrder.get(a.place) : 98;
    const pb = placeOrder.has(b.place) ? placeOrder.get(b.place) : 98;
    if (pa !== pb) return pa - pb;
    const ta = typeOrder.has(a.type) ? typeOrder.get(a.type) : 99;
    const tb = typeOrder.has(b.type) ? typeOrder.get(b.type) : 99;
    if (ta !== tb) return ta - tb;
    return String(a.value || '').localeCompare(String(b.value || ''), 'es', { numeric: true });
  });
}

export const HEALTH_TYPES = [
  { id: 'vacuna', label: 'Vacuna', icon: 'syringe' },
  { id: 'tratamiento', label: 'Tratamiento', icon: 'heart' },
  { id: 'desparasitacion', label: 'Desparasitación', icon: 'shield' },
  { id: 'chequeo', label: 'Chequeo veterinario', icon: 'book' },
  { id: 'cirugia', label: 'Cirugía', icon: 'heart' },
  { id: 'otro', label: 'Otro', icon: 'info' }
];

export const REPRO_TYPES = [
  { id: 'celo', label: 'Celo', icon: 'heart' },
  { id: 'monta', label: 'Monta', icon: 'cow' },
  { id: 'inseminacion', label: 'Inseminación', icon: 'syringe' },
  { id: 'prenez', label: 'Preñez confirmada', icon: 'check' },
  { id: 'parto', label: 'Parto', icon: 'baby' },
  { id: 'aborto', label: 'Aborto', icon: 'alert' },
  { id: 'secado', label: 'Secado', icon: 'milk' },
  { id: 'destete', label: 'Destete', icon: 'baby' }
];

export const HORN_OPTIONS = [
  { id: '', label: 'Sin especificar' },
  { id: 'con_cuernos', label: 'Con cuernos' },
  { id: 'sin_cuernos', label: 'Sin cuernos (descornado)' },
  { id: 'moñudo', label: 'Moñudo / mocho' }
];

export function defaultGroups() {
  const base = [
    [DEFAULT_GROUP_IDS.lecheria, 'Lechería', '#45f1de', 'milk', 'Vacas de ordeño y toro reproductor.'],
    [DEFAULT_GROUP_IDS.cria, 'Cría', '#7dffa8', 'baby', 'Terneros, terneras y novillas en crecimiento.'],
    [DEFAULT_GROUP_IDS.engorde, 'Engorde', '#ffb454', 'scale', 'Animales destinados a engorde.'],
    [DEFAULT_GROUP_IDS.toros, 'Toros', '#b58cff', 'cow', 'Toros reproductores.'],
    [DEFAULT_GROUP_IDS.enfermeria, 'Enfermería', '#ff6170', 'heart', 'Animales en tratamiento o cuidados especiales.']
  ];
  return base.map(([id, name, color, icon, description], i) => ({
    id,
    name,
    color,
    icon,
    description,
    order: i,
    isDefault: true,
    createdAt: nowISO(),
    updatedAt: nowISO()
  }));
}

export function normalizeGroup(data = {}) {
  return {
    id: data.id || uid('grp'),
    name: String(data.name || 'Grupo sin nombre').trim(),
    color: data.color || GROUP_COLORS[0],
    icon: data.icon || 'layers',
    description: String(data.description || '').trim(),
    order: Number.isFinite(Number(data.order)) ? Number(data.order) : 99,
    isDefault: !!data.isDefault,
    createdAt: data.createdAt || nowISO(),
    updatedAt: data.updatedAt || nowISO()
  };
}

export function createGroup(data = {}) {
  return normalizeGroup(data);
}

export function isDefaultGroupId(id) {
  return Object.values(DEFAULT_GROUP_IDS).includes(id);
}

export function defaultSettings() {
  return {
    farmName: 'Mi finca',
    owner: '',
    phone: '',
    address: '',
    currency: '$',
    backupReminderDays: 7,
    lastBackupAt: null,
    theme: 'dark',
    createdAt: nowISO(),
    updatedAt: nowISO()
  };
}

export function normalizeSettings(data = {}) {
  const def = defaultSettings();
  return {
    ...def,
    ...data,
    theme: data.theme === 'light' ? 'light' : 'dark',
    createdAt: data.createdAt || def.createdAt,
    updatedAt: data.updatedAt || def.updatedAt
  };
}

export function emptyAnimal(data = {}) {
  const now = nowISO();
  return {
    id: data.id || uid('ani'),
    groupId: data.groupId || DEFAULT_GROUP_IDS.lecheria,
    name: '',
    number: '',
    tag: '',
    breed: '',
    sex: 'F',
    category: 'vaca',
    color: '',
    hornStatus: '',
    status: 'active',
    statusDate: '',
    statusNotes: '',
    birthDate: '',
    birthDateEstimated: false,
    owner: '',
    previousOwners: [],
    motherId: '',
    fatherId: '',
    externalMother: '',
    externalFather: '',
    pedigreeNotes: '',
    marks: [],
    notes: '',
    coverMediaId: '',
    purchase: { date: '', price: '', seller: '', notes: '' },
    sale: { date: '', price: '', buyer: '', notes: '' },
    milk: { lactationStart: '', dryOffDate: '', records: [] },
    weights: [],
    health: [],
    reproduction: [],
    manualEvents: [],
    createdAt: now,
    updatedAt: now
  };
}

/** Normaliza un animal venido de disco/backup sin perder campos nuevos. */
export function normalizeAnimal(data = {}) {
  const base = emptyAnimal(data);
  const out = { ...base, ...data };
  out.id = data.id || base.id;
  out.sex = data.sex === 'M' ? 'M' : 'F';
  out.status = STATUSES.some((s) => s.id === data.status) ? data.status : 'active';
  out.category = CATEGORIES.some((c) => c.id === data.category) ? data.category : base.category;
  out.marks = Array.isArray(data.marks) ? data.marks.map(normalizeMark) : [];
  out.previousOwners = Array.isArray(data.previousOwners) ? data.previousOwners.map((p) => ({
    id: p.id || uid('own'),
    name: String(p.name || ''),
    from: p.from || '',
    to: p.to || '',
    notes: String(p.notes || '')
  })) : [];
  out.purchase = { date: '', price: '', seller: '', notes: '', ...(data.purchase || {}) };
  out.sale = { date: '', price: '', buyer: '', notes: '', ...(data.sale || {}) };
  const milk = data.milk || {};
  out.milk = {
    lactationStart: milk.lactationStart || '',
    dryOffDate: milk.dryOffDate || '',
    records: Array.isArray(milk.records) ? milk.records.map((r) => ({
      id: r.id || uid('mlk'),
      date: r.date || toDateISO(new Date()),
      am: Math.max(0, num(r.am, 0)),
      pm: Math.max(0, num(r.pm, 0)),
      notes: String(r.notes || '')
    })) : []
  };
  out.weights = Array.isArray(data.weights) ? data.weights.map((w) => ({
    id: w.id || uid('wgt'),
    date: w.date || '',
    kg: Math.max(0, num(w.kg, 0)),
    notes: String(w.notes || '')
  })) : [];
  out.health = Array.isArray(data.health) ? data.health.map((h) => ({
    id: h.id || uid('hlt'),
    date: h.date || '',
    type: HEALTH_TYPES.some((t) => t.id === h.type) ? h.type : 'otro',
    product: String(h.product || ''),
    dose: String(h.dose || ''),
    vet: String(h.vet || ''),
    withdrawalMilkDays: Math.max(0, int(h.withdrawalMilkDays, 0)),
    withdrawalMeatDays: Math.max(0, int(h.withdrawalMeatDays, 0)),
    nextDate: h.nextDate || '',
    notes: String(h.notes || '')
  })) : [];
  out.reproduction = Array.isArray(data.reproduction) ? data.reproduction.map((r) => ({
    id: r.id || uid('rep'),
    date: r.date || '',
    type: REPRO_TYPES.some((t) => t.id === r.type) ? r.type : 'otro',
    bullId: r.bullId || '',
    bullExternal: String(r.bullExternal || ''),
    result: String(r.result || ''),
    dueDate: r.dueDate || '',
    calfIds: Array.isArray(r.calfIds) ? r.calfIds : [],
    notes: String(r.notes || '')
  })) : [];
  out.manualEvents = Array.isArray(data.manualEvents) ? data.manualEvents.map((e) => ({
    id: e.id || uid('evt'),
    date: e.date || '',
    title: String(e.title || ''),
    notes: String(e.notes || '')
  })) : [];
  out.createdAt = data.createdAt || base.createdAt;
  out.updatedAt = data.updatedAt || base.updatedAt;
  return out;
}

export function createAnimal(data = {}) {
  return normalizeAnimal({ ...data, id: data.id || uid('ani'), createdAt: data.createdAt || nowISO(), updatedAt: nowISO() });
}

/* ---------------- Edad ---------------- */
export function calculateAge(birthDate, refDate = new Date()) {
  const birth = parseDate(birthDate);
  const ref = parseDate(refDate);
  if (!birth || !ref) return null;
  const totalDays = daysBetween(birth, ref);
  if (totalDays < 0) {
    return { future: true, years: 0, months: 0, days: 0, totalDays, totalMonths: 0, label: 'Aún no nace', shortLabel: '—' };
  }
  // Meses completos transcurridos, con ajuste de día al final del mes
  // (31 ene → 28 feb = 1 mes; 31 ene → 1 mar = 1 mes y 1 día).
  const addMonthsClamped = (date, n) => {
    const y = date.getFullYear();
    const m = date.getMonth() + n;
    const target = new Date(y, m, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(date.getDate(), lastDay));
    return target;
  };
  let totalMonths = (ref.getFullYear() - birth.getFullYear()) * 12 + (ref.getMonth() - birth.getMonth());
  let anchor = addMonthsClamped(birth, totalMonths);
  if (anchor > ref) {
    totalMonths -= 1;
    anchor = addMonthsClamped(birth, totalMonths);
  }
  if (totalMonths < 0) totalMonths = 0;
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const days = Math.max(0, daysBetween(anchor, ref) || 0);

  const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  let label;
  if (totalDays === 0) label = 'Hoy (0 días)';
  else if (years > 0) label = plural(years, 'año', 'años') + (months > 0 ? `, ${plural(months, 'mes', 'meses')}` : '');
  else if (months > 0) label = plural(months, 'mes', 'meses') + (days > 0 ? `, ${plural(days, 'día', 'días')}` : '');
  else label = plural(days, 'día', 'días');

  let shortLabel;
  if (years > 0) shortLabel = `${years}a${months ? ` ${months}m` : ''}`;
  else if (months > 0) shortLabel = `${months}m${days ? ` ${days}d` : ''}`;
  else shortLabel = `${days}d`;

  return { future: false, years, months, days, totalDays, totalMonths, label, shortLabel };
}

export function formatAge(birthDate, refDate = new Date()) {
  const age = calculateAge(birthDate, refDate);
  return age ? age.label : 'Sin fecha';
}

export function suggestCategory(birthDate, sex = 'F', refDate = new Date()) {
  const age = calculateAge(birthDate, refDate);
  if (!age || age.future) return null;
  if (age.totalMonths < 12) return sex === 'F' ? 'ternera' : 'ternero';
  if (age.totalMonths < 24) return sex === 'F' ? 'novilla' : 'novillo';
  return sex === 'F' ? 'vaca' : 'toro';
}

export function calcDueDate(serviceDate, gestationDays = GESTATION_DAYS) {
  const d = addDays(serviceDate, gestationDays);
  return d ? toDateISO(d) : null;
}

export function daysUntil(date, refDate = new Date()) {
  const d = daysBetween(refDate, date);
  return d == null ? null : d;
}

export function daysSince(date, refDate = new Date()) {
  return daysBetween(date, refDate);
}

/* ---------------- Leche ---------------- */
export function milkByDate(records = []) {
  const map = new Map();
  for (const r of records || []) {
    const date = r.date || '';
    if (!date) continue;
    const am = Math.max(0, num(r.am, 0));
    const pm = Math.max(0, num(r.pm, 0));
    const cur = map.get(date) || { date, am: 0, pm: 0, total: 0 };
    cur.am += am;
    cur.pm += pm;
    cur.total = cur.am + cur.pm;
    map.set(date, cur);
  }
  return Array.from(map.values()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

export function milkTotals(records = [], { from = null, to = null } = {}) {
  const rows = milkByDate(records).filter((r) => {
    if (from && r.date < from) return false;
    if (to && r.date > to) return false;
    return true;
  });
  const am = sum(rows.map((r) => r.am));
  const pm = sum(rows.map((r) => r.pm));
  const total = am + pm;
  const days = rows.length;
  const best = rows.reduce((bestRow, r) => (!bestRow || r.total > bestRow.total ? r : bestRow), null);
  const activeDays = rows.filter((r) => r.total > 0).length;
  return {
    am,
    pm,
    total,
    days,
    activeDays,
    avgPerDay: activeDays ? total / activeDays : 0,
    bestDay: best ? { date: best.date, total: best.total } : null
  };
}

/** Últimos N días (incluye días sin registro con 0) para graficar. */
export function milkLastDays(records = [], days = 14, refDate = new Date()) {
  const byDate = new Map(milkByDate(records).map((r) => [r.date, r]));
  const labels = [];
  const values = [];
  const ref = parseDate(refDate) || new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - i);
    const iso = toDateISO(d);
    labels.push(`${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`);
    values.push(byDate.get(iso)?.total || 0);
  }
  return { labels, values };
}

/* ---------------- Peso ---------------- */
export function weightSeries(records = []) {
  return [...(records || [])]
    .filter((r) => r && r.date && Number.isFinite(Number(r.kg)) && Number(r.kg) > 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((r) => ({ date: r.date, kg: Number(r.kg) }));
}

export function latestWeight(records = []) {
  const s = weightSeries(records);
  return s.length ? s[s.length - 1] : null;
}

export function weightStats(records = []) {
  const s = weightSeries(records);
  if (!s.length) return { count: 0, first: null, last: null, gain: 0, perDay: 0 };
  const first = s[0];
  const last = s[s.length - 1];
  const days = daysBetween(first.date, last.date) || 0;
  const gain = last.kg - first.kg;
  return {
    count: s.length,
    first,
    last,
    gain,
    perDay: days > 0 ? gain / days : 0,
    days
  };
}

/* ---------------- Salud / retiros ---------------- */
export function healthWithdrawals(animal, refDate = new Date()) {
  let milkUntil = null;
  let meatUntil = null;
  for (const h of animal?.health || []) {
    if (!h.date) continue;
    if (h.withdrawalMilkDays > 0) {
      const end = addDays(h.date, h.withdrawalMilkDays);
      if (end && (!milkUntil || end > milkUntil)) milkUntil = end;
    }
    if (h.withdrawalMeatDays > 0) {
      const end = addDays(h.date, h.withdrawalMeatDays);
      if (end && (!meatUntil || end > meatUntil)) meatUntil = end;
    }
  }
  const ref = parseDate(refDate) || new Date();
  return {
    milkUntil: milkUntil ? toDateISO(milkUntil) : null,
    meatUntil: meatUntil ? toDateISO(meatUntil) : null,
    activeMilk: milkUntil ? milkUntil >= ref : false,
    activeMeat: meatUntil ? meatUntil >= ref : false
  };
}

/* ---------------- Reproducción ---------------- */
export function latestReproduction(animal, type = null) {
  const list = (animal?.reproduction || []).filter((r) => !type || r.type === type);
  return [...list].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null;
}

export function activePregnancy(animal) {
  const events = [...(animal?.reproduction || [])]
    .filter((r) => ['monta', 'inseminacion', 'prenez', 'parto', 'aborto'].includes(r.type) && r.date)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
  let pregnancy = null;
  for (const ev of events) {
    if (ev.type === 'monta' || ev.type === 'inseminacion') {
      pregnancy = { serviceDate: ev.date, dueDate: ev.dueDate || calcDueDate(ev.date), event: ev, confirmed: false };
    } else if (ev.type === 'prenez') {
      const serviceDate = ev.date;
      pregnancy = { serviceDate, dueDate: ev.dueDate || calcDueDate(serviceDate), event: ev, confirmed: true };
    } else if (ev.type === 'parto' || ev.type === 'aborto') {
      pregnancy = null;
    }
  }
  return pregnancy;
}

export function latestCalving(animal) {
  return latestReproduction(animal, 'parto');
}

/* ---------------- Genealogía ---------------- */
export function childrenOf(animals = [], animalId) {
  if (!animalId) return [];
  return animals.filter((a) => a.motherId === animalId || a.fatherId === animalId);
}

export function parentOf(animals = [], id) {
  return id ? animals.find((a) => a.id === id) || null : null;
}

/* ---------------- Estados / etiquetas ---------------- */
export function categoryLabel(id) {
  return CATEGORIES.find((c) => c.id === id)?.label || 'Sin categoría';
}

export function statusLabel(id) {
  return STATUSES.find((s) => s.id === id)?.label || 'Activo';
}

export function statusInfo(id) {
  return STATUSES.find((s) => s.id === id) || STATUSES[0];
}

export function healthTypeInfo(id) {
  return HEALTH_TYPES.find((t) => t.id === id) || HEALTH_TYPES[HEALTH_TYPES.length - 1];
}

export function reproTypeInfo(id) {
  return REPRO_TYPES.find((t) => t.id === id) || { id: 'otro', label: 'Evento', icon: 'info' };
}

export function markTypeLabel(id) {
  return MARK_TYPES.find((m) => m.id === id)?.label || 'Marca';
}

/* ---------------- Validación ---------------- */
export function validateAnimal(animal, { animals = [] } = {}) {
  const errors = [];
  const warnings = [];
  if (!animal) return { errors: ['Animal vacío'], warnings };
  if (!String(animal.name || '').trim() && !String(animal.number || '').trim()) {
    errors.push('Pon al menos un nombre o un número de identificación.');
  }
  if (!['F', 'M'].includes(animal.sex)) errors.push('El sexo debe ser hembra (F) o macho (M).');
  if (!animal.groupId) errors.push('Selecciona un grupo.');
  const birth = parseDate(animal.birthDate);
  if (animal.birthDate && !birth) warnings.push('La fecha de nacimiento no es válida.');
  if (birth && birth > new Date()) warnings.push('La fecha de nacimiento es futura; la edad se mostrará como "aún no nace".');
  if (animal.motherId && animal.motherId === animal.id) errors.push('Un animal no puede ser su propia madre.');
  if (animal.fatherId && animal.fatherId === animal.id) errors.push('Un animal no puede ser su propio padre.');
  if (animal.motherId) {
    const mother = animals.find((a) => a.id === animal.motherId);
    if (mother && mother.sex === 'M') warnings.push('La madre seleccionada está registrada como macho.');
    if (animal.fatherId && animal.motherId === animal.fatherId) warnings.push('Madre y padre son el mismo registro.');
  }
  if (animal.fatherId) {
    const father = animals.find((a) => a.id === animal.fatherId);
    if (father && father.sex === 'F') warnings.push('El padre seleccionado está registrada como hembra.');
  }
  if (animal.status === 'sold' && !animal.sale?.date) warnings.push('Marcaste el animal como vendido; puedes registrar la fecha de venta.');
  if (animal.status === 'dead' && !animal.statusDate) warnings.push('Puedes registrar la fecha de fallecimiento.');
  return { errors, warnings };
}

/* ---------------- Historial / línea de tiempo ---------------- */
export function buildTimeline(animal, animals = []) {
  if (!animal) return [];
  const items = [];
  const push = (date, type, title, text = '', color = 'cyan', iconName = 'info') => {
    if (!date && type !== 'created') return;
    items.push({ date: date || animal.createdAt || '', type, title, text, color, icon: iconName });
  };
  if (animal.birthDate) {
    push(animal.birthDate, 'nacimiento', 'Nacimiento', animal.birthDateEstimated ? 'Fecha estimada' : 'Fecha registrada', 'green', 'baby');
  }
  if (animal.purchase?.date) {
    push(animal.purchase.date, 'compra', 'Compra', [animal.purchase.seller, animal.purchase.price ? `${animal.purchase.price} ${animal.purchase.currency || ''}` : ''].filter(Boolean).join(' · '), 'amber', 'tag');
  }
  for (const p of animal.previousOwners || []) {
    if (p.from || p.to) push(p.from || p.to, 'propietario', `Dueño anterior: ${p.name || 'Sin nombre'}`, p.from || p.to ? `${p.from || '?'} → ${p.to || 'actualidad'}` : '', 'muted', 'user');
  }
  for (const h of animal.health || []) {
    const t = healthTypeInfo(h.type);
    push(h.date, 'salud', `${t.label}${h.product ? `: ${h.product}` : ''}`, [h.dose, h.vet, h.notes].filter(Boolean).join(' · '), 'red', t.icon);
  }
  for (const r of animal.reproduction || []) {
    const t = reproTypeInfo(r.type);
    let extra = r.notes || '';
    if (r.type === 'parto') {
      const calves = (r.calfIds || []).map((id) => animals.find((a) => a.id === id)?.name).filter(Boolean);
      if (calves.length) extra = `Cría: ${calves.join(', ')}${extra ? ` · ${extra}` : ''}`;
    } else if (r.dueDate) {
      extra = `Fecha probable: ${r.dueDate}${extra ? ` · ${extra}` : ''}`;
    } else if (r.bullExternal && !r.bullId) {
      extra = `Toro: ${r.bullExternal}${extra ? ` · ${extra}` : ''}`;
    }
    push(r.date, 'reproduccion', t.label, extra, 'violet', t.icon);
  }
  for (const w of animal.weights || []) {
    push(w.date, 'peso', `Peso: ${w.kg} kg`, w.notes || '', 'cyan', 'scale');
  }
  for (const e of animal.manualEvents || []) {
    push(e.date, 'evento', e.title || 'Evento', e.notes || '', 'amber', 'book');
  }
  if (animal.status && animal.status !== 'active') {
    push(animal.statusDate || animal.updatedAt, 'estado', `Estado: ${statusLabel(animal.status)}`, animal.statusNotes || '', 'red', 'alert');
  }
  return items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/* ---------------- Alertas ---------------- */
export function buildAlerts({ animals = [], settings = {}, refDate = new Date() } = {}) {
  const alerts = [];
  const ref = parseDate(refDate) || new Date();
  const refISO = toDateISO(ref);
  const add = (a) => alerts.push({ id: a.id || uid('alt'), severity: 'info', ...a });

  for (const animal of animals) {
    if (animal.status !== 'active') continue;
    const name = animal.name || `N.º ${animal.number}` || 'Sin nombre';

    // Preñez activa y parto próximo
    const preg = activePregnancy(animal);
    if (preg && preg.dueDate) {
      const days = daysUntil(preg.dueDate, ref);
      if (days != null && days <= 35) {
        add({
          id: `parto-${animal.id}`,
          type: 'parto',
          severity: days < 0 ? 'urgent' : days <= 14 ? 'warn' : 'info',
          title: days < 0 ? `Parto vencido: ${name}` : `Parto próximo: ${name}`,
          text: days < 0 ? `La fecha probable fue hace ${Math.abs(days)} días (${preg.dueDate}).` : `Fecha probable: ${preg.dueDate} (en ${days} día${days === 1 ? '' : 's'}).`,
          date: preg.dueDate,
          animalId: animal.id,
          icon: 'baby',
          action: `#/animal/${animal.id}?tab=reproduccion`
        });
      }
    }

    // Secado recomendado (~60 días antes del parto o 305 días de lactancia)
    if (animal.milk?.lactationStart && !animal.milk?.dryOffDate) {
      let dryISO = null;
      if (preg?.dueDate) {
        const d = addDays(preg.dueDate, -60);
        if (d) dryISO = toDateISO(d);
      }
      if (!dryISO) {
        const d = addDays(animal.milk.lactationStart, 305);
        if (d) dryISO = toDateISO(d);
      }
      if (dryISO && dryISO <= refISO) {
        const days = daysSince(dryISO, ref);
        add({
          id: `secado-${animal.id}`, type: 'secado', severity: days > 15 ? 'warn' : 'info',
          title: `Secado pendiente: ${name}`,
          text: `Lactancia desde ${animal.milk.lactationStart}. Fecha sugerida de secado: ${dryISO}.`,
          date: dryISO, animalId: animal.id, icon: 'milk', action: `#/animal/${animal.id}?tab=leche`
        });
      }
    }

    // Retiros activos
    const w = healthWithdrawals(animal, ref);
    if (w.activeMilk) {
      add({
        id: `retiro-leche-${animal.id}`, type: 'retiro', severity: 'urgent',
        title: `Leche en retiro: ${name}`,
        text: `No usar la leche hasta ${w.milkUntil}.`,
        date: w.milkUntil, animalId: animal.id, icon: 'alert', action: `#/animal/${animal.id}?tab=salud`
      });
    }
    if (w.activeMeat) {
      add({
        id: `retiro-carne-${animal.id}`, type: 'retiro', severity: 'warn',
        title: `Carne en retiro: ${name}`,
        text: `No destinar a consumo hasta ${w.meatUntil}.`,
        date: w.meatUntil, animalId: animal.id, icon: 'alert', action: `#/animal/${animal.id}?tab=salud`
      });
    }

    // Próximas vacunas / controles
    for (const h of animal.health || []) {
      if (!h.nextDate) continue;
      const days = daysUntil(h.nextDate, ref);
      if (days != null && days <= 30) {
        add({
          id: `salud-${animal.id}-${h.id}`, type: 'vacuna', severity: days < 0 ? 'urgent' : days <= 7 ? 'warn' : 'info',
          title: days < 0 ? `Control vencido: ${name}` : `Control próximo: ${name}`,
          text: `${h.product || healthTypeInfo(h.type).label} · ${h.nextDate}${days < 0 ? ` (hace ${Math.abs(days)} días)` : ` (en ${days} días)`}.`,
          date: h.nextDate, animalId: animal.id, icon: 'syringe', action: `#/animal/${animal.id}?tab=salud`
        });
      }
    }

    // Faltan datos clave
    if (!animal.birthDate) {
      add({
        id: `sin-fecha-${animal.id}`, type: 'datos', severity: 'info',
        title: `Falta fecha de nacimiento: ${name}`,
        text: 'Agrega la fecha para calcular la edad automáticamente.',
        date: '', animalId: animal.id, icon: 'calendar', action: `#/animal/${animal.id}?tab=ficha`
      });
    }
  }

  // Recordatorio de respaldo manual
  const daysSinceBackup = settings.lastBackupAt ? daysSince(settings.lastBackupAt, ref) : null;
  const limit = Number(settings.backupReminderDays) || 7;
  if (!settings.lastBackupAt || (daysSinceBackup != null && daysSinceBackup >= limit)) {
    add({
      id: 'respaldo',
      type: 'respaldo',
      severity: settings.lastBackupAt ? 'warn' : 'urgent',
      title: 'Copia de seguridad pendiente',
      text: settings.lastBackupAt ? `Última copia hace ${daysSinceBackup} días. Recuerda exportar tu archivo manualmente.` : 'Todavía no has exportado ninguna copia. Tus datos viven solo en este dispositivo.',
      date: settings.lastBackupAt || '', icon: 'backup', action: '#/backup'
    });
  }

  const order = { urgent: 0, warn: 1, info: 2 };
  return alerts.sort((a, b) => (order[a.severity] - order[b.severity]) || String(a.date || '9999').localeCompare(String(b.date || '9999')));
}

/* ---------------- Estadísticas ---------------- */
export function farmStats(animals = []) {
  const active = animals.filter((a) => a.status === 'active');
  const females = active.filter((a) => a.sex === 'F');
  const males = active.filter((a) => a.sex === 'M');
  const calves = active.filter((a) => ['ternera', 'ternero'].includes(a.category));
  const totalMilk = sum(animals.map((a) => milkTotals(a.milk?.records || []).total));
  return {
    total: animals.length,
    active: active.length,
    females: females.length,
    males: males.length,
    calves: calves.length,
    milkTotal: totalMilk
  };
}

/* ---------------- Datos de ejemplo ---------------- */
export function demoData() {
  const groups = defaultGroups();
  const g = DEFAULT_GROUP_IDS;
  const today = new Date();
  const iso = (offsetDays) => toDateISO(addDays(today, offsetDays));
  const birth = (years, months, extraDays = 0) => {
    const d = new Date(today.getFullYear() - years, today.getMonth() - months, today.getDate() + extraDays);
    return toDateISO(d);
  };
  const milkRecords = (startOffset, days, base) => {
    const out = [];
    for (let i = startOffset; i > startOffset - days; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      const wobble = Math.sin(i * 1.7) * base * 0.12 + (i % 3) * 0.2;
      const total = Math.max(2, base + wobble);
      out.push({ id: uid('mlk'), date: toDateISO(d), am: +(total * 0.55).toFixed(1), pm: +(total * 0.45).toFixed(1), notes: '' });
    }
    return out;
  };

  const animals = [
    createAnimal({
      id: 'ani_florinda', groupId: g.lecheria, name: 'Florinda', number: '001', tag: 'AR-001',
      breed: 'Holstein', sex: 'F', category: 'vaca', color: 'Blanco y negro',
      birthDate: birth(4, 7, -5), owner: 'Sebastián', status: 'active',
      marks: [{ type: 'arete', value: 'AR-001', notes: 'Arete amarillo oreja derecha' }, { type: 'hierro', value: 'F', notes: 'Marca en cuarto trasero' }],
      notes: 'Vaca líder del ordeño. Muy mansa.',
      milk: { lactationStart: iso(-120), dryOffDate: '', records: milkRecords(0, 14, 24) },
      weights: [{ date: iso(-120), kg: 520, notes: 'Al inicio de lactancia' }, { date: iso(-60), kg: 538, notes: '' }, { date: iso(-5), kg: 545, notes: '' }],
      health: [{ id: uid('hlt'), date: iso(-90), type: 'vacuna', product: 'Aftosa', dose: '2 ml', vet: 'Dra. Gómez', withdrawalMilkDays: 0, withdrawalMeatDays: 0, nextDate: iso(25), notes: 'Refuerzo anual' }, { id: uid('hlt'), date: iso(-40), type: 'desparasitacion', product: 'Ivermectina', dose: '10 ml', vet: '', withdrawalMilkDays: 0, withdrawalMeatDays: 28, nextDate: '', notes: '' }],
      reproduction: [{ id: uid('rep'), date: iso(-100), type: 'inseminacion', bullExternal: 'Toro Holstein #77', result: 'Preñada', dueDate: calcDueDate(iso(-100)), notes: 'Inseminación artificial' }],
      purchase: { date: birth(4, 7, -5), price: '', seller: 'Finca La Esperanza', notes: '' }
    }),
    createAnimal({
      id: 'ani_luna', groupId: g.lecheria, name: 'Luna', number: '002', tag: 'AR-002',
      breed: 'Jersey', sex: 'F', category: 'vaca', color: 'Café claro',
      birthDate: birth(3, 2, 0), owner: 'Sebastián', status: 'active',
      motherId: 'ani_florinda',
      marks: [{ type: 'arete', value: 'AR-002', notes: 'Arete naranja' }],
      milk: { lactationStart: iso(-60), dryOffDate: '', records: milkRecords(0, 10, 17) },
      weights: [{ date: iso(-60), kg: 410, notes: '' }, { date: iso(-3), kg: 425, notes: '' }],
      health: [],
      reproduction: []
    }),
    createAnimal({
      id: 'ani_trueno', groupId: g.lecheria, name: 'Trueno', number: 'T-01', tag: 'AR-T01',
      breed: 'Brahman', sex: 'M', category: 'toro', color: 'Gris',
      birthDate: birth(5, 4, 0), owner: 'Sebastián', status: 'active',
      marks: [{ type: 'hierro', value: 'T', notes: 'Marca en paleta derecha' }],
      notes: 'Toro reproductor principal de lechería.',
      weights: [{ date: iso(-150), kg: 780, notes: '' }, { date: iso(-10), kg: 805, notes: '' }]
    }),
    createAnimal({
      id: 'ani_margarita', groupId: g.cria, name: 'Margarita', number: '003', tag: 'AR-003',
      breed: 'Holstein', sex: 'F', category: 'ternera', color: 'Blanco y negro',
      birthDate: birth(0, 5, -2), owner: 'Sebastián', status: 'active',
      motherId: 'ani_florinda', fatherId: 'ani_trueno',
      marks: [{ type: 'arete', value: 'AR-003', notes: '' }],
      weights: [{ date: iso(-150), kg: 38, notes: 'Nacimiento' }, { date: iso(-90), kg: 72, notes: '' }, { date: iso(-10), kg: 118, notes: '' }],
      notes: 'Ternera en crecimiento. Actualizar peso cada mes.'
    }),
    createAnimal({
      id: 'ani_roble', groupId: g.toros, name: 'Roble', number: 'T-02', tag: 'AR-T02',
      breed: 'Angus', sex: 'M', category: 'toro', color: 'Negro',
      birthDate: birth(2, 10, 0), owner: 'Sebastián', status: 'active',
      weights: [{ date: iso(-30), kg: 610, notes: '' }]
    }),
    createAnimal({
      id: 'ani_canela', groupId: g.engorde, name: 'Canela', number: '004', tag: 'AR-004',
      breed: 'Mestizo', sex: 'M', category: 'novillo', color: 'Café',
      birthDate: birth(1, 6, 0), owner: 'Sebastián', status: 'active',
      motherId: 'ani_luna',
      weights: [{ date: iso(-90), kg: 210, notes: '' }, { date: iso(-30), kg: 265, notes: '' }]
    })
  ];

  return {
    settings: { ...defaultSettings(), farmName: 'Finca Florinda', owner: 'Sebastián' },
    groups,
    animals,
    media: []
  };
}
