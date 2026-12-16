// js/seasonEngine.js — calendário, avanço de dias, partidas do usuário, fim de temporada
import { mulberry32, hashStr, clamp, formatDate, formatMoney, randInt } from './utils.js';
import {
  initDomesticCompetitions, initContinental, simulateDayMatches, recordResult,
  recordTieResult, standingsFor, cupProgressOf, winnerOfTie, applyPromotionRelegation,
  buildNextCupRound,
} from './competitions.js';
import { createMatch, playFullMatch, stepMinute, applySubstitution, matchResultLine } from './matchEngine.js';
import { pushNews, NewsKit } from './news.js';
import { checkAchievements } from './achievements.js';
import { weeklyFinances, monthlyFinances, seasonPrizes, matchdayIncome, adjustBudget } from './finances.js';
import { aiTransferActivity, generateIncomingOffer } from './transfers.js';
import { weeklyTraining, physioRecovery } from './training.js';
import { monthlyScouting, academyGrowth } from './youthAcademy.js';
import { updatePlayerDesires } from './transfers.js';
import { dailyRecovery, squadOf, seasonAging, createRegen, refreshDerived, avgRating } from './players.js';
import { evaluateBoard, buildObjectives } from './clubManager.js';
import { autoLineup } from './tactics.js';
import { srRand } from './utils.js';

export const SEASON_LENGTH = 300; // calendário real: até 38 rodadas + copas
export const PRESEASON_DAYS = 14;

const DAY_TRAINING = 2;    // treino semanal
const DAY_FINANCES = 6;    // fechamento semanal
const DAY_MONTHLY = 5;     // rotina mensal

// ---------------------------------------------------------------------------
// Início de temporada
// ---------------------------------------------------------------------------
export function startSeason(state, { first = false } = {}) {
  const career = state.career;
  const year = first ? 2026 : state.season.year + 1;
  const startDay = first ? PRESEASON_DAYS : state.season.startDay + SEASON_LENGTH;
  const country = career.country;

  const comps = initDomesticCompetitions(state, country, year, startDay);
  let continentalId = null;
  if (!first) continentalId = initContinental(state, year, startDay);

  state.season = {
    year, startDay, day: first ? 0 : startDay,
    country,
    leagueId: comps.league1Id,
    league2Id: comps.league2Id,
    cupId: comps.cupId,
    superCupId: comps.superId,
    continentalId,
    phase: first ? 'preseason' : 'regular',
    windowOpen: true,
    trophies: [],
    matchday: 0,
    cleanSheets: 0,
    results: [],
    promotions: 0,
  };

  // Metas da diretoria
  const club = state.clubs[career.clubId];
  club.board.objectives = buildObjectives(club, career.difficulty);
  club.board.youthPromotions = 0;
  club.board.confidence = clamp(club.board.confidence + (first ? 0 : 5), 0, 100);

  if (first) {
    pushNews(state, {
      title: `Bem-vindo ao ${club.name}, ${career.managerName}!`,
      text: `A diretoria confia no seu trabalho para a temporada ${year}. Objetivo: ${club.board.objectives[0].text}.`,
      category: 'Diretoria', importance: 3,
    });
    pushNews(state, {
      title: 'Janela de transferências aberta',
      text: 'Você tem até a 3ª semana da temporada para movimentar o mercado.',
      category: 'Transferências',
    });
  } else {
    pushNews(state, {
      title: `Temporada ${year} iniciada`,
      text: `${club.name} começa nova campanha. Objetivo da diretoria: ${club.board.objectives[0].text}.`,
      category: 'Diretoria', importance: 2,
    });
    NewsKit.boardObjective(state, club.board.objectives.map((o) => o.text).join(' | '));
  }

  pruneOldCompetitions(state, year);
  ensureWorldSquads(state);
  return state.season;
}

/**
 * Garante que todos os clubes do mundo tenham elenco mínimo após saídas
 * de contrato e aposentadorias (renovação geracional do universo simulado).
 */
