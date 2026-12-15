// js/transfers.js — mercado: compra, venda, empréstimos, contratos, propostas da IA
import { mulberry32, hashStr, clamp, formatMoney, randInt } from './utils.js';
import { squadOf, marketValue, recordTransfer, refreshDerived } from './players.js';
import { validateTransfer, validateMoney } from './security.js';
import { adjustBudget, payForPlayer, receiveForPlayer } from './finances.js';
import { pushNews, NewsKit } from './news.js';
import { checkAchievements } from './achievements.js';

const MAX_SQUAD = 25;
const MIN_SQUAD = 14;

export function windowOpen(state) {
  return state.season?.windowOpen !== false;
}

/** Valor pedido pelo clube vendedor (com margem de negociação). */
export function askingPrice(state, player, buyerClubId) {
  const seller = player.clubId ? state.clubs[player.clubId] : null;
  const base = player.value;
  const sellerReluctance = seller && seller.id === state.career?.clubId ? 1 : 1.05 + (player.overall >= 78 ? 0.25 : 0);
  const buyerRep = state.clubs[buyerClubId]?.reputation || 50;
  const sellerRep = seller?.reputation || 50;
  const repGap = 1 + clamp((buyerRep - sellerRep) / 160, -0.15, 0.3);
  const potBonus = player.age <= 22 ? 1.15 : 1;
  return Math.round(base * sellerReluctance * repGap * potBonus / 100_000) * 100_000;
}

/** Realiza a transferência entre clubes (validação total). */
export function executeTransfer(state, { playerId, fromClubId, toClubId, fee }) {
  const { player, fee: f } = validateTransfer(state, { playerId, fromClubId, toClubId, fee });
  if (player.clubId !== fromClubId) throw new Error('Propriedade inválida do atleta.');
  if (toClubId !== fromClubId) {
    const toSquad = squadOf(state, toClubId).length;
    if (toSquad >= MAX_SQUAD) throw new Error(`Elenco completo (máx. ${MAX_SQUAD}).`);
    const fromSquad = squadOf(state, fromClubId).length;
    if (fromClubId !== null && fromSquad - 1 < MIN_SQUAD && fromClubId === state.career?.clubId) {
      throw new Error(`Elenco mínimo de ${MIN_SQUAD} jogadores.`);
    }
    if (f > 0) {
      const buyer = state.clubs[toClubId];
      if (!buyer) throw new Error('Comprador inexistente.');
      if (buyer.budget < f) throw new Error('Saldo insuficiente no clube comprador.');
    }
    if (fromClubId) {
      if (f > 0) receiveForPlayer(state, fromClubId, f);
      if (f > 0) payForPlayer(state, toClubId, f);
      else if (f === 0) adjustBudget(state, toClubId, 0, 'Transferência gratuita', 'transferencia');
    }
    const sellerName = fromClubId ? state.clubs[fromClubId].name : 'Sem clube';
    recordTransfer(player, sellerName, state.clubs[toClubId].name);
    player.clubId = toClubId;
    player.contract = {
      years: player.age <= 21 ? 4 : 3,
      wage: player.wage || Math.max(800, Math.round(player.value * 0.012 / 100) * 100),
      releaseClause: 0,
    };
    refreshDerived(player);
    player.moral = clamp(player.moral + 8, 1, 100);

    if (state.career && (toClubId === state.career.clubId || fromClubId === state.career.clubId)) {
      if (toClubId === state.career.clubId) {
        NewsKit.transferIn(state, player, sellerName, formatMoney(f));
        checkAchievements(state, { type: 'signing', overall: player.overall });
      } else {
        NewsKit.transferOut(state, player, state.clubs[toClubId].name, formatMoney(f));
        checkAchievements(state, { type: 'big-sale', fee: f });
      }
      if (fromClubId === state.career.clubId) {
        const squad = squadOf(state, state.career.clubId);
        if (squad.length < MIN_SQUAD) {
          pushNews(state, { title: 'Atenção: elenco abaixo do mínimo', text: `Restam ${squad.length} jogadores profissionais.`, category: 'Diretoria', importance: 3 });
        }
      }
    }
    return player;
  }
  return player;
}

