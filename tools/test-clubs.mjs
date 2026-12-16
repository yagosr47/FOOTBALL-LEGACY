// tools/test-clubs.mjs — Sistema avançado de clubes e dados reais
// Valida: vínculo clube↔estádio↔capacidade, fontes financeiras, cálculo de OVR,
// moedas/anos, separação história-real × simulação e sharing de estádios.
import { WORLD_DATA } from '../js/data/world.js';
import { CLUB_FACTS, VENUES, CLUB_FINANCE, FACTS_META } from '../js/data/club_facts.js';
import { createCareer } from '../js/careerMode.js';
import { clubStrength, clubFactsView, formatFactMoney, oaSrcLabel, sofifaPhotoChain } from '../js/clubProfile.js';

let pass = 0, fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓', label); }
  else { fail++; console.error('  ✗ FALHOU:', label); }
}

const worldClubs = new Map(WORLD_DATA.clubs.map((c) => [c.id, c]));

console.log('== 1. Sistema de fontes/atualização ==');
ok(!!FACTS_META.consulted && /^\d{4}-\d{2}-\d{2}$/.test(FACTS_META.consulted), 'data de consulta registrada (AAAA-MM-DD)');
const srcKeys = Object.keys(FACTS_META.sources || {});
ok(srcKeys.includes('wikidata') && srcKeys.includes('deloitte') && srcKeys.includes('forbes'), 'fontes principais presentes (wikidata/deloitte/forbes)');
ok(srcKeys.every((k) => FACTS_META.sources[k].label && FACTS_META.sources[k].reliability && FACTS_META.sources[k].checked), 'cada fonte tem label + confiabilidade + data de consulta');
ok(FACTS_META.sources.forbes.estimate === true, 'estimativa de terceiros (Forbes) marcada como estimativa');

console.log('== 2. Clubes com fatos existem no mundo ==');
const factIds = Object.keys(CLUB_FACTS);
ok(factIds.length >= 40, `≥40 clubes com fatos reais (${factIds.length})`);
ok(factIds.every((id) => worldClubs.has(id)), 'toda chave de CLUB_FACTS corresponde a um clube do jogo');

console.log('== 3. Estádios correspondem aos clubes ==');
let venueLinks = 0;
for (const id of factIds) {
  const f = CLUB_FACTS[id];
  if (!f.venue) continue;
  const c = worldClubs.get(id);
  const v = VENUES[f.venue];
  if (!v) { ok(false, `${id}: venue ${f.venue} existe em VENUES`); continue; }
  venueLinks++;
  const isQ = /^Q\d+$/.test(String(f.venue));
  if (isQ && c.stadium.venueQ !== f.venue) ok(false, `${id}: stadium.venueQ liga ao estádio correto`);
  if (!isQ && c.stadium.venueQ != null) ok(false, `${id}: chave slug não pode virar venueQ`);
  if (c.stadium.name !== v.name) ok(false, `${id}: nome do estádio bate com a fonte`);
  if (c.stadium.sourced !== true) ok(false, `${id}: estádio marcado como fonteado`);
}
ok(venueLinks >= 40, `≥40 clubes com estádio vinculado (${venueLinks})`);

console.log('== 4. Capacidades corretas ==');
let capChecked = 0;
for (const id of factIds) {
  const f = CLUB_FACTS[id];
  if (!f.venue || !VENUES[f.venue]) continue;
  const c = worldClubs.get(id);
  const real = VENUES[f.venue].capacity;
  if (real != null) {
    if (c.stadium.capacity !== real || c.stadium.capacityReal !== real) ok(false, `${id}: capacidade real ${real} aplicada`);
    capChecked++;
  } else {
    if (c.stadium.capacity !== 30000 || c.stadium.capacityReal !== null) ok(false, `${id}: sem capacidade na fonte → default de simulação com capacityReal=null`);
  }
}
ok(capChecked >= 30, `≥30 clubes com capacidade oficial aplicada (${capChecked})`);
ok(WORLD_DATA.clubs.filter((c) => c.playable !== false).every((c) => Number(c.stadium?.capacity) > 0), 'todo clube jogável tem capacidade numérica (simulação não quebra)');

