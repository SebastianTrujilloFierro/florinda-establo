// Florinda · Establo — ordeño y producción de leche

import * as db from '../db.js';
import {
  DEFAULT_GROUP_IDS, milkTotals, milkLastDays, calculateAge
} from '../model.js';
import { html, raw, icon, toast, confirmDialog, todayInput, fmtDate } from '../ui.js';
import { uid, addDays, toDateISO } from '../utils.js';
import { lineChart, responsiveCharts } from '../charts.js';

function milkingAnimals(state) {
  return state.animals
    .filter((a) => a.status === 'active' && a.sex === 'F' && (
      a.groupId === DEFAULT_GROUP_IDS.lecheria || a.milk?.lactationStart || (a.milk?.records || []).length > 0
    ))
    .sort((a, b) => String(a.name || a.number).localeCompare(String(b.name || b.number), 'es', { numeric: true }));
}

function allMilkRecords(state) {
  return state.animals.flatMap((a) => a.milk?.records || []);
}

function recordFor(animal, date) {
  return (animal.milk?.records || []).find((r) => r.date === date) || null;
}

function dayTotals(state, date) {
  let am = 0, pm = 0;
  for (const a of state.animals) {
    const r = recordFor(a, date);
    if (r) { am += Number(r.am) || 0; pm += Number(r.pm) || 0; }
  }
  return { am, pm, total: am + pm };
}

async function saveDayRecords(state, date, entries) {
  let saved = 0;
  for (const { animalId, am, pm, notes } of entries) {
    const animal = state.animals.find((a) => a.id === animalId);
    if (!animal) continue;
    const fresh = await db.getAnimal(animalId);
    if (!fresh) continue;
    if (!fresh.milk) fresh.milk = { lactationStart: '', dryOffDate: '', records: [] };
    const records = [...(fresh.milk.records || [])];
    const idx = records.findIndex((r) => r.date === date);
    const cleanAm = Math.max(0, Number(am) || 0);
    const cleanPm = Math.max(0, Number(pm) || 0);
    if (idx >= 0) {
      if (cleanAm === 0 && cleanPm === 0) {
        records.splice(idx, 1);
        saved++;
      } else {
        records[idx] = { ...records[idx], am: cleanAm, pm: cleanPm, notes: notes ?? records[idx].notes ?? '' };
        saved++;
      }
    } else if (cleanAm > 0 || cleanPm > 0) {
      records.push({ id: uid('mlk'), date, am: cleanAm, pm: cleanPm, notes: notes || '' });
      saved++;
    } else {
      continue;
    }
    records.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    fresh.milk.records = records;
    if (!fresh.milk.lactationStart && (cleanAm > 0 || cleanPm > 0)) fresh.milk.lactationStart = date;
    await db.saveAnimal(fresh);
  }
  return saved;
}

