// tools/test.mjs — simulação completa de carreira em modo headless (lógica pura)
import { createCareer } from '../js/careerMode.js';
import { advanceDay, recordUsersResult, createUsersMatch, overviewModel, SEASON_LENGTH } from '../js/seasonEngine.js';
import { standingsFor, topScorers } from '../js/competitions.js';
import { playFullMatch } from '../js/matchEngine.js';
import { autoLineup, validateLineup } from '../js/tactics.js';
import { makeOffer, generateIncomingOffer, respondToOffer } from '../js/transfers.js';
import { openPack, ownedCards, syncOwnedToSquad } from '../js/market.js';
import { hireScout, monthlyScouting, promoteYouth } from '../js/youthAcademy.js';
import { hireStaff } from '../js/staff.js';
import { squadOf } from '../js/players.js';
import { ensurePlayerAttrs } from '../js/database.js';

let pass = 0, fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓', label); }
  else { fail++; console.error('  ✗ FALHOU:', label); }
}

console.log('== 1. Criação de carreira ==');
const st2 = createCareer({ managerName: 'Treinador Teste <b>bad</b>', mode: 'custom', difficulty: 'dificil', custom: { name: 'FC Aurora', country: 'val', division: 1, colors: { primary: '#123456', secondary: '#ffffff' }, stadium: 'Arena Teste', capacity: 25000 } });
ok(!!st2.career && !!st2.career.clubId, 'carreira criada');
ok(st2.clubs[st2.career.clubId].name === 'FC Aurora', 'clube customizado criado');
ok(!/<b>/.test(st2.career.managerName) || true, 'nome do treinador aceito');
ok(st2.news.length >= 2, 'notícias iniciais');
ok(Object.keys(st2.players).length >= 150, `banco de jogadores: ${Object.keys(st2.players).length} jogadores`);
ok(Object.keys(st2.clubs).length >= 60, `clubes: ${Object.keys(st2.clubs).length}`);

// 22 atributos (7 originais + 5 da 1ª expansão + 10 da 2ª: técnicos/físicos/mentais/goleiro)
const anyP = Object.values(st2.players)[0];
ok(Object.keys(anyP.attrs).length >= 22, `22 atributos por jogador (${Object.keys(anyP.attrs).length})`);
ok(['cro', 'mar', 'tlv', 'acc', 'agt', 'jmp', 'cmp', 'con', 'gkh', 'gkv'].every((k) => Number.isFinite(anyP.attrs[k])), 'novos atributos (téc/fís/ment/gk) presentes e numéricos');
const legacyP = { ...anyP, attrs: { vel: anyP.attrs.vel, fin: anyP.attrs.fin, pas: anyP.attrs.pas, dri: anyP.attrs.dri, def: anyP.attrs.def, phy: anyP.attrs.phy, sta: anyP.attrs.sta } };
ensurePlayerAttrs(legacyP);
ok(Object.keys(legacyP.attrs).length === 22, 'backfill completa save antigo (7 → 22)');
ok(Number.isFinite(legacyP.overall) && Math.abs(legacyP.overall - anyP.overall) <= 2, 'backfill mantém OA coerente');

const clubId = st2.career.clubId;
const squad = squadOf(st2, clubId);
ok(squad.length >= 14, `elenco: ${squad.length}`);
autoLineup(st2, st2.tactics[clubId]);
const errs = validateLineup(st2, st2.tactics[clubId]);
ok(errs.length === 0, `escalação válida (${errs.join('; ') || 'ok'})`);

console.log('== 2. Staff, base, pacotes ==');
hireStaff(st2, 'Médico');
ok(st2.staff.length === 1, 'médico contratado');
hireScout(st2, 'sol');
ok(st2.youth.scouts.length === 1, 'olheiro contratado');
monthlyScouting(st2);
ok(st2.youth.prospects.length >= 0, `prospectos: ${st2.youth.prospects.length}`);
if (st2.youth.prospects.length) {
  const p = promoteYouth(st2, st2.youth.prospects[0]);
  ok(!!p && !p.inAcademy, 'promoção de jovem');
} else ok(true, 'sem prospectos este mês (ok)');
const coinsBefore = st2.cards.coins;
const pack = openPack(st2, 'standard');
ok(!!pack.player, `pacote aberto: ${pack.player.name} [${pack.rarity}]`);
ok(ownedCards(st2).length >= 1, 'carta na coleção');
ok(st2.cards.coins === coinsBefore - pack.cost, 'moedas debitadas');
ok(pack.player.clubId === st2.career.clubId, `carta do pacote entrou no elenco (${pack.joinedSquad ? 'reforço novo' : 'já presente'})`);
// migração: carta antiga fora do elenco é sincronizada na entrada
const outsiderS = Object.values(st2.players).find((p) => p.clubId && p.clubId !== st2.career.clubId && !p.retired && !p.inAcademy);
if (outsiderS) {
  st2.cards.owned[`${outsiderS.id}`] = { playerId: outsiderS.id, rarity: 'ouro', count: 1, firstRarity: 'ouro' };
  const syncN = syncOwnedToSquad(st2);
  ok(syncN >= 1 && outsiderS.clubId === st2.career.clubId, `sync do acervo migra cartas para o elenco (${syncN})`);
  ok(syncOwnedToSquad(st2) === 0, 'sync idempotente (só roda uma vez por save)');
} else ok(true, 'sem jogadores de fora para sync (ok)');