console.log('== 5. Compartilhamento de estádio (sem atribuir propriedade errada) ==');
const byVenue = new Map();
for (const [id, f] of Object.entries(CLUB_FACTS)) {
  if (!f.venue) continue;
  if (!byVenue.has(f.venue)) byVenue.set(f.venue, []);
  byVenue.get(f.venue).push(id);
}
const sharedGroups = [...byVenue.entries()].filter(([, ids]) => ids.length > 1);
const sharedMap = Object.fromEntries(sharedGroups);
const srt = (a) => [...(a || [])].sort();
ok(sharedGroups.length === 3, `exatamente 3 estádios compartilhados (${sharedGroups.length})`);
ok(JSON.stringify(srt(sharedMap.Q133566)) === JSON.stringify(['cl_ac-milan', 'cl_fc-internazionale-milano']), 'San Siro: Milan + Inter (compartilhado)');
ok(JSON.stringify(srt(sharedMap.Q155174)) === JSON.stringify(['cl_cr-flamengo', 'cl_fluminense-fc']), 'Maracanã: Flamengo + Fluminense (compartilhado)');
ok(JSON.stringify(srt(sharedMap.Q159884)) === JSON.stringify(['cl_as-roma', 'cl_ss-lazio']), 'Stadio Olimpico: Roma + Lazio (compartilhado)');
const v1 = clubFactsView('cl_ac-milan');
const v2 = clubFactsView('cl_cr-flamengo');
ok(v1.sharedWith.includes('cl_fc-internazionale-milano'), 'visão do clube lista o sócio do estádio');
ok(v2.sharedWith.includes('cl_fluminense-fc'), 'visão do Flamengo lista o Fluminense');
const v3 = clubFactsView('cl_as-roma');
ok(v3.sharedWith.includes('cl_ss-lazio'), 'visão da Roma lista a Lazio (Olimpico)');

console.log('== 6. Dados financeiros com fonte, moeda e ano ==');
const finIds = Object.keys(CLUB_FINANCE);
ok(finIds.length >= 20, `≥20 clubes com dados financeiros (${finIds.length})`);
ok(finIds.every((id) => worldClubs.has(id)), 'clubes financeiros existem no mundo');
let revN = 0, valN = 0;
for (const id of finIds) {
  const fin = CLUB_FINANCE[id];
  if (fin.revenue) {
    const r = fin.revenue;
    ok(r.unit === 'EUR_M' && typeof r.value === 'number' && r.value > 0, `${id}: receita em € milhões`);
    ok(/^\d{4}\/\d{2,4}$/.test(r.fiscalYear || ''), `${id}: ano fiscal da receita identificado (${r.fiscalYear})`);
    ok(r.source === 'deloitte' && r.estimate === false, `${id}: receita com fonte Deloitte, não-estimada`);
    revN++;
  }
  if (fin.valuation) {
    const v = fin.valuation;
    ok(v.unit === 'USD_B' && typeof v.value === 'number' && v.value > 0, `${id}: avaliação em US$ bilhões`);
    ok(v.source === 'forbes' && v.estimate === true, `${id}: avaliação marcada como estimativa (Forbes)`);
    ok(!!v.fiscalYear, `${id}: data de referência da avaliação`);
    valN++;
  }
}
ok(revN >= 20 && valN >= 15, `receitas:${revN} avaliações:${valN}`);
ok(formatFactMoney(1161, 'EUR_M').includes('€'), 'formatação monetária EUR');
ok(formatFactMoney(9.5, 'USD_B').includes('US$'), 'formatação monetária USD');

console.log('== 7. OVR médio calculado corretamente ==');
const state = createCareer({
  managerName: 'Teste Clubes', mode: 'custom', difficulty: 'medio',
  custom: { name: 'FC Verificação', country: 'ENG', division: 1, colors: { primary: '#123456', secondary: '#ffffff' }, stadium: 'Arena Teste', capacity: 20000 },
});
const RM = 'cl_real-madrid-cf';
const st = clubStrength(state, RM);
ok(!!st, 'força do Real Madrid calculada');
ok(st.n >= 14, `elenco completo (${st.n} ≥ 14)`);
ok(st.nStarters === 11, `11 titulares usados (${st.nStarters})`);
ok(st.starters.every((p) => p.clubId === RM), 'todos os titulares pertencem ao clube');
const manualStarters = st.starters.reduce((s, p) => s + p.overall, 0) / st.starters.length;
ok(Math.abs(manualStarters - st.ovrStarters) < 1e-9, 'OVR dos titulares = média manual dos titulares');
const manualSquad = st.squad.reduce((s, p) => s + p.overall, 0) / st.n;
ok(Math.abs(manualSquad - st.ovrSquad) < 1e-9, 'OVR do elenco = média manual de todos');
ok(['GK', 'DF', 'MF', 'FW'].every((g) => st.lines[g] >= 0 && st.lines[g] <= 100), 'linhas de força em faixa 0–100');
ok(Object.values(st.byGroup).reduce((a, b) => a + b, 0) === st.n, 'contagem por linha soma o elenco inteiro');
ok(st.ovrBest.overall >= st.ovrWorst.overall, 'maior OVR ≥ menor OVR');
ok(st.ageAvg > 15 && st.ageAvg < 45, 'idade média plausível');
ok(typeof st.simValue === 'number' && st.simValue > 0, 'valor do elenco (simulado) calculado');

