// Florinda · Establo — helpers de interfaz (plantillas seguras, iconos, modales, toasts)

export function esc(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function raw(value) {
  return { __raw: value == null ? '' : String(value) };
}

function renderValue(value) {
  if (value == null || value === false || value === true) return '';
  if (Array.isArray(value)) return value.map(renderValue).join('');
  if (typeof value === 'object' && '__raw' in value) return value.__raw;
  return esc(value);
}

/** Plantilla etiquetada que escapa automáticamente. Usa raw() o ${[]} para HTML. */
export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) {
    out += renderValue(values[i]) + strings[i + 1];
  }
  // Devuelve un String marcado como HTML seguro: así se puede anidar una plantilla
  // dentro de otra sin que se escape, y sigue funcionando como texto normal (innerHTML, etc.).
  const safe = new String(out);
  safe.__raw = out;
  return safe;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/* ---------------- Iconos (estilo línea, 24px) ---------------- */
const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  layers: '<path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 12 10 5 10-5"/><path d="m2 17 10 5 10-5"/>',
  cow: '<path d="M4 13c0-3 2.5-5 5-5h6c2.5 0 5 2 5 5v2a4 4 0 0 1-4 4h-1v2h-2v-2h-2v2H9v-2H8a4 4 0 0 1-4-4v-2Z"/><path d="M7 8c-1-1.5-1-3 0-4 1.5.5 2.5 1.5 3 2.5"/><path d="M17 8c1-1.5 1-3 0-4-1.5.5-2.5 1.5-3 2.5"/><circle cx="9" cy="13" r="1"/><circle cx="15" cy="13" r="1"/><path d="M10 17h4"/>',
  milk: '<path d="M12 2s6 7 6 12a6 6 0 0 1-12 0c0-5 6-12 6-12Z"/><path d="M9.5 14.5c.3 1.5 1.4 2.3 2.5 2.5"/>',
  heart: '<path d="M19 14c1.5-1.5 2-3 2-4.5A4.5 4.5 0 0 0 12 7a4.5 4.5 0 0 0-9 2.5C3 15 12 21 12 21s3.5-2.3 7-7Z"/><path d="M3.5 12H8l1.5-2.5L12 14l1.5-3 1 1h6"/>',
  baby: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M10.5 21a2 2 0 0 0 3 0"/>',
  backup: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M7 14h4"/><circle cx="17" cy="14" r="1.2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="m19 6-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  camera: '<path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13" r="3.5"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-3v10l-6-3Z"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  download: '<path d="M12 4v12"/><path d="m7 11 5 5 5-5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  chevronLeft: '<path d="m15 6-6 6 6 6"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  scale: '<path d="M12 3v18"/><path d="M5 7h14"/><path d="m5 7-3 7a3 3 0 0 0 6 0L5 7Z"/><path d="m19 7-3 7a3 3 0 0 0 6 0l-3-7Z"/><path d="M8 21h8"/>',
  syringe: '<path d="m18 2 4 4"/><path d="m17 7 3-3"/><path d="M19 9 8 20l-4 1 1-4L16 6l3 3Z"/><path d="m9 14 2 2"/><path d="m12 11 2 2"/>',
  dna: '<path d="M5 3c0 5 14 5 14 10s-14 5-14 8"/><path d="M19 3c0 5-14 5-14 10s14 5 14 8"/><path d="M7 6h10M7 18h10M9 10h6M9 14h6"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v5"/><circle cx="12" cy="17" r=".8" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="8" r=".8" fill="currentColor"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="8.5" r="1.3"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.5-1.5"/>',
  archive: '<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9"/><path d="M10 13h4"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9L12 3Z"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
  arrowLeft: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M20 20v-4h-4"/>',
  file: '<path d="M6 2h8l4 4v16H6V2Z"/><path d="M14 2v4h4"/><path d="M9 13h6M9 17h6"/>',
  shield: '<path d="M12 2 4 5v7c0 5 3.5 8 8 10 4.5-2 8-5 8-10V5l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  wifiOff: '<path d="M2 2l20 20"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.5a10 10 0 0 1 4-2.3"/><path d="M14.5 10.5a10 10 0 0 1 4.5 2"/><circle cx="12" cy="20" r="1" fill="currentColor"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="6" y="14" width="12" height="8"/><path d="M6 18H3v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7h-3"/>',
  moon: '<path d="M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10Z"/>',
  cloud: '<path d="M17.5 19H7a5 5 0 0 1-.9-9.9A6 6 0 0 1 17.7 11 4 4 0 0 1 17.5 19Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'
};

