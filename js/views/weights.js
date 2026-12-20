// Florinda · Establo — pesos y crecimiento

import * as db from '../db.js';
import { weightStats, weightSeries, latestWeight, calculateAge } from '../model.js';
import { html, raw, icon, toast, confirmDialog, todayInput, fmtDate } from '../ui.js';
import { uid } from '../utils.js';
import { lineChart, responsiveCharts } from '../charts.js';
import { groupMap } from './shared.js';

export async function render(ctx) {
  const { state } = ctx;
  const gm = groupMap(state);
  const rows = state.animals
    .map((a) => ({ a, st: weightStats(a.weights || []) }))
    .filter(({ st }) => st.count > 0)
    .sort((x, y) => String(y.st.last.date).localeCompare(String(x.st.last.date)));

  const active = state.animals.filter((a) => a.status === 'active');
  const withWeights = active.filter((a) => (a.weights || []).length > 0);
  const avgLast = withWeights.length
    ? withWeights.reduce((acc, a) => acc + (latestWeight(a.weights)?.kg || 0), 0) / withWeights.length
    : 0;
  const gains = rows.map((r) => r.st.perDay).filter((n) => Number.isFinite(n));
  const avgGain = gains.length ? gains.reduce((a, b) => a + b, 0) / gains.length : 0;

  const table = rows.length ? html`
    <div class="table-wrap">
      <table class="table">
        <thead><tr><th>Animal</th><th>Grupo</th><th class="num">Último peso</th><th>Fecha</th><th class="num">Ganancia total</th><th class="num">Ganancia/día</th><th class="num">Registros</th><th></th></tr></thead>
        <tbody>
          ${rows.map(({ a, st }) => html`
            <tr>
              <td><a href="#/animal/${raw(a.id)}?tab=peso"><b>${a.name || 'Sin nombre'}</b>${a.number ? html` <span class="muted mono">N.º ${a.number}</span>` : ''}</a></td>
              <td>${gm.get(a.groupId)?.name || '—'}</td>
              <td class="num"><b>${st.last.kg} kg</b></td>
              <td class="muted">${fmtDate(st.last.date)}</td>
              <td class="num" style="color:${raw(st.gain >= 0 ? 'var(--green)' : 'var(--red)')}">${st.gain >= 0 ? '+' : ''}${st.gain.toFixed(1)} kg</td>
              <td class="num">${st.perDay >= 0 ? '+' : ''}${st.perDay.toFixed(3)} kg/d</td>
              <td class="num">${st.count}</td>
              <td class="actions"><a class="btn btn-sm btn-ghost" href="#/animal/${raw(a.id)}?tab=peso">${icon('scale')}Ver</a></td>
            </tr>`)}
        </tbody>
      </table>
    </div>` : html`
      <div class="empty">
        <div class="empty-icon">${icon('scale')}</div>
        <div class="empty-title">Todavía no hay pesajes</div>
        <div class="empty-text">Entra a la ficha de un animal, pestaña <b>Peso</b>, y registra su primer peso. Así verás su crecimiento y ganancia diaria.</div>
        <a class="btn btn-primary" href="#/animals">${icon('cow')}Ir a animales</a>
      </div>`;

  return {
    title: 'Pesos',
    subtitle: 'CRECIMIENTO Y GANANCIA',
    html: html`
      <div class="page-head">
        <div>
          <h2>Control de peso</h2>
          <div class="sub">Peso actual, ganancia total y ganancia diaria de cada animal.</div>
        </div>
        <div class="page-actions">
          <a class="btn btn-ghost" href="#/animals">${icon('cow')}Animales</a>
        </div>
      </div>
      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="stat-icon">${icon('scale')}</div><div><div class="stat-label">Con pesajes</div><div class="stat-value">${withWeights.length}<small>de ${active.length}</small></div><div class="stat-hint">animales activos</div></div></div>
        <div class="stat amber"><div class="stat-icon">${icon('scale')}</div><div><div class="stat-label">Peso promedio</div><div class="stat-value">${avgLast.toFixed(0)}<small>kg</small></div><div class="stat-hint">último peso registrado</div></div></div>
        <div class="stat green"><div class="stat-icon">${icon('chart')}</div><div><div class="stat-label">Ganancia media</div><div class="stat-value">${avgGain >= 0 ? '+' : ''}${avgGain.toFixed(3)}<small>kg/d</small></div><div class="stat-hint">promedio entre pesajes</div></div></div>
        <div class="stat violet"><div class="stat-icon">${icon('book')}</div><div><div class="stat-label">Registros</div><div class="stat-value">${rows.reduce((acc, r) => acc + r.st.count, 0)}</div><div class="stat-hint">pesajes guardados</div></div></div>
      </div>
      ${raw(table)}
      <div class="callout info" style="margin-top:16px">${icon('info')}<div>Si es un ternero o novillo en crecimiento, registra su peso cada 15 a 30 días para ver la curva y detectar a tiempo si no está ganando bien.</div></div>`,
    mount() {}
  };
}

