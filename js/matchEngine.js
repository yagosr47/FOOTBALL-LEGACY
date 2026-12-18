// js/matchEngine.js — engine própria de simulação de partidas (determinística por seed)
// Três modos: rápida, minuto-a-minuto (narração) e visual (canvas).
import { mulberry32, clamp, randInt, escapeHTML } from './utils.js';
import { FORMATIONS, tacticalModifiers, positionFit, autoLineup, validateLineup } from './tactics.js';
import { posGroup, injuryRoll, applyMatchLoad } from './players.js';

const STOPPAGE_MIN = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 5, 7: 4, 8: 4, 9: 4, 10: 4, 11: 5, 12: 6, 13: 7, 14: 8, 15: 9, 16: 10 };

// ---------------------------------------------------------------------------
// Criação da partida
// ---------------------------------------------------------------------------
export function createMatch(state, { homeClubId, awayClubId, competition = 'league', round = 0, seed, neutral = false }) {
  const home = state.clubs[homeClubId];
  const away = state.clubs[awayClubId];
  if (!home || !away) throw new Error('Clubes inválidos para a partida.');

  let homeTac = state.tactics[homeClubId];
  let awayTac = state.tactics[awayClubId];
  if (!homeTac) { homeTac = ensureTactics(state, homeClubId); }
  if (!awayTac) { awayTac = ensureTactics(state, awayClubId); }

  // escalações (com fallback automático)
  if (countStarters(homeTac) < 11) autoLineup(state, homeTac);
  if (countStarters(awayTac) < 11) autoLineup(state, awayTac);

  const homePlayers = startersOf(state, homeTac);
  const awayPlayers = startersOf(state, awayTac);

  const h = computeTeamPower(state, homeTac, homePlayers, home, { home: !neutral });
  const a = computeTeamPower(state, awayTac, awayPlayers, away, { home: false });

  const match = {
    id: `m_${seed}_${round}`,
    competition, round, seed,
    homeClubId, awayClubId, neutral,
    minute: 0,
    stoppage: STOPPAGE_MIN[randInt(mulberry32(seed ^ 0x5f5f), 4, 12)] || 5,
    status: 'live',
    score: [0, 0],
    stats: {
      home: blankStats(), away: blankStats(),
    },
    possession: Math.round(100 * h.mid / (h.mid + a.mid)),
    events: [],
    scorers: [],
    ratings: {},
    subs: { home: [], away: [] },
    teamH: h, teamA: a,
    lineupHome: homeTac.players, lineupAway: awayTac.players,
    tacHome: snapTactics(homeTac), tacAway: snapTactics(awayTac),
    benchHome: homeTac.bench.slice(0, 7), benchAway: awayTac.bench.slice(0, 7),
    rngCalls: 0,
    _rng: mulberry32(seed),
    userSide: state.career?.clubId === homeClubId ? 'home' : state.career?.clubId === awayClubId ? 'away' : null,
    visual: { ballX: 50, ballY: 50, momentum: 0, phase: 'início' },
    shotsHomeTeam: [],
  };
  for (const p of homePlayers) match.ratings[p.id] = 6.4;
  for (const p of awayPlayers) match.ratings[p.id] = 6.4;
  addEvent(match, 0, 'kickoff', `Apito inicial em ${home.stadium.name}: ${home.name} x ${away.name}.`);
  return match;
}

function ensureTactics(state, clubId) {
  state.tactics[clubId] = state.tactics[clubId] || { clubId, formation: '4-3-3', mentality: 'Equilibrada', pressing: 'Média', line: 'Média', tempo: 'Equilibrado', passing: 'Misto', transition: 'Equilibrado', players: {}, bench: [], individual: {}, familiarity: 60 };
  if (countStarters(state.tactics[clubId]) < 11) autoLineup(state, state.tactics[clubId]);
  return state.tactics[clubId];
}

function countStarters(tac) { return Object.keys(tac.players || {}).length; }

function startersOf(state, tac) {
  const list = [];
  for (const pid of Object.values(tac.players || {})) {
    const p = state.players[pid];
    if (p && !p.injury) list.push(p);
  }
  return list;
}

function snapTactics(tac) {
  return {
    formation: tac.formation, mentality: tac.mentality, pressing: tac.pressing,
    line: tac.line, tempo: tac.tempo, passing: tac.passing, transition: tac.transition,
    familiarity: tac.familiarity || 60, players: { ...tac.players },
  };
}

