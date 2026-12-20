// Florinda · Establo — vista de grupos

import * as db from '../db.js';
import { GROUP_COLORS, GROUP_ICONS, isDefaultGroupId } from '../model.js';
import { html, raw, icon, openModal, confirmDialog, toast } from '../ui.js';

const ICON_LABELS = {
  milk: 'Leche', baby: 'Cría', scale: 'Peso / engorde', cow: 'Ganado', heart: 'Salud',
  shield: 'Cuidados', star: 'Especial', layers: 'General'
};

export async function render(ctx) {
  const { state } = ctx;
  const counts = new Map();
  const activeCounts = new Map();
  for (const a of state.animals) {
    counts.set(a.groupId, (counts.get(a.groupId) || 0) + 1);
    if (a.status === 'active') activeCounts.set(a.groupId, (activeCounts.get(a.groupId) || 0) + 1);
  }
  const groups = state.groups;

  const cards = groups.map((g) => html`
    <div class="group-card" style="--group-color:${raw(g.color)}" data-group-card="${raw(g.id)}" role="button" tabindex="0" aria-label="Abrir grupo ${g.name}">
      <div class="group-top">
        <div class="group-icon">${icon(g.icon || 'layers')}</div>
        <div class="grow">
          <div class="group-name">${g.name}</div>
          <div class="group-desc">${g.description || 'Sin descripción'}</div>
        </div>
      </div>
      <div class="group-foot">
        <span class="group-count"><b>${activeCounts.get(g.id) || 0}</b> activos</span>
        <span class="group-count">· ${counts.get(g.id) || 0} en total</span>
        ${isDefaultGroupId(g.id) ? html`<span class="chip chip-muted" style="margin-left:auto">Por defecto</span>` : ''}
      </div>
      <div class="btn-group" style="margin-top:2px">
        <button type="button" class="btn btn-sm btn-ghost" data-edit-group="${raw(g.id)}">${icon('edit')}Editar</button>
        <button type="button" class="btn btn-sm btn-danger" data-del-group="${raw(g.id)}">${icon('trash')}Eliminar</button>
      </div>
    </div>`).join('');

  return {
    title: 'Grupos',
    subtitle: 'ORGANIZACIÓN DEL ESTABLO',
    html: html`
      <div class="page-head">
        <div>
          <h2>Grupos del ganado</h2>
          <div class="sub">Separa las vacas de ordeño, cría, engorde, toros y más. Cada grupo tiene su propia ficha y colores.</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="new-group">${icon('plus')}Nuevo grupo</button>
        </div>
      </div>
      <div class="group-grid">
        ${raw(cards)}
        <button type="button" class="group-card add" id="new-group-card" style="--group-color:#45f1de">
          <div class="group-icon">${icon('plus')}</div>
          <div class="group-name">Agregar grupo</div>
          <div class="group-desc">Crea una categoría nueva con su color e icono.</div>
        </button>
      </div>
      <div class="callout info" style="margin-top:18px">
        ${icon('info')}
        <div>Los grupos por defecto son <b>Lechería</b>, <b>Cría</b>, <b>Engorde</b>, <b>Toros</b> y <b>Enfermería</b>. Puedes editarlos, agregar los que quieras y mover animales entre grupos.</div>
      </div>`,
    mount(root) {
      const openNew = () => openGroupForm(null, ctx);
      root.querySelector('#new-group')?.addEventListener('click', openNew);
      root.querySelector('#new-group-card')?.addEventListener('click', openNew);

      root.querySelectorAll('[data-edit-group]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const g = state.groups.find((x) => x.id === btn.dataset.editGroup);
          if (g) openGroupForm(g, ctx);
        });
      });
      root.querySelectorAll('[data-del-group]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const g = state.groups.find((x) => x.id === btn.dataset.delGroup);
          if (g) openGroupDelete(g, ctx);
        });
      });
      root.querySelectorAll('[data-group-card]').forEach((card) => {
        const go = () => ctx.navigate(`#/animals?group=${encodeURIComponent(card.dataset.groupCard)}`);
        card.addEventListener('click', (e) => {
          if (e.target.closest('button')) return;
          go();
        });
        card.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
        });
      });
    }
  };
}

