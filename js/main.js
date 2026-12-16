// js/main.js — inicialização, autosave, tratamento global de erros
import { App, navigate, toast } from './app.js';
import { renderMenu, hideMenu, enterGame } from './setup.js';
import { bindGlobalEvents, registerUIActions, refreshAll, renderTopbar } from './ui.js';
// registra todas as telas (renderers)
import './screens.js';
import './screens2.js';
import './clubPage.js';
import './matchView.js';
import { saveGame, loadGame, getPrefs, listSlots } from './storage.js';
import { timers } from './security.js';
import { stateFingerprint, touchState } from './gameState.js';

let autosaveTimer = null;
let lastFingerprint = null;

function setBoot(pct, hint) {
  const bar = document.getElementById('bootBar');
  const h = document.getElementById('bootHint');
  if (bar) bar.style.width = pct + '%';
  if (h && hint) h.textContent = hint;
}

async function boot() {
  setBoot(15, 'Carregando módulos…');
  bindGlobalEvents();
  registerUIActions();

  setBoot(35, 'Preparando o menu…');
  // mostra menu após curta animação
  await new Promise((r) => setTimeout(r, 350));
  setBoot(70, 'Pronto!');

  const bootEl = document.getElementById('boot');
  bootEl.classList.add('fade-out');
  setTimeout(() => bootEl.classList.add('hidden'), 550);

  await renderMenu();
  setBoot(100, 'Bem-vindo!');

  startAutosave();

  // voltar ao menu
  document.addEventListener('fl:goto-menu', async () => {
    await persistNow();
    stopAutosave();
    document.getElementById('game').classList.add('hidden');
    await renderMenu();
  });
}

function startAutosave() {
  stopAutosave();
  const prefs = getPrefs();
  if (prefs.autosave === false) return;
  const minutes = prefs.autosaveMinutes || 3;
  autosaveTimer = timers.setInterval(async () => {
    if (!App.state) return;
    const fp = stateFingerprint(App.state);
    if (fp === lastFingerprint) return;
    lastFingerprint = fp;
    try {
      await saveGame(App.slot, App.state);
      touchState(App.state);
      console.debug('[autosave] salvo');
    } catch (e) {
      console.error('[autosave]', e);
      toast('Falha no salvamento automático.', 'error');
    }
  }, minutes * 60 * 1000);
}

function stopAutosave() {
  if (autosaveTimer) timers.clearInterval(autosaveTimer);
  autosaveTimer = null;
}

export async function persistNow() {
  if (!App.state || !App.state.career) return;
  try {
    await saveGame(App.slot, App.state);
    lastFingerprint = stateFingerprint(App.state);
  } catch (e) { console.error('[persist]', e); }
}

// salva ao sair da página
window.addEventListener('beforeunload', () => {
  if (App.state && App.state.career) {
    // salvamento síncrono de emergência via localStorage (best-effort)
    try {
      const json = JSON.stringify({ id: App.slot, version: App.state.version, updatedAt: Date.now(), data: App.state });
      if (json.length < 4_000_000) localStorage.setItem('fl_emergency', json);
    } catch { /* quota */ }
  }
});

// erros globais
window.addEventListener('error', (ev) => {
  console.error('[global]', ev.error || ev.message);
});
window.addEventListener('unhandledrejection', (ev) => {
  console.error('[promise]', ev.reason);
});

// expõe referência para security.guard
window.FL = { get state() { return App.state; }, toast };

// re-render em mudança de visibilidade (retoma partida)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && App.state && App.state.career) {
    renderTopbar();
  }
});

boot().catch((err) => {
  console.error('[boot]', err);
  const h = document.getElementById('bootHint');
  if (h) h.textContent = 'Erro ao iniciar: ' + (err.message || err);
});
