// js/players.js — modelo de jogador: valor, salário, evolução, lesões, forma, carreira
import { clamp, randInt, mulberry32, hashStr, chance } from './utils.js';
import { computeOverall, ATTR_KEYS, POSITIONS } from './database.js';

/** Bônus dos atributos novos na geração de garotos da base, por posição. */
const YOUTH_BONUS = {
  GK: { ref: 8, gkh: 6, gkv: 6, hd: -6, pow: -4 }, CB: { hd: 6, mar: 5, jmp: 4, pos: 2 }, LB: { cro: 5, mar: 3, acc: 3, pos: 3, hd: -2 }, RB: { cro: 5, mar: 3, acc: 3, pos: 3, hd: -2 },
  DM: { mar: 5, con: 3, pos: 4, vis: 3 }, CM: { vis: 4, cmp: 3, con: 3, pos: 2 }, AM: { vis: 6, cmp: 4, pos: 4, hd: -4 },
  LW: { cro: 5, agt: 4, acc: 3, pow: 4, pos: 3, hd: -4 }, RW: { cro: 5, agt: 4, acc: 3, pow: 4, pos: 3, hd: -4 }, ST: { hd: 5, pow: 5, cmp: 4, jmp: 4, pos: 4 },
};

/** Valor de mercado (em €) — considera overall, potencial, idade, forma, contrato. */
export function marketValue(p) {
  const o = p.overall;
  const pot = p.potential || o;
  const age = p.age;
  let base = Math.pow(Math.max(o - 30, 1), 2.55) * 60;   // curva exponencial
  // Bônus de potencial para jovens
  if (age <= 23) base *= 1 + Math.max(0, pot - o) * 0.045;
  // Pico de valor por idade
  const peak = 26;
  const ageCurve = age <= peak
    ? 0.72 + 0.28 * (age - 16) / Math.max(1, peak - 16)
    : Math.max(0.3, 1 - (age - peak) * 0.055);
  base *= ageCurve;
  base *= 0.85 + (p.form || 60) / 100 * 0.3;
  base *= 0.9 + (p.experience || 50) / 100 * 0.2;
  const years = p.contract?.years ?? 1;
  base *= years >= 2 ? 1.08 : years === 1 ? 0.92 : 0.75;
  return Math.max(50_000, Math.round(base / 10_000) * 10_000);
}

/** Salário semanal (€). */
export function weeklyWage(p) {
  const v = marketValue(p);
  return Math.max(800, Math.round((v * 0.012 + 400) / 100) * 100);
}

export function monthlyWage(p) {
  return weeklyWage(p) * 4;
}

/** Recalcula derivados (valor/salário/cláusula) — chamar após mudanças. */
export function refreshDerived(p) {
  p.value = marketValue(p);
  p.wage = weeklyWage(p);
  p.contract.releaseClause = Math.round(p.value * (1.4 + (p.potential - p.overall) * 0.03) / 10000) * 10000;
  p.overall = computeOverall(p);
  return p;
}

export function squadOf(state, clubId) {
  return Object.values(state.players).filter((p) => p.clubId === clubId && !p.inAcademy && !p.retired);
}

export function freeAgents(state) {
  return Object.values(state.players).filter((p) => !p.clubId);
}

export function fitPlayers(state, clubId) {
  return squadOf(state, clubId).filter((p) => !p.injury && p.fitness > 35);
}

/** Média do elenco por linha. */
export function squadStrength(state, clubId) {
  const squad = squadOf(state, clubId);
  if (!squad.length) return 40;
  const byPos = { GK: [], DF: [], MF: [], FW: [] };
  for (const p of squad) byPos[posGroup(p.position)].push(p.overall);
  const g = (arr) => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 45;
  return Math.round((g(byPos.GK) * 0.9 + g(byPos.DF) * 1.05 + g(byPos.MF) * 1.05 + g(byPos.FW) * 1.1) / 4.1 * 4);
}

export function posGroup(pos) {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB'].includes(pos)) return 'DF';
  if (['DM', 'CM', 'AM'].includes(pos)) return 'MF';
  return 'FW';
}

// ---------------------------------------------------------------------------
// Evolução diária: recuperação, fadiga, lesões, moral, desgaste natural
// ---------------------------------------------------------------------------
export function dailyRecovery(p) {
  if (p.injury) {
    p.injury.days -= 1;
    if (p.injury.days <= 0) {
      p.injury = null;
      p.fitness = Math.max(60, p.fitness);
      return { healed: true };
    }
    p.fitness = clamp(p.fitness + 1.5, 0, 100);
    return {};
  }
  p.fitness = clamp(p.fitness + 4, 0, 100);
  p.fatigue = clamp(p.fatigue - 3, 0, 100);
  // forma converge lentamente para a média do moral
  p.form = clamp(p.form + (p.moral - p.form) * 0.02, 1, 99);
  return {};
}