function blankStats() {
  return {
    shots: 0, onTarget: 0, corners: 0, offsides: 0, fouls: 0,
    yellow: 0, red: 0, passes: 0, tackles: 0, penalties: 0,
    bigChances: 0, xg: 0,
  };
}

// ---------------------------------------------------------------------------
// Poder das equipes
// ---------------------------------------------------------------------------
function computeTeamPower(state, tac, players, club, { home }) {
  const mods = tacticalModifiers(tac);
  const formation = FORMATIONS[tac.formation] || FORMATIONS['4-3-3'];

  let atk = 0, def = 0, mid = 0, nAtk = 0, nDef = 0, nMid = 0, condSum = 0, gkDef = 0;
  const byId = {};
  for (const p of players) byId[p.id] = p;

  for (const slot of formation.slots) {
    const p = byId[tac.players[slot.id]];
    if (!p) continue;
    const fit = positionFit(p, slot.pos);
    const g = posGroup(slot.pos);
    const cond = 1 + (p.form - 60) * 0.004 + (p.fitness - 80) * 0.003 - p.fatigue * 0.002;
    condSum += cond;
    if (slot.pos === 'GK') { gkDef = p.overall * fit; def += p.overall * fit * 0.5; nDef += 0.5; continue; }
    if (g === 'FW') { atk += p.overall * fit; nAtk++; def += p.overall * fit * 0.15; nDef += 0.15; }
    else if (g === 'MF') {
      mid += p.overall * fit; nMid++;
      atk += p.overall * fit * 0.4; nAtk += 0.4;
      def += p.overall * fit * 0.45; nDef += 0.45;
    } else { def += p.overall * fit; nDef++; mid += p.overall * fit * 0.3; nMid += 0.3; }
  }

  const n = Math.max(1, players.length);
  const condMul = condSum / n; // ~1.0
  const repMul = 0.94 + (club.reputation || 50) / 100 * 0.1;
  const moralAvg = players.length ? players.reduce((s, p) => s + (p.moral || 60), 0) / players.length : 60;
  const moralMul = 0.95 + moralAvg / 100 * 0.1;

  const baseAtk = (atk / Math.max(0.5, nAtk)) * mods.attack;
  const baseMid = (mid / Math.max(0.5, nMid)) * mods.control;
  const baseDef = (def / Math.max(0.5, nDef)) * mods.defense;

  return {
    atk: baseAtk * condMul * moralMul * repMul * (home ? 1.06 : 1),
    mid: baseMid * condMul * moralMul * (home ? 1.04 : 1),
    def: baseDef * condMul * moralMul * repMul * (home ? 1.05 : 1),
    gk: gkDef || 50,
    fatigueRate: mods.fatigue,
    pressGain: mods.pressGain,
    risk: mods.risk,
    clubName: club.name,
    short: club.short,
    colors: club.colors,
    morale: moralAvg,
  };
}

// ---------------------------------------------------------------------------
// Simulação minuto a minuto
// ---------------------------------------------------------------------------
function rng(match) {
  match.rngCalls++;
  if (!match._rng) {
    match._rng = mulberry32(match.seed);
    for (let i = 0; i < match.rngCalls - 1; i++) match._rng();
  }
  return match._rng();
}

function addEvent(match, minute, type, text, extra = {}) {
  match.events.push({ minute, type, text, ...extra });
}

function playersOnField(match, state, side) {
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  const out = [];
  for (const pid of Object.values(lineup)) {
    const p = state.players[pid];
    if (p) out.push(p);
  }
  return out;
}

