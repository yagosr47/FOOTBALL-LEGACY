// js/youthAcademy.js — olheiros, descoberta de promessas, base e promoção ao profissional
import { mulberry32, hashStr, clamp, randInt, formatMoney } from './utils.js';
import { createRegen, refreshDerived, squadOf } from './players.js';
import { pushNews, NewsKit } from './news.js';
import { checkAchievements } from './achievements.js';
import { adjustBudget } from './finances.js';
import { COUNTRIES } from './database.js';
import { MAX_SQUAD } from './transfers.js';

const SCOUT_COST = 250_000;
const SCOUT_WAGE = 4_500;

export function initStateYouth(state) {
  if (!state.youth) state.youth = { scouts: [], prospects: [], discoveries: 0 };
  return state.youth;
}

export function scoutCandidates() {
  return COUNTRIES.map((c) => ({ country: c.id, name: c.name }));
}

/** Contrata um olheiro (custo + salário semanal). */
export function hireScout(state, countryId) {
  initStateYouth(state);
  const club = state.clubs[state.career.clubId];
  if (club.budget < SCOUT_COST) throw new Error('Saldo insuficiente para contratar o olheiro.');
  if (state.youth.scouts.length >= 4) throw new Error('Máximo de 4 olheiros.');
  if (state.youth.scouts.some((s) => s.country === countryId)) throw new Error('Já há um olheiro neste país.');
  const rng = mulberry32(hashStr(`scout_${countryId}_${state.youth.scouts.length}_${state.season.day}`));
  const first = ['Amaro', 'Belmiro', 'Caetano', 'Dorval', 'Élcio', 'Firmino', 'Gilmar', 'Hélio', 'Isaías', 'Josenildo'];
  const last = ['Bittencourt', 'Carvalhal', 'Dorneles', 'Fagundes', 'Gusmão', 'Mascarenhas', 'Peixoto', 'Queiroz', 'Sarrondo', 'Trindade'];
  const scout = {
    id: `sct_${state.youth.scouts.length}_${Math.floor(rng() * 10000)}`,
    name: `${first[Math.floor(rng() * first.length)]} ${last[Math.floor(rng() * last.length)]}`,
    country: countryId,
    level: clamp(randInt(rng, 1, 5), 1, 5),
    wage: SCOUT_WAGE + randInt(rng, 0, 4) * 900,
    found: 0,
  };
  adjustBudget(state, state.career.clubId, -SCOUT_COST, `Contratação de olheiro: ${scout.name}`, 'base');
  state.youth.scouts.push(scout);
  pushNews(state, {
    title: `Olheiro contratado: ${scout.name} (${scout.level}★) viaja para ${COUNTRIES.find((c) => c.id === countryId)?.name}`,
    text: `A base ganha um observador para descobrir promessas.`,
    category: 'Base',
  });
  return scout;
}

export function fireScout(state, scoutId) {
  initStateYouth(state);
  const i = state.youth.scouts.findIndex((s) => s.id === scoutId);
  if (i < 0) throw new Error('Olheiro não encontrado.');
  const [s] = state.youth.scouts.splice(i, 1);
  adjustBudget(state, state.career.clubId, -s.wage * 4, `Rescisão: ${s.name}`, 'base');
  return true;
}

