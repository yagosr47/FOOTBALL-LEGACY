// js/competitions.js — ligas, copas, supercopa, continental, tabelas, artilharia
import { mulberry32, hashStr, shuffle, clamp } from './utils.js';
import { createMatch, playFullMatch, matchResultLine } from './matchEngine.js';

export const CUP_ROUNDS = [
  { id: 'playin', label: 'Primeira fase', size: 16 },
  { id: 'r16', label: 'Oitavas de final', size: 16 },
  { id: 'quarter', label: 'Quartas de final', size: 8 },
  { id: 'semi', label: 'Semifinais', size: 4 },
  { id: 'final', label: 'Final', size: 2 },
];

export const CONTINENTAL_ROUNDS = [
  { id: 'r16', label: 'Oitavas de final', size: 16 },
  { id: 'quarter', label: 'Quartas de final', size: 8 },
  { id: 'semi', label: 'Semifinais', size: 4 },
  { id: 'final', label: 'Final', size: 2 },
];

// ---------------------------------------------------------------------------
// Round-robin (método do círculo)
// ---------------------------------------------------------------------------
function roundRobin(clubIds, rng) {
  const ids = shuffle(rng, clubIds);
  const n = ids.length;
  const rounds = [];
  const arr = ids.slice();
  const fixed = arr[0];
  let rest = arr.slice(1);
  for (let r = 0; r < n - 1; r++) {
    const pairs = [[fixed, rest[r % rest.length]]];
    for (let i = 1; i < rest.length / 2; i++) {
      const a = rest[(r + i) % rest.length];
      const b = rest[(rest.length - 1 - r - i + rest.length * 2) % rest.length];
      pairs.push([a, b]);
    }
    // simplificação robusta: gera pares por rotação padrão
    rounds.push(pairs);
    rest = [rest[rest.length - 1], ...rest.slice(0, rest.length - 1)];
  }
  // Corrige pares duplicados/ausentes com rotação clássica
  return classicRoundRobin(ids);
}

function classicRoundRobin(ids) {
  const n = ids.length;
  const arr = ids.slice();
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      if (a === b) continue; // número ímpar: time sem jogo na rodada (bye)
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    // rotação: mantém arr[0], gira o resto
    arr.splice(1, 0, arr.pop());
  }
  return rounds;
}