/** Avança um minuto da partida. Retorna eventos novos. */
export function stepMinute(state, match) {
  if (match.status !== 'live') return [];
  const r = () => rng(match);
  const before = match.events.length;
  match.minute++;

  const h = match.teamH, a = match.teamA;
  const isHomeAttackPoss = r() < match.possession / 100;

  // Fadiga acumulada
  if (match.minute % 15 === 0) {
    h.mid *= (1 - 0.008 * h.fatigueRate); a.mid *= (1 - 0.008 * a.fatigueRate);
    h.atk *= (1 - 0.006 * h.fatigueRate); a.atk *= (1 - 0.006 * a.fatigueRate);
    h.def *= (1 - 0.006 * h.fatigueRate); a.def *= (1 - 0.006 * a.fatigueRate);
  }

  const poss = match.possession / 100;
  const homeOnBall = isHomeAttackPoss;
  const attackTeam = homeOnBall ? h : a;
  const defTeam = homeOnBall ? a : h;
  const side = homeOnBall ? 'home' : 'away';
  const stats = match.stats[side];

  // Passes
  stats.passes += Math.floor(r() * 7) + 3;

  // Fase de ataque
  const phaseChance = 0.16 + attackTeam.pressGain * 0.2;
  if (r() < phaseChance) {
    const quality = (attackTeam.atk - defTeam.def) / 100 + 0.14 + (r() - 0.5) * 0.5 + attackTeam.risk * 0.3;
    if (r() < clamp(quality * 0.9 + 0.34, 0.1, 0.88)) {
      // Finalização
      handleShot(state, match, side, attackTeam, defTeam, quality, r);
    } else {
      // Perda de bola / desarme
      const defSide = side === 'home' ? 'away' : 'home';
      match.stats[defSide].tackles += Math.floor(r() * 3) + 1;
      if (r() < 0.35) {
        // Escanteio
        stats.corners++;
        addEvent(match, match.minute, 'corner', `Escanteio para o ${attackTeam.short}.`, { side });
      } else if (r() < 0.12) {
        stats.offsides++;
        addEvent(match, match.minute, 'offside', `Impedimento marcado no ataque do ${attackTeam.short}.`, { side });
      }
      match.visual.phase = 'disputa';
    }
  }

  // Faltas
  const foulChance = 0.035 + (defTeam.risk > 0 ? 0.01 : 0) + 0.01;
  if (r() < foulChance) {
    const defSide = side === 'home' ? 'away' : 'home';
    match.stats[defSide].fouls++;
    const victim = pickRandom(state, match, side, r);
    const offender = pickRandom(state, match, defSide, r);
    if (victim && offender) {
      const aggressive = (offender.aggression || 60) / 100;
      const yellowP = 0.16 + aggressive * 0.16;
      if (r() < yellowP) {
        match.stats[defSide].yellow++;
        bumpRating(match, offender.id, -0.35);
        offender.seasonStats.yellow++;
        addEvent(match, match.minute, 'yellow', `Cartão amarelo para ${offender.name} (${offender.lastName || offender.name}) — falta em ${victim.name}.`, { side: defSide, playerId: offender.id });
        // Segundo amarelo
        const yellows = match.events.filter((e) => e.type === 'yellow' && e.playerId === offender.id).length;
        if (yellows >= 2) {
          sendOff(state, match, offender, defSide, 'segundo amarelo');
        }
      } else if (r() < 0.03 + aggressive * 0.04) {
        sendOff(state, match, offender, defSide, 'cartão vermelho direto');
      } else if (r() < 0.04) {
        // pênalti
        match.stats[side].penalties++;
        takePenalty(state, match, side, attackTeam, defTeam, r);
      } else {
        addEvent(match, match.minute, 'foul', `Falta de ${offender.name} no meio-campo.`, { side: defSide });
      }
    }
  }

  // Lesões
  if (r() < 0.0035) {
    const p = pickRandom(state, match, r() < 0.5 ? 'home' : 'away', r);
    if (p && !p.injury) {
      const inj = injuryRoll(r, p, 6);
      if (inj) {
        p.injury = inj;
        addEvent(match, match.minute, 'injury', `${p.name} não aguenta e precisa de atendimento médico (${inj.name}).`, { playerId: p.id });
        forceSubForInjury(state, match, p, r);
      }
    }
  }

  // Substituições da IA
  maybeAISubs(state, match, r);

  // Bola visual (para o modo visual)
  const drift = (r() - 0.5) * 24;
  match.visual.ballX = clamp(match.visual.ballX + drift + (homeOnBall ? 3 : -3), 4, 96);
  match.visual.ballY = clamp(match.visual.ballY + (r() - 0.5) * 18, 6, 94);
  match.visual.momentum = clamp(match.visual.momentum * 0.9 + (homeOnBall ? 1 : -1) * 0.4, -3, 3);

  // Fim de jogo
  const totalMin = 90 + match.stoppage;
  if (match.minute >= totalMin) {
    finishMatch(state, match);
  }

  return match.events.slice(before);
}

function pickRandom(state, match, side, r) {
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  const ids = Object.values(lineup);
  if (!ids.length) return null;
  const pid = ids[Math.floor(r() * ids.length) % ids.length];
  return state.players[pid] || null;
}

