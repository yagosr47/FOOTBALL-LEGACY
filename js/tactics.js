// js/tactics.js — formações, escalações, instruções individuais, modificadores táticos
import { clamp, mulberry32, hashStr } from './utils.js';
import { posGroup } from './players.js';

export const FORMATIONS = {
  '4-3-3': {
    label: '4-3-3',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'lb', pos: 'LB', x: 15, y: 72 }, { id: 'cb1', pos: 'CB', x: 37, y: 77 },
      { id: 'cb2', pos: 'CB', x: 63, y: 77 }, { id: 'rb', pos: 'RB', x: 85, y: 72 },
      { id: 'cm1', pos: 'DM', x: 50, y: 60 }, { id: 'cm2', pos: 'CM', x: 30, y: 50 },
      { id: 'cm3', pos: 'CM', x: 70, y: 50 },
      { id: 'lw', pos: 'LW', x: 16, y: 28 }, { id: 'st', pos: 'ST', x: 50, y: 20 }, { id: 'rw', pos: 'RW', x: 84, y: 28 },
    ],
  },
  '4-4-2': {
    label: '4-4-2',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'lb', pos: 'LB', x: 15, y: 72 }, { id: 'cb1', pos: 'CB', x: 37, y: 77 },
      { id: 'cb2', pos: 'CB', x: 63, y: 77 }, { id: 'rb', pos: 'RB', x: 85, y: 72 },
      { id: 'lm', pos: 'LW', x: 16, y: 48 }, { id: 'cm1', pos: 'CM', x: 38, y: 54 },
      { id: 'cm2', pos: 'CM', x: 62, y: 54 }, { id: 'rm', pos: 'RW', x: 84, y: 48 },
      { id: 'st1', pos: 'ST', x: 38, y: 22 }, { id: 'st2', pos: 'ST', x: 62, y: 22 },
    ],
  },
  '4-2-3-1': {
    label: '4-2-3-1',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'lb', pos: 'LB', x: 15, y: 72 }, { id: 'cb1', pos: 'CB', x: 37, y: 77 },
      { id: 'cb2', pos: 'CB', x: 63, y: 77 }, { id: 'rb', pos: 'RB', x: 85, y: 72 },
      { id: 'dm1', pos: 'DM', x: 38, y: 62 }, { id: 'dm2', pos: 'DM', x: 62, y: 62 },
      { id: 'lm', pos: 'LW', x: 16, y: 40 }, { id: 'am', pos: 'AM', x: 50, y: 44 },
      { id: 'rm', pos: 'RW', x: 84, y: 40 }, { id: 'st', pos: 'ST', x: 50, y: 20 },
    ],
  },
  '3-5-2': {
    label: '3-5-2',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'cb1', pos: 'CB', x: 30, y: 77 }, { id: 'cb2', pos: 'CB', x: 50, y: 79 }, { id: 'cb3', pos: 'CB', x: 70, y: 77 },
      { id: 'lwb', pos: 'LB', x: 12, y: 56 }, { id: 'cm1', pos: 'CM', x: 37, y: 56 },
      { id: 'cm2', pos: 'DM', x: 50, y: 64 }, { id: 'cm3', pos: 'CM', x: 63, y: 56 },
      { id: 'rwb', pos: 'RB', x: 88, y: 56 },
      { id: 'st1', pos: 'ST', x: 38, y: 22 }, { id: 'st2', pos: 'ST', x: 62, y: 22 },
    ],
  },
  '3-4-3': {
    label: '3-4-3',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'cb1', pos: 'CB', x: 30, y: 77 }, { id: 'cb2', pos: 'CB', x: 50, y: 79 }, { id: 'cb3', pos: 'CB', x: 70, y: 77 },
      { id: 'lm', pos: 'LW', x: 14, y: 54 }, { id: 'cm1', pos: 'CM', x: 40, y: 58 },
      { id: 'cm2', pos: 'CM', x: 60, y: 58 }, { id: 'rm', pos: 'RW', x: 86, y: 54 },
      { id: 'lw', pos: 'LW', x: 20, y: 26 }, { id: 'st', pos: 'ST', x: 50, y: 20 }, { id: 'rw', pos: 'RW', x: 80, y: 26 },
    ],
  },
  '5-3-2': {
    label: '5-3-2',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'lwb', pos: 'LB', x: 10, y: 68 }, { id: 'cb1', pos: 'CB', x: 30, y: 78 },
      { id: 'cb2', pos: 'CB', x: 50, y: 80 }, { id: 'cb3', pos: 'CB', x: 70, y: 78 },
      { id: 'rwb', pos: 'RB', x: 90, y: 68 },
      { id: 'cm1', pos: 'DM', x: 36, y: 56 }, { id: 'cm2', pos: 'CM', x: 50, y: 62 }, { id: 'cm3', pos: 'CM', x: 64, y: 56 },
      { id: 'st1', pos: 'ST', x: 38, y: 24 }, { id: 'st2', pos: 'ST', x: 62, y: 24 },
    ],
  },
  '4-1-4-1': {
    label: '4-1-4-1',
    slots: [
      { id: 'gk', pos: 'GK', x: 50, y: 90 },
      { id: 'lb', pos: 'LB', x: 15, y: 72 }, { id: 'cb1', pos: 'CB', x: 37, y: 77 },
      { id: 'cb2', pos: 'CB', x: 63, y: 77 }, { id: 'rb', pos: 'RB', x: 85, y: 72 },
      { id: 'dm', pos: 'DM', x: 50, y: 64 },
      { id: 'lm', pos: 'LW', x: 16, y: 44 }, { id: 'cm1', pos: 'CM', x: 38, y: 50 },
      { id: 'cm2', pos: 'CM', x: 62, y: 50 }, { id: 'rm', pos: 'RW', x: 84, y: 44 },
      { id: 'st', pos: 'ST', x: 50, y: 20 },
    ],
  },
};

