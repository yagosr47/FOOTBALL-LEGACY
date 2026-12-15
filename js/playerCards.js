// js/playerCards.js — cartas colecionáveis: raridades, visual, rendering HTML
import { escapeHTML, attr } from './utils.js';
import { portraitSrc, portraitObjectStyle, portraitZoom } from './portraits.js';

const esc = escapeHTML;

export const RARITIES = [
  { id: 'ultimate', name: 'Ultimate', min: 93 },
  { id: 'icone', name: 'Ícone', min: 999 },      // especiais (históricos)
  { id: 'lendaria', name: 'Lendária', min: 90 },
  { id: 'epica', name: 'Épica', min: 86 },
  { id: 'especial', name: 'Especial', min: 80 },
  { id: 'ouro', name: 'Ouro', min: 74 },
  { id: 'prata', name: 'Prata', min: 66 },
  { id: 'bronze', name: 'Bronze', min: 0 },
];

export function rarityFor(player) {
  if (player.cardRarity) return player.cardRarity;
  const o = player.overall;
  for (const r of RARITIES) {
    if (r.id !== 'icone' && o >= r.min) return r.id;
  }
  return 'bronze';
}

export function rarityName(id) {
  return (RARITIES.find((r) => r.id === id) || RARITIES[RARITIES.length - 1]).name;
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
 * opts: { size: 'sm'|'md'|'lg', showStats, clickable }
 */
export function renderCard(player, club, opts = {}) {
  const size = opts.size || 'md';
  const rar = rarityFor(player);
  const img = portraitSrc(player, club);
  const objStyle = portraitObjectStyle(player);
  const zoom = portraitZoom(player);
  const stats = keyStats(player);
  const rating = player.overall;
  const pos = player.position;
  const name = player.lastName || player.name;

  return `
<div class="card card--${esc(rar)} card--${esc(size)}${opts.clickable ? ' card--clickable' : ''}" data-player="${attr(player.id)}" ${opts.clickable ? 'tabindex="0" role="button"' : ''}>
  <div class="card__glow"></div>
  <div class="card__head">
    <span class="card__rating">${rating}</span>
    <span class="card__pos">${escapeHTML(pos)}</span>
  </div>
  <div class="card__portrait">
    <img src="${attr(img)}" alt="${attr(player.name)}" loading="lazy"
         style="${objStyle}transform:scale(${zoom});"
         onerror="this.onerror=null;this.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 200 260%22><rect width=%22200%22 height=%22260%22 fill=%22%23111827%22/><text x=%22100%22 y=%22135%22 text-anchor=%22middle%22 fill=%22%236b7280%22 font-size=%2214%22>SEM RETRATO</text></svg>')" />
  </div>
  <div class="card__body">
    <div class="card__name">${escapeHTML(name)}</div>
    <div class="card__meta"><span>${escapeHTML(club?.short || '—')}</span><span>${player.age}a</span></div>
    <div class="card__stats">
      ${stats.map(([k, v]) => `<div class="card__stat"><b>${v}</b><span>${k}</span></div>`).join('')}
    </div>
  </div>
  <div class="card__rarity-label">${escapeHTML(rarityName(rar))}</div>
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
    <div class="mini-card__top"><b>${rating}</b> <span>${escapeHTML(player.position)}</span> ${status}</div>
    <div class="mini-card__name">${escapeHTML(player.lastName || player.name)}</div>
    <div class="mini-card__sub">${player.age}a · For ${player.fitness | 0}% · Fm ${player.form | 0}</div>
  </div>
</div>`;
}

/** Probabilidade de sortear cada raridade num pacote (ponderada). */
export function packWeights(luck = 1) {
  return {
    bronze: 34,
    prata: 27,
    ouro: 18,
    especial: 11,
    epica: 6.5 * luck,
    lendaria: 3 * luck,
    icone: 1 * luck,
    ultimate: 0.5 * luck,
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
  return 'bronze';
}
