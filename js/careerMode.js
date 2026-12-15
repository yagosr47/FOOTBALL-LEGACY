// js/careerMode.js — criação de carreira, escolha/criação de clube, demissão e novo emprego
import { hashStr, clamp } from './utils.js';
import { sanitizeUserString } from './security.js';
import { generateWorld, COUNTRIES, WORLD_SEED } from './database.js';
import { createState, touchState } from './gameState.js';
import { startSeason } from './seasonEngine.js';
import { initialBudget, wageBudget, buildObjectives, crestSVG, kitPatternSVG } from './clubManager.js';
import { defaultTactics, autoLineup } from './tactics.js';
import { refreshDerived, squadOf } from './players.js';
import { pushNews } from './news.js';

export const DIFFICULTIES = [
  { id: 'facil', label: 'Fácil', desc: 'Orçamento generoso e diretoria paciente.' },
  { id: 'medio', label: 'Médio', desc: 'Equilíbrio realista entre pressão e recursos.' },
  { id: 'dificil', label: 'Difícil', desc: 'Clube modesto, torcida exigente.' },
  { id: 'lenda', label: 'Lenda', desc: 'Sobreviva com caixa no vermelho e elenco enxuto.' },
];

/** Lista clubes jogáveis por país/divisão. */
export function selectableClubs(state) {
  return Object.values(state.clubs).map((c) => ({
    id: c.id, name: c.name, country: c.country, division: c.division,
    reputation: c.reputation, budget: c.budget, stadium: c.stadium,
  }));
}

/**
 * Cria uma nova carreira.
 * opts: { managerName, mode:'existing'|'custom', clubId?, custom:{ name, country, division, colors, kit, stadium, budget }, difficulty }
 */
export function createCareer(opts) {
  const difficulty = DIFFICULTIES.find((d) => d.id === opts.difficulty)?.id || 'medio';
  const state = createState({ label: `Carreira — ${opts.managerName || 'Treinador'}` });

  // Mundo fictício determinístico
  const world = generateWorld(WORLD_SEED);
  for (const c of world.clubs) state.clubs[c.id] = c;
  for (const p of world.players) {
    p.value = 0; p.wage = 0;
    state.players[p.id] = p;
  }

  const managerName = sanitizeUserString(opts.managerName, 40) || 'Treinador';
  let clubId;

  if (opts.mode === 'custom') {
    clubId = createCustomClub(state, opts.custom, difficulty);
  } else {
    clubId = opts.clubId;
    if (!state.clubs[clubId]) throw new Error('Clube inválido.');
  }

  const club = state.clubs[clubId];
  club.budget = initialBudget(club, difficulty);
  club.wageBudget = wageBudget(club);
  club.ticketPrice = club.division === 1 ? 30 : 18;
  club.board.confidence = 65;
  club.fans.satisfaction = 60;

  state.career = {
    managerName,
    clubId,
    country: club.country,
    difficulty,
    startedAt: Date.now(),
    fired: false,
  };
  state.meta.label = `Carreira — ${club.name}`;

  // Derivados dos jogadores
  for (const p of Object.values(state.players)) refreshDerived(p);

  // Táticas de todos os clubes (padrão)
  for (const c of Object.values(state.clubs)) {
    state.tactics[c.id] = defaultTactics(c.id);
  }

  // Temporada 1
  startSeason(state, { first: true });
  autoLineup(state, state.tactics[clubId]);

  pushNews(state, {
    title: `${managerName} assume o comando do ${club.name}`,
    text: `Contrato assinado. Divisão ${club.division}, estádio ${club.stadium.name} (${club.stadium.capacity} lugares). Caixa inicial: ${club.budget.toLocaleString('en-US')}.`,
    category: 'Diretoria', importance: 3,
  });

  touchState(state);
  return state;
}

/** Cria um clube novo substitindo o menos reputado da divisão escolhida (mantém elenco e tabela). */
function createCustomClub(state, custom, difficulty) {
  const country = COUNTRIES.find((c) => c.id === custom.country)?.id || COUNTRIES[0].id;
  let division = custom.division === 2 ? 2 : 1;
  let candidates = Object.values(state.clubs).filter((c) => c.country === country && c.division === division && c.playable !== false);
  if (!candidates.length && division === 2) {
    division = 1; // países sem 2ª divisão modelada usam a 1ª
    candidates = Object.values(state.clubs).filter((c) => c.country === country && c.division === division && c.playable !== false);
  }
  if (!candidates.length) throw new Error('Divisão indisponível.');
  candidates.sort((a, b) => a.reputation - b.reputation);
  const target = candidates[0];

  const name = sanitizeUserString(custom.name, 32) || 'Novo Clube';
  target.name = name;
  target.short = (name.replace(/^(FC|SC|AC|EC)\s+/i, '').slice(0, 3) || 'NOV').toUpperCase();
  target.colors = {
    primary: custom.colors?.primary || '#1e3a8a',
    secondary: custom.colors?.secondary || '#f8fafc',
  };
  target.crest = { seed: hashStr(name) % 100000, style: custom.crestStyle ?? 0 };
  target.stadium = {
    name: sanitizeUserString(custom.stadium, 32) || 'Estádio da Capital',
    capacity: clamp(Number(custom.capacity) || 18000, 4000, 70000),
  };
  target.kitStyle = custom.kit || 'Listras';
  target.aiManager = '—';
  target.reputation = division === 1 ? 48 : 38;
  target.isCustom = true;
  target.fans = { satisfaction: 62 };
  target.board = { confidence: 65, objectives: [], youthPromotions: 0 };
  return target.id;
}

/** Tela inicial do jogo (sem carreira). */
export function emptyStateForSetup() {
  const world = generateWorld(WORLD_SEED);
  const state = createState({ label: 'Setup' });
  for (const c of world.clubs) state.clubs[c.id] = c;
  for (const p of world.players) state.players[p.id] = p;
  return state;
}

/**
 * Quando demitido: aceitar proposta de outro clube (continuidade da carreira).
 */
export function acceptNewJob(state, clubId) {
  const club = state.clubs[clubId];
  if (!club) throw new Error('Clube inválido.');
  const old = state.clubs[state.career.clubId];
  state.career.clubId = clubId;
  state.career.country = club.country;
  state.career.fired = false;
  club.board.confidence = 55;
  club.fans.satisfaction = 55;
  club.budget = initialBudget(club, state.career.difficulty);
  club.wageBudget = wageBudget(club);
  if (!state.tactics[clubId]) state.tactics[clubId] = defaultTactics(clubId);
  autoLineup(state, state.tactics[clubId]);

  pushNews(state, {
    title: `${state.career.managerName} é o novo treinador do ${club.name}!`,
    text: `Após a saída do ${old.name}, a diretoria anuncia o novo comando técnico.`,
    category: 'Diretoria', importance: 3,
  });
  touchState(state);
  return state;
}

/** Clubes disponíveis para recomeço após demissão (mesma divisão ou uma abaixo). */
export function jobOffers(state) {
  const firedClub = state.clubs[state.career.clubId];
  const pool = Object.values(state.clubs).filter((c) =>
    c.id !== state.career.clubId &&
    Math.abs(c.division - firedClub.division) <= 1 &&
    c.reputation <= firedClub.reputation + 8
  );
  pool.sort((a, b) => b.reputation - a.reputation);
  return pool.slice(0, 3).map((c) => ({ id: c.id, name: c.name, division: c.division, reputation: c.reputation }));
}

export { crestSVG, kitPatternSVG };
