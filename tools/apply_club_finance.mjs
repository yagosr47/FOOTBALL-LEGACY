// tools/apply_club_finance.mjs — finanças dos159 clubes jogáveis a partir da lista
// do usuário (15/12/2026). Regras:
//   • completa o que falta (receita, avaliação, participação em listas);
//   • NÃO substitui quando o jogo já tem edição MAIS RECENTE da mesma fonte
//     (ex.: Deloitte Money League 2026 / Forbes mai/2026 da lista anterior);
//   • preserva moeda, exercício fiscal, fonte e marcação de estimativa.
//   node tools/apply_club_finance.mjs
import { readFileSync, writeFileSync } from 'fs';
import { WORLD_DATA } from '../js/data/world.js';

// ---- receitas novas/substituídas: id → [valor, unidade, exercício, fonte, estimativa?, breakdown?, nota?] ----
const REV = {
  // Premier League (Deloitte 2026 — detalhe só do Top 20; estes estão fora do detalhe)
  'cl_afc-bournemouth': [218.5, 'EUR_M', '2024/25', 'deloitte', false, null, null],
  'cl_brentford-fc': [206.0, 'EUR_M', '2024/25', 'deloitte', false, null, null],
  'cl_brighton-hove-albion-fc': [238.7, 'EUR_M', '2024/25', 'deloitte', false, null, null],
  'cl_crystal-palace-fc': [232.5, 'EUR_M', '2024/25', 'deloitte', false, null, null],
  'cl_everton-fc': [234.0, 'EUR_M', '2024/25', 'deloitte', false, null, null],
  // Bundesliga (Frankfurt fora do Top 20 → sem detalhe; Stuttgart com detalhe)
  'cl_eintracht-frankfurt': [269.9, 'EUR_M', '2024/25', 'deloitte', false, null, null],
  'cl_vfb-stuttgart': [296.3, 'EUR_M', '2024/25', 'deloitte', false, { broadcast: 120.5, matchday: 70.2, commercial: 105.6 }, null],
  // Ligue 1 — Lyon só tem edição 2025 (2023/24); PSG/Marseille mantêm a edição 2026 do jogo
  'cl_olympique-lyonnais': [264.1, 'EUR_M', '2023/24', 'deloitte2025', false, null, null],
  // Portugal — Sporting: relatório da SAD (não está no corte Deloitte)
  'cl_sporting-clube-de-portugal': [187.7, 'EUR_M', '2025/26', 'club_reports', false, null, 'rendimentos operacionais sem transações de plantel; em 2024/25 ficou fora do corte do Top 30 da Deloitte Money League'],
  // Eredivisie — balanços oficiais (KNVB), exercício 2025/26
  'cl_afc-ajax': [188.3, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_az': [56.5, 'EUR_M', '2025/26', 'club_reports', false, null, 'receita operacional; em 2024/25 totalizou €91,2 milhões incluindo ganhos com transferências'],
  'cl_fc-groningen': [29.4, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_fc-twente-65': [48.0, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_fc-utrecht': [53.8, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_feyenoord-rotterdam': [115.2, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_fortuna-sittard': [11.7, 'EUR_M', '2025/26', 'club_reports', false, null, 'receita líquida'],
  'cl_go-ahead-eagles': [27.6, 'EUR_M', '2025/26', 'club_reports', false, null, 'receita líquida operacional'],
  'cl_pec-zwolle': [18.31, 'EUR_M', '2025/26', 'club_reports', false, null, 'receita líquida operacional; totais com transferências e formação: €22,05 milhões'],
  'cl_psv': [158, 'EUR_M', '2025/26', 'club_reports', false, null, 'superior a €158 milhões'],
  'cl_sc-cambuur-leeuwarden': [11.8, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_sc-heerenveen': [25.8, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  'cl_sparta-rotterdam': [22.5, 'EUR_M', '2025/26', 'club_reports', false, null, 'receita líquida operacional recorde (€22.503.401)'],
  'cl_willem-ii-tilburg': [17.1, 'EUR_M', '2025/26', 'club_reports', false, null, null],
  // Brasil — Sports Value/EY, exercício fiscal 2025 (R$ → € pela cotação média BCE €1=R$6,3072)
  'cl_botafogo-fr': [220.1, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 1.388,4 milhões na Botafogo SAF; crescimento de 109% frente a 2024'],
  'cl_ca-mineiro': [106.2, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 669,8 milhões na Atlético-MG SAF'],
  'cl_ca-paranaense': [69.1, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 435,9 milhões'],
  'cl_cr-flamengo': [331.3, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 2.089,5 milhões, recorde histórico no futebol brasileiro; na metodologia padronizada da Deloitte (Money League 2026, temporada 2024/25) foram €202,7 milhões'],
  'cl_cr-vasco-da-gama': [90.4, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 570,2 milhões na Vasco da Gama SAF'],
  'cl_chapecoense-af': [6.8, 'EUR_M', '2025', 'sportsvalue', false, null, 'receita total (R$ 42,6 milhões); receita operacional líquida de €5,3 milhões'],
  'cl_cruzeiro-ec': [107.4, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 677,2 milhões na Cruzeiro SAF'],
  'cl_ec-bahia': [89.1, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 562,2 milhões na Bahia SAF; crescimento de 88% frente a 2024'],
  'cl_fluminense-fc': [162.1, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 1.022,4 milhões; crescimento de 56% frente a 2024'],
  'cl_gremio-fbpa': [116.8, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 736,8 milhões'],
  'cl_rb-bragantino': [101.0, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 637,0 milhões na Red Bull Bragantino Ltda.'],
  'cl_sc-corinthians-paulista': [154.0, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 971,1 milhões'],
  'cl_sc-internacional': [103.9, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 655,5 milhões'],
  'cl_se-palmeiras': [269.0, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 1.696,4 milhões; crescimento de 48% frente a 2024'],
  'cl_santos-fc': [107.6, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 678,5 milhões'],
  'cl_sao-paulo-fc': [172.1, 'EUR_M', '2025', 'sportsvalue', false, null, 'R$ 1.085,4 milhões; crescimento de 47% frente a 2024'],
  // MLS — Forbes (edição mai/2025, exercício fiscal 2024), em US$ milhões
  'cl_atlanta-united': [105, 'USD_M', '2024', 'forbes_mls', true, null, 'sem balanço público auditado'],
  'cl_inter-miami': [180, 'USD_M', '2024', 'forbes_mls', true, null, 'sem balanço público auditado'],
  'cl_la-galaxy': [95, 'USD_M', '2024', 'forbes_mls', true, null, 'sem balanço público auditado'],
  'cl_lafc': [150, 'USD_M', '2024', 'forbes_mls', true, null, 'sem balanço público auditado'],
  'cl_nycfc': [78, 'USD_M', '2024', 'forbes_mls', true, null, 'sem balanço público auditado'],
};

// ---- avaliações novas: id → [valor, unidade, referência, fonte, estimativa] ----
const VAL = {
  'cl_brighton-hove-albion-fc': [0.91, 'USD_B', '2026-05', 'forbes', true],
  'cl_everton-fc': [0.93, 'USD_B', '2026-05', 'forbes', true],
  'cl_fulham-fc': [0.92, 'USD_B', '2026-05', 'forbes', true],
  'cl_vfb-stuttgart': [0.88, 'USD_B', '2026-05', 'forbes', true],
  'cl_atlanta-united': [0.975, 'USD_B', '2025-05', 'forbes_mls', true],
  'cl_lafc': [1.25, 'USD_B', '2025-05', 'forbes_mls', true],
  'cl_nycfc': [0.875, 'USD_B', '2025-05', 'forbes_mls', true],
  // Brasil — Sports Value Valuation TOP 30, dez/2026 (~R$5,04/US$)
  'cl_botafogo-fr': [0.569, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_ca-mineiro': [0.791, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_ca-paranaense': [0.407, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_cr-flamengo': [1.2, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_cr-vasco-da-gama': [0.395, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_cruzeiro-ec': [0.689, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_ec-bahia': [0.325, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_fluminense-fc': [0.627, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_gremio-fbpa': [0.355, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_rb-bragantino': [0.401, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_sc-corinthians-paulista': [0.945, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_sc-internacional': [0.529, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_se-palmeiras': [1.02, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_santos-fc': [0.391, 'USD_B', '2026-12', 'sportsvalue', true],
  'cl_sao-paulo-fc': [0.809, 'USD_B', '2026-12', 'sportsvalue', true],
  // Eredivisie — Football Benchmark The European Elite 2026 (em €)
  'cl_afc-ajax': [504, 'EUR_M', '2026', 'footballbenchmark', true],
  'cl_feyenoord-rotterdam': [525, 'EUR_M', '2026', 'footballbenchmark', true],
  'cl_psv': [618, 'EUR_M', '2026', 'footballbenchmark', true],
};

// ---- participação em listas (campo19) — específicos; o resto usa o default da liga ----
const LISTS = {
  // Premier League
  'cl_afc-bournemouth': 'Deloitte Football Money League 2026 (Top 30 — 13º clube inglês)',
  'cl_arsenal-fc': 'Deloitte Football Money League 2026 (7º lugar) e Forbes Most Valuable Soccer Teams 2026 (8º lugar)',
  'cl_aston-villa-fc': 'Deloitte Football Money League 2026 (14º lugar) e Forbes Most Valuable Soccer Teams 2026 (16º lugar)',
  'cl_brentford-fc': 'Deloitte Football Money League 2026 (Top 30 — 15º clube inglês)',
  'cl_brighton-hove-albion-fc': 'Deloitte Football Money League 2026 (Top 30 — 10º clube inglês) e Forbes Most Valuable Soccer Teams 2026 (27º lugar)',
  'cl_chelsea-fc': 'Deloitte Football Money League 2026 (10º lugar) e Forbes Most Valuable Soccer Teams 2026 (9º lugar)',
  'cl_crystal-palace-fc': 'Deloitte Football Money League 2026 (Top 30 — 12º clube inglês)',
  'cl_everton-fc': 'Deloitte Football Money League 2026 (Top 30 — 11º clube inglês) e Forbes Most Valuable Soccer Teams 2026 (25º lugar)',
  'cl_fulham-fc': 'Forbes Most Valuable Soccer Teams 2026 (26º lugar); fora do Top 30 da Deloitte 2026',
  'cl_liverpool-fc': 'Deloitte Football Money League 2026 (5º lugar — 1º clube inglês) e Forbes Most Valuable Soccer Teams 2026 (4º lugar)',
  'cl_manchester-city-fc': 'Deloitte Football Money League 2026 (6º lugar) e Forbes Most Valuable Soccer Teams 2026 (7º lugar)',
  'cl_manchester-united-fc': 'Deloitte Football Money League 2026 (8º lugar) e Forbes Most Valuable Soccer Teams 2026 (3º lugar)',
  'cl_newcastle-united-fc': 'Deloitte Football Money League 2026 (17º lugar) e Forbes Most Valuable Soccer Teams 2026 (19º lugar)',
  'cl_tottenham-hotspur-fc': 'Deloitte Football Money League 2026 (9º lugar) e Forbes Most Valuable Soccer Teams 2026 (10º lugar)',
  // LaLiga
  'cl_club-atletico-de-madrid': 'Deloitte Football Money League (12º lugar na edição 2025) e Forbes Most Valuable Soccer Teams (13º lugar)',
  'cl_fc-barcelona': 'Deloitte Football Money League (6º lugar na edição 2025) e Forbes Most Valuable Soccer Teams (3º lugar)',
  'cl_real-madrid-cf': 'Deloitte Football Money League (1º lugar na edição 2025) e Forbes Most Valuable Soccer Teams (1º lugar)',
  'cl_real-sociedad-de-futbol': 'Deloitte Football Money League (Top 30 na edição 2025; fora do detalhe do Top 20)',
  'cl_sevilla-fc': 'Deloitte Football Money League (presença até a edição 2024; fora do Top 30 na edição 2025)',
  // Serie A
  'cl_ac-milan': 'Deloitte Football Money League 2026 (15º lugar) e Forbes Most Valuable Soccer Teams 2026 (14º lugar)',
  'cl_as-roma': 'Deloitte Football Money League 2026 (27º lugar) e Forbes Most Valuable Soccer Teams 2026 (24º lugar)',
  'cl_fc-internazionale-milano': 'Deloitte Football Money League 2026 (11º lugar) e Forbes Most Valuable Soccer Teams 2026 (15º lugar)',
  'cl_juventus-fc': 'Deloitte Football Money League 2026 (16º lugar) e Forbes Most Valuable Soccer Teams 2026 (12º lugar)',
  'cl_ssc-napoli': 'Nenhuma nos Top 30 (Deloitte 2026 e Forbes 2026); estimativa da Forbes inferior a US$ 800 milhões em 29/05/2026',
  // Bundesliga
  'cl_borussia-dortmund': 'Deloitte Football Money League 2026 (12º lugar) e Forbes Most Valuable Soccer Teams 2026 (13º lugar)',
  'cl_eintracht-frankfurt': 'Deloitte Football Money League 2026 (22º lugar)',
  'cl_fc-bayern-munchen': 'Deloitte Football Money League 2026 (3º lugar) e Forbes Most Valuable Soccer Teams 2026 (6º lugar)',
  'cl_vfb-stuttgart': 'Deloitte Football Money League 2026 (18º lugar) e Forbes Most Valuable Soccer Teams 2026 (28º lugar)',
  // Ligue 1
  'cl_olympique-lyonnais': 'Deloitte Football Money League (20º lugar na edição 2025; presença histórica em edições anteriores da Forbes)',
  'cl_olympique-de-marseille': 'Deloitte Football Money League (19º lugar na edição 2025; presença histórica em edições anteriores da Forbes)',
  'cl_paris-saint-germain-fc': 'Deloitte Football Money League (3º lugar na edição 2025) e Forbes Most Valuable Soccer Teams (7º lugar)',
  // Portugal
  'cl_sport-lisboa-e-benfica': 'Deloitte Football Money League 2026 (19º lugar — único clube português no Top 20) e Forbes Most Valuable Soccer Teams 2026 (23º lugar)',
  'cl_fc-porto': 'Deloitte Football Money League (presença em edições anteriores até 2024; fora do Top 30 nas edições 2025 e 2026)',
  'cl_sporting-clube-de-portugal': 'Nenhuma na edição atual (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  'cl_sporting-clube-de-braga': 'Nenhuma (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  // Eredivisie
  'cl_afc-ajax': '31º lugar no Football Benchmark – The European Elite 2026; ausente do Top 20/30 do Deloitte Football Money League 2026 e do Top 30 da Forbes 2026',
  'cl_feyenoord-rotterdam': '28º lugar no Football Benchmark – The European Elite 2026; ausente do Top 20/30 do Deloitte Football Money League 2026 e do Top 30 da Forbes 2026',
  'cl_psv': '26º lugar no Football Benchmark – The European Elite 2026 (clube mais valioso da Holanda); ausente do Top 20/30 do Deloitte Football Money League 2026 e do Top 30 da Forbes 2026',
  // Brasil
  'cl_botafogo-fr': '3º em receita e 8º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_ca-mineiro': '10º em receita e 5º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_ca-paranaense': '15º em receita e 10º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_cr-flamengo': '29º no Deloitte Football Money League 2026 (único não europeu no Top 30 mundial; €202,7 milhões na metodologia Deloitte, temporada 2024/25),17º mais valioso do mundo (Sports Value/Forbes 2026) e1º em receita e valuation no Brasil',
  'cl_cr-vasco-da-gama': '13º em receita e 12º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_chapecoense-af': 'Não figura nos rankings Sports Value TOP 30, Deloitte Football Money League ou Forbes',
  'cl_cruzeiro-ec': '9º em receita e 6º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_ec-bahia': '14º em receita e 15º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_fluminense-fc': '5º em receita e 7º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_gremio-fbpa': '7º em receita e 14º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_rb-bragantino': '12º em receita e 11º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_sc-corinthians-paulista': '6º em receita e 3º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_sc-internacional': '11º em receita e 9º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_se-palmeiras': '2º em receita e 2º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_santos-fc': '8º em receita e 13º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  'cl_sao-paulo-fc': '4º em receita e 4º em valuation no ranking Sports Value Brasil 2026; ausente do Top 30 Deloitte 2026 e da Forbes Global 2026',
  // MLS
  'cl_atlanta-united': 'Forbes Most Valuable Soccer Teams (Top 30 global, edição 2025), Forbes Most Valuable MLS Teams e Sportico MLS Franchise Valuations; ausente do Deloitte Football Money League',
  'cl_inter-miami': 'Forbes Most Valuable Soccer Teams (Top 30 global, edição 2025), Forbes Most Valuable MLS Teams (2º lugar) e Sportico MLS Franchise Valuations; ausente do Deloitte Football Money League',
  'cl_la-galaxy': 'Forbes Most Valuable Soccer Teams (Top 30 global, edição 2025), Forbes Most Valuable MLS Teams (3º lugar) e Sportico MLS Franchise Valuations; ausente do Deloitte Football Money League',
  'cl_lafc': 'Forbes Most Valuable Soccer Teams (Top 30 global, edição 2025), Forbes Most Valuable MLS Teams (1º lugar) e Sportico MLS Franchise Valuations; ausente do Deloitte Football Money League',
  'cl_nycfc': 'Forbes Most Valuable Soccer Teams (Top 30 global, edição 2025), Forbes Most Valuable MLS Teams (5º lugar) e Sportico MLS Franchise Valuations; ausente do Deloitte Football Money League',
};

const DEFAULT_LISTS = {
  eng: 'Nenhuma (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  esp: 'Nenhuma (fora do Top 30 Deloitte e Top 30 Forbes)',
  ita: 'Nenhuma (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  ger: 'Nenhuma (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  fra: 'Nenhuma (fora do Top 30 Deloitte e Top 30 Forbes)',
  por: 'Nenhuma (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  ned: 'Não figura nos rankings internacionais (Deloitte, Forbes ou Football Benchmark)',
  bra: 'Nenhuma (fora do Top 30 Deloitte 2026 e Top 30 Forbes 2026)',
  mls: 'Forbes Most Valuable MLS Teams e Sportico MLS Franchise Valuations; ausente do Deloitte Football Money League e do Top 30 global da Forbes',
};

const facts = JSON.parse(readFileSync('tools/data/club_facts.json', 'utf8'));

// fontes novas
Object.assign(facts._meta.sources, {
  deloitte2025: {
    label: 'Deloitte Football Money League 2025 — exercício fiscal 2023/24 (edição usada quando a lista não traz a edição 2026)',
    reliability: 'alta — relatório público da Deloitte',
    checked: '2026-12-15',
  },
  sportsvalue: {
    label: 'Sports Value (Finanças/Valuation TOP Clubes Brasileiros) + EY Brasil — exercício fiscal 2025 em R$ convertidos a € pela cotação média anual do BCE (€1 = R$6,3072); valuation dez/2026 (~R$5,04/US$1)',
    reliability: 'média — estudos setoriais; valuation é estimativa de terceiros',
    checked: '2026-12-15',
  },
  club_reports: {
    label: 'Balanços/relatórios oficiais dos clubes — Eredivisie (KNVB, exercício 2025/26) e SAD Sporting (2025/26)',
    reliability: 'média-alta — demonstrativos oficiais dos clubes',
    checked: '2026-12-15',
  },
  footballbenchmark: {
    label: 'Football Benchmark – The European Elite 2026 (valuation em €)',
    reliability: 'média — estimativa de terceiros',
    estimate: true,
    checked: '2026-12-15',
  },
  forbes_mls: {
    label: 'Forbes – Most Valuable Soccer Teams / Most Valuable MLS Teams, edição maio/2025 (receitas: exercício fiscal 2024; valuation: maio/2025)',
    reliability: 'média — estimativas de terceiros',
    estimate: true,
    checked: '2026-12-15',
  },
});

const playable = WORLD_DATA.clubs.filter((c) => c.playable && !c.container);
const leagueOf = new Map(playable.map((c) => [c.id, c.league]));
const relatorio = { receitas: 0, avaliacoes: 0, listas: 0, mantidos: [] };

for (const c of playable) {
  const fin = (facts.finance[c.id] = facts.finance[c.id] || {});

  // participação em listas (sempre)
  fin.lists = LISTS[c.id] || DEFAULT_LISTS[leagueOf.get(c.id)] || DEFAULT_LISTS.esp;
  relatorio.listas++;

  // receita: só grava se o jogo NÃO tem já uma edição mais recente da Deloitte/Forbes
  const nova = REV[c.id];
  if (nova) {
    const [value, unit, fiscalYear, source, estimate, breakdown, note] = nova;
    const atual = fin.revenue;
    const maisRecente = atual
      && ((atual.source === 'deloitte' && source !== 'deloitte') // jogo tem Deloitte 2026 (2024/25)
        || (atual.fiscalYear === fiscalYear && atual.value === value));
    if (atual && !maisRecente && atual.value !== value && source === 'deloitte2025') {
      relatorio.mantidos.push(`receita ${c.id}: mantida ${atual.value}${atual.unit}/${atual.fiscalYear} (edição mais recente) sobre ${value}/${fiscalYear}`);
    } else if (!atual || atual.value !== value) {
      const r = { value, unit, fiscalYear, source, estimate };
      if (breakdown) r.breakdown = breakdown;
      if (note) r.note = note;
      fin.revenue = r;
      relatorio.receitas++;
    }
  }

  // avaliação: só grava se não há uma edição mais recente (Forbes 2026 > Forbes 2025)
  const nv = VAL[c.id];
  if (nv) {
    const [value, unit, fiscalYear, source, estimate] = nv;
    const atual = fin.valuation;
    const maisRecente = atual
      && ((atual.source === 'forbes' && fiscalYear === '2025-05')
        || (atual.fiscalYear === fiscalYear && atual.value === value));
    if (atual && !maisRecente && atual.value !== value && fiscalYear === '2025-05') {
      relatorio.mantidos.push(`avaliação ${c.id}: mantida ${atual.value}${atual.unit}/${atual.fiscalYear} (Forbes mais recente) sobre ${value}/${fiscalYear}`);
    } else if (!atual || atual.value !== value) {
      fin.valuation = { value, unit, fiscalYear, source, estimate };
      relatorio.avaliacoes++;
    }
  }
}

// validação
for (const c of playable) {
  const fin = facts.finance[c.id];
  if (!fin || !fin.lists) throw new Error(`finance ausente ${c.id}`);
  if (fin.revenue && !/^\d{4}(\/\d{2,4})?$/.test(fin.revenue.fiscalYear)) throw new Error(`fy inválido ${c.id}`);
}

writeFileSync('tools/data/club_facts.json', JSON.stringify(facts, null, 2) + '\n', 'utf8');
console.log(`OK — finance: ${Object.keys(facts.finance).length} clubes | receitas novas/corrigidas: ${relatorio.receitas} | avaliações novas: ${relatorio.avaliacoes} | listas: ${relatorio.listas}`);
console.log('mantidos (edição mais recente no jogo):');
for (const l of relatorio.mantidos) console.log('  ~', l);