/** Aplica desgaste após partida. */
export function applyMatchLoad(p, minutes, rating) {
  p.seasonStats.apps += 1;
  p.seasonStats.minutes += minutes;
  p.seasonStats.ratingSum += rating;
  const load = (minutes / 90) * 26;
  p.fatigue = clamp(p.fatigue + load, 0, 100);
  p.fitness = clamp(p.fitness - load * 0.8, 0, 100);
  // forma reage ao desempenho
  const delta = (rating - 6.5) * 3;
  p.form = clamp(p.form + delta, 1, 99);
  p.experience = clamp(p.experience + 0.15, 0, 99);
  // desgaste natural de veteranos ao longo do tempo (tratado em seasonal)
}

/** Risco de lesão por fadiga/idade. Retorna lesão ou null. */
export function injuryRoll(rng, p, intensity = 1) {
  const fatigueRisk = p.fatigue / 100;
  const ageRisk = p.age > 31 ? (p.age - 31) * 0.012 : 0;
  const fitProtect = p.fitness / 100;
  const prob = (0.004 + fatigueRisk * 0.02 + ageRisk) * intensity * (1.3 - fitProtect * 0.5);
  if (chance(rng, prob)) {
    const names = ['Distensão muscular', 'Entorse', 'Cansaço muscular', 'Lesão no tendão', 'Batida forte', 'Lombalgia'];
    const days = randInt(rng, 3, p.age > 30 ? 28 : 18);
    return { name: pick(rng, names), days };
  }
  return null;
}

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }

// ---------------------------------------------------------------------------
// Treinamento semanal — influencia atributos, fadiga e risco de lesão
// ---------------------------------------------------------------------------
const FOCUS_ATTRS = {
  velocidade: ['vel'],
  finalizacao: ['fin'],
  passe: ['pas'],
  drible: ['dri'],
  defesa: ['def'],
  fisico: ['phy', 'sta'],
  recuperacao: [],
  auto: null,
};

export function trainPlayer(p, focus, staffQuality, rng) {
  const attrs = FOCUS_ATTRS[focus] || FOCUS_ATTRS.auto;
  const quality = clamp(staffQuality, 0.5, 1.6);
  const ageFactor = p.age <= 21 ? 1.5 : p.age <= 27 ? 1.0 : p.age <= 31 ? 0.6 : 0.3;
  const potRoom = Math.max(0, p.potential - p.overall);
  const gainChance = 0.28 * quality * ageFactor * (0.4 + potRoom * 0.08);
  let improved = null;

  if (focus === 'recuperacao') {
    p.fitness = clamp(p.fitness + 8 * quality, 0, 100);
    p.fatigue = clamp(p.fatigue - 10 * quality, 0, 100);
    return { improved: null };
  }

  const targets = attrs || ATTR_KEYS;
  if (chance(rng, gainChance)) {
    const k = targets[Math.floor(rng() * targets.length) % targets.length];
    if (p.attrs[k] < p.potential && p.attrs[k] < 96) {
      p.attrs[k] += 1;
      if (rng() < 0.18 * quality && potRoom > 2) p.attrs[k] += 1;
      improved = k;
    }
  }
  // treino cansa
  p.fatigue = clamp(p.fatigue + randInt(rng, 3, 9), 0, 100);
  if (p.age > 32 && chance(rng, 0.25)) {
    const k = targets[Math.floor(rng() * targets.length) % targets.length];
    if (p.attrs[k] > 30 && p.age > 33) p.attrs[k] -= 1; // desgaste natural físico
  }
  refreshDerived(p);
  return { improved };
}

// ---------------------------------------------------------------------------
// Atualização anvel: envelhecimento, aposentadoria, regeneração
// ---------------------------------------------------------------------------
const INJURY_NAMES = ['Distensão muscular', 'Entorse', 'Fratura', 'Lesão no joelho', 'Lesão no ombro'];

