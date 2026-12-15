// js/staff.js — comissão técnica: contratação, qualidade e efeitos
import { mulberry32, hashStr, randInt, clamp } from './utils.js';
import { adjustBudget, staffQuality, hireStaff as hireBase, fireStaff as fireBase } from './finances.js';
import { pushNews } from './news.js';

export const STAFF_ROLES = [
  { role: 'Preparador físico', effect: 'Reduz fadiga e lesões do elenco', baseWage: 6_500 },
  { role: 'Treinador de goleiros', effect: 'Melhora goleiros em treino e defesas', baseWage: 5_200 },
  { role: 'Analista tático', effect: 'Acelera o entrosamento tático', baseWage: 5_800 },
  { role: 'Olheiro', effect: 'Melhora descobertas na base', baseWage: 4_500 },
  { role: 'Médico', effect: 'Reduz tempo de recuperação de lesões', baseWage: 6_000 },
  { role: 'Auxiliar técnico', effect: 'Bônus de treino coletivo', baseWage: 4_800 },
];

const FIRST = ['Antônio', 'Bernardo', 'Caio', 'Dener', 'Elias', 'Fábio', 'Gilberto', 'Hélder', 'Ivo', 'Josenir'];
const LAST = ['Aguiar', 'Bertolo', 'Cortez', 'Duailibe', 'Feres', 'Gripp', 'Junges', 'Klann', 'Lourenço', 'Marnitz'];

export function hireStaff(state, roleId) {
  const def = STAFF_ROLES.find((r) => r.role === roleId);
  if (!def) throw new Error('Cargo inexistente.');
  if ((state.staff || []).some((s) => s.role === roleId)) throw new Error('Você já contratou esse profissional.');
  const rng = mulberry32(hashStr(`staff_${roleId}_${state.season.day}`));
  const level = clamp(randInt(rng, 1, 5), 1, 5);
  const wage = Math.round(def.baseWage * (0.7 + level * 0.14));
  const fee = wage * 6;
  hireBase(state, {
    id: `stf_${roleId.slice(0, 3)}_${Math.floor(rng() * 10000)}`,
    role: roleId,
    name: `${FIRST[Math.floor(rng() * FIRST.length)]} ${LAST[Math.floor(rng() * LAST.length)]}`,
    level,
    wage,
    signingFee: fee,
    effect: def.effect,
  });
  pushNews(state, {
    title: `${roleId} contratado: ${state.staff[state.staff.length - 1].name} (${level}★)`,
    text: def.effect,
    category: 'Diretoria',
  });
  return state.staff[state.staff.length - 1];
}

export function fireStaff(state, staffId) {
  return fireBase(state, staffId);
}

export function getStaff(state, role) {
  return (state.staff || []).find((s) => s.role === role) || null;
}

/** Qualidade agregada (0.5 sem staff, até ~1.5 com 5★). */
export function qualityOf(state, role) {
  const s = getStaff(state, role);
  return s ? 0.7 + s.level * 0.16 : 0.6;
}

export function staffSummary(state) {
  return STAFF_ROLES.map((r) => {
    const s = getStaff(state, r.role);
    return { ...r, hired: !!s, staff: s, cost: s ? s.wage : 0 };
  });
}

export { staffQuality };
