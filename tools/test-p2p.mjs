// tools/test-p2p.mjs — fluxo determinístico de desafio entre dois "jogadores"
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
let pass = 0, fail = 0;
const ok = (c, l) => { if (c) { pass++; console.log('  ✓', l); } else { fail++; console.error('  ✗ FALHOU:', l); } };

const dom = new JSDOM(readFileSync('index.html', 'utf8'), { url: 'http://localhost/' });
global.window = dom.window; global.document = dom.window.document;
global.localStorage = dom.window.localStorage;
if (dom.window.requestAnimationFrame) global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window); else global.requestAnimationFrame = (fn) => setTimeout(fn, 16);
global.CustomEvent = dom.window.CustomEvent; global.Event = dom.window.Event;
global.HTMLElement = dom.window.HTMLElement; global.Image = dom.window.Image;

const { createCareer } = await import('../js/careerMode.js');
const p2p = await import('../js/p2pNetwork.js');

// jogador A
const a = createCareer({ managerName: 'Amigo A', mode: 'custom', difficulty: 'medio', custom: { name: 'FC Alpha', country: 'val', division: 1 } });
// jogador B (mesmo mundo, clube diferente)
const b = createCareer({ managerName: 'Amigo B', mode: 'custom', difficulty: 'medio', custom: { name: 'FC Beta', country: 'nor', division: 1 } });

console.log('== desafio determinístico ==');
const payload = p2p.buildFriendlyChallenge(a);
ok(Number.isInteger(payload.seed), `payload com seed ${payload.seed}`);
ok(payload.starters.length === 11, '11 titulares no snapshot');
const code = p2p.encodeChallenge(payload);
ok(code.startsWith('FLC1.'), 'código exportado');

// B importa e simula
const decoded = p2p.decodeChallenge(code);
const teamB = p2p.snapshotTeam(b);
const result1 = p2p.runFriendlyChallenge(decoded, teamB);
ok(result1.score.length === 2 && Number.isFinite(result1.score[0]), `resultado B: ${result1.score[0]}-${result1.score[1]}`);

// mesmo código, mesmo resultado (determinismo)
const result2 = p2p.runFriendlyChallenge(p2p.decodeChallenge(code), p2p.snapshotTeam(b));
ok(result1.score[0] === result2.score[0] && result1.score[1] === result2.score[1], 'mesma seed ⇒ mesmo resultado');

// A verifica a resposta de B
const reply = p2p.buildResultReply(decoded, teamB, result1);
const replyCode = p2p.encodeReply(reply);
const verified = p2p.verifyResultReply(p2p.decodeReply(replyCode));
ok(verified.ok, 'resposta verificada com sucesso (sem manipulação)');

// aduleração é detectada
const forged = p2p.decodeReply(replyCode);
forged.result.score = [9, 0];
const forgedCheck = p2p.verifyResultReply(forged);
ok(!forgedCheck.ok, 'resultado adulterado é detectado');

console.log('== p2pNetwork: validação de mensagens ==');
const { validateP2PMessage } = await import('../js/security.js');
ok(validateP2PMessage({ type: 'hello', from: 'x' }).ok, 'mensagem válida aceita');
ok(!validateP2PMessage({ type: 'hack', from: 'x' }).ok, 'tipo desconhecido rejeitado');
ok(!validateP2PMessage({ type: 'seed-sync', from: 'x', seed: 'abc' }).ok, 'seed inválida rejeitada');
ok(!validateP2PMessage('texto').ok, 'payload não-objeto rejeitado');

console.log(`\nRESULTADO P2P: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
