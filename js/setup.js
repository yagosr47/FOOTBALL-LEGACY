// js/setup.js — menu principal e assistente de criação de carreira
import { App, navigate, openModal, closeModal, toast } from './app.js';
import { escapeHTML, attr, formatMoney } from './utils.js';
import { COUNTRIES } from './database.js';
import { createCareer, emptyStateForSetup, DIFFICULTIES } from './careerMode.js';
import { listSlots, loadGame, deleteSlot, saveGame, importSlot, getPrefs, setPrefs } from './storage.js';
import { syncOwnedToSquad } from './market.js';
import { crestSVG, kitPatternSVG } from './clubManager.js';
import { refreshAll, registerUIActions, bindGlobalEvents, renderTopbar } from './ui.js';
import { initIntro, stopIntro } from './intro.js';

const PALETTE_CHOICES = [
  ['#1e3a8a', '#f8fafc'], ['#7f1d1d', '#fbbf24'], ['#14532d', '#f8fafc'],
  ['#0f172a', '#f59e0b'], ['#0c4a6e', '#f97316'], ['#831843', '#fce7f3'],
  ['#4c1d95', '#a5f3fc'], ['#155e75', '#fef08a'], ['#b45309', '#fff7ed'], ['#3f6212', '#ecfccb'],
];
const KITS = ['Listras', 'Faixa', 'Liso', 'Mangas'];
const CAPACITIES = [
  { id: 8000, label: 'Pequeno', desc: '8.000 lugares' },
  { id: 18000, label: 'Médio', desc: '18.000 lugares' },
  { id: 35000, label: 'Grande', desc: '35.000 lugares' },
  { id: 55000, label: 'Monumental', desc: '55.000 lugares' },
];
const BUDGETS = [
  { id: 'enxuto', label: 'Enxuto', mul: 0.6, desc: 'Comece com pouco dinheiro' },
  { id: 'padrao', label: 'Padrão', mul: 1.0, desc: 'Orçamento da divisão' },
  { id: 'robusto', label: 'Robusto', mul: 1.8, desc: 'Maior verba inicial' },
];

// ===========================================================================
// MENU PRINCIPAL
// ===========================================================================
export async function renderMenu() {
  const menu = document.getElementById('menu');
  const actions = document.getElementById('menuActions');
  menu.classList.remove('hidden');
  initIntro(); // vídeo de estádio em loop + narração (botão de som)
  const slots = await listSlots();

  actions.innerHTML = `
    <button class="btn btn--gold btn--lg" id="btnNewCareer">▶ NOVA CARREIRA</button>
    ${slots.map((s) => `
      <div class="slot-card" data-slot="${attr(s.id)}">
        <div class="slot-card__crest" id="crest-${attr(s.id)}"></div>
        <div class="slot-card__info" data-act="continue-slot" data-slot="${attr(s.id)}" style="cursor:pointer">
          <div class="slot-card__title">${escapeHTML(s.clubName || s.label || s.id)}</div>
          <div class="slot-card__sub">Temporada ${s.season ?? '—'} · ${s.label || s.id}</div>
          <div class="slot-card__meta">Salvo em ${new Date(s.updatedAt).toLocaleString('pt-BR')}</div>
        </div>
        <button class="slot-card__del" data-act="delete-slot" data-slot="${attr(s.id)}" title="Excluir">🗑</button>
      </div>`).join('')}
    <button class="btn" id="btnImport">⬆ Importar save</button>
    <div class="tiny muted">Salvamento automático · múltiplos espaços de carreira · exportação em JSON</div>
  `;

  // mini escudos dos slots
  for (const s of slots) {
    try {
      const st = await loadGame(s.id);
      const club = st?.clubs?.[st.career?.clubId];
      const holder = document.getElementById(`crest-${s.id}`);
      if (holder && club) holder.innerHTML = crestSVG(club);
    } catch { /* slot pode estar corrompido */ }
  }

  document.getElementById('btnNewCareer')?.addEventListener('click', () => startWizard());
  document.getElementById('btnImport')?.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      try {
        const text = await input.files[0].text();
        const state = await importSlot('slot_' + Date.now(), text);
        toast('Save importado!', 'success');
        renderMenu();
      } catch (e) { toast('Falha ao importar: ' + e.message, 'error'); }
    };
    input.click();
  });

  actions.querySelectorAll('[data-act="continue-slot"]').forEach((el) => {
    el.addEventListener('click', async () => {
      try {
        const state = await loadGame(el.dataset.slot);
        if (!state) { toast('Slot vazio.', 'warn'); return; }
        enterGame(state, el.dataset.slot);
      } catch (e) { toast('Erro ao carregar: ' + e.message, 'error'); }
    });
  });
  actions.querySelectorAll('[data-act="delete-slot"]').forEach((el) => {
    el.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      if (!confirm('Excluir este espaço de carreira?')) return;
      await deleteSlot(el.dataset.slot);
      toast('Slot excluído.', 'info');
      renderMenu();
    });
  });
}

