// Florinda · Establo — panel principal

import * as db from '../db.js';
import {
  activePregnancy, daysUntil, milkTotals, milkLastDays, calculateAge, APP_NAME
} from '../model.js';
import { html, raw, icon, toast, fmtDate, todayInput } from '../ui.js';
import { animalCard, groupMap } from './shared.js';
import { openAnimalForm } from './animals.js';
import { lineChart, responsiveCharts } from '../charts.js';

export async function render(ctx) {
  const { state } = ctx;
  const total = state.animals.length;

  if (total === 0) {
    return {
      title: 'Inicio',
      subtitle: 'RESUMEN DEL ESTABLO',
      html: html`
        <div class="empty" style="padding:48px 20px">
          <div class="empty-icon">${icon('cow')}</div>
          <div class="empty-title">Bienvenido a ${APP_NAME}</div>
          <div class="empty-text" style="max-width:520px">
            Tu establo todavía está vacío. Crea la ficha de tu primer animal o carga unos datos de ejemplo para explorar la app:
            grupos, leche, salud, genealogía, edad automática y copias de seguridad.
          </div>
          <div class="btn-group" style="margin-top:6px">
            <button type="button" class="btn btn-primary btn-lg" id="dash-new">${icon('plus')}Agregar primer animal</button>
            <button type="button" class="btn btn-amber btn-lg" id="dash-demo">${icon('star')}Cargar datos de ejemplo</button>
          </div>
          <div class="note" style="margin-top:14px">Todo se guarda en este dispositivo. Exporta una copia desde <b>Copias</b> cuando quieras.</div>
        </div>`,
      mount(root) {
        root.querySelector('#dash-new')?.addEventListener('click', () => openAnimalForm(null, ctx));
        root.querySelector('#dash-demo')?.addEventListener('click', async (e) => {
          const btn = e.currentTarget;
          btn.disabled = true;
          try {
            await db.loadDemoData();
            toast('Datos de ejemplo cargados', 'success');
            await ctx.refresh();
          } catch (err) {
            toast(err?.message || 'No se pudieron cargar los datos de ejemplo', 'error');
            btn.disabled = false;
          }
        });
      }
    };
  }

  const stats = state.stats || {};
  const active = state.animals.filter((a) => a.status === 'active');
  const gm = groupMap(state);

  // Leche de hoy y últimos 7 días (todo el establo)
  const today = todayInput();
  let milkToday = 0;
  const allRecords = [];
  for (const a of state.animals) {
    for (const r of a.milk?.records || []) {
      allRecords.push(r);
      if (r.date === today) milkToday += (Number(r.am) || 0) + (Number(r.pm) || 0);
    }
  }
  const news = milkTotals(allRecords, { from: today, to: today });
  const last7 = milkLastDays(allRecords, 7);

  // Preñeces
  const pregnancies = [];
  for (const a of active) {
    const p = activePregnancy(a);
    if (p) {
      const d = p.dueDate ? daysUntil(p.dueDate) : null;
      pregnancies.push({ a, p, days: d });
    }
  }
  pregnancies.sort((x, y) => String(x.p.dueDate || '9999').localeCompare(String(y.p.dueDate || '9999')));
  const soon = pregnancies.filter((p) => p.days != null && p.days <= 45);

  const alerts = state.alerts || [];
  const urgent = alerts.filter((a) => a.severity === 'urgent');
  const warn = alerts.filter((a) => a.severity === 'warn');

  const groupCards = state.groups.map((g) => {
    const inGroup = state.animals.filter((a) => a.groupId === g.id);
    const activeIn = inGroup.filter((a) => a.status === 'active');
    return html`
      <a class="group-card" href="#/animals?group=${raw(g.id)}" style="--gc:${raw(g.color)}">
        <div class="group-top">
          <div class="group-icon" style="color:${raw(g.color)};background:${raw(g.color)}14;border-color:${raw(g.color)}40">${icon(g.icon || 'layers')}</div>
          <div style="min-width:0">
            <div class="group-name">${g.name}</div>
            <div class="group-desc">${g.description || 'Grupo del establo'}</div>
          </div>
        </div>
        <div class="group-foot">
          <span class="group-count"><b>${activeIn.length}</b> activos</span>
          <span class="muted" style="font-size:11.5px">${inGroup.length} en total</span>
        </div>
      </a>`;
  }).join('');

  const recent = [...state.animals]
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    .slice(0, 4);

  const calves = active
    .filter((a) => ['ternera', 'ternero'].includes(a.category) && a.birthDate)
    .sort((a, b) => String(b.birthDate).localeCompare(String(a.birthDate)))
    .slice(0, 5);

  return {
    title: 'Inicio',
    subtitle: 'RESUMEN DEL ESTABLO',
    html: html`
      <div class="page-head">
        <div>
          <h2>Hola de nuevo 👋</h2>
          <div class="sub">${state.settings?.farmName || 'Mi finca'} · ${fmtDate(today)}</div>
        </div>
        <div class="page-actions">
          <a class="btn btn-ghost" href="#/backup">${icon('backup')}Copia de seguridad</a>
          <button type="button" class="btn btn-primary" id="dash-add">${icon('plus')}Nuevo animal</button>
        </div>
      </div>

      ${urgent.length ? html`
        <div class="callout danger" style="margin-bottom:14px">
          ${icon('alert')}
          <div>
            <b>${urgent.length} alerta${urgent.length === 1 ? '' : 's'} urgente${urgent.length === 1 ? '' : 's'}:</b>
            ${urgent.slice(0, 2).map((a) => a.title).join(' · ')}.
            <a href="#/alerts" style="color:inherit;text-decoration:underline">Ver todas</a>
          </div>
        </div>` : html`
        <div class="callout info" style="margin-bottom:14px">
          ${icon('shield')}
          <div><b>Todo al día.</b> No hay alertas urgentes en el establo.</div>
        </div>`}

      <div class="stat-grid" style="margin-bottom:16px">
        <a class="stat stat-link green" href="#/animals" aria-label="Ver animales activos"><div class="stat-icon">${icon('cow')}</div><div><div class="stat-label">Animales activos</div><div class="stat-value">${stats.active ?? active.length}<small>de ${total}</small></div><div class="stat-hint">${stats.females ?? 0} hembras · ${stats.males ?? 0} machos</div></div></a>
        <a class="stat stat-link amber" href="#/milk" aria-label="Ir a registro de leche"><div class="stat-icon">${icon('milk')}</div><div><div class="stat-label">Leche hoy</div><div class="stat-value">${milkToday.toFixed(1)}<small>L</small></div><div class="stat-hint">${news.days ? `${news.am.toFixed(1)} L mañana · ${news.pm.toFixed(1)} L tarde` : 'Sin ordeños registrados hoy'}</div></div></a>
        <a class="stat stat-link violet" href="#/reproduction" aria-label="Ir a reproducción"><div class="stat-icon">${icon('baby')}</div><div><div class="stat-label">Vacas preñadas</div><div class="stat-value">${pregnancies.length}</div><div class="stat-hint">${soon.length} con parto pronto</div></div></a>
        <a class="stat stat-link red" href="#/alerts" aria-label="Ver alertas"><div class="stat-icon">${icon('bell')}</div><div><div class="stat-label">Alertas</div><div class="stat-value">${urgent.length + warn.length}</div><div class="stat-hint">${urgent.length} urgente${urgent.length === 1 ? '' : 's'} · ${warn.length} aviso${warn.length === 1 ? '' : 's'}</div></div></a>
      </div>

      <div class="split" style="margin-bottom:16px">
        <div class="panel">
          <div class="panel-head">
            <h3>Producción de leche (7 días)</h3>
            <a class="btn btn-sm btn-ghost" style="margin-left:auto" href="#/milk">${icon('milk')}Ir a leche</a>
          </div>
          <div class="panel-body">
            <div class="chart-wrap"><canvas class="chart-canvas" id="dash-milk-chart" style="height:190px"></canvas></div>
            <div class="chart-legend"><span><i style="background:#f8b75d"></i>Litros totales por día</span></div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-head">
            <h3>Alertas recientes</h3>
            <a class="btn btn-sm btn-ghost" style="margin-left:auto" href="#/alerts">Ver todas</a>
          </div>
          <div class="panel-body">
            ${alerts.length ? html`
              <div class="alert-list">
                ${alerts.slice(0, 5).map((al) => html`
                  <a class="alert-row ${raw(al.severity)}" href="${al.action || '#/alerts'}">
                    <div class="alert-icon">${icon(al.icon || 'bell')}</div>
                    <div class="alert-body">
                      <div class="alert-title">${al.title}</div>
                      <div class="alert-text">${al.text}</div>
                    </div>
                  </a>`)}
              </div>` : html`<div class="note">No hay alertas por ahora.</div>`}
          </div>
        </div>
      </div>

      <div class="section-title">Grupos del establo</div>
      <div class="group-grid" style="margin-bottom:18px">${raw(groupCards)}</div>

      <div class="split">
        <div>
          <div class="section-title">Animales recientes</div>
          <div class="animal-grid" style="margin-bottom:18px">
            ${recent.map((a) => animalCard(a, state))}
          </div>

          <div class="section-title">Crías en crecimiento</div>
          ${calves.length ? html`
            <div class="table-wrap">
              <table class="table">
                <thead><tr><th>Animal</th><th>Nacimiento</th><th>Edad</th><th>Grupo</th><th></th></tr></thead>
                <tbody>
                  ${calves.map((c) => {
                    const age = calculateAge(c.birthDate);
                    const g = gm.get(c.groupId);
                    return html`
                      <tr>
                        <td><a href="#/animal/${raw(c.id)}"><b>${c.name || 'Sin nombre'}</b>${c.number ? html` <span class="muted mono">N.º ${c.number}</span>` : ''}</a></td>
                        <td>${fmtDate(c.birthDate)}</td>
                        <td>${age ? `${age.label} <span class="muted">(${age.shortLabel})</span>` : '—'}</td>
                        <td>${g ? g.name : '—'}</td>
                        <td class="actions"><a class="btn btn-sm btn-ghost" href="#/animal/${raw(c.id)}">${icon('eye')}Ver ficha</a></td>
                      </tr>`;
                  })}
                </tbody>
              </table>
            </div>` : html`<div class="note">No hay terneros registrados con fecha de nacimiento.</div>`}
        </div>

        <div>
          <div class="section-title">Próximos partos</div>
          <div class="panel" style="margin-bottom:14px">
            <div class="panel-body">
              ${pregnancies.length ? html`
                <ul class="list-clean">
                  ${pregnancies.slice(0, 6).map(({ a, p, days }) => html`
                    <li>
                      <div style="min-width:0;flex:1">
                        <a href="#/animal/${raw(a.id)}?tab=reproduccion"><b>${a.name || 'Sin nombre'}</b></a>
                        <div class="muted" style="font-size:11.5px">Parto probable: ${p.dueDate ? fmtDate(p.dueDate) : 'sin fecha'}${p.confirmed ? ' · confirmada' : ''}</div>
                      </div>
                      <span class="chip ${raw(days != null && days < 0 ? 'chip-red' : days != null && days <= 14 ? 'chip-amber' : 'chip-violet')}">${days == null ? '—' : days < 0 ? `Vencido ${Math.abs(days)} d` : `Faltan ${days} d`}</span>
                    </li>`)}
                </ul>` : html`<div class="note">No hay preñeces activas registradas.</div>`}
              <div style="margin-top:10px"><a class="btn btn-sm btn-ghost btn-block" href="#/reproduction">${icon('baby')}Ir a reproducción</a></div>
            </div>
          </div>

          <div class="section-title">Accesos rápidos</div>
          <div class="quick-grid">
            <a class="quick-card" href="#/milk" style="text-decoration:none">
              <div class="qc-head"><span class="stat-icon" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:rgba(255,180,84,.1);color:var(--amber)">${icon('milk')}</span><span class="qc-name">Registrar ordeño</span></div>
              <div class="muted" style="font-size:12px">Litros de mañana y tarde por vaca</div>
            </a>
            <a class="quick-card" href="#/weights" style="text-decoration:none">
              <div class="qc-head"><span class="stat-icon" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:rgba(69,241,222,.1);color:var(--cyan)">${icon('scale')}</span><span class="qc-name">Pesajes y crecimiento</span></div>
              <div class="muted" style="font-size:12px">Curva de peso y ganancia diaria</div>
            </a>
            <a class="quick-card" href="#/genealogy" style="text-decoration:none">
              <div class="qc-head"><span class="stat-icon" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:rgba(181,140,255,.1);color:var(--violet)">${icon('dna')}</span><span class="qc-name">Árbol genealógico</span></div>
              <div class="muted" style="font-size:12px">Madres, padres e hijos</div>
            </a>
            <a class="quick-card" href="#/backup" style="text-decoration:none">
              <div class="qc-head"><span class="stat-icon" style="width:32px;height:32px;border-radius:9px;display:grid;place-items:center;background:rgba(125,255,168,.1);color:var(--green)">${icon('backup')}</span><span class="qc-name">Exportar copia</span></div>
              <div class="muted" style="font-size:12px">Archivo manual para otro dispositivo</div>
            </a>
          </div>
        </div>
      </div>`,
    mount(root) {
      root.querySelector('#dash-add')?.addEventListener('click', () => openAnimalForm(null, ctx));
      const canvas = root.querySelector('#dash-milk-chart');
      let cleanup = null;
      if (canvas) {
        const draw = () => lineChart(canvas, {
          labels: last7.labels,
          series: [{ name: 'Leche', values: last7.values, color: '#ffb454' }],
          yFormat: (v) => `${Math.round(v)} L`
        });
        draw();
        cleanup = responsiveCharts(draw);
      }
      return cleanup;
    }
  };
}