/** Proposta do usuário a um clube da IA (ou a clube controlado por IA para comprar de você). */
export function makeOffer(state, playerId, offer) {
  const player = state.players[playerId];
  if (!player) throw new Error('Jogador inexistente.');
  if (!windowOpen(state)) throw new Error('A janela de transferências está fechada.');
  const buyerId = state.career.clubId;
  if (player.clubId === buyerId) throw new Error('Este jogador já é seu.');
  const ask = askingPrice(state, player, buyerId);

  // IA avalia a proposta
  const rng = mulberry32(hashStr(`${playerId}_${offer}_${state.season.day}`));
  const need = aiClubNeed(state, player.clubId, player.position);
  let acceptThreshold = ask;
  if (need < 0) acceptThreshold = ask * 1.2;         // clube não quer vender
  if (player.clubId === null) acceptThreshold = 0;   // livre no mercado
  if (player.contract.years <= 1) acceptThreshold *= 0.85;
  const willingness = 0.92 + rng() * 0.16;
  const finalThreshold = Math.round(acceptThreshold * willingness);

  if (offer >= finalThreshold) {
    executeTransfer(state, { playerId, fromClubId: player.clubId, toClubId: buyerId, fee: Math.min(offer, state.clubs[buyerId].budget) });
    return { accepted: true, fee: Math.min(offer, state.clubs[buyerId].budget), finalThreshold };
  }
  return { accepted: false, counter: finalThreshold, ask: finalThreshold };
}

function aiClubNeed(state, clubId, position) {
  if (!clubId) return 1;
  const squad = squadOf(state, clubId);
  const same = squad.filter((p) => p.position === position).length;
  if (squad.length < 16) return 1;
  if (same <= (position === 'GK' ? 1 : 2)) return 0.5;
  if (same >= 4) return -0.5;
  return 0;
}

/** Renovação de contrato. */
export function renewContract(state, playerId) {
  const player = state.players[playerId];
  if (!player || player.clubId !== state.career.clubId) throw new Error('Jogador não é seu.');
  const fee = Math.round(player.value * 0.03);
  const club = state.clubs[state.career.clubId];
  if (fee > club.budget) throw new Error('Sem saldo para a renovação (taxa de renovação).');
  adjustBudget(state, state.career.clubId, -fee, `Renovação: ${player.name}`, 'contrato');
  player.contract.years = player.age >= 32 ? 1 : 3;
  player.wage = Math.round(player.wage * 1.15 / 100) * 100;
  player.moral = clamp(player.moral + 10, 1, 100);
  refreshDerived(player);
  pushNews(state, { title: `${player.name} renova com o clube`, text: `Acordo de ${player.contract.years} ano(s) assinado.`, category: 'Elenco' });
  return true;
}

/** Proposta de clube da IA para contratar seu jogador (retorna oferta para o usuário responder). */
export function generateIncomingOffer(state) {
  if (!windowOpen(state)) return null;
  const userClub = state.career.clubId;
  const squad = squadOf(state, userClub).filter((p) => p.age >= 18);
  if (!squad.length) return null;
  const rng = mulberry32(hashStr(`offer_${state.season.day}_${state.season.year}`));
  const target = squad[Math.floor(rng() * squad.length)];
  if (rng() > 0.45) return null; // nem todo dia há proposta

  const buyerCandidates = Object.values(state.clubs).filter((c) => c.id !== userClub && c.division >= 1);
  const buyer = buyerCandidates[Math.floor(rng() * buyerCandidates.length)];
  if (!buyer || buyer.budget < target.value * 0.6) return null;

  const interest = 0.85 + rng() * 0.55;
  const fee = Math.round(target.value * interest / 100_000) * 100_000;
  if (fee > buyer.budget) return null;
  // jogadores muito importantes têm menos chance de sair em proposta "normal"
  const starFactor = target.overall >= 78 ? 0.5 : 1;
  if (rng() > 0.6 * starFactor) return null;

  return {
    id: `off_${state.season.day}_${target.id}`,
    playerId: target.id,
    fromClubId: buyer.id,
    fee,
    day: state.season.day,
  };
}

export function respondToOffer(state, offer, accept) {
  if (!offer) throw new Error('Oferta inválida.');
  const player = state.players[offer.playerId];
  if (!player || player.clubId !== state.career.clubId) throw new Error('Oferta expirada.');
  if (!accept) {
    player.moral = clamp(player.moral + (player.desiresTransfer ? -6 : 1), 1, 100);
    pushNews(state, { title: `Proposta de ${state.clubs[offer.fromClubId].name} por ${player.name} recusada`, text: `O clube recusou ${formatMoney(offer.fee)}.`, category: 'Transferências' });
    return false;
  }
  const squad = squadOf(state, state.career.clubId);
  if (squad.length - 1 < MIN_SQUAD) throw new Error(`Elenco não pode ficar abaixo de ${MIN_SQUAD} jogadores.`);
  executeTransfer(state, { playerId: player.id, fromClubId: state.career.clubId, toClubId: offer.fromClubId, fee: offer.fee });
  return true;
}

