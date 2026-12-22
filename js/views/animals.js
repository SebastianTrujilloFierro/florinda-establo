// Florinda · Establo — listado de animales y formulario de ficha

import * as db from '../db.js';
import {
  CATEGORIES, STATUSES, MARK_TYPES, MARK_PLACES, HORN_OPTIONS, DEFAULT_GROUP_IDS,
  createAnimal, validateAnimal, calculateAge, suggestCategory, markPlaceLabel
} from '../model.js';
import { html, raw, icon, openModal, toast, debounce, navigate } from '../ui.js';
import { animalCard, groupMap, coverFor } from './shared.js';
import { fileToMediaRecord } from '../media.js';
import { loadDemoData } from '../db.js';

function normalizeSearch(v) {
  return String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function searchBlob(a) {
  return normalizeSearch([
    a.name, a.number, a.tag, a.breed, a.owner, a.color, a.category,
    ...(a.marks || []).map((m) => `${m.value} ${m.notes} ${markPlaceLabel(m.place)}`),
    ...(a.previousOwners || []).map((p) => p.name),
    a.notes
  ].join(' '));
}

export async function render(ctx) {
  const { state, query } = ctx;
  const groupFilter = query.group || '';
  const statusFilter = query.status || 'active';
  const sort = query.sort || 'name';
  const gm = groupMap(state);
  const activeGroup = groupFilter ? gm.get(groupFilter) : null;

  const groupCounts = new Map();
  for (const a of state.animals) groupCounts.set(a.groupId, (groupCounts.get(a.groupId) || 0) + 1);

  let list = state.animals.filter((a) => {
    if (groupFilter && a.groupId !== groupFilter) return false;
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    return true;
  });

  const sorters = {
    name: (a, b) => String(a.name || a.number || '').localeCompare(String(b.name || b.number || ''), 'es', { numeric: true }),
    number: (a, b) => String(a.number || '').localeCompare(String(b.number || ''), 'es', { numeric: true }),
    youngest: (a, b) => String(b.birthDate || '').localeCompare(String(a.birthDate || '')),
    oldest: (a, b) => String(a.birthDate || '9999').localeCompare(String(b.birthDate || '9999')),
    recent: (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')),
    milk: (a, b) => (b.milk?.records?.length || 0) - (a.milk?.records?.length || 0)
  };
  list = [...list].sort(sorters[sort] || sorters.name);

  const cardsHtml = list.map((a) => animalCard(a, state, { search: searchBlob(a) })).join('');

  const groupPills = html`
    <button type="button" class="pill ${raw(!groupFilter ? 'active' : '')}" data-filter-group="">Todos (${state.animals.filter((a) => statusFilter === 'all' || a.status === statusFilter).length})</button>
    ${state.groups.map((g) => html`
      <button type="button" class="pill ${raw(groupFilter === g.id ? 'active' : '')}" data-filter-group="${raw(g.id)}" style="${raw(groupFilter === g.id ? `border-color:${g.color};background:${g.color}1f;color:${g.color}` : '')}">
        ${g.name} (${groupCounts.get(g.id) || 0})
      </button>`)}`;

  const statusPills = ['all', ...STATUSES.map((s) => s.id)].map((sid) => {
    const label = sid === 'all' ? 'Todos' : STATUSES.find((s) => s.id === sid)?.label;
    return html`<button type="button" class="pill ${raw(statusFilter === sid ? 'active' : '')}" data-filter-status="${sid}">${label}</button>`;
  }).join('');

  return {
    title: activeGroup ? activeGroup.name : 'Animales',
    subtitle: activeGroup ? 'GRUPO DEL ESTABLO' : `${state.animals.length} REGISTROS EN EL ESTABLO`,
    html: html`
      <div class="page-head">
        <div>
          <h2>${activeGroup ? activeGroup.name : 'Todos los animales'}</h2>
          <div class="sub" id="animal-count">${list.length} de ${state.animals.length} animales</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-ghost" id="go-groups">${icon('layers')}Grupos</button>
          <button type="button" class="btn btn-primary" id="new-animal">${icon('plus')}Nuevo animal</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="searchbox">
          ${icon('search')}
          <input class="input" id="animal-search" type="search" placeholder="Buscar por nombre, número, arete, dueño…" autocomplete="off">
        </div>
        <select class="select" id="sort-animals" style="max-width:190px" aria-label="Ordenar">
          <option value="name" ${raw(sort === 'name' ? 'selected' : '')}>Ordenar: nombre</option>
          <option value="number" ${raw(sort === 'number' ? 'selected' : '')}>Ordenar: número</option>
          <option value="youngest" ${raw(sort === 'youngest' ? 'selected' : '')}>Más jóvenes primero</option>
          <option value="oldest" ${raw(sort === 'oldest' ? 'selected' : '')}>Más viejos primero</option>
          <option value="recent" ${raw(sort === 'recent' ? 'selected' : '')}>Actualizados recientemente</option>
          <option value="milk" ${raw(sort === 'milk' ? 'selected' : '')}>Con más registros de leche</option>
        </select>
      </div>

      <div class="filter-row">
        <span class="filter-label">Grupo</span>
        <div class="pills" role="group" aria-label="Filtrar por grupo">${raw(groupPills)}</div>
      </div>
      <div class="filter-row">
        <span class="filter-label">Estado</span>
        <div class="pills" role="group" aria-label="Filtrar por estado">${raw(statusPills)}</div>
      </div>

      ${state.animals.length === 0
        ? html`<div class="empty">
            <div class="empty-icon">${icon('cow')}</div>
            <div class="empty-title">Tu establo está vacío</div>
            <div class="empty-text">Agrega tu primer animal para empezar a llevar su ficha, edad, leche, salud y genealogía.</div>
            <div class="btn-group">
              <button type="button" class="btn btn-primary" id="empty-new">${icon('plus')}Agregar animal</button>
              <button type="button" class="btn btn-amber" id="load-demo">${icon('star')}Cargar datos de ejemplo</button>
            </div>
          </div>`
        : html`
          <div class="animal-grid" id="animal-grid">${raw(cardsHtml)}</div>
          <div class="empty hidden" id="search-empty">
            <div class="empty-icon">${icon('search')}</div>
            <div class="empty-title">Sin coincidencias</div>
            <div class="empty-text">Prueba con otro nombre, número o filtro.</div>
          </div>`}`,
    mount(root) {
      root.querySelector('#new-animal')?.addEventListener('click', () => openAnimalForm(null, ctx, { presetGroup: groupFilter || undefined }));
      root.querySelector('#empty-new')?.addEventListener('click', () => openAnimalForm(null, ctx, { presetGroup: groupFilter || undefined }));
      root.querySelector('#go-groups')?.addEventListener('click', () => navigate('#/groups'));

      root.querySelector('#load-demo')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.innerHTML = `${icon('refresh')}Cargando ejemplo…`;
        try {
          await loadDemoData();
          toast('Datos de ejemplo cargados', 'success');
          await ctx.refresh();
        } catch (err) {
          toast(err?.message || 'No se pudieron cargar los datos', 'error');
          btn.disabled = false;
        }
      });

      // Filtros de grupo / estado: navegan con query
      const go = (patch) => {
        const q = new URLSearchParams();
        const next = { group: groupFilter, status: statusFilter, sort, ...patch };
        if (next.group) q.set('group', next.group);
        if (next.status && next.status !== 'active') q.set('status', next.status);
        if (next.sort && next.sort !== 'name') q.set('sort', next.sort);
        const qs = q.toString();
        navigate(`#/animals${qs ? `?${qs}` : ''}`);
      };
      root.querySelectorAll('[data-filter-group]').forEach((b) => b.addEventListener('click', () => go({ group: b.dataset.filterGroup })));
      root.querySelectorAll('[data-filter-status]').forEach((b) => b.addEventListener('click', () => go({ status: b.dataset.filterStatus })));
      root.querySelector('#sort-animals')?.addEventListener('change', (e) => go({ sort: e.target.value }));

      // Búsqueda en vivo (sin re-renderizar)
      const search = root.querySelector('#animal-search');
      const grid = root.querySelector('#animal-grid');
      const count = root.querySelector('#animal-count');
      const empty = root.querySelector('#search-empty');
      const applySearch = () => {
        if (!grid) return;
        const term = normalizeSearch(search.value).trim();
        let visible = 0;
        grid.querySelectorAll('.animal-card').forEach((card) => {
          const match = !term || (card.dataset.search || '').includes(term);
          card.classList.toggle('hidden', !match);
          if (match) visible++;
        });
        if (count) count.textContent = `${visible} de ${state.animals.length} animales${term ? ` · búsqueda: "${search.value.trim()}"` : ''}`;
        if (empty) empty.classList.toggle('hidden', visible > 0);
        if (grid) grid.classList.toggle('hidden', visible === 0);
      };
      search?.addEventListener('input', debounce(applySearch, 120));
    }
  };
}

