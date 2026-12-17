// Auditoria anti-alucinação por liga: mundo (vínculos antigos) × fonte worldfootball atual.
// Uso: node tools/audit/compare_league.mjs <liga>   (ex.: ita, por)
// Classificação por clube: VERIFIED (no elenco atual), MOVED (em outro clube da liga),
// OUT (não está em nenhum), MISSING (no fonte e ausente do mundo), INBOUND (no fonte mas no mundo em outro clube).
import { readFileSync } from 'node:fs';

const LEAGUE = process.argv[2];
if (!LEAGUE) { console.error('uso: node compare_league.mjs <liga>'); process.exit(1); }

// configuração por liga: arquivo fonte + mapa explícito key→id do jogo
const CONFIG = {
  por: { src: 'tools/data/wf_pt.json', key2id: {
    porto:'cl_fc-porto', benfica:'cl_sport-lisboa-e-benfica', sporting:'cl_sporting-clube-de-portugal',
    'santa-clara':'cl_cd-santa-clara', arouca:'cl_fc-arouca', braga:'cl_sporting-clube-de-braga',
    'gil-vicente':'cl_gil-vicente-fc', famalicao:'cl_fc-famalicao', moreirense:'cl_moreirense-fc',
    vitoria:'cl_vitoria-guimaraes', maritimo:'cl_cs-maritimo', estoril:'cl_gd-estoril-praia',
  }},
  ita: { src: 'tools/data/wf_seriea.json', key2id: {
    inter:'cl_fc-internazionale-milano', juventus:'cl_juventus-fc', 'ac-milan':'cl_ac-milan',
    'ssc-napoli':'cl_ssc-napoli', 'as-roma':'cl_as-roma', atalanta:'cl_atalanta-bc',
    'bologna-fc':'cl_bologna-fc-1909', 'cagliari-calcio':'cl_cagliari-calcio', 'genoa-cfc':'cl_genoa-cfc',
    'lazio-roma':'cl_ss-lazio', 'parma-calcio-1913':'cl_parma-calcio-1913', 'torino-fc':'cl_torino-fc',
    'udinese-calcio':'cl_udinese-calcio', 'us-lecce':'cl_us-lecce', 'us-sassuolo':'cl_us-sassuolo-calcio',
    'venezia-fc':'cl_venezia-fc', 'ac-monza':'cl_ac-monza', 'acf-fiorentina':'cl_acf-fiorentina',
  }},
  esp: { src: 'tools/data/wf_laliga.json', key2id: {
    'fc-barcelona':'cl_fc-barcelona', 'real-madrid':'cl_real-madrid-cf', 'atletico-madrid':'cl_club-atletico-de-madrid',
    'athletic-club':'cl_athletic-club', 'real-sociedad':'cl_real-sociedad-de-futbol', 'real-betis':'cl_real-betis-balompie',
    'sevilla-fc':'cl_sevilla-fc', 'villarreal-cf':'cl_villarreal-cf', 'celta-de-vigo':'cl_rc-celta-de-vigo',
    'valencia-cf':'cl_valencia-cf', 'getafe-cf':'cl_getafe-cf', 'ca-osasuna':'cl_ca-osasuna',
    'rayo-vallecano':'cl_rayo-vallecano-de-madrid', 'deportivo-alaves':'cl_deportivo-alaves',
    'rcd-espanyol-de-barcelona':'cl_rcd-espanyol-de-barcelona', 'malaga-cf':'cl_malaga-cf',
    'levante-ud':'cl_levante-ud', 'elche-cf':'cl_elche-cf',
  }},
  fra: { src: 'tools/data/wf_fra.json', key2id: {
    'angers-sco':'cl_angers-sco', 'aj-auxerre':'cl_aj-auxerre', 'as-monaco-fc':'cl_as-monaco-fc',
    'es-troyes-ac':'cl_es-troyes-ac', 'fc-lorient':'cl_fc-lorient', 'le-havre-ac':'cl_le-havre-ac',
    'lille-osc':'cl_lille-osc', 'ogc-nice':'cl_ogc-nice', 'olympique-de-marseille':'cl_olympique-de-marseille',
    'olympique-lyonnais':'cl_olympique-lyonnais', 'paris-fc':'cl_paris-fc',
    'paris-saint-germain-fc':'cl_paris-saint-germain-fc', 'racing-club-de-lens':'cl_racing-club-de-lens',
    'rc-strasbourg-alsace':'cl_rc-strasbourg-alsace', 'stade-brestois-29':'cl_stade-brestois-29',
    'stade-rennais-fc-1901':'cl_stade-rennais-fc-1901', 'toulouse-fc':'cl_toulouse-fc',
  }},
  ger: { src: 'tools/data/wf_ger.json', key2id: {
    '1-fc-koeln':'cl_1-fc-koln', '1-fc-union-berlin':'cl_1-fc-union-berlin', '1-fsv-mainz-05':'cl_1-fsv-mainz-05',
    'bayer-leverkusen':'cl_bayer-04-leverkusen', 'bayern-munich':'cl_fc-bayern-munchen',
    'bor-moenchengladbach':'cl_borussia-monchengladbach', 'borussia-dortmund':'cl_borussia-dortmund',
    'eintracht-frankfurt':'cl_eintracht-frankfurt', 'fc-augsburg':'cl_fc-augsburg', 'fc-schalke-04':'cl_fc-schalke-04',
    'hamburger-sv':'cl_hamburger-sv', 'rb-leipzig':'cl_rb-leipzig', 'sc-freiburg':'cl_sc-freiburg',
    'sc-paderborn-07':'cl_sc-paderborn-07', 'tsg-hoffenheim':'cl_tsg-1899-hoffenheim',
    'vfb-stuttgart':'cl_vfb-stuttgart', 'werder-bremen':'cl_sv-werder-bremen',
  }},
  ned: { src: 'tools/data/wf_ned.json', key2id: {
    'afc-ajax':'cl_afc-ajax', 'az-alkmaar':'cl_az', 'fc-groningen':'cl_fc-groningen',
    'fc-twente':'cl_fc-twente-65', 'fc-utrecht':'cl_fc-utrecht', 'feyenoord':'cl_feyenoord-rotterdam',
    'fortuna-sittard':'cl_fortuna-sittard', 'go-ahead-eagles':'cl_go-ahead-eagles',
    'pec-zwolle':'cl_pec-zwolle', 'psv-eindhoven':'cl_psv', 'sc-cambuur':'cl_sc-cambuur-leeuwarden',
    'sc-heerenveen':'cl_sc-heerenveen', 'sparta-rotterdam':'cl_sparta-rotterdam',
    'willem-ii':'cl_willem-ii-tilburg',
  }},
  eng: { src: 'tools/data/wf_eng.json', key2id: {
    'afc-bournemouth':'cl_afc-bournemouth', 'arsenal-fc':'cl_arsenal-fc',
    'aston-villa':'cl_aston-villa-fc', 'brentford-fc':'cl_brentford-fc',
    'brighton--hove-albion':'cl_brighton-hove-albion-fc', 'chelsea-fc':'cl_chelsea-fc',
    'coventry-city':'cl_coventry-city-fc', 'crystal-palace':'cl_crystal-palace-fc',
    'everton-fc':'cl_everton-fc', 'fulham-fc':'cl_fulham-fc',
    'hull-city':'cl_hull-city-afc', 'ipswich-town':'cl_ipswich-town-fc',
    'leeds-united':'cl_leeds-united-fc', 'liverpool-fc':'cl_liverpool-fc',
    'manchester-city':'cl_manchester-city-fc', 'manchester-united':'cl_manchester-united-fc',
    'newcastle-united':'cl_newcastle-united-fc', 'nottingham-forest':'cl_nottingham-forest-fc',
    'sunderland-afc':'cl_sunderland-afc', 'tottenham-hotspur':'cl_tottenham-hotspur-fc',
  }},
  mls: { src: 'tools/data/wf_mls.json', key2id: {
    'atlanta-united-fc':'cl_atlanta-united', 'austin-fc':'cl_austin-fc', 'cf-montreal':'cl_cf-montreal',
    'chicago-fire':'cl_chicago-fire', 'colorado-rapids':'cl_colorado-rapids', 'columbus-crew':'cl_columbus-crew',
    'dc-united':'cl_d-c-united', 'fc-cincinnati':'cl_fc-cincinnati', 'fc-dallas':'cl_fc-dallas',
    'houston-dynamo':'cl_houston-dynamo', 'inter-miami-cf':'cl_inter-miami',
    'los-angeles-fc':'cl_lafc', 'los-angeles-galaxy':'cl_la-galaxy',
    'minnesota-united-fc':'cl_minnesota-united', 'nashville-sc':'cl_nashville-sc',
    'new-england-revolution':'cl_new-england-revolution', 'new-york-city-fc':'cl_nycfc',
    'new-york-rb':'cl_red-bull-new-york', 'orlando-city':'cl_orlando-city',
    'philadelphia-union':'cl_philadelphia-union', 'portland-timbers':'cl_portland-timbers',
    'real-salt-lake':'cl_real-salt-lake', 'san-jose-earthquakes':'cl_sj-earthquakes',
    'seattle-sounders':'cl_seattle-sounders', 'sporting-kansas-city':'cl_sporting-kansas-city',
    'toronto-fc':'cl_toronto-fc', 'vancouver-whitecaps':'cl_vancouver-whitecaps',
  }},
};
const cfg = CONFIG[LEAGUE];
if (!cfg) { console.error('liga não configurada:', LEAGUE); process.exit(1); }