export const MENTALITIES = ['Ofensiva', 'Equilibrada', 'Defensiva'];
export const PRESSINGS = ['Alta', 'Média', 'Baixa'];
export const LINES = ['Adiantada', 'Média', 'Baixa'];
export const TEMPOS = ['Rápido', 'Equilibrado', 'Lento'];
export const PASSING = ['Curto', 'Misto', 'Longo'];
export const TRANSITIONS = ['Contra-ataque', 'Posse de bola', 'Equilibrado'];

export const INSTRUCTIONS = ['Nenhum', 'Marcar homem', 'Cobertura lateral', 'Liberdade ofensiva', 'Recuar', 'Impulsionar', 'Tirar faltas'];

export function defaultTactics(clubId) {
  return {
    clubId,
    formation: '4-3-3',
    mentality: 'Equilibrada',
    pressing: 'Média',
    line: 'Média',
    tempo: 'Equilibrado',
    passing: 'Misto',
    transition: 'Equilibrado',
    players: {},   // slotId -> playerId
    bench: [],
    individual: {}, // playerId -> instruction
    familiarity: 60,
  };
}

/** Compatibilidade jogador↔posição (0..1). */
export function positionFit(player, slotPos) {
  if (player.position === slotPos) return 1;
  if (player.secondary?.includes(slotPos)) return 0.97;
  const g1 = posGroup(player.position), g2 = posGroup(slotPos);
  if (g1 === g2) return 0.9;
  // cruzamentos razoáveis
  const cross = {
    'CB': ['LB', 'RB', 'DM'], 'LB': ['LW', 'CM'], 'RB': ['RW', 'CM'],
    'DM': ['CB', 'CM'], 'CM': ['DM', 'AM'], 'AM': ['CM', 'LW', 'RW'],
    'LW': ['AM', 'ST'], 'RW': ['AM', 'ST'], 'ST': ['LW', 'RW', 'AM'],
    'GK': [],
  };
  if (cross[player.position]?.includes(slotPos)) return 0.82;
  return 0.7;
}