/** Empréstimo do seu jogador para clube da IA. */
export function loanOut(state, playerId, toClubId) {
  const player = state.players[playerId];
  if (!player || player.clubId !== state.career.clubId) throw new Error('Jogador não é seu.');
  const to = state.clubs[toClubId];
  if (!to) throw new Error('Clube destino inválido.');
  const fee = Math.round(player.value * 0.08);
  player.loan = { to: toClubId, untilSeason: state.season.year + 1, wageShare: 0.5 };
  player.clubId = toClubId;
  adjustBudget(state, state.career.clubId, fee, `Empréstimo: ${player.name}`, 'transferencia');
  pushNews(state, { title: `${player.name} emprestado ao ${to.name}`, text: `Empréstimo de 1 temporada com direito a retorno.`, category: 'Transferências' });
  return fee;
}

export function recallLoan(state, playerId) {
  const player = state.players[playerId];
  if (!player || !player.loan) throw new Error('Este jogador não está emprestado.');
  player.clubId = state.career.clubId;
  player.loan = null;
  refreshDerived(player);
  return true;
}

// ---------------------------------------------------------------------------
// Atividade da IA (compra e venda entre clubes controlados pela IA)
// ---------------------------------------------------------------------------
export function aiTransferActivity(state) {
  if (!windowOpen(state)) return 0;
  const rng = mulberry32(hashStr(`ai_${state.season.day}_${state.season.year}`));
  const clubs = Object.values(state.clubs);
  let deals = 0;

  for (let i = 0; i < 3; i++) {
    if (rng() > 0.55) continue;
    const buyer = clubs[Math.floor(rng() * clubs.length)];
    if (!buyer || buyer.budget < 1_000_000) continue;
    if (buyer.id === state.career?.clubId) continue; // compra do usuário é interativa

    // alvo: jovem promissor ou estrela acessível
    const pool = Object.values(state.players).filter((p) =>
      p.clubId && p.clubId !== buyer.id &&
      p.age <= 30 && p.overall >= 55 &&
      Math.abs((state.clubs[p.clubId]?.division || 3) - buyer.division) <= 1
    );
    if (!pool.length) continue;
    const target = pool[Math.floor(rng() * pool.length)];
    const ask = askingPrice(state, target, buyer.id);
    const offer = Math.round(ask * (0.9 + rng() * 0.35) / 100_000) * 100_000;
    const sellerBudget = state.clubs[target.clubId];
    if (!sellerBudget) continue;

    // vendedor aceita se o preço for bom e ele tiver substituto
    const sellerSquad = squadOf(state, target.clubId);
    const samePos = sellerSquad.filter((p) => p.position === target.position && p.id !== target.id).length;
    const minKeep = target.position === 'GK' ? 2 : 3;
    const reluctant = samePos < minKeep || target.overall >= 76;
    const acceptAt = ask * (reluctant ? 1.35 : 0.95);
    if (offer >= acceptAt && buyer.budget >= offer && sellerSquad.length > MIN_SQUAD) {
      try {
        const beforeSeller = target.clubId;
        executeTransfer(state, { playerId: target.id, fromClubId: beforeSeller, toClubId: buyer.id, fee: offer });
        deals++;
        if (rng() < 0.3 || target.overall >= 76) {
          pushNews(state, {
            title: `${buyer.name} contrata ${target.name} por ${formatMoney(offer)}`,
            text: `${target.name}, ${target.age} anos, deixa ${state.clubs[beforeSeller]?.name || 'o clube'} para reforçar o ${buyer.name}.`,
            category: 'Transferências', importance: target.overall >= 76 ? 2 : 1,
          });
        }
      } catch { /* operação inválida: ignora */ }
    } else if (rng() < 0.2) {
      // venda de estrela insatisfeita — troca de elenco da IA
      const sellPool = sellerSquad.filter((p) => p.age >= 29 && p.overall >= 70);
      if (sellPool.length > 4) {
        const star = sellPool[Math.floor(rng() * sellPool.length)];
        const buyers = clubs.filter((c) => c.id !== star.clubId && c.budget > star.value);
        if (buyers.length) {
          const b2 = buyers[Math.floor(rng() * buyers.length)];
          const fee2 = Math.round(star.value * (1 + rng() * 0.3) / 100_000) * 100_000;
          try {
            executeTransfer(state, { playerId: star.id, fromClubId: star.clubId, toClubId: b2.id, fee: Math.min(fee2, b2.budget) });
            deals++;
            if (star.overall >= 74) {
              pushNews(state, {
                title: `Bombástico: ${star.name} deixa ${state.clubs[star.clubId]?.name} pelo ${b2.name}`,
                text: `Valor da negociação: ${formatMoney(fee2)}.`,
                category: 'Transferências', importance: 2,
              });
            }
          } catch { /* ok */ }
        }
      }
    }
  }

  // Livres no mercado podem assinar
  if (rng() < 0.3) {
    const frees = Object.values(state.players).filter((p) => !p.clubId && p.overall >= 45);
    if (frees.length) {
      const p = frees[Math.floor(rng() * frees.length)];
      const suitors = clubs.filter((c) => squadOf(state, c.id).length < 20);
      if (suitors.length) {
        const c = suitors[Math.floor(rng() * suitors.length)];
        try {
          executeTransfer(state, { playerId: p.id, fromClubId: null, toClubId: c.id, fee: 0 });
          deals++;
        } catch { /* ok */ }
      }
    }
  }
  return deals;
}