// ---------------------------------------------------------------------------
// Criação das competições de um país
// ---------------------------------------------------------------------------
export function initDomesticCompetitions(state, country, seasonYear, seasonStartDay) {
  // nomes reais das competições por país (sem torneios inventados)
  const LEAGUE_NAMES = {
    ENG: ['Premier League', 'Championship'], ESP: ['LaLiga', 'LaLiga 2'],
    GER: ['Bundesliga', '2. Bundesliga'], ITA: ['Serie A', 'Serie B'],
    FRA: ['Ligue 1', 'Ligue 2'], POR: ['Primeira Liga', 'Liga Portugal 2'],
    NED: ['Eredivisie', 'Eerste Divisie'], BRA: ['Brasileirão Série A', 'Brasileirão Série B'],
    USA: ['MLS', 'USL Championship'],
  };
  const CUP_NAMES = {
    ENG: 'FA Cup', ESP: 'Copa del Rey', GER: 'DFB-Pokal', ITA: 'Coppa Italia',
    FRA: 'Coupe de France', POR: 'Taça de Portugal', NED: 'KNVB Beker',
    BRA: 'Copa do Brasil', USA: 'Leagues Cup',
  };
  const SUPER_NAMES = {
    ENG: 'Community Shield', ESP: 'Supercopa de España', GER: 'DFL-Supercup',
    ITA: 'Supercoppa Italiana', FRA: 'Trophée des Champions',
    POR: 'Supertaça Cândido de Oliveira', NED: 'Johan Cruyff Schaal',
    BRA: 'Supercopa do Brasil', USA: 'US Open Cup',
  };
  const comps = state.competitions;
  const countryClubs = state.clubs && Object.values(state.clubs).filter((c) => c.country === country && c.playable !== false && c.division >= 1);
  if (!countryClubs || countryClubs.length < 12) throw new Error('País sem clubes suficientes.');

  const d1 = countryClubs.filter((c) => c.division === 1);
  const d2 = countryClubs.filter((c) => c.division === 2);

  const league1Id = `lg_${country}_d1_${seasonYear}`;
  const league2Id = `lg_${country}_d2_${seasonYear}`;
  const cupId = `cup_${country}_${seasonYear}`;
  const superId = `sc_${country}_${seasonYear}`;

  const rng = mulberry32(hashStr(league1Id));

  // Ligas
  for (const [id, clubs, name, div] of [
    [league1Id, d1, (LEAGUE_NAMES[country] || [`Liga ${country.toUpperCase()} — Divisão 1`])[0], 1],
    [league2Id, d2, (LEAGUE_NAMES[country] || [, `Liga ${country.toUpperCase()} — Divisão 2`])[1] || `Liga ${country.toUpperCase()} — Divisão 2`, 2],
  ]) {
    if (!clubs.length) continue; // país sem essa divisão modelada
    comps.leagues[id] = { id, name, country, division: div, clubIds: clubs.map((c) => c.id), season: seasonYear };
    const rr = classicRoundRobin(clubs.map((c) => c.id));
    // cadência da rodada: cabe na SEASON_LENGTH mesmo com ligas grandes (20/27 clubes)
    const totalRounds = Math.max(1, rr.length * 2);
    const cadence = Math.min(7, Math.max(4, Math.floor(280 / totalRounds)));
    const fixtures = [];
    let round = 0;
    for (const pairs of rr) {
      for (const [h, a] of pairs) {
        fixtures.push({
          id: `${id}_r${round}_${h}_${a}`,
          competition: id, round, home: h, away: a,
          day: seasonStartDay + round * cadence,
          played: false, score: null, scorers: [], ratings: {},
        });
      }
      round++;
    }
    // volta (ida e volta)
    const firstLegs = fixtures.slice();
    for (const f of firstLegs) {
      fixtures.push({
        id: `${f.id}_b`, competition: id, round: f.round + rr.length,
        home: f.away, away: f.home,
        day: seasonStartDay + (f.round + rr.length) * cadence,
        played: false, score: null, scorers: [], ratings: {},
      });
    }
    comps.fixtures[id] = fixtures;
    comps.standings[id] = initStandings(clubs.map((c) => c.id));
  }

  // Copa nacional — 22 clubes (12 da D1 + 10 da D2)
  const all = [...d1.map((c) => ({ id: c.id, rep: c.reputation })), ...d2.map((c) => ({ id: c.id, rep: c.reputation }))];
  all.sort((a, b) => b.rep - a.rep);
  // 16 na primeira fase: 10 da D2 + 6 piores da D1; os 6 melhores descansam
  const rested = all.slice(0, 6).map((x) => x.id);
  const playinPool = all.slice(6).map((x) => x.id); // 16 clubes
  const rngCup = mulberry32(hashStr(cupId));
  const playinPairs = [];
  const pool = shuffle(rngCup, playinPool);
  for (let i = 0; i < pool.length; i += 2) playinPairs.push([pool[i], pool[i + 1]]);

  comps.cups[cupId] = {
    id: cupId, name: `${CUP_NAMES[country] || 'Copa Nacional'} ${seasonYear}`, country, season: seasonYear,
    rested,
    rounds: [
      { id: 'playin', label: CUP_ROUNDS[0].label, matches: playinPairs.map(([h, a], i) => mkTie(`${cupId}_p${i}`, h, a, seasonStartDay + 10)) },
    ],
  };
  // próximas rodadas preenchidas conforme avanço (buildNextCupRound)
  comps.cups[cupId].rounds.push({ id: 'r16', label: CUP_ROUNDS[1].label, matches: [] });
  comps.cups[cupId].rounds.push({ id: 'quarter', label: CUP_ROUNDS[2].label, matches: [] });
  comps.cups[cupId].rounds.push({ id: 'semi', label: CUP_ROUNDS[3].label, matches: [] });
  comps.cups[cupId].rounds.push({ id: 'final', label: CUP_ROUNDS[4].label, matches: [] });
  comps.cups[cupId].roundDays = [seasonStartDay + 10, seasonStartDay + 31, seasonStartDay + 52, seasonStartDay + 116, seasonStartDay + 183];

  // Supercopa: campeão da liga anterior x campeão da copa anterior (ou 2º)
  const lastLeagueId = comps.lastLeagueId?.[country];
  const lastCupId = comps.lastCupId?.[country];
  const champ = lastLeagueId ? topOfTable(state, lastLeagueId)?.clubId : d1[0].id;
  const cupWinner = lastCupId ? cupChampion(state, lastCupId) : null;
  const superTie = mkTie(superId, champ, (cupWinner && cupWinner !== champ) ? cupWinner : d1[1].id, seasonStartDay - 3);
  comps.cups[superId] = {
    id: superId, name: `${SUPER_NAMES[country] || 'Supercopa'} ${seasonYear}`, country, season: seasonYear, super: true,
    rounds: [{ id: 'final', label: 'Final', matches: [superTie] }],
    roundDays: [seasonStartDay - 3],
  };
  comps.trophyNames = comps.trophyNames || {};
  comps.trophyNames[superId] = SUPER_NAMES[country] || 'Supercopa';
  comps.trophyNames[cupId] = CUP_NAMES[country] || 'Copa Nacional';
  comps.trophyNames[league1Id] = 'Liga Nacional';

  comps.lastLeagueId = comps.lastLeagueId || {};
  comps.lastCupId = comps.lastCupId || {};
  comps.lastLeagueId[country] = league1Id;
  comps.lastCupId[country] = cupId;

  return { league1Id, league2Id, cupId, superId };
}