export function ensureWorldSquads(state) {
  const rng = mulberry32(hashStr(`fill_${state.season.year}_${state.randState}`));
  const frees = Object.values(state.players).filter((p) => !p.clubId && !p.retired && p.age <= 34);
  let fi = 0;

  for (const club of Object.values(state.clubs)) {
    // clubes não jogáveis (contêineres) não são reforçados
    if (club.playable === false) continue;
    // mínimo viável: sem criação de jogadores no mundo real — só livres reais;
    // regens continuam existindo apenas quando aposentadorias encolhem o elenco.
    const target = club.id === state.career?.clubId ? 14 : 11;
    let squad = squadOf(state, club.id);
    let guard = 0;
    while (squad.length < target && guard++ < 30) {
      let p = null;
      // prefere livres da mesma região/qualidade razoável
      while (fi < frees.length && (frees[fi].clubId || frees[fi].retired)) fi++;
      if (fi < frees.length) {
        p = frees[fi++];
        p.clubId = club.id;
        p.contract = { years: randInt(rng, 1, 3), wage: 0, releaseClause: 0 };
        p.career.push({ club: club.name, from: p.age, to: p.age });
        refreshDerived(p);
      } else {
        p = createRegen(rng, {
          country: club.country,
          clubId: club.id,
          overallBase: randInt(rng, 40, 58),
          age: randInt(rng, 17, 24),
          id: `w_${state.season.year}_${club.id}_${squad.length}_${Math.floor(rng() * 1000)}`,
        });
        state.players[p.id] = p;
      }
      squad.push(p);
    }
  }
}

function pruneOldCompetitions(state, year) {
  const comps = state.competitions;
  for (const key of Object.keys(comps.leagues)) {
    if (comps.leagues[key].season < year - 1) {
      delete comps.leagues[key];
      delete comps.fixtures[key];
      delete comps.standings[key];
    }
  }
  for (const key of Object.keys(comps.cups)) {
    const c = comps.cups[key];
    if (c.season && c.season < year - 1) delete comps.cups[key];
  }
  if (comps.continentals) {
    for (const key of Object.keys(comps.continentals)) {
      if (comps.continentals[key].season < year - 1) delete comps.continentals[key];
    }
  }
}

// ---------------------------------------------------------------------------
// Estado da janela / fase
// ---------------------------------------------------------------------------
export function refreshPhase(state) {
  const s = state.season;
  const d = s.day - s.startDay;
  const wasOpen = s.windowOpen;
  s.windowOpen = d <= 21 || (d >= 60 && d <= 81);
  s.phase = d < 0 ? 'preseason' : d >= 60 && d <= 81 ? 'winter' : d >= SEASON_LENGTH ? 'end' : 'regular';
  if (wasOpen && !s.windowOpen) {
    pushNews(state, { title: 'Fim da janela de transferências', text: 'O mercado se fecha até o período de inverno.', category: 'Transferências' });
  } else if (!wasOpen && s.windowOpen) {
    pushNews(state, { title: 'Janela de inverno aberta', text: 'Novas negociações podem ser realizadas.', category: 'Transferências' });
  }
  return s;
}

// ---------------------------------------------------------------------------
// Partidas do usuário no dia
// ---------------------------------------------------------------------------
export function userMatchesOn(state, day) {
  const user = state.career.clubId;
  const out = [];
  for (const arr of Object.values(state.competitions.fixtures)) {
    for (const f of arr) {
      if (f.day === day && !f.played && (f.home === user || f.away === user)) {
        out.push({ kind: 'league', fixture: f });
      }
    }
  }
  const cups = [...Object.values(state.competitions.cups), ...Object.values(state.competitions.continentals || {})];
  for (const cup of cups) {
    for (const round of cup.rounds) {
      for (const tie of round.matches) {
        if (tie.day === day && !tie.played && (tie.home === user || tie.away === user)) {
          out.push({ kind: 'cup', cup, round, fixture: tie });
        }
      }
    }
  }
  return out;
}