export const THEME_KEY = 'florinda.theme';

/** Aplica el tema claro/oscuro al documento y lo recuerda para el próximo arranque. */
export function applyTheme(theme) {
  const value = theme === 'light' ? 'light' : 'dark';
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = value;
    const scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.setAttribute('content', value);
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', value === 'light' ? '#f3f7f4' : '#07110e');
  }
  try { localStorage.setItem(THEME_KEY, value); } catch { /* almacenamiento no disponible */ }
  return value;
}

export function icon(name, cls = '') {
  const path = ICON_PATHS[name] || ICON_PATHS.info;
  return raw(`<svg class="${esc(cls)}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`);
}

/* ---------------- Toasts ---------------- */
export function toast(message, type = 'info', ms = 3200) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const ico = type === 'success' ? 'check' : type === 'error' ? 'alert' : type === 'warn' ? 'alert' : 'info';
  el.innerHTML = html`${icon(ico)}<span>${message}</span>`;
  root.appendChild(el);
  const remove = () => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity .18s, transform .18s';
    setTimeout(() => el.remove(), 200);
  };
  setTimeout(remove, ms);
  el.addEventListener('click', remove);
}

/* ---------------- Modales ---------------- */
let modalSeq = 0;

export function openModal({ title = '', subtitle = '', body = '', size = '', actions = null, onMount = null, dismissible = true } = {}) {
  const root = document.getElementById('modal-root');
  const id = `modal-${++modalSeq}`;
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', `${id}-title`);

  const actionHtml = actions
    ? actions.map((a, i) => html`<button type="button" class="btn ${raw(a.class || '')}" data-modal-action="${i}" ${raw(a.disabled ? 'disabled' : '')}>${a.icon ? icon(a.icon) : ''}${a.label}</button>`).join('')
    : '';

  backdrop.innerHTML = html`
    <div class="modal ${raw(size)}" role="document">
      <div class="modal-head">
        <div>
          <h3 id="${id}-title">${title}</h3>
          ${subtitle ? html`<div class="modal-sub">${subtitle}</div>` : ''}
        </div>
        ${dismissible ? html`<button type="button" class="btn btn-icon btn-ghost modal-close" data-modal-close aria-label="Cerrar">${icon('close')}</button>` : ''}
      </div>
      <div class="modal-body">${raw(body)}</div>
      ${actions && actions.length ? html`<div class="modal-foot">${raw(actionHtml)}</div>` : ''}
    </div>`;

  root.appendChild(backdrop);
  document.body.style.overflow = 'hidden';

  let closed = false;
  let busy = false;
  const close = (result) => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey);
    backdrop.remove();
    if (!document.querySelector('.modal-backdrop')) document.body.style.overflow = '';
    if (typeof backdrop.__onClose === 'function') backdrop.__onClose(result);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissible && !busy) close();
  };
  document.addEventListener('keydown', onKey);

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop && dismissible && !busy) close();
  });
  const closeBtns = Array.from(backdrop.querySelectorAll('[data-modal-close]'));
  closeBtns.forEach((b) => b.addEventListener('click', () => { if (!busy) close(); }));

  if (actions) {
    const actionBtns = Array.from(backdrop.querySelectorAll('[data-modal-action]'));
    actionBtns.forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (busy) return;
        const action = actions[Number(btn.dataset.modalAction)];
        if (!action) return;
        if (typeof action.onClick !== 'function') {
          if (action.close !== false) close();
          return;
        }
        busy = true;
        const originalHtml = btn.innerHTML;
        const label = typeof action.busyLabel === 'function' ? action.busyLabel() : (action.busyLabel || 'Guardando…');
        actionBtns.forEach((b) => { b.disabled = true; b.classList.add('is-busy'); });
        closeBtns.forEach((b) => { b.disabled = true; });
        btn.classList.add('is-working');
        btn.setAttribute('aria-busy', 'true');
        btn.innerHTML = `<span class="btn-spinner" aria-hidden="true"></span>${esc(label)}`;
        const restore = () => {
          busy = false;
          if (closed || !backdrop.isConnected) return;
          actionBtns.forEach((b) => { b.disabled = false; b.classList.remove('is-busy', 'is-working'); });
          closeBtns.forEach((b) => { b.disabled = false; });
          btn.removeAttribute('aria-busy');
          btn.innerHTML = originalHtml;
        };
        try {
          const keep = await action.onClick({ close, modal: backdrop, button: btn });
          if (keep === false) { restore(); return; }
          if (action.close !== false) close();
          else restore();
        } catch (err) {
          console.error(err);
          toast(err?.message || 'No se pudo completar la acción. Inténtalo otra vez.', 'error');
          restore();
        }
      });
    });
  }

  const modalEl = backdrop.querySelector('.modal');
  if (typeof onMount === 'function') onMount({ modal: modalEl, backdrop, close, body: backdrop.querySelector('.modal-body') });

  const firstInput = modalEl.querySelector('input:not([type=hidden]), select, textarea, button.btn-primary');
  if (firstInput) setTimeout(() => { try { firstInput.focus({ preventScroll: true }); } catch {} }, 50);

  return { close, el: modalEl, backdrop, body: backdrop.querySelector('.modal-body'), onClose: (fn) => { backdrop.__onClose = fn; } };
}