function mkTie(id, home, away, day) {
  return { id, home, away, day, played: false, score: null, pens: null };
}

function initStandings(clubIds) {
  return clubIds.map((id) => ({
    clubId: id, pos: 0, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [],
  }));
}

// ---------------------------------------------------------------------------
// Competição continental (da temporada 2 em diante)
// ---------------------------------------------------------------------------
export function initContinental(state, seasonYear, seasonStartDay) {
  const comps = state.competitions;
  const prevYear = seasonYear - 1;
  const qualifiers = [];
  const UEFA = ['ENG', 'ESP', 'GER', 'ITA', 'FRA', 'POR', 'NED'];
  for (const country of UEFA) {
    const prevLeague = Object.values(comps.leagues).find((l) => l.country === country && l.division === 1 && l.season === prevYear);
    if (!prevLeague) continue;
    const table = comps.standings[prevLeague.id];
    const sorted = table.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga));
    for (const row of sorted.slice(0, 4)) qualifiers.push(row.clubId);
  }
  if (qualifiers.length < 16) return null;

  const id = `cont_${seasonYear}`;
  const rng = mulberry32(hashStr(id));
  const seeded = shuffle(rng, qualifiers).slice(0, 16);
  comps.continentals[id] = {
    id, name: `UEFA Champions League ${seasonYear}`, season: seasonYear,
    rounds: [
      { id: 'r16', label: CONTINENTAL_ROUNDS[0].label, matches: [] },
      { id: 'quarter', label: CONTINENTAL_ROUNDS[1].label, matches: [] },
      { id: 'semi', label: CONTINENTAL_ROUNDS[2].label, matches: [] },
      { id: 'final', label: CONTINENTAL_ROUNDS[3].label, matches: [] },
    ],
    roundDays: [seasonStartDay + 38, seasonStartDay + 66, seasonStartDay + 123, seasonStartDay + 190],
    trophy: 'UEFA Champions League',
  };
  // oitavas: pares cruzados
  const r16 = comps.continentals[id].rounds[0];
  for (let i = 0; i < 8; i++) {
    r16.matches.push(mkTie(`${id}_r16_${i}`, seeded[i], seeded[seeded.length - 1 - i], seasonStartDay + 38));
  }
  return id;
}