function bumpRating(match, playerId, delta) {
  match.ratings[playerId] = clamp((match.ratings[playerId] || 6.4) + delta, 3, 10);
}

function handleShot(state, match, side, attackTeam, defTeam, quality, r) {
  const stats = match.stats[side];
  stats.shots++;
  const shooter = pickAttacker(state, match, side, r);
  if (!shooter) return;
  const shooterFin = shooter.attrs.fin;
  const shooterPow = shooter.attrs.pow ?? shooterFin;   // poder de chute
  const shooterPos = shooter.attrs.pos ?? 60;           // posicionamento
  const shooterCmp = shooter.attrs.cmp ?? 65;           // frialdade
  const onTargetP = clamp(0.44 + quality * 0.32 + (shooterFin - 60) * 0.004 + (shooterPow - 65) * 0.0015, 0.2, 0.85);
  const isOn = r() < onTargetP;
  const xg = clamp(0.14 + quality * 0.25 + (shooterFin - 55) * 0.003 + (shooterPos - 60) * 0.002, 0.05, 0.7);
  stats.xg = Math.round((stats.xg + xg) * 100) / 100;
  if (!isOn) {
    addEvent(match, match.minute, 'miss', `${shooter.name} arrisca de fora da área — para fora.`, { side, playerId: shooter.id });
    match.visual.phase = 'defesa';
    return;
  }
  stats.onTarget++;
  const gk = defTeam.gk;
  const gkP = findGK(state, match, side === 'home' ? 'away' : 'home');
  const gkRef = gkP?.attrs?.ref ?? gk;   // reflexos
  const gkDive = gkP?.attrs?.gkv ?? gk;  // mergulho (estica)
  const goalP = clamp(
    0.34 + quality * 0.42 + (shooterFin - 65) * 0.005 + (shooterPos - 65) * 0.003 + (shooterPow - 65) * 0.002
      + (shooterCmp - 65) * 0.0015 - (gkRef - 65) * 0.004 - (gkDive - 65) * 0.002,
    0.1, 0.8
  );
  if (r() < goalP) {
    match.score[side === 'home' ? 0 : 1]++;
    stats.bigChances++;
    bumpRating(match, shooter.id, 1.0);
    shooter.seasonStats.goals++;
    // assistência
    const assister = pickAssister(state, match, side, r);
    if (assister) { assister.seasonStats.assists++; bumpRating(match, assister.id, 0.55); }
    const scorers = side === 'home' ? 'home' : 'away';
    match.scorers.push({ minute: match.minute, side, playerId: shooter.id, name: shooter.name });
    addEvent(match, match.minute, 'goal', `⚽ GOOOL! ${shooter.name} marca para o ${attackTeam.short}! ${match.score[0]}-${match.score[1]}.`, { side, playerId: shooter.id });
    match.visual.phase = 'gol';
    // moral
    bumpTeamMoral(state, match, side, 1.5);
  } else if (r() < 0.6) {
    addEvent(match, match.minute, 'save', `DEFESAÇA! O goleiro do ${defTeam.short} espalma o chute de ${shooter.name}.`, { side, playerId: shooter.id });
    bumpRating(match, findGK(state, match, side === 'home' ? 'away' : 'home')?.id, 0.35);
    match.visual.phase = 'defesa';
  } else {
    addEvent(match, match.minute, 'shot', `${shooter.name} finaliza — a zaga do ${defTeam.short} desvia para escanteio.`, { side, playerId: shooter.id });
    stats.corners++;
  }
}

function findGK(state, match, side) {
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  for (const pid of Object.values(lineup)) {
    const p = state.players[pid];
    if (p && p.position === 'GK') return p;
  }
  return null;
}

function pickAttacker(state, match, side, r) {
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  const cands = [];
  for (const pid of Object.values(lineup)) {
    const p = state.players[pid];
    if (!p) continue;
    const g = posGroup(p.position);
    const w = g === 'FW' ? 5 : g === 'MF' ? 2 : 0.5;
    for (let i = 0; i < w; i++) cands.push(p);
  }
  if (!cands.length) return null;
  return cands[Math.floor(r() * cands.length) % cands.length];
}