/** Próxima partida (melhor busca). */
export function previewNextMatch(state) {
  const user = state.career.clubId;
  let best = null;
  const consider = (day, info) => {
    if (!best || day < best.day) best = { day, ...info };
  };
  for (const arr of Object.values(state.competitions.fixtures)) {
    for (const f of arr) {
      if (!f.played && (f.home === user || f.away === user)) {
        consider(f.day, { kind: 'league', fixture: f, opponentId: f.home === user ? f.away : f.home, home: f.home === user });
      }
    }
  }
  const cups = [...Object.values(state.competitions.cups), ...(state.competitions.continentals ? Object.values(state.competitions.continentals) : [])];
  for (const cup of cups) {
    for (const round of cup.rounds) {
      for (const tie of round.matches) {
        if (!tie.played && (tie.home === user || tie.away === user)) {
          consider(tie.day, { kind: 'cup', cup, round, cupName: cup.name, fixture: tie, opponentId: tie.home === user ? tie.away : tie.home, home: tie.home === user });
        }
      }
    }
  }
  return best;
}

// ---------------------------------------------------------------------------
// Avanço de um dia
// ---------------------------------------------------------------------------
export function advanceDay(state) {
  const s = state.season;
  s.day++;
  refreshPhase(state);
  const day = s.day;
  const report = { day, date: formatDate(day), userMatches: [], aiResults: [], news: [], ended: false };

  // 1. Recuperação diária + fisioterapia
  for (const p of Object.values(state.players)) {
    if (p.retired) continue;
    dailyRecovery(p);
  }
  physioRecovery(state);

  // 2. Treino semanal
  const weekPos = (((day - s.startDay) % 7) + 7) % 7;
  if (weekPos === DAY_TRAINING) {
    weeklyTraining(state);
  }

  // 3. Finanças semanais / mensais
  if (weekPos === DAY_FINANCES && day > s.startDay) {
    weeklyFinances(state);
  }
  const monthPos = (((day - s.startDay) % 30) + 30) % 30;
  if (monthPos === DAY_MONTHLY) {
    monthlyFinances(state);
    monthlyScouting(state);
    academyGrowth(state);
    updatePlayerDesires(state);
    worldChatter(state);
  }

  // 4. Movimentações do mercado da IA
  if (state.season.windowOpen && srRand(state) < 0.45) {
    const deals = aiTransferActivity(state);
    const offer = generateIncomingOffer(state);
    if (offer) {
      if (!state.pendingOffers) state.pendingOffers = [];
      state.pendingOffers.push(offer);
      pushNews(state, {
        title: `${state.clubs[offer.fromClubId].name} faz proposta por ${state.players[offer.playerId].name}`,
        text: `Valor oferecido: ${formatMoney(offer.fee)}. Responda na seção Mercado.`,
        category: 'Transferências', importance: 2,
      });
    }
    report.deals = deals;
  }

  // 5. Jogos da IA do dia (exceto os do usuário)
  report.aiResults = simulateDayMatches(state, day);

  // 6. Jogos do usuário do dia (fica pendente para o usuário escolher o modo)
  report.userMatches = userMatchesOn(state, day);
  if (report.userMatches.length) {
    const um = report.userMatches[0];
    const opp = state.clubs[um.fixture.home === state.career.clubId ? um.fixture.away : um.fixture.home];
    pushNews(state, {
      title: `Hoje: ${state.clubs[state.career.clubId].name} x ${opp.name}`,
      text: `${um.kind === 'cup' ? um.cup.name : 'Liga'} — ${um.fixture.home === state.career.clubId ? 'em casa' : 'fora'}. Escolha como acompanhar.`,
      category: 'Partidas', importance: 2,
    });
    report.pendingMatch = um;
  } else {
    // notícia de rodada da liga do usuário
    newsRoundSummary(state, report.aiResults);
  }

  // 7. Fim de temporada
  if (day >= s.startDay + SEASON_LENGTH) {
    const result = endSeason(state);
    report.ended = true;
    report.newSeason = true;
    report.seasonResult = result;
    report.day = state.season.day;
  }
  return report;
}

