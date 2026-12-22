// Florinda · Establo — arranque, estado, router y layout

import * as db from './db.js';
import { buildAlerts, farmStats } from './model.js';
import { html, raw, icon, toast, navigate, $$, openModal, applyTheme } from './ui.js';

import * as dashboard from './views/dashboard.js';
import * as groups from './views/groups.js';
import * as animals from './views/animals.js';
import * as animalDetail from './views/animal-detail.js';
import * as milk from './views/milk.js';
import * as weights from './views/weights.js';
import * as health from './views/health.js';
import * as reproduction from './views/reproduction.js';
import * as genealogy from './views/genealogy.js';
import * as alerts from './views/alerts.js';
import * as backup from './views/backup.js';
import * as settings from './views/settings.js';

const NAV_MAIN = [
  { section: 'Establo', items: [
    { route: 'dashboard', label: 'Inicio', icon: 'dashboard' },
    { route: 'groups', label: 'Grupos', icon: 'layers' },
    { route: 'animals', label: 'Animales', icon: 'cow' }
  ]},
  { section: 'Producción', items: [
    { route: 'milk', label: 'Leche', icon: 'milk' },
    { route: 'reproduction', label: 'Reproducción', icon: 'baby' },
    { route: 'health', label: 'Salud', icon: 'heart' },
    { route: 'genealogy', label: 'Familia', icon: 'dna' },
    { route: 'alerts', label: 'Alertas', icon: 'bell', badge: true }
  ]},
  { section: 'Sistema', items: [
    { route: 'backup', label: 'Copias', icon: 'backup' },
    { route: 'settings', label: 'Ajustes', icon: 'settings' }
  ]}
];

const BOTTOM_NAV = [
  { route: 'dashboard', label: 'Inicio', icon: 'dashboard' },
  { route: 'animals', label: 'Animales', icon: 'cow' },
  { route: 'milk', label: 'Leche', icon: 'milk' },
  { route: 'alerts', label: 'Alertas', icon: 'bell', badge: true },
  { route: '__more', label: 'Más', icon: 'more' }
];

const state = {
  settings: null,
  groups: [],
  animals: [],
  media: [],
  alerts: [],
  stats: null,
  ready: false
};

let installEvent = null;
let cleanupView = null;
let renderToken = 0;

const ROUTES = {
  dashboard,
  groups,
  animals,
  'animal-detail': animalDetail,
  milk,
  weights,
  health,
  reproduction,
  genealogy,
  alerts,
  backup,
  settings
};

export function getState() {
  return state;
}

export async function loadState() {
  const [settings, groups, animals, media] = await Promise.all([
    db.getSettings(), db.listGroups(), db.listAnimals(), db.listMedia()
  ]);
  state.settings = settings;
  applyTheme(settings?.theme);
  state.groups = groups;
  state.animals = animals;
  state.media = media;
  state.alerts = buildAlerts({ animals, settings });
  state.stats = farmStats(animals);
  state.ready = true;
}

function parseHash() {
  const rawHash = location.hash.replace(/^#\/?/, '') || 'dashboard';
  const normalized = rawHash.startsWith('animal/') ? rawHash : rawHash;
  const [path, queryString = ''] = normalized.split('?');
  const segments = path.split('/').filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(queryString));
  let name = segments[0] || 'dashboard';
  let params = {};
  if (name === 'animal') {
    name = 'animal-detail';
    params.id = segments[1] || '';
  } else if (name === 'group') {
    name = 'animals';
    query.group = segments[1] || '';
  }
  if (!ROUTES[name]) name = 'dashboard';
  return { name, params, query };
}

function alertBadgeCount() {
  return state.alerts.filter((a) => a.severity === 'urgent' || a.severity === 'warn').length;
}

function navBadge(route) {
  if (route !== 'alerts') return 0;
  return alertBadgeCount();
}

