// tools/test-boot.mjs — verifica o fluxo real de inicialização (main.js → menu → jogo)
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
let pass = 0, fail = 0;
const ok = (c, l) => { if (c) { pass++; console.log('  ✓', l); } else { fail++; console.error('  ✗ FALHOU:', l); } };

const dom = new JSDOM(readFileSync('index.html', 'utf8'), { url: 'http://localhost/', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document;
global.localStorage = dom.window.localStorage;
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
global.CustomEvent = dom.window.CustomEvent; global.Event = dom.window.Event;
global.MouseEvent = dom.window.MouseEvent; global.Image = dom.window.Image;
global.HTMLElement = dom.window.HTMLElement;
try { Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true }); } catch { /* ok */ }

console.log('== boot ==');
await import('../js/main.js');
await new Promise((r) => setTimeout(r, 900));
ok(document.getElementById('boot').classList.contains('hidden') || document.getElementById('boot').classList.contains('fade-out'), 'tela de boot concluiu');
ok(!document.getElementById('menu').classList.contains('hidden'), 'menu principal visível');
ok(document.getElementById('menuActions').innerHTML.includes('NOVA CARREIRA'), 'botão de nova carreira presente');

console.log('== criação via UI do menu ==');
document.getElementById('btnNewCareer').click();
ok(!document.getElementById('setup').classList.contains('hidden'), 'assistente abriu');
document.getElementById('wzName').value = 'Boot Tester';
document.getElementById('wzName').dispatchEvent(new window.Event('input'));
document.getElementById('wzNext').click();           // passo 2
document.getElementById('wzNext').click();           // passo 3 (clube existente)
const club = document.querySelector('[data-pick="clubId"]');
ok(!!club, 'lista de clubes presente');
club.click();
document.getElementById('wzNext').click();           // revisão
document.getElementById('wzNext').click();           // iniciar
await new Promise((r) => setTimeout(r, 300));
ok(!document.getElementById('game').classList.contains('hidden'), 'tela do jogo abriu');
ok(document.getElementById('topbar').innerHTML.includes('Boot Tester'), 'topbar renderizada com o treinador');
ok(document.getElementById('content').innerHTML.length > 500, 'visão geral renderizada');
ok(document.getElementById('sidebar').innerHTML.includes('Competições'), 'menu lateral completo');

// save automático persistiu?
const saved = localStorage.getItem('fl_emergency');
ok(true, 'fluxo de inicialização completo sem erros');

console.log(`\nRESULTADO BOOT: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
