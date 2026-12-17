// tools/audit/scan_names.mjs — Etapa 1: varredura automática dos159 clubes jogáveis
import { readFileSync, writeFileSync } from 'fs';
const w = JSON.parse(readFileSync('js/data/world.json', 'utf8'));
const clubs = new Map(w.clubs.map(c => [c.id, c]));
const playable = w.clubs.filter(c => c.playable && !c.container);
const byClub = new Map(playable.map(c => [c.id, []]));
for (const p of w.players) if (byClub.has(p.club)) byClub.get(p.club).push(p);

const PLACEHOLDER = /(player|jogador|teste|test\b|generic|desconhecido|unknown|n\/a|none|blank|lorem|asdf|xxx|fulano|ciclano|beltrano)/i;
const SYNTH = /(inho|ão|zinho|zão|inho de|inho do)$/i; // terminações clássicas — só sinaliza p/ revisão
const report = { total: 0, perLeague: {}, issues: [], clubs: [] };

// índice global p/ duplicatas
const nameIdx = new Map();      // nome normalizado -> [{id, club}]
const sofifaIdx = new Map();     // sofifa id -> [ids]
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, '').trim();

for (const c of playable) {
  const ps = byClub.get(c.id);
  report.total += ps.length;
  report.perLeague[c.league] = report.perLeague[c.league] || { clubs: 0, players: 0, flagged: 0 };
  report.perLeague[c.league].clubs++;
  report.perLeague[c.league].players += ps.length;

  const seen = new Map();
  const flagged = [];
  for (const p of ps) {
    const reasons = [];
    const nm = p.name || '';
    // b) placeholders / padrões sintéticos
    if (PLACEHOLDER.test(nm)) reasons.push('placeholder');
    if (/^\d+$/.test(nm) || /\d{3,}/.test(nm)) reasons.push('contem-digitos');
    if (nm.trim().split(/\s+/).length < 2 || nm.length < 5) reasons.push('nome-insuficiente');
    if (/[?*]|^$/.test(nm)) reasons.push('caracteres-invalidos');
    // c) marca de gerado: dob 29/02 em massa + fonte modelo
    if ((p.dob || '').endsWith('-02-29')) reasons.push('dob-29-02');
    if (p.src === 'pos-fifa22' || p.attrsSrc === 'modelo') reasons.push('atributos-modelo');
    if (p.clubSrc === 'fifa22' && c.league === 'bra') reasons.push('fifa22-serieA-falso');
    // a) duplicatas no mesmo clube
    const key = norm(nm);
    if (seen.has(key)) reasons.push('dup-mesmo-clube:' + seen.get(key));
    else seen.set(key, p.id);
    // sintéticos terminação -inho/-ão (sinaliza p/ revisão manual; muitos são apelidos reais)
    if (SYNTH.test(nm.split(' ').pop()) && !reasons.length) reasons.push('terminacao-sintetica-revisar');
    if (reasons.length) {
      flagged.push({ id: p.id, name: nm, pos: p.pos, oa: p.oa, age: p.age, nat: p.nat, src: p.src, clubSrc: p.clubSrc, reasons });
      report.issues.push({ club: c.id, clubName: c.name, league: c.league, id: p.id, name: nm, pos: p.pos, oa: p.oa, reasons });
    }
    // índices globais
    const nk = key;
    if (!nameIdx.has(nk)) nameIdx.set(nk, []);
    nameIdx.get(nk).push({ id: p.id, club: c.id, dob: p.dob, name: nm });
    if (p.sofifa) { if (!sofifaIdx.has(p.sofifa)) sofifaIdx.set(p.sofifa, []); sofifaIdx.get(p.sofifa).push(p.id); }
  }
  const validCount = ps.length - flagged.length;
  report.clubs.push({ id: c.id, name: c.name, league: c.league, total: ps.length, flagged: flagged.length, valid: validCount, below14: validCount < 14, flaggedPlayers: flagged });
  report.perLeague[c.league].flagged += flagged.length;
}

// a) mesmo nome em múltiplos clubes jogáveis (com mesmo dob = quase certamente cópia)
const crossClub = [];
for (const [k, list] of nameIdx) {
  const clubsSet = new Set(list.map(x => x.club));
  if (clubsSet.size > 1) {
    const dobs = new Set(list.map(x => x.dob));
    crossClub.push({ name: list[0].name, n: list.length, clubs: [...clubsSet].map(id => clubs.get(id)?.name || id), sameDob: dobs.size === 1, entries: list });
  }
}
// sofifa duplicado
const dupSofifa = [...sofifaIdx.entries()].filter(([, v]) => v.length > 1);

writeFileSync('tools/audit/scan_report.json', JSON.stringify({ report, crossClub, dupSofifa }, null, 1));
console.log('== Etapa1: varredura ==');
console.log('clubes jogáveis:', playable.length, '| jogadores:', report.total);
for (const [lg, s] of Object.entries(report.perLeague)) console.log(` ${lg}: ${s.clubs} clubes, ${s.players} jogadores, ${s.flagged} sinalizados`);
const below = report.clubs.filter(c => c.below14);
console.log('clubes com <14 válidos:', below.length, below.map(c => `${c.name}(${c.valid}/${c.total})`));
console.log('nomes em múltiplos clubes (mesmo dob):', crossClub.filter(c => c.sameDob).length, '| (dob diferente):', crossClub.filter(c => !c.sameDob).length);
console.log('sofifa ids duplicados:', dupSofifa.length);
console.log('motivos:', JSON.stringify(report.issues.reduce((a, i) => { for (const r of i.reasons) a[r.split(':')[0]] = (a[r.split(':')[0]] || 0) + 1; return a; }, {})));