function buildShell() {
  const app = document.getElementById('app');
  const navHtml = NAV_MAIN.map((sec) => html`
    <div class="nav-section">
      <div class="nav-title">${sec.section}</div>
      ${sec.items.map((item) => html`
        <a class="nav-link" href="#/${item.route}" data-route="${item.route}">
          <span class="nav-ico">${icon(item.icon)}</span>
          <span>${item.label}</span>
          ${item.badge ? html`<span class="nav-badge hidden" data-badge="${item.route}">0</span>` : ''}
        </a>`)}
    </div>`).join('');

  const bottomHtml = BOTTOM_NAV.map((item) => {
    if (item.route === '__more') {
      return html`<button type="button" class="bottom-nav-item" data-more><span>${icon(item.icon)}</span><span>${item.label}</span></button>`;
    }
    return html`
      <a class="bottom-nav-item" href="#/${item.route}" data-route="${item.route}">
        ${icon(item.icon)}
        <span>${item.label}</span>
        ${item.badge ? html`<span class="bn-badge hidden" data-badge="${item.route}">0</span>` : ''}
      </a>`;
  }).join('');

  app.innerHTML = html`
    <aside class="sidebar">
      <div class="brand" data-home title="Ir al inicio">
        <div class="brand-mark"><img src="icons/favicon.svg" alt=""></div>
        <div class="brand-text">
          <span class="brand-name">FLORINDA</span>
          <span class="brand-sub">Establo · v1.3.1</span>
        </div>
      </div>
      <nav class="nav" aria-label="Navegación principal">${raw(navHtml)}</nav>
      <div class="sidebar-foot">
        <button type="button" class="backup-chip" data-backup-chip title="Ir a copias de seguridad">
          ${icon('backup')}
          <span data-backup-text>Cargando copias…</span>
        </button>
        <span class="version-tag">OFFLINE · DATOS LOCALES</span>
      </div>
    </aside>
    <div class="main-wrap">
      <header class="topbar">
        <div class="topbar-title">
          <h1 id="page-title">Inicio</h1>
          <div class="topbar-sub" id="page-sub">RESUMEN DE LA FINCA</div>
        </div>
        <div class="topbar-actions">
          <span class="farm-pill" title="Finca"><span class="dot" data-net-dot></span><span data-farm-name>Mi finca</span></span>
          <button type="button" class="btn btn-icon btn-ghost" data-install title="Instalar aplicación">${icon('download')}</button>
          <button type="button" class="btn btn-icon btn-ghost" data-backup-chip title="Copia de seguridad">${icon('backup')}</button>
        </div>
      </header>
      <div class="inapp-banner hidden" data-inapp-banner>
        <div class="inapp-banner-text">${icon('info')}<span data-inapp-text>Estás en un navegador dentro de otra app. Para instalar Florinda, abre este link en <b>Chrome</b>.</span></div>
        <button type="button" class="btn btn-sm btn-primary" data-install-help>Ver cómo</button>
      </div>
      <main id="main" class="page" tabindex="-1"></main>
    </div>
    <nav class="bottom-nav" aria-label="Navegación inferior">${raw(bottomHtml)}</nav>
  `;

  // Eventos del shell
  app.querySelector('[data-home]')?.addEventListener('click', () => navigate('#/dashboard'));
  app.querySelectorAll('[data-backup-chip]').forEach((b) => b.addEventListener('click', () => navigate('#/backup')));
  app.querySelector('[data-more]')?.addEventListener('click', openMoreSheet);
  app.querySelector('[data-install]')?.addEventListener('click', promptInstall);
  app.querySelector('[data-install-help]')?.addEventListener('click', showInstallHelp);
  const banner = app.querySelector('[data-inapp-banner]');
  if (banner && isInAppBrowser() && !isStandalone()) banner.classList.remove('hidden');

  const netDot = app.querySelector('[data-net-dot]');
  const updateNet = () => {
    if (!netDot) return;
    netDot.className = `dot ${navigator.onLine ? 'green' : 'amber'}`;
    netDot.title = navigator.onLine ? 'En línea' : 'Sin conexión (la app funciona igual)';
  };
  window.addEventListener('online', updateNet);
  window.addEventListener('offline', updateNet);
  updateNet();
}

