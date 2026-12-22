// Florinda · Establo — ficha completa del animal con pestañas

import * as db from '../db.js';
import {
  categoryLabel, statusInfo, calculateAge, formatAge, markTypeLabel, markPlaceLabel, sortMarks,
  healthTypeInfo, milkTotals, latestWeight, weightStats, healthWithdrawals, activePregnancy,
  latestCalving, childrenOf, parentOf, buildTimeline
} from '../model.js';
import {
  html, raw, icon, toast, confirmDialog, openModal, fmtDate, todayInput, fmtBytes
} from '../ui.js';
import { uid } from '../utils.js';
import { mediaUrl, saveMediaFile } from '../media.js';
import { groupMap, groupPill, statusChip, coverFor } from './shared.js';
import { openAnimalForm } from './animals.js';
import * as milkView from './milk.js';
import * as weightsView from './weights.js';
import * as healthView from './health.js';
import * as reproView from './reproduction.js';
import * as genealogyView from './genealogy.js';

const TABS = [
  { id: 'ficha', label: 'Resumen', icon: 'file' },
  { id: 'genealogia', label: 'Familia', icon: 'dna' },
  { id: 'leche', label: 'Leche', icon: 'milk' },
  { id: 'peso', label: 'Peso', icon: 'scale' },
  { id: 'salud', label: 'Salud', icon: 'heart' },
  { id: 'reproduccion', label: 'Reproducción', icon: 'baby' },
  { id: 'historial', label: 'Historial', icon: 'book' },
  { id: 'medios', label: 'Medios', icon: 'camera' }
];

const TL_TYPE_LABEL = {
  nacimiento: 'Nacimiento', compra: 'Compra', propietario: 'Dueño anterior', salud: 'Salud',
  reproduccion: 'Reproducción', peso: 'Peso', evento: 'Evento', estado: 'Estado', leche: 'Leche', creado: 'Registro'
};

function tabHref(id, tab) {
  return `#/animal/${id}?tab=${tab}`;
}

function kv(k, v) {
  return html`<div class="kv"><span class="k">${k}</span><span class="v">${v || '—'}</span></div>`;
}

function mediaThumb(media) {
  if (media.type !== 'video' && media.thumb) {
    return html`<img src="${raw(media.thumb)}" alt="${media.caption || media.name || 'Foto'}" loading="lazy" decoding="async">`;
  }
  const url = mediaUrl(media);
  if (!url) return html`<div class="animal-photo-empty">${icon(media.type === 'video' ? 'video' : 'camera')}</div>`;
  if (media.type === 'video') {
    return html`<video src="${raw(url)}" preload="metadata" poster="${raw(media.thumb || '')}" muted playsinline></video>`;
  }
  return html`<img src="${raw(url)}" alt="${media.caption || media.name || 'Foto'}" loading="lazy" decoding="async">`;
}