export function seasonAging(p, rng) {
  p.age += 1;
  let retired = false;

  // Aposentadoria natural
  const retireThreshold = p.age >= 35 && p.overall < 60 ? 0.9 : p.age >= 37 ? 0.95 : p.age > 34 ? 0.35 : 0;
  if (p.age >= 34 && chance(rng, retireThreshold * (p.age - 33) / 4)) {
    retired = true;
  }

  if (retired) {
    p.retired = true;
    p.retiredAt = p.age;
    return { retired: true };
  }

  // Físico cai com a idade, técnica/inteligência segura um pouco
  const decline = p.age <= 27 ? 0 : p.age <= 31 ? 1 : p.age <= 33 ? 2 : 3;
  for (const k of ['vel', 'phy', 'sta', 'dri']) {
    if (decline > 0 && p.attrs[k] > 25) p.attrs[k] = clamp(p.attrs[k] - (chance(rng, 0.75) ? 1 : 0), 20, 99);
  }
  if (p.age <= 24) {
    // jovens podem ganhar geralmente
    for (const k of ATTR_KEYS) {
      if (p.attrs[k] < p.potential && chance(rng, 0.3)) p.attrs[k] = clamp(p.attrs[k] + 1, 20, 99);
    }
  }
  if (p.age >= 32 && chance(rng, 0.5)) p.experience = clamp(p.experience + 1, 0, 99);
  p.experience = clamp(p.experience + 1, 0, 99);
  p.youth = p.age <= 19;
  p.seasonStats = { apps: 0, goals: 0, assists: 0, yellow: 0, red: 0, minutes: 0, ratingSum: 0 };
  refreshDerived(p);
  return { retired: false };
}

/** Cria um regen/jovem determinístico (novo ID, retrato gerado em runtime). */
export function createRegen(rng, { country, clubId, overallBase, age = 16, id }) {
  const FIRST = ['Alan', 'Breno', 'Caio', 'Danilo', 'Elton', 'Fábio', 'Gil', 'Ivan', 'Jonas', 'Luan',
    'Mauro', 'Nathan', 'Otto', 'Paulo', 'Ruan', 'Talles', 'Vitor', 'Wesley', 'Yago', 'Zinho',
    'Ailson', 'Biel', 'Cristian', 'Dener', 'Éder', 'Fernando', 'Hugo', 'Ítalo', 'Kaique', 'Léo'];
  const LAST = ['Alves', 'Barbosa', 'Carvalho', 'Dias', 'Moura', 'Pires', 'Ramos', 'Teixeira', 'Vilela',
    'Azevedo', 'Bastos', 'Cardoso', 'Ferrari', 'Guedes', 'Leal', 'Moreira', 'Nogueira', 'Pacheco', 'Sá', 'Tosta'];
  const POS = ['GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST'];
  const position = POS[Math.floor(rng() * POS.length) % POS.length];
  const first = FIRST[Math.floor(rng() * FIRST.length) % FIRST.length];
  const last = LAST[Math.floor(rng() * LAST.length) % LAST.length];
  const overall = clamp(overallBase + randInt(rng, -4, 4), 30, 75);
  const p = {
    id,
    firstName: first, lastName: last, name: `${first} ${last}`,
    age, nationality: country, position,
    secondary: [], clubId,
    attrs: {}, discipline: randInt(rng, 45, 95), aggression: randInt(rng, 40, 92),
    potential: clamp(overall + randInt(rng, 8, 26), 55, 96),
    foot: chance(rng, 0.7) ? 'Direito' : 'Esquerdo',
    height: randInt(rng, 165, 194), weight: randInt(rng, 60, 88),
    moral: 70, form: 60, experience: randInt(rng, 5, 25),
    fitness: 100, fatigue: 0, injury: null, cards: { yellow: 0, red: 0 },
    contract: { years: 3, wage: 0, releaseClause: 0 },
    seasonStats: { apps: 0, goals: 0, assists: 0, yellow: 0, red: 0, minutes: 0, ratingSum: 0 },
    career: [{ club: clubId ? 'Base' : 'Sem clube', from: age, to: age }],
    history: { clubs: clubId ? [clubId] : [], trophies: [] },
    youth: true, trainingFocus: 'auto',
    portrait: null, portraitOverride: false,
  };
  const bonus = YOUTH_BONUS[position] || {};
  for (const k of ATTR_KEYS) {
    p.attrs[k] = clamp(
      overall + randInt(rng, -8, 8)
        + (position === 'ST' && k === 'fin' ? 6 : 0)
        + (bonus[k] || 0),
      25, 90,
    );
  }
  p.overall = computeOverall(p);
  refreshDerived(p);
  return p;
}

/** Histórico de carreira — registra transferência. */
export function recordTransfer(p, fromClubName, toClubName) {
  const last = p.career[p.career.length - 1];
  if (last && last.club === toClubName) return;
  if (last) last.to = p.age;
  p.career.push({ club: toClubName, from: p.age, to: p.age });
}

export function avgRating(p) {
  if (!p.seasonStats.apps) return 0;
  return p.seasonStats.ratingSum / p.seasonStats.apps;
}

export function bestEleven(state, clubId, rng) {
  // usado apenas como fallback — a escalação real fica em tactics.js
  const squad = fitPlayers(state, clubId);
  const byP = {};
  for (const p of squad) { (byP[p.position] ||= []).push(p); }
  for (const k of Object.keys(byP)) byP[k].sort((a, b) => b.overall - a.overall);
  return squad.sort((a, b) => b.overall - a.overall).slice(0, 11);
}