/** Avança vários dias de uma vez (modo férias / até próximo jogo). */
export function advanceUntil(state, predicate, maxDays = 220) {
  const reports = [];
  for (let i = 0; i < maxDays; i++) {
    const r = advanceDay(state);
    reports.push(r);
    if (predicate(r, state)) break;
    if (r.ended) break;
  }
  return reports;
}

function newsRoundSummary(state, aiResults) {
  const leagueId = state.season.leagueId;
  const mine = aiResults.filter((r) => r.fixture.competition === leagueId);
  if (!mine.length || srRand(state) > 0.7) return;
  const lines = mine.slice(0, 3).map((r) => `${state.clubs[r.fixture.home].short} ${r.match.score[0]}-${r.match.score[1]} ${state.clubs[r.fixture.away].short}`);
  pushNews(state, {
    title: 'Rodada completa na primeira divisão',
    text: lines.join(' · '),
    category: 'Partidas',
  });
}

function worldChatter(state) {
  const clubs = Object.values(state.clubs);
  const c = clubs[Math.floor(srRand(state) * clubs.length)];
  const topics = [
    { t: `Torcida do ${c.name} cobra mais investimento`, x: `Após temporada irregular, os sócios pedem ao presidente maiores aportes no elenco.` },
    { t: `Diretoria do ${c.name} aprova reforma do estádio`, x: `Obra deve aumentar a capacidade e a renda de bilheteria do clube.` },
    { t: `Rival do ${c.name} acelera no mercado`, x: `Negociações avançam para reforço de peso na reta final da janela.` },
    { t: `${c.name} anuncia novo patrocinador`, x: `Contrato de patrocínio deve injetar recursos no caixa clube.` },
    { t: `Base do ${c.name} revela jovem de 17 anos`, x: `Meia promissor é monitorado por olheiros de várias ligas.` },
  ];
  const topic = topics[Math.floor(srRand(state) * topics.length)];
  pushNews(state, { title: topic.t, text: topic.x, category: 'Mundo' });
}

// ---------------------------------------------------------------------------
// Execução de partida do usuário
// ---------------------------------------------------------------------------
/** Cria a partida do usuário para o jogo pendente. */
export function createUsersMatch(state, matchInfo) {
  const f = matchInfo.fixture;
  const match = createMatch(state, {
    homeClubId: f.home, awayClubId: f.away,
    competition: matchInfo.kind === 'league' ? f.competition : '',
    round: f.round || 0,
    seed: hashStr(f.id + '_' + state.season.year),
  });
  match.knockout = matchInfo.kind === 'cup';
  match.info = matchInfo;
  return match;
}

