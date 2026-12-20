// Florinda · Establo — reproducción, preñez y partos

import * as db from '../db.js';
import {
  REPRO_TYPES, reproTypeInfo, activePregnancy, calcDueDate, daysUntil,
  GESTATION_DAYS
} from '../model.js';
import { html, raw, icon, toast, confirmDialog, openModal, todayInput, fmtDate } from '../ui.js';
import { uid, daysBetween } from '../utils.js';
import { animalPicker, groupMap } from './shared.js';

function reproTypeOptions(selected = 'inseminacion') {
  return REPRO_TYPES.map((t) => html`<option value="${t.id}" ${raw(t.id === selected ? 'selected' : '')}>${t.label}</option>`).join('');
}

function reproFields(animal, state, rec = {}) {
  const males = state.animals.filter((a) => a.sex === 'M' && a.id !== animal?.id);
  const calves = state.animals.filter((a) => a.id !== animal?.id && a.sex === 'F' || (a.id !== animal?.id && a.category === 'ternero'));
  const selectedCalves = new Set(rec.calfIds || []);
  const selectedType = rec.type || 'inseminacion';
  const show = (types) => types.includes(selectedType);

  return html`
    <div class="form-grid cols-3">
      <div class="field">
        <label for="r-date">Fecha <span class="req">*</span></label>
        <input class="input" id="r-date" type="date" value="${rec.date || todayInput()}" required>
      </div>
      <div class="field">
        <label for="r-type">Tipo de evento</label>
        <select class="select" id="r-type">${raw(reproTypeOptions(selectedType))}</select>
      </div>
      <div class="field" data-repro-field="result">
        <label for="r-result">Resultado / observación</label>
        <input class="input" id="r-result" maxlength="80" value="${rec.result || ''}" placeholder="Ej.: preñada, repetida…">
      </div>
      <div class="field" data-repro-field="bull">
        <label for="r-bull">Toro registrado</label>
        <select class="select" id="r-bull">
          <option value="">Ninguno / no aplica</option>
          ${males.map((m) => html`<option value="${m.id}" ${raw(m.id === rec.bullId ? 'selected' : '')}>${m.name || 'Sin nombre'}${m.number ? ` · N.º ${m.number}` : ''}</option>`)}
        </select>
      </div>
      <div class="field" data-repro-field="bull">
        <label for="r-bull-ext">Toro externo / pajilla</label>
        <input class="input" id="r-bull-ext" maxlength="80" value="${rec.bullExternal || ''}" placeholder="Ej.: Holstein #77, Angus rojo">
      </div>
      <div class="field" data-repro-field="due">
        <label for="r-due">Fecha probable de parto</label>
        <div class="input-group">
          <input class="input" id="r-due" type="date" value="${rec.dueDate || ''}">
          <button type="button" class="btn btn-sm btn-ghost" id="r-calc-due" title="Calcular +283 días desde la fecha">${icon('refresh')}+${GESTATION_DAYS}d</button>
        </div>
        <div class="help">Se calcula sumando ${GESTATION_DAYS} días a la fecha de servicio/inseminación.</div>
      </div>
      <div class="field full" data-repro-field="calves">
        <label for="r-calves">Crías nacidas (opcional)</label>
        <select class="select" id="r-calves" multiple size="4" style="min-height:96px">
          ${calves.map((c) => html`<option value="${c.id}" ${raw(selectedCalves.has(c.id) ? 'selected' : '')}>${c.name || 'Sin nombre'}${c.number ? ` · N.º ${c.number}` : ''}${c.sex === 'M' ? ' (macho)' : ' (hembra)'}</option>`)}
        </select>
        <div class="help">Si marcas crías, se les asignará automáticamente esta madre.</div>
      </div>
      <div class="field full">
        <label for="r-notes">Notas</label>
        <input class="input" id="r-notes" maxlength="200" value="${rec.notes || ''}" placeholder="Observaciones del evento">
      </div>
    </div>`;
}

function syncReproFields(root) {
  const type = root.querySelector('#r-type')?.value || 'inseminacion';
  const show = (types) => types.includes(type);
  root.querySelectorAll('[data-repro-field="bull"]').forEach((el) => el.classList.toggle('hidden', !show(['monta', 'inseminacion'])));
  root.querySelectorAll('[data-repro-field="due"]').forEach((el) => el.classList.toggle('hidden', !show(['monta', 'inseminacion', 'prenez'])));
  root.querySelectorAll('[data-repro-field="result"]').forEach((el) => el.classList.toggle('hidden', !show(['monta', 'inseminacion', 'prenez', 'aborto', 'parto'])));
  root.querySelectorAll('[data-repro-field="calves"]').forEach((el) => el.classList.toggle('hidden', !show(['parto'])));
}