/** Varredura mensal: cada olheiro pode descobrir promessas. */
export function monthlyScouting(state) {
  initStateYouth(state);
  const found = [];
  const rng = mulberry32(hashStr(`scout_${state.season.year}_${state.season.month || 0}_${state.season.day}`));
  const club = state.clubs[state.career.clubId];

  for (const scout of state.youth.scouts) {
    const prob = 0.35 + scout.level * 0.11;
    if (rng() > prob) continue;
    const qty = rng() < 0.25 + scout.level * 0.05 ? 2 : 1;
    for (let i = 0; i < qty; i++) {
      if (state.youth.prospects.length >= 16) break;
      const isStar = rng() < 0.08 + scout.level * 0.02;
      const age = randInt(rng, 16, 18);
      const overallBase = isStar ? randInt(rng, 52, 64) : randInt(rng, 40, 56);
      const id = `y_${state.season.year}_${state.youth.discoveries + i}_${Math.floor(rng() * 100000)}`;
      const p = createRegen(rng, {
        country: scout.country,
        clubId: state.career.clubId,
        overallBase,
        age,
        id,
      });
      p.inAcademy = true;
      p.scoutedBy = scout.id;
      p.discoveredAt = state.season.day;
      refreshDerived(p);
      state.players[id] = p;
      state.youth.prospects.push(id);
      state.youth.discoveries++;
      scout.found++;
      found.push(p);
      if (isStar) {
        pushNews(state, {
          title: `GRANDE DESCOBERTA! ${p.name} (${p.age}a) impressiona ${p.nationality.toUpperCase()}`,
          text: `Potencial estimado em ${p.potential}. O olheiro ${scout.name} não economizou elogios.`,
          category: 'Base', importance: 3,
        });
      } else if (rng() < 0.4) {
        pushNews(state, {
          title: `Base: ${p.name} entra no radar da categoria de base`,
          text: `${p.age} anos, ${p.position}, potencial ${p.potential}.`,
          category: 'Base',
        });
      }
    }
  }
  return found;
}

/** Promove um jovem da base ao elenco profissional. */
export function promoteYouth(state, playerId) {
  initStateYouth(state);
  const p = state.players[playerId];
  if (!p || !p.inAcademy) throw new Error('Este atleta não está na base.');
  const squad = squadOf(state, state.career.clubId);
  if (squad.length >= MAX_SQUAD) throw new Error(`Elenco cheio (máx. ${MAX_SQUAD}). Libere um jogador antes.`);
  p.inAcademy = false;
  p.contract = { years: 3, wage: Math.max(700, Math.round(p.value * 0.01 / 100) * 100), releaseClause: 0 };
  refreshDerived(p);
  const idx = state.youth.prospects.indexOf(playerId);
  if (idx >= 0) state.youth.prospects.splice(idx, 1);
  const club = state.clubs[state.career.clubId];
  club.board.youthPromotions = (club.board.youthPromotions || 0) + 1;
  club.fans.satisfaction = clamp(club.fans.satisfaction + 3, 0, 100);

  pushNews(state, {
    title: `PROMOÇÃO! ${p.name} sobe ao profissional`,
    text: `${p.age} anos, ${p.position}, potencial ${p.potential}. A torcida comemora a revelação da base.`,
    category: 'Base', importance: 2,
  });
  NewsKit.debut(state, p);
  checkAchievements(state, { type: 'youth-promoted', age: p.age, potential: p.potential });
  return p;
}

/** Dispensa um jovem da base. */
export function releaseYouth(state, playerId) {
  const p = state.players[playerId];
  if (!p || !p.inAcademy) throw new Error('Atleta não está na base.');
  delete state.players[playerId];
  const idx = state.youth.prospects.indexOf(playerId);
  if (idx >= 0) state.youth.prospects.splice(idx, 1);
  return true;
}

/** Jogadores da base já promovidos (para conquistas). */
export function academyProsInSquad(state) {
  return squadOf(state, state.career.clubId).filter((p) => p.academyRaised || p.scoutedBy);
}

/** Rotina mensal da base: moral dos jovens e avisos de vencimento. */
export function academyGrowth(state) {
  const rng = mulberry32(hashStr(`growth_${state.season.day}`));
  for (const id of state.youth.prospects) {
    const p = state.players[id];
    if (!p) continue;
    p.moral = clamp(p.moral + (rng() < 0.5 ? 1 : 0), 1, 100);
    if (p.age >= 20) {
      // jovem de 20+ anos precisa de vaga no profissional — se não houver, sai da base
      const squad = squadOf(state, state.career.clubId);
      if (squad.length < MAX_SQUAD) {
        promoteYouth(state, id);
      } else {
        releaseYouth(state, id);
        pushNews(state, {
          title: `${p.name} deixa a categoria de base`,
          text: `Sem vaga no elenco profissional, o atleta de ${p.age} anos segue carreira em outro clube.`,
          category: 'Base',
        });
      }
    }
  }
}
