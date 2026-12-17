// Gerador de correções anti-alucinação por liga: mundo × fonte worldfootball atual.
// Uso: node tools/audit/gen_league_fixes.mjs <liga>   (ex.: ita)
// Saída: tools/data/<liga>_fixes.json  {_meta{league}, removals[], moves[{id,club}],
//        keep[{id,club}], adds[{club,sec,name,dob,nation,nat}]}
// Regras: id/pos/OVR de existentes preservados; ids novos só p/ ausentes; nomes longos da
// FIFA22 casam com nomes curtos da fonte via tokens+dob; dob divergente no mesmo clube = keep.
import { readFileSync, writeFileSync } from 'node:fs';

const LEAGUE = process.argv[2];
if (!LEAGUE) { console.error('uso: node gen_league_fixes.mjs <liga>'); process.exit(1); }

const CONFIG = {
  por: { src: 'tools/data/wf_pt.json', out: 'tools/data/pt_fixes.json', key2id: {
    porto:'cl_fc-porto', benfica:'cl_sport-lisboa-e-benfica', sporting:'cl_sporting-clube-de-portugal',
    'santa-clara':'cl_cd-santa-clara', arouca:'cl_fc-arouca', braga:'cl_sporting-clube-de-braga',
    'gil-vicente':'cl_gil-vicente-fc', famalicao:'cl_fc-famalicao', moreirense:'cl_moreirense-fc',
    vitoria:'cl_vitoria-guimaraes', maritimo:'cl_cs-maritimo', estoril:'cl_gd-estoril-praia',
  }},
  ita: { src: 'tools/data/wf_seriea.json', out: 'tools/data/ita_fixes.json', key2id: {
    inter:'cl_fc-internazionale-milano', juventus:'cl_juventus-fc', 'ac-milan':'cl_ac-milan',
    'ssc-napoli':'cl_ssc-napoli', 'as-roma':'cl_as-roma', atalanta:'cl_atalanta-bc',
    'bologna-fc':'cl_bologna-fc-1909', 'cagliari-calcio':'cl_cagliari-calcio', 'genoa-cfc':'cl_genoa-cfc',
    'lazio-roma':'cl_ss-lazio', 'parma-calcio-1913':'cl_parma-calcio-1913', 'torino-fc':'cl_torino-fc',
    'udinese-calcio':'cl_udinese-calcio', 'us-lecce':'cl_us-lecce', 'us-sassuolo':'cl_us-sassuolo-calcio',
    'venezia-fc':'cl_venezia-fc', 'ac-monza':'cl_ac-monza', 'acf-fiorentina':'cl_acf-fiorentina',
  }},
  esp: { src: 'tools/data/wf_laliga.json', out: 'tools/data/esp_fixes.json', key2id: {
    'fc-barcelona':'cl_fc-barcelona', 'real-madrid':'cl_real-madrid-cf', 'atletico-madrid':'cl_club-atletico-de-madrid',
    'athletic-club':'cl_athletic-club', 'real-sociedad':'cl_real-sociedad-de-futbol', 'real-betis':'cl_real-betis-balompie',
    'sevilla-fc':'cl_sevilla-fc', 'villarreal-cf':'cl_villarreal-cf', 'celta-de-vigo':'cl_rc-celta-de-vigo',
    'valencia-cf':'cl_valencia-cf', 'getafe-cf':'cl_getafe-cf', 'ca-osasuna':'cl_ca-osasuna',
    'rayo-vallecano':'cl_rayo-vallecano-de-madrid', 'deportivo-alaves':'cl_deportivo-alaves',
    'rcd-espanyol-de-barcelona':'cl_rcd-espanyol-de-barcelona', 'malaga-cf':'cl_malaga-cf',
    'levante-ud':'cl_levante-ud', 'elche-cf':'cl_elche-cf',
  }},
  fra: { src: 'tools/data/wf_fra.json', out: 'tools/data/fra_fixes.json', key2id: {
    'angers-sco':'cl_angers-sco', 'aj-auxerre':'cl_aj-auxerre', 'as-monaco-fc':'cl_as-monaco-fc',
    'es-troyes-ac':'cl_es-troyes-ac', 'fc-lorient':'cl_fc-lorient', 'le-havre-ac':'cl_le-havre-ac',
    'lille-osc':'cl_lille-osc', 'ogc-nice':'cl_ogc-nice', 'olympique-de-marseille':'cl_olympique-de-marseille',
    'olympique-lyonnais':'cl_olympique-lyonnais', 'paris-fc':'cl_paris-fc',
    'paris-saint-germain-fc':'cl_paris-saint-germain-fc', 'racing-club-de-lens':'cl_racing-club-de-lens',
    'rc-strasbourg-alsace':'cl_rc-strasbourg-alsace', 'stade-brestois-29':'cl_stade-brestois-29',
    'stade-rennais-fc-1901':'cl_stade-rennais-fc-1901', 'toulouse-fc':'cl_toulouse-fc',
  }},
  ger: { src: 'tools/data/wf_ger.json', out: 'tools/data/ger_fixes.json', key2id: {
    '1-fc-koeln':'cl_1-fc-koln', '1-fc-union-berlin':'cl_1-fc-union-berlin', '1-fsv-mainz-05':'cl_1-fsv-mainz-05',
    'bayer-leverkusen':'cl_bayer-04-leverkusen', 'bayern-munich':'cl_fc-bayern-munchen',
    'bor-moenchengladbach':'cl_borussia-monchengladbach', 'borussia-dortmund':'cl_borussia-dortmund',
    'eintracht-frankfurt':'cl_eintracht-frankfurt', 'fc-augsburg':'cl_fc-augsburg', 'fc-schalke-04':'cl_fc-schalke-04',
    'hamburger-sv':'cl_hamburger-sv', 'rb-leipzig':'cl_rb-leipzig', 'sc-freiburg':'cl_sc-freiburg',
    'sc-paderborn-07':'cl_sc-paderborn-07', 'tsg-hoffenheim':'cl_tsg-1899-hoffenheim',
    'vfb-stuttgart':'cl_vfb-stuttgart', 'werder-bremen':'cl_sv-werder-bremen',
  }},
  ned: { src: 'tools/data/wf_ned.json', out: 'tools/data/ned_fixes.json', key2id: {
    'afc-ajax':'cl_afc-ajax', 'az-alkmaar':'cl_az', 'fc-groningen':'cl_fc-groningen',
    'fc-twente':'cl_fc-twente-65', 'fc-utrecht':'cl_fc-utrecht', 'feyenoord':'cl_feyenoord-rotterdam',
    'fortuna-sittard':'cl_fortuna-sittard', 'go-ahead-eagles':'cl_go-ahead-eagles',
    'pec-zwolle':'cl_pec-zwolle', 'psv-eindhoven':'cl_psv', 'sc-cambuur':'cl_sc-cambuur-leeuwarden',
    'sc-heerenveen':'cl_sc-heerenveen', 'sparta-rotterdam':'cl_sparta-rotterdam',
    'willem-ii':'cl_willem-ii-tilburg',
  }},
  eng: { src: 'tools/data/wf_eng.json', out: 'tools/data/eng_fixes.json', key2id: {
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
  mls: { src: 'tools/data/wf_mls.json', out: 'tools/data/mls_fixes.json', key2id: {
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

// nat: código F4 derivado do EN→código do próprio build (EN_PT) — mesma resolução da saída
const buildSrc = readFileSync('tools/build_real_data.py', 'utf8');
const enPtBlock = buildSrc.match(/EN_PT = \{([\s\S]*?)\n    \}/);
const EN_PT = enPtBlock ? eval('({' + enPtBlock[1] + '})') : {};
const EN_PT_N = {}; for (const [k,v] of Object.entries(EN_PT)) EN_PT_N[norm(k)] = v;
const natOf = (enName) => EN_PT_N[norm(enName)] || EN_PT[enName] || null;

const byId = new Map(W.clubs.map(c=>[c.id,c]));
const key2club = {};
for (const key of Object.keys(SRC)) {
  if (key.startsWith('_')) continue;
  const _id = cfg.key2id[key];
  if (!_id) { console.error('!! key2id sem id p/ fonte key:', key); process.exit(1); }
  // fallback: se o clube foi derrubado do mundo (elenco <14 numa build anterior),
  // o id estático do key2id basta p/ classificar (gen só precisa do id).
  key2club[key] = byId.get(_id) || { id: _id, key, name: key, league: LEAGUE };
}

// índice fonte
const srcByKey = {}; const srcName = {}; const srcRows = [];
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  for (const r of rows) {
    const [sec,name,dob,nat] = r;
    srcByKey[`${norm(name)}|${dob}`] = {key, row:r};
    (srcName[norm(name)] ??= []).push({key, row:r});
    srcRows.push({key, row:r, nn: norm(name), dob});
  }
}
const suffixHitSrc = (worldName, dob) => {
  const wn = norm(worldName);
  for (const s of srcRows) { if (s.dob === dob && nameMatch(wn, s.nn)) return s; }
  return null;
};

const leagueIds = new Set(Object.values(key2club).map(c=>c.id));
const removals = []; const moves = []; const keep = []; const keepSet = new Set();
const movesIds = new Set();

// Loop A: jogadores do mundo em clubes da liga
for (const p of W.players) {
  if (!leagueIds.has(p.club)) continue;
  const ownClub = p.club;
  const hit = srcByKey[`${norm(p.name)}|${p.dob}`] || (() => { const s = suffixHitSrc(p.name, p.dob); return s ? {key:s.key, row:s.row} : null; })();
  if (hit && key2club[hit.key].id === ownClub) { keep.push({id:p.id, club:key2club[hit.key].id}); keepSet.add(p.id); continue; }
  if (hit) { if (!movesIds.has(p.id)) { moves.push({id:p.id, club:key2club[hit.key].id, dob:hit.row[2], nation:hit.row[3], nat:natOf(hit.row[3])}); movesIds.add(p.id); } continue; }
  // dob divergente, mesmo clube (nome bate) = keep
  const nm = srcName[norm(p.name)] || [];
  const same = nm.find(x => key2club[x.key].id === ownClub);
  if (same) { keep.push({id:p.id, club:key2club[same.key].id}); keepSet.add(p.id); continue; }
  removals.push(p.id);
}

// Loop B: linhas da fonte
const worldIdx = {};
for (const p of W.players) (worldIdx[norm(p.name)] ??= []).push(p);
const adds = [];
for (const r of srcRows) {
  const [sec, name, dob, nation] = r.row;
  const clubKey = r.key;
  // correspondência no mundo (exato → sufixo → nome só)
  let exact = (worldIdx[norm(name)] || []).find(p => p.dob === dob);
  if (!exact) {
    outer: for (const p of W.players) {
      if (p.dob !== dob) continue;
      if (nameMatch(norm(name), norm(p.name))) { exact = p; break outer; }
    }
  }
  // sem fallback por nome: dobs divergentes = pessoas diferentes (ex.: dois Mohamed Kaba)
  if (!exact) {
    // mesmo nome no MESMO clube com dob divergente = mesma pessoa (dado da fonte mais novo);
    // Loop A já marcou keep — não recriar duplicata
    const sameClub = (worldIdx[norm(name)] || []).find(p => p.club === key2club[clubKey].id);
    if (sameClub) exact = sameClub;
  }
  if (exact) {
    if (exact.club === key2club[clubKey].id) {
      if (!keepSet.has(exact.id)) { keep.push({id:exact.id, club:key2club[clubKey].id}); keepSet.add(exact.id); }
    } else if (!movesIds.has(exact.id)) {
      moves.push({id:exact.id, club:key2club[clubKey].id, dob:r.row[2], nation:r.row[3], nat:natOf(r.row[3])}); movesIds.add(exact.id);
    }
    continue;
  }
  const nat = natOf(nation);
  adds.push({club: key2club[clubKey].id, sec, name, dob, nation, nat});
  if (!nat) console.log('  !! nat não resolvido:', nation, '→', name);
}

const out = {
  _meta: {
    league: LEAGUE,
    src: `worldfootball.net (${cfg.src})`,
    consulta: '2026-12-15',
    fonte_dados: cfg.src,
    gerado_por: 'tools/audit/gen_league_fixes.mjs',
    nota: 'removals = fora dos elencos atuais (vínculo antigo falso); moves = no fonte mas em outro clube no mundo; keep = confirmado; adds = atuais ausentes (OA modelo na build). id/pos/OVR preservados.',
    counts: {removals: removals.length, moves: moves.length, keep: keep.length, adds: adds.length},
  },
  removals, moves, keep, adds,
};
writeFileSync(cfg.out, JSON.stringify(out, null, 1));
console.log(`[${LEAGUE}] removals=${removals.length} moves=${moves.length} keep=${keep.length} adds=${adds.length} → ${cfg.out}`);
console.log('moves:', moves.slice(0, 10).map(m=>m.id+'→'+m.club).join(', ') + (moves.length>10?' …':''));
console.log('nat não resolvidos:', adds.filter(a=>!a.nat).length);