/** Registra o resultado da partida do usuário e suas consequências. */
export function recordUsersResult(state, matchInfo, match) {
  const f = matchInfo.fixture;
  const opts = { scorers: match.scorers.slice() };
  if (match.penalties) opts.pens = [match.penaltyScore[0], match.penaltyScore[1]];

  if (matchInfo.kind === 'league') {
    recordResult(state, f, match.score[0], match.score[1], opts);
  } else {
    recordTieResult(state, f, match.score[0], match.score[1], opts);
    advanceCupIfNeeded(state, matchInfo);
  }

  const userId = state.career.clubId;
  const isHome = f.home === userId;
  const userGoals = isHome ? match.score[0] : match.score[1];
  const oppGoals = isHome ? match.score[1] : match.score[0];
  const win = match.winner === (isHome ? 'home' : 'away');
  const draw = match.score[0] === match.score[1];
  const oppName = state.clubs[isHome ? f.away : f.home].name;

  // Renda de bilheteria
  let attendance = 0;
  if (isHome) {
    const club = state.clubs[userId];
    const capacity = club.stadium.capacity;
    const satisfaction = club.fans.satisfaction;
    attendance = Math.round(capacity * clamp(0.45 + satisfaction / 160 + (win ? 0.1 : 0), 0.35, 0.99));
    matchdayIncome(state, attendance, club.ticketPrice || 30);
    club.lastAttendance = attendance;
  }

  // Moral / diretoria / torcida
  const club = state.clubs[userId];
  const delta = win ? 6 : draw ? 0 : -7;
  club.fans.satisfaction = clamp(club.fans.satisfaction + delta + (userGoals > 2 ? 2 : 0), 0, 100);
  club.board.confidence = clamp(club.board.confidence + (win ? 4 : draw ? 0 : -5), 0, 100);
  for (const p of squadOf(state, userId)) {
    p.moral = clamp(p.moral + (win ? 3 : draw ? 0 : -3), 1, 100);
  }

  // Suspensões: primeiro desconta as que estavam ativas (perdidas nesta partida),
  // depois aplica as novas geradas pelos cartões desta partida.
  decrementSuspensions(state);
  applyCardSuspensions(state, match);

  // Notícias
  const compLabel = matchInfo.kind === 'cup' ? matchInfo.cup.name : 'Liga';
  const pens = match.penaltyScore ? ` (pênaltis ${match.penaltyScore[0]}-${match.penaltyScore[1]})` : '';
  const headline = win
    ? `VITÓRIA! ${state.clubs[userId].name} ${match.score[0]}-${match.score[1]} ${oppName}${pens}`
    : draw
      ? `Empate: ${state.clubs[userId].name} ${match.score[0]}-${match.score[1]} ${oppName}`
      : `Derrota: ${state.clubs[userId].name} ${match.score[0]}-${match.score[1]} ${oppName}`;
  const scorersTxt = match.scorers.length
    ? `Gols: ${match.scorers.map((g) => `${g.name} ${g.minute}'`).join(', ')}.`
    : 'Sem gols marcados.';
  pushNews(state, { title: headline, text: `${compLabel}. ${scorersTxt}`, category: 'Partidas', importance: 2 });

  // Conquistas
  if (win) checkAchievements(state, { type: 'match-won' });
  if (oppGoals === 0) {
    state.season.cleanSheets++;
    checkAchievements(state, { type: 'clean-sheets', count: state.season.cleanSheets });
  }

  // Registro de resultado na temporada
  state.season.results.push({
    day: state.season.day,
    opponent: oppName,
    home: isHome,
    gf: userGoals, ga: oppGoals,
    result: win ? 'V' : draw ? 'E' : 'D',
    comp: matchInfo.kind === 'cup' ? 'Copa' : 'Liga',
    score: `${match.score[0]}-${match.score[1]}`,
  });

  // Estatísticas acumuladas do time
  if (!state.season.teamStats) {
    state.season.teamStats = { games: 0, poss: 0, shots: 0, onTarget: 0, passes: 0, tackles: 0, corners: 0, fouls: 0 };
  }
  const ts = state.season.teamStats;
  const myStats = isHome ? match.stats.home : match.stats.away;
  const poss = isHome ? match.possession : 100 - match.possession;
  ts.games++; ts.poss += poss; ts.shots += myStats.shots; ts.onTarget += myStats.onTarget;
  ts.passes += myStats.passes; ts.tackles += myStats.tackles; ts.corners += myStats.corners; ts.fouls += myStats.fouls;

  // Estatísticas da carreira
  state.stats.matchesPlayed++;
  if (win) state.stats.wins++;
  else if (draw) state.stats.draws++;
  else state.stats.losses++;
  state.stats.goalsFor += userGoals;
  state.stats.goalsAgainst += oppGoals;

  // Moedas do mercado de cartas
  awardCoinsImpl(state, win ? 'win' : draw ? 'draw' : 'loss');

  // Moral de desempenho individual extra (já aplicado no finishMatch)
  return { win, draw, attendance };
}

function awardCoinsImpl(state, result) {
  // implantação direta para evitar import circular com market.js
  const base = result === 'win' ? 90 : result === 'draw' ? 40 : 15;
  const bonus = Math.round(base * (1 + (state.cards.streak || 0) * 0.1));
  state.cards.coins += bonus;
  state.cards.streak = result === 'win' ? (state.cards.streak || 0) + 1 : 0;
}

function advanceCupIfNeeded(state, matchInfo) {
  const cup = matchInfo.cup;
  if (!cup) return;
  const round = matchInfo.round;
  if (round.matches.every((m) => m.played)) {
    buildNextCupRound(state, cup.id);
  }
}