// ---------------------------------------------------------------------------
// Tabelas e registros
// ---------------------------------------------------------------------------
export function standingsFor(state, leagueId) {
  const table = state.competitions.standings[leagueId];
  if (!table) return [];
  const rows = table.slice();
  rows.sort((a, b) =>
    b.pts - a.pts ||
    (b.gf - b.ga) - (a.gf - a.ga) ||
    b.gf - a.gf ||
    (state.clubs[a.clubId]?.name || '').localeCompare(state.clubs[b.clubId]?.name || '')
  );
  rows.forEach((r, i) => { r.pos = i + 1; });
  return rows;
}

export function topOfTable(state, leagueId) {
  return standingsFor(state, leagueId)[0] || null;
}

export function recordResult(state, fixture, scoreH, scoreA, opts = {}) {
  if (fixture.played) return;
  fixture.played = true;
  fixture.score = [scoreH, scoreA];
  fixture.scorers = opts.scorers || [];
  fixture.pens = opts.pens || null;

  const table = state.competitions.standings[fixture.competition];
  if (table) {
    const h = table.find((r) => r.clubId === fixture.home);
    const a = table.find((r) => r.clubId === fixture.away);
    if (h && a) {
      h.p++; a.p++;
      h.gf += scoreH; h.ga += scoreA; a.gf += scoreA; a.ga += scoreH;
      if (scoreH > scoreA) { h.w++; a.l++; h.pts += 3; h.form.push('V'); a.form.push('D'); }
      else if (scoreH < scoreA) { a.w++; h.l++; a.pts += 3; a.form.push('V'); h.form.push('D'); }
      else { h.d++; a.d++; h.pts++; a.pts++; h.form.push('E'); a.form.push('E'); }
      h.form = h.form.slice(-5); a.form = a.form.slice(-5);
    }
  }
}

/** Artilharia da liga (a partir dos times marcadores registrados). */
export function topScorers(state, leagueId, limit = 15) {
  const fixtures = state.competitions.fixtures[leagueId] || [];
  const map = {};
  for (const f of fixtures) {
    if (!f.played) continue;
    for (const s of f.scorers || []) {
      if (!s.playerId) continue;
      map[s.playerId] = (map[s.playerId] || 0) + 1;
    }
  }
  return Object.entries(map)
    .map(([pid, goals]) => ({ player: state.players[pid], goals }))
    .filter((x) => x.player)
    .sort((a, b) => b.goals - a.goals || (b.player.seasonStats?.assists || 0) - (a.player.seasonStats?.assists || 0))
    .slice(0, limit);
}

export function topAssists(state, leagueId, limit = 10) {
  const list = Object.values(state.players)
    .filter((p) => p.clubId && p.seasonStats.apps > 0)
    .map((p) => ({ player: p, assists: p.seasonStats.assists }))
    .filter((x) => x.assists > 0)
    .sort((a, b) => b.assists - a.assists)
    .slice(0, limit);
  return list;
}