export function hideMenu() {
  stopIntro();
  document.getElementById('menu')?.classList.add('hidden');
}

// ===========================================================================
// ASSISTENTE DE CRIAÇÃO
// ===========================================================================
const wizard = {
  step: 0,
  data: null,
  world: null,
};

export function startWizard() {
  wizard.step = 0;
  wizard.data = {
    managerName: '',
    difficulty: 'medio',
    mode: 'existing',
    country: COUNTRIES[0].id,
    division: 1,
    clubId: null,
    custom: {
      name: '',
      colors: PALETTE_CHOICES[0].slice(),
      kit: 'Listras',
      stadium: '',
      capacity: 18000,
      budget: 'padrao',
    },
  };
  wizard.world = emptyStateForSetup();
  hideMenu();
  document.getElementById('setup').classList.remove('hidden');
  renderWizard();
}

export function cancelWizard() {
  document.getElementById('setup').classList.add('hidden');
  renderMenu();
}

/** Rótulo bonito do prestígio do clube na tela de escolha. */
function reputationLabel(rep) {
  if (rep >= 85) return '👑 Gigante — pressão por títulos';
  if (rep >= 75) return '🔥 Força nacional — briga no topo';
  if (rep >= 65) return '💪 Clube respeitado — mira a parte de cima';
  if (rep >= 55) return '🌱 Projeto em construção — paciência e base';
  return '🧱 Desafio raiz — cada ponto é uma final';
}

function progressHTML() {
  const total = 4;
  return Array.from({ length: total }, (_, i) => `<span class="${i <= wizard.step ? 'on' : ''}"></span>`).join('');
}

function renderWizard() {
  const body = document.getElementById('setupBody');
  const foot = document.getElementById('setupFoot');
  const d = wizard.data;
  document.getElementById('setupProgress').innerHTML = progressHTML();

  const steps = [stepManager, stepMode, stepDetail, stepReview];
  body.innerHTML = steps[wizard.step]();

  foot.innerHTML = `
    <button class="btn btn--ghost" id="wzBack" ${wizard.step === 0 ? 'disabled' : ''}>‹ Anterior</button>
    <div class="row">
      <button class="btn btn--ghost" id="wzCancel">Cancelar</button>
      <button class="btn btn--gold" id="wzNext">${wizard.step === 3 ? '🏁 Iniciar carreira' : 'Próximo ›'}</button>
    </div>`;

  document.getElementById('wzBack').onclick = () => { if (wizard.step > 0) { wizard.step--; renderWizard(); } };
  document.getElementById('wzCancel').onclick = cancelWizard;
  document.getElementById('wzNext').onclick = () => nextStep();

  // bind dos controles do passo
  bindStep();
}

function stepManager() {
  const d = wizard.data;
  return `
    <div class="step-title">Quem comanda o banco? 🎙️</div>
    <div class="step-desc">Toda lenda começa com um nome na prancheta. Defina como a torcida vai te chamar e o tamanho do desafio.</div>
    <div class="form-control" style="max-width:420px">
      <label>Nome do treinador</label>
      <input type="text" id="wzName" maxlength="40" placeholder="Ex.: Alexandre Power" value="${attr(d.managerName)}" />
    </div>
    <div class="panel__title" style="margin-top:18px">Dificuldade</div>
    <div class="choice-grid">
      ${DIFFICULTIES.map((x) => `
        <button class="choice ${d.difficulty === x.id ? 'selected' : ''}" data-pick="difficulty" data-val="${x.id}">
          <div class="choice__title">${x.label}</div>
          <div class="choice__desc">${x.desc}</div>
        </button>`).join('')}
    </div>`;
}

