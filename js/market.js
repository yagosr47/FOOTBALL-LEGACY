// js/market.js — mercado de cartas colecionáveis: pacotes, coleções, desafios, recompensas
import { mulberry32, hashStr, clamp } from './utils.js';
import { rollRarity, rarityFor, rarityName } from './playerCards.js';
import { pushNews } from './news.js';
import { checkAchievements } from './achievements.js';
import { validatePurchase } from './security.js';

export const PACK_TYPES = [
  { id: 'standard', name: 'Pacote Padrão', cost: 250, luck: 1, desc: '1 carta aleatória. Chance de Épica+.' },
  { id: 'premium', name: 'Pacote Premium', cost: 700, luck: 1.8, desc: '1 carta com sorte dobrada em raridades altas.' },
  { id: 'legend', name: 'Pacote Lenda', cost: 1500, luck: 3.2, desc: 'Focado em Épica, Lendária e Ultimate.' },
];

export const FREE_PACK_EVERY = 7; // dias entre pacotes grátis

/** Moedas ganhas por vitória/empate. */
export function awardMatchCoins(state, result) {
  const base = result === 'win' ? 90 : result === 'draw' ? 40 : 15;
  const bonus = Math.round(base * (1 + (state.cards.streak || 0) * 0.1));
  state.cards.coins += bonus;
  if (result === 'win') state.cards.streak = (state.cards.streak || 0) + 1;
  else state.cards.streak = 0;
  return bonus;
}

export function canOpenFreePack(state) {
  return state.season.day - (state.cards.lastFreeDay || -999) >= FREE_PACK_EVERY;
}

/** Abre um pacote: retorna a carta obtida. */
export function openPack(state, packId = 'standard') {
  const pack = PACK_TYPES.find((p) => p.id === packId) || PACK_TYPES[0];
  let cost = pack.cost;
  let free = false;
  if (packId === 'standard' && canOpenFreePack(state)) {
    cost = 0; free = true;
    state.cards.lastFreeDay = state.season.day;
  }
  validatePurchase(state.cards, cost);

  const rng = mulberry32(hashStr(`pack_${state.season.day}_${state.cards.packsOpened}_${state.randState}`));
  state.randState = (state.randState + 7919) >>> 0;
  const rarity = rollRarity(rng, pack.luck);

  // Escolhe um jogador compatível com a raridade
  const candidates = Object.values(state.players).filter((p) => {
    if (p.retired) return false;
    const r = rarityFor(p);
    if (rarity === 'icone') return p.overall >= 84 || p.age >= 33 && p.overall >= 78;
    if (rarity === 'ultimate') return p.overall >= 90;
    if (rarity === 'lendaria') return p.overall >= 88;
    if (rarity === 'epica') return p.overall >= 84 && p.overall <= 92;
    if (rarity === 'especial') return p.overall >= 78 && p.overall <= 88;
    if (rarity === 'ouro') return p.overall >= 72 && p.overall <= 82;
    if (rarity === 'prata') return p.overall >= 64 && p.overall <= 76;
    return p.overall < 72;
  });
  const pool = candidates.length ? candidates : Object.values(state.players);
  const player = pool[Math.floor(rng() * pool.length) % pool.length];
  if (!player) throw new Error('Banco de jogadores vazio.');

  const key = `${player.id}`;
  if (!state.cards.owned[key]) {
    state.cards.owned[key] = { playerId: player.id, rarity, count: 0, firstRarity: rarity };
  }
  const card = state.cards.owned[key];
  const isNew = card.count === 0;
  card.count += 1;
  card.rarity = card.count >= 3 ? upgradeRarity(card.firstRarity) : card.firstRarity;
  card.level = Math.min(3, Math.floor((card.count - 1) / 2) + 1);

  state.cards.packsOpened++;
  if (cost > 0) state.cards.coins -= cost;
  checkAchievements(state, { type: 'pack-opened', count: state.cards.packsOpened });

  // Coleções
  checkCollections(state);

  return { player, rarity: card.rarity, count: card.count, isNew, level: card.level, free, cost };
}

function upgradeRarity(r) {
  const order = ['bronze', 'prata', 'ouro', 'especial', 'epica', 'lendaria', 'icone', 'ultimate'];
  const i = order.indexOf(r);
  return i >= 0 && i < order.length - 1 && order[i] !== 'icone' ? order[i + 1] : r;
}

