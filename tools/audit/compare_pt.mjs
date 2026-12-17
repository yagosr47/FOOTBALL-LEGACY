// Auditoria Primeira Liga: compara elencos do mundo (fifa22) × fonte worldfootball (wf_pt.json)
// Classificação por clube: VERIFIED (no elenco atual do clube), MOVED (em outro clube PT),
// OUT (não está em nenhum dos12), MISSING (no fonte e ausente do mundo).
import { readFileSync } from 'node:fs';

const W = JSON.parse(readFileSync('js/data/world.json', 'utf8'));
const SRC = JSON.parse(readFileSync('tools/data/wf_pt.json', 'utf8'));

const N2C = {
  Portugal:'POR',Brazil:'BRA',Poland:'POL',Argentina:'ARG',Croatia:'CRO',Nigeria:'NGA',England:'ENG',
  Denmark:'DEN',Ukraine:'UKR',Lithuania:'LTU',Australia:'AUS',Sweden:'SWE',Morocco:'MAR',France:'FRA',
  Norway:'NOR',Luxembourg:'LUX',Greece:'GRE',Spain:'ESP','Ivory Coast':'CIV',Colombia:'COL',Belgium:'BEL',
  Mexico:'MEX','Dominican Republic':'DOM','South Korea':'KOR',Japan:'JPN',Slovakia:'SVK',Serbia:'SRB',
  'Bosnia-Herzegovina':'BIH',Switzerland:'SUI',Turkey:'TUR','Cape Verde Islands':'CPV','Burkina Faso':'BFA',
  Uruguay:'URU',Senegal:'SEN',Mozambique:'MOZ',Angola:'ANG','Guinea-Bissau':'GNB',Mali:'MLI',Hungary:'HUN',
  Romania:'ROU',Russia:'RUS',Montenegro:'MNE',Ecuador:'ECU',Peru:'PER',Austria:'AUT',Martinique:'MTQ',
  Zambia:'ZAM',Scotland:'SCO',Slovenia:'SVN',Cyprus:'CYP',Jamaica:'JAM',Congo:'COG',Algeria:'ALG',
  Venezuela:'VEN','South Africa':'RSA',Italy:'ITA',Netherlands:'NED',Germany:'GER',Bolivia:'BOL',
  Paraguay:'PAR',Chile:'CHI',Canada:'CAN',Ireland:'IRL',Ghana:'GHA',Cameroon:'CMR',Mali2:'MLI',
};
const norm = (s) => String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z\s]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();

// clubes jogáveis PT (league id = 'por')
const ptClubs = W.clubs.filter(c=>c.playable && !c.container && c.league==='por');
console.log('== Clubes PT do jogo ==', ptClubs.length);
for (const c of ptClubs) console.log('  ', c.id, '|', c.name);

// fonte: key → club (mapa explícito — matching por substring erra com 'sporting'×2)
const KEY2ID = {
  porto:'cl_fc-porto', benfica:'cl_sport-lisboa-e-benfica', sporting:'cl_sporting-clube-de-portugal',
  'santa-clara':'cl_cd-santa-clara', arouca:'cl_fc-arouca', braga:'cl_sporting-clube-de-braga',
  'gil-vicente':'cl_gil-vicente-fc', famalicao:'cl_fc-famalicao', moreirense:'cl_moreirense-fc',
  vitoria:'cl_vitoria-guimaraes', maritimo:'cl_cs-maritimo', estoril:'cl_gd-estoril-praia',
};
const byId = new Map(W.clubs.map(c=>[c.id,c]));
const key2club = {};
for (const key of Object.keys(SRC)) {
  if (key.startsWith('_')) continue;
  const match = byId.get(KEY2ID[key]);
  if (!match) { console.log('!! sem match p/ fonte key:', key); continue; }
  key2club[key] = match;
}
console.log('fonte keys mapeadas:', Object.keys(key2club).length);

// índice fonte: norm(name)|dob → {key, row}; e norm(name) → rows
const srcByKey = {}; const srcName = {};
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  for (const r of rows) {
    const [sec,name,dob,nat] = r;
    srcByKey[`${norm(name)}|${dob}`] = {key, row:r};
    (srcName[norm(name)] ??= []).push({key, row:r});
  }
}

const ptIds = new Set(ptClubs.map(c=>c.id));
const worldPT = W.players.filter(p=>ptIds.has(p.club));
console.log('\nmundo jogadores PT:', worldPT.length);

