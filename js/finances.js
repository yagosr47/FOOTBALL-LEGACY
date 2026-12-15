// js/finances.js — receitas, despesas, fluxo de caixa, patrocínios, dívidas
import { clamp, formatMoney } from './utils.js';
import { squadOf } from './players.js';
import { pushNews } from './news.js';
import { validateMoney, validateSpend } from './security.js';

export function clubFinanceView(state, clubId) {
  const club = state.clubs[clubId];
  const squad = squadOf(state, clubId);
  const wageSpend = squad.reduce((s, p) => s + (p.wage || 0), 0) * 4; // mensal
  const staffSpend = (state.staff || []).reduce((s, st) => s + (st.wage || 0), 0);
  return {
    balance: club.budget,
    credit: club.credit || 0,
    wageSpend,
    wageBudget: club.wageBudget || 1,
    staffSpend,
    squadSize: squad.length,
    wageRatio: (wageSpend + staffSpend) / Math.max(1, club.wageBudget || 1),
    ledger: state.ledger?.[clubId] || [],
  };
}

export function recordLedger(state, clubId, { label, amount, type }) {
  if (!state.ledger) state.ledger = {};
  if (!state.ledger[clubId]) state.ledger[clubId] = [];
  const entry = { day: state.season?.day ?? 0, label: String(label).slice(0, 80), amount: Math.round(amount), type };
  state.ledger[clubId].unshift(entry);
  if (state.ledger[clubId].length > 200) state.ledger[clubId].length = 200;
}

/** Crédita/débita no caixa do clube com validação. */
export function adjustBudget(state, clubId, amount, label, type = 'outro') {
  const club = state.clubs[clubId];
  if (!club) throw new Error('Clube inexistente.');
  const v = validateMoney(amount, { allowNegative: true });
  club.budget = validateMoney(club.budget + v, { allowNegative: true, max: 10_000_000_000 });
  recordLedger(state, clubId, { label, amount: v, type });
  return club.budget;
}

// ---------------------------------------------------------------------------
// Receitas recorrentes
// ---------------------------------------------------------------------------
/** Receita de bilheteria nos jogos em casa do usuário. */
export function matchdayIncome(state, attendance, ticketPrice) {
  const club = state.clubs[state.career.clubId];
  const income = Math.round(attendance * (ticketPrice ?? 30) * 0.82); // 18% de taxas
  adjustBudget(state, club.id, income, 'Bilheteria', 'entrada');
  return income;
}

export function weeklyFinances(state) {
  const clubId = state.career.clubId;
  const club = state.clubs[clubId];
  const squad = squadOf(state, clubId);
  const wages = squad.reduce((s, p) => s + (p.wage || 0), 0);
  const staffWages = (state.staff || []).reduce((s, st) => s + (st.wage || 0), 0);
  const total = wages + staffWages;
  adjustBudget(state, clubId, -total, 'Folha salarial semanal', 'salario');
  club.wageSpend = wages;

  // Manutenção do estádio (semanal)
  const maintenance = Math.round(club.stadium.capacity * 0.06);
  adjustBudget(state, clubId, -maintenance, 'Manutenção do estádio', 'estadio');

  // Crédito automático se caixa negativo (juros)
  if (club.budget < 0) {
    club.credit = (club.credit || 0) + Math.round(Math.abs(club.budget) * 0.002);
    pushNews(state, {
      title: 'Clube recorre ao crédito bancário',
      text: `Caixa negativo em ${formatMoney(club.budget)}. Juros de 0,2% ao dia estão sendo aplicados.`,
      category: 'Finanças', importance: 2,
    });
  }
  return { wages, staffWages, maintenance };
}

