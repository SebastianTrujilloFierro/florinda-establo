// Florinda · Establo — salud, vacunas, tratamientos y retiros

import * as db from '../db.js';
import {
  HEALTH_TYPES, healthTypeInfo, healthWithdrawals, daysUntil
} from '../model.js';
import { html, raw, icon, toast, confirmDialog, openModal, todayInput, fmtDate } from '../ui.js';
import { uid } from '../utils.js';
import { animalPicker, groupMap } from './shared.js';

function typeOptions(selected = 'vacuna') {
  return HEALTH_TYPES.map((t) => html`<option value="${t.id}" ${raw(t.id === selected ? 'selected' : '')}>${t.label}</option>`).join('');
}

function healthFields(rec = {}) {
  return html`
    <div class="form-grid cols-3">
      <div class="field">
        <label for="h-date">Fecha <span class="req">*</span></label>
        <input class="input" id="h-date" name="date" type="date" value="${rec.date || todayInput()}" required>
      </div>
      <div class="field">
        <label for="h-type">Tipo</label>
        <select class="select" id="h-type" name="type">${raw(typeOptions(rec.type || 'vacuna'))}</select>
      </div>
      <div class="field">
        <label for="h-product">Producto / vacuna</label>
        <input class="input" id="h-product" name="product" maxlength="80" value="${rec.product || ''}" placeholder="Ej.: Aftosa, Ivermectina">
      </div>
      <div class="field">
        <label for="h-dose">Dosis</label>
        <input class="input" id="h-dose" name="dose" maxlength="40" value="${rec.dose || ''}" placeholder="Ej.: 2 ml">
      </div>
      <div class="field">
        <label for="h-vet">Veterinario</label>
        <input class="input" id="h-vet" name="vet" maxlength="80" value="${rec.vet || ''}" placeholder="Opcional">
      </div>
      <div class="field">
        <label for="h-next">Próximo control / refuerzo</label>
        <input class="input" id="h-next" name="nextDate" type="date" value="${rec.nextDate || ''}">
      </div>
      <div class="field">
        <label for="h-wm">Retiro de leche (días)</label>
        <input class="input" id="h-wm" name="withdrawalMilkDays" type="number" min="0" step="1" value="${rec.withdrawalMilkDays ?? 0}">
        <div class="help">Días que la leche no se puede usar.</div>
      </div>
      <div class="field">
        <label for="h-wc">Retiro de carne (días)</label>
        <input class="input" id="h-wc" name="withdrawalMeatDays" type="number" min="0" step="1" value="${rec.withdrawalMeatDays ?? 0}">
        <div class="help">Días que la carne no se puede consumir.</div>
      </div>
      <div class="field">
        <label for="h-notes">Notas</label>
        <input class="input" id="h-notes" name="notes" maxlength="200" value="${rec.notes || ''}" placeholder="Observaciones">
      </div>
    </div>`;
}

function readHealthFields(root) {
  const v = (sel) => root.querySelector(sel)?.value?.trim() ?? '';
  return {
    date: v('#h-date'),
    type: v('#h-type') || 'otro',
    product: v('#h-product'),
    dose: v('#h-dose'),
    vet: v('#h-vet'),
    nextDate: v('#h-next'),
    withdrawalMilkDays: Math.max(0, Math.trunc(Number(v('#h-wm')) || 0)),
    withdrawalMeatDays: Math.max(0, Math.trunc(Number(v('#h-wc')) || 0)),
    notes: v('#h-notes')
  };
}