const W = JSON.parse(readFileSync('js/data/world.json', 'utf8'));
const SRC = JSON.parse(readFileSync(cfg.src, 'utf8'));
const norm = (s) => String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z\s]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();

const leagueClubs = W.clubs.filter(c=>c.playable && !c.container && c.league===LEAGUE);
console.log(`== Clubes ${LEAGUE} do jogo ==`, leagueClubs.length);

const byId = new Map(W.clubs.map(c=>[c.id,c]));
const key2club = {};
for (const key of Object.keys(SRC)) {
  if (key.startsWith('_')) continue;
  const match = byId.get(cfg.key2id[key]);
  if (!match) { console.log('!! sem match p/ fonte key:', key); continue; }
  key2club[key] = match;
}
console.log('fonte keys mapeadas:', Object.keys(key2club).length, '/', Object.keys(SRC).filter(k=>!k.startsWith('_')).length);

const srcByKey = {}; const srcName = {}; const srcByDobName = [];
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  for (const r of rows) {
    const [sec,name,dob,nat] = r;
    srcByKey[`${norm(name)}|${dob}`] = {key, row:r};
    (srcName[norm(name)] ??= []).push({key, row:r});
    srcByDobName.push({key, row:r, nn: norm(name), dob});
  }
}
// match por nome + dob: mundo guarda nomes longos da FIFA22 ("Christian Mate Pulisic",
// "David De Gea Quintana") e a fonte usa o curto ("Pulišić", "De Gea") — mesmo jogador
// se dob coincide e os tokens do nome curto aparecem na ordem no longo (ou sufixo/exato).
const nameMatch = (a, b) => {
  if (a === b) return true;
  // nomes CJK normalizam para '' — nunca casar string vazia (endsWith('') casa tudo)
  if (!a || !b) return false;
  if (a.endsWith(b) || b.endsWith(a)) return true;
  const ta = a.split(' ').filter(Boolean), tb = b.split(' ').filter(Boolean);
  const [sh, lg] = ta.length <= tb.length ? [ta, tb] : [tb, ta];
  if (sh.length === 1) return sh[0].length >= 5 && lg.includes(sh[0]);
  let i = 0;
  for (const t of sh) { while (i < lg.length && lg[i] !== t) i++; if (i >= lg.length) return false; i++; }
  return true;
};
const suffixHit = (worldName, dob) => {
  const wn = norm(worldName);
  for (const s of srcByDobName) {
    if (s.dob !== dob) continue;
    if (nameMatch(wn, s.nn)) return s;
  }
  return null;
};

