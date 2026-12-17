// js/playerCards.js — cartas colecionáveis: categoria automática por overall, visual, HTML
// As categorias (ids internos) são determinadas APENAS pelo overall — nunca por escolha
// manual — e nunca aparecem como texto na carta.
import { escapeHTML, attr } from './utils.js';
import { portraitSrc, portraitObjectStyle, portraitZoom } from './portraits.js';
import { crestSVG } from './clubManager.js';

const esc = escapeHTML;

// Faixas de overall (id interno: usado em classes CSS, filtro de listas e pacotes)
export const RARITIES = [
  { id: 'madeira', name: 'Madeira', min: 0, max: 60 },
  { id: 'bronze', name: 'Bronze', min: 61, max: 65 },
  { id: 'prata', name: 'Prata', min: 66, max: 69 },
  { id: 'ouro', name: 'Ouro', min: 70, max: 75 },
  { id: 'fogo', name: 'Fogo', min: 76, max: 80 },
  { id: 'magia', name: 'Magia', min: 81, max: 85 },
  { id: 'cristal', name: 'Cristal', min: 86, max: 90 },
  { id: 'elite', name: 'Elite', min: 91, max: 94 },
  { id: 'lendario', name: 'Lendário', min: 95, max: 97 },
  { id: 'supremo', name: 'Supremo', min: 98, max: 100 },
];

/** Categoria da carta: função central, sempre reavaliada pelo overall atual. */
export function rarityFor(player) {
  const o = Number(player.overall) || 0;
  for (const r of RARITIES) {
    if (o >= r.min && o <= r.max) return r.id;
  }
  return o >= 100 ? 'supremo' : 'madeira';
}

export function rarityName(id) {
  return (RARITIES.find((r) => r.id === id) || RARITIES[0]).name;
}

// Posições em português brasileiro: sigla exibida na carta + nome completo.
// Os IDs internos (GK, CB, ...) continuam os mesmos no motor do jogo.
export const POSITIONS_PT = {
  GK: { short: 'GOL', name: 'Goleiro' },
  CB: { short: 'ZG', name: 'Zagueiro' },
  LB: { short: 'LE', name: 'Lateral Esquerdo' },
  RB: { short: 'LD', name: 'Lateral Direito' },
  DM: { short: 'VOL', name: 'Volante' },
  CM: { short: 'MC', name: 'Meio-Campo' },
  AM: { short: 'MEI', name: 'Meia Ofensivo' },
  LW: { short: 'PE', name: 'Ponta Esquerda' },
  RW: { short: 'PD', name: 'Ponta Direita' },
  ST: { short: 'CA', name: 'Centroavante' },
};

/** Sigla PT-BR da posição (ex.: CB -> ZG). */
export function positionShort(pos) {
  return POSITIONS_PT[pos]?.short || pos || '—';
}

/** Nome completo PT-BR da posição (ex.: CB -> Zagueiro). */
export function positionName(pos) {
  return POSITIONS_PT[pos]?.name || pos || '—';
}

/** Emoji de bandeira a partir de código FIFA de 2 letras (ex.: BRA 🇧🇷). */
export function flagEmoji(code) {
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === 'OUT') return '';
  const A = 127397;
  return String.fromCodePoint(...[...c].map((ch) => ch.charCodeAt(0) + A));
}

function keyStats(player) {
  const a = player.attrs;
  switch (player.position) {
    case 'GK': return [['DEF', a.def], ['FIS', a.phy], ['PAS', a.pas], ['RES', a.sta]];
    case 'CB': return [['DEF', a.def], ['FIS', a.phy], ['VEL', a.vel], ['PAS', a.pas]];
    case 'LB': case 'RB': return [['VEL', a.vel], ['DEF', a.def], ['PAS', a.pas], ['DRI', a.dri]];
    case 'DM': return [['DEF', a.def], ['PAS', a.pas], ['FIS', a.phy], ['RES', a.sta]];
    case 'CM': return [['PAS', a.pas], ['DRI', a.dri], ['DEF', a.def], ['RES', a.sta]];
    case 'AM': return [['PAS', a.pas], ['DRI', a.dri], ['FIN', a.fin], ['VEL', a.vel]];
    case 'LW': case 'RW': return [['VEL', a.vel], ['DRI', a.dri], ['FIN', a.fin], ['PAS', a.pas]];
    default: return [['FIN', a.fin], ['VEL', a.vel], ['DRI', a.dri], ['FIS', a.phy]];
  }
}

