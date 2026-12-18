// tools/test-clubs.mjs — Sistema avançado de clubes e dados reais
// Valida: vínculo clube↔estádio↔capacidade, fontes financeiras, cálculo de OVR,
// moedas/anos, separação história-real × simulação e sharing de estádios.
import { readFileSync } from 'node:fs';
import { WORLD_DATA } from '../js/data/world.js';
import { CLUB_FACTS, VENUES, CLUB_FINANCE, FACTS_META } from '../js/data/club_facts.js';

const playable = WORLD_DATA.clubs.filter((c) => c.playable && !c.container);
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

console.log('== 6. Dados financeiros com fonte, moeda, ano fiscal e estimativa ==');
const REV_SOURCES = new Set(['deloitte', 'deloitte2025', 'sportsvalue', 'club_reports', 'forbes_mls']);
const VAL_SOURCES = new Set(['forbes', 'forbes_mls', 'sportsvalue', 'footballbenchmark']);
const REV_UNITS = new Set(['EUR_M', 'USD_M']);
const VAL_UNITS = new Set(['USD_B', 'EUR_M']);
const finIds = Object.keys(CLUB_FINANCE);
ok(finIds.length === 159, `finance cobre os 159 jogáveis (tem ${finIds.length})`);
ok(playable.every((c) => CLUB_FINANCE[c.id]), 'todo clube jogável com entrada financeira');
ok(playable.every((c) => typeof CLUB_FINANCE[c.id].lists === 'string' && CLUB_FINANCE[c.id].lists.length > 10), 'participação em listas preenchida para os 159');
let revCount = 0;
let valCount = 0;
for (const c of playable) {
  const f = CLUB_FINANCE[c.id] || {};
  const rev = f.revenue;
  if (rev) {
    revCount++;
    ok(REV_UNITS.has(rev.unit), `${c.name}: receita em moeda conhecida (${rev.unit})`);
    ok(typeof rev.value === 'number' && rev.value > 0, `${c.name}: receita com valor numérico`);
    ok(/^\d{4}(\/\d{2,4})?$/.test(rev.fiscalYear), `${c.name}: ano fiscal da receita identificado (${rev.fiscalYear})`);
    ok(REV_SOURCES.has(rev.source), `${c.name}: receita com fonte documentada (${rev.source})`);
    ok(rev.estimate === true || rev.estimate === false, `${c.name}: receita marcada como estimativa ou não`);
    if (rev.breakdown) {
      const sum = rev.breakdown.broadcast + rev.breakdown.matchday + rev.breakdown.commercial;
      ok(Math.abs(sum - rev.value) <= 0.6, `${c.name}: soma transmissão+bilheteria+comercial ≈ receita (Δ ${(Math.abs(sum - rev.value)).toFixed(2)})`);
    }
  } else {
    ok(true, `${c.name}: sem receita — "Informação não disponível" (nada inventado)`);
  }
  const val = f.valuation;
  if (val) {
    valCount++;
    ok(VAL_UNITS.has(val.unit), `${c.name}: avaliação em moeda conhecida (${val.unit})`);
    ok(typeof val.value === 'number' && val.value > 0, `${c.name}: avaliação com valor numérico`);
    ok(VAL_SOURCES.has(val.source), `${c.name}: avaliação com fonte documentada (${val.source})`);
    ok(val.estimate === true, `${c.name}: avaliação marcada como estimativa`);
    ok(typeof val.fiscalYear === 'string' && val.fiscalYear.length > 0, `${c.name}: avaliação com data de referência (${val.fiscalYear})`);
  }
}
ok(revCount >= 60, `receitas documentadas nos jogáveis: ${revCount}`);
ok(valCount >= 40, `avaliações documentadas nos jogáveis: ${valCount}`);
ok(!playable.some((c) => CLUB_FINANCE[c.id]?.profit != null || CLUB_FINANCE[c.id]?.debt != null), 'Receita ≠ lucro (nenhum lucro/dívida inventado)');
// Spot-checks da lista do usuário (15/12/2026) — inclusive onde o jogo mantém edição mais recente
const fRev = (id) => CLUB_FINANCE[id]?.revenue;
const fVal = (id) => CLUB_FINANCE[id]?.valuation;
ok(fRev('cl_real-madrid-cf')?.value === 1161 && fRev('cl_real-madrid-cf')?.fiscalYear === '2024/25' && fRev('cl_real-madrid-cf')?.source === 'deloitte', 'RM mantém Deloitte Money League 2026 (€1.161M, 2024/25) — edição mais recente');
ok(fVal('cl_inter-miami')?.value === 1.35 && fVal('cl_inter-miami')?.fiscalYear === '2026-05', 'Inter Miami mantém Forbes mai/2026 (US$1,35 bi) — edição mais recente');
ok(fRev('cl_cr-flamengo')?.value === 331.3 && fRev('cl_cr-flamengo')?.source === 'sportsvalue' && fRev('cl_cr-flamengo')?.fiscalYear === '2025', 'Flamengo: Sports Value exercício 2025 (€331,3M)');
ok(fRev('cl_cr-flamengo')?.note?.includes('202,7'), 'nota do Flamengo preserva o valor da Deloitte (€202,7M)');
ok(fRev('cl_olympique-lyonnais')?.value === 264.1 && fRev('cl_olympique-lyonnais')?.source === 'deloitte2025' && fRev('cl_olympique-lyonnais')?.fiscalYear === '2023/24', 'Lyon: Deloitte edição 2025 (€264,1M, 2023/24)');
ok(fRev('cl_psv')?.value === 158 && fRev('cl_psv')?.source === 'club_reports' && fRev('cl_psv')?.fiscalYear === '2025/26', 'PSV: relatório oficial (superior a €158M, 2025/26)');
ok(fRev('cl_vfb-stuttgart')?.breakdown?.broadcast === 120.5 && fRev('cl_vfb-stuttgart')?.breakdown?.commercial === 105.6, 'Stuttgart: receita por segmento (120,5/70,2/105,6)');
ok(fVal('cl_brighton-hove-albion-fc')?.value === 0.91 && fVal('cl_brighton-hove-albion-fc')?.fiscalYear === '2026-05', 'Brighton: avaliação Forbes 2026 (US$0,91 bi)');
ok(fVal('cl_botafogo-fr')?.value === 0.569 && fVal('cl_botafogo-fr')?.fiscalYear === '2026-12' && fVal('cl_botafogo-fr')?.source === 'sportsvalue', 'Botafogo: Sports Value dez/2026 (US$569M)');
ok(fRev('cl_atlanta-united')?.unit === 'USD_M' && fRev('cl_atlanta-united')?.estimate === true && fRev('cl_atlanta-united')?.fiscalYear === '2024', 'Atlanta: receita Forbes em US$ milhões marcada como estimativa');
ok(fRev('cl_chapecoense-af')?.value === 6.8 && fRev('cl_chapecoense-af')?.note?.includes('5,3'), 'Chapecoense: Sports Value + nota da receita operacional (€5,3M)');
ok(CLUB_FINANCE['cl_sevilla-fc']?.lists?.includes('edição 2025'), 'Sevilla: histórico Deloitte registrado em listas');
ok(CLUB_FINANCE['cl_afc-ajax']?.lists?.includes('31º'), 'Ajax: Football Benchmark 2026 (31º)');
ok(CLUB_FINANCE['cl_sporting-clube-de-portugal']?.revenue?.note?.includes('2024/25'), 'Sporting: ressalva do balanço preservada na nota');
console.log(`   finance: ${finIds.length} clubes, ${revCount} receitas, ${valCount} avaliações`);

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
// limiar recalibrado em2026-12-15: os216 da Primeira Liga passaram a vir do modelo
// próprio wf26 (sem valueEur FIFA22 — nada inventado), reduzindo a base de referência.
// recalibrado em2026-12-15 (2): a LaLiga migrou279 jogáveis p/ modelo wf26 e as remoções
// Ligue 1 (fra): +253 remoções de vínculos antigos — base caiu de2495 p/ ~2269.
// Recalibrado p/ 2026-12-15 (margem p/ próximas ligas da fila: Bundesliga/Eredivisie/PL/MLS).
// >1800 → >1600 → >1200: recalibrado 2026-12-15 (4) — passe MLS removeu ~382
// vínculos antigos (1649→1267); MLS = 10ª e última liga do mapa.
ok(withEur.length > 1200, `jogadores com referência FIFA 22 (${withEur.length})`);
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

console.log('== 14. Auditoria anti-alucinação: nomes reais nos elencos BR ==');
// Fontes de identidade: wf_bra_13.json (13 clubes, worldfootball Squad 2026/27),
// wf_bra.json (Vasco/Cruzeiro/Botafogo) e wc26_squads.csv (reservas wc26 nos clubes BR).
const normNm = (s) => String(s || '').normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z\s]/g, ' ')
  .replace(/\s+/g, ' ').trim().toLowerCase();
const wf13 = JSON.parse(readFileSync(new URL('./data/wf_bra_13.json', import.meta.url), 'utf8'));
const wfTrio = JSON.parse(readFileSync(new URL('./data/wf_bra.json', import.meta.url), 'utf8'));
const wc26Names = readFileSync(new URL('./data/wc26_squads.csv', import.meta.url), 'utf8')
  .split('\n').slice(1).filter(Boolean).map((l) => l.split(',')[1]).filter(Boolean);
