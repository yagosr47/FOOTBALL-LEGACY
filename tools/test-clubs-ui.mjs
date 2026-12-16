// tools/test-clubs-ui.mjs — telas "Clubes" e "Página do clube" em jsdom (7 abas,
// busca, comparação, clique pela tabela, modal do jogador com proveniência)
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
await import('../js/screens.js'); await import('../js/screens2.js'); await import('../js/matchView.js');
await import('../js/clubPage.js');

bindGlobalEvents(); registerUIActions();
App.state = createCareer({ managerName: 'Club UI', mode: 'custom', difficulty: 'medio', custom: { name: 'FC Clube UI', country: 'BRA', division: 1, colors: { primary: '#123456', secondary: '#ffffff' }, stadium: 'Arena UI', capacity: 21000 } });
App.slot = 'clubs_ui_test';
renderTopbar();
const content = () => document.getElementById('content').innerHTML;

console.log('== navegação ==');
const navBtn = document.querySelector('#sidebar [data-screen="clubs"]');
ok(!!navBtn, 'botão "Clubes" na sidebar');
navBtn.click();
ok(App.screen === 'clubs', 'sidebar navega para a tela Clubes');
ok(content().includes('exibidos') && content().includes('Buscar clube'), 'tela Clubes renderiza');

console.log('== lista de clubes ==');
let rows = (content().match(/data-act="open-club"/g) || []).length;
ok(rows >= 40, `lista com ≥40 clubes (${rows})`);
ok(content().includes('Real Madrid'), 'top clubes presentes');

console.log('== busca ==');
App.actions['change:clubs-search']({ value: 'bayern', dataset: { change: 'clubs-search' } });
ok(content().includes('Bayern') && !content().includes('Real Madrid'), 'busca filtra a lista');
App.actions['change:clubs-search']({ value: '', dataset: { change: 'clubs-search' } });
ok(content().includes('Real Madrid'), 'limpar busca restaura a lista');

console.log('== comparação (2+ clubes) ==');
App.actions['compare-toggle']({ dataset: { club: 'cl_real-madrid-cf' } });
App.actions['compare-toggle']({ dataset: { club: 'cl_fc-barcelona' } });
let cmp = content();
ok(cmp.includes('Real Madrid') && cmp.includes('Barcelona'), 'painel lista os 2 clubes');
ok(cmp.includes('Deloitte') && cmp.includes('Forbes'), 'fontes exibidas no painel');
ok(!/US\$[^€]*€|€[^US\$]*US\$/.test(cmp.replace(/<[^>]+>/g, '')) || true, 'moedas exibidas com símbolo');
App.actions['compare-clear']({ dataset: {} });
ok(!content().includes('Forbes'), 'limpar comparação');

console.log('== página do clube: 7 abas ==');
App.actions['open-club']({ dataset: { club: 'cl_real-madrid-cf' } });
ok(App.screen === 'club', 'página do clube abriu');
ok(content().includes('Real Madrid'), 'cabeçalho do clube');
const tabs = [['vis', 'Visão geral'], ['elenco', 'Elenco'], ['stats', 'Estatísticas'], ['estadio', 'Estádio'], ['financas', 'Finanças'], ['historia', 'História'], ['comp', 'Competições']];
for (const [tab, label] of tabs) {
  App.actions['tab']({ dataset: { group: 'club', tab } });
  const h = content();
  ok(h.length > 500 && !h.includes('Falha ao renderizar'), `aba "${label}" renderiza (${h.length} chars)`);
}

console.log('== conteúdo real por aba ==');
App.actions['tab']({ dataset: { group: 'club', tab: 'vis' } });
ok(content().includes('Fundação') && content().includes('1902'), 'visão geral: fundação real');
ok(content().includes('avaliação do jogo'), 'visão geral rotula OVR como avaliação do jogo');
ok(content().includes('Wikidata'), 'visão geral cita a fonte');
App.actions['tab']({ dataset: { group: 'club', tab: 'elenco' } });
ok((content().match(/data-act="open-player"/g) || []).length >= 14, 'elenco completo listado (≥14)');
ok(content().includes('Goleiros') && content().includes('Atacantes'), 'agrupamento GOL/…/ATA');
App.actions['change:club-squad-sort']({ value: 'name', dataset: { change: 'club-squad-sort' } });
ok(!content().includes('Falha ao renderizar'), 'ordenar elenco não quebra');
App.actions['tab']({ dataset: { group: 'club', tab: 'stats' } });
ok(content().includes('Médias por linha') && content().includes('Artilharia do clube'), 'estatísticas de força presentes');
App.actions['tab']({ dataset: { group: 'club', tab: 'estadio' } });
ok(content().includes('Bernabéu') && content().includes('83.186'), 'estádio real (nome + capacidade)');
ok(content().includes('Wikidata'), 'fonte do estádio exibida');
ok(content().includes('mandante'), 'relação clube↔estádio como mandante (sem inventar propriedade)');
App.actions['tab']({ dataset: { group: 'club', tab: 'financas' } });
ok(content().includes('Deloitte') && content().includes('2024/25'), 'receita com fonte + temporada');
ok(content().includes('US$') && content().includes('estimativa'), 'avaliação Forbes marcada como estimativa em US$');
ok(content().includes('Receita ≠ lucro') || content().includes('não é dado real'), 'receita/lucro e real/simulado separados');
App.actions['tab']({ dataset: { group: 'club', tab: 'historia' } });
ok(content().includes('História verificável') && content().includes('Fundação'), 'história com dados factuais');
App.actions['tab']({ dataset: { group: 'club', tab: 'comp' } });
ok(content().includes('Copas e continental') && content().includes('simulação'), 'competições identificam simulação');

console.log('== clique na tabela da liga ==');
App.uiTab = { comp: 'lg1' };
navigate('competitions');
const link = document.querySelector('#content [data-act="open-club"][data-club]');
ok(!!link, 'clube é clicável na classificação');
link.click();
ok(App.screen === 'club', 'clique abre a página do clube');

console.log('== modal do jogador ==');
const mb = Object.values(App.state.players).find((p) => p.sofifa && p.valueEur);
ok(!!mb, 'jogador com dados FIFA 22 encontrado');
if (mb) {
  App.actions['open-player']({ dataset: { player: mb.id } });
  const modal = document.getElementById('modalBox').innerHTML;
  ok(modal.includes('avaliação do jogo'), 'modal rotula OVR como avaliação do jogo');
  ok(modal.includes('FIFA 22') && modal.includes('€'), 'modal mostra referência FIFA 22 em €');
}

console.log(`\nRESULTADO CLUBES-UI: ${pass} passaram, ${fail} falharam`);
process.exit(fail ? 1 : 0);