function stepMode() {
  const d = wizard.data;
  return `
    <div class="step-title">Assumir um gigante ou fundar o seu? 🏆</div>
    <div class="step-desc">Pegue um dos <b>159 clubes reais</b> em 9 países, com elenco já formado — ou funde o clube dos seus sonhos, do nome ao estádio.</div>
    <div class="grid grid--2">
      <button class="choice ${d.mode === 'existing' ? 'selected' : ''}" data-pick="mode" data-val="existing">
        <div class="choice__title">🏆 Assumir clube existente</div>
        <div class="choice__desc">159 clubes reais em 9 países. Elencos reais já formados.</div>
      </button>
      <button class="choice ${d.mode === 'custom' ? 'selected' : ''}" data-pick="mode" data-val="custom">
        <div class="choice__title">✨ Fundar meu clube</div>
        <div class="choice__desc">Nome, cores, uniforme, estádio e orçamento personalizados.</div>
      </button>
    </div>
    <div class="panel__title" style="margin-top:20px">País e divisão</div>
    <div class="choice-grid">
      ${COUNTRIES.map((c) => `
        <button class="choice ${d.country === c.id ? 'selected' : ''}" data-pick="country" data-val="${c.id}">
          <div class="choice__title">${c.name}</div>
          <div class="choice__desc">Estilo: ${c.style} · código ${c.code}</div>
        </button>`).join('')}
    </div>
    <div class="row" style="margin-top:16px">
      <button class="choice ${d.division === 1 ? 'selected' : ''}" data-pick="division" data-val="1" style="flex:1">
        <div class="choice__title">1ª Divisão</div><div class="choice__desc">Maior prestígio e pressão</div>
      </button>
      ${Object.values(wizard.world.clubs).some((c) => c.country === d.country && c.division === 2) ? `
      <button class="choice ${d.division === 2 ? 'selected' : ''}" data-pick="division" data-val="2" style="flex:1">
        <div class="choice__title">2ª Divisão</div><div class="choice__desc">Construa o acesso e suba de categoria</div>
      </button>` : ''}
    </div>`;
}