export function monthlyFinances(state) {
  const clubId = state.career.clubId;
  const club = state.clubs[clubId];
  // Patrocínio
  const sponsor = Math.round((60_000 + club.reputation * 14_000) * (0.9 + Math.random() * 0.2));
  adjustBudget(state, clubId, sponsor, 'Patrocínio mensal', 'patrocinio');
  // Direitos de transmissão
  const tv = Math.round((club.division === 1 ? 400_000 : 120_000) + club.reputation * 4_000);
  adjustBudget(state, clubId, tv, 'Direitos de transmissão', 'tv');
  // Sócios/torcedores
  const members = Math.round(club.stadium.capacity * 0.18 * (club.fans.satisfaction / 70));
  adjustBudget(state, clubId, members, 'Sócios-torcedores', 'membros');
  // Saneamento da dívida
  if (club.budget > 0 && club.credit > 0) {
    const pay = Math.min(club.credit, Math.round(club.budget * 0.2));
    adjustBudget(state, clubId, -pay, 'Pagamento de dívida', 'divida');
    club.credit -= pay;
  }
  return { sponsor, tv, members };
}

/** Premiação por campanha (chamada no fim da temporada). */
export function seasonPrizes(state, { leaguePos, division, cupRound, wonSuper, continentalRound, promoted }) {
  const clubId = state.career.clubId;
  let total = 0;
  const items = [];
  const add = (label, v) => { total += v; items.push({ label, v }); };

  add('Premiação da liga', prizeForPosition(leaguePos, division));
  if (cupRound > 0) add('Premiação da copa', cupMoney(cupRound));
  if (wonSuper) add('Supercopa', 1_200_000);
  if (continentalRound > 0) add('Continental', continentalMoney(continentalRound));
  if (promoted) add('Bônus de acesso', 3_000_000);

  for (const it of items) adjustBudget(state, clubId, it.v, it.label, 'premiacao');
  return { total, items };
}

function prizeForPosition(pos, division) {
  if (division === 1) {
    const t = [8_000_000, 6_500_000, 5_200_000, 4_300_000, 3_600_000, 3_000_000, 2_600_000, 2_300_000, 2_000_000, 1_800_000, 1_600_000, 1_400_000];
    return t[Math.min((pos || 12) - 1, t.length - 1)];
  }
  return Math.max(400_000, 1_500_000 - (pos || 10) * 90_000);
}

function cupMoney(round) {
  const t = { 1: 500_000, 2: 900_000, 3: 1_800_000, 4: 3_500_000, 5: 7_000_000 };
  return t[round] || 300_000;
}

function continentalMoney(round) {
  const t = { 1: 1_500_000, 2: 3_000_000, 3: 6_000_000, 4: 12_000_000, 5: 25_000_000 };
  return t[round] || 1_000_000;
}

/** Compra com validação de saldo. */
export function payForPlayer(state, buyerClubId, fee) {
  const club = state.clubs[buyerClubId];
  validateSpend(club, fee);
  adjustBudget(state, buyerClubId, -fee, 'Transferência (compra)', 'transferencia');
}

export function receiveForPlayer(state, sellerClubId, fee) {
  adjustBudget(state, sellerClubId, fee, 'Transferência (venda)', 'transferencia');
}

/** Projeção de folha vs orçamento (para metas). */
export function wageHealth(state, clubId) {
  const v = clubFinanceView(state, clubId);
  return {
    ok: v.wageRatio <= 1,
    ratio: v.wageRatio,
    label: v.wageRatio <= 0.85 ? 'Confortável' : v.wageRatio <= 1 ? 'No limite' : 'Estourado',
  };
}

/** Compra de staff. */
export function hireStaff(state, staffDef) {
  const clubId = state.career.clubId;
  const club = state.clubs[clubId];
  const fee = validateMoney(staffDef.signingFee || 0);
  if (fee > club.budget) throw new Error('Saldo insuficiente para contratar o profissional.');
  adjustBudget(state, clubId, -fee, `Contratação: ${staffDef.role}`, 'staff');
  if (!state.staff) state.staff = [];
  state.staff.push(staffDef);
  return true;
}

export function fireStaff(state, staffId) {
  const idx = (state.staff || []).findIndex((s) => s.id === staffId);
  if (idx < 0) throw new Error('Profissional não encontrado.');
  const [s] = state.staff.splice(idx, 1);
  const fee = Math.round(s.wage * 2);
  adjustBudget(state, state.career.clubId, -fee, `Rescisão: ${s.role}`, 'staff');
  return true;
}

export function staffQuality(state, role) {
  const s = (state.staff || []).find((x) => x.role === role);
  return s ? s.level : 0.6; // sem contratação: qualidade básica
}