/** Pontuação de um jogador para um slot. */
export function slotScore(player, slot) {
  const fit = positionFit(player, slot.pos);
  const fatiguePenalty = (player.fatigue || 0) * 0.25 + (100 - (player.fitness || 100)) * 0.2;
  const formBonus = ((player.form || 60) - 60) * 0.12;
  return player.overall * fit - fatiguePenalty + formBonus;
}

/**
 * Monta escalação automática (11 titulares + banco) respeitando aptidão.
 */
export function autoLineup(state, tactics) {
  const formation = FORMATIONS[tactics.formation] || FORMATIONS['4-3-3'];
  const squad = Object.values(state.players).filter(
    (p) => p.clubId === tactics.clubId && !p.injury && !p.retired && !p.inAcademy &&
      !state.suspensions?.[p.id]
  );
  const used = new Set();
  const players = {};

  const slotsSorted = formation.slots.slice().sort((a, b) => {
    // GK primeiro, depois posições mais específicas
    if (a.pos === 'GK') return -1;
    if (b.pos === 'GK') return 1;
    return positionSpecificity(b.pos) - positionSpecificity(a.pos);
  });

  for (const slot of slotsSorted) {
    let best = null, bestScore = -Infinity;
    for (const p of squad) {
      if (used.has(p.id)) continue;
      const s = slotScore(p, slot);
      if (s > bestScore) { bestScore = s; best = p; }
    }
    if (best) { players[slot.id] = best.id; used.add(best.id); }
  }

  // Banco: 7 melhores restantes
  const bench = squad
    .filter((p) => !used.has(p.id))
    .sort((a, b) => slotScore(b, { pos: a.position }) - slotScore(a, { pos: b.position }))
    .slice(0, 7)
    .map((p) => p.id);

  tactics.players = players;
  tactics.bench = bench;
  return tactics;
}

function positionSpecificity(pos) {
  return { GK: 100, CB: 80, LB: 70, RB: 70, DM: 60, CM: 50, AM: 45, LW: 40, RW: 40, ST: 35 }[pos] || 30;
}

/** Valida escalação: 11 titulares, aptos, sem repetição. */
export function validateLineup(state, tactics) {
  const errors = [];
  const formation = FORMATIONS[tactics.formation];
  if (!formation) return ['Formação inválida.'];
  const seen = new Set();
  let count = 0;
  for (const slot of formation.slots) {
    const pid = tactics.players[slot.id];
    if (!pid) { errors.push(`Posição vazia: ${slot.pos}`); continue; }
    const p = state.players[pid];
    if (!p) { errors.push('Jogador inexistente na escalação.'); continue; }
    if (seen.has(pid)) errors.push(`Jogador repetido: ${p.name}`);
    seen.add(pid);
    count++;
    if (p.injury) errors.push(`${p.name} está lesionado.`);
    if (state.suspensions?.[pid]) errors.push(`${p.name} está suspenso.`);
    if (p.clubId !== tactics.clubId) errors.push(`${p.name} não pertence ao clube.`);
  }
  if (count < 11) errors.push('Escalação incompleta (mínimo 11).');
  return errors;
}

/** Força de uma linha com ajustes táticos. */
export function lineStrength(state, tactics, group) {
  const formation = FORMATIONS[tactics.formation] || FORMATIONS['4-3-3'];
  const slots = formation.slots.filter((s) => posGroup(s.pos) === (group === 'GK' ? 'GK' : group));
  let total = 0, n = 0;
  for (const s of slots) {
    const p = state.players[tactics.players[s.id]];
    if (p) { total += p.overall * positionFit(p, s.pos); n++; }
  }
  return n ? total / n : 45;
}

/**
 * Modificadores táticos aplicados pela engine de partida.
 * Retorna multiplicadores de ataque/controle/defesa + custos (fadiga).
 */
