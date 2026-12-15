// js/news.js — jornal interno do clube: geração de notícias a partir do estado real
import { escapeHTML, formatDate } from './utils.js';

export const NEWS_CATEGORIES = ['Elenco', 'Transferências', 'Partidas', 'Diretoria', 'Base', 'Finanças', 'Títulos', 'Mundo'];

/** Adiciona notícia ao topo do feed. Mantém as últimas 120. */
export function pushNews(state, { title, text = '', category = 'Elenco', importance = 1 }) {
  const item = {
    id: `n_${state.news.length}_${state.season?.day ?? 0}`,
    day: state.season?.day ?? 0,
    season: state.season?.year ?? 0,
    title: String(title).slice(0, 140),
    text: String(text).slice(0, 500),
    category: NEWS_CATEGORIES.includes(category) ? category : 'Elenco',
    importance: Math.min(3, Math.max(1, importance)),
    read: false,
  };
  state.news.unshift(item);
  if (state.news.length > 120) state.news.length = 120;
  return item;
}

export function newsDate(state, item) {
  return formatDate(item.day);
}

export function markAllRead(state) {
  for (const n of state.news) n.read = true;
}

export function unreadCount(state) {
  return state.news.filter((n) => !n.read).length;
}

/** Helpers de redação para os sistemas. */
export const NewsKit = {
  debut(state, player) {
    pushNews(state, {
      title: `Especial: ${player.name} é a nova promessa da torcida`,
      text: `Aos ${player.age} anos, ${player.name} (${player.position}) chega com potencial ${player.potential} e já circula pela cidade.`,
      category: 'Base', importance: 2,
    });
  },
  transferIn(state, player, fromName, fee) {
    pushNews(state, {
      title: `Refuerzo: ${player.name} chega por ${fee}`,
      text: `${player.name}, ${player.age} anos, deixa ${fromName} e assina com o clube. Overall ${player.overall}, potencial ${player.potential}.`,
      category: 'Transferências', importance: 2,
    });
  },
  transferOut(state, player, toName, fee) {
    pushNews(state, {
      title: `${player.name} é vendido para ${toName} por ${fee}`,
      text: `O clube acerta a saída de ${player.name} e reaproveita o valor na reconstrução do elenco.`,
      category: 'Transferências', importance: 2,
    });
  },
  injury(state, player, inj) {
    pushNews(state, {
      title: `${player.name} fora por ${inj.days} dias — ${inj.name}`,
      text: `O departamento médico confirmou: ${player.name} ficará afastado cerca de ${inj.days} dias.`,
      category: 'Elenco', importance: 1,
    });
  },
  titleWin(state, trophyName) {
    pushNews(state, {
      title: `CAMPEÃO! ${trophyName} conquistada!`,
      text: `A diretoria celebra e a torcida comemora nas ruas. A reputação do clube dispara.`,
      category: 'Títulos', importance: 3,
    });
  },
  crisisFinance(state, text) {
    pushNews(state, { title: 'Crise financeira no clube', text, category: 'Finanças', importance: 3 });
  },
  boardObjective(state, text) {
    pushNews(state, { title: 'Diretoria anuncia objetivos da temporada', text, category: 'Diretoria', importance: 2 });
  },
  sack(state, reason) {
    pushNews(state, { title: 'TREINADOR DEMITIDO!', text: reason, category: 'Diretoria', importance: 3 });
  },
};

export { escapeHTML };