/* ---------------- Vista global ---------------- */
export async function render(ctx) {
  const { state } = ctx;
  const gm = groupMap(state);
  const today = new Date();
  const events = [];
  let activeWMilk = 0;
  let activeWMeat = 0;
  let upcoming = 0;

  for (const a of state.animals) {
    const w = healthWithdrawals(a, today);
    if (w.activeMilk) activeWMilk++;
    if (w.activeMeat) activeWMeat++;
    for (const h of a.health || []) {
      events.push({ a, h });
      if (h.nextDate) {
        const d = daysUntil(h.nextDate, today);
        if (d != null && d <= 30) upcoming++;
      }
    }
  }
  events.sort((x, y) => String(y.h.date).localeCompare(String(x.h.date)));

  const withdrawalAnimals = state.animals
    .map((a) => ({ a, w: healthWithdrawals(a, today) }))
    .filter(({ w }) => w.activeMilk || w.activeMeat);

  return {
    title: 'Salud',
    subtitle: 'VACUNAS, TRATAMIENTOS Y RETIROS',
    html: html`
      <div class="page-head">
        <div>
          <h2>Salud del ganado</h2>
          <div class="sub">Vacunas, tratamientos, controles veterinarios y períodos de retiro.</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="new-health">${icon('plus')}Registrar evento</button>
        </div>
      </div>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="stat-icon">${icon('syringe')}</div><div><div class="stat-label">Eventos de salud</div><div class="stat-value">${events.length}</div><div class="stat-hint">en todo el establo</div></div></div>
        <div class="stat red"><div class="stat-icon">${icon('milk')}</div><div><div class="stat-label">Leche en retiro</div><div class="stat-value">${activeWMilk}<small>animal${activeWMilk === 1 ? '' : 'es'}</small></div><div class="stat-hint">no usar la leche</div></div></div>
        <div class="stat amber"><div class="stat-icon">${icon('alert')}</div><div><div class="stat-label">Carne en retiro</div><div class="stat-value">${activeWMeat}<small>animal${activeWMeat === 1 ? '' : 'es'}</small></div><div class="stat-hint">no consumir carne</div></div></div>
        <div class="stat violet"><div class="stat-icon">${icon('calendar')}</div><div><div class="stat-label">Controles próximos</div><div class="stat-value">${upcoming}</div><div class="stat-hint">en los próximos 30 días</div></div></div>
      </div>

      ${withdrawalAnimals.length ? html`
        <div class="panel" style="margin-bottom:16px">
          <div class="panel-head"><h3>Retiros activos</h3></div>
          <div class="panel-body alert-list">
            ${withdrawalAnimals.map(({ a, w }) => html`
              <div class="alert-row ${raw(w.activeMilk ? 'urgent' : 'warn')}">
                <div class="alert-icon">${icon('alert')}</div>
                <div class="alert-body">
                  <div class="alert-title"><a href="#/animal/${raw(a.id)}?tab=salud">${a.name || 'Sin nombre'}</a> ${a.number ? html`<span class="muted mono">N.º ${a.number}</span>` : ''}</div>
                  <div class="alert-text">
                    ${w.activeMilk ? html`Leche en retiro hasta <b>${fmtDate(w.milkUntil)}</b>. ` : ''}
                    ${w.activeMeat ? html`Carne en retiro hasta <b>${fmtDate(w.meatUntil)}</b>.` : ''}
                  </div>
                </div>
              </div>`)}
          </div>
        </div>` : ''}

      ${events.length ? html`
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Fecha</th><th>Animal</th><th>Tipo</th><th>Producto</th><th>Dosis</th><th>Retiros</th><th>Próximo</th><th></th></tr></thead>
            <tbody>
              ${events.map(({ a, h }) => {
                const t = healthTypeInfo(h.type);
                return html`
                  <tr>
                    <td>${fmtDate(h.date)}</td>
                    <td><a href="#/animal/${raw(a.id)}?tab=salud"><b>${a.name || 'Sin nombre'}</b>${a.number ? html` <span class="muted mono">N.º ${a.number}</span>` : ''}</a></td>
                    <td><span class="chip chip-cyan">${t.label}</span></td>
                    <td>${h.product || '—'}</td>
                    <td class="muted">${h.dose || '—'}</td>
                    <td class="muted">${h.withdrawalMilkDays ? `Leche ${h.withdrawalMilkDays} d` : ''}${h.withdrawalMilkDays && h.withdrawalMeatDays ? ' · ' : ''}${h.withdrawalMeatDays ? `Carne ${h.withdrawalMeatDays} d` : ''}${!h.withdrawalMilkDays && !h.withdrawalMeatDays ? '—' : ''}</td>
                    <td class="muted">${h.nextDate ? fmtDate(h.nextDate) : '—'}</td>
                    <td class="actions"><a class="btn btn-sm btn-ghost" href="#/animal/${raw(a.id)}?tab=salud">${icon('eye')}Ver</a></td>
                  </tr>`;
              })}
            </tbody>
          </table>
        </div>` : html`
        <div class="empty">
          <div class="empty-icon">${icon('heart')}</div>
          <div class="empty-title">Sin eventos de salud</div>
          <div class="empty-text">Registra vacunas, tratamientos y chequeos para llevar el historial y controlar los retiros de leche y carne.</div>
          <button type="button" class="btn btn-primary" id="empty-health">${icon('plus')}Registrar primer evento</button>
        </div>`}

      <div class="callout info" style="margin-top:16px">${icon('info')}<div>Los retiros se calculan solos: si anotas 3 días de retiro de leche en un tratamiento, Florinda te avisa hasta cuándo no debes usar esa leche.</div></div>`,
    mount(root) {
      const open = () => openHealthGlobalModal(ctx);
      root.querySelector('#new-health')?.addEventListener('click', open);
      root.querySelector('#empty-health')?.addEventListener('click', open);
    }
  };
}

