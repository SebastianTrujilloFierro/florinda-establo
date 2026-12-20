// Florinda · Establo — piezas compartidas entre vistas

import { html, raw, icon, esc } from '../ui.js';
import { categoryLabel, statusInfo, calculateAge, milkTotals, healthWithdrawals, activePregnancy, daysUntil, latestWeight } from '../model.js';
import { mediaUrl } from '../media.js';

export function groupMap(state) {
  return new Map((state.groups || []).map((g) => [g.id, g]));
}

export function mediaMap(state) {
  return new Map((state.media || []).map((m) => [m.id, m]));
}

export function coverFor(animal, state) {
  const map = mediaMap(state);
  let media = animal.coverMediaId ? map.get(animal.coverMediaId) : null;
  if (!media) media = (state.media || []).find((m) => m.animalId === animal.id && m.type === 'photo') || null;
  if (!media) return null;
  return { media, url: media.thumb || (media.blob ? mediaUrl(media) : '') };
}

export function groupPill(group) {
  if (!group) return html`<span class="chip chip-muted">Sin grupo</span>`;
  return html`<span class="chip" style="border-color:${esc(group.color)}55;color:${esc(group.color)};background:${esc(group.color)}14">${esc(group.name)}</span>`;
}

export function statusChip(animal) {
  const st = statusInfo(animal.status);
  if (!st || st.id === 'active') return '';
  const cls = st.color === 'green' ? 'chip-green' : st.color === 'amber' ? 'chip-amber' : st.color === 'red' ? 'chip-red' : 'chip-violet';
  return html`<span class="chip ${raw(cls)}">${st.label}</span>`;
}

export function animalCard(animal, state, { search = '' } = {}) {
  const gm = groupMap(state);
  const group = gm.get(animal.groupId);
  const cover = coverFor(animal, state);
  const age = calculateAge(animal.birthDate);
  const st = statusInfo(animal.status);
  const isBull = animal.sex === 'M' && ['toro', 'novillo', 'buey'].includes(animal.category);
  const milkRecs = animal.milk?.records || [];
  const milk7 = (() => {
    if (!milkRecs.length) return null;
    const t = milkTotals(milkRecs);
    return t.avgPerDay ? t.avgPerDay : null;
  })();
  const withdrawals = healthWithdrawals(animal);
  const preg = activePregnancy(animal);
  const dueDays = preg?.dueDate ? daysUntil(preg.dueDate) : null;

  return html`
    <a class="animal-card status-${raw(animal.status || 'active')} ${raw(isBull ? 'is-bull' : '')}" href="#/animal/${raw(animal.id)}" data-search="${raw(search)}" aria-label="${animal.name || 'Animal'} ${animal.number || ''}">
      <div class="animal-photo">
        ${cover
          ? html`<img src="${raw(cover.url)}" alt="${animal.name || 'Foto de ' + animal.number || 'animal'}" loading="lazy" decoding="async">`
          : html`<div class="animal-photo-empty">${icon('cow')}<span>SIN FOTO</span></div>`}
        ${animal.number ? html`<div class="animal-number">N.º ${animal.number}</div>` : ''}
        <div class="animal-status">${statusChip(animal)}</div>
      </div>
      <div class="animal-body">
        <div class="animal-name">${animal.name || 'Sin nombre'}</div>
        <div class="animal-meta">
          <span class="chip chip-cyan">${raw(categoryLabel(animal.category))}</span>
          ${age ? html`<span title="${age.label}">${age.shortLabel}</span>` : html`<span>Sin fecha</span>`}
        </div>
        <div class="animal-chips">
          ${groupPill(group)}
          ${animal.sex === 'M' ? html`<span class="chip chip-violet">Macho</span>` : ''}
          ${milk7 ? html`<span class="chip chip-amber" title="Promedio diario de leche">${icon('milk')}${esc(milk7.toFixed(1))} L/d</span>` : ''}
          ${dueDays != null && dueDays <= 60 ? html`<span class="chip ${dueDays <= 14 || dueDays < 0 ? 'chip-red' : 'chip-amber'}" title="Parto probable ${preg.dueDate}">${icon('baby')}${dueDays < 0 ? 'Parto vencido' : `Parto en ${dueDays} d`}</span>` : ''}
          ${withdrawals.activeMilk ? html`<span class="chip chip-red" title="Leche en retiro hasta ${withdrawals.milkUntil}">${icon('alert')}Retiro leche</span>` : ''}
          ${animal.owner ? html`<span class="chip chip-muted">${animal.owner}</span>` : ''}
        </div>
      </div>
    </a>`;
}

export function animalPicker(animals, { name = 'animalId', selected = '', excludeId = '', sex = '', placeholder = 'Selecciona…', allowEmpty = false } = {}) {
  const list = (animals || [])
    .filter((a) => a.id !== excludeId && (!sex || a.sex === sex))
    .sort((a, b) => String(a.name || a.number).localeCompare(String(b.name || b.number), 'es', { numeric: true }));
  return html`
    <select class="select" name="${name}" id="${name}">
      ${allowEmpty ? html`<option value="">${placeholder}</option>` : ''}
      ${list.map((a) => html`
        <option value="${a.id}" ${raw(a.id === selected ? 'selected' : '')}>
          ${a.name || 'Sin nombre'}${a.number ? ` · N.º ${a.number}` : ''}${a.sex === 'M' ? ' (macho)' : ' (hembra)'}
        </option>`)}
    </select>`;
}

export function groupOptions(groups, selected = '', allowEmpty = false, placeholder = 'Sin grupo') {
  return html`
    <select class="select" name="groupId" id="groupId">
      ${allowEmpty ? html`<option value="">${placeholder}</option>` : ''}
      ${(groups || []).map((g) => html`<option value="${g.id}" ${raw(g.id === selected ? 'selected' : '')}>${g.name}</option>`)}
    </select>`;
}

export function emptyAnimalHint() {
  return html`
    <div class="empty">
      <div class="empty-icon">${icon('cow')}</div>
      <div class="empty-title">Todavía no hay animales</div>
      <div class="empty-text">Agrega tu primer animal o carga los datos de ejemplo para ver cómo funciona Florinda.</div>
    </div>`;
}

export function statCard({ label, value, hint = '', iconName = 'cow', tone = '', small = '' }) {
  return html`
    <div class="stat ${raw(tone)}">
      <div class="stat-icon">${icon(iconName)}</div>
      <div>
        <div class="stat-label">${label}</div>
        <div class="stat-value">${value}${small ? html`<small>${small}</small>` : ''}</div>
        ${hint ? html`<div class="stat-hint">${hint}</div>` : ''}
      </div>
    </div>`;
}

export function latestWeightChip(animal) {
  const lw = latestWeight(animal.weights || []);
  if (!lw) return '';
  return html`<span class="chip chip-muted" title="Último peso">${icon('scale')}${lw.kg} kg</span>`;
}
