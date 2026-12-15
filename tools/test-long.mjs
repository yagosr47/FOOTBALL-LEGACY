// tools/test-long.mjs — estabilidade de longo prazo: 4 temporadas completas
import { createCareer } from '../js/careerMode.js';
import { advanceDay, createUsersMatch, recordUsersResult } from '../js/seasonEngine.js';
import { standingsFor } from '../js/competitions.js';
import { squadOf } from '../js/players.js';

let pass = 0, fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓', label); }
  else { fail++; console.error('  ✗ FALHOU:', label); }
}

const s = createCareer({ managerName: 'Longevity', mode: 'custom', difficulty: 'medio', custom: { name: 'FC Longo', country: 'val', division: 2 } });

const targetSeasons = 4;
const startYear = s.season.year;
let matches = 0, guard = 0;
const squadSizes = [];

while (s.season.year < startYear + targetSeasons && guard++ < 5000) {
  const r = advanceDay(s);
  if (r.pendingMatch) {
    const m = createUsersMatch(s, r.pendingMatch);
    const { playFullMatch } = await import('../js/matchEngine.js');
    playFullMatch(s, m);
    recordUsersResult(s, r.pendingMatch, m);
    matches++;
  }
  if (guard % 100 === 0) {
    const sizes = Object.values(s.clubs).filter((c) => c.playable !== false).map((c) => squadOf(s, c.id).length);
    squadSizes.push(Math.min(...sizes));
  }
}

ok(s.season.year >= startYear + targetSeasons, `${targetSeasons} temporadas completas (${startYear} → ${s.season.year})`);
ok(matches >= 60, `partidas do usuário: ${matches}`);
ok(s.history.length >= targetSeasons, `histórico: ${s.history.length} temporadas`);

// elencos íntegros
// integridade medida nos clubes JOGÁVEIS (contêineres fora das ligas decaem naturalmente com aposentadorias)
const sizes = Object.values(s.clubs).filter((c) => c.playable !== false).map((c) => ({ name: c.name, n: squadOf(s, c.id).length }));
const minSize = Math.min(...sizes.map((x) => x.n));
const avgSize = sizes.reduce((a, x) => a + x.n, 0) / sizes.length;
ok(minSize >= 11, `menor elenco do mundo: ${minSize} (média ${avgSize.toFixed(1)})`);
const worstClubs = sizes.slice().sort((a, b) => a.n - b.n).slice(0, 3);
if (minSize < 14) console.log('   clubes menores:', worstClubs.map((x) => `${x.name}:${x.n}`).join(', '));

// nenhuma tabela com NaN
let nanFound = false;
for (const [id, table] of Object.entries(s.competitions.standings)) {
  for (const row of table) {
    if ([row.pts, row.gf, row.ga, row.p].some((v) => !Number.isFinite(v))) nanFound = true;
  }
}
ok(!nanFound, 'tabelas sem NaN');

// jogadores: idade coerente, sem NaN em atributos
const players = Object.values(s.players);
const bad = players.filter((p) => ![p.overall, p.age, p.value].every(Number.isFinite) || p.overall < 1 || p.overall > 99);
ok(bad.length === 0, `atributos válidos em ${players.length} jogadores (${bad.length} ruins)`);
const retired = players.filter((p) => p.retired).length;
const youth = players.filter((p) => p.age <= 19).length;
ok(youth > 30, `renovação geracional: ${retired} aposentados, ${youth} com 19 anos ou menos`);

// tamanho do save
const json = JSON.stringify(s);
ok(json.length < 12_000_000, `JSON final: ${(json.length / 1e6).toFixed(2)} MB`);

// clubes com orçamento finito (não explodiram)
const budgets = Object.values(s.clubs).map((c) => c.budget);
ok(budgets.every((b) => Number.isFinite(b) && b > -500_000_000 && b < 50_000_000_000), 'orçamentos em faixa segura');

console.log(`\nRESULTADO LONG: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