function updateChrome() {
  const { name } = parseHash();
  const activeRoute = name === 'animal-detail' ? 'animals' : name;
  $$('.nav-link[data-route]').forEach((el) => el.classList.toggle('active', el.dataset.route === activeRoute));
  $$('.bottom-nav-item[data-route]').forEach((el) => el.classList.toggle('active', el.dataset.route === activeRoute));

  const count = alertBadgeCount();
  $$('[data-badge]').forEach((el) => {
    el.textContent = count > 99 ? '99+' : String(count);
    el.classList.toggle('hidden', count === 0);
  });

  const farmEl = document.querySelector('[data-farm-name]');
  if (farmEl) farmEl.textContent = state.settings?.farmName || 'Mi finca';

  const backupText = document.querySelector('[data-backup-text]');
  const chip = document.querySelector('.backup-chip');
  if (backupText && chip) {
    const last = state.settings?.lastBackupAt;
    if (!last) {
      backupText.textContent = 'Sin copia todavía';
      chip.classList.remove('ok');
    } else {
      const days = Math.max(0, Math.floor((Date.now() - new Date(last).getTime()) / 86400000));
      backupText.textContent = days === 0 ? 'Copia al día' : `Última copia: hace ${days} d`;
      chip.classList.toggle('ok', days < (Number(state.settings?.backupReminderDays) || 7));
    }
  }

  const installBtn = document.querySelector('[data-install]');
  if (installBtn) installBtn.classList.toggle('hidden', isStandalone());
}

function openMoreSheet() {
  const root = document.getElementById('sheet-root');
  const items = [
    ['groups', 'Grupos', 'layers'],
    ['reproduction', 'Reproducción', 'baby'],
    ['health', 'Salud', 'heart'],
    ['genealogy', 'Genealogía', 'dna'],
    ['backup', 'Copias', 'backup'],
    ['settings', 'Ajustes', 'settings']
  ];
  root.innerHTML = html`
    <div class="sheet-backdrop" data-sheet-close>
      <div class="sheet" role="dialog" aria-modal="true" aria-label="Más secciones">
        <div class="sheet-handle"></div>
        <h3>Más secciones</h3>
        <div class="sheet-grid">
          ${items.map(([route, label, ico]) => html`
            <a class="sheet-item" href="#/${route}" data-sheet-link>${icon(ico)}<span>${label}</span></a>`)}
          <button type="button" class="sheet-item" data-help>${icon('info')}<span>Ayuda y guía</span></button>
        </div>
      </div>
    </div>`;
  root.querySelector('[data-sheet-close]')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) root.innerHTML = '';
  });
  root.querySelectorAll('[data-sheet-link]').forEach((a) => a.addEventListener('click', () => { root.innerHTML = ''; }));
  root.querySelector('[data-help]')?.addEventListener('click', () => { root.innerHTML = ''; openHelp(); });
}

function openHelp() {
  openModal({
    title: '¿Cómo usar Florinda?',
    subtitle: 'GUÍA RÁPIDA',
    body: html`
      <ol class="help-steps">
        <li><span class="help-num">1</span><div><b>Grupos:</b> organiza tu ganado en Lechería, Cría, Engorde, Toros o Enfermería. Puedes crear los grupos que quieras.</div></li>
        <li><span class="help-num">2</span><div><b>Agrega cada animal</b> con el botón <b>+ Nuevo animal</b>: nombre, número, foto de portada y fecha de nacimiento. La edad se calcula sola cada día.</div></li>
        <li><span class="help-num">3</span><div><b>Marcas:</b> si una marca tiene una forma especial, toca <b>Dibujar</b> y hazla con el dedo. Queda guardada en la ficha del animal.</div></li>
        <li><span class="help-num">4</span><div><b>Producción:</b> registra los litros de leche en <b>Leche</b>; el peso, las vacunas y los partos desde la ficha de cada animal.</div></li>
        <li><span class="help-num">5</span><div><b>Copias:</b> exporta un archivo para no perder tus datos o pasarlos a otro teléfono o al PC. Importa una copia en el otro dispositivo.</div></li>
      </ol>
      <p class="note" style="margin:12px 0 0">Abajo tienes <b>Inicio</b>, <b>Animales</b>, <b>Leche</b>, <b>Alertas</b> y <b>Más</b> para el resto de secciones.</p>`,
    actions: [{ label: 'Entendido', class: 'btn-primary', icon: 'check' }]
  });
}

function closeModalsAndSheets() {
  document.getElementById('modal-root').innerHTML = '';
  document.getElementById('sheet-root').innerHTML = '';
  document.body.style.overflow = '';
}

