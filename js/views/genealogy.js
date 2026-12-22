// Florinda · Establo — árbol genealógico y líneas familiares

import {
  calculateAge, childrenOf, parentOf, categoryLabel, activePregnancy
} from '../model.js';
import { html, raw, icon, navigate } from '../ui.js';
import { animalCard } from './shared.js';

function fullName(a) {
  if (!a) return '';
  return a.name || (a.number ? `N.º ${a.number}` : 'Sin nombre');
}

function genNode(animal, rel, { center = false, fallbackName = '' } = {}) {
  if (!animal) {
    return html`
      <div class="gen-node unknown">
        <span class="g-rel">${rel}</span>
        <span class="g-name">${fallbackName || 'Desconocido'}</span>
        <span class="g-meta">${fallbackName ? 'Externo · sin ficha' : 'Sin registro'}</span>
      </div>`;
  }
  const age = calculateAge(animal.birthDate);
  const cls = `${animal.sex === 'M' ? 'male' : 'female'}${center ? ' center' : ''}`;
  return html`
    <a class="gen-node ${raw(cls)}" href="#/animal/${raw(animal.id)}?tab=genealogia" title="${fullName(animal)} · ${categoryLabel(animal.category)}">
      <span class="g-rel">${rel}</span>
      <span class="g-name">${fullName(animal)}</span>
      <span class="g-meta">${animal.number ? `N.º ${animal.number}` : ''}${animal.number && age ? ' · ' : ''}${age ? age.shortLabel : ''}</span>
    </a>`;
}

/** Árbol de 3 generaciones + hermanos + hijos. Reutilizable en la ficha. */
export function renderPedigree(animal, state) {
  const animals = state.animals || [];
  const mother = parentOf(animals, animal.motherId);
  const father = parentOf(animals, animal.fatherId);
  const gm = mother ? parentOf(animals, mother.motherId) : null;
  const gf = mother ? parentOf(animals, mother.fatherId) : null;
  const pgm = father ? parentOf(animals, father.motherId) : null;
  const pgf = father ? parentOf(animals, father.fatherId) : null;
  const siblings = animals.filter((a) => a.id !== animal.id && (
    (animal.motherId && a.motherId === animal.motherId) || (animal.fatherId && a.fatherId === animal.fatherId)
  ));
  const children = childrenOf(animals, animal.id);
  const hasAny = mother || father || animal.externalMother || animal.externalFather || siblings.length || children.length || gm || gf || pgm || pgf;

  if (!hasAny) {
    return html`
      <div class="empty" style="padding:26px 16px">
        <div class="empty-icon">${icon('dna')}</div>
        <div class="empty-title">Sin datos genealógicos</div>
        <div class="empty-text">Edita la ficha de ${fullName(animal)} y selecciona su madre o su padre para empezar a construir el árbol.</div>
        <a class="btn btn-ghost" href="#/animal/${raw(animal.id)}?tab=ficha">${icon('edit')}Editar ficha</a>
      </div>`;
  }

  const grandparentsRow = [gm, gf, pgm, pgf];
  const hasGrandparents = grandparentsRow.some(Boolean) || (mother && (mother.externalMother || mother.externalFather)) || (father && (father.externalMother || father.externalFather));

  return html`
    <div class="gen-wrap">
      <div class="gen-tree">
        ${hasGrandparents ? html`
          <div class="gen-row">
            ${genNode(gm, 'Abuela materna', { fallbackName: mother?.externalMother || '' })}
            ${genNode(gf, 'Abuelo materno', { fallbackName: mother?.externalFather || '' })}
            ${genNode(pgm, 'Abuela paterna', { fallbackName: father?.externalMother || '' })}
            ${genNode(pgf, 'Abuelo paterno', { fallbackName: father?.externalFather || '' })}
          </div>
          <div class="gen-link"></div>` : ''}
        <div class="gen-row">
          ${genNode(mother, 'Madre', { fallbackName: animal.externalMother || '' })}
          ${genNode(father, 'Padre', { fallbackName: animal.externalFather || '' })}
        </div>
        <div class="gen-link"></div>
        <div class="gen-row">
          ${genNode(animal, 'Este animal', { center: true })}
          ${siblings.map((s) => genNode(s, s.sex === 'M' ? 'Hermano' : 'Hermana'))}
        </div>
        ${children.length ? html`
          <div class="gen-link"></div>
          <div class="gen-row">
            ${children.map((c) => {
              const otherParentId = c.motherId === animal.id ? c.fatherId : c.motherId;
              const other = otherParentId ? parentOf(animals, otherParentId) : null;
              const rel = c.motherId === animal.id ? 'Hijo/a' : 'Hijo/a';
              return html`
                <div class="gen-col">
                  ${genNode(c, rel)}
                  ${other ? html`<div class="gen-link"></div>${genNode(other, 'Otro progenitor')}` : ''}
                </div>`;
            })}
          </div>` : ''}
      </div>
    </div>`;
}

