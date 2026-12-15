// js/ui.js — shell da aplicação: topbar, delegação de eventos, modais de jogador/notícias/editor
import { App, registerActions, navigate, renderCurrent, openModal, closeModal, toast, bar } from './app.js';
import { escapeHTML, attr, formatMoney, formatMoneyFull, formatDate, clamp } from './utils.js';
import { crestSVG } from './clubManager.js';
import { renderCard, renderMiniCard, rarityName, rarityFor } from './playerCards.js';
import {
  portraitSrc, portraitObjectStyle, portraitZoom, portraitSVG, svgToDataURI,
  loadImageFile, removeBackground, applyPortraitTransform, searchPortrait, portraitPath,
} from './portraits.js';
import { autoLineup, validateLineup, FORMATIONS, changeFormation, trainFamiliarity, slotScore, positionFit } from './tactics.js';
import { squadOf, refreshDerived, marketValue, avgRating } from './players.js';
import { renewContract, respondToOffer, makeOffer, askingPrice, toggleShortlist, shortlist, sellToAI, loanOut, recallLoan } from './transfers.js';
import { setTrainingFocus, TRAINING_TYPES } from './training.js';
import { promoteYouth, releaseYouth, hireScout, fireScout } from './youthAcademy.js';
import { hireStaff, fireStaff } from './staff.js';
import { openPack } from './market.js';
import { pushNews, markAllRead, unreadCount } from './news.js';
import { saveGame, listSlots, deleteSlot, exportSlot, importSlot, getPrefs, setPrefs } from './storage.js';
import { startMatch, openSubsModal, finishLiveMatch, updateLiveDOM } from './matchView.js';
import { previewNextMatch, advanceDay, advanceUntil, createUsersMatch, recordUsersResult, userMatchesOn, SEASON_LENGTH } from './seasonEngine.js';
import { playFullMatch, applySubstitution, stepMinute } from './matchEngine.js';
import { timers } from './security.js';
import { stateFingerprint, touchState } from './gameState.js';

// ---------------------------------------------------------------------------
// Topbar
// ---------------------------------------------------------------------------
export function renderTopbar() {
  const state = App.state;
  if (!state || !state.career) return;
  const club = state.clubs[state.career.clubId];
  const top = document.getElementById('topbar');
  if (!top) return;
  top.innerHTML = `
    <div class="topbar__crest">${crestSVG(club)}</div>
    <div>
      <div class="topbar__club">${escapeHTML(club.name)}</div>
      <div class="topbar__sub">${escapeHTML(state.career.managerName)} · Temporada ${state.season.year} · Div ${club.division}</div>
    </div>
    <div class="topbar__spacer"></div>
    <div class="topbar__stat"><b class="${club.budget < 0 ? 'red' : ''}">${formatMoney(club.budget)}</b><span>Caixa</span></div>
    <div class="topbar__stat"><b>${formatDate(state.season.day)}</b><span>${state.season.windowOpen ? 'Janela aberta' : 'Janela fechada'}</span></div>
    <div class="topbar__stat"><b class="gold">${state.cards.coins} 🪙</b><span>Moedas</span></div>
    <div class="topbar__btns">
      <button class="btn btn--gold btn--sm" data-act="advance-day">▶ Avançar dia</button>
      <button class="btn btn--sm" data-act="open-news">📰 <span id="newsCount">${unreadCount(state)}</span></button>
    </div>`;
  const badge = document.getElementById('newsBadge');
  if (badge) {
    const n = unreadCount(state);
    badge.textContent = n;
    badge.classList.toggle('hidden', n === 0);
  }
}

export function refreshAll() {
  renderTopbar();
  renderCurrent();
  touchState(App.state);
}

// ---------------------------------------------------------------------------
// Delegação de eventos
// ---------------------------------------------------------------------------
export function bindGlobalEvents() {
  // cliques em elementos com data-act
  document.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    const fn = App.actions[act];
    if (fn) {
      ev.preventDefault();
      try { fn(el, ev); } catch (err) {
        console.error('[action]', act, err);
        toast(err.message || 'Erro na ação.', 'error');
      }
    }
  });
  // navegação lateral
  document.addEventListener('click', (ev) => {
    const nav = ev.target.closest('#sidebar [data-screen]');
    if (nav) navigate(nav.dataset.screen);
  });
  // clique em cartas (sem data-act explícito) abre o perfil
  document.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-act]')) return;
    const card = ev.target.closest('.card[data-player], .mini-card[data-player]');
    if (card && card.dataset.player) openPlayerModal(card.dataset.player);
  });
  // mudanças em selects/inputs
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-change]');
    if (!el) return;
    const fn = App.actions['change:' + el.dataset.change];
    if (fn) {
      try { fn(el, ev); } catch (err) {
        console.error('[change]', el.dataset.change, err);
        toast(err.message || 'Erro.', 'error');
      }
    }
  });
  // busca com debounce via input
  document.addEventListener('input', (ev) => {
    const el = ev.target.closest('[data-input]');
    if (!el) return;
    const fn = App.actions['input:' + el.dataset.input];
    if (fn) fn(el, ev);
  });
  // fechar modal
  document.getElementById('modalClose')?.addEventListener('click', closeModal);
  document.getElementById('modalRoot')?.addEventListener('click', (ev) => {
    if (ev.target.id === 'modalRoot') closeModal();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') closeModal();
  });
  // sidebar mobile
  document.getElementById('sidebarToggle')?.addEventListener('click', () => {
    document.body.classList.toggle('sidebar-open');
    document.getElementById('sidebarBackdrop')?.classList.toggle('hidden');
  });
  document.getElementById('sidebarBackdrop')?.addEventListener('click', () => {
    document.body.classList.remove('sidebar-open');
    document.getElementById('sidebarBackdrop')?.classList.add('hidden');
  });
}

