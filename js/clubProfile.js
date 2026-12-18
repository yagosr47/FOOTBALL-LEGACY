// js/clubProfile.js — Perfil de clube: força do elenco (AVALIAÇÃO PRÓPRIA DO JOGO)
// e acesso a dados reais documentados (fatos/estádios/finanças com fonte e data).
//
// Regras de honestidade:
//  - overall/força calculados aqui são avaliação do simulador, NUNCA estatística oficial;
//  - dados reais vêm de js/data/club_facts.js (gerado de tools/data/club_facts.json);
//  - campo ausente => null => exibir "Informação não disponível" (nada é inventado);
//  - valores de mercado FIFA 22 (nov/2021) são referência de mercado do jogo, separados
//    do valor de mercado calculado pelo simulador.
import { App } from './app.js';
import { defaultTactics, autoLineup, lineStrength } from './tactics.js';
import { posGroup, squadOf, marketValue } from './players.js';
import { CLUB_FACTS, VENUES, CLUB_FINANCE, FACTS_META } from './data/club_facts.js';

/** Rótulos de proveniência do overall (avaliação do jogo, nunca "estatística oficial"). */
export const OA_SRC_LABEL = {
  'attrs-laliga': 'avaliação do jogo (documento de atributos LaLiga, dez/2026)',
  'attrs-seriea': 'avaliação do jogo (documento de atributos Serie A, dez/2026)',
  'attrs-bundesliga': 'avaliação do jogo (documento de atributos Bundesliga, dez/2026)',
  'attrs-ligue1': 'avaliação do jogo (documento de atributos Ligue 1, dez/2026)',
  'fifa22': 'avaliação do jogo (base EA SPORTS FIFA 22)',
  'fc26': 'avaliação do jogo (base SoFIFA FC 26)',
  'fc27': 'avaliação do jogo (base SoFIFA FC 27)',
  'modelo-fpl': 'avaliação do jogo (modelo próprio, base FPL)',
  'modelo-wc26': 'avaliação do jogo (modelo próprio, base Copa 2026)',
  'modelo-wf26': 'avaliação do jogo (modelo próprio, base worldfootball)',
};

export function oaSrcLabel(src) {
  return OA_SRC_LABEL[src] || 'avaliação do jogo';
}

/** URL real da foto no SoFIFA (hotlink; cadeia de fallback tratada na UI). */
export function sofifaPhotoChain(p) {
  if (!p?.sofifa) return null;
  const id = String(p.sofifa);
  if (id.length < 5) return null;
  const a = id.slice(0, 3), b = id.slice(3);
  return [
    `https://cdn.sofifa.net/players/${a}/${b}/22_180.png`,
    `https://cdn.sofifa.net/players/${a}/${b}/26_180.png`,
  ];
}

/** Melhor escalação do clube pelo algoritmo do jogo (não muta o estado). */
export function bestXI(state, clubId) {
  const tac = defaultTactics(clubId);
  autoLineup(state, tac);
  return tac;
}

const avg = (arr) => (arr.length ? arr.reduce((s, x) => s + x, 0) / arr.length : 0);

/**
 * Força do elenco — AVALIAÇÃO PRÓPRIA DO JOGO (overall dos jogadores),
 * não estatística oficial do futebol.
 */