function autoDueDate(root, force = false) {
  const type = root.querySelector('#r-type')?.value;
  const date = root.querySelector('#r-date')?.value;
  const due = root.querySelector('#r-due');
  if (!due || !date) return;
  if (force || !due.value) {
    if (type === 'monta' || type === 'inseminacion') due.value = calcDueDate(date) || '';
  }
}

function readReproFields(root) {
  const v = (sel) => root.querySelector(sel)?.value?.trim() ?? '';
  const calves = root.querySelector('#r-calves');
  return {
    date: v('#r-date'),
    type: v('#r-type') || 'otro',
    bullId: v('#r-bull'),
    bullExternal: v('#r-bull-ext'),
    result: v('#r-result'),
    dueDate: v('#r-due'),
    calfIds: calves ? Array.from(calves.selectedOptions).map((o) => o.value) : [],
    notes: v('#r-notes')
  };
}

async function saveReproEvent(animalId, data, ctx) {
  const animal = await db.getAnimal(animalId);
  if (!animal) throw new Error('El animal no existe.');
  if (!data.date) throw new Error('La fecha es obligatoria.');
  const record = { id: uid('rep'), ...data };
  if ((data.type === 'monta' || data.type === 'inseminacion') && !data.dueDate) {
    record.dueDate = calcDueDate(data.date) || '';
  }
  animal.reproduction = [...(animal.reproduction || []), record];

  // Efectos automáticos
  if (data.type === 'parto') {
    if (!animal.milk) animal.milk = { lactationStart: '', dryOffDate: '', records: [] };
    if (!animal.milk.lactationStart || data.date >= animal.milk.lactationStart) {
      animal.milk.lactationStart = data.date;
      animal.milk.dryOffDate = '';
    }
    for (const calfId of data.calfIds || []) {
      const calf = await db.getAnimal(calfId);
      if (!calf) continue;
      if (!calf.motherId) calf.motherId = animal.id;
      if (data.bullId && !calf.fatherId) calf.fatherId = data.bullId;
      await db.saveAnimal(calf);
    }
  }
  if (data.type === 'secado') {
    if (!animal.milk) animal.milk = { lactationStart: '', dryOffDate: '', records: [] };
    animal.milk.dryOffDate = data.date;
  }
  if (data.type === 'aborto' || data.type === 'parto') {
    // El embarazo activo se cierra solo por la lógica de activePregnancy.
  }
  await db.saveAnimal(animal);
  return record;
}