function pickAssister(state, match, side, r) {
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  const cands = [];
  for (const pid of Object.values(lineup)) {
    const p = state.players[pid];
    if (!p) continue;
    const g = posGroup(p.position);
    if (g === 'MF') cands.push(p, p);
    else if (g === 'FW') cands.push(p);
    else if (g === 'DF') cands.push(p);
  }
  if (r() < 0.25 || !cands.length) return null;
  return cands[Math.floor(r() * cands.length) % cands.length];
}

function takePenalty(state, match, side, attackTeam, defTeam, r) {
  const shooter = pickAttacker(state, match, side, r);
  if (!shooter) return;
  const gk = findGK(state, match, side === 'home' ? 'away' : 'home');
  addEvent(match, match.minute, 'penalty', `PÊNALTI para o ${attackTeam.short}! ${shooter.name} vai bola na mão.`, { side, playerId: shooter.id });
  const gkRef = gk?.attrs?.ref ?? gk?.overall;
  const p = clamp(
    0.74 + (shooter.attrs.fin - 65) * 0.004 + ((shooter.attrs.pow ?? 65) - 65) * 0.002
      + ((shooter.attrs.cmp ?? 65) - 65) * 0.0015
      - (gkRef != null ? (gkRef - 65) * 0.003 : 0),
    0.5, 0.92,
  );
  if (r() < p) {
    match.score[side === 'home' ? 0 : 1]++;
    shooter.seasonStats.goals++;
    match.scorers.push({ minute: match.minute, side, playerId: shooter.id, name: shooter.name });
    match.stats[side].bigChances++;
    bumpRating(match, shooter.id, 1);
    addEvent(match, match.minute, 'goal', `⚽ GOL DO PÊNALTI! ${shooter.name} não perdoa. ${match.score[0]}-${match.score[1]}.`, { side, playerId: shooter.id });
  } else {
    addEvent(match, match.minute, 'penaltyMiss', `Perdeu! O goleiro do ${defTeam.short} defende o chute de ${shooter.name}.`, { side, playerId: shooter.id });
    bumpRating(match, shooter.id, -0.8);
  }
}

function sendOff(state, match, player, side, reason) {
  match.stats[side].red++;
  player.seasonStats.red++;
  bumpRating(match, player.id, -1.6);
  // remove da escalação
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  for (const [slot, pid] of Object.entries(lineup)) {
    if (pid === player.id) delete lineup[slot];
  }
  match.subs[side === 'home' ? 'home' : 'away'].push({ out: player.id, in: null, minute: match.minute, red: true });
  addEvent(match, match.minute, 'red', `🟥 ${player.name} é EXPULSO! (${reason}) O ${side === 'home' ? match.teamH.short : match.teamA.short} fica com um a menos.`, { side, playerId: player.id });
}

function forceSubForInjury(state, match, injured, r) {
  const lineup = injured.clubId === match.homeClubId ? match.lineupHome : match.lineupAway;
  const side = injured.clubId === match.homeClubId ? 'home' : 'away';
  const bench = side === 'home' ? match.benchHome : match.benchAway;
  // remove lesionado
  for (const [slot, pid] of Object.entries(lineup)) {
    if (pid === injured.id) delete lineup[slot];
  }
  const usedSubs = match.subs[side].filter((s) => !s.red).length;
  if (usedSubs >= 5 || !bench.length) return;
  const inId = bench.shift();
  const inP = state.players[inId];
  if (!inP || inP.injury) return;
  const slotKey = findFreeSlot(state, match, side, inP);
  if (!slotKey) return;
  lineup[slotKey] = inId;
  if (side === 'home') match.benchHome = bench; else match.benchAway = bench;
  match.subs[side].push({ out: injured.id, in: inId, minute: match.minute });
  match.ratings[inId] = 6.4;
  addEvent(match, match.minute, 'sub', `🔧 Substituição no ${inP.clubId === match.homeClubId ? match.teamH.short : match.teamA.short}: entra ${inP.name} no lugar de ${injured.name}.`, { side });
}