function stepDetail() {
  const d = wizard.data;
  if (d.mode === 'existing') {
    let division = d.division;
    let clubs = Object.values(wizard.world.clubs)
      .filter((c) => c.country === d.country && c.division === division)
      .sort((a, b) => b.reputation - a.reputation);
    if (!clubs.length && division === 2) {
      division = 1; // país sem 2ª divisão modelada
      clubs = Object.values(wizard.world.clubs)
        .filter((c) => c.country === d.country && c.division === 1)
        .sort((a, b) => b.reputation - a.reputation);
    }
    const country = COUNTRIES.find((x) => x.id === d.country);
    return `
      <div class="step-title">Escolha o clube da sua história</div>
      <div class="step-desc">Clubes de <b>${escapeHTML(country?.name || '')}</b>, do mais prestigiado ao mais desafiador. Prestígio, estádio e orçamento inicial mudam a dificuldade da carreira — gigante cobra título, clube modesto cobra paciência.</div>
      <div class="choice-grid club-grid">
        ${clubs.map((c) => `
          <button class="choice club-choice ${d.clubId === c.id ? 'selected' : ''}" data-pick="clubId" data-val="${attr(c.id)}" aria-pressed="${d.clubId === c.id}">
            <span class="club-choice__strip" style="background:linear-gradient(90deg, ${attr(c.colors?.primary || '#1e3a8a')} 55%, ${attr(c.colors?.secondary || '#f8fafc')} 55%)"></span>
            <span class="club-choice__crest">${crestSVG(c)}</span>
            <span class="club-choice__body">
              <span class="choice__title">${escapeHTML(c.name)}</span>
              <span class="club-choice__tag">${reputationLabel(c.reputation)}</span>
              <span class="choice__desc">🏟️ ${escapeHTML(c.stadium.name)} · ${Number(c.stadium.capacity || 0).toLocaleString('pt-BR')} lugares</span>
              <span class="club-choice__meta"><span>⭐ Prestígio ${c.reputation}</span>${d.clubId === c.id ? '<span class="club-choice__picked">✓ Seu clube</span>' : ''}</span>
            </span>
          </button>`).join('')}
      </div>`;
  }
  const c = d.custom;
  return `
    <div class="step-title">Fundar seu clube</div>
    <div class="step-desc">Personalize a identidade do seu novo clube.</div>
    <div class="form-row">
      <div class="form-control"><label>Nome do clube</label>
        <input type="text" id="wzClubName" maxlength="32" placeholder="Ex.: FC Aurora" value="${attr(c.name)}" /></div>
      <div class="form-control"><label>Nome do estádio</label>
        <input type="text" id="wzStadium" maxlength="32" placeholder="Ex.: Arena da Aurora" value="${attr(c.stadium)}" /></div>
    </div>
    <div class="panel__title">Cores do uniforme</div>
    <div class="color-row" id="wzColors">
      ${PALETTE_CHOICES.map((p, i) => `
        <div class="color-swatch ${c.colors[0] === p[0] ? 'selected' : ''}" data-color="${i}" title="${p[0]}"
          style="background:linear-gradient(135deg, ${p[0]} 55%, ${p[1]} 55%)"></div>`).join('')}
    </div>
    <div class="panel__title" style="margin-top:16px">Estilo do uniforme</div>
    <div class="row">
      ${KITS.map((k) => `<button class="btn ${c.kit === k ? 'btn--gold' : ''}" data-pick="kit" data-val="${k}">${k}</button>`).join('')}
    </div>
    <div class="row" style="margin-top:16px;gap:10px">
      <div style="width:90px;height:100px">${kitPatternSVG(c.colors[0], c.colors[1], c.kit)}</div>
      <div style="flex:1">
        <div class="panel__title">Capacidade do estádio</div>
        <div class="row">
          ${CAPACITIES.map((cap) => `<button class="btn btn--sm ${c.capacity === cap.id ? 'btn--gold' : ''}" data-pick="capacity" data-val="${cap.id}">${cap.label} · ${cap.desc}</button>`).join('')}
        </div>
      </div>
    </div>
    <div class="panel__title" style="margin-top:16px">Orçamento inicial</div>
    <div class="choice-grid">
      ${BUDGETS.map((b) => `
        <button class="choice ${c.budget === b.id ? 'selected' : ''}" data-pick="budget" data-val="${b.id}">
          <div class="choice__title">${b.label}</div>
          <div class="choice__desc">${b.desc} (${Math.round(b.mul * 100)}%)</div>
        </button>`).join('')}
    </div>`;
}

function stepReview() {
  const d = wizard.data;
  const country = COUNTRIES.find((c) => c.id === d.country);
  const clubName = d.mode === 'custom'
    ? (d.custom.name || 'Seu Clube')
    : (wizard.world.clubs[d.clubId]?.name || '—');
  const budgetMul = BUDGETS.find((b) => b.id === d.custom.budget)?.mul || 1;

  return `
    <div class="step-title">A torcida já está cantando… 📣</div>
    <div class="step-desc">Confira os detalhes e aperte o apito inicial da sua carreira.</div>
    <div class="panel panel--gold">
      <div class="stat-line"><span>Treinador</span><b>${escapeHTML(d.managerName || 'Treinador')}</b></div>
      <div class="stat-line"><span>Clube</span><b>${escapeHTML(clubName)}</b></div>
      <div class="stat-line"><span>País / Divisão</span><b>${country.name} · ${d.division}ª divisão</b></div>
      <div class="stat-line"><span>Dificuldade</span><b>${DIFFICULTIES.find((x) => x.id === d.difficulty).label}</b></div>
      ${d.mode === 'custom' ? `
        <div class="stat-line"><span>Estádio</span><b>${escapeHTML(d.custom.stadium || 'Estádio da Capital')} · ${d.custom.capacity} lugares</b></div>
        <div class="stat-line"><span>Orçamento</span><b>${d.custom.budget === 'enxuto' ? 'Enxuto' : d.custom.budget === 'robusto' ? 'Robusto' : 'Padrão'} (${Math.round(budgetMul * 100)}%)</b></div>
      ` : ''}
      <div class="stat-line"><span>Objetivo inicial</span><b>${d.division === 1 ? 'Terminar entre os primeiros' : 'Conquistar o acesso'}</b></div>
    </div>
    <div class="tiny muted">O jogo inclui: liga completa, copa, supercopa, continental, mercado da IA, base, finanças, diretoria, cartas colecionáveis e carreira contínua com salvamento automático.</div>`;
}