export function clubStrength(state, clubId) {
  const squad = squadOf(state, clubId);
  const n = squad.length;
  if (!n) return null;

  const tac = bestXI(state, clubId);
  const starterIds = new Set(Object.values(tac.players).filter(Boolean));
  const starters = squad.filter((p) => starterIds.has(p.id));

  const ovrs = squad.map((p) => p.overall);
  const byGroup = { GK: 0, DF: 0, MF: 0, FW: 0 };
  const byPos = {};
  for (const p of squad) {
    byGroup[posGroup(p.position)] = (byGroup[posGroup(p.position)] || 0) + 1;
    byPos[p.position] = (byPos[p.position] || 0) + 1;
  }
  const sorted = [...squad].sort((a, b) => b.overall - a.overall);
  const simValue = squad.reduce((s, p) => s + (p.value || marketValue(p)), 0);
  const realValue = squad.reduce((s, p) => s + (p.valueEur || 0), 0);
  const realValueN = squad.filter((p) => p.valueEur).length;

  return {
    n,
    nStarters: starters.length,
    // linhas: média do titular melhor posicionado por slot (algoritmo do jogo)
    lines: {
      GK: lineStrength(state, tac, 'GK'),
      DF: lineStrength(state, tac, 'DF'),
      MF: lineStrength(state, tac, 'MF'),
      FW: lineStrength(state, tac, 'FW'),
    },
    ovrStarters: avg(starters.map((p) => p.overall)),
    ovrSquad: avg(ovrs),
    ovrBest: sorted[0],
    ovrWorst: sorted[sorted.length - 1],
    byGroup, byPos,
    ageAvg: avg(squad.map((p) => p.age)),
    simValue,            // valor de mercado CALCULADO PELO SIMULADOR (€)
    realValue,           // soma das referências FIFA 22 (€, nov/2021) — só quem tem fonte
    realValueN,
    starterIds,
    starters,
    squad,
  };
}

/** Fatos reais do clube + estádio + finanças, com fontes (null = indisponível). */
export function clubFactsView(clubId) {
  const f = CLUB_FACTS[clubId];
  if (!f) return null;
  const venue = f.venue ? (VENUES[f.venue] || null) : null;
  const finance = CLUB_FINANCE[clubId] || null;
  const sharedWith = Object.entries(CLUB_FACTS)
    .filter(([id, v]) => v.venue && v.venue === f.venue && id !== clubId)
    .map(([id]) => id);
  return { f, venue, finance, sharedWith, meta: FACTS_META, financeOnly: !!f.financeOnly };
}

/** Formata valor monetário por unidade documentada. */
export function formatFactMoney(value, unit) {
  if (value == null) return null;
  if (unit === 'EUR_M') return `€ ${value.toLocaleString('pt-BR')} milhões`;
  if (unit === 'USD_B') return `US$ ${String(value).replace('.', ',')} bilhões`;
  if (unit === 'USD_M') return `US$ ${value.toLocaleString('pt-BR')} milhões`;
  return `${value} ${unit || ''}`.trim();
}

/** Todas as partidas do clube no estado SIMULADO (ligas + copas). */
function allClubMatches(state, clubId) {
  const out = [];
  for (const arr of Object.values(state.competitions?.fixtures || {})) {
    for (const f of arr) if (f.home === clubId || f.away === clubId) out.push(f);
  }
  const cups = [...Object.values(state.competitions?.cups || {}),
    ...Object.values(state.competitions?.continentals || {})];
  for (const cup of cups) {
    for (const round of cup.rounds || []) {
      for (const tie of round.matches || []) {
        if (tie.home === clubId || tie.away === clubId) out.push(tie);
      }
    }
  }
  return out;
}

/** Últimos resultados do clube a partir do estado SIMULADO (não é dado real). */
export function clubRecentMatches(state, clubId, limit = 5) {
  const list = allClubMatches(state, clubId)
    .filter((m) => m.played && m.score)
    .sort((a, b) => b.day - a.day)
    .slice(0, limit);
  return list.map((m) => {
    const home = m.home === clubId;
    const gf = home ? m.score[0] : m.score[1];
    const ga = home ? m.score[1] : m.score[0];
    return { m, home, gf, ga, result: gf > ga ? 'V' : gf === ga ? 'E' : 'D' };
  });
}

export function clubNextMatch(state, clubId) {
  const list = allClubMatches(state, clubId)
    .filter((m) => !m.played && m.day >= state.season.day)
    .sort((a, b) => a.day - b.day);
  return list[0] || null;
}

/** Liga do clube (estado simulado). */
export function clubLeague(state, clubId) {
  const c = state.clubs[clubId];
  if (!c) return null;
  return state.competitions?.leagues?.[c.league] || null;
}