/* ---------------- Vista global ---------------- */
export async function render(ctx) {
  const { state } = ctx;
  const gm = groupMap(state);
  const today = new Date();
  const year = today.getFullYear();

  const pregnancies = [];
  let birthsYear = 0;
  const events = [];
  for (const a of state.animals) {
    if (a.status !== 'active') continue;
    const preg = activePregnancy(a);
    if (preg) pregnancies.push({ a, preg, days: preg.dueDate ? daysUntil(preg.dueDate, today) : null });
    for (const r of a.reproduction || []) {
      events.push({ a, r });
      if (r.type === 'parto' && (r.date || '').startsWith(String(year))) birthsYear++;
    }
  }
  pregnancies.sort((x, y) => String(x.preg.dueDate || '9999').localeCompare(String(y.preg.dueDate || '9999')));
  events.sort((x, y) => String(y.r.date).localeCompare(String(x.r.date)));
  const upcoming = pregnancies.filter((p) => p.days != null && p.days <= 30);

  return {
    title: 'Reproducción',
    subtitle: 'PREÑECES, PARTOS Y SERVICIOS',
    html: html`
      <div class="page-head">
        <div>
          <h2>Reproducción</h2>
          <div class="sub">Control de celos, montas, inseminaciones, preñez, partos y secado.</div>
        </div>
        <div class="page-actions">
          <button type="button" class="btn btn-primary" id="new-repro">${icon('plus')}Registrar evento</button>
        </div>
      </div>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat violet"><div class="stat-icon">${icon('baby')}</div><div><div class="stat-label">Preñadas</div><div class="stat-value">${pregnancies.length}</div><div class="stat-hint">hembras con preñez activa</div></div></div>
        <div class="stat amber"><div class="stat-icon">${icon('calendar')}</div><div><div class="stat-label">Partos próximos</div><div class="stat-value">${upcoming.length}<small>en 30 días</small></div><div class="stat-hint">revisa fechas probables</div></div></div>
        <div class="stat green"><div class="stat-icon">${icon('baby')}</div><div><div class="stat-label">Partos en ${year}</div><div class="stat-value">${birthsYear}</div><div class="stat-hint">nacimientos registrados</div></div></div>
        <div class="stat"><div class="stat-icon">${icon('book')}</div><div><div class="stat-label">Eventos</div><div class="stat-value">${events.length}</div><div class="stat-hint">en el historial</div></div></div>
      </div>

      <div class="section-title">Preñeces activas</div>
      ${pregnancies.length ? html`
        <div class="quick-grid" style="margin-bottom:18px">
          ${pregnancies.map(({ a, preg, days }) => {
            const elapsed = preg.serviceDate ? Math.max(0, Math.min(GESTATION_DAYS, daysBetween(preg.serviceDate, today) || 0)) : 0;
            const pct = Math.round((elapsed / GESTATION_DAYS) * 100);
            const overdue = days != null && days < 0;
            const soon = days != null && days <= 14;
            return html`
              <div class="quick-card" style="border-color:${raw(overdue ? 'rgba(255,97,112,.4)' : soon ? 'rgba(255,180,84,.35)' : 'var(--line)')}">
                <div class="qc-head">
                  <span class="chip ${raw(preg.confirmed ? 'chip-violet' : 'chip-cyan')}">${preg.confirmed ? 'Preñez confirmada' : 'Servicio'}</span>
                  <a class="qc-num" href="#/animal/${raw(a.id)}?tab=reproduccion">${a.name || 'Sin nombre'}${a.number ? ` · ${a.number}` : ''}</a>
                </div>
                <div class="animal-meta">
                  <span>Servicio: ${preg.serviceDate ? fmtDate(preg.serviceDate) : '—'}</span>
                  <span>· Parto: <b>${preg.dueDate ? fmtDate(preg.dueDate) : '—'}</b></span>
                </div>
                <div class="progress"><span style="width:${pct}%"></span></div>
                <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px">
                  <span class="muted">${pct}% de gestación</span>
                  <span class="mono" style="color:${raw(overdue || soon ? 'var(--amber)' : 'var(--cyan)')}">${days == null ? '' : days < 0 ? `Vencido hace ${Math.abs(days)} d` : `Faltan ${days} d`}</span>
                </div>
              </div>`;
          })}
        </div>` : html`<div class="note" style="margin-bottom:16px">No hay preñeces activas registradas. Registra una monta o inseminación y la fecha probable de parto se calcula automáticamente (+${GESTATION_DAYS} días).</div>`}

      <div class="section-title">Historial de eventos</div>
      ${events.length ? html`
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Fecha</th><th>Animal</th><th>Tipo</th><th>Toro</th><th>Resultado</th><th>Parto probable</th><th></th></tr></thead>
            <tbody>
              ${events.map(({ a, r }) => {
                const t = reproTypeInfo(r.type);
                const bull = r.bullId ? (state.animals.find((x) => x.id === r.bullId)?.name || '—') : (r.bullExternal || '—');
                return html`
                  <tr>
                    <td>${fmtDate(r.date)}</td>
                    <td><a href="#/animal/${raw(a.id)}?tab=reproduccion"><b>${a.name || 'Sin nombre'}</b>${a.number ? html` <span class="muted mono">N.º ${a.number}</span>` : ''}</a></td>
                    <td><span class="chip ${raw(r.type === 'parto' ? 'chip-green' : r.type === 'aborto' ? 'chip-red' : 'chip-violet')}">${t.label}</span></td>
                    <td class="muted">${bull}</td>
                    <td class="muted">${r.result || '—'}</td>
                    <td class="muted">${r.dueDate ? fmtDate(r.dueDate) : '—'}</td>
                    <td class="actions"><a class="btn btn-sm btn-ghost" href="#/animal/${raw(a.id)}?tab=reproduccion">${icon('eye')}Ver</a></td>
                  </tr>`;
              })}
            </tbody>
          </table>
        </div>` : html`
        <div class="empty">
          <div class="empty-icon">${icon('baby')}</div>
          <div class="empty-title">Sin eventos reproductivos</div>
          <div class="empty-text">Registra celos, montas, inseminaciones, preñez y partos para llevar el control reproductivo del establo.</div>
          <button type="button" class="btn btn-primary" id="empty-repro">${icon('plus')}Registrar primer evento</button>
        </div>`}`,
    mount(root) {
      const open = () => openReproGlobalModal(ctx);
      root.querySelector('#new-repro')?.addEventListener('click', open);
      root.querySelector('#empty-repro')?.addEventListener('click', open);
    }
  };
}