/* ---------------- Pestaña Ficha ---------------- */
function fichaTab(animal, state) {
  const gm = groupMap(state);
  const group = gm.get(animal.groupId);
  const age = calculateAge(animal.birthDate);
  const lw = latestWeight(animal.weights || []);
  const ws = weightStats(animal.weights || []);
  const milk = milkTotals(animal.milk?.records || []);
  const w = healthWithdrawals(animal);
  const preg = activePregnancy(animal);
  const calving = latestCalving(animal);
  const lastHealth = [...(animal.health || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  const mother = parentOf(state.animals, animal.motherId);
  const father = parentOf(state.animals, animal.fatherId);
  const kids = childrenOf(state.animals, animal.id);
  const mediaList = (state.media || []).filter((m) => m.animalId === animal.id);
  const photos = mediaList.filter((m) => m.type === 'photo');
  const coverId = animal.coverMediaId || photos[0]?.id || '';
  const preview = [...mediaList].sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 4);

  const markGroups = [];
  for (const m of sortMarks(animal.marks || [])) {
    let g = markGroups.find((x) => x.place === (m.place || ''));
    if (!g) { g = { place: m.place || '', items: [] }; markGroups.push(g); }
    g.items.push(m);
  }

  const purchase = animal.purchase || {};
  const purchaseText = [purchase.date ? fmtDate(purchase.date) : '', purchase.seller, purchase.price ? `${purchase.price} ${purchase.currency || state.settings?.currency || ''}` : ''].filter(Boolean).join(' · ');

  let reproValue = 'Sin registro';
  let reproHint = 'Registra montas, preñez y partos';
  if (preg) {
    reproValue = 'Preñada';
    reproHint = preg.dueDate ? `Parto probable: ${fmtDate(preg.dueDate)}` : 'Preñez activa';
  } else if (calving) {
    reproValue = 'Último parto';
    reproHint = fmtDate(calving.date);
  }

  return html`
    <div class="stat-grid" style="margin-bottom:16px">
      <div class="stat"><div class="stat-icon">${icon('calendar')}</div><div><div class="stat-label">Edad automática</div><div class="stat-value">${age && !age.future ? age.shortLabel : '—'}</div><div class="stat-hint">${animal.birthDate ? `${age ? age.label : ''} · nace ${fmtDate(animal.birthDate)}` : 'Agrega la fecha de nacimiento'}</div></div></div>
      <div class="stat amber"><div class="stat-icon">${icon('scale')}</div><div><div class="stat-label">Último peso</div><div class="stat-value">${lw ? html`${lw.kg}<small>kg</small>` : '—'}</div><div class="stat-hint">${ws.count ? `${ws.count} pesaje${ws.count === 1 ? '' : 's'}${ws.days ? ` · ${ws.gain >= 0 ? '+' : ''}${ws.gain.toFixed(1)} kg (${ws.perDay >= 0 ? '+' : ''}${ws.perDay.toFixed(2)} kg/día)` : ''}` : 'Sin pesajes'}</div></div></div>
      <div class="stat green"><div class="stat-icon">${icon('milk')}</div><div><div class="stat-label">Leche acumulada</div><div class="stat-value">${milk.total ? html`${milk.total.toFixed(1)}<small>L</small>` : '—'}</div><div class="stat-hint">${milk.total ? `${milk.avgPerDay.toFixed(1)} L/día en ${milk.activeDays} día${milk.activeDays === 1 ? '' : 's'}` : 'Sin ordeños registrados'}</div></div></div>
      <div class="stat violet"><div class="stat-icon">${icon('baby')}</div><div><div class="stat-label">Reproducción</div><div class="stat-value" style="font-size:19px">${reproValue}</div><div class="stat-hint">${reproHint}</div></div></div>
    </div>

    ${(w.activeMilk || w.activeMeat) ? html`
      <div class="callout danger" style="margin-bottom:14px">
        ${icon('alert')}
        <div>
          <b>Retiros activos:</b>
          ${w.activeMilk ? ` leche hasta ${fmtDate(w.milkUntil)}.` : ''}
          ${w.activeMeat ? ` carne hasta ${fmtDate(w.meatUntil)}.` : ''}
        </div>
      </div>` : ''}

    <div class="split">
      <div>
        <div class="panel" style="margin-bottom:14px">
          <div class="panel-head"><h3>Identificación</h3><button type="button" class="btn btn-sm btn-ghost" style="margin-left:auto" id="edit-from-ficha">${icon('edit')}Editar</button></div>
          <div class="panel-body">
            <div class="kv-grid">
              ${kv('Nombre', animal.name || 'Sin nombre')}
              ${kv('Numeración', animal.number ? `N.º ${animal.number}` : '—')}
              ${kv('Arete', animal.tag)}
              ${kv('Raza', animal.breed)}
              ${kv('Sexo', animal.sex === 'M' ? 'Macho' : 'Hembra')}
              ${kv('Categoría', categoryLabel(animal.category))}
              ${kv('Color / pelaje', animal.color)}
              ${kv('Cuernos', animal.hornStatus || '—')}
              ${kv('Grupo', group ? group.name : 'Sin grupo')}
              ${kv('Dueño actual', animal.owner)}
              ${kv('Estado', statusInfo(animal.status).label)}
              ${kv('Fecha de nacimiento', animal.birthDate ? `${fmtDate(animal.birthDate)}${animal.birthDateEstimated ? ' (estimada)' : ''}` : '—')}
              ${kv('Edad', animal.birthDate ? formatAge(animal.birthDate) : '—')}
              ${kv('Compra', purchaseText)}
            </div>
          </div>
        </div>

        <div class="panel" style="margin-bottom:14px">
          <div class="panel-head"><h3>Dueños anteriores <span class="muted">(${(animal.previousOwners || []).length})</span></h3></div>
          <div class="panel-body">
            ${(animal.previousOwners || []).length ? html`
              <div class="table-wrap">
                <table class="table">
                  <thead><tr><th>Dueño</th><th>Desde</th><th>Hasta</th><th>Notas</th></tr></thead>
                  <tbody>
                    ${animal.previousOwners.map((p) => html`
                      <tr>
                        <td><b>${p.name || 'Sin nombre'}</b></td>
                        <td>${p.from ? fmtDate(p.from) : '—'}</td>
                        <td>${p.to ? fmtDate(p.to) : '—'}</td>
                        <td class="muted">${p.notes || '—'}</td>
                      </tr>`)}
                  </tbody>
                </table>
              </div>` : html`<div class="note">Sin dueños anteriores registrados.</div>`}
          </div>
        </div>

        <div class="panel" style="margin-bottom:14px">
          <div class="panel-head"><h3>Marcas y señas <span class="muted">(${(animal.marks || []).length})</span></h3></div>
          <div class="panel-body">
            ${(animal.marks || []).length ? html`
              ${markGroups.map((g) => html`
                <div class="mark-place-block">
                  <div class="mark-place-title">${icon('pin')}<span>${markPlaceLabel(g.place)}</span><span class="muted">(${g.items.length})</span></div>
                  <div class="mark-list">
                    ${g.items.map((m) => html`
                      <div class="mark-card">
                        <div class="mark-card-head">
                          <span class="chip chip-cyan">${markTypeLabel(m.type)}</span>
                          <b>${m.value || 'Sin descripción'}</b>
                        </div>
                        ${m.notes ? html`<div class="muted">${m.notes}</div>` : ''}
                        ${m.drawing ? html`<button type="button" class="mark-drawing-btn" data-zoom-mark="${m.id}" title="Toca para ampliar el dibujo" aria-label="Ampliar dibujo de la marca ${m.value || ''}"><img class="mark-drawing" src="${raw(m.drawing)}" alt="Dibujo de la marca ${m.value || ''}" loading="lazy" decoding="async"><span class="mark-zoom-hint">${icon('search')}Ampliar</span></button>` : ''}
                      </div>`)}
                  </div>
                </div>`)}
              ` : html`<div class="note">Sin marcas registradas. Puedes añadirlas editando el animal (arete, hierro, tatuaje, señal…).</div>`}
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>Notas generales</h3></div>
          <div class="panel-body">
            ${animal.notes ? html`<p class="note" style="white-space:pre-wrap;margin:0;color:var(--text-2)">${animal.notes}</p>` : html`<div class="note">Sin notas.</div>`}
          </div>
        </div>
      </div>

      <div>
        <div class="panel" style="margin-bottom:14px">
          <div class="panel-head">
            <h3>Fotos y videos <span class="muted">(${mediaList.length})</span></h3>
            <a class="btn btn-sm btn-ghost" style="margin-left:auto" href="${raw(tabHref(animal.id, 'medios'))}">${icon('camera')}Administrar</a>
          </div>
          <div class="panel-body">
            ${preview.length ? html`
              <div class="media-grid">
                ${preview.map((m) => html`
                  <div class="media-item ${raw(m.id === coverId ? 'is-cover' : '')}">
                    ${raw(mediaThumb(m))}
                    ${m.id === coverId ? html`<span class="media-cover-tag">PORTADA</span>` : ''}
                    <span class="media-tag">${m.type === 'video' ? 'VIDEO' : 'FOTO'}</span>
                  </div>`)}
              </div>
              <div class="help" style="margin-top:8px">${photos.length} foto${photos.length === 1 ? '' : 's'} · ${mediaList.length - photos.length} video${mediaList.length - photos.length === 1 ? '' : 's'}</div>
            ` : html`
              <div class="note">Este animal aún no tiene fotos ni videos.</div>
              <a class="btn btn-ghost btn-sm" style="margin-top:8px" href="${raw(tabHref(animal.id, 'medios'))}">${icon('upload')}Agregar foto o video</a>`}
          </div>
        </div>

        <div class="panel" style="margin-bottom:14px">
          <div class="panel-head">
            <h3>Familia</h3>
            <a class="btn btn-sm btn-ghost" style="margin-left:auto" href="${raw(tabHref(animal.id, 'genealogia'))}">${icon('dna')}Ver árbol</a>
          </div>
          <div class="panel-body">
            <div class="kv-grid">
              ${kv('Madre', mother ? `${mother.name || 'Sin nombre'}${mother.number ? ` · N.º ${mother.number}` : ''}` : (animal.externalMother || 'Desconocida'))}
              ${kv('Padre', father ? `${father.name || 'Sin nombre'}${father.number ? ` · N.º ${father.number}` : ''}` : (animal.externalFather || 'Desconocido'))}
              ${kv('Hijos registrados', String(kids.length))}
            </div>
            ${kids.length ? html`
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:10px">
                ${kids.map((k) => html`<a class="chip chip-cyan" href="#/animal/${raw(k.id)}">${k.name || (k.number ? `N.º ${k.number}` : 'Sin nombre')}</a>`)}
              </div>` : ''}
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h3>Salud</h3>
            <a class="btn btn-sm btn-ghost" style="margin-left:auto" href="${raw(tabHref(animal.id, 'salud'))}">${icon('heart')}Ver todo</a>
          </div>
          <div class="panel-body">
            <div class="kv-grid">
              ${kv('Retiro de leche', w.milkUntil ? (w.activeMilk ? `Activo hasta ${fmtDate(w.milkUntil)}` : `Terminó ${fmtDate(w.milkUntil)}`) : 'No aplica')}
              ${kv('Retiro de carne', w.meatUntil ? (w.activeMeat ? `Activo hasta ${fmtDate(w.meatUntil)}` : `Terminó ${fmtDate(w.meatUntil)}`) : 'No aplica')}
              ${kv('Último tratamiento', lastHealth ? `${healthTypeInfo(lastHealth.type).label}${lastHealth.product ? `: ${lastHealth.product}` : ''}` : 'Sin registros')}
              ${kv('Fecha', lastHealth ? fmtDate(lastHealth.date) : '—')}
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

/* ---------------- Pestaña Historial ---------------- */
function timelineTab(animal, state) {
  const items = buildTimeline(animal, state.animals);
  // Sumar ordeños al historial
  for (const r of animal.milk?.records || []) {
    const total = (Number(r.am) || 0) + (Number(r.pm) || 0);
    if (total > 0) {
      items.push({
        date: r.date, type: 'leche', title: `Ordeño: ${total.toFixed(1)} L`,
        text: `Mañana ${Number(r.am || 0).toFixed(1)} L · Tarde ${Number(r.pm || 0).toFixed(1)} L${r.notes ? ` · ${r.notes}` : ''}`,
        color: 'amber', icon: 'milk'
      });
    }
  }
  items.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));

  const types = ['all', ...new Set(items.map((i) => i.type))];
  const manual = [...(animal.manualEvents || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  return html`
    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Historial completo <span class="muted">(${items.length} eventos)</span></h3></div>
      <div class="panel-body">
        <div class="pills" id="tl-filters" style="margin-bottom:14px">
          <button type="button" class="pill active" data-tl-type="all">Todo (${items.length})</button>
          ${types.filter((t) => t !== 'all').map((t) => html`
            <button type="button" class="pill" data-tl-type="${raw(t)}">${TL_TYPE_LABEL[t] || t} (${items.filter((i) => i.type === t).length})</button>`)}
        </div>
        ${items.length ? html`
          <div class="timeline" id="tl-list">
            ${items.map((it) => html`
              <div class="timeline-item" data-type="${raw(it.type)}">
                <div class="timeline-date">${it.date ? fmtDate(it.date) : '—'}</div>
                <div class="timeline-mid"><span class="timeline-dot ${raw(it.color && it.color !== 'cyan' && it.color !== 'muted' ? it.color : '')}"></span></div>
                <div class="timeline-body">
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                    <h4>${it.title}</h4>
                    <span class="chip chip-muted" style="margin-left:auto">${TL_TYPE_LABEL[it.type] || it.type}</span>
                  </div>
                  ${it.text ? html`<p>${it.text}</p>` : ''}
                </div>
              </div>`)}
          </div>
          <div class="note hidden" id="tl-empty">No hay eventos de ese tipo.</div>
        ` : html`<div class="note">Todavía no hay eventos en el historial.</div>`}
      </div>
    </div>

    <div class="split">
      <div class="panel">
        <div class="panel-head"><h3>Agregar evento manual</h3></div>
        <div class="panel-body">
          <form class="form-grid" id="event-form">
            <div class="field"><label for="e-date">Fecha</label><input class="input" id="e-date" type="date" value="${todayInput()}" required></div>
            <div class="field"><label for="e-title">Título</label><input class="input" id="e-title" maxlength="80" placeholder="Ej.: Vacunación aftosa, traslado de potrero…" required></div>
            <div class="field full"><label for="e-notes">Notas</label><input class="input" id="e-notes" maxlength="200" placeholder="Opcional"></div>
            <div class="field full"><button type="submit" class="btn btn-primary">${icon('plus')}Guardar evento</button></div>
          </form>
        </div>
      </div>
      <div class="panel">
        <div class="panel-head"><h3>Eventos manuales <span class="muted">(${manual.length})</span></h3></div>
        <div class="panel-body">
          ${manual.length ? html`
            <ul class="list-clean">
              ${manual.map((e) => html`
                <li>
                  <div style="min-width:0;flex:1">
                    <b>${e.title || 'Evento'}</b>
                    <div class="muted" style="font-size:11.5px">${fmtDate(e.date)}${e.notes ? ` · ${e.notes}` : ''}</div>
                  </div>
                  <button type="button" class="btn btn-sm btn-icon btn-danger" data-del-event="${raw(e.id)}" title="Eliminar">${icon('trash')}</button>
                </li>`)}
            </ul>` : html`<div class="note">Los eventos manuales aparecen aquí y también en el historial.</div>`}
        </div>
      </div>
    </div>`;
}

/* ---------------- Pestaña Medios ---------------- */
function mediosTab(animal, state) {
  const mediaList = (state.media || []).filter((m) => m.animalId === animal.id)
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const photos = mediaList.filter((m) => m.type === 'photo');
  const coverId = animal.coverMediaId || photos[0]?.id || '';
  const totalBytes = mediaList.reduce((s, m) => s + (Number(m.size) || 0), 0);

  return html`
    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head">
        <h3>Fotos y videos <span class="muted">(${mediaList.length})</span></h3>
        <span class="muted" style="margin-left:auto;font-size:12px">${fmtBytes(totalBytes)}</span>
      </div>
      <div class="panel-body">
        <label class="upload-zone" for="media-file">
          ${icon('upload')}
          <span id="media-progress">Pulsa para agregar fotos o videos (varios a la vez)</span>
          <input id="media-file" type="file" accept="image/*,video/*" multiple>
        </label>
        <div class="help" style="margin-top:8px">
          Las fotos se comprimen automáticamente (máx. 1600 px) para ahorrar espacio. Videos hasta 120 MB. La primera foto se usa como portada; puedes cambiar la portada con la estrella.
        </div>
      </div>
    </div>

    ${mediaList.length ? html`
      <div class="panel">
        <div class="panel-head"><h3>Galería</h3></div>
        <div class="panel-body">
          <div class="media-grid" id="media-gallery">
            ${mediaList.map((m) => html`
              <div class="media-item ${raw(m.id === coverId ? 'is-cover' : '')}" data-media-id="${raw(m.id)}">
                ${raw(mediaThumb(m))}
                ${m.id === coverId ? html`<span class="media-cover-tag">PORTADA</span>` : ''}
                <span class="media-tag">${m.type === 'video' ? 'VIDEO' : 'FOTO'}</span>
                <div class="media-actions">
                  <button type="button" class="media-btn" data-view-media="${raw(m.id)}" title="Ver">${icon('eye')}</button>
                  ${m.type === 'photo' && m.id !== coverId ? html`<button type="button" class="media-btn" data-cover-media="${raw(m.id)}" title="Usar como portada">${icon('star')}</button>` : ''}
                  <button type="button" class="media-btn danger" data-del-media="${raw(m.id)}" title="Eliminar">${icon('trash')}</button>
                </div>
              </div>`)}
          </div>
        </div>
      </div>` : html`
      <div class="empty">
        <div class="empty-icon">${icon('camera')}</div>
        <div class="empty-title">Sin fotos ni videos</div>
        <div class="empty-text">Agrega fotos del animal para su ficha estilo Dododex: portada, marcas, evolución del ternero y videos.</div>
      </div>`}`;
}

/* ---------------- Vista ---------------- */
export async function render(ctx) {
  const { state, params, query } = ctx;
  const animal = state.animals.find((a) => a.id === params.id);
  if (!animal) {
    return {
      title: 'Animal no encontrado',
      subtitle: 'FICHA',
      html: html`
        <div class="empty">
          <div class="empty-icon">${icon('cow')}</div>
          <div class="empty-title">No encontramos ese animal</div>
          <div class="empty-text">Puede que se haya eliminado o que el enlace esté mal.</div>
          <a class="btn btn-primary" href="#/animals">${icon('arrowLeft')}Volver a animales</a>
        </div>`
    };
  }

  const tab = TABS.some((t) => t.id === query.tab) ? query.tab : 'ficha';
  const gm = groupMap(state);
  const group = gm.get(animal.groupId);
  const age = calculateAge(animal.birthDate);
  const cover = coverFor(animal, state);
  const w = healthWithdrawals(animal);
  const preg = activePregnancy(animal);
  const mediaList = (state.media || []).filter((m) => m.animalId === animal.id);
  const tabCounts = { medios: mediaList.length };

  let panelModule = null;
  let tabHtml = '';
  if (tab === 'ficha') tabHtml = fichaTab(animal, state);
  else if (tab === 'genealogia') tabHtml = genealogyView.renderAnimalPanel(animal, ctx);
  else if (tab === 'leche') { tabHtml = milkView.renderAnimalPanel(animal, ctx); panelModule = milkView; }
  else if (tab === 'peso') { tabHtml = weightsView.renderAnimalPanel(animal, ctx); panelModule = weightsView; }
  else if (tab === 'salud') { tabHtml = healthView.renderAnimalPanel(animal, ctx); panelModule = healthView; }
  else if (tab === 'reproduccion') { tabHtml = reproView.renderAnimalPanel(animal, ctx); panelModule = reproView; }
  else if (tab === 'historial') tabHtml = timelineTab(animal, state);
  else if (tab === 'medios') tabHtml = mediosTab(animal, state);

  return {
    title: animal.name || (animal.number ? `Animal N.º ${animal.number}` : 'Animal'),
    subtitle: `${categoryLabel(animal.category).toUpperCase()} · ${group ? group.name.toUpperCase() : 'SIN GRUPO'}`,
    html: html`
      <div style="margin-bottom:10px"><a class="btn btn-sm btn-ghost" href="#/animals?group=${raw(animal.groupId || '')}">${icon('arrowLeft')}Volver a animales</a></div>

      <div class="detail-hero">
        <div class="detail-photo">
          ${cover
            ? html`<img src="${raw(cover.url)}" alt="${animal.name || 'Animal'}">`
            : html`<div class="animal-photo-empty">${icon('cow')}<span>SIN FOTO</span></div>`}
          ${animal.number ? html`<div class="animal-number">N.º ${animal.number}</div>` : ''}
        </div>
        <div class="detail-head">
          <div class="detail-title-row">
            <h2 class="detail-title">${animal.name || 'Sin nombre'}</h2>
            ${statusChip(animal)}
            ${animal.sex === 'M' ? html`<span class="chip chip-violet">Macho</span>` : html`<span class="chip chip-cyan">Hembra</span>`}
          </div>
          <div class="detail-sub">
            ${animal.breed ? `${animal.breed} · ` : ''}${animal.number ? `N.º ${animal.number} · ` : ''}${animal.birthDate ? `Nace ${fmtDate(animal.birthDate)} · ${age ? age.label : ''}` : 'Sin fecha de nacimiento'}
          </div>
          <div class="detail-chips">
            ${raw(groupPill(group))}
            <span class="chip chip-cyan">${categoryLabel(animal.category)}</span>
            ${animal.owner ? html`<span class="chip chip-muted">${icon('user')}${animal.owner}</span>` : ''}
            ${animal.tag ? html`<span class="chip chip-muted">${icon('tag')}${animal.tag}</span>` : ''}
            ${w.activeMilk ? html`<span class="chip chip-red">${icon('alert')}Retiro leche hasta ${fmtDate(w.milkUntil)}</span>` : ''}
            ${w.activeMeat ? html`<span class="chip chip-red">${icon('alert')}Retiro carne hasta ${fmtDate(w.meatUntil)}</span>` : ''}
            ${preg ? html`<span class="chip chip-violet">${icon('baby')}Preñada${preg.dueDate ? ` · parto ${fmtDate(preg.dueDate)}` : ''}</span>` : ''}
          </div>
          <div class="detail-actions">
            <button type="button" class="btn btn-primary" id="edit-animal">${icon('edit')}Editar ficha</button>
            <a class="btn btn-ghost" href="${raw(tabHref(animal.id, 'medios'))}">${icon('camera')}Medios</a>
            <button type="button" class="btn btn-ghost" id="detail-backup">${icon('backup')}Copias</button>
            <button type="button" class="btn btn-danger btn-ghost" id="delete-animal">${icon('trash')}Eliminar</button>
          </div>
        </div>
      </div>

      <div class="tabs" role="tablist" aria-label="Secciones del animal" style="margin-bottom:16px">
        ${TABS.map((t) => html`
          <a class="tab ${raw(t.id === tab ? 'active' : '')}" role="tab" aria-selected="${raw(t.id === tab ? 'true' : 'false')}" href="${raw(tabHref(animal.id, t.id))}">
            ${icon(t.icon)}<span>${t.label}</span>
            ${tabCounts[t.id] != null ? html`<span class="tab-count">${tabCounts[t.id]}</span>` : ''}
          </a>`)}
      </div>

      <div id="tab-content">${raw(tabHtml)}</div>`,
    async mount(root) {
      const cleanups = [];
      const on = (sel, ev, fn) => root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn));

      root.querySelector('#edit-animal')?.addEventListener('click', () => openAnimalForm(animal, ctx));
      root.querySelector('#edit-from-ficha')?.addEventListener('click', () => openAnimalForm(animal, ctx));
      root.querySelector('#detail-backup')?.addEventListener('click', () => ctx.navigate('#/backup'));

      root.querySelector('#delete-animal')?.addEventListener('click', async () => {
        const ok = await confirmDialog({
          title: `¿Eliminar a ${animal.name || 'este animal'}?`,
          message: 'Se borrará su ficha completa, su historial y sus fotos y videos de este dispositivo. Si quieres conservar una copia, expórtala antes desde Copias.',
          confirmText: 'Eliminar animal',
          danger: true
        });
        if (!ok) return;
        try {
          await db.deleteAnimal(animal.id);
          toast(`${animal.name || 'Animal'} eliminado`, 'success');
          await ctx.reloadState();
          ctx.navigate('#/animals');
        } catch (err) {
          toast(err?.message || 'No se pudo eliminar el animal', 'error');
        }
      });

      root.addEventListener('click', (e) => {
        const btn = e.target.closest?.('[data-zoom-mark]');
        if (!btn) return;
        const mark = (animal.marks || []).find((m) => m.id === btn.dataset.zoomMark);
        if (!mark?.drawing) return;
        openModal({
          title: mark.value || markTypeLabel(mark.type),
          subtitle: `MARCA · ${markPlaceLabel(mark.place).toUpperCase()}`,
          size: 'modal-lg',
          body: html`
            <div class="mark-zoom-wrap">
              <img class="mark-zoom-img" src="${raw(mark.drawing)}" alt="Dibujo ampliado de la marca ${mark.value || ''}">
              ${mark.notes ? html`<div class="note">${mark.notes}</div>` : ''}
            </div>`
        });
      });

      // Paneles de pestaña (leche, peso, salud, reproducción)
      if (panelModule?.mountAnimalPanel) {
        const c = await panelModule.mountAnimalPanel(root, animal, ctx);
        if (typeof c === 'function') cleanups.push(c);
      }

      // Historial: filtros y eventos manuales
      if (tab === 'historial') {
        const list = root.querySelector('#tl-list');
        const empty = root.querySelector('#tl-empty');
        root.querySelectorAll('#tl-filters [data-tl-type]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const type = btn.dataset.tlType;
            root.querySelectorAll('#tl-filters .pill').forEach((p) => p.classList.toggle('active', p === btn));
            let visible = 0;
            root.querySelectorAll('#tl-list .timeline-item').forEach((it) => {
              const show = type === 'all' || it.dataset.type === type;
              it.classList.toggle('hidden', !show);
              if (show) visible++;
            });
            if (empty) empty.classList.toggle('hidden', visible > 0 || !list);
          });
        });

        root.querySelector('#event-form')?.addEventListener('submit', async (e) => {
          e.preventDefault();
          const date = root.querySelector('#e-date').value;
          const title = root.querySelector('#e-title').value.trim();
          const notes = root.querySelector('#e-notes').value.trim();
          if (!date || !title) { toast('Indica fecha y título del evento.', 'error'); return; }
          const fresh = await db.getAnimal(animal.id);
          if (!fresh) return;
          fresh.manualEvents = [...(fresh.manualEvents || []), { id: uid('evt'), date, title, notes }];
          await db.saveAnimal(fresh);
          toast('Evento agregado al historial', 'success');
          await ctx.refresh();
        });

        on('[data-del-event]', 'click', async (e) => {
          const btn = e.currentTarget;
          const ok = await confirmDialog({ title: '¿Eliminar este evento?', message: 'Se quitará del historial manual del animal.', confirmText: 'Eliminar', danger: true });
          if (!ok) return;
          const fresh = await db.getAnimal(animal.id);
          if (!fresh) return;
          fresh.manualEvents = (fresh.manualEvents || []).filter((x) => x.id !== btn.dataset.delEvent);
          await db.saveAnimal(fresh);
          toast('Evento eliminado', 'success');
          await ctx.refresh();
        });
      }

      // Medios: subir, ver, portada y eliminar
      if (tab === 'medios') {
        const input = root.querySelector('#media-file');
        const progress = root.querySelector('#media-progress');

        input?.addEventListener('change', async () => {
          const files = Array.from(input.files || []);
          if (!files.length) return;
          input.disabled = true;
          let added = 0;
          const errors = [];
          for (let i = 0; i < files.length; i++) {
            if (progress) progress.textContent = `Procesando ${i + 1} de ${files.length}: ${files[i].name}`;
            try {
              await saveMediaFile(files[i], animal.id);
              added++;
            } catch (err) {
              errors.push(`${files[i].name}: ${err?.message || 'formato no compatible'}`);
            }
          }
          if (added) {
            toast(`${added} archivo${added === 1 ? '' : 's'} agregado${added === 1 ? '' : 's'}`, 'success');
            if (errors.length) toast(errors[0], 'error', 5200);
            await ctx.refresh();
          } else {
            toast(errors[0] || 'No se pudo agregar ningún archivo', 'error', 5200);
            if (progress) progress.textContent = 'Pulsa para agregar fotos o videos (varios a la vez)';
            input.disabled = false;
            input.value = '';
          }
        });

        on('[data-view-media]', 'click', (e) => {
          e.stopPropagation();
          const id = e.currentTarget.dataset.viewMedia;
          const media = mediaList.find((m) => m.id === id);
          if (!media) return;
          const url = mediaUrl(media);
          const body = media.type === 'video'
            ? html`<video src="${raw(url)}" controls autoplay playsinline style="width:100%;max-height:70vh;border-radius:12px;background:#000"></video>`
            : html`<img src="${raw(url)}" alt="${media.caption || media.name || 'Foto'}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:12px;background:#000">`;
          openModal({
            title: media.name || (media.type === 'video' ? 'Video' : 'Foto'),
            subtitle: `${media.type === 'video' ? 'VIDEO' : 'FOTO'} · ${fmtBytes(media.size || 0)}${media.createdAt ? ` · ${fmtDate(media.createdAt)}` : ''}`,
            size: 'modal-lg',
            body: html`${raw(body)}${media.caption ? html`<p class="note" style="margin:10px 0 0">${media.caption}</p>` : ''}`,
            actions: [{ label: 'Cerrar', class: 'btn-ghost' }]
          });
        });

        on('[data-cover-media]', 'click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.dataset.coverMedia;
          try {
            await db.setCoverMedia(animal.id, id);
            toast('Portada actualizada', 'success');
            await ctx.refresh();
          } catch (err) {
            toast(err?.message || 'No se pudo cambiar la portada', 'error');
          }
        });

        on('[data-del-media]', 'click', async (e) => {
          e.stopPropagation();
          const id = e.currentTarget.dataset.delMedia;
          const media = mediaList.find((m) => m.id === id);
          const ok = await confirmDialog({
            title: '¿Eliminar este archivo?',
            message: `Se borrará "${media?.name || 'el archivo'}" de este animal y de este dispositivo.`,
            confirmText: 'Eliminar',
            danger: true
          });
          if (!ok) return;
          try {
            await db.deleteMedia(id);
            toast('Archivo eliminado', 'success');
            await ctx.refresh();
          } catch (err) {
            toast(err?.message || 'No se pudo eliminar el archivo', 'error');
          }
        });
      }

      return () => { cleanups.forEach((fn) => { try { fn(); } catch { /* nada */ } }); };
    }
  };
}