/**
 * Renderiza uma carta completa em HTML.
 * Estrutura: overall no canto superior (bem visível), posição, bandeira do país,
 * foto recortada central, nome, escudo do clube e atributos principais embaixo.
 * opts: { size: 'sm'|'md'|'lg', showStats, clickable }
 */
export function renderCard(player, club, opts = {}) {
  const size = opts.size || 'md';
  const rar = rarityFor(player);           // automático — reavaliado a cada overall
  const img = portraitSrc(player, club);
  const objStyle = portraitObjectStyle(player);
  const zoom = portraitZoom(player);
  const stats = keyStats(player);
  const rating = player.overall;
  const pos = positionShort(player.position);
  const posName = positionName(player.position);
  const name = player.lastName || player.name;
  const flag = flagEmoji(player.nationality);
  let crest = '';
  try { crest = club ? crestSVG(club) : ''; } catch { crest = ''; }

  return `
<div class="card card--${esc(rar)} card--${esc(size)}${opts.clickable ? ' card--clickable' : ''}" data-player="${attr(player.id)}" ${opts.clickable ? 'tabindex="0" role="button"' : ''}>
  <div class="card__glow"></div>
  <div class="card__head">
    <span class="card__rating">${rating}</span>
    <span class="card__pos" title="${attr(posName)}">${escapeHTML(pos)}${flag ? ` <i class="card__flag" title="${attr(player.nationality || '')}">${flag}</i>` : ''}</span>
  </div>
  <div class="card__portrait">
    <img src="${attr(img)}" alt="${attr(player.name)}" loading="lazy"
         style="${objStyle}transform:scale(${zoom});"
         onerror="this.onerror=null;this.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 200 260%22><rect width=%22200%22 height=%22260%22 fill=%22%23111827%22/><text x=%22100%22 y=%22135%22 text-anchor=%22middle%22 fill=%22%236b7280%22 font-size=%2214%22>SEM RETRATO</text></svg>')"
         />
  </div>
  <div class="card__body">
    <div class="card__name">${escapeHTML(name)}</div>
    <div class="card__position">${escapeHTML(posName)}</div>
    <div class="card__meta">
      ${crest ? `<span class="card__crest">${crest}</span>` : ''}
      <span>${escapeHTML(club?.short || '—')}</span><span>${player.age} anos</span>
    </div>
    <div class="card__stats">
      ${stats.map(([k, v]) => `<div class="card__stat"><b>${v}</b><span>${k}</span></div>`).join('')}
    </div>
  </div>
</div>`;
}

/** Versão compacta (listas, escalação). */
export function renderMiniCard(player, club, opts = {}) {
  const rar = rarityFor(player);
  const img = portraitSrc(player, club);
  const rating = player.overall;
  const status = player.injury
    ? `<span class="pill pill--danger" title="${attr(player.injury.name)}">⚔ ${player.injury.days}d</span>`
    : opts.status || '';
  return `
<div class="mini-card card--${esc(rar)}${opts.clickable ? ' card--clickable' : ''}" data-player="${attr(player.id)}" ${opts.clickable ? 'tabindex="0" role="button"' : ''}>
  <img class="mini-card__img" src="${attr(img)}" alt="${attr(player.name)}" loading="lazy" style="${portraitObjectStyle(player)}" />
  <div class="mini-card__info">
    <div class="mini-card__top"><b>${rating}</b> <span title="${attr(positionName(player.position))}">${escapeHTML(positionShort(player.position))}</span> ${status}</div>
    <div class="mini-card__name">${escapeHTML(player.lastName || player.name)}</div>
    <div class="mini-card__sub">${escapeHTML(positionName(player.position))} · ${player.age} anos · Físico ${player.fitness | 0}% · Forma ${player.form | 0}</div>
  </div>
</div>`;
}

/** Probabilidade de sortear cada categoria num pacote (ponderada). */
export function packWeights(luck = 1) {
  return {
    madeira: 34,
    bronze: 27,
    prata: 18,
    ouro: 11,
    fogo: 6.5 * luck,
    magia: 4 * luck,
    cristal: 2.5 * luck,
    elite: 1.5 * luck,
    lendario: 1 * luck,
    supremo: 0.5 * luck,
  };
}

export function rollRarity(rng, luck = 1) {
  const w = packWeights(luck);
  const total = Object.values(w).reduce((s, v) => s + v, 0);
  let r = rng() * total;
  for (const [k, v] of Object.entries(w)) {
    r -= v;
    if (r <= 0) return k;
  }
  return 'madeira';
}