function applyCardSuspensions(state, match) {
  if (!state.suspensions) state.suspensions = {};
  for (const side of ['home', 'away']) {
    const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
    // vermelhos
    for (const e of match.events) {
      if (e.type === 'red' && e.playerId) {
        const twoYellow = e.text.includes('segundo amarelo');
        state.suspensions[e.playerId] = (state.suspensions[e.playerId] || 0) + (twoYellow ? 1 : 2);
      }
    }
    // 5 amarelos na temporada
    for (const pid of Object.values(lineup)) {
      const p = state.players[pid];
      if (p && p.seasonStats.yellow > 0 && p.seasonStats.yellow % 5 === 0 && !state.suspensions[pid]) {
        state.suspensions[pid] = 1;
        pushNews(state, { title: `${p.name} cumprirá suspensão`, text: `Alcançou 5 cartões amarelos na temporada.`, category: 'Elenco' });
      }
    }
  }
}

/** Desconta suspensões após partida do usuário. */
export function decrementSuspensions(state) {
  if (!state.suspensions) return;
  for (const pid of Object.keys(state.suspensions)) {
    state.suspensions[pid] -= 1;
    if (state.suspensions[pid] <= 0) delete state.suspensions[pid];
  }
}

export function isSuspended(state, playerId) {
  return !!state.suspensions?.[playerId];
}