/** Encontra o melhor slot vazio; se não houver, o slot cujo atual ocupante sofrerá menor perda. */
function findFreeSlot(state, match, side, player) {
  const formation = FORMATIONS[side === 'home' ? match.tacHome.formation : match.tacAway.formation] || FORMATIONS['4-3-3'];
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  let best = null, bestFit = -1;
  for (const slot of formation.slots) {
    if (lineup[slot.id]) continue;
    if (slot.pos === 'GK' && player.position !== 'GK') continue; // não põe campo no gol
    const fit = positionFit(player, slot.pos);
    if (fit > bestFit) { bestFit = fit; best = slot.id; }
  }
  if (best) return best;
  // sem slot vazio: substitui o ocupante que pior serviria ao novo jogador
  let worstSlot = null, worstVal = Infinity;
  for (const slot of formation.slots) {
    const pid = lineup[slot.id];
    if (!pid) continue;
    const occupant = state.players[pid];
    if (!occupant) { worstSlot = slot.id; break; }
    if (slot.pos === 'GK' && player.position !== 'GK') continue;
    const incomingFit = positionFit(player, slot.pos);
    const occupantFit = positionFit(occupant, slot.pos);
    const val = incomingFit - occupantFit * 0.5;
    if (val < worstVal) { worstVal = val; worstSlot = slot.id; }
  }
  if (worstSlot) {
    delete lineup[worstSlot];
    return worstSlot;
  }
  return null;
}

function maybeAISubs(state, match, r) {
  if (match.minute !== 62 && match.minute !== 75) return;
  for (const side of ['home', 'away']) {
    const used = match.subs[side].filter((s) => !s.red).length;
    if (used >= 5) continue;
    const bench = side === 'home' ? match.benchHome : match.benchAway;
    if (!bench.length) continue;
    const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
    const scoreIdx = side === 'home' ? 0 : 1;
    const oppIdx = side === 'home' ? 1 : 0;
    const losing = match.score[scoreIdx] < match.score[oppIdx];
    const team = side === 'home' ? match.teamH : match.teamA;
    const tired = team.fatigueRate > 1.05 || match.minute > 70;

    if (losing || tired || r() < 0.4) {
      // substitui o jogador com pior rating
      let worstId = null, worstR = 11;
      for (const pid of Object.values(lineup)) {
        const rr = match.ratings[pid] || 6.5;
        if (rr < worstR) { worstR = rr; worstId = pid; }
      }
      if (!worstId) continue;
      const inId = bench.shift();
      const inP = state.players[inId];
      const outP = state.players[worstId];
      if (!inP || !outP || inP.injury) continue;
      // encontra slot do que sai
      let slotKey = null;
      for (const [s, pid] of Object.entries(lineup)) if (pid === worstId) slotKey = s;
      if (!slotKey) continue;
      delete lineup[slotKey];
      const newSlot = findFreeSlot(state, match, side, inP) || slotKey;
      lineup[newSlot] = inId;
      if (side === 'home') match.benchHome = bench; else match.benchAway = bench;
      match.subs[side].push({ out: worstId, in: inId, minute: match.minute });
      match.ratings[inId] = 6.4;
      addEvent(match, match.minute, 'sub', `🔧 ${inP.name} entra no lugar de ${outP.name} (${side === 'home' ? match.teamH.short : match.teamA.short}).`, { side });
    }
  }
}

function bumpTeamMoral(state, match, side, delta) {
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  for (const pid of Object.values(lineup)) {
    const p = state.players[pid];
    if (p) p.moral = clamp(p.moral + delta, 1, 100);
  }
}

// ---------------------------------------------------------------------------
// Substituição manual (modos ao vivo)
// ---------------------------------------------------------------------------
export function applySubstitution(state, match, side, outId, inId) {
  if (match.status !== 'live') throw new Error('Partida encerrada.');
  const used = match.subs[side].filter((s) => !s.red).length;
  if (used >= 5) throw new Error('Limite de 5 substituições atingido.');
  const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
  const bench = side === 'home' ? match.benchHome : match.benchAway;
  const inP = state.players[inId];
  if (!inP) throw new Error('Jogador inválido.');
  if (inP.injury) throw new Error('Jogador lesionado não pode entrar.');
  if (!bench.includes(inId)) throw new Error('Jogador não está no banco.');
  let slotKey = null;
  for (const [s, pid] of Object.entries(lineup)) if (pid === outId) slotKey = s;
  if (!slotKey) throw new Error('Titular inválido.');
  delete lineup[slotKey];
  const newSlot = findFreeSlot(state, match, side, inP) || slotKey;
  lineup[newSlot] = inId;
  match.subs[side].push({ out: outId, in: inId, minute: match.minute });
  const benchIdx = bench.indexOf(inId);
  if (benchIdx >= 0) bench.splice(benchIdx, 1);
  match.ratings[inId] = 6.4;
  const sideName = side === 'home' ? match.teamH.short : match.teamA.short;
  addEvent(match, match.minute, 'sub', `🔧 Substituição: entra ${inP.name} no lugar de ${state.players[outId]?.name || '?'} (${sideName}).`, { side });
  return true;
}