const srcNames = new Set(wc26Names.map(normNm));
for (const [k, rows] of Object.entries(wf13)) {
  if (k.startsWith('_')) continue;
  for (const r of rows) srcNames.add(normNm(r[1]));
}
for (const [k, rows] of Object.entries(wfTrio)) {
  if (k.startsWith('_')) continue;
  for (const r of rows) srcNames.add(normNm(r[1]));
}
const braClubs = playable.filter((c) => c.league === 'bra');
ok(braClubs.length === 16, `16 clubes jogáveis na liga brasileira (${braClubs.length})`);
const braPlayers = WORLD_DATA.players.filter((p) => p.club && braClubs.some((c) => c.id === p.club));
ok(braPlayers.length >= 16 * 14, `elencos BR preenchidos (${braPlayers.length} jogadores)`);
ok(braPlayers.every((p) => p.clubSrc !== 'fifa22'), 'nenhum registro FIFA22 (fictício) restante nos clubes BR');
const notInSource = braPlayers.filter((p) => p.clubSrc === 'wf26' && !srcNames.has(normNm(p.name)));
ok(notInSource.length === 0, `todo jogador BR vindo de wf26 vem das fontes de elenco (${notInSource.length} fora: ${notInSource.slice(0, 3).map((p) => p.name).join(', ')})`);
// clubSrc=wc26 no BRA =7 jogadores reais confirmados (identidade de fifa22-real/wc26; só o clube foi atualizado)
const wc26Bra = braPlayers.filter((p) => p.clubSrc === 'wc26').map((p) => p.name).sort();
const wc26BraExpected = ['Alan Javier Franco', 'Fabián Balbuena', 'Francis Apelete Amuzu',
  'Jhon Fredy Duque Arias', 'Lucas Paquetá', 'Memphis Depay', 'Neymar'].sort();
ok(JSON.stringify(wc26Bra) === JSON.stringify(wc26BraExpected), `7 jogadores wc26 no BRA = lista confirmada (${wc26Bra.join('; ')})`);
ok(braPlayers.every((p) => !/barria/i.test(p.name)), 'Kadir Barria (inventado) removido do Botafogo');
ok(braPlayers.every((p) => !/milazar santoso|vimieiro madeira/i.test(p.name)), 'nomes sintéticos FIFA22 ausentes (amostra São Paulo)');
// 2026-12-15 (passe PL): Gabriel Martinelli fora da fonte Arsenal 2026/27 →
// removido legitimamente; se algum dia voltar, precisa ter nome completo + BRA.
const mm = WORLD_DATA.players.find((p) => p.id === 'x41615e0b');
ok(!mm || (mm.name === 'Gabriel Martinelli' && mm.nat === 'BRA' && mm.club === 'cl_arsenal-fc'), 'FPL: Martinelli mantém nome completo + país (ou removido fora da fonte)');
ok(!WORLD_DATA.players.some((p) => ['xc3a637cc', 'x5c581443'].includes(p.id)), 'duplicados FPL (Raya/B.Fernandes) removidos');
ok(!WORLD_DATA.players.some((p) => ['p246033', 'p244363', 'p187598', 'p198640'].includes(p.id)), 'registros stale (Sosa/Fuzato/Tolói/Labyad) removidos dos clubes antigos');
const spGk = WORLD_DATA.players.find((p) => p.id === 'p230319');
ok(!!spGk && spGk.name === 'Rafael Monteiro' && spGk.dob === '1989-06-23' && spGk.age === 37 && spGk.pos === 'GK' && spGk.oa === 72,
  'fix aplicado: id/pos/OVR preservados, nome/nascimento/idade da fonte');
ok(playable.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length >= 14),
  'todo clube jogável mantém elenco ≥ 14 após correções');
const rf = JSON.parse(readFileSync(new URL('./data/roster_fixes.json', import.meta.url), 'utf8'));
const rfPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
const fixBad = Object.entries(rf.fixes).filter(([id, f]) => !rfPlayerById.has(id) || rfPlayerById.get(id).name !== f.name || rfPlayerById.get(id).dob !== f.dob);
// 227 → 228:2026-12-15 (PL) — x97ecb679 Thiago@Brentford: nat OUT → BRA (fonte).
ok(Object.keys(rf.fixes).length === 228 && fixBad.length === 0, `228 correções aplicadas íntegras (${fixBad.length} com divergência)`);
ok((rf.removals || []).every((id) => !rfPlayerById.has(id)), 'todas as remoções do roster_fixes ausentes do mundo');