// ---------------------------------------------------------------------------
// Registro das ações
// ---------------------------------------------------------------------------
export function registerUIActions() {
  registerActions({
    // --- navegação geral ---
    nav: (el) => navigate(el.dataset.screen),
    'close-modal': () => closeModal(),

    // --- calendário ---
    'advance-day': () => {
      const r = advanceDay(App.state);
      refreshAll();
      if (r.pendingMatch) {
        toast(`🏁 Hoje tem partida! ${App.state.clubs[App.state.career.clubId].name} em campo.`, 'info', 4500);
        navigate('matches');
      } else if (r.newSeason) {
        toast(`📅 Nova temporada ${App.state.season.year} iniciada!`, 'success', 4500);
      }
      autosaveSoon();
    },
    'advance-to-match': () => {
      const state = App.state;
      const target = previewNextMatch(state);
      if (!target) { toast('Nenhuma partida no calendário.', 'warn'); return; }
      if (target.day <= state.season.day) { navigate('matches'); return; }
      let guard = 0;
      let last = null;
      while (state.season.day < target.day && guard++ < 400) {
        last = advanceDay(state);
        if (last.ended) break;
        if (last.pendingMatch) break;
      }
      refreshAll();
      navigate('matches');
      toast(`⏭ Avançado até ${formatDate(state.season.day)}.`, 'info');
      autosaveSoon();
    },
    'advance-vacation': () => {
      const state = App.state;
      const endDay = state.season.startDay + SEASON_LENGTH;
      let guard = 0;
      while (state.season.day < endDay && guard++ < SEASON_LENGTH + 10) {
        const r = advanceDay(state);
        if (r.pendingMatch) { toast('🏁 Parei: há uma partida para jogar!', 'warn'); break; }
        if (r.ended) break;
      }
      refreshAll();
      toast('🏖️ Período de férias processado.', 'success');
      autosaveSoon();
    },

    // --- abas / filtros ---
    tab: (el) => {
      App.uiTab = App.uiTab || {};
      App.uiTab[el.dataset.group] = el.dataset.tab;
      renderCurrent();
    },

    // --- elenco ---
    'change:squad-sort': (el) => { App.uiSort = App.uiSort || {}; App.uiSort.squad = el.value; renderCurrent(); },
    'change:squad-filter': (el) => { App.uiFilter = App.uiFilter || {}; App.uiFilter.squad = el.value; renderCurrent(); },
    'change:squad-search': (el) => { App.uiQuery = App.uiQuery || {}; App.uiQuery.squad = el.value; renderCurrent(); focusSearch('squad-search'); },
    'change:buy-search': (el) => { App.uiQuery = App.uiQuery || {}; App.uiQuery.buy = el.value; renderCurrent(); focusSearch('buy-search'); },
    'change:buy-pos': (el) => { App.uiFilter = App.uiFilter || {}; App.uiFilter.buyPos = el.value; renderCurrent(); },
    'change:buy-ovr': (el) => { App.uiFilter = App.uiFilter || {}; App.uiFilter.buyOvr = el.value; renderCurrent(); },
    'change:ledger-filter': (el) => { App.uiFilter = App.uiFilter || {}; App.uiFilter.ledger = el.value; renderCurrent(); },
    'change:cards-filter': (el) => { App.uiFilter = App.uiFilter || {}; App.uiFilter.cards = el.value; renderCurrent(); },

    // --- táticas ---
    'change:formation': (el) => {
      const tac = App.state.tactics[App.state.career.clubId];
      tac.formation = el.value;
      changeFormation(tac);
      autoLineup(App.state, tac);
      toast(`Formação alterada para ${el.value}. Entrosamento reduzido.`, 'info');
      renderCurrent(); refreshAll();
    },
    'change:tac-mentality': (el) => { setTac('mentality', el.value); },
    'change:tac-pressing': (el) => { setTac('pressing', el.value); },
    'change:tac-line': (el) => { setTac('line', el.value); },
    'change:tac-tempo': (el) => { setTac('tempo', el.value); },
    'change:tac-passing': (el) => { setTac('passing', el.value); },
    'change:tac-transition': (el) => { setTac('transition', el.value); },
    'change:instruction': (el) => {
      const tac = App.state.tactics[App.state.career.clubId];
      tac.individual = tac.individual || {};
      tac.individual[el.dataset.player] = el.value;
      toast('Instrução individual aplicada.', 'success', 1600);
    },
    'auto-lineup': () => {
      const tac = App.state.tactics[App.state.career.clubId];
      autoLineup(App.state, tac);
      toast('Escalação automática aplicada.', 'success');
      renderCurrent(); refreshAll();
    },
    'train-tactic': () => {
      const tac = App.state.tactics[App.state.career.clubId];
      const club = App.state.clubs[App.state.career.clubId];
      const cost = 150000;
      if (club.budget < cost) throw new Error('Saldo insuficiente para o treino tático.');
      club.budget -= cost;
      trainFamiliarity(tac, 8);
      toast(`Treino tático concluído (+8 entrosamento, ${formatMoney(cost)}).`, 'success');
      renderCurrent(); refreshAll();
    },
    'pick-slot': (el) => openSlotPicker(el.dataset.slot),

    // --- notícias ---
    'open-news': () => openNewsModal(),
    'read-news': (el) => {
      const n = App.state.news.find((x) => x.id === el.dataset.id);
      if (n) { n.read = true; openNewsModal(n.id); }
    },
    'mark-all-read': () => { markAllRead(App.state); openNewsModal(); renderTopbar(); },

    // --- jogador ---
    'open-player': (el) => openPlayerModal(el.dataset.player),
    'edit-photo': (el) => openPhotoEditor(el.dataset.player),
    'renew-player': (el) => { renewContract(App.state, el.dataset.player); toast('Contrato renovado!', 'success'); refreshAll(); },
    'toggle-shortlist': (el) => {
      const added = toggleShortlist(App.state, el.dataset.player);
      toast(added ? 'Adicionado à lista de observação.' : 'Removido da observação.', 'info', 1800);
      renderCurrent();
    },
    'set-focus': (el) => {
      setTrainingFocus(App.state, el.dataset.player, el.dataset.focus);
      toast('Foco de treino atualizado.', 'success', 1800);
      openPlayerModal(el.dataset.player);
    },

    // --- mercado ---
    'offer-accept': (el) => {
      const offer = App.state.pendingOffers.find((o) => o.id === el.dataset.id);
      respondToOffer(App.state, offer, true);
      App.state.pendingOffers = App.state.pendingOffers.filter((o) => o.id !== el.dataset.id);
      toast('Proposta aceita! Jogador vendido.', 'success');
      refreshAll();
    },
    'offer-refuse': (el) => {
      App.state.pendingOffers = App.state.pendingOffers.filter((o) => o.id !== el.dataset.id);
      toast('Proposta recusada.', 'info');
      refreshAll();
    },
    'buy-offer': (el) => openBuyModal(el.dataset.player),
    'confirm-buy': (el) => {
      const playerId = el.dataset.player;
      const input = document.getElementById('buyFee');
      const fee = Number(String(input?.value || '').replace(/[^\d]/g, ''));
      const res = makeOffer(App.state, playerId, fee);
      if (res.accepted) {
        closeModal();
        toast(`✅ Proposta aceita por ${formatMoney(res.fee)}!`, 'success', 4200);
      } else {
        const info = document.getElementById('buyResult');
        if (info) info.innerHTML = `<div class="tiny red" style="margin-top:10px">Recusada. Contraproposta do clube: <b class="gold">${formatMoney(res.counter)}</b></div>`;
      }
      refreshAll();
    },
    'sell-player': (el) => openSellModal(el.dataset.player),
    'confirm-sell': (el) => {
      const playerId = el.dataset.player;
      const input = document.getElementById('sellFee');
      const fee = Number(String(input?.value || '').replace(/[^\d]/g, ''));
      const r = sellToAI(App.state, playerId, fee);
      closeModal();
      toast(`💰 Vendido para ${state_club(r.buyer)} por ${formatMoney(r.fee)}!`, 'success', 4500);
      refreshAll();
    },
    'loan-player': (el) => openLoanModal(el.dataset.player),
    'confirm-loan': (el) => {
      const toId = document.getElementById('loanClub')?.value;
      loanOut(App.state, el.dataset.player, toId);
      closeModal();
      toast('Jogador emprestado.', 'success');
      refreshAll();
    },
    'recall-loan': (el) => { recallLoan(App.state, el.dataset.player); toast('Jogador de volta.', 'success'); refreshAll(); },

    // --- base ---
    'hire-scout': () => {
      const country = document.getElementById('scoutCountry')?.value;
      hireScout(App.state, country);
      toast('Olheiro contratado!', 'success');
      refreshAll();
    },
    'fire-scout': (el) => { fireScout(App.state, el.dataset.id); toast('Olheiro dispensado.', 'info'); refreshAll(); },
    'promote-youth': (el) => { promoteYouth(App.state, el.dataset.player); closeModal(); toast('Jovem promovido ao profissional! 🌱', 'success', 4000); refreshAll(); },
    'release-youth': (el) => { releaseYouth(App.state, el.dataset.player); closeModal(); toast('Atleta dispensado da base.', 'info'); refreshAll(); },

    // --- diretoria/staff ---
    'hire-staff': (el) => { hireStaff(App.state, el.dataset.role); toast(`${el.dataset.role} contratado!`, 'success'); refreshAll(); },
    'fire-staff': (el) => {
      const s = App.state.staff.find((x) => x.role === el.dataset.role);
      if (s) { fireStaff(App.state, s.id); toast('Profissional dispensado.', 'info'); refreshAll(); }
    },

    // --- finanças ---
    'ticket-up': () => { adjustTicket(2); },
    'ticket-down': () => { adjustTicket(-2); },

    // --- cartas ---
    'open-pack': (el) => {
      const r = openPack(App.state, el.dataset.pack);
      showPackReveal(r);
      refreshAll();
    },
    'open-card': (el) => openPlayerModal(el.dataset.player),

    // --- partida ---
    'start-match': (el) => startMatch(App.state, el.dataset.mode),
    'match-pause': () => {
      const lm = App.liveMatch;
      if (!lm) return;
      lm.paused = !lm.paused;
      const btn = document.getElementById('btnPause');
      if (btn) btn.textContent = lm.paused ? '▶ Continuar' : '⏸ Pausar';
    },
    'match-speed': (el) => {
      const lm = App.liveMatch;
      if (!lm) return;
      lm.speed = Number(el.dataset.speed);
      for (const b of document.querySelectorAll('[data-act="match-speed"]')) b.classList.toggle('btn--gold', Number(b.dataset.speed) === lm.speed);
    },
    'match-skip': () => {
      const lm = App.liveMatch;
      if (!lm || lm.match.status !== 'live') return;
      for (let i = 0; i < 10 && lm.match.status === 'live'; i++) stepMinute(App.state, lm.match);
      if (lm.match.status === 'finished' && lm.timer) timers.clearInterval(lm.timer);
      updateLiveDOM();
    },
    'match-subs': () => openSubsModal(),
    'confirm-sub': (el) => {
      const out = document.getElementById('subOut')?.value;
      const inn = document.getElementById('subIn')?.value;
      applySubstitution(App.state, App.liveMatch.match, el.dataset.side, out, inn);
      closeModal();
      toast('Substituição realizada.', 'success');
      updateLiveDOM();
    },
    'match-quit': () => {
      if (App.liveMatch && !confirm('Abandonar a partida? O progresso da simulação será perdido.')) return;
      if (App.liveMatch?.timer) clearInterval(App.liveMatch.timer);
      App.liveMatch = null;
      navigate('matches');
    },
    'finish-match': () => finishLiveMatch(),

    // --- multiplayer / desafios ---
    'open-p2p': () => openP2PModal(),
    'p2p-create': async () => {
      const box = document.getElementById('p2pStatus');
      if (box) box.textContent = 'Criando sala…';
      try {
        const { createRoom } = await import('./p2pNetwork.js');
        const roomId = await createRoom();
        const s = document.getElementById('p2pRoom');
        if (s) s.textContent = `Sala criada: ${roomId} — envie o código para seu amigo.`;
        toast(`Sala ${roomId} criada (PeerJS).`, 'success');
      } catch (e) {
        if (box) box.textContent = e.message;
        toast(e.message, 'error');
      }
    },
    'p2p-join': async () => {
      const code = document.getElementById('p2pJoinCode')?.value?.trim();
      if (!code) { toast('Digite o código da sala.', 'warn'); return; }
      try {
        const { joinRoom } = await import('./p2pNetwork.js');
        await joinRoom(code);
        toast('Conectado!', 'success');
        const s = document.getElementById('p2pRoom');
        if (s) s.textContent = `Conectado à sala ${code}.`;
      } catch (e) { toast(e.message, 'error'); }
    },
    'p2p-export': () => {
      try {
        const { buildFriendlyChallenge, encodeChallenge } = require_p2p();
        const payload = buildFriendlyChallenge(App.state);
        const code = encodeChallenge(payload);
        copyText(code);
        toast('Código de desafio copiado! Envie ao amigo.', 'success', 4500);
        const ta = document.getElementById('p2pOut');
        if (ta) ta.value = code;
      } catch (e) { toast(e.message, 'error'); }
    },
    'p2p-import': () => {
      try {
        const code = document.getElementById('p2pIn')?.value?.trim();
        if (!code) { toast('Cole o código do desafio.', 'warn'); return; }
        const p2p = require_p2p();
        const payload = p2p.decodeChallenge(code);
        const myTeam = p2p.snapshotTeam(App.state);
        const result = p2p.runFriendlyChallenge(payload, myTeam);
        const reply = p2p.buildResultReply(payload, myTeam, result);
        const replyCode = p2p.encodeReply(reply);
        const out = document.getElementById('p2pResult');
        if (out) {
          out.innerHTML = `
            <div class="panel" style="margin-top:12px">
              <div class="panel__title">Resultado determinístico (seed ${result.seed})</div>
              <div class="center" style="font-size:26px;font-weight:900" class="gold">${escapeHTML(payload.club.name)} ${result.score[0]} - ${result.score[1]} ${escapeHTML(myTeam.name)}</div>
              <div class="tiny muted" style="margin-top:6px">Vencedor: ${escapeHTML(result.winner)}</div>
              <div class="tiny muted">${result.events.slice(0, 6).map(escapeHTML).join(' · ') || 'Sem eventos de destaque.'}</div>
              <div class="form-control" style="margin-top:10px">
                <label>Código de resposta (envie de volta ao desafio para verificação)</label>
                <input type="text" id="p2pReply" readonly value="${attr(replyCode.slice(0, 60))}…" />
              </div>
              <button class="btn btn--sm" data-act="p2p-copy-reply">Copiar resposta completa</button>
            </div>`;
        }
        App._p2pReply = replyCode;
        toast('Desafio simulado com a seed compartilhada!', 'success');
      } catch (e) { toast(e.message, 'error'); }
    },
    'p2p-copy-reply': () => {
      copyText(App._p2pReply || '');
      toast('Resposta copiada.', 'success');
    },
    'p2p-verify': () => {
      try {
        const code = document.getElementById('p2pVerify')?.value?.trim();
        if (!code) { toast('Cole a resposta do amigo.', 'warn'); return; }
        const p2p = require_p2p();
        const reply = p2p.decodeReply(code);
        const { ok, computed } = p2p.verifyResultReply(reply);
        const out = document.getElementById('p2pVerifyResult');
        if (out) {
          out.innerHTML = ok
            ? `<div class="tiny green" style="margin-top:10px">✓ RESULTADO VERIFICADO — mesma seed produziu ${computed.score[0]}-${computed.score[1]}. Nenhum dos lados pôde manipular.</div>`
            : `<div class="tiny red" style="margin-top:10px">✗ DIVERGÊNCIA — o resultado declarado não corresponde à simulação (${computed.score[0]}-${computed.score[1]}).</div>`;
        }
      } catch (e) { toast(e.message, 'error'); }
    },

    // --- salvar / menu ---
    'save-now': async () => {
      await saveGame(App.slot, App.state);
      toast('💾 Jogo salvo!', 'success');
    },
    'save-menu': () => openSaveMenu(),
    'open-settings': () => openSettings(),
    'goto-menu': () => { closeModal(); document.dispatchEvent(new CustomEvent('fl:goto-menu')); },
    'export-save': async () => {
      try {
        const json = await exportSlot(App.slot);
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `football-legacy-${App.slot}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast('Arquivo exportado.', 'success');
      } catch (e) { toast(e.message, 'error'); }
    },
    'import-save': () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = async () => {
        try {
          const text = await input.files[0].text();
          const { importSlot: imp } = await import('./storage.js');
          const state = await imp(App.slot, text);
          App.state = state;
          closeModal();
          refreshAll();
          toast('Save importado com sucesso!', 'success');
        } catch (e) { toast('Falha ao importar: ' + e.message, 'error'); }
      };
      input.click();
    },
  });
}

function state_club(club) { return club?.name || 'clube'; }

let _p2pMod = null;
function require_p2p() {
  if (!_p2pMod) throw new Error('Módulo P2P não carregado.');
  return _p2pMod;
}
export async function loadP2PModule() {
  _p2pMod = await import('./p2pNetwork.js');
  return _p2pMod;
}

function copyText(text) {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  else fallbackCopy(text);
}
function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch { /* ok */ }
  ta.remove();
}

function openP2PModal() {
  openModal(`
    <div class="modal-title">🌐 Multiplayer e desafios</div>
    <div class="modal-sub">Arquitetura PeerJS/WebRTC (online) + modo determinístico por código (funciona offline).</div>

    <div class="panel">
      <div class="panel__title">Sala online (PeerJS)</div>
      <div class="tiny muted" id="p2pStatus">PeerJS é carregado de CDN — sem internet, use o código de desafio abaixo.</div>
      <div class="row" style="margin-top:10px">
        <button class="btn" data-act="p2p-create">Criar sala</button>
        <input type="text" id="p2pJoinCode" placeholder="Código da sala (ex.: fl-ab12cd)" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:8px 10px;flex:1" />
        <button class="btn btn--gold" data-act="p2p-join">Entrar</button>
      </div>
      <div class="tiny gold" id="p2pRoom" style="margin-top:8px"></div>
    </div>

    <div class="panel">
      <div class="panel__title">Desafio 1v1 determinístico</div>
      <div class="tiny muted">Sua escalação + seed compartilhada via código. Ambos os lados executam a MESMA simulação — sem autoridade do navegador.</div>
      <div class="row" style="margin-top:10px">
        <button class="btn" data-act="p2p-export">1. Gerar meu código de desafio</button>
      </div>
      <div class="form-control" style="margin-top:10px">
        <label>2. Cole o código recebido do amigo e simule:</label>
        <input type="text" id="p2pIn" placeholder="FLC1.…" />
      </div>
      <button class="btn btn--gold" data-act="p2p-import">Simular desafio recebido</button>
      <div id="p2pResult"></div>
      <div class="form-control" style="margin-top:12px">
        <label>3. Verificar resposta do amigo (checagem de integridade):</label>
        <input type="text" id="p2pVerify" placeholder="FLR1.…" />
      </div>
      <button class="btn" data-act="p2p-verify">Verificar resultado</button>
      <div id="p2pVerifyResult"></div>
      <div class="form-control" style="margin-top:10px">
        <label>Seu último código de desafio</label>
        <textarea id="p2pOut" readonly rows="2" style="background:var(--navy-850);border:1px solid var(--line);color:#fff;border-radius:8px;padding:8px;width:100%;font-size:12px"></textarea>
      </div>
    </div>
    <div class="row"><button class="btn btn--ghost" data-act="close-modal">Fechar</button></div>
  `, { wide: true });
  loadP2PModule().catch((e) => console.warn('p2p load', e));
}

/** Salvamento rápido após ações do usuário (fire-and-forget). */
function autosaveSoon() {
  if (!App.state || !App.state.career) return;
  saveGame(App.slot, App.state).catch((e) => console.error('[autosave-quick]', e));
}

function setTac(key, value) {
  const tac = App.state.tactics[App.state.career.clubId];
  tac[key] = value;
  toast(`${key}: ${value}`, 'info', 1400);
}

function adjustTicket(delta) {
  const club = App.state.clubs[App.state.career.clubId];
  club.ticketPrice = clamp((club.ticketPrice || 30) + delta, 5, 120);
  renderCurrent();
}

function focusSearch(changeName) {
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-change="${changeName}"]`);
    if (el && document.activeElement !== el) {
      el.focus();
      const v = el.value;
      el.setSelectionRange?.(v.length, v.length);
    }
  });
}

// ---------------------------------------------------------------------------
// Modal: notícias
// ---------------------------------------------------------------------------
function openNewsModal(focusId) {
  markAllRead(App.state);
  renderTopbar();
  openModal(`
    <div class="modal-title">📰 Jornal do clube</div>
    <div class="modal-sub">${App.state.news.length} notícias · atualizado em ${formatDate(App.state.season.day)}</div>
    <div style="max-height:60vh;overflow-y:auto">
      ${App.state.news.map((n) => `
        <div class="news-item" id="news-${attr(n.id)}" style="${focusId === n.id ? 'background:rgba(212,175,55,.12)' : ''}">
          <span class="news-item__cat" data-cat="${attr(n.category)}">${escapeHTML(n.category)}</span>
          <div class="news-item__body">
            <div class="news-item__title">${escapeHTML(n.title)}</div>
            <div class="news-item__text">${escapeHTML(n.text)}</div>
            <div class="news-item__date">${formatDate(n.day)}</div>
          </div>
        </div>`).join('') || '<div class="muted">Sem notícias.</div>'}
    </div>
    <div class="row" style="margin-top:14px"><button class="btn" data-act="close-modal">Fechar</button></div>
  `, { wide: true });
}

// ---------------------------------------------------------------------------
// Modal: perfil do jogador + carta + editor de retrato
// ---------------------------------------------------------------------------
function openPlayerModal(playerId) {
  const state = App.state;
  const p = state.players[playerId];
  if (!p) return;
  const club = p.clubId ? state.clubs[p.clubId] : null;
  const isMine = p.clubId === state.career.clubId;
  const isYouth = !!p.inAcademy;
  const attrs = [
    ['Velocidade', 'vel'], ['Finalização', 'fin'], ['Passe', 'pas'], ['Drible', 'dri'],
    ['Defesa', 'def'], ['Físico', 'phy'], ['Resistência', 'sta'], ['Disciplina', 'discipline'],
    ['Agressividade', 'aggression'],
  ];

  openModal(`
    <div class="player-modal">
      <div class="player-modal__card">
        ${renderCard(p, club, { size: 'lg' })}
        <div class="row" style="margin-top:10px;justify-content:center">
          <button class="btn btn--sm" data-act="edit-photo" data-player="${attr(p.id)}">🖼 Editar retrato</button>
          ${!isMine && !isYouth ? `<button class="btn btn--sm btn--ghost" data-act="toggle-shortlist" data-player="${attr(p.id)}">👁 Observar</button>` : ''}
        </div>
      </div>
      <div>
        <div class="modal-title">${escapeHTML(p.name)}</div>
        <div class="modal-sub">${p.age} anos · ${escapeHTML(p.position)}${p.secondary.length ? ` (também ${p.secondary.join(', ')})` : ''} · ${escapeHTML(p.foot)} · ${p.height}cm · ${p.weight}kg</div>
        <div class="row" style="gap:8px;margin-bottom:10px">
          <span class="pill pill--gold">OVR ${p.overall}</span>
          <span class="pill">Potencial ${p.potential}</span>
          <span class="pill ${p.injury ? 'pill--danger' : 'pill--ok'}">${p.injury ? `⚔ ${escapeHTML(p.injury.name)} (${p.injury.days}d)` : 'Saudável'}</span>
          <span class="pill ${p.form > 65 ? 'pill--ok' : p.form < 45 ? 'pill--danger' : ''}">Forma ${Math.round(p.form)}</span>
          <span class="pill">Moral ${Math.round(p.moral)}</span>
          ${p.youth ? '<span class="pill pill--warn">Promessa</span>' : ''}
          ${state.suspensions?.[p.id] ? '<span class="pill pill--warn">Suspenso</span>' : ''}
        </div>

        <div class="attr-grid" style="margin-bottom:12px">
          ${attrs.map(([label, key]) => {
            const v = p.attrs[key] ?? '—';
            return `<div class="attr-row"><span>${label}</span><div class="bar ${v >= 80 ? 'bar--green' : v < 50 ? 'bar--red' : ''}"><div class="bar__fill" style="width:${Number(v) || 0}%"></div></div><span class="attr-row__val">${v}</span></div>`;
          }).join('')}
        </div>

        <div class="stat-line"><span>Valor de mercado</span><b class="gold">${formatMoney(p.value)}</b></div>
        <div class="stat-line"><span>Salário</span><b>${formatMoney(p.wage)}/sem</b></div>
        <div class="stat-line"><span>Contrato</span><b>${club ? escapeHTML(club.name) : 'Sem clube'} · ${p.contract.years} ano(s) · cláusula ${formatMoney(p.contract.releaseClause)}</b></div>
        <div class="stat-line"><span>Temporada</span><b>${p.seasonStats.apps} J · ${p.seasonStats.goals} G · ${p.seasonStats.assists} A · nota ${p.seasonStats.apps ? (p.seasonStats.ratingSum / p.seasonStats.apps).toFixed(2) : '—'}</b></div>
        <div class="stat-line"><span>Experiência</span><b>${Math.round(p.experience)}</b></div>

        <div class="panel__title" style="margin-top:12px">Foco de treino</div>
        <div class="row">
          ${TRAINING_TYPES.map((t) => `<button class="btn btn--sm ${(p.trainingFocus || 'auto') === t.id ? 'btn--gold' : 'btn--ghost'}" data-act="set-focus" data-player="${attr(p.id)}" data-focus="${t.id}">${t.name}</button>`).join('')}
        </div>

        <div class="panel__title" style="margin-top:12px">Carreira</div>
        <div class="tiny muted">${p.career.map((c) => `${escapeHTML(c.club)} (${c.from}–${c.to})`).join(' → ')}</div>

        <div class="row" style="margin-top:16px">
          ${isYouth ? `
            <button class="btn btn--gold" data-act="promote-youth" data-player="${attr(p.id)}">🌱 Promover ao profissional</button>
            <button class="btn btn--danger" data-act="release-youth" data-player="${attr(p.id)}">Dispensar</button>
          ` : ''}
          ${isMine && !isYouth ? `
            <button class="btn btn--gold" data-act="renew-player" data-player="${attr(p.id)}">Renovar contrato</button>
            <button class="btn" data-act="sell-player" data-player="${attr(p.id)}">Vender</button>
            <button class="btn" data-act="loan-player" data-player="${attr(p.id)}">Emprestar</button>
          ` : ''}
          <button class="btn btn--ghost" data-act="close-modal">Fechar</button>
        </div>
      </div>
    </div>
  `, { wide: true });
}

// ---------------------------------------------------------------------------
// Modal: editor de retrato (upload, zoom, fundo, posicionamento)
// ---------------------------------------------------------------------------
function openPhotoEditor(playerId) {
  const state = App.state;
  const p = state.players[playerId];
  if (!p) return;
  const club = p.clubId ? state.clubs[p.clubId] : null;
  const current = portraitSrc(p, club);
  const zoom = portraitZoom(p);
  const px = p.portrait?.x || 0;
  const py = p.portrait?.y || 0;

  openModal(`
    <div class="modal-title">🖼 Editor de retrato — ${escapeHTML(p.name)}</div>
    <div class="modal-sub">Envie uma foto individual (rosto visível), remova o fundo, ajuste zoom e posição. Formato PNG com transparência.</div>
    <div class="grid grid--2">
      <div>
        <div class="editor-preview"><img id="edPreview" src="${attr(current)}" alt="Prévia" style="object-position:${50 + px * 10}% ${35 + py * 10}%;transform:scale(${zoom})" /></div>
        <div class="row" style="justify-content:center;margin-top:10px">
          <span class="tiny muted" id="edFileName">Imagem atual</span>
        </div>
      </div>
      <div>
        <div class="editor-drop" id="edDrop">
          <div style="font-size:26px">📤</div>
          <b>Clique ou arraste uma foto</b>
          <div class="tiny">JPG/PNG até 5MB · processada localmente</div>
          <input type="file" id="edFile" accept="image/*" hidden />
        </div>
        <div class="form-control" style="margin-top:12px">
          <label>Zoom: <span id="edZoomVal">${zoom.toFixed(2)}×</span></label>
          <input type="range" id="edZoom" min="0.6" max="2.5" step="0.05" value="${zoom}" />
        </div>
        <div class="form-control">
          <label>Posição horizontal: <span id="edXVal">${px.toFixed(2)}</span></label>
          <input type="range" id="edX" min="-1" max="1" step="0.05" value="${px}" />
        </div>
        <div class="form-control">
          <label>Posição vertical: <span id="edYVal">${py.toFixed(2)}</span></label>
          <input type="range" id="edY" min="-1" max="1" step="0.05" value="${py}" />
        </div>
        <div class="row">
          <button class="btn" id="edRemoveBg">🧹 Remover fundo</button>
          <button class="btn btn--ghost" id="edReset">↺ Restaurar gerada</button>
        </div>
      </div>
    </div>
    <div class="row" style="margin-top:16px">
      <button class="btn btn--gold" id="edSave" data-player="${attr(p.id)}">💾 Salvar retrato</button>
      <button class="btn btn--ghost" data-act="close-modal">Cancelar</button>
      <span class="tiny muted">Dica: fotos de cintura para cima, fundo liso, sem repetir fotos de outros atletas.</span>
    </div>
  `, { wide: true });

  let working = { src: current, isCustom: !!p.portrait?.src };
  const preview = document.getElementById('edPreview');
  const fileInput = document.getElementById('edFile');
  const drop = document.getElementById('edDrop');

  const applyTransform = () => {
    const z = Number(document.getElementById('edZoom').value);
    const x = Number(document.getElementById('edX').value);
    const y = Number(document.getElementById('edY').value);
    document.getElementById('edZoomVal').textContent = z.toFixed(2) + '×';
    document.getElementById('edXVal').textContent = x.toFixed(2);
    document.getElementById('edYVal').textContent = y.toFixed(2);
    preview.style.objectPosition = `${50 + x * 10}% ${35 + y * 10}%`;
    preview.style.transform = `scale(${z})`;
  };
  for (const id of ['edZoom', 'edX', 'edY']) {
    document.getElementById(id)?.addEventListener('input', applyTransform);
  }

  const loadFile = async (file) => {
    try {
      const { dataURL } = await loadImageFile(file, 640);
      working.src = dataURL;
      working.isCustom = true;
      preview.src = dataURL;
      document.getElementById('edFileName').textContent = `${file.name} · pronta para edição`;
      toast('Foto carregada. Ajuste e salve.', 'success');
    } catch (e) { toast(e.message, 'error'); }
  };
  fileInput?.addEventListener('change', () => fileInput.files[0] && loadFile(fileInput.files[0]));
  drop?.addEventListener('click', () => fileInput.click());
  drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop?.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop?.addEventListener('drop', (e) => {
    e.preventDefault(); drop.classList.remove('over');
    if (e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });

  document.getElementById('edRemoveBg')?.addEventListener('click', async () => {
    try {
      toast('Removendo fundo…', 'info', 1500);
      working.src = await removeBackground(working.src, 36);
      working.isCustom = true;
      preview.src = working.src;
      toast('Fundo removido (transparência PNG).', 'success');
    } catch (e) { toast(e.message, 'error'); }
  });

  document.getElementById('edReset')?.addEventListener('click', () => {
    working = { src: portraitSVG(p, club), isCustom: false };
    preview.src = svgToDataURI(working.src);
    toast('Retrato gerado restaurado.', 'info');
  });

  document.getElementById('edSave')?.addEventListener('click', () => {
    const z = Number(document.getElementById('edZoom').value);
    const x = Number(document.getElementById('edX').value);
    const y = Number(document.getElementById('edY').value);
    if (working.isCustom) {
      p.portrait = { src: working.src, zoom: z, x, y };
      p.portraitOverride = true;
    } else {
      p.portrait = { zoom: z, x, y };
      p.portraitOverride = false;
    }
    closeModal();
    toast('Retrato salvo! Ele aparecerá no mercado, escalação e cartas.', 'success', 4000);
    refreshAll();
  });
}

// ---------------------------------------------------------------------------
// Modal: comprar / vender / emprestar
// ---------------------------------------------------------------------------
function openBuyModal(playerId) {
  const state = App.state;
  const p = state.players[playerId];
  if (!p) return;
  const ask = askingPrice(state, p, state.career.clubId);
  const club = state.clubs[state.career.clubId];
  openModal(`
    <div class="modal-title">Proposta por ${escapeHTML(p.name)}</div>
    <div class="modal-sub">${p.overall} OVR · ${p.age} anos · potencial ${p.potential} · valor ${formatMoney(p.value)}</div>
    <div class="row" style="gap:16px;align-items:center">
      <img src="${attr(portraitSrc(p, state.clubs[p.clubId]))}" alt="" style="width:90px;height:110px;object-fit:cover;object-position:center top;border-radius:10px" />
      <div style="flex:1">
        <div class="stat-line"><span>Clube atual</span><b>${escapeHTML(state.clubs[p.clubId]?.name || 'Livre')}</b></div>
        <div class="stat-line"><span>Preço pedido</span><b class="gold">${formatMoney(ask)}</b></div>
        <div class="stat-line"><span>Seu caixa</span><b class="${club.budget >= ask ? 'green' : 'red'}">${formatMoney(club.budget)}</b></div>
        <div class="stat-line"><span>Salário pedido</span><b>${formatMoney(p.wage)}/sem</b></div>
      </div>
    </div>
    <div class="form-control" style="margin-top:14px">
      <label>Valor da proposta (€)</label>
      <input type="number" id="buyFee" value="${Math.round(ask)}" min="0" step="100000" />
    </div>
    <div id="buyResult"></div>
    <div class="row" style="margin-top:12px">
      <button class="btn btn--gold" data-act="confirm-buy" data-player="${attr(p.id)}">Enviar proposta</button>
      <button class="btn btn--ghost" data-act="close-modal">Cancelar</button>
    </div>
  `);
}

function openSellModal(playerId) {
  const state = App.state;
  const p = state.players[playerId];
  if (!p) return;
  const suggest = Math.round(p.value * 1.1);
  openModal(`
    <div class="modal-title">Vender ${escapeHTML(p.name)}</div>
    <div class="modal-sub">Valor de mercado: ${formatMoney(p.value)} · OVR ${p.overall} · ${p.contract.years} ano(s) de contrato</div>
    <div class="form-control">
      <label>Preço pedido (€)</label>
      <input type="number" id="sellFee" value="${suggest}" min="0" step="100000" />
    </div>
    <div class="tiny muted">Clubes da IA avaliam o preço, a posição e a necessidade. Propostas muito abaixo do valor serão recusadas.</div>
    <div class="row" style="margin-top:14px">
      <button class="btn btn--gold" data-act="confirm-sell" data-player="${attr(p.id)}">Buscar comprador</button>
      <button class="btn btn--ghost" data-act="close-modal">Cancelar</button>
    </div>
  `);
}

function openLoanModal(playerId) {
  const state = App.state;
  const p = state.players[playerId];
  if (!p) return;
  const clubs = Object.values(state.clubs).filter((c) => c.id !== state.career.clubId).slice(0, 80);
  openModal(`
    <div class="modal-title">Emprestar ${escapeHTML(p.name)}</div>
    <div class="modal-sub">Empréstimo de 1 temporada com taxa de 8% do valor. O jogador retorna no fim da temporada.</div>
    <div class="form-control">
      <label>Clube destino</label>
      <select id="loanClub">${clubs.map((c) => `<option value="${attr(c.id)}">${escapeHTML(c.name)} (Div ${c.division})</option>`).join('')}</select>
    </div>
    <div class="row" style="margin-top:12px">
      <button class="btn btn--gold" data-act="confirm-loan" data-player="${attr(p.id)}">Confirmar empréstimo</button>
      <button class="btn btn--ghost" data-act="close-modal">Cancelar</button>
    </div>
  `);
}

// ---------------------------------------------------------------------------
// Modal: seletor de jogador para posição do campo
// ---------------------------------------------------------------------------
function openSlotPicker(slotId) {
  const state = App.state;
  const tac = state.tactics[state.career.clubId];
  const formation = FORMATIONS[tac.formation];
  const slot = formation.slots.find((s) => s.id === slotId);
  if (!slot) return;
  const squad = squadOf(state, state.career.clubId);
  const sorted = squad.slice().sort((a, b) => slotScore(b, slot) - slotScore(a, slot));
  const usedIds = new Set(Object.entries(tac.players).filter(([k]) => k !== slotId).map(([, v]) => v));

  openModal(`
    <div class="modal-title">Escolher jogador — ${slot.pos}</div>
    <div class="modal-sub">Ordenado por aderência à posição, forma e condição física.</div>
    <div class="squad-list" style="max-height:56vh;overflow-y:auto">
      ${sorted.slice(0, 30).map((p) => {
        const fit = positionFit(p, slot.pos);
        const isUsed = usedIds.has(p.id);
        return `
        <div class="mini-card ${isUsed ? 'opacity' : ''}" style="${isUsed ? 'opacity:.5' : ''}" data-act="assign-slot" data-slot="${attr(slotId)}" data-player="${attr(p.id)}">
          <img class="mini-card__img" src="${attr(portraitSrc(p, state.clubs[p.clubId]))}" alt="" style="${portraitObjectStyle(p)}" />
          <div class="mini-card__info">
            <div class="mini-card__top"><b>${p.overall}</b> <span>${escapeHTML(p.position)}</span> ${fit >= 0.97 ? '<span class="pill pill--ok">natural</span>' : fit >= 0.9 ? '<span class="pill pill--warn">bom</span>' : '<span class="pill pill--danger">fora</span>'} ${isUsed ? '<span class="pill">em campo</span>' : ''} ${p.injury ? '<span class="pill pill--danger">lesionado</span>' : ''}</div>
            <div class="mini-card__name">${escapeHTML(p.name)}</div>
            <div class="mini-card__sub">For ${Math.round(p.fitness)}% · Fm ${Math.round(p.form)} · nota ${slotScore(p, slot).toFixed(0)}</div>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="row" style="margin-top:12px"><button class="btn btn--ghost" data-act="close-modal">Fechar</button></div>
  `, { wide: true });
}

// ---------------------------------------------------------------------------
// Modais de sistema: save, configurações, revelação de pacote
// ---------------------------------------------------------------------------
function openSaveMenu() {
  openModal(`
    <div class="modal-title">💾 Salvar e sair</div>
    <div class="modal-sub">A carreira é salva automaticamente. Você pode gerenciar espaços de save aqui.</div>
    <div class="row">
      <button class="btn btn--gold" data-act="save-now">Salvar agora</button>
      <button class="btn" data-act="export-save">Exportar save</button>
      <button class="btn" data-act="import-save">Importar save</button>
      <button class="btn" data-act="open-p2p">🌐 Multiplayer / Desafios</button>
      <button class="btn btn--danger" data-act="goto-menu">Sair para o menu</button>
      <button class="btn btn--ghost" data-act="close-modal">Continuar jogando</button>
    </div>
    <div class="tiny muted" style="margin-top:12px">Ao sair, o menu permite continuar esta carreira ou iniciar uma nova em outro espaço de save.</div>
  `);
}

function openSettings() {
  const prefs = getPrefs();
  openModal(`
    <div class="modal-title">⚙️ Ajustes</div>
    <div class="form-control">
      <label>Salvamento automático</label>
      <select id="setAutosave">
        <option value="on" ${prefs.autosave !== false ? 'selected' : ''}>Ligado (a cada ${prefs.autosaveMinutes || 3} min)</option>
        <option value="off" ${prefs.autosave === false ? 'selected' : ''}>Desligado</option>
      </select>
    </div>
    <div class="form-control">
      <label>Espaço de save ativo</label>
      <input type="text" value="${attr(App.slot)}" disabled />
    </div>
    <div class="tiny muted">FOOTBALL LEGACY v1.0 · jogo original · dados guardados localmente (IndexedDB).</div>
    <div class="row" style="margin-top:14px">
      <button class="btn btn--gold" id="setSave">Aplicar</button>
      <button class="btn btn--ghost" data-act="close-modal">Fechar</button>
    </div>
  `);
  document.getElementById('setSave')?.addEventListener('click', () => {
    const on = document.getElementById('setAutosave').value === 'on';
    setPrefs({ ...prefs, autosave: on });
    closeModal();
    toast('Ajustes aplicados.', 'success');
  });
}

function showPackReveal(result) {
  const state = App.state;
  const p = result.player;
  const club = p.clubId ? state.clubs[p.clubId] : null;
  openModal(`
    <div class="pack-open">
      <div class="modal-title">${result.free ? '🎁 Pacote grátis!' : '🎴 Pacote aberto!'}</div>
      <div class="modal-sub">${result.isNew ? 'Nova carta!' : `Duplicata! Nível ${result.level} (${result.count}ª cópia)`} · ${rarityName(result.rarity)}</div>
      <div class="pack-open__cards">
        ${renderCard(p, club, { size: 'lg' })}
      </div>
      <div class="pack-open__hint">${escapeHTML(p.name)} · OVR ${p.overall} · ${p.age} anos · ${escapeHTML(club?.name || 'Sem clube')}</div>
      <div class="row" style="justify-content:center;margin-top:16px">
        <button class="btn btn--gold" data-act="close-modal">Continuar</button>
        <button class="btn" data-act="open-player" data-player="${attr(p.id)}">Ver perfil</button>
      </div>
    </div>
  `);
}

export { openPlayerModal, openPhotoEditor, openNewsModal, openSaveMenu };