const leagueIds = new Set(leagueClubs.map(c=>c.id));
const worldLg = W.players.filter(p=>leagueIds.has(p.club));
console.log('\nmundo jogadores da liga:', worldLg.length);

const stats = {}; const moved=[], out=[], verified=[];
for (const key of Object.keys(key2club)) stats[key]={verified:0,moved:0,out:0,missing:0,total:0};
const id2key = new Map(Object.entries(key2club).map(([k,c])=>[c.id,k]));

for (const p of worldLg) {
  const ownKey = id2key.get(p.club);
  if (!ownKey) { console.log('  !! jogador em clube da liga sem key:', p.id, p.club); continue; }
  const hit = srcByKey[`${norm(p.name)}|${p.dob}`] || (() => { const s = suffixHit(p.name, p.dob); return s ? {key:s.key, row:s.row} : null; })();
  if (hit && hit.key===ownKey) { stats[ownKey].verified++; verified.push(p.id); continue; }
  if (hit) { stats[ownKey].moved++; moved.push({id:p.id,name:p.name,dob:p.dob,from:key2club[ownKey].name,to:key2club[hit.key].name,oa:p.oa,clubSrc:p.clubSrc}); continue; }
  const nm = srcName[norm(p.name)]||[];
  const same = nm.find(x=>x.key===ownKey);
  if (same) { stats[ownKey].verified++; verified.push(p.id); console.log('  ~ dob divergente (mesmo clube):', p.name, p.dob, 'vs', same.row[2]); continue; }
  stats[ownKey].out++; out.push({id:p.id,name:p.name,dob:p.dob,club:key2club[ownKey].name,oa:p.oa,pos:p.pos,clubSrc:p.clubSrc,nmHits:nm.map(x=>key2club[x.key].name+':'+x.row[2]).join(';')||'—'});
}