function openReproGlobalModal(ctx) {
  const { state } = ctx;
  const body = html`
    <form class="form" id="repro-global-form">
      <div class="field">
        <label for="animalId">Animal <span class="req">*</span></label>
        ${raw(animalPicker(state.animals.filter((a) => a.status === 'active'), { name: 'animalId', selected: '', placeholder: 'Elige el animal…', allowEmpty: true }))}
      </div>
      <div class="section-title" style="margin-top:4px">Datos del evento</div>
      <div id="repro-fields">${raw(reproFields(null, state, {}))}</div>
      <div class="form-error hidden" id="r-error"></div>
    </form>`;

  const modal = openModal({
    title: 'Registrar evento reproductivo',
    subtitle: 'REPRODUCCIÓN',
    size: 'modal-lg',
    body,
    actions: [
      { label: 'Cancelar', class: 'btn-ghost' },
      {
        label: 'Guardar evento', class: 'btn-primary', icon: 'check',
        onClick: async () => {
          const err = modal.body.querySelector('#r-error');
          err.classList.add('hidden');
          const animalId = modal.body.querySelector('#animalId')?.value;
          if (!animalId) { err.textContent = 'Selecciona un animal.'; err.classList.remove('hidden'); return false; }
          const animal = ctx.state.animals.find((a) => a.id === animalId);
          // Los campos de toro/crías usan la lista global, así que sirven para cualquier animal.
          const data = readReproFields(modal.body);
          if (!data.date) { err.textContent = 'La fecha es obligatoria.'; err.classList.remove('hidden'); return false; }
          try {
            await saveReproEvent(animalId, data, ctx);
            toast(`Evento guardado para ${animal?.name || 'el animal'}`, 'success');
            await ctx.refresh();
          } catch (e) {
            err.textContent = e?.message || 'No se pudo guardar el evento.';
            err.classList.remove('hidden');
            return false;
          }
        }
      }
    ],
    onMount: ({ body: bodyEl, modal: modalEl }) => {
      const fields = bodyEl.querySelector('#repro-fields');
      syncReproFields(fields);
      autoDueDate(fields);
      fields.querySelector('#r-type')?.addEventListener('change', () => { syncReproFields(fields); autoDueDate(fields, true); });
      fields.querySelector('#r-date')?.addEventListener('change', () => autoDueDate(fields, true));
      fields.querySelector('#r-calc-due')?.addEventListener('click', () => autoDueDate(fields, true));
      modalEl.querySelector('#repro-global-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        modalEl.querySelector('[data-modal-action="1"]')?.click();
      });
    }
  });
}