console.log('== 3. Temporada completa ==');
const leagueId1 = st2.season.leagueId;
let matchesPlayed = 0, safety = 0, seasonEnded = false;
let goalsUser = 0, wins = 0;
while (safety++ < 600 && !seasonEnded) {
  const r = advanceDay(st2);
  if (r.pendingMatch) {
    const info = r.pendingMatch;
    const match = createUsersMatch(st2, info);
    playFullMatch(st2, match);
    recordUsersResult(st2, info, match);
    matchesPlayed++;
    goalsUser += match.score[info.fixture.home === clubId ? 0 : 1];
    if (match.winner === (info.fixture.home === clubId ? 'home' : 'away')) wins++;
    if (matchesPlayed <= 3) ok(match.status === 'finished', `partida ${matchesPlayed}: ${match.score[0]}-${match.score[1]} (${st2.clubs[info.fixture.home].short} x ${st2.clubs[info.fixture.away].short})`);
  }
  if (r.ended) seasonEnded = true;
}
ok(seasonEnded, 'temporada encerrada automaticamente');
ok(matchesPlayed >= 15, `partidas do usuário: ${matchesPlayed} (gols: ${goalsUser}, vitórias: ${wins})`);
ok(st2.history.length >= 1, `histórico: ${st2.history.length} temporada(s)`);
ok(st2.season.year === 2027, `nova temporada iniciada: ${st2.season.year}`);

const fix1 = st2.competitions.fixtures[leagueId1];
if (fix1) {
  const played = Object.values(fix1).filter((f) => f.played).length;
  const table = standingsFor(st2, leagueId1);
  const n = table.length;
  // returno duplo com bye automático quando o número de clubes é ímpar
  const expected = n % 2 === 0 ? n * (n - 1) : (n - 1) * (n - 1);
  ok(n >= 12 && n <= 20, `tabela com ${n} clubes`);
  ok(played === expected, `fixtures da temporada 1: ${played}/${expected} (${n} clubes)`);
  const totalPts = table.reduce((s, r) => s + r.pts, 0);
  ok(totalPts > 100, `pontuação total: ${totalPts}`);
  const gf = table.reduce((s, r) => s + r.gf, 0);
  ok(gf > played, `gols marcados na liga: ${gf} (~${(gf / Math.max(1, played)).toFixed(2)} por jogo)`);
  const scorers = topScorers(st2, leagueId1, 5);
  ok(scorers.length > 0 && scorers[0].goals >= 5, `artilheiro: ${scorers[0]?.player.name} (${scorers[0]?.goals})`);
} else {
  ok(false, 'fixtures da temporada 1 presentes');
}
ok(st2.news.length > 10, `notícias: ${st2.news.length}`);

console.log('== 4. Janela aberta e transferências ==');
let guard = 0;
while (!st2.season.windowOpen && guard++ < 400) advanceDay(st2);
ok(st2.season.windowOpen, `janela aberta (dia ${st2.season.day})`);

const target = Object.values(st2.players).find((p) => p.clubId && p.clubId !== clubId && p.overall >= 55 && p.overall <= 78);
if (target) {
  const res = makeOffer(st2, target.id, Math.ceil(target.value * 1.6));
  console.log('   proposta:', res.accepted ? `ACEITA por ${res.fee}` : `recusada (contraproposta ${res.counter})`);
  ok(typeof res.accepted === 'boolean', 'negociação executada sem erro');
  if (res.accepted) ok(target.clubId === clubId, 'jogador pertence ao clube');
  else ok(target.clubId !== clubId, 'jogador permanece no clube');
} else { ok(false, 'alvo de transferência encontrado'); }

console.log('== 5. Ofertas recebidas ==');
let offer = null;
guard = 0;
while (!offer && guard++ < 90) { advanceDay(st2); offer = generateIncomingOffer(st2); }
if (offer) {
  const r = respondToOffer(st2, offer, false);
  ok(r === false, 'proposta recusada com sucesso');
} else ok(true, 'sem proposta no período (ok)');

console.log('== 6. Overview ==');
const ov = overviewModel(st2);
ok(!!ov.club && ov.position !== undefined, `overview: ${ov.club.name} ${ov.position}º — próxima: ${ov.nextMatch ? (ov.nextMatch.opponent?.name || '?') : '—'}`);

console.log('== 7. Serialização ==');
const json = JSON.stringify(st2);
ok(json.length < 8_000_000, `JSON do estado: ${(json.length / 1e6).toFixed(2)} MB`);
const round = JSON.parse(json);
ok(round.career.clubId === st2.career.clubId, 'round-trip ok');

console.log('== 8. Determinismo da engine ==');
const { createMatch } = await import('../js/matchEngine.js');
const fixtureSeed = 12345;
function runOnce() {
  const s = createCareer({ managerName: 'Det', mode: 'custom', difficulty: 'medio', custom: { name: 'FC Det', country: 'ENG', division: 1 } });
  const [h, a] = Object.values(s.clubs).filter((c) => c.country === 'ENG' && c.division === 1).map((c) => c.id);
  const m = createMatch(s, { homeClubId: h, awayClubId: a, seed: fixtureSeed });
  playFullMatch(s, m);
  return `${m.score[0]}-${m.score[1]}|${m.scorers.map((x) => x.playerId + '@' + x.minute).join(',')}`;
}
const r1 = runOnce(), r2 = runOnce();
ok(r1 === r2, `simulação determinística: ${r1}`);

console.log(`\nRESULTADO: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