// ---------------------------------------------------------------------------
// Avanço das copas
// ---------------------------------------------------------------------------
export function buildNextCupRound(state, cupId) {
  const cup = state.competitions.cups[cupId] || state.competitions.continentals[cupId];
  if (!cup) return null;
  const idx = cup.rounds.findIndex((r) => r.matches.length > 0 && r.matches.some((m) => !m.played));
  const lastPlayed = cup.rounds.filter((r) => r.matches.length && r.matches.every((m) => m.played));
  if (!lastPlayed.length) return null;
  const last = lastPlayed[lastPlayed.length - 1];
  const lastIdx = cup.rounds.indexOf(last);
  const next = cup.rounds[lastIdx + 1];
  if (!next) return null;
  if (next.matches.length) return next;

  const winners = last.matches.map((m) => winnerOfTie(state, m)).filter(Boolean);
  if (last.id === 'playin') {
    // descansam os cabeças de chaves
    winners.push(...(cup.rested || []));
  }
  const rng = mulberry32(hashStr(cup.id + next.id));
  const shuffled = shuffle(rng, winners);
  const day = cup.roundDays[lastIdx + 1] ?? (last.matches[0].day + 21);
  for (let i = 0; i < shuffled.length; i += 2) {
    if (shuffled[i + 1]) next.matches.push(mkTie(`${cup.id}_${next.id}_${i}`, shuffled[i], shuffled[i + 1], day));
  }
  return next;
}

export function winnerOfTie(state, tie) {
  if (!tie.played || !tie.score) return null;
  if (tie.score[0] === tie.score[1]) {
    if (!tie.pens) return null;
    return tie.pens[0] > tie.pens[1] ? tie.home : tie.away;
  }
  return tie.score[0] > tie.score[1] ? tie.home : tie.away;
}

export function cupChampion(state, cupId) {
  const cup = state.competitions.cups[cupId];
  if (!cup) return null;
  const final = cup.rounds[cup.rounds.length - 1];
  const tie = final.matches[0];
  return tie ? winnerOfTie(state, tie) : null;
}

