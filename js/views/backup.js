// Florinda · Establo — copias de seguridad manuales, importación y CSV

import * as db from '../db.js';
import {
  exportBackupFile, readBackupFromFile, importBackup, exportCSV
} from '../backup.js';
import { html, raw, icon, toast, confirmDialog, fmtDate, fmtBytes } from '../ui.js';

const CSV_KINDS = [
  ['animals', 'Animales', 'Inventario completo con dueños, genealogía y marcas'],
  ['milk', 'Leche', 'Todos los ordeños registrados por fecha'],
  ['health', 'Salud', 'Tratamientos, retiros y próximos controles'],
  ['weights', 'Pesos', 'Pesajes y notas de crecimiento'],
  ['reproduction', 'Reproducción', 'Montas, inseminaciones, preñeces y partos']
];

export async function render(ctx) {
  const { state } = ctx;
  const mediaBytes = (state.media || []).reduce((s, m) => s + (Number(m.size) || 0), 0);
  const counts = state.media?.length || 0;
  const lastBackup = state.settings?.lastBackupAt;
  const lastImport = state.settings?.lastImportAt;

  return {
    title: 'Copias',
    subtitle: 'RESPALDO LOCAL Y TRANSFERENCIA',
    html: html`
      <div class="page-head">
        <div>
          <h2>Copias de seguridad</h2>
          <div class="sub">Tus datos viven solo en este dispositivo. Exporta una copia manual para no perderlos y para pasarlos a otro equipo o teléfono.</div>
        </div>
      </div>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat green"><div class="stat-icon">${icon('cow')}</div><div><div class="stat-label">Animales</div><div class="stat-value">${state.animals.length}</div><div class="stat-hint">${state.groups.length} grupos</div></div></div>
        <div class="stat amber"><div class="stat-icon">${icon('camera')}</div><div><div class="stat-label">Fotos y videos</div><div class="stat-value">${counts}</div><div class="stat-hint">${fmtBytes(mediaBytes)} en medios</div></div></div>
        <div class="stat ${raw(lastBackup ? '' : 'red')}"><div class="stat-icon">${icon('backup')}</div><div><div class="stat-label">Última exportación</div><div class="stat-value" style="font-size:17px">${lastBackup ? fmtDate(lastBackup, true) : 'Nunca'}</div><div class="stat-hint">${lastBackup ? 'copia manual guardada' : 'exporta tu primera copia'}</div></div></div>
        <div class="stat violet"><div class="stat-icon">${icon('download')}</div><div><div class="stat-label">Última importación</div><div class="stat-value" style="font-size:17px">${lastImport ? fmtDate(lastImport, true) : 'Nunca'}</div><div class="stat-hint">datos restaurados</div></div></div>
      </div>

      <div class="split" style="margin-bottom:16px">
        <div class="panel">
          <div class="panel-head"><h3>${icon('upload')}Exportar copia completa</h3></div>
          <div class="panel-body">
            <p class="note" style="margin-top:0">
              Genera un archivo <span class="mono">.ganado.json</span> con <b>todo</b>: ajustes, grupos, animales, historial,
              fotos y videos. Guárdalo en un pendrive, en la nube o envíalo a tu teléfono. La copia se hace <b>solo cuando tú pulsas</b> el botón.
            </p>
            <div class="callout info" style="margin:12px 0">
              ${icon('info')}
              <div>Se exportarán <b>${state.animals.length} animales</b>, <b>${state.groups.length} grupos</b> y <b>${counts} medios</b> (${fmtBytes(mediaBytes)}).</div>
            </div>
            <button type="button" class="btn btn-primary btn-lg" id="export-backup">${icon('download')}Exportar copia (.ganado.json)</button>
            <div class="help" style="margin-top:8px">El archivo puede tardar unos segundos si tienes muchos videos.</div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head"><h3>${icon('download')}Importar copia</h3></div>
          <div class="panel-body">
            <p class="note" style="margin-top:0">
              Elige un archivo <span class="mono">.ganado.json</span> exportado desde Florinda. Se revisará antes de tocar tus datos.
            </p>
            <label class="upload-zone" style="margin:12px 0" for="import-file">
              ${icon('file')}
              <span id="import-file-label">Pulsa para elegir el archivo de copia…</span>
              <input id="import-file" type="file" accept=".json,.ganado.json,application/json">
            </label>
            <div id="import-preview"></div>
          </div>
        </div>
      </div>

      <div class="panel" style="margin-bottom:16px">
        <div class="panel-head"><h3>${icon('copy')}Exportar datos a CSV (hoja de cálculo)</h3></div>
        <div class="panel-body">
          <p class="note" style="margin-top:0">Útil para imprimir, revisar en Excel/LibreOffice o compartir con el veterinario. Los CSV son solo de lectura: para restaurar usa la copia <span class="mono">.ganado.json</span>.</p>
          <div class="quick-grid" style="margin-top:12px">
            ${CSV_KINDS.map(([kind, label, desc]) => html`
              <div class="quick-card">
                <div class="qc-head"><span class="qc-name">${label}</span></div>
                <div class="muted" style="font-size:12px">${desc}</div>
                <button type="button" class="btn btn-sm btn-ghost" data-csv="${kind}">${icon('download')}Descargar CSV</button>
              </div>`)}
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head"><h3>${icon('refresh')}Copia manual entre dispositivos</h3></div>
        <div class="panel-body">
          <ol style="margin:0;padding-left:20px;color:var(--text-2);font-size:13px;line-height:1.7">
            <li>En el dispositivo con los datos, pulsa <b>Exportar copia</b> y guarda el archivo.</li>
            <li>Lleva el archivo al otro dispositivo (cable USB, pendrive, nube, correo…).</li>
            <li>Abre Florinda en el otro dispositivo, entra en <b>Copias</b> y elige el archivo en <b>Importar copia</b>.</li>
            <li>Elige <b>Fusionar</b> (recomendado si ambos tienen datos: gana la versión más reciente de cada ficha) o <b>Reemplazar todo</b> (deja este dispositivo exactamente como la copia).</li>
          </ol>
          <div class="callout info" style="margin-top:12px">
            ${icon('shield')}
            <div>Florinda no sube nada a internet ni sincroniza sola: las copias son manuales, tal como pediste. Haz una copia cada semana o después de cambios importantes.</div>
          </div>
        </div>
      </div>`,
    mount(root) {
      root.querySelector('#export-backup')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.innerHTML = `${icon('refresh')}Generando copia…`;
        try {
          const res = await exportBackupFile();
          toast(`Copia exportada: ${res.filename} (${fmtBytes(res.size)})`, 'success', 5000);
          await ctx.refresh();
        } catch (err) {
          console.error(err);
          toast(err?.message || 'No se pudo exportar la copia', 'error');
          btn.disabled = false;
          btn.innerHTML = `${icon('download')}Exportar copia (.ganado.json)`;
        }
      });

      root.querySelectorAll('[data-csv]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          try {
            const res = await exportCSV(btn.dataset.csv);
            toast(`CSV descargado: ${res.filename}`, 'success');
          } catch (err) {
            toast(err?.message || 'No se pudo exportar el CSV', 'error');
          }
          btn.disabled = false;
        });
      });

      const input = root.querySelector('#import-file');
      const label = root.querySelector('#import-file-label');
      const preview = root.querySelector('#import-preview');

      input?.addEventListener('change', async () => {
        const file = input.files?.[0];
        preview.innerHTML = '';
        if (!file) return;
        label.textContent = file.name;
        preview.innerHTML = html`<div class="note" style="margin-top:8px">${icon('refresh')}Revisando archivo…</div>`;
        try {
          const res = await readBackupFromFile(file);
          if (!res.ok) {
            preview.innerHTML = html`
              <div class="callout danger" style="margin-top:8px">
                ${icon('alert')}
                <div>
                  <b>La copia no es válida:</b>
                  <ul style="margin:6px 0 0;padding-left:18px">${res.errors.map((e) => html`<li>${e}</li>`)}</ul>
                </div>
              </div>`;
            return;
          }
          const s = res.summary;
          preview.innerHTML = html`
            <div class="panel" style="margin-top:10px;background:rgba(8,20,26,.5)">
              <div class="panel-body">
                <div class="kv-grid">
                  <div class="kv"><span class="k">Aplicación</span><span class="v">${s.app} v${s.version}</span></div>
                  <div class="kv"><span class="k">Exportada</span><span class="v">${s.exportedAt ? fmtDate(s.exportedAt, true) : '—'}</span></div>
                  <div class="kv"><span class="k">Animales</span><span class="v">${s.animals}</span></div>
                  <div class="kv"><span class="k">Grupos</span><span class="v">${s.groups}</span></div>
                  <div class="kv"><span class="k">Medios</span><span class="v">${s.media}</span></div>
                </div>
                <div class="field" style="margin-top:12px">
                  <label for="import-mode">Modo de importación</label>
                  <select class="select" id="import-mode">
                    <option value="merge">Fusionar con lo que ya tiene este dispositivo (recomendado)</option>
                    <option value="replace">Reemplazar TODO lo que hay en este dispositivo</option>
                  </select>
                  <div class="help">Fusionar compara fechas de actualización ficha por ficha. Reemplazar borra los datos actuales y deja exactamente los de la copia.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
                  <button type="button" class="btn btn-primary" id="do-import">${icon('check')}Importar esta copia</button>
                  <button type="button" class="btn btn-ghost" id="cancel-import">Cancelar</button>
                </div>
              </div>
            </div>`;

          preview.querySelector('#cancel-import')?.addEventListener('click', () => {
            input.value = '';
            label.textContent = 'Pulsa para elegir el archivo de copia…';
            preview.innerHTML = '';
          });

          preview.querySelector('#do-import')?.addEventListener('click', async (e2) => {
            const btn = e2.currentTarget;
            const mode = preview.querySelector('#import-mode')?.value || 'merge';
            if (mode === 'replace') {
              const ok = await confirmDialog({
                title: '¿Reemplazar todos los datos?',
                message: `Se borrarán los datos actuales de este dispositivo (${ctx.state.animals.length} animales) y se reemplazarán por la copia (${s.animals} animales). Esta acción no se puede deshacer.`,
                confirmText: 'Sí, reemplazar todo',
                danger: true
              });
              if (!ok) return;
            }
            btn.disabled = true;
            btn.innerHTML = `${icon('refresh')}Importando…`;
            try {
              const result = await importBackup(res.backup, { mode });
              const bits = [];
              if (result.added != null) bits.push(`${result.added} añadidos`);
              if (result.updated != null) bits.push(`${result.updated} actualizados`);
              toast(`Copia importada${bits.length ? `: ${bits.join(', ')}` : ''}`, 'success', 5000);
              await ctx.refresh();
            } catch (err) {
              console.error(err);
              toast(err?.message || 'No se pudo importar la copia', 'error');
              btn.disabled = false;
              btn.innerHTML = `${icon('check')}Importar esta copia`;
            }
          });
        } catch (err) {
          preview.innerHTML = html`<div class="callout danger" style="margin-top:8px">${icon('alert')}<div>${err?.message || 'No se pudo leer el archivo.'}</div></div>`;
        }
      });
    }
  };
}