function relationsSummary(animal, state) {
  const animals = state.animals || [];
  const mother = parentOf(animals, animal.motherId);
  const father = parentOf(animals, animal.fatherId);
  const children = childrenOf(animals, animal.id);
  const grandchildren = children.flatMap((c) => childrenOf(animals, c.id));
  const siblings = animals.filter((a) => a.id !== animal.id && (
    (animal.motherId && a.motherId === animal.motherId) || (animal.fatherId && a.fatherId === animal.fatherId)
  ));
  const preg = activePregnancy(animal);

  const rows = [
    ['Madre', mother ? fullName(mother) : (animal.externalMother || 'Desconocida')],
    ['Padre', father ? fullName(father) : (animal.externalFather || 'Desconocido')],
    ['Hermanos', siblings.length ? siblings.map(fullName).join(', ') : 'Ninguno registrado'],
    ['Hijos', children.length ? children.map(fullName).join(', ') : 'Ninguno registrado'],
    ['Nietos', grandchildren.length ? grandchildren.map(fullName).join(', ') : 'Ninguno registrado']
  ];
  return { rows, children, grandchildren, siblings, mother, father, preg };
}

/* ---------------- Vista global ---------------- */
export async function render(ctx) {
  const { state, query } = ctx;
  const focus = query.animal ? state.animals.find((a) => a.id === query.animal) : null;
  const sorted = [...state.animals].sort((a, b) => String(fullName(a)).localeCompare(String(fullName(b)), 'es', { numeric: true }));

  const withParents = state.animals.filter((a) => a.motherId || a.fatherId || a.externalMother || a.externalFather).length;
  const motherIds = new Set(state.animals.filter((a) => a.motherId).map((a) => a.motherId));
  const fatherIds = new Set(state.animals.filter((a) => a.fatherId).map((a) => a.fatherId));
  const totalChildren = state.animals.filter((a) => a.motherId || a.fatherId).length;

  const selection = html`
    <div class="field" style="max-width:420px">
      <label for="gen-focus">Elige un animal para ver su árbol</label>
      <select class="select" id="gen-focus">
        <option value="">— Selecciona un animal —</option>
        ${sorted.map((a) => html`<option value="${raw(a.id)}" ${raw(focus && a.id === focus.id ? 'selected' : '')}>${fullName(a)}${a.number ? ` · N.º ${a.number}` : ''}${a.sex === 'M' ? ' (macho)' : ' (hembra)'}</option>`)}
      </select>
    </div>`;

  let bodyHtml;
  if (focus) {
    const rel = relationsSummary(focus, state);
    bodyHtml = html`
      <div class="panel" style="margin-bottom:14px">
        <div class="panel-head">
          <h3>Árbol de ${fullName(focus)}</h3>
          <span class="chip chip-amber" style="margin-left:auto">${focus.number ? `N.º ${focus.number} · ` : ''}${categoryLabel(focus.category)}</span>
        </div>
        <div class="panel-body">
          ${raw(renderPedigree(focus, state))}
        </div>
      </div>

      <div class="split">
        <div class="panel">
          <div class="panel-head"><h3>Relaciones</h3><a class="btn btn-sm btn-ghost" style="margin-left:auto" href="#/animal/${raw(focus.id)}">${icon('eye')}Ver ficha</a></div>
          <div class="panel-body">
            <div class="kv-grid">
              ${rel.rows.map(([k, v]) => html`<div class="kv"><span class="k">${k}</span><span class="v">${v}</span></div>`)}
            </div>
            ${rel.preg ? html`<div class="callout info" style="margin-top:12px">${icon('baby')}<div><b>Preñez activa:</b> parto probable ${rel.preg.dueDate || 'sin fecha'}.</div></div>` : ''}
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><h3>Descendencia directa</h3></div>
          <div class="panel-body">
            ${rel.children.length ? html`
              <ul class="list-clean">
                ${rel.children.map((c) => {
                  const age = calculateAge(c.birthDate);
                  return html`
                    <li>
                      <div style="min-width:0;flex:1">
                        <a href="#/animal/${raw(c.id)}?tab=genealogia"><b>${fullName(c)}</b></a>
                        <div class="muted" style="font-size:11.5px">${categoryLabel(c.category)}${age ? ` · ${age.label}` : ''}</div>
                      </div>
                      <span class="chip ${c.sex === 'M' ? 'chip-violet' : 'chip-cyan'}">${c.sex === 'M' ? 'Macho' : 'Hembra'}</span>
                    </li>`;
                })}
              </ul>` : html`<div class="note">Sin hijos registrados. Puedes registrar un parto en la pestaña Reproducción de este animal para vincular sus crías.</div>`}
          </div>
        </div>
      </div>

      <div class="section-title" style="margin-top:18px">Otras fichas del establo</div>
      <div class="quick-grid">
        ${sorted.filter((a) => a.id !== focus.id).slice(0, 12).map((a) => {
          const age = calculateAge(a.birthDate);
          return html`
            <a class="quick-card" href="#/genealogy?animal=${raw(a.id)}" style="text-decoration:none">
              <div class="qc-head"><span class="qc-name">${fullName(a)}</span><span class="qc-num">${a.number ? `N.º ${a.number}` : ''}</span></div>
              <div class="animal-meta">${categoryLabel(a.category)}${age ? html` · <span>${age.shortLabel}</span>` : ''}</div>
            </a>`;
        })}
      </div>`;
  } else {
    // Panorama: líneas maternas
    const mothers = [...motherIds].map((id) => parentOf(state.animals, id)).filter(Boolean);
    const bulls = [...fatherIds].map((id) => parentOf(state.animals, id)).filter(Boolean);
    bodyHtml = html`
      <div class="panel" style="margin-bottom:14px">
        <div class="panel-head"><h3>Buscar el árbol de un animal</h3></div>
        <div class="panel-body">${raw(selection)}</div>
      </div>

      ${mothers.length ? html`
        <div class="section-title">Líneas maternas</div>
        <div class="quick-grid" style="margin-bottom:18px">
          ${mothers.map((m) => {
            const kids = childrenOf(state.animals, m.id).filter((c) => c.motherId === m.id);
            return html`
              <div class="quick-card">
                <div class="qc-head">
                  <a class="qc-name" href="#/genealogy?animal=${raw(m.id)}">${fullName(m)}</a>
                  <span class="qc-num">${kids.length} cría${kids.length === 1 ? '' : 's'}</span>
                </div>
                <div class="animal-meta"><span>${categoryLabel(m.category)}</span>${m.number ? html`<span>· N.º ${m.number}</span>` : ''}</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px">
                  ${kids.map((k) => html`<a class="chip chip-cyan" href="#/animal/${raw(k.id)}?tab=genealogia">${fullName(k)}</a>`)}
                </div>
                <div class="quick-inputs"><a class="btn btn-sm btn-ghost btn-block" href="#/genealogy?animal=${raw(m.id)}">${icon('dna')}Ver árbol</a></div>
              </div>`;
          })}
        </div>` : ''}

      ${bulls.length ? html`
        <div class="section-title">Líneas paternas</div>
        <div class="quick-grid" style="margin-bottom:18px">
          ${bulls.map((b) => {
            const kids = childrenOf(state.animals, b.id).filter((c) => c.fatherId === b.id);
            return html`
              <div class="quick-card">
                <div class="qc-head">
                  <a class="qc-name" href="#/genealogy?animal=${raw(b.id)}">${fullName(b)}</a>
                  <span class="qc-num">${kids.length} cría${kids.length === 1 ? '' : 's'}</span>
                </div>
                <div class="animal-meta"><span>${categoryLabel(b.category)}</span>${b.number ? html`<span>· N.º ${b.number}</span>` : ''}</div>
                <div style="display:flex;flex-wrap:wrap;gap:4px">
                  ${kids.map((k) => html`<a class="chip chip-violet" href="#/animal/${raw(k.id)}?tab=genealogia">${fullName(k)}</a>`)}
                </div>
                <div class="quick-inputs"><a class="btn btn-sm btn-ghost btn-block" href="#/genealogy?animal=${raw(b.id)}">${icon('dna')}Ver árbol</a></div>
              </div>`;
          })}
        </div>` : ''}

      ${!mothers.length && !bulls.length ? html`
        <div class="empty">
          <div class="empty-icon">${icon('dna')}</div>
          <div class="empty-title">Todavía no hay lazos familiares</div>
          <div class="empty-text">Abre la ficha de un animal y elige su madre o su padre en la sección de genealogía. También puedes registrar un parto para vincular las crías automáticamente.</div>
          <a class="btn btn-primary" href="#/animals">${icon('cow')}Ir a animales</a>
        </div>` : ''}

      <div class="section-title" style="margin-top:18px">Todos los animales</div>
      <div class="animal-grid">
        ${sorted.map((a) => animalCard(a, state))}
      </div>`;
  }

  return {
    title: 'Familia',
    subtitle: 'ÁRBOLES Y LÍNEAS FAMILIARES',
    html: html`
      <div class="page-head">
        <div>
          <h2>Familia</h2>
          <div class="sub">Madres, padres, abuelos, hermanos y descendencia de cada animal.</div>
        </div>
        ${focus ? html`<div class="page-actions"><a class="btn btn-ghost" href="#/genealogy">${icon('arrowLeft')}Ver panorama</a></div>` : ''}
      </div>

      <div class="stat-grid" style="margin-bottom:16px">
        <div class="stat"><div class="stat-icon">${icon('dna')}</div><div><div class="stat-label">Con padres registrados</div><div class="stat-value">${withParents}</div><div class="stat-hint">de ${state.animals.length} animales</div></div></div>
        <div class="stat violet"><div class="stat-icon">${icon('baby')}</div><div><div class="stat-label">Líneas maternas</div><div class="stat-value">${motherIds.size}</div><div class="stat-hint">madres con crías</div></div></div>
        <div class="stat amber"><div class="stat-icon">${icon('cow')}</div><div><div class="stat-label">Líneas paternas</div><div class="stat-value">${fatherIds.size}</div><div class="stat-hint">toros con crías</div></div></div>
        <div class="stat green"><div class="stat-icon">${icon('link')}</div><div><div class="stat-label">Crías vinculadas</div><div class="stat-value">${totalChildren}</div><div class="stat-hint">con madre o padre</div></div></div>
      </div>

      ${focus ? '' : raw(selection)}
      ${focus ? '' : html`<div class="gen-spacer" aria-hidden="true"></div>`}
      ${bodyHtml}`,
    mount(root) {
      root.querySelector('#gen-focus')?.addEventListener('change', (e) => {
        const id = e.target.value;
        if (id) navigate(`#/genealogy?animal=${id}`);
        else navigate('#/genealogy');
      });
    }
  };
}

/* ---------------- Panel dentro de la ficha del animal ---------------- */
export function renderAnimalPanel(animal, ctx) {
  return html`
    <div class="panel" style="margin-bottom:14px">
      <div class="panel-head">
        <h3>Árbol genealógico</h3>
        <a class="btn btn-sm btn-ghost" style="margin-left:auto" href="#/genealogy?animal=${raw(animal.id)}">${icon('dna')}Vista completa</a>
      </div>
      <div class="panel-body">
        ${raw(renderPedigree(animal, ctx.state))}
      </div>
    </div>`;
}