// ---------------------------------------------------------------------------
// Fim de temporada
// ---------------------------------------------------------------------------
export function endSeason(state) {
  const s = state.season;
  const userId = state.career.clubId;
  const club = state.clubs[userId];
  const country = s.country;

  // Completar jogos restantes (segurança)
  for (let d = s.day; d <= s.startDay + SEASON_LENGTH; d++) {
    const remaining = userMatchesOn(state, d);
    if (remaining.length) {
      for (const info of remaining) {
        const match = createUsersMatch(state, info);
        playFullMatch(state, match);
        recordUsersResult(state, info, match);
      }
    }
    simulateDayMatches(state, d, { includeUser: true });
  }

  // Posição final na liga
  const table = standingsFor(state, s.leagueId);
  const myRow = table.find((r) => r.clubId === userId);
  const position = myRow ? myRow.pos : table.length;
  const division = club.division;
  const leagueChampion = table[0]?.clubId;

  // Copa e supercopa
  const cup = state.competitions.cups[s.cupId];
  const cupWinner = cupChampionLocal(state, cup);
  const cupRound = myCupRound(state, cup, userId);
  const superCup = state.competitions.cups[s.superCupId];
  const superWinner = superCup ? winnerOfTie(state, superCup.rounds[0].matches[0]) : null;
  const wonSuper = superWinner === userId;

  // Continental
  let contRound = 0, wonCont = false;
  if (s.continentalId) {
    const cont = state.competitions.continentals[s.continentalId];
    contRound = myCupRound(state, cont, userId);
    const contWinner = cupChampionLocal(state, cont);
    wonCont = contWinner === userId;
  }

  const wonLeague = leagueChampion === userId;
  const wonCup = cupWinner === userId;
  const promoted = division === 2 && position <= 2;

  // Premiação financeira
  const prizes = seasonPrizes(state, {
    leaguePos: position, division, cupRound, wonSuper, continentalRound: contRound, promoted,
  });

  // Troféus
  const trophies = [];
  if (wonLeague) trophies.push('Liga');
  if (wonCup) trophies.push('Copa');
  if (wonSuper) trophies.push('Supercopa');
  if (wonCont) trophies.push('Continental');
  s.trophies = trophies;

  if (trophies.length) {
    for (const t of trophies) NewsKit.titleWin(state, t === 'Liga' ? `a ${t} Nacional` : `a ${t}`);
    state.cards.coins += 400 * trophies.length;
    club.titles.league += wonLeague ? 1 : 0;
    club.titles.cup += wonCup ? 1 : 0;
    club.titles.continental += wonCont ? 1 : 0;
    club.reputationNat = clamp(club.reputationNat + (wonLeague ? 8 : wonCup ? 4 : 2), 0, 140);
    club.reputationInt = clamp(club.reputationInt + (wonCont ? 12 : wonLeague ? 3 : 1), 0, 140);
    club.reputation = Math.round(clamp((club.reputationNat + club.reputationInt) / 1.6, 30, 99));
    checkAchievements(state, { type: 'trophy', names: [...trophies, wonLeague ? 'Liga' : '', wonCup ? 'Copa' : ''] });
    if (wonLeague) club.fans.satisfaction = clamp(club.fans.satisfaction + 15, 0, 100);
  }

  // Rebaixamento / promoção (todos os países)
  const pr = applyPromotionRelegation(state, country);
  if (promoted) {
    checkAchievements(state, { type: 'promotion' });
    pushNews(state, { title: `ACESSO CONQUISTADO! ${club.name} sobe de divisão!`, text: 'A comemoração tomou conta da cidade.', category: 'Títulos', importance: 3 });
  }

  // Avaliação da diretoria
  const boardScore = evaluateBoard(state, club, { position, promoted, cupRound, wonLeague, wonCup });
  club.board.confidence = clamp(clamp((club.board.confidence + boardScore) / 2, 0, 100), 0, 100);
  const fired = club.board.confidence < 20 && !wonLeague && position > (division === 1 ? 6 : 3);

  // Artilharia do clube na temporada
  const scorers = squadOf(state, userId).slice().sort((a, b) => b.seasonStats.goals - a.seasonStats.goals);
  const topScorer = scorers[0];

  // Histórico
  state.history.push({
    season: s.year,
    manager: state.career.managerName,
    division,
    position,
    gf: myRow?.gf || 0, ga: myRow?.ga || 0, pts: myRow?.pts || 0,
    trophies,
    topScorer: topScorer ? { name: topScorer.name, goals: topScorer.goals } : null,
    boardScore,
    balance: club.budget,
    reputation: club.reputation,
  });
  checkAchievements(state, {
    type: 'season-end',
    seasons: state.history.length,
    invincible: myRow && myRow.l === 0 && myRow.p >= 10,
    academyPros: squadOf(state, userId).filter((p) => p.scoutedBy).length,
  });
  checkAchievements(state, { type: 'national-rep' });

  // Empréstimos retornam, contratos expiram, envelhecimento, regens
  processContractsAndAging(state);

  // Resumo para a diretoria
  pushNews(state, {
    title: `Fim da temporada ${s.year}: ${position}º lugar — ${trophies.length ? 'COM TÍTULO: ' + trophies.join(', ') : 'sem títulos'}`,
    text: `Saldo de caixa: ${formatMoney(club.budget)}. Avaliação da diretoria: ${Math.round(club.board.confidence)}/100. Premiação total: ${formatMoney(prizes.total)}.`,
    category: 'Diretoria', importance: 3,
  });

  if (fired) {
    club.board.firedLastSeason = true;
    state.career.fired = true;
    NewsKit.sack(state, `Após campanha insatisfatória (${position}º), a diretoria do ${club.name} comunica a demissão do treinador ${state.career.managerName}.`);
  }

  // Nova temporada
  startSeason(state);
  refreshDerivedAll(state);
  return { position, trophies, fired, prizes, promoted };
}

function cupChampionLocal(state, cup) {
  if (!cup) return null;
  const finalRound = cup.rounds[cup.rounds.length - 1];
  const tie = finalRound?.matches?.[0];
  return tie ? winnerOfTie(state, tie) : null;
}

function myCupRound(state, cup, clubId) {
  if (!cup) return 0;
  let best = 0;
  for (const round of cup.rounds) {
    for (const m of round.matches) {
      if (!m.played || (m.home !== clubId && m.away !== clubId)) continue;
      const won = winnerOfTie(state, m) === clubId;
      const roundScore = { playin: 1, r16: 2, quarter: 3, semi: 4, final: 5 }[round.id] || 0;
      best = Math.max(best, won ? roundScore + 1 : roundScore);
    }
  }
  return best;
}