function makeCtx(route) {
  return {
    state,
    params: route.params,
    query: route.query,
    navigate,
    refresh: async () => { await loadState(); await renderRoute({ scroll: false }); },
    reloadState: loadState,
    toast,
    install: promptInstall,
    canInstall: () => !!installEvent,
    openMore: openMoreSheet
  };
}

async function renderRoute({ scroll = true } = {}) {
  const token = ++renderToken;
  const route = parseHash();
  const mod = ROUTES[route.name] || ROUTES.dashboard;
  const main = document.getElementById('main');
  const ctx = makeCtx(route);

  if (typeof cleanupView === 'function') {
    try { cleanupView(); } catch (e) { console.warn(e); }
    cleanupView = null;
  }

  updateChrome();
  main.innerHTML = html`<div class="empty"><div class="empty-icon">${icon('refresh')}</div><div class="empty-title">Cargando…</div></div>`;

  try {
    const result = await mod.render(ctx);
    if (token !== renderToken) return; // otra navegación ganó
    const titleEl = document.getElementById('page-title');
    const subEl = document.getElementById('page-sub');
    if (titleEl) titleEl.textContent = result.title || 'Florinda';
    if (subEl) subEl.textContent = result.subtitle || '';
    document.title = `${result.title ? `${result.title} · ` : ''}Florinda`;
    main.innerHTML = result.html || '';
    main.dataset.route = route.name;
    if (typeof result.mount === 'function') {
      const cleanup = await result.mount(main, ctx);
      if (typeof cleanup === 'function') cleanupView = cleanup;
    }
    if (scroll) window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  } catch (err) {
    console.error('Error al renderizar la vista:', err);
    if (token !== renderToken) return;
    main.innerHTML = html`
      <div class="empty">
        <div class="empty-icon">${icon('alert')}</div>
        <div class="empty-title">Algo se enredó en el establo</div>
        <div class="empty-text">${err?.message || 'Error desconocido al cargar la vista.'}</div>
        <button type="button" class="btn btn-primary" id="retry-view">${icon('refresh')}Reintentar</button>
      </div>`;
    main.querySelector('#retry-view')?.addEventListener('click', () => renderRoute());
  }
}

function isNativeApp() {
  return !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
}

function closeTopOverlay() {
  const modals = document.querySelectorAll('#modal-root .modal-backdrop');
  if (modals.length) {
    const top = modals[modals.length - 1];
    const closeBtn = top.querySelector('[data-modal-close]');
    if (closeBtn) closeBtn.click();
    return true;
  }
  const sheetRoot = document.getElementById('sheet-root');
  if (sheetRoot?.childElementCount) {
    sheetRoot.innerHTML = '';
    return true;
  }
  return false;
}

async function initNativeNavigation() {
  if (!isNativeApp()) return;
  const App = window.Capacitor?.Plugins?.App;
  if (!App?.addListener) return;
  try {
    await App.addListener('backButton', () => {
      if (closeTopOverlay()) return;
      const route = parseHash();
      if (route.name !== 'dashboard') {
        if (window.history.length > 1) window.history.back();
        else navigate('#/dashboard');
        return;
      }
      App.exitApp?.();
    });
    await App.addListener('appUrlOpen', ({ url }) => {
      try {
        const u = new URL(url);
        if (u.protocol !== 'florinda:') return;
        const route = u.hostname || u.pathname.replace(/^\/+/, '');
        const allowed = new Set(['dashboard', 'animals', 'groups', 'milk', 'health', 'reproduction', 'genealogy', 'alerts', 'backup', 'settings']);
        navigate(`#/${allowed.has(route) ? route : 'dashboard'}`);
      } catch { /* enlace externo inválido */ }
    });
  } catch (err) {
    console.warn('Navegación nativa no disponible:', err?.message || err);
  }
}

function isStandalone() {
  return isNativeApp() || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isInAppBrowser() {
  const ua = navigator.userAgent || '';
  if (/WhatsApp|FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\/|Telegram|TikTok|MicroMessenger/i.test(ua)) return true;
  return /Android/i.test(ua) && /; wv\)/i.test(ua);
}