/* ---------------- Vista global ---------------- */
export async function render(ctx) {
  const { state, query } = ctx;
  const date = query.fecha && /^\d{4}-\d{2}-\d{2}$/.test(query.fecha) ? query.fecha : todayInput();
  const cows = milkingAnimals(state);
  const totals = dayTotals(state, date);
  const withMilk = cows.filter((a) => recordFor(a, date));
  const avgPerCow = withMilk.length ? totals.total / withMilk.length : 0;

  const globalRecords = allMilkRecords(state);
  const last14 = milkLastDays(globalRecords, 14, new Date(date + 'T12:00:00'));
  const t7 = milkTotals(globalRecords, { from: toDateISO(addDays(date, -6)), to: date });

  // Últimos 7 días con registro
  const daysRows = [];
  for (let i = 0; i < 7; i++) {
    const iso = toDateISO(addDays(date, -i));
    daysRows.push({ date: iso, ...dayTotals(state, iso) });
  }

  const cards = cows.map((a) => {
    const rec = recordFor(a, date);
    const am = rec?.am ?? '';
    const pm = rec?.pm ?? '';
    const age = calculateAge(a.birthDate);
    const inMilk = a.milk?.lactationStart && !a.milk?.dryOffDate;
    return html`
      <div class="quick-card" data-milk-animal="${raw(a.id)}" data-total="${raw((Number(am) || 0) + (Number(pm) || 0))}">
        <div class="qc-head">
          <a class="qc-name" href="#/animal/${raw(a.id)}?tab=leche">${a.name || 'Sin nombre'}</a>
          <span class="qc-num">${a.number ? `N.º ${a.number}` : ''}</span>
        </div>
        <div class="animal-meta">
          ${age ? html`<span>${age.shortLabel}</span>` : ''}
          ${inMilk ? html`<span class="chip chip-green">En ordeño</span>` : a.milk?.dryOffDate ? html`<span class="chip chip-amber">Seca</span>` : html`<span class="chip chip-muted">Sin lactancia</span>`}
        </div>
        <div class="quick-inputs">
          <div class="field grow"><label>Mañana (L)</label><input class="input" type="number" inputmode="decimal" min="0" step="0.1" data-am value="${am}" placeholder="0"></div>
          <div class="field grow"><label>Tarde (L)</label><input class="input" type="number" inputmode="decimal" min="0" step="0.1" data-pm value="${pm}" placeholder="0"></div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span class="muted" style="font-size:11.5px">Total del día</span>
          <span class="milk-total" data-total-label>${((Number(am) || 0) + (Number(pm) || 0)).toFixed(1)} L</span>
        </div>
      </div>`;
  }).join('');

  return {
    title: 'Leche',
    subtitle: 'ORDEÑO Y PRODUCCIÓN',
    html: html`
      <div class="page-head">
        <div>
          <h2>Producción de leche</h2>
          <div class="sub">Registra los litros de la mañana y la tarde de cada vaca en ordeño.</div>
        </div>
        <div class="page-actions">
          <div class="input-group" style="max-width:290px">
            <button type="button" class="btn btn-icon btn-ghost" id="milk-prev" title="Día anterior">${icon('chevronLeft')}</button>
            <input class="input" id="milk-date" type="date" value="${date}" aria-label="Fecha de ordeño">
            <button type="button" class="btn btn-icon btn-ghost" id="milk-next" title="Día siguiente">${icon('chevron')}</button>
            <button type="button" class="btn btn-ghost btn-sm" id="milk-today">Hoy</button>
          </div>
        </div>
      </div>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat amber"><div class="stat-icon">${icon('milk')}</div><div><div class="stat-label">Total del día</div><div class="stat-value" id="day-total">${totals.total.toFixed(1)}<small>L</small></div><div class="stat-hint">${fmtDate(date)}</div></div></div>
        <div class="stat"><div class="stat-icon">${icon('sun')}</div><div><div class="stat-label">Mañana</div><div class="stat-value" id="day-am">${totals.am.toFixed(1)}<small>L</small></div><div class="stat-hint">ordeño de la mañana</div></div></div>
        <div class="stat"><div class="stat-icon">${icon('moon')}</div><div><div class="stat-label">Tarde</div><div class="stat-value" id="day-pm">${totals.pm.toFixed(1)}<small>L</small></div><div class="stat-hint">ordeño de la tarde</div></div></div>
        <div class="stat green"><div class="stat-icon">${icon('chart')}</div><div><div class="stat-label">Promedio 7 días</div><div class="stat-value">${t7.avgPerDay.toFixed(1)}<small>L/día</small></div><div class="stat-hint">${t7.total.toFixed(1)} L en total</div></div></div>
      </div>

      <div class="split">
        <div>
          <div class="panel" style="margin-bottom:14px">
            <div class="panel-head">
              <h3>Ordeño del ${fmtDate(date)}</h3>
              <span class="chip chip-cyan" style="margin-left:auto">${cows.length} vaca${cows.length === 1 ? '' : 's'} en ordeño</span>
            </div>
            <div class="panel-body">
              ${cows.length ? html`
                <div class="quick-grid" id="milk-grid">${raw(cards)}</div>
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px">
                  <button type="button" class="btn btn-primary btn-lg" id="save-milk">${icon('check')}Guardar ordeño del día</button>
                  <span class="muted" style="font-size:12px">Se guarda en este dispositivo. Si un campo ya tenía valor, se actualiza.</span>
                </div>
                <div class="help" style="margin-top:8px">Promedio por vaca ordeñada: <b>${avgPerCow.toFixed(1)} L</b> · Vacas con registro: <b>${withMilk.length}</b></div>
              ` : html`
                <div class="empty">
                  <div class="empty-icon">${icon('milk')}</div>
                  <div class="empty-title">No hay vacas en ordeño</div>
                  <div class="empty-text">Agrega vacas al grupo <b>Lechería</b> o registra el inicio de lactancia en la ficha de una vaca para que aparezca aquí.</div>
                  <a class="btn btn-primary" href="#/animals?group=${raw(DEFAULT_GROUP_IDS.lecheria)}">${icon('cow')}Ir a Lechería</a>
                </div>`}
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>Últimos 7 días</h3></div>
            <div class="panel-body">
              <div class="table-wrap">
                <table class="table">
                  <thead><tr><th>Fecha</th><th class="num">Mañana</th><th class="num">Tarde</th><th class="num">Total</th><th></th></tr></thead>
                  <tbody>
                    ${daysRows.map((r) => html`
                      <tr>
                        <td>${fmtDate(r.date)}</td>
                        <td class="num">${r.am.toFixed(1)} L</td>
                        <td class="num">${r.pm.toFixed(1)} L</td>
                        <td class="num"><b>${r.total.toFixed(1)} L</b></td>
                        <td class="actions"><button type="button" class="btn btn-sm btn-ghost" data-go-date="${r.date}">${icon('eye')}<span class="hide-sm">Ver</span></button></td>
                      </tr>`)}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>Producción de los últimos 14 días</h3></div>
          <div class="panel-body">
            <div class="chart-wrap"><canvas class="chart-canvas" id="milk-chart"></canvas></div>
            <div class="chart-legend"><span><i style="background:var(--chart-color, #f8b75d)"></i>Litros totales del establo</span></div>
            <div class="note" style="margin-top:10px">Máximo del período: <b>${Math.max(0, ...last14.values).toFixed(1)} L</b></div>
          </div>
        </div>
      </div>`,
    mount(root) {
      const goDate = (iso) => ctx.navigate(`#/milk?fecha=${iso}`);
      root.querySelector('#milk-prev')?.addEventListener('click', () => goDate(toDateISO(addDays(date, -1))));
      root.querySelector('#milk-next')?.addEventListener('click', () => goDate(toDateISO(addDays(date, 1))));
      root.querySelector('#milk-today')?.addEventListener('click', () => goDate(todayInput()));
      root.querySelector('#milk-date')?.addEventListener('change', (e) => { if (e.target.value) goDate(e.target.value); });
      root.querySelectorAll('[data-go-date]').forEach((b) => b.addEventListener('click', () => goDate(b.dataset.goDate)));

      // Chart
      const canvas = root.querySelector('#milk-chart');
      let cleanup = null;
      if (canvas) {
        const draw = () => lineChart(canvas, {
          labels: last14.labels,
          series: [{ name: 'Leche', values: last14.values, color: '#ffb454' }],
          yFormat: (v) => `${Math.round(v)} L`
        });
        draw();
        cleanup = responsiveCharts(draw);
      }

      // Live totals
      const grid = root.querySelector('#milk-grid');
      const updateLive = () => {
        if (!grid) return;
        let total = 0, am = 0, pm = 0, used = 0;
        grid.querySelectorAll('[data-milk-animal]').forEach((card) => {
          const a = Math.max(0, Number(card.querySelector('[data-am]').value) || 0);
          const p = Math.max(0, Number(card.querySelector('[data-pm]').value) || 0);
          card.querySelector('[data-total-label]').textContent = `${(a + p).toFixed(1)} L`;
          total += a + p; am += a; pm += p;
          if (a + p > 0) used++;
        });
        const set = (id, val) => { const el = root.querySelector(id); if (el) el.innerHTML = `${val.toFixed(1)}<small>L</small>`; };
        set('#day-total', total); set('#day-am', am); set('#day-pm', pm);
      };
      grid?.addEventListener('input', updateLive);

      root.querySelector('#save-milk')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        if (!grid) return;
        const entries = Array.from(grid.querySelectorAll('[data-milk-animal]')).map((card) => ({
          animalId: card.dataset.milkAnimal,
          am: card.querySelector('[data-am]').value,
          pm: card.querySelector('[data-pm]').value
        }));
        btn.disabled = true;
        btn.innerHTML = `${icon('refresh')}Guardando…`;
        try {
          const saved = await saveDayRecords(state, date, entries);
          toast(saved ? `Ordeño guardado: ${saved} registro${saved === 1 ? '' : 's'}` : 'No había litros nuevos para guardar', saved ? 'success' : 'info');
          await ctx.refresh();
        } catch (err) {
          toast(err?.message || 'No se pudo guardar el ordeño', 'error');
          btn.disabled = false;
          btn.innerHTML = `${icon('check')}Guardar ordeño del día`;
        }
      });

      return cleanup;
    }
  };
}

