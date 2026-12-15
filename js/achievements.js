// js/achievements.js — galeria de conquistas com verificações por evento
export const ACHIEVEMENTS = [
  { id: 'first_win', name: 'Primeira vitória', desc: 'Vença sua primeira partida como treinador.', icon: '✅', reward: 200 },
  { id: 'first_title', name: 'Primeiro título', desc: 'Conquiste qualquer troféu.', icon: '🏆', reward: 800 },
  { id: 'first_promotion', name: 'Primeira promoção', desc: 'Suba de divisão com seu clube.', icon: '📈', reward: 600 },
  { id: 'star_signing', name: 'Contratação de estrela', desc: 'Contrate um jogador com 82+ de overall.', icon: '⭐', reward: 400 },
  { id: 'wonderkid', name: 'Revelação do ano', desc: 'Promova um jovem de 19 anos ou menos com 75+ de potencial.', icon: '🌱', reward: 500 },
  { id: 'invincible', name: 'Temporada invicta', desc: 'Termine uma liga sem derrotas.', icon: '🛡️', reward: 1500 },
  { id: 'triple_crown', name: 'Tríplice coroa', desc: 'Ganhe liga, copa e supercopa na mesma temporada.', icon: '👑', reward: 2000 },
  { id: 'player_90', name: 'Monstro de 90+', desc: 'Forme um jogador com 90+ de overall.', icon: '💪', reward: 1000 },
  { id: 'world_power', name: 'Potência mundial', desc: 'Alcance 85+ de prestígio internacional.', icon: '🌍', reward: 1500 },
  { id: 'sell_big', name: 'Grande negócio', desc: 'Venda um jogador por 20M ou mais.', icon: '💰', reward: 700 },
  { id: 'academy_debut', name: 'Fábrica de talentos', desc: 'Tenha 3 jogadores da base no profissional.', icon: '🏫', reward: 600 },
  { id: 'continental_champ', name: 'Rei do continente', desc: 'Vença a Copa dos Continentes.', icon: '🌎', reward: 2500 },
  { id: 'season_10', name: 'Veterano do banco', desc: 'Complete 10 temporadas na carreira.', icon: '📅', reward: 1000 },
  { id: 'century_club', name: 'Clube de 100 anos', desc: 'Alcance 100 de prestígio nacional.', icon: '🏛️', reward: 1200 },
  { id: 'pack_collector', name: 'Colecionador', desc: 'Abra 10 pacotes de cartas.', icon: '🎴', reward: 500 },
  { id: 'clean_sheet_10', name: 'Muralha', desc: 'Mantenha o placar limpo em 10 jogos.', icon: '🧱', reward: 400 },
];

/** Registra conquista desbloqueada. Retorna true se for nova. */
export function unlockAchievement(state, id) {
  const def = ACHIEVEMENTS.find((a) => a.id === id);
  if (!def) return false;
  if (state.achievements.find((a) => a.id === id)) return false;
  state.achievements.push({ id, at: state.season?.day ?? 0, season: state.season?.year ?? 0 });
  state.cards.coins = (state.cards.coins || 0) + def.reward;
  if (state.pendingNews) state.pendingNews.push({ title: `Conquista desbloqueada: ${def.name} (+${def.reward} moedas)`, category: 'Títulos' });
  return true;
}

/** Verificações chamadas após eventos. */
export function checkAchievements(state, event) {
  switch (event.type) {
    case 'match-won':
      unlockAchievement(state, 'first_win');
      break;
    case 'trophy':
      unlockAchievement(state, 'first_title');
      if (event.names?.includes('Continental')) unlockAchievement(state, 'continental_champ');
      if (event.names?.includes('Liga') && event.names?.includes('Copa') && event.names?.includes('Supercopa')) {
        unlockAchievement(state, 'triple_crown');
      }
      break;
    case 'promotion':
      unlockAchievement(state, 'first_promotion');
      break;
    case 'signing':
      if (event.overall >= 82) unlockAchievement(state, 'star_signing');
      break;
    case 'youth-promoted':
      if (event.age <= 19 && event.potential >= 75) unlockAchievement(state, 'wonderkid');
      break;
    case 'player-90':
      unlockAchievement(state, 'player_90');
      break;
    case 'international':
      if ((state.clubs[state.career.clubId]?.reputationInt || 0) >= 85) unlockAchievement(state, 'world_power');
      break;
    case 'big-sale':
      if (event.fee >= 20_000_000) unlockAchievement(state, 'sell_big');
      break;
    case 'season-end':
      if (event.seasons >= 10) unlockAchievement(state, 'season_10');
      if (event.invincible) unlockAchievement(state, 'invincible');
      if (event.academyPros >= 3) unlockAchievement(state, 'academy_debut');
      break;
    case 'national-rep':
      if ((state.clubs[state.career.clubId]?.reputationNat || 0) >= 100) unlockAchievement(state, 'century_club');
      break;
    case 'pack-opened':
      if (event.count >= 10) unlockAchievement(state, 'pack_collector');
      break;
    case 'clean-sheets':
      if (event.count >= 10) unlockAchievement(state, 'clean_sheet_10');
      break;
  }
}

export function achievementState(state) {
  return ACHIEVEMENTS.map((a) => ({ ...a, unlocked: !!state.achievements.find((x) => x.id === a.id) }));
}