export function ownedCards(state) {
  return Object.values(state.cards.owned)
    .map((c) => ({ ...c, player: state.players[c.playerId] }))
    .filter((c) => c.player)
    .sort((a, b) => rarityWeight(b.rarity) - rarityWeight(a.rarity) || b.player.overall - a.player.overall);
}

function rarityWeight(r) {
  return { bronze: 1, prata: 2, ouro: 3, especial: 4, epica: 5, lendaria: 6, icone: 7, ultimate: 8 }[r] || 0;
}

// ---------------------------------------------------------------------------
// Coleções e desafios
// ---------------------------------------------------------------------------
export const COLLECTION_DEFS = [
  { id: 'bronze5', name: 'Fundamento Bronze', need: { rarity: 'bronze', count: 5 }, reward: 300 },
  { id: 'prata5', name: 'Prata Firme', need: { rarity: 'prata', count: 5 }, reward: 400 },
  { id: 'ouro5', name: 'Toque de Ouro', need: { rarity: 'ouro', count: 5 }, reward: 600 },
  { id: 'especial4', name: 'Especiais do Plantel', need: { rarity: 'especial', count: 4 }, reward: 700 },
  { id: 'epica3', name: 'Três Épicas', need: { rarity: 'epica', count: 3 }, reward: 900 },
  { id: 'lendaria2', name: 'Duelo de Lendas', need: { rarity: 'lendaria', count: 2 }, reward: 1200 },
  { id: 'total15', name: 'Colecionador Iniciante', need: { total: 15 }, reward: 500 },
  { id: 'total30', name: 'Colecionador Veterano', need: { total: 30 }, reward: 1200 },
];

export const CHALLENGE_DEFS = [
  { id: 'squad_ouro', name: 'Elenco de Ouro', desc: 'Tenha 11 cartas de jogadores com 74+ OVR na coleção.', reward: 1500, check: (state) => ownedCards(state).filter((c) => c.player.overall >= 74).length >= 11 },
  { id: 'clube_11', name: 'Onze de um clube', desc: 'Colete 11 cartas de jogadores do mesmo clube.', reward: 1000, check: (state) => {
    const byClub = {};
    for (const c of ownedCards(state)) { const k = c.player.clubId || 'free'; byClub[k] = (byClub[k] || 0) + 1; }
    return Object.values(byClub).some((n) => n >= 11);
  } },
  { id: 'golden_boy', name: 'Garotos de Ouro', desc: 'Tenha 5 cartas de jogadores com 21 anos ou menos.', reward: 800, check: (state) => ownedCards(state).filter((c) => c.player.age <= 21).length >= 5 },
  { id: 'top10', name: 'Elite Mundial', desc: 'Colete 3 cartas de jogadores com 86+ OVR.', reward: 2000, check: (state) => ownedCards(state).filter((c) => c.player.overall >= 86).length >= 3 },
];

function checkCollections(state) {
  const owned = ownedCards(state);
  for (const def of COLLECTION_DEFS) {
    if (state.cards.collections[def.id]) continue;
    let ok = false;
    if (def.need.rarity) ok = owned.filter((c) => c.rarity === def.need.rarity).length >= def.need.count;
    else if (def.need.total) ok = owned.length >= def.need.total;
    if (ok) {
      state.cards.collections[def.id] = true;
      state.cards.coins += def.reward;
      pushNews(state, { title: `Coleção completa: ${def.name}`, text: `Recompensa de ${def.reward} moedas recebida.`, category: 'Elenco' });
    }
  }
  for (const def of CHALLENGE_DEFS) {
    if (state.cards.challengesDone.includes(def.id)) continue;
    if (def.check(state)) {
      state.cards.challengesDone.push(def.id);
      state.cards.coins += def.reward;
      pushNews(state, { title: `Desafio cumprido: ${def.name}`, text: `+${def.reward} moedas.`, category: 'Elenco' });
    }
  }
}

/** Recompensa de troféu em moedas. */
export function awardTrophyCoins(state, trophyCount) {
  const gain = 400 * trophyCount;
  state.cards.coins += gain;
  return gain;
}

export function collectionProgress(state) {
  const owned = ownedCards(state);
  return {
    collections: COLLECTION_DEFS.map((d) => ({
      ...d,
      done: !!state.cards.collections[d.id],
      progress: d.need.rarity
        ? Math.min(d.need.count, owned.filter((c) => c.rarity === d.need.rarity).length)
        : Math.min(d.need.total, owned.length),
      total: d.need.count || d.need.total,
    })),
    challenges: CHALLENGE_DEFS.map((d) => ({ ...d, done: state.cards.challengesDone.includes(d.id) })),
  };
}