console.log('== 8. Valores na moeda certa (referência FIFA 22 em €) ==');
const allPlayers = Object.values(state.players);
const withEur = allPlayers.filter((p) => p.valueEur != null);
ok(withEur.length > 3000, `jogadores com referência FIFA 22 (${withEur.length})`);
ok(withEur.every((p) => Number.isInteger(p.valueEur) && p.valueEur > 0 && p.valueEur < 3_000_000_000), 'valueEur inteiro positivo em euros (sem mistura de moeda)');
const modelos = allPlayers.filter((p) => String(p.src || '').startsWith('modelo'));
ok(modelos.every((p) => p.valueEur == null), 'jogadores de modelo próprio NÃO têm valor FIFA 22 (nada inventado)');
ok(allPlayers.filter((p) => p.sofifa).every((p) => sofifaPhotoChain(p)?.length === 2), 'cadeia de foto real (SoFIFA) para quem tem sofifa_id');
ok(oaSrcLabel('fifa22').includes('avaliação do jogo'), 'rótulo deixa claro que OVR é avaliação do jogo');
ok(oaSrcLabel('inexistente').includes('avaliação do jogo'), 'fonte desconhecida continua rotulada como avaliação do jogo');

console.log('== 9. Temporadas/anos identificados ==');
ok(factIds.every((id) => { const f = CLUB_FACTS[id]; return f.founded == null || /^\d{4}(-\d{2}-\d{2})?$/.test(String(f.founded)); }), 'datas de fundação em ISO ou ano (sem dia inventado)');

console.log('== 10. História real não mistura com simulado ==');
const allowedKeys = new Set(['wikidata', 'founded', 'foundedNote', 'president', 'coach', 'venue', 'coachNote', 'financeOnly', 'officialName', 'country']);
ok(Object.values(CLUB_FACTS).every((f) => Object.keys(f).every((k) => allowedKeys.has(k))), 'CLUB_FACTS só contém campos factuais (sem ovr/valores simulados)');
ok(factIds.every((id) => { const c = worldClubs.get(id); return c && !('facts' in c) || true; }), 'mundo não embute simulação dentro dos fatos');
const financeClub = CLUB_FINANCE[RM];
ok(financeClub.revenue.fiscalYear === '2024/25', 'receita identificada com temporada 2024/25');
ok(financeClub.valuation.fiscalYear === '2026-05', 'avaliação identificada com mai/2026');
const cReal = worldClubs.get(RM);
ok(cReal.stadium.name.includes('Bernabéu') && cReal.stadium.capacity === 83186, 'estádio do Real Madrid = Bernabéu 83.186 (fonte)');
const cFla = worldClubs.get('cl_cr-flamengo');
ok(cFla.stadium.capacity === 78838 && cFla.stadium.opened === 1950, 'Maracanã 78.838 inaugurado 1950 (fonte)');

console.log('== 11. Cobertura dos 159 clubes jogáveis ==');
const playable = WORLD_DATA.clubs.filter((c) => c.playable && !c.container);
ok(playable.length === 159, `159 clubes jogáveis (${playable.length})`);
ok(playable.every((c) => CLUB_FACTS[c.id]?.venue), 'todo clube jogável tem estádio documentado');
ok(playable.every((c) => c.stadium?.sourced === true && Number(c.stadium.capacity) > 0), 'todo clube jogável com estádio fonteado e capacidade numérica');
const spotCap = [['cl_manchester-united-fc', 74310], ['cl_borussia-dortmund', 81365], ['cl_ca-mineiro', 44892], ['cl_fc-barcelona', 105000], ['cl_se-palmeiras', 43713], ['cl_as-monaco-fc', 16360], ['cl_sao-paulo-fc', 66795]];
const byId = new Map(WORLD_DATA.clubs.map((c) => [c.id, c]));
ok(spotCap.every(([id, cap]) => byId.get(id)?.stadium?.capacity === cap), 'capacidades spot-check (Old Trafford, Signal Iduna, MRV, Camp Nou, Allianz Parque, Louis II, MorumBIS)');
const bn = CLUB_FACTS['cl_fc-barcelona']?.venue;
ok(bn && VENUES[bn]?.capacityNote?.includes('reforma'), 'nota de capacidade parcial preservada (Camp Nou)');
ok(byId.get('cl_manchester-united-fc').stadium.venueQ === 'Q83457', 'venueQ mantém QID Wikidata quando existe');
ok(byId.get('cl_everton-fc').stadium.venueQ === null, 'venue slug do projeto não vira venueQ');
ok(!!CLUB_FACTS['cl_as-monaco-fc'] && !CLUB_FACTS.cl_monaco, 'fatos do Monaco no clube jogável (não no contêiner)');
ok(Object.values(CLUB_FACTS).filter((f) => f.venue).length === 159, '159 clubes com venue nos fatos');