function showInstallHelp() {
  const ua = navigator.userAgent || '';
  const ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = isInAppBrowser();
  const url = location.origin + location.pathname;
  const body = html`
    ${inApp ? html`<div class="callout danger" style="margin-bottom:12px">${icon('alert')}<div><b>Estás dentro del navegador de otra app</b> (WhatsApp, Instagram, Facebook…). Ese navegador <b>no permite instalar apps</b>. Copia el link y ábrelo en <b>Chrome</b>.</div></div>` : ''}
    ${ios ? html`
      <ol class="install-steps">
        <li>Abre este link en <b>Safari</b> (no dentro de otra app).</li>
        <li>Toca el botón <b>Compartir</b> (cuadrado con flecha).</li>
        <li>Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>.</li>
      </ol>` : html`
      <ol class="install-steps">
        <li>Abre este link en <b>Chrome</b> (no dentro de WhatsApp, Instagram o Facebook).</li>
        <li>Toca el menú <b>⋮</b> arriba a la derecha.</li>
        <li>Elige <b>Instalar aplicación</b> (o <b>Añadir a pantalla de inicio</b> → <b>Instalar</b>).</li>
        <li>Confirma: aparecerá el icono de <b>Florinda</b> como una app más.</li>
      </ol>`}
    <div class="install-link"><span class="mono">${url}</span><button type="button" class="btn btn-sm" data-copy-link>Copiar link</button></div>
    <p class="note">Si el menú de Chrome solo dice “Añadir a pantalla de inicio” sin opción de instalar, acepta igualmente: algunas versiones crean el acceso directo; para que quede como app independiente usa <b>Instalar aplicación</b>.</p>`;
  openModal({
    title: 'Instalar Florinda como app',
    subtitle: 'Icono propio, pantalla completa y funciona sin internet',
    body,
    actions: [{ label: 'Entendido', class: 'btn-primary', icon: 'check' }],
    onMount: ({ body }) => {
      body.querySelector('[data-copy-link]')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(url);
          toast('Link copiado. Pégalo en Chrome', 'success');
        } catch {
          toast('Selecciona y copia el link manualmente', 'info');
        }
      });
    }
  });
}

async function promptInstall() {
  if (isStandalone()) {
    toast('Florinda ya está instalada en este dispositivo', 'success');
    return;
  }
  if (!installEvent) {
    showInstallHelp();
    return;
  }
  installEvent.prompt();
  const choice = await installEvent.userChoice;
  if (choice.outcome === 'accepted') toast('Florinda instalada en tu dispositivo', 'success');
  installEvent = null;
  updateChrome();
}

function registerSW() {
  if (isNativeApp()) return;
  if (!('serviceWorker' in navigator)) return;
  if (!window.isSecureContext) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('Service worker no registrado:', err?.message || err);
    });
  });
}

async function boot() {
  try {
    await db.ensureDefaults();
    await loadState();
    buildShell();
    await renderRoute();
    document.body.dataset.ready = '1';
    if (state.animals.length === 0) {
      // El panel muestra el estado vacío con botón para cargar ejemplo.
    }
    db.requestPersistence().catch(() => {});
    await initNativeNavigation();
  } catch (err) {
    console.error(err);
    const app = document.getElementById('app');
    app.innerHTML = html`
      <div class="boot-screen">
        <div class="empty-icon">${icon('alert')}</div>
        <h1 style="font-size:20px;letter-spacing:2px">No se pudo iniciar Florinda</h1>
        <p class="boot-sub" style="max-width:420px;text-align:center;line-height:1.5">${err?.message || 'Revisa que el navegador permita almacenamiento local (IndexedDB) y vuelve a intentar.'}</p>
        <button type="button" class="btn btn-primary" onclick="location.reload()">${icon('refresh')}Reintentar</button>
      </div>`;
  }
}

window.addEventListener('hashchange', () => {
  if (state.ready) renderRoute();
});

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  updateChrome();
});
window.addEventListener('appinstalled', () => {
  installEvent = null;
  toast('Florinda instalada', 'success');
  updateChrome();
});

window.florinda = { state, loadState, navigate, toast, refresh: async () => { await loadState(); await renderRoute({ scroll: false }); }, promptInstall };
window.__florindaInstall = promptInstall;

registerSW();
boot();