export function tacticalModifiers(tactics) {
  const m = { attack: 1, control: 1, defense: 1, fatigue: 1, pressGain: 0, risk: 0 };

  switch (tactics.mentality) {
    case 'Ofensiva': m.attack *= 1.14; m.defense *= 0.9; m.risk += 0.08; break;
    case 'Defensiva': m.attack *= 0.9; m.defense *= 1.13; m.risk -= 0.05; break;
  }
  switch (tactics.pressing) {
    case 'Alta': m.control *= 1.06; m.fatigue *= 1.16; m.pressGain += 0.05; m.risk += 0.03; break;
    case 'Baixa': m.fatigue *= 0.92; m.pressGain -= 0.03; break;
  }
  switch (tactics.line) {
    case 'Adiantada': m.defense *= 0.97; m.control *= 1.05; m.risk += 0.05; break;
    case 'Baixa': m.defense *= 1.06; m.attack *= 0.97; break;
  }
  switch (tactics.tempo) {
    case 'Rápido': m.attack *= 1.05; m.control *= 0.97; m.fatigue *= 1.08; break;
    case 'Lento': m.control *= 1.06; m.fatigue *= 0.95; m.attack *= 0.97; break;
  }
  switch (tactics.passing) {
    case 'Curto': m.control *= 1.05; m.attack *= 0.99; break;
    case 'Longo': m.attack *= 1.03; m.control *= 0.97; break;
  }
  switch (tactics.transition) {
    case 'Contra-ataque': m.attack *= 1.05; m.control *= 0.95; break;
    case 'Posse de bola': m.control *= 1.08; m.attack *= 0.98; break;
  }

  // Entrosamento: familiaridade da tática
  const fam = clamp(tactics.familiarity ?? 60, 0, 100);
  const famMul = 0.94 + (fam / 100) * 0.12;
  m.attack *= famMul; m.control *= famMul; m.defense *= famMul;

  return m;
}

/** Mudança de tática reduz familiaridade; treino a longo prazo aumenta. */
export function changeFormation(tactics) {
  tactics.familiarity = clamp((tactics.familiarity ?? 60) - 12, 5, 100);
}

export function trainFamiliarity(tactics, amount = 3) {
  tactics.familiarity = clamp((tactics.familiarity ?? 60) + amount, 0, 100);
}

/** Melhor formação sugerida para o elenco. */
export function suggestFormation(state, clubId) {
  const tactics = defaultTactics(clubId);
  const best = autoLineup(state, tactics);
  return best;
}

/** Renderiza campo tático em SVG com slots e jogadores. */
export function tacticsPitchSVG(state, tactics) {
  const formation = FORMATIONS[tactics.formation] || FORMATIONS['4-3-3'];
  const nodes = formation.slots.map((s) => {
    const p = state.players[tactics.players[s.id]];
    const x = s.x * 4, y = s.y * 3.6; // viewBox 400x360
    const initials = p ? (p.lastName || p.name).slice(0, 3).toUpperCase() : '—';
    return `
<g class="pitch-slot" data-slot="${s.id}" transform="translate(${x.toFixed(1)},${y.toFixed(1)})">
  <circle r="17" class="pitch-slot__circle ${p ? '' : 'pitch-slot__empty'}"/>
  <text y="4" text-anchor="middle" class="pitch-slot__label">${p ? initials : '?'}</text>
  <text y="30" text-anchor="middle" class="pitch-slot__sub">${p ? p.overall : ''}</text>
</g>`;
  }).join('');
  return `
<svg viewBox="0 0 400 360" class="pitch" aria-label="Campo tático">
  <rect x="4" y="4" width="392" height="352" rx="6" fill="#14532d" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <line x1="4" y1="180" x2="396" y2="180" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <circle cx="200" cy="180" r="44" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <rect x="120" y="4" width="160" height="56" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <rect x="120" y="300" width="160" height="56" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <rect x="160" y="4" width="80" height="24" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <rect x="160" y="332" width="80" height="24" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  ${nodes}
</svg>`;
}
