// tools/test-ui.mjs — teste de interface com jsdom: renderiza todas as telas e executa ações
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';

let pass = 0, fail = 0;
function ok(cond, label) {
  if (cond) { pass++; console.log('  ✓', label); }
  else { fail++; console.error('  ✗ FALHOU:', label); }
}

const html = readFileSync('index.html', 'utf8');
const dom = new JSDOM(html, { url: 'http://localhost/', pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
global.localStorage = dom.window.localStorage;
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
global.CustomEvent = dom.window.CustomEvent;
global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent;
global.Image = dom.window.Image;
global.HTMLElement = dom.window.HTMLElement;
global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);

const { App, navigate, toast, openModal, closeModal } = await import('../js/app.js');
const { createCareer } = await import('../js/careerMode.js');
const { renderTopbar, bindGlobalEvents, registerUIActions, refreshAll } = await import('../js/ui.js');
const { bindGlobalEvents: _b } = await import('../js/ui.js');
const matchView = await import('../js/matchView.js');
const screens = await import('../js/screens.js');
const screens2 = await import('../js/screens2.js');

console.log('== UI: boot e registro ==');
bindGlobalEvents();
registerUIActions();
ok(true, 'eventos globais vinculados');
ok(Object.keys(App.actions).length > 40, `${Object.keys(App.actions)} ações registradas: ${Object.keys(App.actions).length}`);

const state = createCareer({
  managerName: 'UI Tester',
  mode: 'custom',
  difficulty: 'medio',
  custom: { name: 'FC Interface', country: 'sol', division: 1, colors: { primary: '#123456', secondary: '#ffffff' }, stadium: 'Arena UI', capacity: 20000 },
});
App.state = state;
App.slot = 'ui_test';
ok(!!state.career, 'carreira criada para o teste');

console.log('== UI: topbar ==');
renderTopbar();
const topbar = document.getElementById('topbar');
ok(topbar.innerHTML.includes('FC Interface'), 'topbar mostra o clube');
ok(topbar.innerHTML.includes('Caixa'), 'topbar mostra caixa');

console.log('== UI: todas as telas renderizam ==');
const screenIds = ['overview', 'squad', 'tactics', 'matches', 'calendar', 'competitions', 'market', 'youth', 'finances', 'board', 'history', 'cards', 'stats'];
for (const id of screenIds) {
  navigate(id);
  const content = document.getElementById('content');
  const len = content.innerHTML.length;
  const broken = content.innerHTML.includes('Falha ao renderizar');
  ok(!broken && len > 200, `tela "${id}" renderizou (${len} chars)${broken ? ' — ERRO' : ''}`);
}

console.log('== UI: ações principais ==');
// avançar dia
const day0 = state.season.day;
App.actions['advance-day']();
ok(state.season.day === day0 + 1, 'avançar 1 dia funciona');

// auto escalação
App.actions['auto-lineup']();
ok(Object.keys(state.tactics[state.career.clubId].players).length === 11, 'auto escalação define 11');

// trocar formação via change
const sel = { value: '4-4-2', dataset: { change: 'formation' } };
App.actions['change:formation'](sel);
ok(state.tactics[state.career.clubId].formation === '4-4-2', 'troca de formação');

// modal de jogador
const somePlayer = Object.values(state.players).find((p) => p.clubId === state.career.clubId);
App.actions['open-player']( { dataset: { player: somePlayer.id } } );
const modalRoot = document.getElementById('modalRoot');
ok(!modalRoot.classList.contains('hidden'), 'modal do jogador abre');
ok(document.getElementById('modalBox').innerHTML.includes(somePlayer.name), 'modal mostra o jogador');
const modalHTML = document.getElementById('modalBox').innerHTML;
ok(modalHTML.includes('Reflexos') && modalHTML.includes('Cabeceio') && modalHTML.includes('Visão'), 'modal lista os 12 atributos');
ok(modalHTML.includes('Cruzamento') && modalHTML.includes('Frialdade') && modalHTML.includes('Manuseio') && modalHTML.includes('Mergulho'), 'modal lista a expansão (téc/fís/ment/gk)');
const discM = modalHTML.match(/Disciplina<\/span>.*?attr-row__val">([^<]+)</);
ok(discM && discM[1] !== '—', `Disciplina mostra valor (${discM ? discM[1] : 'n/a'})`);
closeModal();
ok(modalRoot.classList.contains('hidden'), 'modal fecha');

// editor individual REMOVIDO por requisito: sem edição de imagem/fundo por carta
// na UI normal (administração de imagens vive só na ferramenta separada)
ok(!App.actions['edit-photo'], 'ação do editor individual ausente da UI');
ok(!document.querySelector('[data-act="edit-photo"]'), 'nenhum botão de edição por carta');

// notícias
App.actions['open-news']();
ok(document.getElementById('modalBox').innerHTML.includes('Jornal do clube'), 'modal de notícias abre');
closeModal();

// pacote de cartas
state.cards.coins = 1000;
state.cards.lastFreeDay = state.season.day; // desativa pacote grátis
App.actions['open-pack']({ dataset: { pack: 'standard' } });
ok(state.cards.coins < 1000, 'pacote aberto e moedas debitadas');
ok(document.getElementById('modalBox').innerHTML.includes('card'), 'revelação da carta exibida');
closeModal();
// carta do pacote entra no elenco do clube da carreira
const { openPack } = await import('../js/market.js');
const rPack = openPack(state, 'standard');
ok(rPack.player.clubId === state.career.clubId, `carta do pacote no elenco (${rPack.player.name})`);
ok(rPack.joinedSquad === true || rPack.alreadyInSquad === true, 'reforço confirmado (novo ou já presente)');

// backdrop do menu mobile esconde ao navegar (bug: tela fica escura e bloqueia toques)
const bd = document.getElementById('sidebarBackdrop');
document.body.classList.add('sidebar-open');
bd.classList.remove('hidden');
navigate('overview');
ok(!document.body.classList.contains('sidebar-open'), 'sidebar fecha ao navegar');
ok(bd.classList.contains('hidden'), 'backdrop escondido ao navegar — sem tela escura no mobile');

// mercado: proposta de compra por IA (geração)
const { generateIncomingOffer, respondToOffer, makeOffer } = await import('../js/transfers.js');
const target = Object.values(state.players).find((p) => p.clubId && p.clubId !== state.career.clubId && p.overall >= 55 && p.overall <= 72);
const offer = makeOffer(state, target.id, Math.ceil(target.value * 1.5));
ok(typeof offer.accepted === 'boolean', 'proposta de compra executada');

// partida rápida completa
const { startMatch } = matchView;
// garante que há jogo hoje: avança até encontrar
let guard = 0;
const { previewNextMatch, advanceDay, userMatchesOn } = await import('../js/seasonEngine.js');
while (!userMatchesOn(state, state.season.day).length && guard++ < 300) advanceDay(state);
startMatch(state, 'quick');
ok(App.liveMatch && App.liveMatch.match.status === 'finished', 'partida rápida simulada até o fim');
App.actions['finish-match']();
ok(App.liveMatch === null, 'resultado registrado e partida encerrada');
ok(state.season.results.length >= 1, 'resultado salvo no histórico da temporada');

// salvar/recuperar
const { saveGame, loadGame } = await import('../js/storage.js');
await saveGame('ui_test', state);
const loaded = await loadGame('ui_test');
ok(loaded && loaded.career.clubId === state.career.clubId, 'save/load via localStorage/IDB');

console.log('== UI: segurança ==');
const { escapeHTML } = await import('../js/utils.js');
ok(escapeHTML('<img src=x onerror=alert(1)>') === '&lt;img src=x onerror=alert(1)&gt;', 'escapeHTML bloqueia XSS');
// nome malicioso aparece escapado
const evil = createCareer({ managerName: '"><script>alert(1)</script>', mode: 'custom', difficulty: 'facil', custom: { name: '<b>Evil</b>', country: 'kar', division: 2 } });
App.state = evil;
renderTopbar();
ok(!document.getElementById('topbar').innerHTML.includes('<script>'), 'topbar sem script injetado');
navigate('overview');
ok(!document.getElementById('content').innerHTML.includes('<b>Evil</b>'), 'conteúdo com nome de clube escapado');

console.log(`\nRESULTADO UI: ${pass} passaram, ${fail} falharam`);


// --- partida ao vivo (passo manual) + modo visual ---
console.log('== UI: partida ao vivo ==');
App.state = state; // restaura estado principal após teste de segurança
let g2 = 0;
const { userMatchesOn: umo, advanceDay: ad2 } = await import('../js/seasonEngine.js');
while (!umo(state, state.season.day).length && g2++ < 300) ad2(state);
startMatch(state, 'live');
ok(App.liveMatch && App.liveMatch.match.status === 'live', 'partida ao vivo iniciada');
ok(!!document.getElementById('liveScore'), 'placar ao vivo no DOM');
const { stepMinute: sm2, playFullMatch: pf2 } = await import('../js/matchEngine.js');
for (let i = 0; i < 8 && App.liveMatch.match.status === 'live'; i++) sm2(state, App.liveMatch.match);
matchView.updateLiveDOM();
ok(Number.parseInt(document.getElementById('liveClock').textContent) >= 8, 'relógio avança no DOM');
pf2(state, App.liveMatch.match);
App.actions['finish-match']();
ok(App.liveMatch === null, 'partida ao vivo encerrada e registrada');

// --- modo visual renderiza (canvas sem suporte → guard ok) ---
while (!umo(state, state.season.day).length && g2++ < 600) ad2(state);
startMatch(state, 'visual');
ok(App.liveMatch.mode === 'visual', 'modo visual ativo');
sm2(state, App.liveMatch.match);
App.actions['match-skip']();
ok(App.liveMatch.match.minute >= 11 || App.liveMatch.match.status === 'finished', 'avanço de 10 minutos');
pf2(state, App.liveMatch.match);
App.actions['finish-match']();
ok(true, 'modo visual concluído');

// --- férias até fim de temporada (ações de UI) ---
console.log('== UI: temporada via ações ==');
const year0 = state.season.year;
let g3 = 0;
while (state.season.year === year0 && g3++ < 60) {
  App.actions['advance-vacation']();
  const um = umo(state, state.season.day);
  if (um.length) {
    startMatch(state, 'quick');
    App.actions['finish-match']();
  }
}
ok(state.season.year > year0, `temporada avançou: ${year0} → ${state.season.year}`);
ok(state.history.length >= 1, 'histórico registrado');

console.log(`\nRESULTADO UI (final): ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
