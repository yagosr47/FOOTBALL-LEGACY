// js/clubManager.js — estado do clube: escudo (SVG), uniformes, estádio, metas
import { hashStr, mulberry32, escapeHTML, attr, clamp } from './utils.js';
import { CLUB_FINANCE } from './data/club_facts.js';

/** Escudo SVG determinístico por semente do clube. */
export function crestSVG(club) {
  const seed = club.crest?.seed ?? hashStr(club.name);
  const rng = mulberry32(seed);
  const shape = Math.floor(rng() * 4);
  const c1 = club.colors.primary;
  const c2 = club.colors.secondary;
  const stripe = rng() < 0.5;
  const star = club.titles?.league > 0;
  const initial = (club.name.replace(/^(FC|SC|AC|EC|Athletic|Sporting|Racing|Deportivo|Atlético|Union)\s+/i, '')[0] || club.short[0] || 'F').toUpperCase();

  const shield = [
    'M100 12 L172 36 L172 110 Q172 172 100 208 Q28 172 28 110 L28 36 Z',      // clássico
    'M100 10 L176 30 L164 150 Q150 196 100 214 Q50 196 36 150 L24 30 Z',      // pontudo
    'M100 14 L170 40 Q170 120 100 206 Q30 120 30 40 Z',                       // goteira
    'M34 28 L166 28 L166 130 Q166 180 100 208 Q34 180 34 130 Z',              // retangular
  ][shape];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" class="crest" role="img" aria-label="Escudo ${attr(club.name)}">
  <path d="${shield}" fill="${c1}" stroke="${c2}" stroke-width="7"/>
  ${stripe ? `<path d="M100 14 L134 20 L126 200 Q116 210 100 214 Q84 210 74 200 L66 20 Z" fill="${c2}" opacity="0.35"/>` : ''}
  <path d="${shield}" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="2"/>
  <text x="100" y="138" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="76" fill="${c2}">${escapeHTML(initial)}</text>
  ${star ? `<text x="100" y="60" text-anchor="middle" font-size="30" fill="#fbbf24">★</text>` : ''}
</svg>`;
}

/** Camisa SVG (front) do uniforme. */
export function kitSVG(club) {
  const p = club.colors.primary, s = club.colors.secondary;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" class="kit" aria-label="Uniforme">
  <path d="M40 34 L80 20 Q100 40 120 20 L160 34 L186 74 L154 94 L150 196 Q100 208 50 196 L46 94 L14 74 Z" fill="${p}" stroke="rgba(0,0,0,0.4)" stroke-width="3"/>
  <path d="M80 20 Q100 40 120 20 L114 44 Q100 54 86 44 Z" fill="${s}"/>
  <rect x="46" y="94" width="104" height="10" fill="${s}" opacity="0.7"/>
</svg>`;
}

export const CREST_SHAPES = 4;

export const KIT_STYLES = ['Listras', 'Faixa', 'Liso', 'Mangas'];