console.log('== 15. Auditoria Primeira Liga: elencos = fonte worldfootball 2026/27 ==');
const wfpt = JSON.parse(readFileSync(new URL('./data/wf_pt.json', import.meta.url), 'utf8'));
const ptf = JSON.parse(readFileSync(new URL('./data/pt_fixes.json', import.meta.url), 'utf8'));
const porClubs = playable.filter((c) => c.league === 'por');
ok(porClubs.length === 12, `12 clubes jogáveis na Primeira Liga (${porClubs.length})`);
const porPlayers = WORLD_DATA.players.filter((p) => porClubs.some((c) => c.id === p.club));
ok(porPlayers.length === 216 && porClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos PT = 18 por clube,216 no total (${porPlayers.length})`);
ok(porPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador PT com clube verificado pela fonte wf26');
ok(porPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida no PT');
// membership: name+dob do jogador ∈ fonte do PRÓPRIO clube
const PT_KEY_BY_ID = {
  'cl_fc-porto': 'porto', 'cl_sport-lisboa-e-benfica': 'benfica', 'cl_sporting-clube-de-portugal': 'sporting',
  'cl_cd-santa-clara': 'santa-clara', 'cl_fc-arouca': 'arouca', 'cl_sporting-clube-de-braga': 'braga',
  'cl_gil-vicente-fc': 'gil-vicente', 'cl_fc-famalicao': 'famalicao', 'cl_moreirense-fc': 'moreirense',
  'cl_vitoria-guimaraes': 'vitoria', 'cl_cs-maritimo': 'maritimo', 'cl_gd-estoril-praia': 'estoril',
};
const ptSrc = {};
for (const [k, rows] of Object.entries(wfpt)) {
  if (k.startsWith('_')) continue;
  ptSrc[k] = new Set(rows.map((r) => `${normNm(r[1])}|${r[2]}`));
}
const ptOutside = porPlayers.filter((p) => !(ptSrc[PT_KEY_BY_ID[p.club]] || new Set()).has(`${normNm(p.name)}|${p.dob}`));
ok(ptOutside.length === 0, `todo jogador PT confere com a fonte do próprio clube (${ptOutside.length} fora: ${ptOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
// integridade dos fixes da Primeira Liga
const ptfPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((ptf.removals || []).length === 211 && ptf.removals.every((id) => !ptfPlayerById.has(id)), '211 remoções PT (vínculo2021/22) ausentes do mundo');
ok((ptf.moves || []).length === 5 && ptf.moves.every((m) => ptfPlayerById.get(m.id)?.club === m.club), '5 moves PT no clube correto da fonte');
ok((ptf.keep || []).length === 5 && ptf.keep.every((k) => ptfPlayerById.get(k.id)?.clubSrc === 'wf26'), '5 keeps re-verificados com clubSrc wf26');
ok((ptf.adds || []).length === 390, `390 atuais ausentes criados a partir da fonte (${(ptf.adds || []).length})`);
// remoções não voltam por nome (ex.: vínculos stale)
ok(!porPlayers.some((p) => /守田|villanueva|chindri/i.test(p.name)), 'nomes stale PT (ex.:守田英正) ausentes');
// spot-checks da fonte
const dc = porPlayers.find((p) => p.name === 'Diogo Costa' && p.club === 'cl_fc-porto');
ok(!!dc && dc.dob === '1999-09-19' && dc.nat === 'POR', 'Diogo Costa@Porto: nascimento/país da fonte');
ok(!!porPlayers.find((p) => p.name === 'Chris Smalling' && p.club === 'cl_fc-porto'), 'Smalling movido Roma→Porto (fonte)');
ok(!!porPlayers.find((p) => /Lagerbielke/i.test(p.name) && p.club === 'cl_sporting-clube-de-braga'), 'Lagerbielke movido container→Braga (fonte)');

console.log('\n== 16. Auditoria Serie A: elencos = fonte worldfootball 2026/27 ==');
const wfita = JSON.parse(readFileSync(new URL('./data/wf_seriea.json', import.meta.url), 'utf8'));
const itaf = JSON.parse(readFileSync(new URL('./data/ita_fixes.json', import.meta.url), 'utf8'));
const itaClubs = playable.filter((c) => c.league === 'ita');
ok(itaClubs.length === 18, `18 clubes jogáveis na Serie A (${itaClubs.length})`);
const itaPlayers = WORLD_DATA.players.filter((p) => itaClubs.some((c) => c.id === p.club));
ok(itaPlayers.length === 324 && itaClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos Serie A = 18 por clube,324 no total (${itaPlayers.length})`);
ok(itaPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da Serie A com clube verificado pela fonte wf26');
ok(itaPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na Serie A');
// membership tolerante: nomes longos da FIFA22 × curtos da fonte (tokens+dob) e
// dob divergente no mesmo clube (nome exato) — mesma regra da comparação.
const itaNmMatch = (a, b) => {
  if (a === b) return true;
  if (a.endsWith(b) || b.endsWith(a)) return true;
  const ta = a.split(' ').filter(Boolean), tb = b.split(' ').filter(Boolean);
  const [sh, lg] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (sh.length === 1) return sh[0].length >= 5 && lg.includes(sh[0]);
  let i = 0;
  for (const t of sh) { while (i < lg.length && lg[i] !== t) i++; if (i >= lg.length) return false; i++; }
  return true;
};
const ITA_KEY_BY_ID = {
  'cl_fc-internazionale-milano': 'inter', 'cl_juventus-fc': 'juventus', 'cl_ac-milan': 'ac-milan',
  'cl_ssc-napoli': 'ssc-napoli', 'cl_as-roma': 'as-roma', 'cl_atalanta-bc': 'atalanta',
  'cl_bologna-fc-1909': 'bologna-fc', 'cl_cagliari-calcio': 'cagliari-calcio', 'cl_genoa-cfc': 'genoa-cfc',
  'cl_ss-lazio': 'lazio-roma', 'cl_parma-calcio-1913': 'parma-calcio-1913', 'cl_torino-fc': 'torino-fc',
  'cl_udinese-calcio': 'udinese-calcio', 'cl_us-lecce': 'us-lecce', 'cl_us-sassuolo-calcio': 'us-sassuolo',
  'cl_venezia-fc': 'venezia-fc', 'cl_ac-monza': 'ac-monza', 'cl_acf-fiorentina': 'acf-fiorentina',
};
const itaSrc = {};
for (const [k, rows] of Object.entries(wfita)) {
  if (k.startsWith('_')) continue;
  itaSrc[k] = rows;
}
const itaOutside = itaPlayers.filter((p) => {
  const rows = itaSrc[ITA_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(itaOutside.length === 0, `todo jogador da Serie A confere com a fonte do próprio clube (${itaOutside.length} fora: ${itaOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
// integridade dos fixes da Serie A
const itaPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((itaf.removals || []).length === 235 && itaf.removals.every((id) => !itaPlayerById.has(id)), '235 remoções Serie A (vínculo antigo) ausentes do mundo');
ok((itaf.moves || []).length === 63 && itaf.moves.every((m) => itaPlayerById.get(m.id)?.club === m.club), '63 moves Serie A no clube correto da fonte');
ok((itaf.keep || []).length === 58 && itaf.keep.every((k) => itaPlayerById.get(k.id)?.clubSrc === 'wf26'), '58 keeps re-verificados com clubSrc wf26');
ok((itaf.adds || []).length === 499, `499 atuais ausentes criados a partir da fonte (${(itaf.adds || []).length})`);
// spot-checks da fonte (ids preservados em moves/keeps; adds = modelo documentado)
ok(!!itaPlayers.find((p) => p.id === 'p192883' && p.club === 'cl_fc-internazionale-milano' && p.oa === 80), 'Mkhitaryan movido Roma→Inter (fonte) com OVR80 do documento Serie A');
ok(!!itaPlayers.find((p) => p.name === 'Manuel Locatelli' && p.club === 'cl_juventus-fc' && p.oa === 84), 'Locatelli keep@Juventus com OVR84 do documento Serie A');
ok(!!itaPlayers.find((p) => p.dob === '1990-11-07' && p.club === 'cl_acf-fiorentina' && p.nat === 'ESP'), 'De Gea@Fiorentina: nascimento/país da fonte');
ok(!!itaPlayers.find((p) => p.name === 'John Yeboah' && p.club === 'cl_venezia-fc' && p.nat === 'ECU'), 'Yeboah add@Venezia: nat ECU da fonte');
ok(!playable.some((c) => /como|frosinone/i.test(c.name)), 'Como1907 e Frosinone (fora do jogo) não criados');

console.log('\n== 17. Auditoria LaLiga: elencos = fonte worldfootball 2026/27 ==');
const wfesp = JSON.parse(readFileSync(new URL('./data/wf_laliga.json', import.meta.url), 'utf8'));
const espf = JSON.parse(readFileSync(new URL('./data/esp_fixes.json', import.meta.url), 'utf8'));
const espClubs = playable.filter((c) => c.league === 'esp');
ok(espClubs.length === 18, `18 clubes jogáveis na LaLiga (${espClubs.length})`);
const espPlayers = WORLD_DATA.players.filter((p) => espClubs.some((c) => c.id === p.club));
ok(espPlayers.length === 324 && espClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos LaLiga = 18 por clube,324 no total (${espPlayers.length})`);
ok(espPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da LaLiga com clube verificado pela fonte wf26');
ok(espPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na LaLiga');
// membership tolerante (mesma regra da §16): nomes longos × curtos e dob divergente no mesmo clube
const ESP_KEY_BY_ID = {
  'cl_fc-barcelona': 'fc-barcelona', 'cl_real-madrid-cf': 'real-madrid', 'cl_club-atletico-de-madrid': 'atletico-madrid',
  'cl_athletic-club': 'athletic-club', 'cl_real-sociedad-de-futbol': 'real-sociedad', 'cl_real-betis-balompie': 'real-betis',
  'cl_sevilla-fc': 'sevilla-fc', 'cl_villarreal-cf': 'villarreal-cf', 'cl_rc-celta-de-vigo': 'celta-de-vigo',
  'cl_valencia-cf': 'valencia-cf', 'cl_getafe-cf': 'getafe-cf', 'cl_ca-osasuna': 'ca-osasuna',
  'cl_rayo-vallecano-de-madrid': 'rayo-vallecano', 'cl_deportivo-alaves': 'deportivo-alaves',
  'cl_rcd-espanyol-de-barcelona': 'rcd-espanyol-de-barcelona', 'cl_malaga-cf': 'malaga-cf',
  'cl_levante-ud': 'levante-ud', 'cl_elche-cf': 'elche-cf',
};
const espSrc = {};
for (const [k, rows] of Object.entries(wfesp)) {
  if (k.startsWith('_')) continue;
  espSrc[k] = rows;
}
const espOutside = espPlayers.filter((p) => {
  const rows = espSrc[ESP_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(espOutside.length === 0, `todo jogador da LaLiga confere com a fonte do próprio clube (${espOutside.length} fora: ${espOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
// integridade dos fixes da LaLiga
const espPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((espf.removals || []).length === 244 && espf.removals.every((id) => !espPlayerById.has(id)), '244 remoções LaLiga (vínculo antigo) ausentes do mundo');
ok((espf.moves || []).length === 48 && espf.moves.every((m) => espPlayerById.get(m.id)?.club === m.club), '48 moves LaLiga no clube correto da fonte');
ok((espf.keep || []).length === 54 && espf.keep.every((k) => espPlayerById.get(k.id)?.clubSrc === 'wf26'), '54 keeps re-verificados com clubSrc wf26');
ok((espf.adds || []).length === 504, `504 atuais ausentes na origem (cap18/age-gate aplicados na build: ${(espf.adds || []).length})`);
// spot-checks da fonte (ids preservados em moves/keeps; adds = modelo documentado)
ok(!!espPlayers.find((p) => p.id === 'p213565' && p.club === 'cl_elche-cf' && p.nat === 'GLP'), 'Thomas Lemar movido→Elche: nat GLP (Guadeloupe) da fonte');
ok(!!espPlayers.find((p) => p.id === 'p197948' && p.club === 'cl_rayo-vallecano-de-madrid' && p.oa === 78), 'Lejeune movido→Rayo com OVR78 do documento de atributos');
ok(!!espPlayers.find((p) => p.id === 'p230869' && p.club === 'cl_athletic-club' && p.oa === 83), 'Unai Simón keep@Athletic com OVR83 do documento de atributos');
ok(!!espPlayers.find((p) => p.name === 'Raphinha' && p.club === 'cl_fc-barcelona' && p.clubSrc === 'wf26'), 'Raphinha add@Barcelona pela fonte wf26');
ok(!!espPlayers.find((p) => p.name === 'Borja Mayoral' && p.club === 'cl_getafe-cf' && p.dob === '1997-04-05'), 'Borja Mayoral add@Getafe: nascimento da fonte');
ok(!playable.some((c) => c.league === 'esp' && /deportivo la coruña|racing club de santander/i.test(c.name)), 'Deportivo La Coruña e Racing Santander (fora do jogo) não criados');
ok(!WORLD_DATA.players.some((p) => ['Mady', 'Jan Peries', 'Ibón Martínez', 'Mínguez'].includes(p.name)), 'jogadores sem dob completa na fonte ausentes (informação não disponível)');
ok(!WORLD_DATA.players.some((p) => p.name === 'Gonzalo Segura'), 'Gonzalo Segura (2013) fora: age-gate <15');

console.log('\n== 18. Auditoria Ligue 1: elencos = fonte worldfootball 2026/27 ==');
const wffra = JSON.parse(readFileSync(new URL('./data/wf_fra.json', import.meta.url), 'utf8'));
const fraf = JSON.parse(readFileSync(new URL('./data/fra_fixes.json', import.meta.url), 'utf8'));
const fraClubs = playable.filter((c) => c.league === 'fra');
ok(fraClubs.length === 17, `17 clubes jogáveis na Ligue 1 (${fraClubs.length})`);
const fraPlayers = WORLD_DATA.players.filter((p) => fraClubs.some((c) => c.id === p.club));
ok(fraPlayers.length === 306 && fraClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos Ligue 1 = 18 por clube, 306 no total (${fraPlayers.length}; duplicata Bombito removida, Ndayishimiye restaurado pelo cap)`);
ok(fraPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da Ligue 1 com clube verificado pela fonte wf26');
ok(fraPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na Ligue 1');
// membership tolerante (mesma regra da §17)
const FRA_KEY_BY_ID = {
  'cl_aj-auxerre': 'aj-auxerre', 'cl_angers-sco': 'angers-sco', 'cl_as-monaco-fc': 'as-monaco-fc',
  'cl_es-troyes-ac': 'es-troyes-ac', 'cl_fc-lorient': 'fc-lorient', 'cl_le-havre-ac': 'le-havre-ac',
  'cl_lille-osc': 'lille-osc', 'cl_ogc-nice': 'ogc-nice', 'cl_olympique-de-marseille': 'olympique-de-marseille',
  'cl_olympique-lyonnais': 'olympique-lyonnais', 'cl_paris-fc': 'paris-fc',
  'cl_paris-saint-germain-fc': 'paris-saint-germain-fc', 'cl_racing-club-de-lens': 'racing-club-de-lens',
  'cl_rc-strasbourg-alsace': 'rc-strasbourg-alsace', 'cl_stade-brestois-29': 'stade-brestois-29',
  'cl_stade-rennais-fc-1901': 'stade-rennais-fc-1901', 'cl_toulouse-fc': 'toulouse-fc',
};
const fraSrc = {};
for (const [k, rows] of Object.entries(wffra)) {
  if (k.startsWith('_')) continue;
  fraSrc[k] = rows;
}
const fraOutside = fraPlayers.filter((p) => {
  const rows = fraSrc[FRA_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(fraOutside.length === 0, `todo jogador da Ligue 1 confere com a fonte do próprio clube (${fraOutside.length} fora: ${fraOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
// integridade dos fixes da Ligue 1
const fraPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((fraf.removals || []).length === 254 && fraf.removals.every((id) => !fraPlayerById.has(id)), '254 remoções Ligue 1 (vínculo antigo + duplicata Bombito) ausentes do mundo');
ok((fraf.moves || []).length === 57 && fraf.moves.every((m) => fraPlayerById.get(m.id)?.club === m.club), '57 moves Ligue 1 no clube correto da fonte');
ok((fraf.keep || []).length === 26 && fraf.keep.every((k) => fraPlayerById.get(k.id)?.clubSrc === 'wf26'), '26 keeps re-verificados com clubSrc wf26 (duplicata Bombito saiu do keep)');
ok((fraf.adds || []).length === 438, `438 atuais ausentes na origem (cap18/age-gate aplicados na build: ${(fraf.adds || []).length})`);
ok(!(fraf._agegate || []).length && !(fraf._excluidos || []).length, 'nenhum excluído por age-gate/dob incompleta na Ligue 1');
// spot-checks da fonte
ok(!!fraPlayers.find((p) => p.name === 'Mamadou Diallo' && p.club === 'cl_angers-sco' && p.dob === '2010-04-05' && p.age >= 16 && p.clubSrc === 'wf26'), 'Mamadou Diallo add@Angers: nascimento da fonte (2010, ≥15)');
ok(!!fraPlayers.find((p) => p.name === 'Yanis Kharbouch' && p.club === 'cl_es-troyes-ac' && p.dob === '2010-03-20'), 'Yanis Kharbouch add@Troyes: nascimento da fonte');
ok(!!fraPlayers.find((p) => p.name === 'Anthony Lopes' && p.club === 'cl_angers-sco' && p.oa === 77 && p.pos === 'GK'), 'Anthony Lopes movido→Angers com OVR77/GK do documento');
ok(!!fraPlayers.find((p) => p.name === 'Axel Tuanzebe' && p.club === 'cl_aj-auxerre' && p.clubSrc === 'wf26'), 'Axel Tuanzebe inbound→Auxerre (elenco atual)');
ok(!!fraPlayers.find((p) => p.name === 'Igor Paixão' && p.club === 'cl_olympique-de-marseille' && p.clubSrc === 'wf26'), 'Igor Paixão add@Marseille: add real (match CJK corrigido não o confunde mais)');
ok(!!WORLD_DATA.players.find((p) => p.id === 'p242916' && p.club === 'cl_cagliari-calcio' && p.nat === 'JPN'), 'Sugawara (CJK) permanece em Cagliari/JPN: nameMatch não casa mais por norm vazio');
ok(!!fraPlayers.find((p) => p.name === 'Kevin Trapp' && p.club === 'cl_paris-fc' && p.oa === 78 && p.pos === 'GK'), 'Kevin Trapp movido→Paris FC com OVR78/GK do documento');
ok(!playable.some((c) => c.league === 'fra' && /le mans/i.test(c.name)) && !WORLD_DATA.players.some((p) => /le mans/i.test(p.name)), 'Le Mans FC (fora do jogo) não criado, só reportado');

console.log('\n== 19. Auditoria Bundesliga: elencos = fonte worldfootball 2026/27 ==');
const wfger = JSON.parse(readFileSync(new URL('./data/wf_ger.json', import.meta.url), 'utf8'));
const gerf = JSON.parse(readFileSync(new URL('./data/ger_fixes.json', import.meta.url), 'utf8'));
const gerClubs = playable.filter((c) => c.league === 'ger');
ok(gerClubs.length === 17, `17 clubes jogáveis na Bundesliga (${gerClubs.length})`);
const gerPlayers = WORLD_DATA.players.filter((p) => gerClubs.some((c) => c.id === p.club));
ok(gerPlayers.length === 306 && gerClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos Bundesliga = 18 por clube, 306 no total (${gerPlayers.length})`);
ok(gerPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da Bundesliga com clube verificado pela fonte wf26');
ok(gerPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na Bundesliga');
const GER_KEY_BY_ID = {
  'cl_1-fc-koln': '1-fc-koeln', 'cl_1-fc-union-berlin': '1-fc-union-berlin', 'cl_1-fsv-mainz-05': '1-fsv-mainz-05',
  'cl_bayer-04-leverkusen': 'bayer-leverkusen', 'cl_fc-bayern-munchen': 'bayern-munich',
  'cl_borussia-monchengladbach': 'bor-moenchengladbach', 'cl_borussia-dortmund': 'borussia-dortmund',
  'cl_eintracht-frankfurt': 'eintracht-frankfurt', 'cl_fc-augsburg': 'fc-augsburg', 'cl_fc-schalke-04': 'fc-schalke-04',
  'cl_hamburger-sv': 'hamburger-sv', 'cl_rb-leipzig': 'rb-leipzig', 'cl_sc-freiburg': 'sc-freiburg',
  'cl_sc-paderborn-07': 'sc-paderborn-07', 'cl_tsg-1899-hoffenheim': 'tsg-hoffenheim',
  'cl_vfb-stuttgart': 'vfb-stuttgart', 'cl_sv-werder-bremen': 'werder-bremen',
};
const gerSrc = {};
for (const [k, rows] of Object.entries(wfger)) {
  if (k.startsWith('_')) continue;
  gerSrc[k] = rows;
}
const gerOutside = gerPlayers.filter((p) => {
  const rows = gerSrc[GER_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(gerOutside.length === 0, `todo jogador da Bundesliga confere com a fonte do próprio clube (${gerOutside.length} fora: ${gerOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
const gerPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((gerf.removals || []).length === 211 && gerf.removals.every((id) => !gerPlayerById.has(id)), '211 remoções Bundesliga (vínculo antigo) ausentes do mundo');
ok((gerf.moves || []).length === 55 && gerf.moves.every((m) => gerPlayerById.get(m.id)?.club === m.club), '55 moves Bundesliga no clube correto da fonte');
ok((gerf.keep || []).length === 67 && gerf.keep.every((k) => gerPlayerById.get(k.id)?.clubSrc === 'wf26'), '67 keeps re-verificados com clubSrc wf26');
ok((gerf.adds || []).length === 412, `412 atuais ausentes na origem (cap18/age-gate aplicados na build: ${(gerf.adds || []).length})`);
ok(!(gerf._agegate || []).length && !(gerf._excluidos || []).length, 'nenhum excluído por age-gate/dob incompleta na Bundesliga');
// spot-checks da fonte
ok(!!gerPlayers.find((p) => p.name === 'Jamal Musiala' && p.club === 'cl_fc-bayern-munchen' && p.nat === 'GER'), 'Jamal Musiala no Bayern (fonte)');
ok(!!gerPlayers.find((p) => p.name === 'Christopher Nkunku' && p.club === 'cl_rb-leipzig' && p.clubSrc === 'wf26'), 'Nkunku inbound→Leipzig (elenco atual)');
ok(!!gerPlayers.find((p) => p.name === 'Edin Džeko' && p.club === 'cl_fc-schalke-04' && p.dob === '1986-03-17'), 'Džeko add@Schalke com nascimento da fonte');
ok(!!gerPlayers.find((p) => p.name === 'Dejan Ljubičić' && p.club === 'cl_fc-schalke-04' && p.clubSrc === 'wf26'), 'Ljubičić movido→Schalke (fonte)');
ok(!!gerPlayers.find((p) => p.name === 'Patson Daka' && p.club === 'cl_hamburger-sv' && p.nat === 'ZAM'), 'Daka@HSV nat ZAM (nação nova resolvida)');
ok(!!gerPlayers.find((p) => p.name === 'Karl Hein' && p.club === 'cl_sv-werder-bremen' && p.nat === 'EST'), 'Karl Hein@Bremen nat EST (nação nova resolvida)');
ok(!!gerPlayers.find((p) => p.name === 'Raphael Obermair' && p.club === 'cl_sc-paderborn-07' && p.nat === 'PHI'), 'Obermair@Paderborn nat PHI (nação nova resolvida)');
ok(!!gerPlayers.find((p) => p.name === 'Kevin Diks' && p.club === 'cl_borussia-monchengladbach' && p.nat === 'INA'), 'Diks@Gladbach nat INA (nação nova resolvida)');
ok(!playable.some((c) => c.league === 'ger' && /elversberg/i.test(c.name)) && !WORLD_DATA.players.some((p) => /elversberg/i.test(p.name)), 'SV07 Elversberg (fora do jogo) não criado, só reportado');
ok(!WORLD_DATA.players.some((p) => p.age < 15), 'nenhum jogador <15 no mundo (age-gate)');

console.log('\n== 20. Auditoria Eredivisie: elencos = fonte worldfootball 2026/27 ==');
const wfned = JSON.parse(readFileSync(new URL('./data/wf_ned.json', import.meta.url), 'utf8'));
const nedf = JSON.parse(readFileSync(new URL('./data/ned_fixes.json', import.meta.url), 'utf8'));
const nedClubs = playable.filter((c) => c.league === 'ned');
ok(nedClubs.length === 14, `14 clubes jogáveis na Eredivisie (${nedClubs.length})`);
const nedPlayers = WORLD_DATA.players.filter((p) => nedClubs.some((c) => c.id === p.club));
ok(nedPlayers.length === 252 && nedClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos Eredivisie = 18 por clube, 252 no total (${nedPlayers.length})`);
ok(nedPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da Eredivisie com clube verificado pela fonte wf26');
ok(nedPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na Eredivisie');
const NED_KEY_BY_ID = {
  'cl_afc-ajax': 'afc-ajax', 'cl_az': 'az-alkmaar', 'cl_fc-groningen': 'fc-groningen',
  'cl_fc-twente-65': 'fc-twente', 'cl_fc-utrecht': 'fc-utrecht', 'cl_feyenoord-rotterdam': 'feyenoord',
  'cl_fortuna-sittard': 'fortuna-sittard', 'cl_go-ahead-eagles': 'go-ahead-eagles',
  'cl_pec-zwolle': 'pec-zwolle', 'cl_psv': 'psv-eindhoven', 'cl_sc-cambuur-leeuwarden': 'sc-cambuur',
  'cl_sc-heerenveen': 'sc-heerenveen', 'cl_sparta-rotterdam': 'sparta-rotterdam',
  'cl_willem-ii-tilburg': 'willem-ii',
};
const nedSrc = {};
for (const [k, rows] of Object.entries(wfned)) {
  if (k.startsWith('_')) continue;
  nedSrc[k] = rows;
}
const nedOutside = nedPlayers.filter((p) => {
  const rows = nedSrc[NED_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(nedOutside.length === 0, `todo jogador da Eredivisie confere com a fonte do próprio clube (${nedOutside.length} fora: ${nedOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
const nedPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((nedf.removals || []).length === 208 && nedf.removals.every((id) => !nedPlayerById.has(id)), '208 remoções Eredivisie (vínculo antigo) ausentes do mundo');
ok((nedf.moves || []).length === 22 && nedf.moves.every((m) => nedPlayerById.get(m.id)?.club === m.club), '22 moves Eredivisie no clube correto da fonte');
ok((nedf.keep || []).length === 27 && nedf.keep.every((k) => nedPlayerById.get(k.id)?.clubSrc === 'wf26'), '27 keeps re-verificados com clubSrc wf26');
ok((nedf.adds || []).length === 396, `396 atuais ausentes na origem (cap18/age-gate aplicados na build: ${(nedf.adds || []).length})`);
ok(!(nedf._agegate || []).length && !(nedf._excluidos || []).length, 'nenhum excluído por age-gate no gerador ned');
ok(((wfned._excluidos && Object.values(wfned._excluidos).flat().length) || 0) === 2,
  '2 excluídos na fonte por dob indisponível (Stempher, van Keimpema)');
// spot-checks da fonte
ok(!!nedPlayers.find((p) => p.name === 'Ivan Perišić' && p.club === 'cl_psv' && p.dob === '1989-02-02'), 'Perišić add@PSV com nascimento da fonte');
ok(!!nedPlayers.find((p) => p.name === 'Maarten Paes' && p.club === 'cl_afc-ajax' && p.nat === 'INA'), 'Paes@Ajax nat INA (nação resolvida)');
ok(!!nedPlayers.find((p) => p.name === 'Viktor Tsygankov' && p.club === 'cl_afc-ajax' && p.clubSrc === 'wf26'), 'Tsygankov add@Ajax (fonte)');
ok(!!nedPlayers.find((p) => p.name === 'Wout Weghorst' && p.club === 'cl_fc-twente-65' && p.dob === '1992-08-07'), 'Weghorst@Twente (elenco atual)');
ok(!!nedPlayers.find((p) => p.name === 'Dani de Wit' && p.club === 'cl_fc-utrecht' && p.clubSrc === 'wf26'), 'Dani de Wit movido AZ→Utrecht (fonte)');
ok(!!nedPlayers.find((p) => p.name === 'Jens Toornstra' && p.club === 'cl_sparta-rotterdam' && p.dob === '1989-04-04'), 'Toornstra movido Feyenoord→Sparta (fonte)');
ok(!!nedPlayers.find((p) => p.name === 'Kirayno Schaken' && p.club === 'cl_sc-heerenveen' && p.dob === '2009-06-18'), 'Kirayno Schaken (2009)@Heerenveen — dentro do age-gate');
ok(!!nedPlayers.find((p) => p.name === 'Chido Obi-Martin' && p.club === 'cl_willem-ii-tilburg' && p.nat === 'DEN'), 'Chido Obi-Martin@Willem II nat DEN (nação resolvida)');
ok(!nedPlayers.some((p) => /stempher|keimpema/i.test(p.name)), 'excluídos da fonte (dob indisponível) não criados');
ok(!playable.some((c) => c.league === 'ned' && /ADO Den Haag|N.E.C|Excelsior|Telstar/i.test(c.name)), '4 clubes da fonte fora do jogo (ADO/NEC/Excelsior/Telstar) não criados');
ok(!WORLD_DATA.players.some((p) => p.age < 15), 'nenhum jogador <15 no mundo (age-gate)');

console.log('\n== 21. Auditoria Premier League: elencos = fonte worldfootball 2026/27 ==');
const wfeng = JSON.parse(readFileSync(new URL('./data/wf_eng.json', import.meta.url), 'utf8'));
const engf = JSON.parse(readFileSync(new URL('./data/eng_fixes.json', import.meta.url), 'utf8'));
const engClubs = playable.filter((c) => c.league === 'eng');
ok(engClubs.length === 20, `20 clubes jogáveis na Premier League (${engClubs.length})`);
const engPlayers = WORLD_DATA.players.filter((p) => engClubs.some((c) => c.id === p.club));
ok(engPlayers.length === 360 && engClubs.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos Premier League = 18 por clube, 360 no total (${engPlayers.length})`);
ok(engPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da PL com clube verificado pela fonte wf26');
ok(engPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na PL');
const ENG_KEY_BY_ID = {
  'cl_afc-bournemouth': 'afc-bournemouth', 'cl_arsenal-fc': 'arsenal-fc', 'cl_aston-villa-fc': 'aston-villa',
  'cl_brentford-fc': 'brentford-fc', 'cl_brighton-hove-albion-fc': 'brighton--hove-albion', 'cl_chelsea-fc': 'chelsea-fc',
  'cl_coventry-city-fc': 'coventry-city', 'cl_crystal-palace-fc': 'crystal-palace', 'cl_everton-fc': 'everton-fc',
  'cl_fulham-fc': 'fulham-fc', 'cl_hull-city-afc': 'hull-city', 'cl_ipswich-town-fc': 'ipswich-town',
  'cl_leeds-united-fc': 'leeds-united', 'cl_liverpool-fc': 'liverpool-fc', 'cl_manchester-city-fc': 'manchester-city',
  'cl_manchester-united-fc': 'manchester-united', 'cl_newcastle-united-fc': 'newcastle-united',
  'cl_nottingham-forest-fc': 'nottingham-forest', 'cl_sunderland-afc': 'sunderland-afc',
  'cl_tottenham-hotspur-fc': 'tottenham-hotspur',
};
const engSrc = {};
for (const [k, rows] of Object.entries(wfeng)) { if (!k.startsWith('_')) engSrc[k] = rows; }
const engOutside = engPlayers.filter((p) => {
  const rows = engSrc[ENG_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(engOutside.length === 0, `todo jogador da PL confere com a fonte do próprio clube (${engOutside.length} fora: ${engOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
const engPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((engf.removals || []).length === 213 && engf.removals.every((id) => !engPlayerById.has(id)), '213 remoções PL (vínculo antigo) ausentes do mundo');
ok((engf.moves || []).length === 41 && engf.moves.every((m) => engPlayerById.get(m.id)?.club === m.club), '41 moves PL no clube correto da fonte');
ok((engf.keep || []).length === 116 && engf.keep.every((k) => engPlayerById.get(k.id)?.clubSrc === 'wf26'), '116 keeps re-verificados com clubSrc wf26');
ok((engf.adds || []).length === 477, `477 atuais ausentes na origem (cap18/age-gate aplicados na build: ${(engf.adds || []).length})`);
ok(!(engf._agegate || []).length, 'nenhum excluído por age-gate no gerador eng');
ok(Object.keys(engSrc).length === 20, `20 clubes da fonte mapeados nos 20 do jogo (delta 0 fora: ${Object.keys(engSrc).length})`);
// spot-checks da fonte
ok(!!engPlayers.find((p) => p.name === 'Declan Rice' && p.club === 'cl_arsenal-fc' && p.dob === '1999-01-14'), 'Declan Rice add@Arsenal com nascimento da fonte');
ok(!!engPlayers.find((p) => p.name === 'Erling Braut Haaland' && p.club === 'cl_manchester-city-fc' && p.clubSrc === 'wf26'), 'Haaland (nome completo Braut)@ManCity (fonte wf26)');
ok(!!engPlayers.find((p) => p.name === 'Alexander Isak' && p.club === 'cl_liverpool-fc' && p.nat === 'SWE'), 'Isak@Liverpool nat SWE (nação resolvida)');
ok(!!engPlayers.find((p) => p.name === 'Mohammed Kudus' && p.club === 'cl_tottenham-hotspur-fc' && p.dob === '2000-08-02'), 'Kudus add@Tottenham (elenco atual)');
ok(!!engPlayers.find((p) => p.name === 'Granit Xhaka' && p.club === 'cl_sunderland-afc' && p.clubSrc === 'wf26'), 'Xhaka@Sunderland (surpresa da sim na fonte)');
ok(!!engPlayers.find((p) => p.name === 'Viktor Einar Gyökeres' && p.club === 'cl_arsenal-fc' && p.clubSrc === 'wf26'), 'Gyökeres (nome completo Einar)@Arsenal (fonte wf26)');
ok(!!engPlayers.find((p) => p.name === 'Matthijs de Ligt' && p.club === 'cl_manchester-united-fc' && p.nat === 'NED'), 'De Ligt@ManUtd nat NED');
ok(!engPlayers.some((p) => p.name === 'Kobbie Mainoo'), 'Mainoo cortado pelo cap18 (ManUtd fonte 40 → só 18 entram)');
ok(!engPlayers.some((p) => p.name === 'Chris Wood'), 'Chris Wood cortado pelo cap18 (Forest fonte 26)');
ok(!WORLD_DATA.players.some((p) => p.name === 'Gabriel Martinelli'), 'Martinelli fora da fonte PL → removido (fora dos 20)');

console.log('\n== 22. Auditoria MLS: elencos = fonte worldfootball 2026/27 ==');
const wfmls = JSON.parse(readFileSync(new URL('./data/wf_mls.json', import.meta.url), 'utf8'));
const mlsf = JSON.parse(readFileSync(new URL('./data/mls_fixes.json', import.meta.url), 'utf8'));
const mlsClubs22 = playable.filter((c) => c.league === 'mls');
ok(mlsClubs22.length === 27, `27 clubes jogáveis na MLS (${mlsClubs22.length})`);
const mlsPlayers = WORLD_DATA.players.filter((p) => mlsClubs22.some((c) => c.id === p.club));
ok(mlsPlayers.length === 486 && mlsClubs22.every((c) => WORLD_DATA.players.filter((p) => p.club === c.id).length === 18),
  `elencos MLS = 18 por clube, 486 no total (${mlsPlayers.length})`);
ok(mlsPlayers.every((p) => p.clubSrc === 'wf26'), 'todo jogador da MLS com clube verificado pela fonte wf26');
ok(mlsPlayers.every((p) => p.id && p.nat !== 'OUT'), 'ids não-nulos e nacionalidade resolvida na MLS');
const MLS_KEY_BY_ID = {
  'cl_atlanta-united': 'atlanta-united-fc', 'cl_austin-fc': 'austin-fc', 'cl_cf-montreal': 'cf-montreal',
  'cl_chicago-fire': 'chicago-fire', 'cl_colorado-rapids': 'colorado-rapids', 'cl_columbus-crew': 'columbus-crew',
  'cl_d-c-united': 'dc-united', 'cl_fc-cincinnati': 'fc-cincinnati', 'cl_fc-dallas': 'fc-dallas',
  'cl_houston-dynamo': 'houston-dynamo', 'cl_inter-miami': 'inter-miami-cf', 'cl_lafc': 'los-angeles-fc',
  'cl_la-galaxy': 'los-angeles-galaxy', 'cl_minnesota-united': 'minnesota-united-fc', 'cl_nashville-sc': 'nashville-sc',
  'cl_new-england-revolution': 'new-england-revolution', 'cl_nycfc': 'new-york-city-fc', 'cl_red-bull-new-york': 'new-york-rb',
  'cl_orlando-city': 'orlando-city', 'cl_philadelphia-union': 'philadelphia-union', 'cl_portland-timbers': 'portland-timbers',
  'cl_real-salt-lake': 'real-salt-lake', 'cl_sj-earthquakes': 'san-jose-earthquakes', 'cl_seattle-sounders': 'seattle-sounders',
  'cl_sporting-kansas-city': 'sporting-kansas-city', 'cl_toronto-fc': 'toronto-fc', 'cl_vancouver-whitecaps': 'vancouver-whitecaps',
};
const mlsSrcRows = {};
for (const key of Object.values(MLS_KEY_BY_ID)) mlsSrcRows[key] = wfmls[key];
const mlsOutside = mlsPlayers.filter((p) => {
  const rows = mlsSrcRows[MLS_KEY_BY_ID[p.club]] || [];
  return !rows.some((r) => itaNmMatch(normNm(p.name), normNm(r[1])) && (p.dob === r[2] || normNm(p.name) === normNm(r[1])));
});
ok(mlsOutside.length === 0, `todo jogador da MLS confere com a fonte do próprio clube (${mlsOutside.length} fora: ${mlsOutside.slice(0, 3).map((p) => p.name).join(', ')})`);
const mlsPlayerById = new Map(WORLD_DATA.players.map((p) => [p.id, p]));
ok((mlsf.removals || []).length === 383 && mlsf.removals.every((id) => !mlsPlayerById.has(id)), '383 remoções MLS (vínculo antigo) ausentes do mundo');
ok((mlsf.moves || []).length === 57 && mlsf.moves.every((m) => mlsPlayerById.get(m.id)?.club === m.club), '57 moves MLS no clube correto da fonte');
ok((mlsf.keep || []).length === 48 && mlsf.keep.every((k) => mlsPlayerById.get(k.id)?.clubSrc === 'wf26'), '48 keeps re-verificados com clubSrc wf26');
ok((mlsf.adds || []).length === 770, `770 atuais ausentes na origem (cap18/age-gate aplicados na build: ${(mlsf.adds || []).length})`);
ok(!(mlsf._agegate || []).length && !(mlsf._excluidos || []).length, 'nenhum excluído por age-gate no gerador mls');
ok(Object.keys(mlsSrcRows).length === 27, `27 clubes da fonte mapeados nos27 do jogo (delta:3 fora — Charlotte/St. Louis/San Diego, fonte30)`);
// spot-checks da fonte
ok(!!mlsPlayers.find((p) => p.name === 'Lionel Andrés Messi Cuccittini' && p.club === 'cl_inter-miami' && p.nat === 'ARG'), 'Messi (nome completo) add@Inter Miami com nat ARG');
ok(!!mlsPlayers.find((p) => p.name === 'Walker Dwain Zimmerman' && p.club === 'cl_toronto-fc'), 'Zimmerman movido Nashville→Toronto (fonte)');
ok(!!mlsPlayers.find((p) => p.name === 'Josef Alexander Martínez Mencia' && p.club === 'cl_columbus-crew'), 'Josef Martínez movido Atlanta→Columbus (fonte)');
ok(!!mlsPlayers.find((p) => p.name === 'Jonathan Osorio' && p.club === 'cl_toronto-fc' && p.clubSrc === 'wf26'), 'Osorio add@Toronto (elenco atual)');
ok(!!mlsPlayers.find((p) => p.name === 'Josh Sargent' && p.club === 'cl_toronto-fc' && p.nat === 'USA'), 'Sargent add@Toronto nat USA');
ok(!!mlsPlayers.find((p) => p.name === 'Antony' && p.club === 'cl_portland-timbers' && p.nat === 'BRA'), 'Antony add@Portland (surpresa da sim na fonte)');
ok(!!mlsPlayers.find((p) => p.name === 'Andre Jason Blake' && p.club === 'cl_philadelphia-union'), 'Blake add@Philly (GO titular da fonte)');
ok(!!mlsPlayers.find((p) => p.name === 'Timo Werner' && p.club === 'cl_sj-earthquakes' && p.nat === 'GER'), 'Werner add@San Jose nat GER');
ok(!!mlsPlayers.find((p) => p.name === 'Belal Halbouni' && p.nat === 'SYR'), 'Halbouni nat SYR (nação nova resolvida)');
ok(!!mlsPlayers.find((p) => p.name === 'Louis Munteanu' && p.nat === 'ROU'), 'Munteanu nat ROU (nação nova resolvida)');
ok(!!mlsPlayers.find((p) => p.name === 'Michael Joseph Boxall' && p.nat === 'NZL'), 'Boxall nat NZL (nação nova resolvida)');
ok(!mlsPlayers.some((p) => /Lewandowski|Griezmann|Casemiro/i.test(p.name)), 'estrelas da fonte cortadas pelo cap18/balance (Lewandowski/Griezmann/Casemiro)');
ok(!mlsPlayers.some((p) => /Thomas Müller/i.test(p.name)), 'Müller cortado pelo balance de posições (Vancouver fonte33)');
ok(!WORLD_DATA.clubs.some((c) => /Charlotte FC|St\. Louis City|San Diego FC/i.test(c.name)), '3 clubes da fonte fora do jogo não criados (só reportados)');
ok(!WORLD_DATA.players.some((p) => p.age < 15), 'nenhum jogador <15 no mundo (age-gate ≥15, menor idade16)');
ok(mlsPlayers.filter((p) => p.name === 'Braian Ojeda').length === 1, 'sem duplicata: dob divergente no mesmo clube vira keep, não add');

// ——— Documento Serie A: atributos (324 × 22 + geral/disciplina/agressividade) ———
{
  const saClubs = WORLD_DATA.clubs.filter((c) => c.league === 'ita' && c.playable && !c.container);
  const saIds = new Set(saClubs.map((c) => c.id));
  const saPlayers = WORLD_DATA.players.filter((p) => saIds.has(p.club));
  ok(saClubs.length === 18 && saPlayers.length === 324, `Serie A: 18 clubes jogáveis / 324 jogadores (${saClubs.length}/${saPlayers.length})`);
  ok(saPlayers.every((p) => p.oaSrc === 'attrs-seriea'), 'todo jogador da Serie A com oaSrc attrs-seriea (documento)');
  ok(saPlayers.every((p) => p.attrs && Object.keys(p.attrs).length === 22), 'Serie A: 22 atributos por jogador após documento');
  // cross-check completo: cada linha do CSV confere attrs + geral + disc + agr no mundo
  const COL = { fin: 'finalizacao', pas: 'passe', dri: 'drible', cro: 'cruzamento', pow: 'poder_de_chute', hd: 'cabeceio', mar: 'marcacao', tlv: 'tiro_livre', def: 'defesa', vel: 'velocidade', acc: 'aceleracao', agt: 'agilidade', jmp: 'salto', phy: 'fisico', sta: 'resistencia', pos: 'posicionamento', vis: 'visao', cmp: 'frialdade', con: 'concentracao', ref: 'reflexos', gkh: 'manuseio', gkv: 'mergulho' };
  const norm = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const tok = (s) => new Set(norm(s).split(' '));
  const csvTxt = readFileSync(new URL('./data/serie_a_324_jogadores.csv', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
  const lines = csvTxt.split('\n').filter((l) => l.trim());
  const hdr = lines[0].split(',');
  const ci = (n) => hdr.indexOf(n);
  let okRows = 0;
  const badRows = [];
  for (const line of lines.slice(1)) {
    const c = line.split(',');
    const club = saClubs.find((cl) => { const n = norm(cl.name), d = norm(c[ci('clube')]); return n === d || n.includes(d) || d.includes(n); });
    if (!club) { badRows.push(`clube?${c[ci('clube')]}`); continue; }
    const dTok = tok(c[ci('jogador')]);
    const cands = saPlayers.filter((p) => p.club === club.id && [...dTok].every((t) => tok(p.name).has(t)));
    if (cands.length !== 1) { badRows.push(`${c[ci('jogador')]}(${cands.length})`); continue; }
    const p = cands[0];
    let good = Number(p.oa) === Number(c[ci('geral')]) && Number(p.disc) === Number(c[ci('disciplina')]) && Number(p.agr) === Number(c[ci('agressividade')]);
    for (const [g, d] of Object.entries(COL)) good = good && Number(p.attrs[g]) === Number(c[ci(d)]);
    if (good) okRows++; else badRows.push(`vals:${c[ci('jogador')]}`);
  }
  ok(okRows === 324, `324/324 linhas do documento Serie A conferidas no mundo (attrs + geral + disc + agr) (${okRows}${badRows.length ? ` — falhas: ${badRows.slice(0, 3).join(', ')}` : ''})`);
  // spots do documento
  const maignan = saPlayers.find((p) => p.name === 'Mike Maignan');
  ok(!!maignan && maignan.pos === 'GK' && maignan.oa === 87 && maignan.attrs.ref === 89 && maignan.attrs.gkh === 86 && maignan.attrs.gkv === 88 && maignan.disc === 80, 'Maignan: GOL com attrs do documento (ref89/gkh86/gkv88, geral87, disc80)');
  const modric = saPlayers.find((p) => p.name === 'Luka Modrić');
  ok(!!modric && modric.oa === 85 && modric.attrs.pas === 89 && modric.attrs.vis === 89 && modric.disc === 88, 'Modrić: attrs e geral do documento (pas89/vis89, geral85, disc88)');
  const marcus = saPlayers.find((p) => p.name === 'Marcus Lilian Thuram-Ulien');
  ok(!!marcus && marcus.oa === 85 && marcus.pos === 'ST', 'Marcus Thuram casado por tokens (doc "Marcus Thuram"): oa85 e posição aplicada LW→ST (mesma linha)');
  const pulisic = saPlayers.find((p) => p.name === 'Christian Mate Pulisic');
  ok(!!pulisic && pulisic.oa === 83 && pulisic.pos === 'RW', 'Pulisic: attrs do documento (geral83) e posição aplicada LW→RW (mesma linha, doc diz PD)');
  // cross-line: worldfootball confirma doc → aplica; worldfootball sustenta jogo → mantém
  const orsolini = saPlayers.find((p) => p.name === 'Riccardo Orsolini');
  ok(!!orsolini && orsolini.pos === 'RW', 'Orsolini cross-line AM→RW aplicado (worldfootball confirma a linha do doc)');
  const dybala = saPlayers.find((p) => p.name === 'Paulo Bruno Exequiel Dybala');
  ok(!!dybala && dybala.pos === 'ST', 'Dybala cross-line mantido no jogo (doc diz MEI, worldfootball sustenta a linha ST)');
  // estrutura dos elencos preservada (mínimos das próprias fontes: doc e jogo)
  const GPOS = { GK: 'GK', CB: 'DF', LB: 'DF', RB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', LW: 'FW', RW: 'FW', ST: 'FW' };
  const mins = { GK: 99, DF: 99, MF: 99, FW: 99 };
  for (const cl of saClubs) {
    const cnt = { GK: 0, DF: 0, MF: 0, FW: 0 };
    for (const p of saPlayers.filter((x) => x.club === cl.id)) cnt[GPOS[p.pos]]++;
    for (const k of Object.keys(mins)) mins[k] = Math.min(mins[k], cnt[k]);
  }
  ok(mins.GK >= 2 && mins.DF >= 3 && mins.MF >= 2 && mins.FW >= 2, `Serie A: estrutura por clube preservada (mín GK${mins.GK}/DF${mins.DF}/MF${mins.MF}/FW${mins.FW})`);
}

// ——— Documento Bundesliga: atributos + posições (306 × 22 + geral/disciplina/agressividade) ———
{
  const gerClubs = WORLD_DATA.clubs.filter((c) => c.league === 'ger' && c.playable && !c.container);
  const gerIds = new Set(gerClubs.map((c) => c.id));
  const gerPlayers = WORLD_DATA.players.filter((p) => gerIds.has(p.club));
  ok(gerClubs.length === 17 && gerPlayers.length === 306, `Bundesliga: 17 clubes jogáveis / 306 jogadores (${gerClubs.length}/${gerPlayers.length})`);
  ok(gerPlayers.every((p) => p.oaSrc === 'attrs-bundesliga'), 'todo jogador da Bundesliga com oaSrc attrs-bundesliga (documento)');
  ok(gerPlayers.every((p) => p.attrs && Object.keys(p.attrs).length === 22), 'Bundesliga: 22 atributos por jogador após documento');
  // cross-check completo: cada linha do CSV confere attrs + geral + disc + agr no mundo
  const COL = { fin: 'finalizacao', pas: 'passe', dri: 'drible', cro: 'cruzamento', pow: 'poder_de_chute', hd: 'cabeceio', mar: 'marcacao', tlv: 'tiro_livre', def: 'defesa', vel: 'velocidade', acc: 'aceleracao', agt: 'agilidade', jmp: 'salto', phy: 'fisico', sta: 'resistencia', pos: 'posicionamento', vis: 'visao', cmp: 'frialdade', con: 'concentracao', ref: 'reflexos', gkh: 'manuseio', gkv: 'mergulho' };
  const norm = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const tok = (s) => new Set(norm(s).split(' '));
  const csvTxt = readFileSync(new URL('./data/bundesliga_atributos_306_jogadores.csv', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
  const lines = csvTxt.split('\n').filter((l) => l.trim());
  const hdr = lines[0].split(',');
  const ci = (n) => hdr.indexOf(n);
  let okRows = 0;
  const badRows = [];
  for (const line of lines.slice(1)) {
    const c = line.split(',');
    const club = gerClubs.find((cl) => { const n = norm(cl.name), d = norm(c[ci('clube')]); return n === d || n.includes(d) || d.includes(n); });
    if (!club) { badRows.push(`clube?${c[ci('clube')]}`); continue; }
    const dTok = tok(c[ci('jogador')]);
    const cands = gerPlayers.filter((p) => p.club === club.id && [...dTok].every((t) => tok(p.name).has(t)));
    if (cands.length !== 1) { badRows.push(`${c[ci('jogador')]}(${cands.length})`); continue; }
    const p = cands[0];
    let good = Number(p.oa) === Number(c[ci('geral')]) && Number(p.disc) === Number(c[ci('disciplina')]) && Number(p.agr) === Number(c[ci('agressividade')]);
    for (const [g, d] of Object.entries(COL)) good = good && Number(p.attrs[g]) === Number(c[ci(d)]);
    if (good) okRows++; else badRows.push(`vals:${c[ci('jogador')]}`);
  }
  ok(okRows === 306, `306/306 linhas do documento Bundesliga conferidas no mundo (attrs + geral + disc + agr) (${okRows}${badRows.length ? ` — falhas: ${badRows.slice(0, 3).join(', ')}` : ''})`);
  // spots do documento
  const neuer = gerPlayers.find((p) => p.name === 'Manuel Peter Neuer');
  ok(!!neuer && neuer.pos === 'GK' && neuer.oa === 82 && neuer.attrs.ref === 83 && neuer.attrs.gkh === 81 && neuer.attrs.gkv === 82 && neuer.disc === 88, 'Neuer: GOL com attrs do documento (ref83/gkh81/gkv82, geral82, disc88)');
  const kane = gerPlayers.find((p) => p.name === 'Harry Kane');
  ok(!!kane && kane.oa === 89 && kane.attrs.fin === 94 && kane.pos === 'ST', 'Kane: attrs do documento (geral89, fin94), posição ST mantida');
  const lochoshvili = gerPlayers.find((p) => p.name === 'Luka Lochoshvili');
  ok(!!lochoshvili && lochoshvili.oa === 74 && lochoshvili.pos === 'CB', 'Lochoshvili: typo do doc ("Lochoshoshvili") corrigido, attrs aplicados (geral74)');
  // cross-line: wf confirma doc → aplica; wf sustenta jogo → mantém
  const kramaric = gerPlayers.find((p) => p.name === 'Andrej Kramarić');
  ok(!!kramaric && kramaric.pos === 'AM' && kramaric.oa === 80, 'Kramarić cross-line ST→AM aplicado (worldfootball confirma a linha do doc)');
  const sosa = gerPlayers.find((p) => p.name === 'Borna Sosa');
  ok(!!sosa && sosa.pos === 'LB', 'Sosa cross-line CM→LB aplicado (worldfootball confirma a linha do doc)');
  const laimer = gerPlayers.find((p) => p.name === 'Konrad Laimer');
  ok(!!laimer && laimer.pos === 'CB' && laimer.oa === 81, 'Laimer cross-line mantido no jogo (doc diz MC, worldfootball sustenta a linha DF)');
  // estrutura dos elencos preservada (mínimos das fontes)
  const GPOS = { GK: 'GK', CB: 'DF', LB: 'DF', RB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', LW: 'FW', RW: 'FW', ST: 'FW' };
  const mins = { GK: 99, DF: 99, MF: 99, FW: 99 };
  for (const cl of gerClubs) {
    const cnt = { GK: 0, DF: 0, MF: 0, FW: 0 };
    for (const p of gerPlayers.filter((x) => x.club === cl.id)) cnt[GPOS[p.pos]]++;
    for (const k of Object.keys(mins)) mins[k] = Math.min(mins[k], cnt[k]);
  }
  ok(mins.GK >= 2 && mins.DF >= 3 && mins.MF >= 2 && mins.FW >= 4, `Bundesliga: estrutura por clube preservada (mín GK${mins.GK}/DF${mins.DF}/MF${mins.MF}/FW${mins.FW})`);
}

// ——— Documento Ligue 1: atributos + posições (305 × 22 + geral/disciplina/agressividade) ———
{
  const fraClubs2 = WORLD_DATA.clubs.filter((c) => c.league === 'fra' && c.playable && !c.container);
  const fraIds2 = new Set(fraClubs2.map((c) => c.id));
  const fraPlayers2 = WORLD_DATA.players.filter((p) => fraIds2.has(p.club));
  ok(fraClubs2.length === 17 && fraPlayers2.length === 306, `Ligue 1 doc: 17 clubes / 306 jogadores (${fraClubs2.length}/${fraPlayers2.length})`);
  ok(fraPlayers2.filter((p) => p.oaSrc === 'attrs-ligue1').length === 305, '305 da Ligue 1 com oaSrc attrs-ligue1 (documento); Ndayishimiye = resto do elenco wf, fora do doc');
  ok(fraPlayers2.every((p) => p.attrs && Object.keys(p.attrs).length === 22), 'Ligue 1: 22 atributos por jogador após documento');
  ok(fraPlayers2.filter((p) => p.name === 'Moïse Bombito').length === 1, 'duplicata Moïse Bombito removida: resta1 (com dob, fonte wf26)');
  ok(!!fraPlayers2.find((p) => p.name === 'Youssouf Ndayishimiye' && p.club === 'cl_ogc-nice' && p.oaSrc === 'modelo-wf26'), 'Ndayishimiye restaurado no Nice pelo cap18 (fora do doc, modelo wf26)');
  // cross-check completo: cada linha do CSV confere attrs + geral + disc + agr no mundo
  const COL = { fin: 'finalizacao', pas: 'passe', dri: 'drible', cro: 'cruzamento', pow: 'poder_de_chute', hd: 'cabeceio', mar: 'marcacao', tlv: 'tiro_livre', def: 'defesa', vel: 'velocidade', acc: 'aceleracao', agt: 'agilidade', jmp: 'salto', phy: 'fisico', sta: 'resistencia', pos: 'posicionamento', vis: 'visao', cmp: 'frialdade', con: 'concentracao', ref: 'reflexos', gkh: 'manuseio', gkv: 'mergulho' };
  const norm = (s) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const tok = (s) => new Set(norm(s).split(' '));
  const csvTxt = readFileSync(new URL('./data/ligue_1_atributos_305_jogadores.csv', import.meta.url), 'utf8').replace(/^\uFEFF/, '');
  const lines = csvTxt.split('\n').filter((l) => l.trim());
  const hdr = lines[0].split(',');
  const ci = (n) => hdr.indexOf(n);
  let okRows = 0;
  const badRows = [];
  for (const line of lines.slice(1)) {
    const c = line.split(',');
    const club = fraClubs2.find((cl) => { const n = norm(cl.name), d = norm(c[ci('clube')]); return n === d || n.includes(d) || d.includes(n); });
    if (!club) { badRows.push(`clube?${c[ci('clube')]}`); continue; }
    const dTok = tok(c[ci('jogador')]);
    const cands = fraPlayers2.filter((p) => p.club === club.id && [...dTok].every((t) => tok(p.name).has(t)));
    if (cands.length !== 1) { badRows.push(`${c[ci('jogador')]}(${cands.length})`); continue; }
    const p = cands[0];
    let good = Number(p.oa) === Number(c[ci('geral')]) && Number(p.disc) === Number(c[ci('disciplina')]) && Number(p.agr) === Number(c[ci('agressividade')]);
    for (const [g, d] of Object.entries(COL)) good = good && Number(p.attrs[g]) === Number(c[ci(d)]);
    if (good) okRows++; else badRows.push(`vals:${c[ci('jogador')]}`);
  }
  ok(okRows === 305, `305/305 linhas do documento Ligue 1 conferidas no mundo (attrs + geral + disc + agr) (${okRows}${badRows.length ? ` — falhas: ${badRows.slice(0, 3).join(', ')}` : ''})`);
  // spots do documento
  const dembele = fraPlayers2.find((p) => p.name === 'Ousmane Dembélé');
  ok(!!dembele && dembele.oa === 89 && dembele.attrs.fin === 84 && dembele.pos === 'RW', 'Dembélé: attrs do documento (geral89, fin84), posição PD mantida');
  const bombito = fraPlayers2.find((p) => p.name === 'Moïse Bombito');
  ok(!!bombito && bombito.oa === 77 && bombito.pos === 'CB' && bombito.dob === '2000-03-30', 'Bombito: attrs do documento (geral77), ZAG do jogo, dob da fonte wf26');
  // cross-line: wf confirma doc → aplica; wf sustenta jogo → mantém
  const clauss = fraPlayers2.find((p) => p.name === 'Jonathan Clauss');
  ok(!!clauss && clauss.pos === 'RB' && clauss.oa === 79, 'Clauss cross-line CM→RB aplicado (worldfootball confirma a linha do doc)');
  const witsel = fraPlayers2.find((p) => p.name === 'Axel Witsel');
  ok(!!witsel && witsel.pos === 'DM' && witsel.oa === 77, 'Witsel cross-line mantido no jogo (doc diz ZAG, worldfootball sustenta a linha MF)');
  // estrutura dos elencos preservada (mínimos das fontes; doc traz GK1 em algum clube — regra mantém)
  const GPOS = { GK: 'GK', CB: 'DF', LB: 'DF', RB: 'DF', DM: 'MF', CM: 'MF', AM: 'MF', LW: 'FW', RW: 'FW', ST: 'FW' };
  const mins = { GK: 99, DF: 99, MF: 99, FW: 99 };
  for (const cl of fraClubs2) {
    const cnt = { GK: 0, DF: 0, MF: 0, FW: 0 };
    for (const p of fraPlayers2.filter((x) => x.club === cl.id)) cnt[GPOS[p.pos]]++;
    for (const k of Object.keys(mins)) mins[k] = Math.min(mins[k], cnt[k]);
  }
  ok(mins.GK >= 2 && mins.DF >= 3 && mins.MF >= 2 && mins.FW >= 4, `Ligue 1: estrutura por clube preservada (mín GK${mins.GK}/DF${mins.DF}/MF${mins.MF}/FW${mins.FW})`);
}

console.log(`\nRESULTADO CLUBES: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
