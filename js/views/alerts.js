// Florinda · Establo — centro de alertas

import { html, raw, icon } from '../ui.js';

const SEV_INFO = {
  urgent: { label: 'Urgentes', color: 'var(--red)', chip: 'chip-red', desc: 'Atender cuanto antes' },
  warn: { label: 'Avisos', color: 'var(--amber)', chip: 'chip-amber', desc: 'Revisar pronto' },
  info: { label: 'Informativas', color: 'var(--cyan)', chip: 'chip-cyan', desc: 'Para tener en cuenta' }
};

export async function render(ctx) {
  const { state, query } = ctx;
  const filter = ['urgent', 'warn', 'info'].includes(query.sev) ? query.sev : 'all';
  const all = state.alerts || [];
  const counts = {
    urgent: all.filter((a) => a.severity === 'urgent').length,
    warn: all.filter((a) => a.severity === 'warn').length,
    info: all.filter((a) => a.severity === 'info').length
  };
  const list = filter === 'all' ? all : all.filter((a) => a.severity === filter);

  const sections = ['urgent', 'warn', 'info'].filter((sev) => list.some((a) => a.severity === sev));

  const renderRows = (items) => html`
    <div class="alert-list">
      ${items.map((al) => html`
        <a class="alert-row ${raw(al.severity)}" href="${al.action || '#/alerts'}">
          <div class="alert-icon">${icon(al.icon || 'bell')}</div>
          <div class="alert-body">
            <div class="alert-title">${al.title}</div>
            <div class="alert-text">${al.text}</div>
          </div>
          <span class="chip ${raw(SEV_INFO[al.severity]?.chip || 'chip-muted')}">${SEV_INFO[al.severity]?.label || 'Aviso'}</span>
        </a>`)}
    </div>`;

  return {
    title: 'Alertas',
    subtitle: 'AVISOS DEL ESTABLO',
    html: html`
      <div class="page-head">
        <div>
          <h2>Alertas</h2>
          <div class="sub">Partos próximos, retiros de leche o carne, vacunas, secados y respaldos pendientes.</div>
        </div>
        <div class="page-actions">
          <a class="btn btn-ghost" href="#/backup">${icon('backup')}Copias</a>
          <a class="btn btn-primary" href="#/reproduction">${icon('baby')}Reproducción</a>
        </div>
      </div>

      <div class="pills" style="margin-bottom:16px">
        <button type="button" class="pill ${raw(filter === 'all' ? 'active' : '')}" data-sev="all">Todas (${all.length})</button>
        <button type="button" class="pill ${raw(filter === 'urgent' ? 'active' : '')}" data-sev="urgent">Urgentes (${counts.urgent})</button>
        <button type="button" class="pill ${raw(filter === 'warn' ? 'active' : '')}" data-sev="warn">Avisos (${counts.warn})</button>
        <button type="button" class="pill ${raw(filter === 'info' ? 'active' : '')}" data-sev="info">Informativas (${counts.info})</button>
      </div>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat red"><div class="stat-icon">${icon('alert')}</div><div><div class="stat-label">Urgentes</div><div class="stat-value">${counts.urgent}</div><div class="stat-hint">atiende primero</div></div></div>
        <div class="stat amber"><div class="stat-icon">${icon('bell')}</div><div><div class="stat-label">Avisos</div><div class="stat-value">${counts.warn}</div><div class="stat-hint">revisa pronto</div></div></div>
        <div class="stat"><div class="stat-icon">${icon('info')}</div><div><div class="stat-label">Informativas</div><div class="stat-value">${counts.info}</div><div class="stat-hint">recordatorios</div></div></div>
        <div class="stat green"><div class="stat-icon">${icon('shield')}</div><div><div class="stat-label">Total</div><div class="stat-value">${all.length}</div><div class="stat-hint">avisos activos</div></div></div>
      </div>

      ${list.length ? html`
        ${sections.map((sev) => {
          const items = list.filter((a) => a.severity === sev);
          return html`
            <div class="section-title" style="color:${raw(SEV_INFO[sev].color)}">${SEV_INFO[sev].label} · ${items.length}</div>
            <div style="margin-bottom:18px">${raw(renderRows(items))}</div>`;
        })}
      ` : html`
        <div class="empty">
          <div class="empty-icon">${icon('shield')}</div>
          <div class="empty-title">Sin alertas${filter !== 'all' ? ' en este filtro' : ''}</div>
          <div class="empty-text">${filter !== 'all' ? 'Prueba con otro tipo de alerta.' : 'Todo está al día: no hay partos vencidos, retiros activos ni controles pendientes.'}</div>
        </div>`}

      <div class="note" style="margin-top:8px">
        Las alertas se calculan solas con los datos de tu establo: fechas de parto, lactancias, tratamientos con retiro, próximos controles y el recordatorio de copia de seguridad.
      </div>`,
    mount(root) {
      root.querySelectorAll('[data-sev]').forEach((b) => b.addEventListener('click', () => {
        const sev = b.dataset.sev;
        ctx.navigate(sev === 'all' ? '#/alerts' : `#/alerts?sev=${sev}`);
      }));
    }
  };
}