/* ---------------- Panel dentro de la ficha del animal ---------------- */
export function renderAnimalPanel(animal, ctx) {
  const records = [...(animal.milk?.records || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const totals = milkTotals(records);
  const last14 = milkLastDays(records, 14);
  const age = calculateAge(animal.birthDate);
  const inMilk = animal.milk?.lactationStart && !animal.milk?.dryOffDate;
  const daysInMilk = animal.milk?.lactationStart ? Math.max(0, Math.floor((Date.now() - new Date(animal.milk.lactationStart + 'T12:00:00').getTime()) / 86400000)) : null;

  return html`
    <div class="stat-grid" style="margin-bottom:14px">
      <div class="stat amber"><div class="stat-icon">${icon('milk')}</div><div><div class="stat-label">Total histórico</div><div class="stat-value">${totals.total.toFixed(1)}<small>L</small></div><div class="stat-hint">${records.length} registro${records.length === 1 ? '' : 's'}</div></div></div>
      <div class="stat"><div class="stat-icon">${icon('chart')}</div><div><div class="stat-label">Promedio diario</div><div class="stat-value">${totals.avgPerDay.toFixed(1)}<small>L/día</small></div><div class="stat-hint">${totals.bestDay ? `Mejor día: ${totals.bestDay.total.toFixed(1)} L` : 'Sin registros'}</div></div></div>
      <div class="stat green"><div class="stat-icon">${icon('sun')}</div><div><div class="stat-label">Mañana / Tarde</div><div class="stat-value" style="font-size:20px">${totals.am.toFixed(1)}<small>L</small> / ${totals.pm.toFixed(1)}<small>L</small></div><div class="stat-hint">acumulado</div></div></div>
      <div class="stat violet"><div class="stat-icon">${icon('baby')}</div><div><div class="stat-label">Lactancia</div><div class="stat-value" style="font-size:18px">${inMilk ? `${daysInMilk} días` : animal.milk?.dryOffDate ? 'Seca' : 'Sin iniciar'}</div><div class="stat-hint">${animal.milk?.lactationStart ? `Inicio: ${fmtDate(animal.milk.lactationStart)}` : 'Registra el inicio'}</div></div></div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Curva de leche (últimos 14 días)</h3></div>
      <div class="panel-body">
        ${records.length
          ? html`<div class="chart-wrap"><canvas class="chart-canvas" id="animal-milk-chart"></canvas></div>`
          : html`<div class="note">Registra litros para ver la curva de producción de esta vaca.</div>`}
      </div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Registrar ordeño</h3></div>
      <div class="panel-body">
        <form class="form-grid cols-3" id="milk-form">
          <div class="field"><label for="m-date">Fecha</label><input class="input" id="m-date" type="date" value="${todayInput()}" required></div>
          <div class="field"><label for="m-am">Mañana (L)</label><input class="input" id="m-am" type="number" inputmode="decimal" min="0" step="0.1" placeholder="0"></div>
          <div class="field"><label for="m-pm">Tarde (L)</label><input class="input" id="m-pm" type="number" inputmode="decimal" min="0" step="0.1" placeholder="0"></div>
          <div class="field full"><label for="m-notes">Notas</label><input class="input" id="m-notes" maxlength="150" placeholder="Opcional"></div>
          <div class="field full"><button type="submit" class="btn btn-primary">${icon('plus')}Guardar ordeño</button></div>
        </form>
      </div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Lactancia</h3></div>
      <div class="panel-body">
        <form class="form-grid cols-3" id="lactation-form">
          <div class="field"><label for="l-start">Inicio de lactancia</label><input class="input" id="l-start" type="date" value="${animal.milk?.lactationStart || ''}"></div>
          <div class="field"><label for="l-dry">Secado</label><input class="input" id="l-dry" type="date" value="${animal.milk?.dryOffDate || ''}"></div>
          <div class="field" style="justify-content:flex-end"><button type="submit" class="btn btn-ghost" style="margin-top:22px">${icon('check')}Guardar lactancia</button></div>
        </form>
        <div class="help" style="margin-top:8px">El secado también se registra automáticamente si añades un evento de tipo "Secado" en la pestaña Reproducción.</div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Historial de ordeños <span class="muted">(${records.length})</span></h3></div>
      <div class="panel-body">
        ${records.length ? html`
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Fecha</th><th class="num">Mañana</th><th class="num">Tarde</th><th class="num">Total</th><th>Notas</th><th></th></tr></thead>
              <tbody>
                ${records.slice(0, 60).map((r) => html`
                  <tr>
                    <td>${fmtDate(r.date)}</td>
                    <td class="num">${Number(r.am || 0).toFixed(1)} L</td>
                    <td class="num">${Number(r.pm || 0).toFixed(1)} L</td>
                    <td class="num"><b>${((Number(r.am) || 0) + (Number(r.pm) || 0)).toFixed(1)} L</b></td>
                    <td class="muted">${r.notes || '—'}</td>
                    <td class="actions"><button type="button" class="btn btn-sm btn-icon btn-danger" data-del-milk="${raw(r.id)}" title="Eliminar registro">${icon('trash')}</button></td>
                  </tr>`)}
              </tbody>
            </table>
          </div>
          ${records.length > 60 ? html`<div class="help" style="margin-top:8px">Mostrando los últimos 60 registros. Exporta un CSV desde Copias para ver todo.</div>` : ''}` : html`<div class="note">Sin ordeños registrados.</div>`}
      </div>
    </div>`;
}

export function mountAnimalPanel(root, animal, ctx) {
  let cleanup = null;
  const canvas = root.querySelector('#animal-milk-chart');
  if (canvas) {
    const last14 = milkLastDays(animal.milk?.records || [], 14);
    const draw = () => lineChart(canvas, {
      labels: last14.labels,
      series: [{ name: 'Leche', values: last14.values, color: '#ffb454' }],
      yFormat: (v) => `${Math.round(v)} L`
    });
    draw();
    cleanup = responsiveCharts(draw);
  }

  root.querySelector('#milk-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = root.querySelector('#m-date').value;
    const am = Number(root.querySelector('#m-am').value) || 0;
    const pm = Number(root.querySelector('#m-pm').value) || 0;
    const notes = root.querySelector('#m-notes').value.trim();
    if (!date) { toast('Indica la fecha.', 'error'); return; }
    if (am <= 0 && pm <= 0) { toast('Ingresa al menos un litro en mañana o tarde.', 'error'); return; }
    const fresh = await db.getAnimal(animal.id);
    if (!fresh) return;
    if (!fresh.milk) fresh.milk = { lactationStart: '', dryOffDate: '', records: [] };
    const records = [...(fresh.milk.records || [])];
    const idx = records.findIndex((r) => r.date === date);
    if (idx >= 0) records[idx] = { ...records[idx], am: Math.max(0, am), pm: Math.max(0, pm), notes };
    else records.push({ id: uid('mlk'), date, am: Math.max(0, am), pm: Math.max(0, pm), notes });
    records.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    fresh.milk.records = records;
    if (!fresh.milk.lactationStart) fresh.milk.lactationStart = date;
    await db.saveAnimal(fresh);
    toast('Ordeño guardado', 'success');
    await ctx.refresh();
  });

  root.querySelector('#lactation-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fresh = await db.getAnimal(animal.id);
    if (!fresh) return;
    if (!fresh.milk) fresh.milk = { lactationStart: '', dryOffDate: '', records: [] };
    fresh.milk.lactationStart = root.querySelector('#l-start').value || '';
    fresh.milk.dryOffDate = root.querySelector('#l-dry').value || '';
    await db.saveAnimal(fresh);
    toast('Datos de lactancia guardados', 'success');
    await ctx.refresh();
  });

  root.querySelectorAll('[data-del-milk]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: '¿Eliminar este registro de leche?', message: 'Se borrará del historial de ordeños.', confirmText: 'Eliminar', danger: true });
      if (!ok) return;
      const fresh = await db.getAnimal(animal.id);
      if (!fresh) return;
      fresh.milk.records = (fresh.milk.records || []).filter((r) => r.id !== btn.dataset.delMilk);
      await db.saveAnimal(fresh);
      toast('Registro eliminado', 'success');
      await ctx.refresh();
    });
  });

  return cleanup;
}