/** Progresso do clube na copa (para metas da diretoria). */
export function cupProgressOf(state, clubId) {
  let best = 0;
  const all = [...Object.values(state.competitions.cups), ...Object.values(state.competitions.continentals || {})];
  for (const cup of all) {
    for (const round of cup.rounds) {
      for (const m of round.matches) {
        if (m.played && (m.home === clubId || m.away === clubId)) {
          const won = winnerOfTie(state, m) === clubId;
          const roundScore = { playin: 1, r16: 2, quarter: 3, semi: 4, final: 5 }[round.id] || 0;
          best = Math.max(best, won ? roundScore + 1 : roundScore);
        }
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Simulação dos jogos da IA para um determinado dia
// ---------------------------------------------------------------------------
/** Simula (com engine cheia, modo lite) todos os jogos do dia que não envolvem o usuário. */
export function simulateDayMatches(state, day, { includeUser = false } = {}) {
  const results = [];
  const userClub = state.career?.clubId;

  // Ligas nacionais
  for (const f of leagueFixturesOn(state, day)) {
    if (f.played) continue;
    const involvesUser = f.home === userClub || f.away === userClub;
    if (involvesUser && !includeUser) continue;
    const match = createMatch(state, {
      homeClubId: f.home, awayClubId: f.away,
      competition: f.competition, round: f.round, seed: hashStr(f.id),
    });
    match.lite = true;
    playFullMatch(state, match);
    recordResult(state, f, match.score[0], match.score[1], { scorers: match.scorers.slice() });
    results.push({ fixture: f, match });
  }

  // Copas e continental (mata-mata)
  for (const { tie } of tiesOn(state, day)) {
    if (tie.played) continue;
    const involvesUser = tie.home === userClub || tie.away === userClub;
    if (involvesUser && !includeUser) continue;
    const match = createMatch(state, {
      homeClubId: tie.home, awayClubId: tie.away,
      competition: '', round: 0, seed: hashStr(tie.id),
    });
    match.knockout = true;
    match.lite = true;
    playFullMatch(state, match);
    const opts = { scorers: match.scorers.slice() };
    if (match.penalties) opts.pens = [match.penaltyScore[0], match.penaltyScore[1]];
    recordTieResult(state, tie, match.score[0], match.score[1], opts);
    results.push({ fixture: tie, match });
  }

  // avança fases de copa se todas as rodadas do dia terminaram
  advanceCups(state, day);
  return results;
}

export function recordTieResult(state, tie, scoreH, scoreA, opts = {}) {
  tie.played = true;
  tie.score = [scoreH, scoreA];
  tie.pens = opts.pens || null;
  // gols também contam para artilharia via scorers do empate
}

export function allFixtures(state) {
  const out = [];
  for (const arr of Object.values(state.competitions.fixtures)) out.push(...arr);
  return out;
}

/** Fixtures reais (ligas) do dia. */
export function leagueFixturesOn(state, day) {
  const out = [];
  for (const arr of Object.values(state.competitions.fixtures)) {
    for (const f of arr) if (f.day === day) out.push(f);
  }
  return out;
}

export function tiesOn(state, day) {
  const out = [];
  const all = [...Object.values(state.competitions.cups), ...(state.competitions.continentals ? Object.values(state.competitions.continentals) : [])];
  for (const cup of all) {
    for (const round of cup.rounds) {
      for (const m of round.matches) if (m.day === day) out.push({ cup, round, tie: m });
    }
  }
  return out;
}

/** Verifica e avança rodadas de copa cujos jogos do dia já terminaram. */
export function advanceCups(state, day) {
  const all = [...Object.values(state.competitions.cups), ...(state.competitions.continentals ? Object.values(state.competitions.continentals) : [])];
  for (const cup of all) {
    for (const round of cup.rounds) {
      if (!round.matches.length) continue;
      if (!round.matches.every((m) => m.played)) continue;
      if (round.matches[0].day > day) continue;
      buildNextCupRound(state, cup.id);
    }
  }
}

/** Lista de jogos de copa do dia (com identificação de usuário). */
export function userTieOn(state, day) {
  const userClub = state.career?.clubId;
  const list = tiesOn(state, day);
  return list.find((x) => (x.tie.home === userClub || x.tie.away === userClub)) || null;
}

// ---------------------------------------------------------------------------
// Fim de temporada: rebaixamento/promoção e premiação
// ---------------------------------------------------------------------------
export function applyPromotionRelegation(state, country) {
  const year = state.season.year;
  const lg1 = Object.values(state.competitions.leagues).find((l) => l.country === country && l.division === 1 && l.season === year);
  const lg2 = Object.values(state.competitions.leagues).find((l) => l.country === country && l.division === 2 && l.season === year);
  if (!lg1 || !lg2) return null;
  const t1 = standingsFor(state, lg1.id);
  const t2 = standingsFor(state, lg2.id);
  const relegated = t1.slice(-2).map((r) => r.clubId);
  const promoted = t2.slice(0, 2).map((r) => r.clubId);
  for (const id of relegated) { const c = state.clubs[id]; if (c) { c.division = 2; c.lastDivision = 1; } }
  for (const id of promoted) { const c = state.clubs[id]; if (c) { c.division = 1; c.lastDivision = 2; } }
  return { relegated, promoted };
}

/** Premiação por posição na liga (para finanças). */
export function leaguePrizeMoney(state, position, division) {
  if (division === 1) {
    const table = [8_000_000, 6_500_000, 5_200_000, 4_300_000, 3_600_000, 3_000_000, 2_600_000, 2_300_000, 2_000_000, 1_800_000, 1_600_000, 1_400_000];
    return table[Math.min(position - 1, table.length - 1)];
  }
  return Math.max(400_000, 1_500_000 - position * 90_000);
}

export function cupPrizeMoney(roundReached, superCup = false) {
  if (superCup) return 1_200_000;
  const table = { 0: 300_000, 1: 500_000, 2: 900_000, 3: 1_800_000, 4: 3_500_000, 5: 7_000_000 };
  return table[roundReached] || 300_000;
}

export { classicRoundRobin };
