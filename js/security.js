// js/security.js — validações, proteção contra manipulação e controle de timers
import { escapeHTML, clamp, hashStr } from './utils.js';

export const MAX_MONEY = 10_000_000_000; // teto de cofre (proteção contra valores corrompidos)
export const MIN_MONEY = -2_000_000_000; // dívida máxima permitida

/** Valida e normaliza um valor monetário. Lança erro em valores inválidos. */
export function validateMoney(value, { allowNegative = false, max = MAX_MONEY } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error('Valor monetário inválido.');
  if (!allowNegative && n < 0) throw new Error('Valor não pode ser negativo.');
  if (n < MIN_MONEY || n > max) throw new Error('Valor fora dos limites permitidos.');
  return Math.round(n);
}

/** Valida se o clube pode pagar um débito sem estourar limites. */
export function validateSpend(club, amount) {
  const fee = validateMoney(amount);
  if (fee > club.budget + club.credit) {
    throw new Error('Saldo insuficiente para esta operação.');
  }
  return fee;
}

/**
 * Valida uma transferência completa: propriedade do jogador, clube de origem,
 * clube de destino, saldo e regras da janela de transferências.
 */
export function validateTransfer(state, { playerId, fromClubId, toClubId, fee }) {
  if (!state || !state.players) throw new Error('Estado do jogo inválido.');
  const player = state.players[playerId];
  if (!player) throw new Error('Jogador inexistente.');
  if (player.clubId !== fromClubId) throw new Error('O clube de origem não é o proprietário do atleta.');
  const to = state.clubs[toClubId];
  if (!to) throw new Error('Clube de destino inexistente.');
  const feeN = validateMoney(fee);
  if (toClubId !== fromClubId && feeN > 0) {
    if (to.budget < feeN) throw new Error('O clube de destino não possui saldo para a proposta.');
  }
  if (state.season && state.season.windowOpen === false && toClubId !== fromClubId) {
    throw new Error('A janela de transferências está fechada.');
  }
  if (state.settings?.hardcore && state.career?.clubId === toClubId && feeN > to.budget) {
    throw new Error('Orçamento de transferências excedido.');
  }
  return { player, fee: feeN };
}

/** Valida propriedade de item de mercado (cartas/moedas). */
export function validatePurchase(account, cost, { min = 0 } = {}) {
  if (!account || typeof account.coins !== 'number') throw new Error('Conta inválida.');
  const c = validateMoney(cost);
  if (c < min) throw new Error('Custo inválido.');
  if (account.coins < c) throw new Error('Moedas insuficientes.');
  return c;
}

/**
 * Valida mensagem recebida via P2P antes de aplicar.
 * Regra: nunca confiar no navegador do adversário — só dados de simulação
 * determinística declarativos são aceitos, jamais saldo/propriedade.
 */
export function validateP2PMessage(msg) {
  if (!msg || typeof msg !== 'object') return { ok: false, error: 'Mensagem vazia.' };
  const types = ['hello', 'challenge', 'lineup', 'seed-sync', 'match-result', 'chat', 'bye'];
  if (!types.includes(msg.type)) return { ok: false, error: 'Tipo de mensagem desconhecido.' };
  if (typeof msg.from !== 'string' || msg.from.length > 64) return { ok: false, error: 'Remetente inválido.' };
  if (msg.type === 'seed-sync' || msg.type === 'challenge') {
    if (!Number.isInteger(msg.seed) || msg.seed < 0) return { ok: false, error: 'Seed inválida.' };
  }
  if (msg.type === 'match-result' && !msg.result) return { ok: false, error: 'Resultado ausente.' };
  if (msg.payload && typeof msg.payload === 'object') {
    const keys = Object.keys(msg.payload);
    if (keys.length > 64) return { ok: false, error: 'Payload muito grande.' };
  }
  return { ok: true, msg: sanitizeP2P(msg) };
}

function sanitizeP2P(msg) {
  const out = { type: msg.type, from: String(msg.from).slice(0, 64) };
  if (msg.seed !== undefined) out.seed = msg.seed;
  if (msg.payload && typeof msg.payload === 'object') {
    out.payload = JSON.parse(JSON.stringify(msg.payload));
    if (typeof out.payload.lineupNames === 'array') {
      out.payload.lineupNames = out.payload.lineupNames.slice(0, 25).map((s) => escapeHTML(String(s)).slice(0, 80));
    }
  }
  if (msg.result !== undefined) out.result = JSON.parse(JSON.stringify(msg.result));
  if (msg.text !== undefined) out.text = escapeHTML(String(msg.text)).slice(0, 500);
  return out;
}

/** Sanitiza string de usuário (nomes de clube, treinador, etc.). */
export function sanitizeUserString(value, max = 40) {
  return String(value ?? '')
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, max);
}

/** IDs seguros: apenas [a-z0-9_-]. */
export function isValidId(id) {
  return typeof id === 'string' && /^[a-z0-9_-]{1,64}$/i.test(id);
}

/** Registro central de timers — evita loops órfãos entre telas. */
class TimerRegistry {
  constructor() { this._timers = new Set(); this._intervals = new Set(); }
  setTimeout(fn, ms) {
    const id = setTimeout(() => { this._timers.delete(id); fn(); }, ms);
    this._timers.add(id);
    return id;
  }
  clearTimeout(id) { clearTimeout(id); this._timers.delete(id); }
  setInterval(fn, ms) {
    const id = setInterval(fn, ms);
    this._intervals.add(id);
    return id;
  }
  clearInterval(id) { clearInterval(id); this._intervals.delete(id); }
  clearAll() {
    for (const id of this._timers) clearTimeout(id);
    for (const id of this._intervals) clearInterval(id);
    this._timers.clear(); this._intervals.clear();
  }
}
export const timers = new TimerRegistry();

/** Tratamento de erros global para botões da UI. */
export function guard(fn) {
  return async function guarded(...args) {
    try {
      return await fn.apply(this, args);
    } catch (err) {
      console.error('[FOOTBALL LEGACY]', err);
      if (window && window.FL && window.FL.toast) {
        window.FL.toast(err.message || 'Ocorreu um erro.', 'error');
      }
      return undefined;
    }
  };
}

/** Assinatura de integridade simples para salvamentos (deteção de adulteração básica). */
export function stateChecksum(obj) {
  const json = JSON.stringify(obj);
  return hashStr(json).toString(36);
}

export function verifyChecksum(obj, expected) {
  if (!expected) return true;
  return stateChecksum(obj) === expected;
}

export { escapeHTML, clamp };