function openHealthGlobalModal(ctx) {
  const { state } = ctx;
  const body = html`
    <form class="form" id="health-global-form">
      <div class="field">
        <label for="h-animal">Animal <span class="req">*</span></label>
        ${raw(animalPicker(state.animals, { name: 'animalId', selected: '', placeholder: 'Elige el animal…' }))}
      </div>
      <div class="section-title" style="margin-top:4px">Datos del evento</div>
      ${raw(healthFields({}))}
      <div class="form-error hidden" id="h-error"></div>
    </form>`;

  const modal = openModal({
    title: 'Registrar evento de salud',
    subtitle: 'SALUD DEL GANADO',
    size: 'modal-lg',
    body,
    actions: [
      { label: 'Cancelar', class: 'btn-ghost' },
      {
        label: 'Guardar evento', class: 'btn-primary', icon: 'check',
        onClick: async () => {
          const animalId = modal.body.querySelector('#h-animal')?.value;
          const err = modal.body.querySelector('#h-error');
          if (!animalId) { err.textContent = 'Selecciona un animal.'; err.classList.remove('hidden'); return false; }
          const data = readHealthFields(modal.body);
          if (!data.date) { err.textContent = 'La fecha es obligatoria.'; err.classList.remove('hidden'); return false; }
          const animal = await db.getAnimal(animalId);
          if (!animal) { err.textContent = 'El animal ya no existe.'; err.classList.remove('hidden'); return false; }
          animal.health = [...(animal.health || []), { id: uid('hlt'), ...data }];
          await db.saveAnimal(animal);
          toast(`Evento de salud guardado para ${animal.name || 'el animal'}`, 'success');
          await ctx.refresh();
        }
      }
    ],
    onMount: ({ modal: modalEl }) => {
      modalEl.querySelector('#health-global-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        modalEl.querySelector('[data-modal-action="1"]')?.click();
      });
    }
  });
}