/* ---------------- Panel dentro de la ficha del animal ---------------- */
export function renderAnimalPanel(animal, ctx) {
  const st = weightStats(animal.weights || []);
  const series = weightSeries(animal.weights || []);
  const age = calculateAge(animal.birthDate);
  const records = [...(animal.weights || [])].sort((a, b) => String(b.date).localeCompare(String(a.date)));

  return html`
    <div class="stat-grid cols-3" style="margin-bottom:14px">
      <div class="stat"><div class="stat-icon">${icon('scale')}</div><div><div class="stat-label">Último peso</div><div class="stat-value">${st.last ? st.last.kg : '—'}<small>kg</small></div><div class="stat-hint">${st.last ? fmtDate(st.last.date) : 'Sin registros'}</div></div></div>
      <div class="stat green"><div class="stat-icon">${icon('chart')}</div><div><div class="stat-label">Ganancia total</div><div class="stat-value" style="color:${raw(st.gain >= 0 ? 'var(--green)' : 'var(--red)')}">${st.count > 1 ? `${st.gain >= 0 ? '+' : ''}${st.gain.toFixed(1)}` : '—'}<small>kg</small></div><div class="stat-hint">desde el primer pesaje</div></div></div>
      <div class="stat amber"><div class="stat-icon">${icon('clock')}</div><div><div class="stat-label">Ganancia diaria</div><div class="stat-value">${st.count > 1 ? `${st.perDay >= 0 ? '+' : ''}${st.perDay.toFixed(3)}` : '—'}<small>kg/d</small></div><div class="stat-hint">${age ? `Edad: ${age.label}` : 'Agrega fecha de nacimiento'}</div></div></div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Curva de peso</h3></div>
      <div class="panel-body">
        ${series.length > 1
          ? html`<div class="chart-wrap"><canvas class="chart-canvas" id="weight-chart"></canvas></div>`
          : html`<div class="note">Agrega al menos dos pesajes en fechas distintas para ver la curva de crecimiento.</div>`}
      </div>
    </div>

    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head"><h3>Registrar peso</h3></div>
      <div class="panel-body">
        <form class="form-grid cols-3" id="weight-form">
          <div class="field"><label for="w-date">Fecha</label><input class="input" id="w-date" type="date" value="${todayInput()}" required></div>
          <div class="field"><label for="w-kg">Peso (kg) <span class="req">*</span></label><input class="input" id="w-kg" type="number" inputmode="decimal" min="0" step="0.1" placeholder="Ej.: 425.5" required></div>
          <div class="field"><label for="w-notes">Notas</label><input class="input" id="w-notes" maxlength="120" placeholder="Opcional"></div>
          <div class="field full"><button type="submit" class="btn btn-primary">${icon('plus')}Agregar peso</button></div>
        </form>
      </div>
    </div>

    <div class="panel">
      <div class="panel-head"><h3>Historial de pesajes <span class="muted">(${records.length})</span></h3></div>
      <div class="panel-body">
        ${records.length ? html`
          <div class="table-wrap">
            <table class="table">
              <thead><tr><th>Fecha</th><th class="num">Peso</th><th>Notas</th><th></th></tr></thead>
              <tbody>
                ${records.map((w) => html`
                  <tr>
                    <td>${fmtDate(w.date)}</td>
                    <td class="num"><b>${w.kg} kg</b></td>
                    <td class="muted">${w.notes || '—'}</td>
                    <td class="actions"><button type="button" class="btn btn-sm btn-icon btn-danger" data-del-weight="${raw(w.id)}" title="Eliminar pesaje">${icon('trash')}</button></td>
                  </tr>`)}
              </tbody>
            </table>
          </div>` : html`<div class="note">Sin pesajes registrados.</div>`}
      </div>
    </div>`;
}

export function mountAnimalPanel(root, animal, ctx) {
  let cleanup = null;
  const canvas = root.querySelector('#weight-chart');
  if (canvas) {
    const series = weightSeries(animal.weights || []);
    const draw = () => lineChart(canvas, {
      labels: series.map((s) => `${s.date.slice(8, 10)}/${s.date.slice(5, 7)}`),
      series: [{ name: 'Peso', values: series.map((s) => s.kg), color: '#45f1de' }],
      yFormat: (v) => `${Math.round(v)} kg`
    });
    draw();
    cleanup = responsiveCharts(draw);
  }

  root.querySelector('#weight-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const date = root.querySelector('#w-date').value;
    const kg = Number(String(root.querySelector('#w-kg').value).replace(',', '.'));
    const notes = root.querySelector('#w-notes').value.trim();
    if (!date || !Number.isFinite(kg) || kg <= 0) { toast('Indica una fecha y un peso válido.', 'error'); return; }
    const fresh = await db.getAnimal(animal.id);
    if (!fresh) return;
    const weights = [...(fresh.weights || [])];
    const existing = weights.find((w) => w.date === date);
    if (existing) {
      existing.kg = kg; existing.notes = notes;
    } else {
      weights.push({ id: uid('wgt'), date, kg, notes });
    }
    weights.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    fresh.weights = weights;
    await db.saveAnimal(fresh);
    toast(`Peso registrado: ${kg} kg`, 'success');
    await ctx.refresh();
  });

  root.querySelectorAll('[data-del-weight]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const ok = await confirmDialog({ title: '¿Eliminar este pesaje?', message: 'Se quitará del historial del animal.', confirmText: 'Eliminar', danger: true });
      if (!ok) return;
      const fresh = await db.getAnimal(animal.id);
      if (!fresh) return;
      fresh.weights = (fresh.weights || []).filter((w) => w.id !== btn.dataset.delWeight);
      await db.saveAnimal(fresh);
      toast('Pesaje eliminado', 'success');
      await ctx.refresh();
    });
  });

  return cleanup;
}
