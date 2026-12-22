// Florinda · Establo — ajustes de la finca, instalación, datos y zona peligrosa

import * as db from '../db.js';
import { APP_NAME, SCHEMA_VERSION } from '../model.js';
import { html, raw, icon, toast, confirmDialog, confirmTyped, fmtBytes, openModal, applyTheme } from '../ui.js';

async function photoHash(blob) {
  try {
    if (blob && globalThis.crypto?.subtle) {
      const buf = await blob.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch { /* usa respaldo abajo */ }
  return `${blob?.size || 0}:${blob?.type || ''}`;
}

async function findDuplicatePhotos() {
  const [media, animals] = await Promise.all([db.listMedia(), db.listAnimals()]);
  const animalMap = new Map(animals.map((a) => [a.id, a]));
  const photos = media.filter((m) => m.type === 'photo');
  const buckets = new Map();
  for (const m of photos) {
    const hash = await photoHash(m.blob);
    const key = `${m.animalId || 'sin-animal'}|${hash}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(m);
  }
  const groups = [];
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const animal = animalMap.get(list[0].animalId);
    const sorted = [...list].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
    const keep = sorted.find((m) => animal && m.id === animal.coverMediaId) || sorted[0];
    const extras = sorted.filter((m) => m.id !== keep.id);
    groups.push({
      animalName: animal?.name || (animal?.number ? `N.º ${animal.number}` : 'Animal sin nombre'),
      keep,
      extras
    });
  }
  return groups;
}

function openDuplicatesModal(groups, ctx) {
  const extras = groups.flatMap((g) => g.extras);
  const totalBytes = extras.reduce((sum, m) => sum + (Number(m.size) || 0), 0);
  openModal({
    title: 'Fotos duplicadas',
    subtitle: 'MANTENIMIENTO',
    size: 'modal-lg',
    body: html`
      <div class="callout info" style="margin-bottom:12px">${icon('info')}<div>Se encontraron <b>${extras.length}</b> fotos repetidas (${fmtBytes(totalBytes)}). Se conservará una copia de cada una y la portada actual del animal.</div></div>
      <div class="mark-list">
        ${groups.map((g) => html`
          <div class="mark-card">
            <div class="mark-card-head">
              <span class="chip chip-amber">${g.extras.length} repetida${g.extras.length === 1 ? '' : 's'}</span>
              <b>${g.animalName}</b>
            </div>
            <div class="muted">Se borrarán las fotos repetidas y quedará una sola.</div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
              ${g.extras.map((m) => html`<div style="width:76px">
                ${m.thumb ? html`<img src="${m.thumb}" alt="Foto repetida" style="width:76px;height:58px;object-fit:cover;border-radius:8px;border:1px solid var(--line);background:#fff;display:block">` : html`<div class="mark-drawing-preview">${icon('camera')}</div>`}
                <div class="muted" style="font-size:10px;margin-top:3px">${fmtBytes(Number(m.size) || 0)}</div>
              </div>`)}
            </div>
          </div>`)}
      </div>`,
    actions: [
      { label: 'Cancelar', class: 'btn-ghost' },
      {
        label: `Eliminar ${extras.length} duplicada${extras.length === 1 ? '' : 's'}`,
        class: 'btn-danger',
        icon: 'trash',
        busyLabel: 'Limpiando fotos…',
        onClick: async () => {
          for (const m of extras) await db.deleteMedia(m.id);
          toast(`Se eliminaron ${extras.length} foto${extras.length === 1 ? '' : 's'} duplicada${extras.length === 1 ? '' : 's'}`, 'success');
          await ctx.reloadState();
          await ctx.refresh();
          return true;
        }
      }
    ]
  });
}

export async function render(ctx) {
  const { state } = ctx;
  const s = state.settings || {};
  const [est, counts] = await Promise.all([db.storageEstimate(), db.getCounts()]);
  const pct = est.quota ? Math.min(100, Math.round((est.usage / est.quota) * 100)) : 0;
  const standalone = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform()) || window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  return {
    title: 'Ajustes',
    subtitle: 'CONFIGURACIÓN DE FLORINDA',
    html: html`
      <div class="page-head">
        <div>
          <h2>Ajustes</h2>
          <div class="sub">Datos de la finca, instalación en PC o teléfono, almacenamiento y mantenimiento.</div>
        </div>
      </div>

      <div class="split" style="margin-bottom:16px">
        <div class="panel">
          <div class="panel-head"><h3>${icon('cow')}Datos de la finca</h3></div>
          <div class="panel-body">
            <form id="settings-form" class="form-grid">
              <div class="field"><label for="s-farm">Nombre de la finca</label><input class="input" id="s-farm" maxlength="80" value="${s.farmName || ''}" placeholder="Ej.: Finca La Esperanza"></div>
              <div class="field"><label for="s-owner">Dueño / responsable</label><input class="input" id="s-owner" maxlength="80" value="${s.owner || ''}" placeholder="Tu nombre"></div>
              <div class="field"><label for="s-phone">Teléfono</label><input class="input" id="s-phone" maxlength="40" value="${s.phone || ''}" placeholder="Opcional"></div>
              <div class="field"><label for="s-address">Ubicación</label><input class="input" id="s-address" maxlength="120" value="${s.address || ''}" placeholder="Vereda, municipio…"></div>
              <div class="field"><label for="s-currency">Símbolo de moneda</label><input class="input" id="s-currency" maxlength="6" value="${s.currency || '$'}"></div>
              <div class="field"><label for="s-backup-days">Recordar copia cada (días)</label><input class="input" id="s-backup-days" type="number" min="1" max="90" step="1" value="${s.backupReminderDays ?? 7}"></div>
              <div class="field"><label for="s-theme">Apariencia</label>
                <select class="select" id="s-theme">
                  <option value="dark" ${raw(s.theme !== 'light' ? 'selected' : '')}>Oscuro · jade</option>
                  <option value="light" ${raw(s.theme === 'light' ? 'selected' : '')}>Claro · blanco</option>
                </select>
                <div class="help">Se aplica y guarda al elegirlo.</div>
              </div>
              <div class="field full"><button type="submit" class="btn btn-primary">${icon('check')}Guardar ajustes</button></div>
            </form>
          </div>
        </div>

        <div>
          <div class="panel" style="margin-bottom:14px">
            <div class="panel-head"><h3>${icon('download')}Instalar como aplicación</h3></div>
            <div class="panel-body">
              <p class="note" style="margin-top:0">
                Florinda es una PWA: funciona sin internet y se instala como una app normal en <b>PC</b> y <b>teléfono</b>.
              </p>
              ${standalone ? html`
                <div class="callout info" style="margin:10px 0">${icon('check')}<div>Ya estás usando Florinda como aplicación instalada en este dispositivo.</div></div>` : html`
                <button type="button" class="btn btn-primary btn-block" id="install-btn" style="margin:10px 0">${icon('download')}Instalar Florinda en este dispositivo</button>
                <div class="callout info" style="margin:10px 0">${icon('info')}<div>Si estás dentro de WhatsApp, Instagram o Facebook, ese navegador no permite instalar: copia el link y ábrelo en <b>Chrome</b> (Android) o <b>Safari</b> (iPhone).</div></div>`}
              <ul class="list-clean list-steps" style="font-size:12.5px">
                <li><b>PC (Linux/Windows/Mac):</b> abre la app en Brave/Chrome desde el servidor local o instálala desde el menú del navegador. En este equipo tienes <span class="mono">run.sh</span> y el acceso directo <span class="mono">florinda.desktop</span>.</li>
                <li><b>Android:</b> abre la URL en Chrome → menú ⋮ → <b>Instalar aplicación</b>. Queda con su icono y funciona offline.</li>
                <li><b>iPhone:</b> Safari → Compartir → <b>Agregar a pantalla de inicio</b>.</li>
              </ul>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head"><h3>${icon('archive')}Almacenamiento local</h3></div>
            <div class="panel-body">
              <div class="kv-grid" style="margin-bottom:10px">
                <div class="kv"><span class="k">Animales</span><span class="v">${counts.animals}</span></div>
                <div class="kv"><span class="k">Grupos</span><span class="v">${counts.groups}</span></div>
                <div class="kv"><span class="k">Medios</span><span class="v">${counts.media}</span></div>
                <div class="kv"><span class="k">Uso</span><span class="v">${fmtBytes(est.usage)}</span></div>
              </div>
              <div class="progress"><span style="width:${pct}%"></span></div>
              <div class="help" style="margin-top:6px">${est.quota ? `${pct}% de ${fmtBytes(est.quota)} disponibles en el navegador.` : 'El navegador no informa la cuota de almacenamiento.'}</div>
              <div class="note" style="margin-top:8px">Los datos viven en la base local del navegador (IndexedDB). Si borras los datos del navegador sin haber exportado una copia, se pierden. Exporta desde <a href="#/backup">Copias</a>.</div>
            </div>
          </div>

          <div class="panel" style="margin-top:14px">
            <div class="panel-head"><h3>${icon('camera')}Fotos duplicadas</h3></div>
            <div class="panel-body">
              <p class="note" style="margin-top:0">Busca fotos repetidas del mismo animal y borra las sobrantes para liberar espacio. Siempre conserva una copia y la portada actual.</p>
              <button type="button" class="btn" id="check-duplicates">${icon('search')}Revisar fotos duplicadas</button>
            </div>
          </div>
        </div>
      </div>

      <div class="panel" style="margin-bottom:16px">
        <div class="panel-head"><h3>${icon('star')}Datos de ejemplo</h3></div>
        <div class="panel-body">
          <p class="note" style="margin-top:0">Carga un establo de demostración (vacas de ordeño, toro, terneros con fotos, leche, salud y genealogía) para probar la app. Se añaden sin borrar lo que ya tengas.</p>
          <button type="button" class="btn btn-amber" id="load-demo-settings">${icon('star')}Cargar datos de ejemplo</button>
        </div>
      </div>

      <div class="panel" style="border-color:rgba(255,97,112,.35)">
        <div class="panel-head"><h3 style="color:var(--red)">${icon('alert')}Zona peligrosa</h3></div>
        <div class="panel-body">
          <p class="note" style="margin-top:0"><b>Borrar todos los datos</b> elimina animales, grupos, fotos, videos y ajustes de este dispositivo. Exporta una copia antes. No se puede deshacer.</p>
          <button type="button" class="btn btn-danger" id="reset-all">${icon('trash')}Borrar todos los datos</button>
        </div>
      </div>

      <div class="note" style="margin-top:14px;text-align:center">
        ${APP_NAME} · Establo v1.3.1 · esquema v${SCHEMA_VERSION} · funciona 100% offline · datos solo en este dispositivo
      </div>`,
    mount(root) {
      root.querySelector('#settings-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const num = (id) => Number(root.querySelector(id)?.value) || 0;
        try {
          await db.saveSettings({
            farmName: root.querySelector('#s-farm').value.trim() || 'Mi finca',
            owner: root.querySelector('#s-owner').value.trim(),
            phone: root.querySelector('#s-phone').value.trim(),
            address: root.querySelector('#s-address').value.trim(),
            currency: root.querySelector('#s-currency').value.trim() || '$',
            backupReminderDays: Math.max(1, num('#s-backup-days') || 7)
          });
          toast('Ajustes guardados', 'success');
          await ctx.refresh();
        } catch (err) {
          toast(err?.message || 'No se pudieron guardar los ajustes', 'error');
        }
      });

      root.querySelector('#s-theme')?.addEventListener('change', async (e) => {
        const theme = e.target.value === 'light' ? 'light' : 'dark';
        applyTheme(theme);
        try {
          await db.saveSettings({ theme });
          if (ctx.state.settings) ctx.state.settings.theme = theme;
          toast(theme === 'light' ? 'Modo claro activado' : 'Modo oscuro activado', 'success');
        } catch (err) {
          toast(err?.message || 'No se pudo guardar el tema', 'error');
        }
      });

      root.querySelector('#install-btn')?.addEventListener('click', () => ctx.install());

      root.querySelector('#load-demo-settings')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const ok = await confirmDialog({
          title: '¿Cargar datos de ejemplo?',
          message: 'Se añadirán varios animales de demostración con fotos, leche y genealogía. No se borra nada de lo que ya tienes.',
          confirmText: 'Cargar ejemplo',
          danger: false
        });
        if (!ok) return;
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

      root.querySelector('#check-duplicates')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const original = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = `${icon('refresh')}Revisando fotos…`;
        try {
          const groups = await findDuplicatePhotos();
          btn.disabled = false;
          btn.innerHTML = original;
          if (!groups.length) {
            toast('No se encontraron fotos duplicadas. Todo limpio.', 'success');
            return;
          }
          openDuplicatesModal(groups, ctx);
        } catch (err) {
          console.error(err);
          btn.disabled = false;
          btn.innerHTML = original;
          toast(err?.message || 'No se pudieron revisar las fotos', 'error');
        }
      });

      root.querySelector('#reset-all')?.addEventListener('click', async () => {
        const first = await confirmDialog({
          title: '¿Borrar todos los datos?',
          message: 'Esto elimina animales, grupos, fotos, videos y ajustes de este dispositivo. Asegúrate de haber exportado una copia.',
          confirmText: 'Continuar',
          danger: true
        });
        if (!first) return;
        const typed = await confirmTyped({
          title: 'Confirmación final',
          message: 'Se borrará TODO el establo de este dispositivo y se restaurarán los grupos y ajustes por defecto.',
          word: 'BORRAR',
          confirmText: 'Borrar todo'
        });
        if (!typed) return;
        try {
          await db.resetAll();
          toast('Datos borrados. Florinda quedó como nueva.', 'success');
          ctx.navigate('#/dashboard');
          await ctx.refresh();
        } catch (err) {
          toast(err?.message || 'No se pudieron borrar los datos', 'error');
        }
      });
    }
  };
}