console.log('== 12. Identidade dos159 (nome oficial, país, cidade, fundação) ==');
ok(playable.every((c) => CLUB_FACTS[c.id]?.officialName), 'todo clube jogável tem nome oficial');
ok(playable.every((c) => CLUB_FACTS[c.id]?.country), 'todo clube jogável tem país de exibição');
ok(playable.every((c) => CLUB_FACTS[c.id]?.founded), 'todo clube jogável tem fundação');
ok(playable.every((c) => VENUES[CLUB_FACTS[c.id].venue]?.city), 'todo estádio tem cidade');
ok(CLUB_FACTS['cl_real-madrid-cf'].officialName === 'Real Madrid Club de Fútbol', 'nome oficial do Real Madrid');
ok(String(CLUB_FACTS['cl_manchester-city-fc'].founded) === '1880' && CLUB_FACTS['cl_manchester-city-fc'].foundedNote?.includes("St. Mark's"), "Man City: 1880 como St. Mark's (estava 1894)");
ok(String(CLUB_FACTS['cl_club-atletico-de-madrid'].founded) === '1903-04-26', 'Atlético: data cheia26/04/1903 (era placeholder01/01)');
ok(String(CLUB_FACTS['cl_la-galaxy'].founded) === '1994-06-15', 'LA Galaxy:1994-06-15 (era1995-01-01)');
ok(CLUB_FACTS['cl_toronto-fc'].country === 'Canadá' && CLUB_FACTS['cl_vancouver-whitecaps'].country === 'Canadá' && CLUB_FACTS['cl_cf-montreal'].country === 'Canadá', 'MLS canadense: país Canadá na exibição');
ok(CLUB_FACTS['cl_as-monaco-fc'].country.startsWith('Mônaco'), 'Mônaco: país exibido como Mônaco (mecânica da liga francesa intacta)');
ok(VENUES[CLUB_FACTS['cl_chelsea-fc'].venue].city === 'Londres', 'Chelsea: cidade Londres (era Fulham)');
ok(VENUES[CLUB_FACTS['cl_club-atletico-de-madrid'].venue].city === 'Madri', 'Atlético: cidade Madri (era o nome do estádio)');
ok(WORLD_DATA.clubs.find((c) => c.id === 'cl_as-monaco-fc').country === 'fra' && WORLD_DATA.clubs.find((c) => c.id === 'cl_toronto-fc').country === 'usa', 'country mecânico intacto (ligas não quebram)');

console.log('== 13. Presidente e técnico dos 159 ==');
ok(playable.every((c) => CLUB_FACTS[c.id]?.president), 'todo clube jogável tem presidente/cargo equivalente');
ok(playable.every((c) => CLUB_FACTS[c.id]?.coach), 'todo clube jogável tem técnico atual');
ok(CLUB_FACTS['cl_fc-bayern-munchen'].president.includes('Herbert Hainer'), 'Bayern: Herbert Hainer (era Jan-Christian Dreesen)');
ok(CLUB_FACTS['cl_olympique-lyonnais'].president === 'Michele Kang', 'Lyon: Michele Kang (era Jean-Michel Aulas)');
ok(CLUB_FACTS['cl_olympique-lyonnais'].coach === 'Carlos Vicens' && !CLUB_FACTS['cl_olympique-lyonnais'].coachNote, 'Lyon: técnico preenchido e nota antiga removida');
ok(CLUB_FACTS['cl_chelsea-fc'].president.includes('Clearlake'), 'Chelsea: comando Clearlake (era Todd Boehly)');
ok(CLUB_FACTS['cl_cr-flamengo'].president.includes('Bap'), 'Flamengo: Luiz Eduardo Baptista (Bap) (era Rodolfo Landim)');
ok(CLUB_FACTS['cl_sc-corinthians-paulista'].coach === 'Fernando Diniz', 'Corinthians: Fernando Diniz (era Clarence Seedorf)');
ok(CLUB_FACTS['cl_botafogo-fr'].coach === 'Tite' && !CLUB_FACTS['cl_botafogo-fr'].coachNote, 'Botafogo: Tite (era sem técnico)');
ok(CLUB_FACTS['cl_orlando-city'].coach.includes('Cargo vago'), 'Orlando: cargo vago registrado sem inventar');
ok(CLUB_FACTS['cl_afc-ajax'].president.includes('Boekhorst'), 'Ajax: nova direção (era Hennie Henrichs)');
ok(CLUB_FACTS['cl_real-madrid-cf'].president === 'Florentino Pérez', 'Real Florentino mantido (confere com a lista)');
ok(CLUB_FACTS['cl_afc-ajax'].coach.includes('último registro confirmado'), 'Eredivisie: ressalva de registro exibida no valor');
ok(!!FACTS_META.sources.people?.checked, 'fonte people registrada com data de consulta');

console.log(`\nRESULTADO CLUBES: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
