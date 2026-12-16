// Gera tools/data/pt_fixes.json a partir de world.json × wf_pt.json (auditoria Primeira Liga).
// removals: fora dos12 elencos atuais | moves: no fonte PT mas em outro clube no mundo
// keep: no elenco atual do próprio clube | adds: no fonte e ausente do mundo.
import { readFileSync, writeFileSync } from 'node:fs';

const worldPath = process.argv[2] || 'js/data/world.json';
const W = JSON.parse(readFileSync(worldPath, 'utf8'));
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
  Venezuela:'VEN','South Africa':'RSA',Italy:'ITA',Netherlands:'NED',Germany:'GER',
};
const KEY2ID = {
  porto:'cl_fc-porto', benfica:'cl_sport-lisboa-e-benfica', sporting:'cl_sporting-clube-de-portugal',
  'santa-clara':'cl_cd-santa-clara', arouca:'cl_fc-arouca', braga:'cl_sporting-clube-de-braga',
  'gil-vicente':'cl_gil-vicente-fc', famalicao:'cl_fc-famalicao', moreirense:'cl_moreirense-fc',
  vitoria:'cl_vitoria-guimaraes', maritimo:'cl_cs-maritimo', estoril:'cl_gd-estoril-praia',
};
const norm = (s) => String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z\s]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();

const ptIds = new Set(Object.values(KEY2ID));
const byId = new Map(W.clubs.map(c=>[c.id,c]));

// índice fonte
const srcByKey = {}; const srcName = {};
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  for (const r of rows) {
    srcByKey[`${norm(r[1])}|${r[2]}`] = {key, row:r};
    (srcName[norm(r[1])] ??= []).push({key, row:r});
  }
}
const id2key = new Map(Object.entries(KEY2ID).map(([k,id])=>[id,k]));

const removals = [], moves = [], keep = [];
// Loop A — jogadores DO mundo em clube PT: verified→keep, resto→removals
for (const p of W.players) {
  if (!ptIds.has(p.club)) continue;
  const ownKey = id2key.get(p.club);
  const hit = srcByKey[`${norm(p.name)}|${p.dob}`];
  if (hit && hit.key === ownKey) { keep.push({id:p.id, club:p.club}); continue; }
  const same = (srcName[norm(p.name)]||[]).find(x=>x.key===ownKey && x.row[2] === p.dob);
  if (same) { keep.push({id:p.id, club:p.club}); continue; }
  removals.push(p.id);
}

// Loop B — linhas do fonte: match exato no mundo em OUTRO clube → moves (inbound);
// sem match em lugar nenhum → adds.
const worldIdx = {}; for (const p of W.players) (worldIdx[norm(p.name)] ??= []).push(p);
const keepSet = new Set(keep.map(k=>k.id));
const movesIds = new Set();
const adds = [];
for (const [key, rows] of Object.entries(SRC)) {
  if (key.startsWith('_')) continue;
  const club = KEY2ID[key];
  for (const r of rows) {
    const [sec, name, dob, nation] = r;
    const exact = (worldIdx[norm(name)]||[]).find(p=>p.dob===dob);
    if (exact) {
      if (keepSet.has(exact.id)) continue;            // já no clube certo
      if (movesIds.has(exact.id)) continue;           // já movido
      if (exact.club === club) { keep.push({id:exact.id, club}); keepSet.add(exact.id); continue; } // cobre Loop A por outro ângulo
      moves.push({id: exact.id, club});
      movesIds.add(exact.id);
      continue;
    }
    const nat = N2C[nation];
    if (!nat) { console.log('!! nation sem código:', nation, name); continue; }
    adds.push({club, sec, name, dob, nation, nat});
  }
}
// jogadores PT removidos que AINDA estão em moves (não devem — moves é p/ quem não está em PT)
for (const m of moves) if (removals.includes(m.id)) console.log('!! move×removal overlap:', m.id);
// removes adds duplicados por id determinístico (mesmo nome+clube)
const seen = new Set(); const addsU = [];
for (const a of adds) { const k = a.name+'|'+a.club; if (seen.has(k)) { console.log('!! dup add:', k); continue; } seen.add(k); addsU.push(a); }

const out = {
  _meta: {
    src: 'worldfootball.net (Primeira Liga Squad 2026/27, co123)', consulta: '2026-12-15',
    fonte_dados: 'tools/data/wf_pt.json', gerado_por: 'tools/audit/gen_pt_fixes.mjs',
    nota: 'removals = fora dos12 elencos atuais (vínculo FIFA22 2021/22 falso); moves = no fonte PT mas em outro clube no mundo; keep = confirmado no elenco atual; adds = atuais ausentes do mundo (OA modelo-wf26 na build). id/pos/OVR de existentes preservados.',
  },
  removals, moves, keep, adds: addsU,
};
writeFileSync('tools/data/pt_fixes.json', JSON.stringify(out, null, 1));
console.log(`removals=${removals.length} moves=${moves.length} keep=${keep.length} adds=${addsU.length}`);
console.log('moves:', moves.map(m=>m.id+'→'+m.club).join(', '));
console.log('keep:', keep.map(k=>k.id+'→'+k.club).join(', '));
