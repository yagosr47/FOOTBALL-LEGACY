// js/gameState.js — criação e estrutura do estado global do jogo
import { hashStr, formatDate } from './utils.js';
import { SAVE_VERSION } from './storage.js';

/** Cria o esqueleto do estado. */
export function createState(meta = {}) {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    meta: {
      label: meta.label || 'Nova carreira',
      createdAt: now,
      updatedAt: now,
    },
    randState: hashStr(`fl_${now}`),
    career: null,       // preenchido em careerMode
    season: null,       // preenchido em startSeason
    clubs: {},
    players: {},
    tactics: {},
    competitions: {
      leagues: {}, fixtures: {}, standings: {},
      cups: {}, continentals: {},
      lastLeagueId: {}, lastCupId: {}, trophyNames: {},
    },
    ledger: {},
    news: [],
    achievements: [],
    history: [],
    pendingOffers: [],
    shortlist: [],
    suspensions: {},
    staff: [],
    cards: { coins: 500, owned: {}, packsOpened: 0, collections: {}, challengesDone: [], lastFreeDay: -999 },
    youth: null,
    settings: { autosave: true, autosaveMinutes: 3, commentary: true },
    stats: { matchesPlayed: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0 },
  };
}

/** Assinatura rápida do estado para detecção de mudanças (autosave inteligente). */
export function stateFingerprint(state) {
  return `${state.season?.day}|${Object.keys(state.clubs).length}|${state.news.length}|${state.cards.coins}|${state.career?.clubId}`;
}

export function touchState(state) {
  if (state.meta) state.meta.updatedAt = Date.now();
}

export function stateSummary(state) {
  if (!state || !state.career) return null;
  const club = state.clubs[state.career.clubId];
  return {
    label: state.meta?.label,
    club: club?.name,
    manager: state.career.managerName,
    season: state.season?.year,
    day: state.season?.day,
    date: state.season ? formatDate(state.season.day) : '',
    balance: club?.budget,
  };
}