// ---------------------------------------------------------------------------
// Simulação rápida e encerramento
// ---------------------------------------------------------------------------
export function playFullMatch(state, match) {
  while (match.status === 'live') stepMinute(state, match);
  return match;
}

export function finishMatch(state, match) {
  if (match.status === 'finished') return match;
  match.status = 'finished';
  match.minute = 90 + match.stoppage;

  // Prorrogação/pênaltis em mata-mata
  if (match.knockout && match.score[0] === match.score[1]) {
    const r = rng;
    const rngFn = () => { match.rngCalls++; if (!match._rng) { match._rng = mulberry32(match.seed); for (let i = 0; i < match.rngCalls - 1; i++) match._rng(); } return match._rng(); };
    const shootout = { home: [], away: [] };
    let h = 0, a = 0;
    for (let round = 1; round <= 5; round++) {
      const hp = clamp(0.74 + (0), 0, 1);
      if (rngFn() < hp + (match.teamH.atk - match.teamA.gk) / 400) { h++; shootout.home.push(true); } else shootout.home.push(false);
      if (rngFn() < 0.74 + (match.teamA.atk - match.teamH.gk) / 400) { a++; shootout.away.push(true); } else shootout.away.push(false);
    }
    // prolongamento se empatado nos pênaltis (até decidir)
    let round = 5;
    while (h === a && round < 12) {
      round++;
      if (rngFn() < 0.74) { h++; shootout.home.push(true); } else shootout.home.push(false);
      if (h !== a && rngFn() < 0.72) { a++; shootout.away.push(true); } else if (h !== a) shootout.away.push(false);
      else if (rngFn() < 0.72) { a++; shootout.away.push(true); } else shootout.away.push(false);
    }
    match.penalties = shootout;
    match.penaltyScore = [h, a];
    const winner = h > a ? 'home' : 'away';
    match.winner = winner;
    addEvent(match, match.minute, 'pens', `Nos pênaltis: ${shootout.home.map((x) => (x ? '✓' : '✗')).join('')} x ${shootout.away.map((x) => (x ? '✓' : '✗')).join('')} — ${winner === 'home' ? match.teamH.short : match.teamA.short} avança!`, {});
  } else if (match.knockout) {
    match.winner = match.score[0] > match.score[1] ? 'home' : 'away';
  } else {
    match.winner = match.score[0] === match.score[1] ? 'draw' : match.score[0] > match.score[1] ? 'home' : 'away';
  }

  addEvent(match, match.minute, 'final', `Fim de jogo: ${match.teamH.name} ${match.score[0]}-${match.score[1]} ${match.teamA.name}.`, {});

  // Aplica carga física e forma aos envolvidos
  for (const side of ['home', 'away']) {
    const lineup = side === 'home' ? match.lineupHome : match.lineupAway;
    for (const pid of Object.values(lineup)) {
      const p = state.players[pid];
      if (!p) continue;
      const rating = match.ratings[pid] || 6.4;
      applyMatchLoad(p, 90, rating);
      const inj = injuryRoll(mulberry32(match.seed ^ hashish(pid)), p, 1.6);
      if (inj && !p.injury) p.injury = inj;
    }
    // reserva que entrou
    for (const s of match.subs[side]) {
      if (s.in) {
        const p = state.players[s.in];
        if (p) applyMatchLoad(p, Math.max(5, 90 - s.minute), match.ratings[s.in] || 6.4);
      }
    }
  }
  return match;
}

function hashish(str) {
  let h = 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Resumo textual do resultado. */
export function matchResultLine(match) {
  const pens = match.penalties ? ` (pênaltis ${match.penaltyScore[0]}-${match.penaltyScore[1]})` : '';
  return `${match.teamH.name} ${match.score[0]}-${match.score[1]}${pens} ${match.teamA.name}`;
}

/** Estatísticas consolidadas para exibição. */
export function matchStatsView(match) {
  const home = { ...match.stats.home };
  const away = { ...match.stats.away };
  home.possession = match.possession;
  away.possession = 100 - match.possession;
  return { home, away };
}

/** Gols por jogador na partida. */
export function scorersOf(match, playerId) {
  return match.scorers.filter((s) => s.playerId === playerId).length;
}

export { escapeHTML };
