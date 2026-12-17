// js/market.js — mercado de cartas colecionáveis: pacotes, coleções, desafios, recompensas
import { mulberry32, hashStr, clamp } from './utils.js';
import { rollRarity, rarityFor, rarityName, RARITIES } from './playerCards.js';
import { pushNews } from './news.js';
import { checkAchievements } from './achievements.js';
import { validatePurchase } from './security.js';

// Pacotes (sem pacote grátis):
// - Base: o mais barato, mas com chance bem menor de carta acima de 80 OVR
//   (luck baixa + teto suave em openPack).
// - Premium: meio-termo.
// - Lenda: bem mais caro, focado nas raridades altas.
export const PACK_TYPES = [
  { id: 'standard', name: 'Pacote Base', cost: 150, luck: 0.35, desc: 'O mais barato. Ideal pra completar a coleção — chance baixa de carta acima de 80 de overall.' },
  { id: 'premium', name: 'Pacote Premium', cost: 700, luck: 1.8, desc: 'Sorte quase dobrada nas raridades altas.' },
  { id: 'legend', name: 'Pacote Lenda', cost: 3000, luck: 3.2, desc: 'O pacote dos craques: foco total em Magia, Cristal, Elite e acima.' },
];

/** Moedas ganhas por vitória/empate. */
export function awardMatchCoins(state, result) {
  const base = result === 'win' ? 90 : result === 'draw' ? 40 : 15;
  const bonus = Math.round(base * (1 + (state.cards.streak || 0) * 0.1));
  state.cards.coins += bonus;
  if (result === 'win') state.cards.streak = (state.cards.streak || 0) + 1;
  else state.cards.streak = 0;
  return bonus;
}

/** Abre um pacote: retorna a carta obtida. Sem pacote grátis. */
export function openPack(state, packId = 'standard') {
  const pack = PACK_TYPES.find((p) => p.id === packId) || PACK_TYPES[0];
  const cost = pack.cost;
  validatePurchase(state.cards, cost);

  const rng = mulberry32(hashStr(`pack_${state.season.day}_${state.cards.packsOpened}_${state.randState}`));
  state.randState = (state.randState + 7919) >>> 0;
  const rarity = rollRarity(rng, pack.luck);

  // Escolhe um jogador compatível com a raridade
  const order = RARITIES.map((r) => r.id);
  const ri = order.indexOf(rarity);
  // Pacote Base: além da luck baixa, 90% das aberturas excluem cartas
  // acima de 80 de overall (chance reduzida, não zerada).
  const baseCap = pack.id === 'standard' && rng() < 0.9;
  const candidates = Object.values(state.players).filter((p) => {
    if (p.retired) return false;
    if (baseCap && p.overall > 80) return false;
    return Math.abs(order.indexOf(rarityFor(p)) - ri) <= 1;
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

  return { player, rarity: card.rarity, count: card.count, isNew, level: card.level, cost };
}

function upgradeRarity(r) {
  const order = RARITIES.map((x) => x.id);
  const i = order.indexOf(r);
  return i >= 0 && i < order.length - 1 ? order[i + 1] : r;
}

export function ownedCards(state) {
  return Object.values(state.cards.owned)
    .map((c) => ({ ...c, player: state.players[c.playerId] }))
    .filter((c) => c.player)
    .sort((a, b) => rarityWeight(b.rarity) - rarityWeight(a.rarity) || b.player.overall - a.player.overall);
}

function rarityWeight(r) {
  const order = RARITIES.map((x) => x.id);
  const i = order.indexOf(r);
  return i >= 0 ? i + 1 : 0;
}

// ---------------------------------------------------------------------------
// Coleções e desafios
// ---------------------------------------------------------------------------
export const COLLECTION_DEFS = [
  { id: 'bronze5', name: 'Fundamento Bronze', need: { rarity: 'bronze', count: 5 }, reward: 300 },
  { id: 'prata5', name: 'Prata Firme', need: { rarity: 'prata', count: 5 }, reward: 400 },
  { id: 'ouro5', name: 'Toque de Ouro', need: { rarity: 'ouro', count: 5 }, reward: 600 },
  { id: 'fogo4', name: 'Fogo do Plantel', need: { rarity: 'fogo', count: 4 }, reward: 700 },
  { id: 'magia3', name: 'Três Magias', need: { rarity: 'magia', count: 3 }, reward: 900 },
  { id: 'lendario2', name: 'Duelo de Lendas', need: { rarity: 'lendario', count: 2 }, reward: 1200 },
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