/* ---------------- Formulario de animal ---------------- */
export function openAnimalForm(animal, ctx, { presetGroup } = {}) {
  const editing = !!animal;
  const allAnimals = ctx.state.animals;
  const groups = ctx.state.groups;
  const a = animal || createAnimal({ groupId: presetGroup || DEFAULT_GROUP_IDS.lecheria });

  const categoryOptions = CATEGORIES.map((c) => html`
    <option value="${c.id}" ${raw(c.id === a.category ? 'selected' : '')}>${c.label}</option>`).join('');
  const statusOptions = STATUSES.map((s) => html`
    <option value="${s.id}" ${raw(s.id === a.status ? 'selected' : '')}>${s.label}</option>`).join('');
  const groupOptions = groups.map((g) => html`
    <option value="${g.id}" ${raw(g.id === a.groupId ? 'selected' : '')}>${g.name}</option>`).join('');
  const hornOptions = HORN_OPTIONS.map((h) => html`
    <option value="${h.id}" ${raw(h.id === (a.hornStatus || '') ? 'selected' : '')}>${h.label}</option>`).join('');

  const motherOptions = html`
    <option value="">Sin registrar / desconocida</option>
    ${allAnimals.filter((x) => x.id !== a.id && x.sex === 'F').map((x) => html`
      <option value="${x.id}" ${raw(x.id === a.motherId ? 'selected' : '')}>${x.name || 'Sin nombre'}${x.number ? ` · N.º ${x.number}` : ''}</option>`)}`;
  const fatherOptions = html`
    <option value="">Sin registrar / desconocido</option>
    ${allAnimals.filter((x) => x.id !== a.id && x.sex === 'M').map((x) => html`
      <option value="${x.id}" ${raw(x.id === a.fatherId ? 'selected' : '')}>${x.name || 'Sin nombre'}${x.number ? ` · N.º ${x.number}` : ''}</option>`)}`;

  const ownerRows = (a.previousOwners || []).map((p) => ownerRowHtml(p)).join('');
  const markRows = (a.marks || []).map((m) => markRowHtml(m)).join('');
  const existingCover = editing ? coverFor(a, ctx.state) : null;
  let pendingCover = null;
  let coverPreviewUrl = '';
  let saving = false;
  let savedResult = null;

  function ownerRowHtml(p = {}) {
    return html`
      <div class="owner-row" data-id="${p.id || ''}">
        <div class="field"><label>Nombre</label><input class="input" data-owner-name value="${p.name || ''}" placeholder="Dueño anterior"></div>
        <div class="field"><label>Desde</label><input class="input" type="date" data-owner-from value="${p.from || ''}"></div>
        <div class="field"><label>Hasta</label><input class="input" type="date" data-owner-to value="${p.to || ''}"></div>
        <div class="field"><label>Notas</label><input class="input" data-owner-notes value="${p.notes || ''}" placeholder="Opcional"></div>
        <button type="button" class="btn btn-icon btn-danger" data-remove-row title="Quitar">${icon('close')}</button>
      </div>`;
  }

  function markRowHtml(m = {}) {
    return html`
      <div class="mark-row" data-id="${m.id || ''}">
        <div class="field"><label>Tipo</label>
          <select class="select" data-mark-type>
            ${MARK_TYPES.map((t) => html`<option value="${t.id}" ${raw((m.type || 'arete') === t.id ? 'selected' : '')}>${t.label}</option>`)}
          </select>
        </div>
        <div class="field"><label>Ubicación en el cuerpo</label>
          <select class="select" data-mark-place>
            <option value="" ${raw(!m.place ? 'selected' : '')}>Sin ubicación</option>
            ${MARK_PLACES.map((p) => html`<option value="${p.id}" ${raw(m.place === p.id ? 'selected' : '')}>${p.label}</option>`)}
          </select>
        </div>
        <div class="field"><label>Marca o descripción</label><input class="input" data-mark-value value="${m.value || ''}" placeholder="Ej.: círculo oreja izq."></div>
        <div class="field"><label>Notas</label><input class="input" data-mark-notes value="${m.notes || ''}" placeholder="Opcional"></div>
        <div class="field mark-draw-field"><label>Dibujo</label>
          <div class="mark-draw-box">
            <div class="mark-drawing-preview" data-mark-preview>${m.drawing ? html`<img src="${raw(m.drawing)}" alt="Dibujo de la marca">` : html`<span>Opcional</span>`}</div>
            <button type="button" class="btn btn-sm btn-ghost" data-draw-mark>${icon('edit')}Dibujar</button>
          </div>
        </div>
        <button type="button" class="btn btn-icon btn-danger" data-remove-row title="Quitar">${icon('close')}</button>
      </div>`;
  }

  function setMarkPreview(row, dataUrl) {
    row._drawing = dataUrl || '';
    const box = row.querySelector('[data-mark-preview]');
    if (!box) return;
    box.innerHTML = '';
    if (dataUrl) {
      const img = document.createElement('img');
      img.src = dataUrl;
      img.alt = 'Dibujo de la marca';
      box.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.textContent = 'Opcional';
      box.appendChild(span);
    }
  }

  function openMarkDrawer(row) {
    const existing = row._drawing || row.querySelector('[data-mark-preview] img')?.getAttribute('src') || '';
    const BG = '#fdfbf4';
    let pad = null;
    let drawer = null;
    drawer = openModal({
      title: 'Dibujar marca o seña',
      subtitle: 'DIBUJA CON EL DEDO O EL RATÓN',
      size: 'modal-lg',
      body: html`
        <div class="draw-wrap">
          <div class="draw-toolbar">
            <span class="grow muted">Dibuja la forma de la marca: arete, hierro, señal o tatuaje.</span>
            <div class="draw-colors" role="group" aria-label="Color del trazo">
              <button type="button" class="draw-color active" data-draw-color="#141414" style="background:#141414" title="Negro" aria-label="Negro"></button>
              <button type="button" class="draw-color" data-draw-color="#b3261e" style="background:#b3261e" title="Rojo" aria-label="Rojo"></button>
              <button type="button" class="draw-color" data-draw-color="#1d4ed8" style="background:#1d4ed8" title="Azul" aria-label="Azul"></button>
            </div>
            <button type="button" class="btn btn-sm btn-ghost" data-draw-clear>${icon('trash')}Limpiar</button>
            ${existing ? html`<button type="button" class="btn btn-sm btn-ghost" data-draw-remove>${icon('close')}Quitar</button>` : ''}
          </div>
          <canvas class="draw-canvas" id="mark-canvas" width="720" height="420"></canvas>
          <div class="help">Dibuja con el dedo o el ratón. Si te equivocas, toca <b>Limpiar</b> y vuelve a intentarlo.</div>
        </div>`,
      actions: [
        { label: 'Cancelar', class: 'btn-ghost' },
        {
          label: 'Guardar dibujo', class: 'btn-primary', icon: 'check',
          onClick: () => { if (pad) setMarkPreview(row, pad.export()); }
        }
      ],
      onMount: ({ body: bodyEl }) => {
        const canvas = bodyEl.querySelector('#mark-canvas');
        const c2d = canvas.getContext('2d');
        let color = '#141414';
        let drawing = false;
        let last = { x: 0, y: 0 };
        const reset = () => {
          c2d.fillStyle = BG;
          c2d.fillRect(0, 0, canvas.width, canvas.height);
          c2d.lineCap = 'round';
          c2d.lineJoin = 'round';
        };
        reset();
        if (existing) {
          const img = new Image();
          img.onload = () => {
            const s = Math.min(canvas.width / img.width, canvas.height / img.height);
            const w = img.width * s;
            const h = img.height * s;
            reset();
            c2d.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
          };
          img.src = existing;
        }
        const pos = (e) => {
          const r = canvas.getBoundingClientRect();
          return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
        };
        canvas.addEventListener('pointerdown', (e) => {
          if (e.button !== undefined && e.button !== 0) return;
          e.preventDefault();
          drawing = true;
          last = pos(e);
          try { canvas.setPointerCapture(e.pointerId); } catch {}
          c2d.strokeStyle = color;
          c2d.fillStyle = color;
          c2d.lineWidth = 7;
          c2d.beginPath();
          c2d.arc(last.x, last.y, 3.5, 0, Math.PI * 2);
          c2d.fill();
          c2d.beginPath();
          c2d.moveTo(last.x, last.y);
        });
        canvas.addEventListener('pointermove', (e) => {
          if (!drawing) return;
          e.preventDefault();
          const p = pos(e);
          c2d.strokeStyle = color;
          c2d.lineWidth = 7;
          c2d.beginPath();
          c2d.moveTo(last.x, last.y);
          c2d.lineTo(p.x, p.y);
          c2d.stroke();
          last = p;
        });
        const stop = (e) => {
          if (!drawing) return;
          drawing = false;
          try { canvas.releasePointerCapture(e.pointerId); } catch {}
        };
        canvas.addEventListener('pointerup', stop);
        canvas.addEventListener('pointercancel', stop);
        canvas.addEventListener('pointerleave', (e) => { if (drawing) stop(e); });
        bodyEl.querySelectorAll('[data-draw-color]').forEach((btn) => {
          btn.addEventListener('click', () => {
            color = btn.dataset.drawColor;
            bodyEl.querySelectorAll('.draw-color').forEach((b) => b.classList.toggle('active', b === btn));
          });
        });
        bodyEl.querySelector('[data-draw-clear]')?.addEventListener('click', reset);
        bodyEl.querySelector('[data-draw-remove]')?.addEventListener('click', () => {
          setMarkPreview(row, '');
          drawer?.close();
        });
        pad = {
          export: () => {
            // WebP pesa bastante menos; si el navegador no lo soporta, JPEG.
            try {
              const webp = canvas.toDataURL('image/webp', 0.72);
              if (webp.startsWith('data:image/webp')) return webp;
            } catch {}
            return canvas.toDataURL('image/jpeg', 0.78);
          }
        };
      }
    });
  }

  const body = html`
    <form class="form" id="animal-form" novalidate>
      <div class="form-error hidden" id="animal-error"></div>
      <div class="form-error hidden" id="animal-warnings" style="color:#ffd9a5;border-color:rgba(255,180,84,.3);background:rgba(255,180,84,.07)"></div>

      <div class="section-title" style="margin-top:0">Foto de portada</div>
      <div class="cover-picker" style="margin-bottom:16px">
        <div class="cover-preview" id="cover-preview">
          ${existingCover?.url ? html`<img src="${raw(existingCover.url)}" alt="Portada actual">` : html`${icon('cow')}`}
        </div>
        <div class="cover-picker-info">
          <label class="btn btn-sm" for="f-cover">${icon('camera')}Elegir foto de portada</label>
          <input class="sr-file" id="f-cover" type="file" accept="image/*">
          <div class="help">Es la foto que se ve en la lista y en la ficha. Se comprime automáticamente.</div>
          <div class="help" id="cover-status"></div>
        </div>
      </div>

      <div class="section-title">Identidad</div>
      <div class="form-grid cols-3">
        <div class="field">
          <label for="f-name">Nombre</label>
          <input class="input" id="f-name" name="name" maxlength="60" value="${a.name || ''}" placeholder="Ej.: Florinda">
        </div>
        <div class="field">
          <label for="f-number">Número del animal</label>
          <input class="input" id="f-number" name="number" maxlength="30" value="${a.number || ''}" placeholder="Ej.: 001">
        </div>
        <div class="field">
          <label for="f-tag">Arete o registro</label>
          <input class="input" id="f-tag" name="tag" maxlength="40" value="${a.tag || ''}" placeholder="Ej.: AR-001">
        </div>
        <div class="field">
          <label for="f-group">Grupo <span class="req">*</span></label>
          <select class="select" id="f-group" name="groupId">${raw(groupOptions)}</select>
        </div>
        <div class="field">
          <label for="f-sex">Sexo <span class="req">*</span></label>
          <select class="select" id="f-sex" name="sex">
            <option value="F" ${raw(a.sex === 'F' ? 'selected' : '')}>Hembra</option>
            <option value="M" ${raw(a.sex === 'M' ? 'selected' : '')}>Macho</option>
          </select>
        </div>
        <div class="field">
          <label for="f-category">Categoría</label>
          <select class="select" id="f-category" name="category">${raw(categoryOptions)}</select>
        </div>
        <div class="field">
          <label for="f-breed">Raza</label>
          <input class="input" id="f-breed" name="breed" maxlength="60" value="${a.breed || ''}" placeholder="Ej.: Holstein, Brahman, mestizo">
        </div>
        <div class="field">
          <label for="f-color">Color / pelaje</label>
          <input class="input" id="f-color" name="color" maxlength="60" value="${a.color || ''}" placeholder="Ej.: blanco y negro">
        </div>
        <div class="field">
          <label for="f-horn">Cuernos</label>
          <select class="select" id="f-horn" name="hornStatus">${raw(hornOptions)}</select>
        </div>
      </div>

      <div class="section-title">Nacimiento y edad automática</div>
      <div class="form-grid cols-3">
        <div class="field">
          <label for="f-birth">Fecha de nacimiento</label>
          <input class="input" id="f-birth" name="birthDate" type="date" value="${a.birthDate || ''}">
        </div>
        <div class="field" style="justify-content:flex-end">
          <label class="check" style="margin-top:22px">
            <input type="checkbox" id="f-birth-est" name="birthDateEstimated" ${raw(a.birthDateEstimated ? 'checked' : '')}>
            <span>Fecha estimada</span>
          </label>
        </div>
        <div class="field">
          <span class="label">Edad calculada</span>
          <div id="age-preview" class="input" style="display:flex;align-items:center;opacity:.95;background:rgba(69,241,222,.05)">${raw(agePreviewText(a.birthDate, a.birthDateEstimated))}</div>
        </div>
      </div>
      <div class="help" id="category-hint">La edad se calcula sola desde la fecha de nacimiento hasta hoy.</div>

      <div class="section-title">Dueño y procedencia</div>
      <div class="form-grid">
        <div class="field">
          <label for="f-owner">Dueño actual</label>
          <input class="input" id="f-owner" name="owner" maxlength="80" value="${a.owner || ''}" placeholder="Nombre del propietario">
        </div>
        <div class="field">
          <label for="f-status">Estado</label>
          <select class="select" id="f-status" name="status">${raw(statusOptions)}</select>
        </div>
        <div class="field hidden" id="status-date-field">
          <label for="f-status-date">Fecha del cambio de estado</label>
          <input class="input" id="f-status-date" name="statusDate" type="date" value="${a.statusDate || ''}">
        </div>
        <div class="field hidden" id="status-notes-field">
          <label for="f-status-notes">Detalle del estado</label>
          <input class="input" id="f-status-notes" name="statusNotes" maxlength="120" value="${a.statusNotes || ''}" placeholder="Ej.: vendida a Finca X">
        </div>
      </div>

      <div class="field" style="margin-top:10px">
        <span class="label">Dueños anteriores</span>
        <div id="owners-list">${raw(ownerRows)}</div>
        <button type="button" class="btn btn-sm btn-ghost" id="add-owner">${icon('plus')}Agregar dueño anterior</button>
      </div>

      <div class="form-grid cols-3" style="margin-top:10px">
        <div class="field">
          <label for="f-purchase-date">Fecha de compra</label>
          <input class="input" id="f-purchase-date" name="purchaseDate" type="date" value="${a.purchase?.date || ''}">
        </div>
        <div class="field">
          <label for="f-purchase-price">Precio de compra</label>
          <input class="input" id="f-purchase-price" name="purchasePrice" inputmode="decimal" value="${a.purchase?.price || ''}" placeholder="Opcional">
        </div>
        <div class="field">
          <label for="f-purchase-seller">Vendedor</label>
          <input class="input" id="f-purchase-seller" name="purchaseSeller" value="${a.purchase?.seller || ''}" placeholder="Opcional">
        </div>
      </div>

      <div class="section-title">Genealogía</div>
      <div class="form-grid">
        <div class="field">
          <label for="f-mother">Madre (registrada en la app)</label>
          <select class="select" id="f-mother" name="motherId">${raw(motherOptions)}</select>
        </div>
        <div class="field">
          <label for="f-father">Padre (registrado en la app)</label>
          <select class="select" id="f-father" name="fatherId">${raw(fatherOptions)}</select>
        </div>
        <div class="field">
          <label for="f-ext-mother">Madre externa / no registrada</label>
          <input class="input" id="f-ext-mother" name="externalMother" maxlength="80" value="${a.externalMother || ''}" placeholder="Ej.: vaca de Finca La Esperanza">
        </div>
        <div class="field">
          <label for="f-ext-father">Padre externo / no registrado</label>
          <input class="input" id="f-ext-father" name="externalFather" maxlength="80" value="${a.externalFather || ''}" placeholder="Ej.: pajilla Angus #45">
        </div>
        <div class="field full">
          <label for="f-pedigree">Notas de pedigree</label>
          <textarea class="textarea" id="f-pedigree" name="pedigreeNotes" placeholder="Abuelos, procedencia genética, etc.">${a.pedigreeNotes || ''}</textarea>
        </div>
      </div>

      <div class="section-title">Marcas y señas</div>
      <div class="help" style="margin:-4px 0 9px">Si la marca tiene una forma especial (hierro, señal, tatuaje), toca <b>Dibujar</b> y hazla con el dedo.</div>
      <div id="marks-list">${raw(markRows)}</div>
      <button type="button" class="btn btn-sm btn-ghost" id="add-mark">${icon('plus')}Agregar marca</button>

      <div class="section-title">Notas</div>
      <div class="field">
        <textarea class="textarea" id="f-notes" name="notes" maxlength="2000" placeholder="Comportamiento, tratamiento especial, observaciones…">${a.notes || ''}</textarea>
      </div>
    </form>`;

  let modal;
  modal = openModal({
    title: editing ? `Editar ficha: ${a.name || a.number || 'animal'}` : 'Nuevo animal',
    subtitle: editing ? 'FICHA DEL ANIMAL' : 'REGISTRAR ANIMAL',
    size: 'modal-lg',
    body,
    actions: [
      { label: 'Cancelar', class: 'btn-ghost' },
      {
        label: editing ? 'Guardar cambios' : 'Crear animal',
        class: 'btn-primary',
        icon: 'check',
        busyLabel: () => (pendingCover ? 'Guardando foto…' : 'Guardando…'),
        onClick: async () => {
          if (saving) return false;
          if (savedResult) return true;
          saving = true;
          const form = modal.body.querySelector('#animal-form');
          const errEl = modal.body.querySelector('#animal-error');
          const warnEl = modal.body.querySelector('#animal-warnings');
          try {
          errEl.classList.add('hidden');
          warnEl.classList.add('hidden');
          form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));

          const val = (sel) => form.querySelector(sel)?.value?.trim() ?? '';
          const payload = {
            ...a,
            name: val('#f-name'),
            number: val('#f-number'),
            tag: val('#f-tag'),
            groupId: val('#f-group'),
            sex: val('#f-sex'),
            category: val('#f-category'),
            breed: val('#f-breed'),
            color: val('#f-color'),
            hornStatus: val('#f-horn'),
            birthDate: val('#f-birth'),
            birthDateEstimated: form.querySelector('#f-birth-est').checked,
            owner: val('#f-owner'),
            status: val('#f-status'),
            statusDate: val('#f-status-date'),
            statusNotes: val('#f-status-notes'),
            motherId: val('#f-mother'),
            fatherId: val('#f-father'),
            externalMother: val('#f-ext-mother'),
            externalFather: val('#f-ext-father'),
            pedigreeNotes: val('#f-pedigree'),
            notes: val('#f-notes'),
            purchase: {
              ...(a.purchase || {}),
              date: val('#f-purchase-date'),
              price: val('#f-purchase-price'),
              seller: val('#f-purchase-seller')
            },
            previousOwners: Array.from(modal.body.querySelectorAll('#owners-list .owner-row')).map((row) => ({
              id: row.dataset.id || undefined,
              name: row.querySelector('[data-owner-name]').value.trim(),
              from: row.querySelector('[data-owner-from]').value,
              to: row.querySelector('[data-owner-to]').value,
              notes: row.querySelector('[data-owner-notes]').value.trim()
            })).filter((p) => p.name || p.from || p.to || p.notes),
            marks: Array.from(modal.body.querySelectorAll('#marks-list .mark-row')).map((row) => ({
              id: row.dataset.id || undefined,
              type: row.querySelector('[data-mark-type]').value,
              place: row.querySelector('[data-mark-place]')?.value || '',
              value: row.querySelector('[data-mark-value]').value.trim(),
              notes: row.querySelector('[data-mark-notes]').value.trim(),
              drawing: row._drawing || row.querySelector('[data-mark-preview] img')?.getAttribute('src') || ''
            })).filter((m) => m.value || m.notes || m.drawing)
          };

          const check = validateAnimal(payload, { animals: allAnimals });
          if (check.errors.length) {
            if (!payload.name && !payload.number) {
              form.querySelector('#f-name')?.classList.add('is-invalid');
              form.querySelector('#f-number')?.classList.add('is-invalid');
            }
            if (!['F', 'M'].includes(payload.sex)) form.querySelector('#f-sex')?.classList.add('is-invalid');
            if (!payload.groupId) form.querySelector('#f-group')?.classList.add('is-invalid');
            errEl.innerHTML = check.errors.map((e) => `• ${e}`).join('<br>');
            errEl.classList.remove('hidden');
            toast(check.errors[0] || 'Revisa los datos del animal', 'error', 4500);
            const firstInvalid = form.querySelector('.is-invalid');
            try { modal.body.scrollTo({ top: 0, behavior: 'smooth' }); } catch { errEl.scrollIntoView({ block: 'nearest' }); }
            if (firstInvalid) setTimeout(() => { try { firstInvalid.focus({ preventScroll: true }); } catch {} }, 220);
            return false;
          }
          let coverRecord = null;
          if (pendingCover) {
            const coverEl = modal.body.querySelector('#cover-status');
            if (coverEl) coverEl.textContent = 'Comprimiendo y guardando la foto de portada…';
            coverRecord = await fileToMediaRecord(pendingCover, payload.id);
            coverRecord.caption = 'Portada';
            await db.saveMedia(coverRecord);
            payload.coverMediaId = coverRecord.id;
          }
          let saved;
          try {
            saved = editing ? await db.saveAnimal(payload) : await db.saveAnimal(createAnimal(payload));
          } catch (saveErr) {
            if (coverRecord) { try { await db.deleteMedia(coverRecord.id); } catch { /* limpia después */ } }
            throw saveErr;
          }
          savedResult = saved;
          toast(editing ? 'Ficha guardada' : 'Animal agregado al establo', 'success');
          if (!editing) {
            await ctx.reloadState();
            ctx.navigate(`#/animal/${saved.id}`);
          } else {
            await ctx.refresh();
          }
          if (check.warnings.length) toast(check.warnings[0], 'warn', 4500);
          return true;
          } catch (e) {
            console.error(e);
            const msg = e?.message || 'No se pudo guardar el animal.';
            errEl.textContent = msg;
            errEl.classList.remove('hidden');
            toast(msg, 'error', 4500);
            try { modal.body.scrollTo({ top: 0, behavior: 'smooth' }); } catch { errEl.scrollIntoView({ block: 'nearest' }); }
            return false;
          } finally {
            saving = false;
          }
        }
      }
    ],
    onMount: ({ body: bodyEl, modal: modalEl }) => {
      const form = bodyEl.querySelector('#animal-form');
      const agePreview = bodyEl.querySelector('#age-preview');
      const hint = bodyEl.querySelector('#category-hint');
      const birthInput = bodyEl.querySelector('#f-birth');
      const sexInput = bodyEl.querySelector('#f-sex');
      const categoryInput = bodyEl.querySelector('#f-category');
      const estInput = bodyEl.querySelector('#f-birth-est');

      const updateAge = () => {
        const age = calculateAge(birthInput.value);
        agePreview.textContent = agePreviewText(birthInput.value, estInput.checked);
        const sug = suggestCategory(birthInput.value, sexInput.value);
        if (sug) {
          const label = CATEGORIES.find((c) => c.id === sug)?.label;
          hint.innerHTML = `Edad calculada automáticamente. Categoría sugerida para esta edad: <b>${label}</b>.`;
          if (!editing) categoryInput.value = sug;
        } else {
          hint.textContent = 'La edad se calcula sola desde la fecha de nacimiento hasta hoy.';
        }
      };
      birthInput?.addEventListener('input', updateAge);
      birthInput?.addEventListener('change', updateAge);
      sexInput?.addEventListener('change', updateAge);
      estInput?.addEventListener('change', updateAge);
      updateAge();

      const statusSel = bodyEl.querySelector('#f-status');
      const syncStatus = () => {
        const show = statusSel.value !== 'active';
        bodyEl.querySelector('#status-date-field')?.classList.toggle('hidden', !show);
        bodyEl.querySelector('#status-notes-field')?.classList.toggle('hidden', !show);
      };
      statusSel?.addEventListener('change', syncStatus);
      syncStatus();

      // Dueños anteriores
      bodyEl.querySelector('#add-owner')?.addEventListener('click', () => {
        bodyEl.querySelector('#owners-list').insertAdjacentHTML('beforeend', ownerRowHtml());
      });
      // Foto de portada
      const coverInput = bodyEl.querySelector('#f-cover');
      coverInput?.addEventListener('change', () => {
        const file = coverInput.files?.[0];
        if (!file) return;
        if (!(file.type || '').startsWith('image/') && !/\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '')) {
          toast('Elige una foto (JPG, PNG o WebP)', 'warn');
          coverInput.value = '';
          return;
        }
        pendingCover = file;
        if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
        coverPreviewUrl = URL.createObjectURL(file);
        const preview = bodyEl.querySelector('#cover-preview');
        preview.innerHTML = '';
        const img = document.createElement('img');
        img.src = coverPreviewUrl;
        img.alt = 'Portada seleccionada';
        preview.appendChild(img);
        const status = bodyEl.querySelector('#cover-status');
        if (status) status.textContent = `Foto lista para guardar: ${file.name}`;
      });
      // Marcas
      bodyEl.querySelector('#add-mark')?.addEventListener('click', () => {
        bodyEl.querySelector('#marks-list').insertAdjacentHTML('beforeend', markRowHtml());
      });
      // Quitar filas / dibujar marca
      bodyEl.addEventListener('click', (e) => {
        const drawBtn = e.target.closest('[data-draw-mark]');
        if (drawBtn) {
          const row = drawBtn.closest('.mark-row');
          if (row) openMarkDrawer(row);
          return;
        }
        const btn = e.target.closest('[data-remove-row]');
        if (btn) btn.closest('.owner-row, .mark-row')?.remove();
      });
      // Quitar resaltado de error al corregir un campo
      form?.addEventListener('input', (e) => {
        if (e.target?.classList) e.target.classList.remove('is-invalid');
      });
      // Enter no debe enviar el formulario
      form?.addEventListener('submit', (e) => {
        e.preventDefault();
        modalEl.querySelector('[data-modal-action="1"]')?.click();
      });
    }
  });
}

function agePreviewText(birthDate, estimated = false) {
  if (!birthDate) return 'Sin fecha de nacimiento';
  const age = calculateAge(birthDate);
  if (!age) return 'Fecha inválida';
  return `${estimated ? '≈ ' : ''}${age.label}`;
}