export function kitPatternSVG(primary, secondary, style) {
  let inner = `<rect width="200" height="220" fill="${primary}"/>`;
  if (style === 'Listras') {
    inner += [10, 40, 70, 100, 130, 160, 190].map((x) => `<rect x="${x}" width="14" height="220" fill="${secondary}" opacity="0.85"/>`).join('');
  } else if (style === 'Faixa') {
    inner += `<rect y="86" width="200" height="34" fill="${secondary}"/>`;
  } else if (style === 'Mangas') {
    inner += `<rect width="46" height="220" fill="${secondary}" opacity="0.8"/><rect x="154" width="46" height="220" fill="${secondary}" opacity="0.8"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220">${inner}</svg>`;
}

/** Orçamento inicial conforme divisão, reputação e dificuldade. */
export function initialBudget(club, difficulty) {
  const base = club.division === 1 ? 4_000_000 + club.reputation * 150_000 : 1_200_000 + club.reputation * 60_000;
  // Referência inicial da carreira: usa a RECEITA REAL documentada em EUROS
  // (€ milhões — Deloitte/Sports Value/balanços, tools/data/club_facts.json) como
  // multiplicador LIMITADO quando disponível. Receitas em outras moedas (ex.: US$
  // da MLS via Forbes) NÃO entram — não se mistura moedas na referência. É só a
  // referência de partida — a partir daí o caixa é simulado; dados históricos reais
  // (incluindo esta receita) nunca são alterados pelas transferências da carreira.
  const revFac = CLUB_FINANCE[club.id]?.revenue;
  const rev = revFac?.unit === 'EUR_M' ? revFac.value : null;
  const revMul = rev == null ? 1 : rev >= 600 ? 2.5 : rev >= 300 ? 2 : rev >= 150 ? 1.5 : rev >= 75 ? 1.25 : 1;
  const diffMul = { facil: 1.5, medio: 1.0, dificil: 0.7, lenda: 0.45 }[difficulty] || 1;
  return Math.round(base * revMul * diffMul / 100_000) * 100_000;
}

export function wageBudget(club) {
  return Math.round((club.division === 1 ? 60_000 + club.reputation * 2_600 : 18_000 + club.reputation * 900) / 100) * 100;
}

/** Objetivos da diretoria conforme divisão/reputação/dificuldade. */
export function buildObjectives(club, difficulty) {
  const objs = [];
  if (club.division === 1) {
    const targets = { facil: 8, medio: 6, dificil: 4, lenda: 3 }[difficulty] || 6;
    objs.push({ id: 'league', text: `Terminar entre os ${targets} primeiros da liga`, target: targets, type: 'position', value: targets, weight: 3 });
    objs.push({ id: 'cup', text: 'Chegar às semifinais da Copa Nacional', type: 'cupRound', value: 'semifinal', weight: 1.5 });
  } else {
    objs.push({ id: 'promotion', text: 'Conquistar o acesso à primeira divisão', type: 'promotion', value: 1, weight: 4 });
    objs.push({ id: 'cup', text: 'Avançar até as quartas de final da Copa', type: 'cupRound', value: 'quartas', weight: 1 });
  }
  objs.push({ id: 'youth', text: 'Promover ao menos 1 jogador da base ao profissional', type: 'youthPromotions', value: 1, weight: 1 });
  objs.push({ id: 'finance', text: 'Manter a folha salarial dentro do orçamento', type: 'wageRatio', value: 1, weight: 1.5 });
  return objs;
}

/** Avaliação do treinador pela diretoria (0-100). ctx: { position, cupRound, promoted } */
export function evaluateBoard(state, club, ctx = {}) {
  const objs = club.board.objectives || [];
  let score = 50, weightSum = 0;
  const pos = ctx.position ?? currentLeaguePosition(state, club.id);
  const cupRound = ctx.cupRound ?? 0;
  for (const o of objs) {
    let s = 50;
    switch (o.type) {
      case 'position':
        s = pos ? clamp(100 - (pos - 1) * (100 / Math.max(1, o.value)) * 1.1, 0, 100) : 50;
        break;
      case 'promotion':
        s = ctx.promoted ? 100 : (pos && pos <= 2 ? 75 : 25);
        break;
      case 'cupRound':
        s = clamp(cupRound * 22, 10, 100);
        break;
      case 'youthPromotions':
        s = clamp((club.board.youthPromotions || 0) * 100, 10, 100);
        break;
      case 'wageRatio': {
        const spend = club.wageSpend || 0;
        s = spend <= (club.wageBudget || 1) ? 90 : 30;
        break;
      }
      default: s = 50;
    }
    score += s * (o.weight || 1);
    weightSum += (o.weight || 1);
  }
  const base = weightSum ? (score / (1 + weightSum)) : 50;
  return Math.round(clamp(base, 0, 100));
}

export function currentLeaguePosition(state, clubId) {
  const table = state.competitions?.standings?.[state.season?.leagueId];
  if (!table) return null;
  const row = table.find((r) => r.clubId === clubId);
  return row ? row.pos : null;
}

/** Próxima meta em dinheiro da diretoria. */
export function financialObjective(club) {
  return { text: 'Manter caixa positivo até o fim da temporada', target: 0 };
}

export function clubDisplayName(club) {
  return club ? escapeHTML(club.name) : '—';
}