function bindStep() {
  const d = wizard.data;
  const name = document.getElementById('wzName');
  if (name) name.oninput = () => { d.managerName = name.value; };
  const clubName = document.getElementById('wzClubName');
  if (clubName) clubName.oninput = () => { d.custom.name = clubName.value; };
  const stadium = document.getElementById('wzStadium');
  if (stadium) stadium.oninput = () => { d.custom.stadium = stadium.value; };

  for (const el of document.querySelectorAll('[data-pick]')) {
    el.addEventListener('click', () => {
      const key = el.dataset.pick;
      let val = el.dataset.val;
      if (key === 'division') val = Number(val);
      if (key === 'capacity') val = Number(val);
      if (key === 'difficulty' || key === 'mode' || key === 'country' || key === 'kit' || key === 'budget' || key === 'clubId') {
        if (key === 'country' || key === 'mode' || key === 'clubId') {
          if (key === 'country') { d.country = val; d.clubId = null; }
          else if (key === 'mode') { d.mode = val; }
          else d.clubId = val;
        } else if (key === 'difficulty') d.difficulty = val;
        else if (key === 'kit') d.custom.kit = val;
        else if (key === 'budget') d.custom.budget = val;
        else if (key === 'capacity') d.custom.capacity = val;
        else d[key] = val;
      } else {
        d[key] = val;
      }
      renderWizard();
    });
  }

  for (const sw of document.querySelectorAll('#wzColors .color-swatch')) {
    sw.addEventListener('click', () => {
      d.custom.colors = PALETTE_CHOICES[Number(sw.dataset.color)].slice();
      renderWizard();
    });
  }
}

function nextStep() {
  const d = wizard.data;
  if (wizard.step === 0) {
    if (!d.managerName.trim()) { toast('Digite o nome do treinador.', 'warn'); return; }
  }
  if (wizard.step === 2) {
    if (d.mode === 'existing' && !d.clubId) { toast('Escolha um clube.', 'warn'); return; }
    if (d.mode === 'custom' && !d.custom.name.trim()) { toast('Digite o nome do clube.', 'warn'); return; }
  }
  if (wizard.step < 3) { wizard.step++; renderWizard(); return; }

  // criar carreira
  try {
    const opts = {
      managerName: d.managerName,
      mode: d.mode,
      difficulty: d.difficulty,
      clubId: d.clubId,
      custom: {
        name: d.custom.name,
        country: d.country,
        division: d.division,
        colors: { primary: d.custom.colors[0], secondary: d.custom.colors[1] },
        kit: d.custom.kit,
        stadium: d.custom.stadium,
        capacity: d.custom.capacity,
      },
    };
    const state = createCareer(opts);
    // aplica multiplicador de orçamento escolhido
    if (d.mode === 'custom') {
      const mul = BUDGETS.find((b) => b.id === d.custom.budget)?.mul || 1;
      if (mul !== 1) state.clubs[state.career.clubId].budget = Math.round(state.clubs[state.career.clubId].budget * mul / 100000) * 100000;
    }
    const slot = 'slot_' + Date.now();
    enterGame(state, slot);
    toast(`Bem-vindo ao ${state.clubs[state.career.clubId].name}, ${d.managerName}!`, 'success', 5000);
  } catch (e) {
    console.error(e);
    toast('Erro ao criar carreira: ' + e.message, 'error');
  }
}

// ===========================================================================
// Entrar no jogo
// ===========================================================================
export async function enterGame(state, slot) {
  App.state = state;
  App.slot = slot;
  App.screen = 'overview';
  App.liveMatch = null;
  App.pendingMatch = null;
  // cartas já ganhas em pacotes integram o elenco (uma vez por save)
  try { syncOwnedToSquad(state); } catch (e) { console.error('[sync-cards]', e); }

  document.getElementById('setup')?.classList.add('hidden');
  hideMenu();
  document.getElementById('game').classList.remove('hidden');
  document.getElementById('boot')?.classList.add('hidden');

  renderTopbar();
  navigate('overview');
  await saveGame(slot, state).catch((e) => console.error('autosave', e));
}