/* ---------------- Panel dentro de la ficha del animal ---------------- */
export function renderAnimalPanel(animal, ctx) {
  const today = new Date();
  const w = healthWithdrawals(animal, today);
  const records = [...(animal.health || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const upcoming = records.filter((h) => {
    if (!h.nextDate) return false;
    const d = daysUntil(h.nextDate, today);
    return d != null && d <= 60;
  });

  return html`
    ${w.activeMilk || w.activeMeat ? html`
      <div class="callout danger" style="margin-bottom:14px">
        ${icon('alert')}
        <div>
          <b>Retiro activo.</b>
          ${w.activeMilk ? html` No usar la leche hasta <b>${fmtDate(w.milkUntil)}</b>.` : ''}
          ${w.activeMeat ? html` No destinar a consumo la carne hasta <b>${fmtDate(w.meatUntil)}</b>.` : ''}
        </div>
      </div>` : ''}

    ${upcoming.length ? html`
      <div class="callout" style="margin-bottom:14px">
        ${icon('calendar')}
        <div><b>Próximos controles:</b> ${upcoming.map((h) => `${h.product || healthTypeInfo(h.type).label} → ${fmtDate(h.nextDate)}`).join(' · ')}</div>
      </div>` : ''}

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Registrar evento de salud</h3></div>
      <div class="panel-body">
        <form id="health-form">
          ${raw(healthFields({}))}
          <div style="margin-top:12px"><button type="submit" class="btn btn-primary">${icon('plus')}Guardar evento</button></div>
        </form>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Historial de salud <span class="muted">(${records.length})</span></h3></div>
      <div class="panel-body">
        ${records.length ? html`
          <div class="timeline">
            ${records.map((h) => {
              const t = healthTypeInfo(h.type);
              return html`
                <div class="timeline-item">
                  <div class="timeline-date">${fmtDate(h.date)}</div>
                  <div class="timeline-mid"><span class="timeline-dot red"></span></div>
                  <div class="timeline-body">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                      <h4>${t.label}${h.product ? `: ${h.product}` : ''}</h4>
                      ${h.dose ? html`<span class="chip">${h.dose}</span>` : ''}
                      <button type="button" class="btn btn-sm btn-icon btn-danger" style="margin-left:auto" data-del-health="${raw(h.id)}" title="Eliminar">${icon('trash')}</button>
                    </div>
                    ${h.vet ? html`<p>Veterinario: ${h.vet}</p>` : ''}
                    ${(h.withdrawalMilkDays || h.withdrawalMeatDays) ? html`<p>Retiro: ${h.withdrawalMilkDays ? `leche ${h.withdrawalMilkDays} días` : ''}${h.withdrawalMilkDays && h.withdrawalMeatDays ? ' · ' : ''}${h.withdrawalMeatDays ? `carne ${h.withdrawalMeatDays} días` : ''}</p>` : ''}
                    ${h.nextDate ? html`<p>Próximo control: ${fmtDate(h.nextDate)}</p>` : ''}
                    ${h.notes ? html`<p>${h.notes}</p>` : ''}
                  </div>
                </div>`;
            })}
          </div>` : html`<div class="note">Sin eventos de salud registrados.</div>`}
      </div>
    </div>`;
}

export function mountAnimalPanel(root, animal, ctx) {
  root.querySelector('#health-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = readHealthFields(form);
    if (!data.date) { toast('La fecha es obligatoria.', 'error'); return; }
    const fresh = await db.getAnimal(animal.id);
    if (!fresh) return;
    fresh.health = [...(fresh.health || []), { id: uid('hlt'), ...data }];
    await db.saveAnimal(fresh);
    toast('Evento de salud guardado', 'success');
    await ctx.refresh();
  });

  root.querySelectorAll('[data-del-health]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: '¿Eliminar este evento?', message: 'Se borrará del historial de salud del animal.', confirmText: 'Eliminar', danger: true });
      if (!ok) return;
      const fresh = await db.getAnimal(animal.id);
      if (!fresh) return;
      fresh.health = (fresh.health || []).filter((h) => h.id !== btn.dataset.delHealth);
      await db.saveAnimal(fresh);
      toast('Evento eliminado', 'success');
      await ctx.refresh();
    });
  });
}