const stats = {}; const moved=[], out=[], verified=[];
for (const key of Object.keys(key2club)) stats[key]={verified:0,moved:0,out:0,missing:0,total:0};
const id2key = new Map(Object.entries(key2club).map(([k,c])=>[c.id,k]));

for (const p of worldPT) {
  const ownKey = id2key.get(p.club);
  const hit = srcByKey[`${norm(p.name)}|${p.dob}`];
  if (hit && hit.key===ownKey) { stats[ownKey].verified++; verified.push(p.id); continue; }
  if (hit) { stats[ownKey].moved++; moved.push({id:p.id,name:p.name,dob:p.dob,from:key2club[ownKey].name,to:key2club[hit.key].name,oa:p.oa,clubSrc:p.clubSrc}); continue; }
  // fallback: nome só no MESMO clube (dob divergente?)
  const nm = srcName[norm(p.name)]||[];
  const same = nm.find(x=>x.key===ownKey);
  if (same) { stats[ownKey].verified++; verified.push(p.id); console.log('  ~ dob divergente (mesmo clube):', p.name, p.dob, 'vs', same.row[1], same.row[2]); continue; }
  stats[ownKey].out++; out.push({id:p.id,name:p.name,dob:p.dob,club:key2club[ownKey].name,oa:p.oa,pos:p.pos,clubSrc:p.clubSrc,nmHits:nm.map(x=>key2club[x.key].name+':'+x.row[2]).join(';')||'—'});
}

// missing: fonte sem correspondente no mundo (name+dob em qualquer lugar)
const worldIdx = {}; for (const p of W.players) { (worldIdx[norm(p.name)] ??= []).push(p); }
const missing=[]; const inbound=[];
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  for (const r of rows) {
    const [sec,name,dob,nat]=r;
    const hits = worldIdx[norm(name)]||[];
    const exact = hits.find(p=>p.dob===dob);
    if (!exact) { if (stats[key]) stats[key].missing++; missing.push({key,name,dob,nat,sec}); continue; }
    // existe no mundo: deveria estar neste clube PT?
    if (exact.club !== key2club[key].id) {
      const fromClubs = exact.club ? (W.clubs.find(c=>c.id===exact.club)?.name ?? exact.club) : '(sem clube)';
      inbound.push({key,name,dob,worldClub:fromClubs,src:key2club[key].name,oa:exact.oa,clubSrc:exact.clubSrc});
    }
  }
}

console.log('\n== Por clube ==');
console.log('clube'.padEnd(16),'ver'.padStart(4),'mov'.padStart(4),'out'.padStart(4),'falta'.padStart(5),'mundo'.padStart(5));
for (const [key,st] of Object.entries(stats)) {
  const wc = worldPT.filter(p=>p.club===key2club[key].id).length;
  console.log(key.padEnd(16), String(st.verified).padStart(4), String(st.moved).padStart(4), String(st.out).padStart(4), String(st.missing).padStart(5), String(wc).padStart(5));
}
const T = Object.values(stats).reduce((a,s)=>({v:a.v+s.verified,m:a.m+s.moved,o:a.o+s.out,f:a.f+s.missing}),{v:0,m:0,o:0,f:0});
console.log('TOTAL'.padEnd(16), String(T.v).padStart(4), String(T.m).padStart(4), String(T.o).padStart(4), String(T.f).padStart(5));

console.log('\n== MOVED ('+moved.length+') ==');
for (const m of moved) console.log(` ${m.name} (${m.dob}) ${m.oa} ${m.from} → ${m.to} [${m.clubSrc}]`);
console.log('\n== OUT — fora de todos os12 PT ('+out.length+', amostra30) ==');
for (const m of out.slice(0,30)) console.log(` ${m.name} (${m.dob}) ${m.pos} oa${m.oa} @${m.club} src=${m.clubSrc} | nome em outra fonte: ${m.nmHits}`);
console.log('\n== MISSING — no fonte e ausente do mundo ('+missing.length+', amostra30) ==');
for (const m of missing.slice(0,30)) console.log(` ${m.key}: ${m.name} (${m.dob}) ${m.nat} ${m.sec}`);
console.log('\n== INBOUND — no fonte PT mas no mundo OUTRO clube ('+inbound.length+', amostra40) ==');
for (const m of inbound.slice(0,40)) console.log(` ${m.key}: ${m.name} (${m.dob}) oa${m.oa} mundo=@${m.worldClub} [${m.clubSrc}] → deveria=@${m.src}`);
