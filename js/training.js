// js/training.js — treinamentos individuais e coletivos, fadiga, risco de lesão
import { mulberry32, hashStr, clamp, chance } from './utils.js';
import { squadOf, trainPlayer } from './players.js';
import { qualityOf } from './staff.js';
import { pushNews } from './news.js';

export const TRAINING_TYPES = [
  { id: 'velocidade', name: 'Velocidade', desc: 'Aceleração e corrida' },
  { id: 'finalizacao', name: 'Finalização', desc: 'Definição diante do gol' },
  { id: 'passe', name: 'Passe', desc: 'Visão e precisão' },
  { id: 'drible', name: 'Drible', desc: 'Condução e desmarcação' },
  { id: 'defesa', name: 'Defesa', desc: 'Marcação e antecipação' },
  { id: 'fisico', name: 'Físico', desc: 'Força e resistência' },
  { id: 'recuperacao', name: 'Recuperação', desc: 'Descanso ativo' },
  { id: 'auto', name: 'Auto', desc: 'O staff define o foco' },
];

/** Define foco de treino individual. */
export function setTrainingFocus(state, playerId, focusId) {
  const p = state.players[playerId];
  if (!p || p.clubId !== state.career.clubId) throw new Error('Jogador não é seu.');
  if (!TRAINING_TYPES.some((t) => t.id === focusId)) throw new Error('Tipo de treino inválido.');
  p.trainingFocus = focusId;
  return true;
}

/**
 * Treino semanal coletivo: aplica em todo o elenco profissional + base.
 * Risco de lesão se fadiga alta; qualidade depende da comissão técnica.
 */
export function weeklyTraining(state) {
  const rng = mulberry32(hashStr(`tr_${state.season.day}_${state.career.clubId}`));
  const physio = qualityOf(state, 'Preparador físico');
  const gkCoach = qualityOf(state, 'Treinador de goleiros');
  const assistant = qualityOf(state, 'Auxiliar técnico');
  const medical = qualityOf(state, 'Médico');
  const squad = squadOf(state, state.career.clubId);
  const improved = [];
  let injured = null;

  for (const p of squad) {
    if (p.injury) continue;
    let focus = p.trainingFocus || 'auto';
    if (focus === 'auto') {
      // foco automático: jovens técnicos, veteranos recuperação
      focus = p.age <= 23 ? 'passe' : p.age >= 32 ? 'recuperacao' : 'auto';
      if (focus === 'auto') {
        const cycle = ['velocidade', 'finalizacao', 'defesa', 'fisico'];
        focus = cycle[Math.floor(rng() * cycle.length)];
      }
    }
    if (p.position === 'GK' && focus !== 'recuperacao' && rng() < 0.6) focus = 'defesa';
    const r = trainPlayer(p, focus, assistant + (p.position === 'GK' ? gkCoach - 0.6 : 0), rng);
    if (r.improved) improved.push({ p, attr: r.improved });

    // risco de lesão no treino (fisioterapeuta reduz)
    if (p.fatigue > 75 && chance(rng, 0.06 / Math.max(0.5, physio))) {
      const days = Math.max(2, Math.round((6 + rng() * 12) * (1.3 - medical * 0.35)));
      p.injury = { name: 'Lesão no treino', days };
      injured = { p, days };
    }
  }

  // familiaridade tática sobe com treino coletivo
  const tac = state.tactics[state.career.clubId];
  if (tac) tac.familiarity = clamp((tac.familiarity || 60) + 1.5 + assistant * 1.5, 0, 100);

  if (injured) {
    pushNews(state, {
      title: `${injured.p.name} se lesionou no treino`,
      text: `${injured.days} dias de afastamento.`,
      category: 'Elenco',
    });
  }
  if (improved.length >= 3) {
    const top = improved[0];
    pushNews(state, {
      title: `Treino intenso: ${improved.length} jogadores evoluíram atributos`,
      text: `${top.p.name} melhorou ${top.attr.toUpperCase()} entre outros.`,
      category: 'Elenco',
    });
  }
  return { improved, injured };
}

/** Aplica recuperação extra do preparador físico diariamente. */
export function physioRecovery(state) {
  const physio = qualityOf(state, 'Preparador físico');
  if (physio <= 0.6) return;
  for (const p of squadOf(state, state.career.clubId)) {
    if (p.injury) continue;
    p.fatigue = clamp(p.fatigue - (physio - 0.6) * 1.2, 0, 100);
  }
}