const worldIdx = {}; for (const p of W.players) { (worldIdx[norm(p.name)] ??= []).push(p); }
const missing=[]; const inbound=[];
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  for (const r of rows) {
    const [sec,name,dob,nat]=r;
    const hits = worldIdx[norm(name)]||[];
    let exact = hits.find(p=>p.dob===dob);
    if (!exact) {
      // fonte curto × mundo longo (mesmo dob)
      const wn = norm(name);
      outer: for (const p of W.players) {
        if (p.dob !== dob) continue;
        if (nameMatch(wn, norm(p.name))) { exact = p; break outer; }
      }
    }
    if (!exact) { if (stats[key]) stats[key].missing++; missing.push({key,name,dob,nat,sec}); continue; }
    if (exact.club !== key2club[key].id) {
      const fromClubs = exact.club ? (W.clubs.find(c=>c.id===exact.club)?.name ?? exact.club) : '(sem clube)';
      inbound.push({key,name,dob,worldClub:fromClubs,src:key2club[key].name,oa:exact.oa,clubSrc:exact.clubSrc,id:exact.id});
    }
  }
}

console.log('\n== Por clube ==');
console.log('clube'.padEnd(20),'ver'.padStart(4),'mov'.padStart(4),'out'.padStart(4),'falta'.padStart(5),'mundo'.padStart(5));
for (const [key,st] of Object.entries(stats)) {
  const wc = worldLg.filter(p=>p.club===key2club[key].id).length;
  console.log(key.padEnd(20), String(st.verified).padStart(4), String(st.moved).padStart(4), String(st.out).padStart(4), String(st.missing).padStart(5), String(wc).padStart(5));
}
const T = Object.values(stats).reduce((a,s)=>({v:a.v+s.verified,m:a.m+s.moved,o:a.o+s.out,f:a.f+s.missing}),{v:0,m:0,o:0,f:0});
console.log('TOTAL'.padEnd(20), String(T.v).padStart(4), String(T.m).padStart(4), String(T.o).padStart(4), String(T.f).padStart(5));

console.log('\n== MOVED ('+moved.length+') ==');
for (const m of moved) console.log(` ${m.name} (${m.dob}) ${m.oa} ${m.from} → ${m.to} [${m.clubSrc}]`);
console.log('\n== OUT — fora de todos os clubes da liga ('+out.length+', amostra40) ==');
for (const m of out.slice(0,40)) console.log(` ${m.name} (${m.dob}) ${m.pos} oa${m.oa} @${m.club} src=${m.clubSrc} | nome na fonte: ${m.nmHits}`);
console.log('\n== MISSING — no fonte e ausente do mundo ('+missing.length+', amostra40) ==');
for (const m of missing.slice(0,40)) console.log(` ${m.key}: ${m.name} (${m.dob}) ${m.nat} ${m.sec}`);
console.log('\n== INBOUND — no fonte da liga mas no mundo OUTRO clube ('+inbound.length+', amostra40) ==');
for (const m of inbound.slice(0,40)) console.log(` ${m.key}: ${m.name} (${m.dob}) oa${m.oa} mundo=@${m.worldClub} [${m.clubSrc}] → deveria=@${m.src}`);