export function openGroupForm(group, ctx) {
  const editing = !!group;
  const data = group || { name: '', description: '', color: GROUP_COLORS[Math.floor(Math.random() * GROUP_COLORS.length)], icon: 'layers' };
  let selectedColor = data.color || GROUP_COLORS[0];

  const body = html`
    <form class="form" id="group-form" novalidate>
      <div class="field">
        <label for="g-name">Nombre del grupo <span class="req">*</span></label>
        <input class="input" id="g-name" name="name" maxlength="40" required value="${data.name || ''}" placeholder="Ej.: Lechería, Terneras 2026…">
      </div>
      <div class="field">
        <label for="g-desc">Descripción</label>
        <textarea class="textarea" id="g-desc" name="description" maxlength="160" placeholder="Para qué sirve este grupo">${data.description || ''}</textarea>
      </div>
      <div class="field">
        <span class="label">Color</span>
        <div class="pills" id="color-pills">
          ${GROUP_COLORS.map((c) => html`
            <button type="button" class="pill" data-color="${raw(c)}" style="${raw(c === selectedColor ? `border-color:${c};background:${c}22;color:${c}` : '')}" aria-label="Color ${c}">
              <span class="dot" style="background:${raw(c)};box-shadow:0 0 8px ${raw(c)}"></span>
            </button>`)}
        </div>
        <input type="hidden" name="color" id="g-color" value="${selectedColor}">
      </div>
      <div class="field">
        <label for="g-icon">Icono</label>
        <select class="select" id="g-icon" name="icon">
          ${GROUP_ICONS.map((ico) => html`<option value="${ico}" ${raw(ico === data.icon ? 'selected' : '')}>${ICON_LABELS[ico] || ico}</option>`)}
        </select>
      </div>
      <div class="form-error hidden" id="g-error"></div>
    </form>`;

  const modal = openModal({
    title: editing ? 'Editar grupo' : 'Nuevo grupo',
    subtitle: editing ? 'GRUPO DEL ESTABLO' : 'CREAR GRUPO',
    body,
    actions: [
      { label: 'Cancelar', class: 'btn-ghost' },
      {
        label: editing ? 'Guardar cambios' : 'Crear grupo',
        class: 'btn-primary',
        icon: 'check',
        onClick: async () => {
          const form = modal.body.querySelector('#group-form');
          const nameInput = form.querySelector('#g-name');
          const name = nameInput.value.trim();
          const err = modal.body.querySelector('#g-error');
          if (!name) {
            err.textContent = 'El grupo necesita un nombre.';
            err.classList.remove('hidden');
            nameInput.focus();
            return false;
          }
          const payload = {
            ...(group || {}),
            name,
            description: form.querySelector('#g-desc').value.trim(),
            color: form.querySelector('#g-color').value,
            icon: form.querySelector('#g-icon').value
          };
          try {
            await db.saveGroup(payload);
            toast(editing ? 'Grupo actualizado' : 'Grupo creado', 'success');
            await ctx.refresh();
          } catch (e) {
            err.textContent = e?.message || 'No se pudo guardar el grupo.';
            err.classList.remove('hidden');
            return false;
          }
        }
      }
    ],
    onMount: ({ body: bodyEl, modal: modalEl }) => {
      bodyEl.querySelectorAll('[data-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedColor = btn.dataset.color;
          bodyEl.querySelector('#g-color').value = selectedColor;
          bodyEl.querySelectorAll('[data-color]').forEach((b) => {
            const c = b.dataset.color;
            b.style.borderColor = c === selectedColor ? c : '';
            b.style.background = c === selectedColor ? `${c}22` : '';
            b.style.color = c === selectedColor ? c : '';
          });
        });
      });
      bodyEl.querySelector('#group-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        modalEl.querySelector('[data-modal-action="1"]')?.click();
      });
    }
  });
}

export async function openGroupDelete(group, ctx) {
  const animals = ctx.state.animals.filter((a) => a.groupId === group.id);
  if (!animals.length) {
    const ok = await confirmDialog({
      title: `¿Eliminar "${group.name}"?`,
      message: 'El grupo está vacío. Esta acción no se puede deshacer.',
      confirmText: 'Eliminar grupo',
      danger: true
    });
    if (!ok) return;
    await db.deleteGroup(group.id);
    toast('Grupo eliminado', 'success');
    await ctx.refresh();
    return;
  }

  const others = ctx.state.groups.filter((g) => g.id !== group.id);
  const body = html`
    <div class="callout danger">${icon('alert')}<div>El grupo <b>${group.name}</b> tiene <b>${animals.length}</b> animal${animals.length === 1 ? '' : 'es'}. Para eliminarlo, elige a qué grupo moverlos.</div></div>
    <div class="field" style="margin-top:12px">
      <label for="dest-group">Mover animales a</label>
      <select class="select" id="dest-group">
        ${others.map((g) => html`<option value="${g.id}">${g.name}</option>`)}
      </select>
    </div>`;
  const modal = openModal({
    title: `Eliminar "${group.name}"`,
    subtitle: 'REASIGNAR ANIMALES',
    size: 'modal-sm',
    body,
    actions: [
      { label: 'Cancelar', class: 'btn-ghost' },
      {
        label: 'Mover y eliminar', class: 'btn-danger', icon: 'trash',
        onClick: async () => {
          const dest = modal.body.querySelector('#dest-group')?.value;
          if (!dest) { toast('No hay grupo destino', 'error'); return false; }
          try {
            await db.deleteGroup(group.id, dest);
            toast('Grupo eliminado y animales reasignados', 'success');
            await ctx.refresh();
          } catch (e) {
            toast(e?.message || 'No se pudo eliminar', 'error');
            return false;
          }
        }
      }
    ]
  });
}