function processContractsAndAging(state) {
  const userId = state.career.clubId;
  const retiredPlayers = [];

  for (const p of Object.values(state.players)) {
    // retorno de empréstimo
    if (p.loan && p.loan.untilSeason <= state.season.year) {
      p.clubId = userId;
      p.loan = null;
      refreshDerived(p);
    }
    // contrato
    if (p.clubId) {
      p.contract.years -= 1;
      if (p.contract.years <= 0) {
        if (p.clubId === userId) {
          // sai de graça no fim do contrato (se não renovado)
          pushNews(state, {
            title: `${p.name} deixa o clube ao fim do contrato`,
            text: `O atista de ${p.age} anos não renovou e segue carreira.`,
            category: 'Transferências',
          });
          p.clubId = null;
          p.contract.years = 0;
        } else {
          // IA: renova na maioria dos casos (retém elencos no longo prazo)
          const rng = mulberry32(hashStr(`ctr_${p.id}_${state.season.year}`));
          if (rng() < 0.85) p.contract.years = rng() < 0.5 ? 2 : 3;
          else {
            p.clubId = null;
            p.contract.years = 0;
          }
        }
      }
    }
  }

  // envelhecimento e aposentadoria
  const rng = mulberry32(hashStr(`age_${state.season.year}`));
  for (const p of Object.values(state.players)) {
    if (p.retired) continue;
    const r = seasonAging(p, rng);
    if (r.retired) retiredPlayers.push(p);
  }
  for (const p of retiredPlayers) {
    p.clubId = null;
    pushNews(state, {
      title: `${p.name} anuncia aposentadoria aos ${p.age} anos`,
      text: `Fim de carreira de ${p.name}. O clube homenageia o atleta.`,
      category: 'Elenco',
    });
    // regen para manter elencos (renovação geracional)
    const oldClub = p.history.clubs?.[0];
    const clubId = oldClub && state.clubs[oldClub] ? oldClub : null;
    const regen = createRegen(rng, {
      country: p.nationality,
      clubId,
      overallBase: Math.max(38, Math.min(70, p.overall - 8)),
      age: 16,
      id: `r_${state.season.year}_${p.id}`,
    });
    if (clubId) {
      const squad = squadOf(state, clubId);
      if (squad.length < 16) state.players[regen.id] = regen;
      else regen.clubId = null, state.players[regen.id] = regen;
    } else {
      state.players[regen.id] = regen;
    }
  }
}

function refreshDerivedAll(state) {
  for (const p of Object.values(state.players)) refreshDerived(p);
  // garante escalação do usuário
  const tac = state.tactics[state.career.clubId];
  if (tac) {
    const formationSlots = 11;
    const count = Object.keys(tac.players || {}).length;
    const valid = Object.values(tac.players || {}).every((pid) => {
      const p = state.players[pid];
      return p && p.clubId === state.career.clubId && !p.injury && !p.retired;
    });
    if (count < formationSlots || !valid) autoLineup(state, tac);
  }
}

/** Estado resumido para o painel inicial. */
export function overviewModel(state) {
  const userId = state.career.clubId;
  const club = state.clubs[userId];
  const table = standingsFor(state, state.season.leagueId);
  const myRow = table.find((r) => r.clubId === userId);
  const next = previewNextMatch(state);
  const recent = state.season.results.slice(-5).reverse();
  return {
    club,
    manager: state.career.managerName,
    season: state.season.year,
    phase: state.season.phase,
    division: club.division,
    position: myRow?.pos || '—',
    points: myRow?.pts ?? 0,
    balance: club.budget,
    morale: Math.round(squadOf(state, userId).reduce((s, p) => s + p.moral, 0) / Math.max(1, squadOf(state, userId).length)),
    fans: Math.round(club.fans.satisfaction),
    board: Math.round(club.board.confidence),
    objectives: club.board.objectives || [],
    nextMatch: next ? {
      day: next.day,
      opponent: state.clubs[next.opponentId],
      home: next.home,
      comp: next.kind,
    } : null,
    recent,
    windowOpen: state.season.windowOpen,
    date: formatDate(state.season.day),
  };
}
