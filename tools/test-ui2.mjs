// tools/test-ui2.mjs — testes complementares: abas do mercado, assistente, base, finanças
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

const { App, navigate } = await import('../js/app.js');
const { createCareer } = await import('../js/careerMode.js');
const { renderTopbar, bindGlobalEvents, registerUIActions } = await import('../js/ui.js');
const setup = await import('../js/setup.js');
await import('../js/screens.js'); await import('../js/screens2.js'); await import('../js/matchView.js');

bindGlobalEvents(); registerUIActions();
App.state = createCareer({ managerName: 'Tabs', mode: 'custom', difficulty: 'medio', custom: { name: 'FC Abas', country: 'nor', division: 1 } });
App.slot = 'tabs_test';
renderTopbar();

console.log('== abas do mercado ==');
for (const tab of ['buy', 'sell', 'loans', 'offers']) {
  App.uiTab = { market: tab };
  navigate('market');
  const html = document.getElementById('content').innerHTML;
  ok(html.length > 400 && !html.includes('Falha ao renderizar'), `aba "${tab}" (${html.length} chars)`);
}
App.uiTab = { market: 'buy' };
navigate('market');
ok(document.getElementById('content').innerHTML.includes('Buscar no mercado'), 'busca de compradores presente');

console.log('== abas de competições ==');
for (const tab of ['lg1', 'lg2', 'cup', 'sc', 'scorers']) {
  App.uiTab = { comp: tab };
  navigate('competitions');
  const html = document.getElementById('content').innerHTML;
  ok(html.length > 300 && !html.includes('Falha ao renderizar'), `aba "${tab}" (${html.length} chars)`);
}

console.log('== assistente de criação ==');
setup.startWizard();
const body = document.getElementById('setupBody');
ok(!document.getElementById('setup').classList.contains('hidden'), 'tela do assistente abriu');
ok(body.innerHTML.includes('Quem comanda'), 'passo 1 renderiza');
document.getElementById('wzName').value = 'Wizard Tester';
document.getElementById('wzName').dispatchEvent(new window.Event('input'));
document.getElementById('wzNext').click();
ok(body.innerHTML.includes('Assumir um gigante') || body.innerHTML.includes('Escolha ou crie'), 'passo 2 avançou');
document.getElementById('wzNext').click();
ok(body.innerHTML.includes('Escolha o clube da sua história') || body.innerHTML.includes('Escolha seu clube') || body.innerHTML.includes('Fundar'), 'passo 3 renderiza');
// escolhe primeiro clube se existente
const firstClub = body.querySelector('[data-pick="clubId"]');
if (firstClub) firstClub.click();
document.getElementById('wzNext').click();
ok(body.innerHTML.includes('A torcida já está cantando') || body.innerHTML.includes('Pronto para começar'), 'passo 4 revisão');
const clubNameBefore = body.innerHTML.match(/Clube<\/span><b>([^<]+)/)?.[1];
document.getElementById('wzNext').click();
ok(App.state && App.state.career && document.getElementById('game').classList.contains('hidden') === false, 'carreira criada pelo assistente entrou no jogo');
ok(App.state.career.managerName === 'Wizard Tester', 'nome do treinador aplicado');

console.log('== base e finanças via UI ==');
navigate('youth');
ok(document.getElementById('content').innerHTML.includes('Olheiros'), 'tela de base');
navigate('finances');
ok(document.getElementById('content').innerHTML.includes('Livro caixa'), 'tela de finanças');
navigate('board');
ok(document.getElementById('content').innerHTML.includes('Comissão técnica'), 'tela da diretoria');
// contrata staff pela ação
const staffBtn = { dataset: { role: 'Médico' } };
App.actions['hire-staff'](staffBtn);
ok(App.state.staff.length === 1, 'staff contratado via ação');

console.log(`\nRESULTADO UI2: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