/** Jogadores descontentes podem pedir transferência. */
export function updatePlayerDesires(state) {
  const rng = mulberry32(hashStr(`desire_${state.season.day}`));
  for (const p of squadOf(state, state.career?.clubId || '')) {
    if (p.moral < 35 && rng() < 0.12) {
      p.desiresTransfer = true;
      pushNews(state, {
        title: `${p.name} pede ao clube para sair`,
        text: `Insatisfeito com a situação, o atleta manifestou desejo de negociar sua saída.`,
        category: 'Elenco', importance: 2,
      });
    } else if (p.moral > 60 && rng() < 0.2) {
      p.desiresTransfer = false;
    }
  }
}

/**
 * Vende um jogador seu para um clube da IA no valor pedido.
 * O comprador precisa de orçamento e da posição; janela aberta; elenco mínimo.
 */
export function sellToAI(state, playerId, requestedFee) {
  const player = state.players[playerId];
  if (!player || player.clubId !== state.career.clubId) throw new Error('Jogador não é seu.');
  if (!windowOpen(state)) throw new Error('A janela de transferências está fechada.');
  const squad = squadOf(state, state.career.clubId);
  if (squad.length - 1 < MIN_SQUAD) throw new Error(`Elenco não pode ficar abaixo de ${MIN_SQUAD} jogadores.`);
  const fee = validateMoney(requestedFee);
  if (fee < player.value * 0.5) throw new Error('Proposta muito abaixo do valor de mercado.');

  const rng = mulberry32(hashStr(`sell_${playerId}_${state.season.day}_${fee}`));
  const suitors = Object.values(state.clubs).filter((c) =>
    c.id !== state.career.clubId &&
    c.budget >= fee &&
    squadOf(state, c.id).length < MAX_SQUAD &&
    aiClubNeed(state, c.id, player.position) > 0
  );
  if (!suitors.length) throw new Error('Nenhum clube interessado neste valor.');
  const buyer = suitors[Math.floor(rng() * suitors.length)];
  // IA barganha um pouco
  const finalFee = Math.min(buyer.budget, Math.round(fee * (0.92 + rng() * 0.14) / 100_000) * 100_000);
  if (finalFee < player.value * 0.45) throw new Error('Nenhum clube fez uma proposta aceitável.');
  executeTransfer(state, { playerId, fromClubId: state.career.clubId, toClubId: buyer.id, fee: finalFee });
  return { fee: finalFee, buyer };
}

/** Curta lista de jogadores observados (scouting). */
export function shortlist(state) {
  return (state.shortlist || []).map((id) => state.players[id]).filter(Boolean);
}
export function toggleShortlist(state, playerId) {
  if (!state.shortlist) state.shortlist = [];
  const i = state.shortlist.indexOf(playerId);
  if (i >= 0) state.shortlist.splice(i, 1);
  else state.shortlist.push(playerId);
  return i < 0;
}

export { MAX_SQUAD, MIN_SQUAD };