export function confirmDialog({ title = '¿Seguro?', message = '', confirmText = 'Confirmar', cancelText = 'Cancelar', danger = false, iconName = 'alert' } = {}) {
  return new Promise((resolve) => {
    let answered = false;
    const m = openModal({
      title,
      subtitle: 'CONFIRMACIÓN',
      size: 'modal-sm',
      body: html`<div class="callout ${danger ? 'danger' : 'info'}">${icon(iconName)}<div>${raw(esc(message).replace(/\n/g, '<br>'))}</div></div>`,
      actions: [
        { label: cancelText, class: 'btn-ghost', onClick: () => { answered = true; resolve(false); } },
        { label: confirmText, class: danger ? 'btn-danger' : 'btn-primary', icon: danger ? 'trash' : 'check', onClick: () => { answered = true; resolve(true); } }
      ],
      onMount: ({ backdrop }) => {
        backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) { answered = true; resolve(false); } });
      }
    });
    m.onClose(() => { if (!answered) resolve(false); });
  });
}

/* ---------------- Formato ---------------- */
function parseDisplayDate(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const s = String(value).trim();
  // 'YYYY-MM-DD' es una fecha local (no UTC): evita que se muestre un día antes.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(value, withTime = false) {
  const d = parseDisplayDate(value);
  if (!d) return '—';
  const opts = { day: '2-digit', month: 'short', year: 'numeric' };
  if (withTime) { opts.hour = '2-digit'; opts.minute = '2-digit'; }
  return d.toLocaleDateString('es-ES', opts).replace('.', '');
}

export function fmtDateInput(value) {
  const d = parseDisplayDate(value);
  if (!d) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function todayInput() {
  return fmtDateInput(new Date());
}

export function fmtNumber(value, digits = 0) {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return Number(value).toLocaleString('es-ES', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}

export function fmtBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

export function navigate(hash) {
  const next = hash.startsWith('#') ? hash : `#${hash}`;
  if (location.hash === next) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    location.hash = next;
  }
}

export function debounce(fn, ms = 180) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function emptyState({ iconName = 'archive', title = 'Nada por aquí', text = '', actionLabel = '', actionAttr = '' } = {}) {
  return html`
    <div class="empty">
      <div class="empty-icon">${icon(iconName)}</div>
      <div class="empty-title">${title}</div>
      ${text ? html`<div class="empty-text">${text}</div>` : ''}
      ${actionLabel ? html`<button type="button" class="btn btn-primary" ${raw(actionAttr)}>${icon('plus')}${actionLabel}</button>` : ''}
    </div>`;
}

export function confirmTyped({ title, message, word = 'BORRAR', confirmText = 'Borrar todo' }) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal({
      title,
      subtitle: 'ZONA PELIGROSA',
      size: 'modal-sm',
      body: html`
        <div class="callout danger">${icon('alert')}<div>${raw(esc(message).replace(/\n/g, '<br>'))}</div></div>
        <div class="field" style="margin-top:12px">
          <label for="typed-confirm">Escribe <span class="mono">${word}</span> para confirmar</label>
          <input id="typed-confirm" class="input" autocomplete="off" spellcheck="false" placeholder="${word}">
        </div>`,
      actions: [
        { label: 'Cancelar', class: 'btn-ghost', onClick: () => { done = true; resolve(false); } },
        {
          label: confirmText, class: 'btn-danger', icon: 'trash', close: false,
          onClick: ({ close }) => {
            const val = m.body.querySelector('#typed-confirm')?.value.trim();
            if (val !== word) { toast('El texto no coincide', 'error'); return false; }
            done = true; resolve(true); close();
          }
        }
      ]
    });
    m.onClose(() => { if (!done) resolve(false); });
  });
}
