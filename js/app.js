// js/app.js — núcleo da aplicação: estado ativo, roteamento, toasts e modais
export const App = {
  state: null,
  slot: 'autosave',
  screen: 'overview',
  renderers: {},        // screenId -> (state) => html
  actions: {},          // actionName -> (el, ev) => void
  pendingMatch: null,   // partida do dia aguardando escolha do modo
  liveMatch: null,      // partida em andamento (memória)
  afterMatch: null,     // callback pós-partida
  setup: null,          // dados do assistente de criação
  menuState: 'main',
};

export function registerScreen(id, fn) { App.renderers[id] = fn; }
export function registerActions(map) { Object.assign(App.actions, map); }

/** Navega para uma tela e re-renderiza o conteúdo. */
export function navigate(screen) {
  App.screen = screen;
  const content = document.getElementById('content');
  const renderer = App.renderers[screen];
  if (!renderer || !content) return;
  // fecha menus móveis (sidebar + backdrop — sem isso a tela fica escura
  // e bloqueada após trocar de página no mobile)
  document.body.classList.remove('sidebar-open');
  document.getElementById('sidebarBackdrop')?.classList.add('hidden');
  content.scrollTop = 0;
  try {
    content.innerHTML = renderer(App.state);
  } catch (err) {
    console.error('[render]', screen, err);
    content.innerHTML = `<div class="panel error-box"><h3>Falha ao renderizar a tela</h3><p>${String(err.message || err)}</p></div>`;
  }
  // marca nav ativa
  for (const btn of document.querySelectorAll('#sidebar [data-screen]')) {
    btn.classList.toggle('active', btn.dataset.screen === screen);
  }
  // hooks pós-render (canvas, etc.)
  document.dispatchEvent(new CustomEvent('fl:rendered', { detail: { screen } }));
}

export function renderCurrent() { navigate(App.screen); }

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
export function toast(message, type = 'info', ms = 3400) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.textContent = String(message); // textContent: seguro contra XSS
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('toast--in'));
  setTimeout(() => {
    el.classList.remove('toast--in');
    setTimeout(() => el.remove(), 300);
  }, ms);
}

// ---------------------------------------------------------------------------
// Modais
// ---------------------------------------------------------------------------
let modalOnClose = null;

export function openModal(html, { onClose = null, wide = false } = {}) {
  const root = document.getElementById('modalRoot');
  const box = document.getElementById('modalBox');
  if (!root || !box) return;
  box.className = wide ? 'modal-box modal-box--wide' : 'modal-box';
  box.innerHTML = html;
  root.classList.remove('hidden');
  modalOnClose = onClose;
  document.dispatchEvent(new CustomEvent('fl:modal-open'));
}

export function closeModal() {
  const root = document.getElementById('modalRoot');
  if (!root || root.classList.contains('hidden')) return;
  root.classList.add('hidden');
  document.getElementById('modalBox').innerHTML = '';
  const cb = modalOnClose;
  modalOnClose = null;
  if (cb) { try { cb(); } catch (e) { console.error(e); } }
  document.dispatchEvent(new CustomEvent('fl:modal-close'));
}

export function isModalOpen() {
  const root = document.getElementById('modalRoot');
  return !!root && !root.classList.contains('hidden');
}

/** Barra de progresso HTML. */
export function bar(value, max = 100, cls = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="bar ${cls}"><div class="bar__fill" style="width:${pct.toFixed(1)}%"></div></div>`;
}

/** Mini gráfico de linha em SVG (sparkline). */
export function sparkline(values, { w = 220, h = 56, color = '#d4af37' } = {}) {
  if (!values || values.length < 2) return `<svg viewBox="0 0 ${w} ${h}" class="spark"></svg>`;
  const min = Math.min(...values), max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 8) + 4;
    const y = h - 6 - ((v - min) / range) * (h - 14);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" class="spark" preserveAspectRatio="none">
    <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round"/>
    <polyline points="4,${h - 2} ${pts} ${w - 4},${h - 2}" fill="${color}" opacity="0.12" stroke="none"/>
  </svg>`;
}

/** Barras horizontais de comparação (estatísticas de partida). */
export function statRow(label, home, away, suffix = '') {
  const total = (Number(home) || 0) + (Number(away) || 0) || 1;
  const hp = ((Number(home) || 0) / total) * 100;
  return `
<div class="stat-row">
  <span class="stat-row__val">${home}${suffix}</span>
  <div class="stat-row__mid">
    <span class="stat-row__label">${label}</span>
    <div class="stat-row__bars">
      <div class="stat-row__bar stat-row__bar--home" style="width:${hp.toFixed(1)}%"></div>
      <div class="stat-row__bar stat-row__bar--away" style="width:${(100 - hp).toFixed(1)}%"></div>
    </div>
  </div>
  <span class="stat-row__val">${away}${suffix}</span>
</div>`;
}
