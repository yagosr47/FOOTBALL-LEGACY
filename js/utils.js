// js/utils.js — utilitários gerais: RNG determinístico, formatação, escape, ids

/** PRNG mulberry32 — determinístico, usado em simulações e P2P. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash simples e estável de string para número (seed). */
export function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Combina várias seeds em uma. */
export function combineSeeds(...seeds) {
  let h = 0x9E3779B9 >>> 0;
  for (const s of seeds) {
    h ^= (s >>> 0) + 0x9E3779B9;
    h = Math.imul(h, 0x85EBCA6B) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h >>> 0;
}

let _uidCounter = 0;
/** ID único local (não criptográfico). */
export function uid(prefix = 'id') {
  _uidCounter = (_uidCounter + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}_${_uidCounter.toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
}

export function clamp(v, min, max) {
  v = Number(v);
  if (Number.isNaN(v)) return min;
  return Math.min(max, Math.max(min, v));
}

/** clampAttr: limita atributos de jogador a uma faixa segura (0..99 por padrão). */
export function clampAttr(v, min = 0, max = 99) {
  return clamp(Math.round(v), min, max);
}

/** Escapa HTML para qualquer texto exibido na UI (XSS). */
export function escapeHTML(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escapa valor para atributo HTML (remove quebras e aspas perigosas). */
export function attr(value) {
  return escapeHTML(value).replace(/[\r\n]+/g, ' ');
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

export function shuffle(rng, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function chance(rng, p) {
  return rng() < p;
}

export function lerp(a, b, t) {
  return a + (b - a) * clamp(t, 0, 1);
}

export function avg(arr) {
  if (!arr.length) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

export function sum(arr) {
  return arr.reduce((s, v) => s + v, 0);
}

/** Formata dinheiro compacto. */
export function formatMoney(v, currency = '€') {
  const n = Number(v) || 0;
  const abs = Math.abs(n);
  let s;
  if (abs >= 1e9) s = (abs / 1e9).toFixed(2) + 'B';
  else if (abs >= 1e6) s = (abs / 1e6).toFixed(2) + 'M';
  else if (abs >= 1e3) s = (abs / 1e3).toFixed(1) + 'K';
  else s = Math.round(abs).toString();
  return (n < 0 ? '-' : '') + currency + s;
}

export function formatMoneyFull(v, currency = '€') {
  const n = Math.round(Number(v) || 0);
  const sign = n < 0 ? '-' : '';
  return sign + currency + Math.abs(n).toLocaleString('en-US');
}

export function formatDate(day) {
  // dia 0 = 1 de julho de 2026 (pré-temporada da temporada 2026/27)
  const base = new Date(Date.UTC(2026, 6, 1));
  const d = new Date(base.getTime() + day * 86400000);
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

export function dayOfWeek(day) {
  const names = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
  return names[((day % 7) + 7) % 7];
}

export function ordinal(n) {
  const s = ['º', 'º', 'º'];
  return `${n}${s[0] || 'º'}`;
}

export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * RNG serializável persistido no estado (mulberry32 com estado mutável).
 * Permite aleatoriedade determinística e salvas consistentes.
 */
export function srRand(state) {
  let a = ((state.randState || 12345) >>> 0) + 0x6D2B79F5 | 0;
  state.randState = a >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function srRandInt(state, min, max) {
  return Math.floor(srRand(state) * (max - min + 1)) + min;
}

export function srPick(state, arr) {
  return arr[Math.floor(srRand(state) * arr.length) % arr.length];
}

export function titleCase(str) {
  return String(str).replace(/\w\S*/g, (t) => t[0].toUpperCase() + t.slice(1).toLowerCase());
}

/** Gera um número decimal com uma casa fixa (para exibição). */
export function round1(v) {
  return Math.round(v * 10) / 10;
}

export function round2(v) {
  return Math.round(v * 100) / 100;
}