/* ---------------- Panel dentro de la ficha del animal ---------------- */
export function renderAnimalPanel(animal, ctx) {
  const { state } = ctx;
  const today = new Date();
  const preg = activePregnancy(animal);
  const records = [...(animal.reproduction || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const calves = state.animals.filter((a) => a.id !== animal.id);
  const preview = preg?.dueDate ? (() => {
    const days = daysUntil(preg.dueDate, today);
    const elapsed = preg.serviceDate ? Math.max(0, Math.min(GESTATION_DAYS, daysBetween(preg.serviceDate, today) || 0)) : 0;
    const pct = Math.round((elapsed / GESTATION_DAYS) * 100);
    return { days, pct };
  })() : null;

  return html`
    ${preg ? html`
      <div class="panel" style="margin-bottom:14px;border-color:rgba(181,140,255,.35)">
        <div class="panel-head"><h3>Preñez activa</h3><span class="chip ${raw(preg.confirmed ? 'chip-violet' : 'chip-cyan')}" style="margin-left:auto">${preg.confirmed ? 'Confirmada' : 'Servicio registrado'}</span></div>
        <div class="panel-body">
          <div class="kv-grid" style="margin-bottom:10px">
            <div class="kv"><span class="k">Fecha de servicio</span><span class="v">${preg.serviceDate ? fmtDate(preg.serviceDate) : '—'}</span></div>
            <div class="kv"><span class="k">Parto probable</span><span class="v"><b>${preg.dueDate ? fmtDate(preg.dueDate) : '—'}</b></span></div>
            <div class="kv"><span class="k">Faltan</span><span class="v" style="color:${raw(preview?.days != null && preview.days < 0 ? 'var(--red)' : 'var(--amber)')}">${preview?.days == null ? '—' : preview.days < 0 ? `Vencido hace ${Math.abs(preview.days)} días` : `${preview.days} días`}</span></div>
            <div class="kv"><span class="k">Gestación</span><span class="v">${preview ? `${preview.pct}%` : '—'}</span></div>
          </div>
          ${preview ? html`<div class="progress"><span style="width:${preview.pct}%"></span></div>` : ''}
        </div>
      </div>` : ''}

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Registrar evento reproductivo</h3></div>
      <div class="panel-body">
        <form id="repro-form">
          <div id="repro-fields">${raw(reproFields(animal, state, {}))}</div>
          <div style="margin-top:12px"><button type="submit" class="btn btn-primary">${icon('plus')}Guardar evento</button></div>
        </form>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Historial reproductivo <span class="muted">(${records.length})</span></h3></div>
      <div class="panel-body">
        ${records.length ? html`
          <div class="timeline">
            ${records.map((r) => {
              const t = reproTypeInfo(r.type);
              const bull = r.bullId ? (state.animals.find((x) => x.id === r.bullId)?.name || '') : (r.bullExternal || '');
              const calfNames = (r.calfIds || []).map((id) => state.animals.find((x) => x.id === id)?.name).filter(Boolean);
              return html`
                <div class="timeline-item">
                  <div class="timeline-date">${fmtDate(r.date)}</div>
                  <div class="timeline-mid"><span class="timeline-dot violet"></span></div>
                  <div class="timeline-body">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                      <h4>${t.label}</h4>
                      ${r.result ? html`<span class="chip">${r.result}</span>` : ''}
                      <button type="button" class="btn btn-sm btn-icon btn-danger" style="margin-left:auto" data-del-repro="${raw(r.id)}" title="Eliminar">${icon('trash')}</button>
                    </div>
                    ${bull ? html`<p>Toro: ${bull}</p>` : ''}
                    ${r.dueDate ? html`<p>Parto probable: ${fmtDate(r.dueDate)}</p>` : ''}
                    ${calfNames.length ? html`<p>Crías: ${calfNames.join(', ')}</p>` : ''}
                    ${r.notes ? html`<p>${r.notes}</p>` : ''}
                  </div>
                </div>`;
            })}
          </div>` : html`<div class="note">Sin eventos reproductivos registrados.</div>`}
      </div>
    </div>`;
}

export function mountAnimalPanel(root, animal, ctx) {
  const fields = root.querySelector('#repro-form #repro-fields');
  if (fields) {
    syncReproFields(fields);
    autoDueDate(fields);
    fields.querySelector('#r-type')?.addEventListener('change', () => { syncReproFields(fields); autoDueDate(fields, true); });
    fields.querySelector('#r-date')?.addEventListener('change', () => autoDueDate(fields, true));
    fields.querySelector('#r-calc-due')?.addEventListener('click', () => autoDueDate(fields, true));
  }

  root.querySelector('#repro-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = readReproFields(fields || e.currentTarget);
    if (!data.date) { toast('La fecha es obligatoria.', 'error'); return; }
    try {
      await saveReproEvent(animal.id, data, ctx);
      toast('Evento reproductivo guardado', 'success');
      await ctx.refresh();
    } catch (err) {
      toast(err?.message || 'No se pudo guardar', 'error');
    }
  });

  root.querySelectorAll('[data-del-repro]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: '¿Eliminar este evento?', message: 'Se borrará del historial reproductivo del animal.', confirmText: 'Eliminar', danger: true });
      if (!ok) return;
      const fresh = await db.getAnimal(animal.id);
      if (!fresh) return;
      fresh.reproduction = (fresh.reproduction || []).filter((r) => r.id !== btn.dataset.delRepro);
      await db.saveAnimal(fresh);
      toast('Evento eliminado', 'success');
      await ctx.refresh();
    });
  });
}
