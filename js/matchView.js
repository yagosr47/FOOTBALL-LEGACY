// js/matchView.js — Centro de partidas: simulação rápida, minuto a minuto e modo visual
import { App, registerScreen, bar, statRow, navigate, openModal, closeModal, toast } from './app.js';
import { escapeHTML, attr, formatDate, clamp } from './utils.js';
import { crestSVG } from './clubManager.js';
import { previewNextMatch, createUsersMatch, recordUsersResult, advanceDay, userMatchesOn, decrementSuspensions } from './seasonEngine.js';
import { stepMinute, playFullMatch, applySubstitution, matchStatsView, matchResultLine } from './matchEngine.js';
import { FORMATIONS } from './tactics.js';
import { portraitSrc, portraitObjectStyle } from './portraits.js';
import { timers } from './security.js';

const SPEEDS = [
  { id: 1, label: '1×' }, { id: 2, label: '2×' }, { id: 4, label: '4×' }, { id: 8, label: '8×' },
];

registerScreen('matches', (state) => {
  if (App.liveMatch) return liveHTML(state);
  return preMatchHTML(state);
});

function preMatchHTML(state) {
  const day = state.season.day;
  const todays = userMatchesOn(state, day).filter((x) => !x.fixture.played);
  const next = previewNextMatch(state);
  const target = todays.length ? todays[0] : null;
  const userId = state.career.clubId;
  const club = state.clubs[userId];

  const results = state.season.results.slice(-8).reverse();

  return `
<div class="grid grid--2">
  <div class="panel panel--gold">
    <div class="panel__title">Próxima partida</div>
    ${target || next ? (() => {
      const info = target || next;
      const f = info.fixture;
      const home = f.home === userId;
      const opp = state.clubs[home ? f.away : f.home];
      const isToday = target != null;
      return `
      <div class="center" style="padding:8px 0 14px">
        <div class="row" style="justify-content:center;gap:18px">
          <div style="text-align:center"><div style="width:74px;height:82px;margin:0 auto">${crestSVG(club)}</div><b>${escapeHTML(club.short)}</b></div>
          <div><div style="font-size:26px;font-weight:900" class="gold">VS</div><div class="tiny muted">${formatDate(f.day)}</div><div class="tiny">${home ? '🏠 casa' : '✈️ fora'}</div></div>
          <div style="text-align:center"><div style="width:74px;height:82px;margin:0 auto">${crestSVG(opp)}</div><b>${escapeHTML(opp.short)}</b></div>
        </div>
        <div class="tiny muted" style="margin-top:8px">${info.kind === 'cup' ? escapeHTML(info.cupName || 'Copa') : 'Liga Nacional'} · ${escapeHTML(opp.name)}</div>
      </div>
      ${isToday ? `
      <div class="panel__title">Como acompanhar</div>
      <div class="grid grid--3">
        <button class="btn btn--lg" data-act="start-match" data-mode="quick">⚡ Simulação rápida</button>
        <button class="btn btn--lg btn--gold" data-act="start-match" data-mode="live">📻 Minuto a minuto</button>
        <button class="btn btn--lg" data-act="start-match" data-mode="visual">📺 Modo visual</button>
      </div>
      <div class="tiny muted center" style="margin-top:10px">Todas as modos usam a mesma engine determinística. Você pode pausar, acelerar e fazer substituições.</div>`
      : `<div class="center"><button class="btn btn--gold btn--lg" data-act="advance-to-match">⏭ Avançar até o dia do jogo (${formatDate(f.day)})</button></div>`}`;
    })() : `
      <div class="center muted" style="padding:20px 0">
        <div style="font-size:36px">🗓️</div>
        <p>Nenhuma partida marcada no calendário restante desta temporada.</p>
        <button class="btn btn--gold" data-act="advance-day" style="margin-top:10px">Avançar 1 dia</button>
      </div>`}
  </div>

  <div class="panel">
    <div class="panel__title">Últimos resultados</div>
    ${results.map((r) => `
      <div class="stat-line">
        <span><span class="chip chip--${r.result}">${r.result}</span> ${r.home ? 'x' : 'vs'} <b>${escapeHTML(r.opponent)}</b> <span class="tiny muted">${r.comp} · ${formatDate(r.day)}</span></span>
        <b>${r.gf}-${r.ga}</b>
      </div>`).join('') || '<div class="muted tiny">Ainda sem jogos disputados.</div>'}
    <div class="panel__title" style="margin-top:14px">Resumo da temporada</div>
    <div class="stat-line"><span>Jogos</span><b>${state.season.results.length}</b></div>
    <div class="stat-line"><span>Gols marcados</span><b>${state.season.results.reduce((s, r) => s + r.gf, 0)}</b></div>
    <div class="stat-line"><span>Cláusula: avançar o calendário</span><b>no Calendário</b></div>
  </div>
</div>`;
}

// ---------------------------------------------------------------------------
// Partida ao vivo
// ---------------------------------------------------------------------------
function liveHTML(state) {
  const lm = App.liveMatch;
  const m = lm.match;
  const h = m.teamH, a = m.teamA;
  const finished = m.status === 'finished';

  return `
<div class="match-live">
  <div class="scoreboard">
    <div class="scoreboard__team">
      <div class="scoreboard__crest">${crestSVG({ name: h.clubName, colors: h.colors, short: h.short, titles: {}, crest: { seed: 1 } })}</div>
      <div class="scoreboard__name">${escapeHTML(h.clubName)}${m.userSide === 'home' ? ' <span class="pill pill--gold">Você</span>' : ''}</div>
    </div>
    <div class="scoreboard__center">
      <div class="scoreboard__score" id="liveScore">${m.score[0]} - ${m.score[1]}</div>
      <div class="scoreboard__clock" id="liveClock">${finished ? 'Fim de jogo' : (m.minute + "'")}</div>
      <div class="scoreboard__comp">${escapeHTML(lm.compLabel || 'Partida amistosa')} ${m.penalties ? `· pênaltis ${m.penaltyScore[0]}-${m.penaltyScore[1]}` : ''}</div>
    </div>
    <div class="scoreboard__team scoreboard__team--away">
      <div class="scoreboard__crest">${crestSVG({ name: a.clubName, colors: a.colors, short: a.short, titles: {}, crest: { seed: 2 } })}</div>
      <div class="scoreboard__name">${escapeHTML(a.clubName)}${m.userSide === 'away' ? ' <span class="pill pill--gold">Você</span>' : ''}</div>
    </div>
  </div>

  ${lm.mode === 'visual' && !finished ? `
  <div class="match-visual"><canvas id="matchCanvas" width="860" height="540"></canvas></div>` : ''}

  <div class="grid grid--2">
    <div class="panel" style="margin-bottom:0">
      <div class="panel__title">Narração <small id="livePoss">Posse: ${m.possession}% / ${100 - m.possession}%</small></div>
      <div class="commentary" id="liveComm">
        ${m.events.slice().reverse().slice(0, 40).map((e) => commLine(e)).join('')}
      </div>
    </div>
    <div class="panel" style="margin-bottom:0">
      <div class="panel__title">Estatísticas</div>
      <div id="liveStats">${statsHTML(m)}</div>
    </div>
  </div>

  <div class="match-controls" id="liveControls">
    ${finished ? `
      <button class="btn btn--gold btn--lg" data-act="finish-match">Encerrar e registrar resultado</button>
    ` : `
      <button class="btn" data-act="match-pause" id="btnPause">${lm.paused ? '▶ Continuar' : '⏸ Pausar'}</button>
      ${SPEEDS.map((s) => `<button class="btn ${lm.speed === s.id ? 'btn--gold' : ''}" data-act="match-speed" data-speed="${s.id}">${s.label}</button>`).join('')}
      <button class="btn" data-act="match-skip">⏭ Avançar 10'</button>
      <button class="btn btn--ghost" data-act="match-subs">🔄 Substituições</button>
      <button class="btn btn--ghost" data-act="match-quit">Sair</button>
    `}
  </div>
</div>`;
}

function commLine(e) {
  const cls = { goal: 'comm-line--goal', red: 'comm-line--red', yellow: 'comm-line--yellow', injury: 'comm-line--injury' }[e.type] || '';
  return `<div class="comm-line ${cls}"><span class="comm-line__min">${e.minute}'</span>${escapeHTML(e.text)}</div>`;
}

function statsHTML(m) {
  const s = matchStatsView(m);
  return `
    ${statRow('Posse de bola', s.home.possession, s.away.possession, '%')}
    ${statRow('Finalizações', s.home.shots, s.away.shots)}
    ${statRow('No alvo', s.home.onTarget, s.away.onTarget)}
    ${statRow('Passes', s.home.passes, s.away.passes)}
    ${statRow('Desarmes', s.home.tackles, s.away.tackles)}
    ${statRow('Faltas', s.home.fouls, s.away.fouls)}
    ${statRow('Cartões amarelos', s.home.yellow, s.away.yellow)}
    ${statRow('Escanteios', s.home.corners, s.away.corners)}
    ${statRow('Impedimentos', s.home.offsides, s.away.offsides)}`;
}

// ---------------------------------------------------------------------------
// Controles
// ---------------------------------------------------------------------------
export function startMatch(state, mode) {
  const info = previewNextMatch(state);
  if (!info) { toast('Não há partida disponível.', 'warn'); return; }
  if (info.day > state.season.day) {
    // avança até o dia
    let guard = 0;
    while (state.season.day < info.day && guard++ < 300) {
      const r = advanceDay(state);
      if (r.pendingMatch) break;
      if (r.ended) break;
    }
  }
  const today = userMatchesOn(state, state.season.day).filter((x) => !x.fixture.played)[0] || info;
  const match = createUsersMatch(state, today);
  App.liveMatch = {
    match,
    mode,
    info: today,
    paused: mode === 'quick',
    speed: 2,
    timer: null,
    recorded: false,
    compLabel: today.kind === 'cup' ? (today.cupName || 'Copa') : 'Liga Nacional',
  };

  if (mode === 'quick') {
    playFullMatch(state, match);
    updateLiveDOM();
    toast('Simulação concluída. Confira o resultado.', 'success');
  } else {
    scheduleTick();
  }
  navigate('matches');
}

function scheduleTick() {
  const lm = App.liveMatch;
  if (!lm || lm.match.status !== 'live') return;
  timers.clearInterval(lm.timer);
  lm.timer = timers.setInterval(() => {
    if (!App.liveMatch || App.liveMatch.paused || App.liveMatch.match.status !== 'live') return;
    const state = App.state;
    const steps = App.liveMatch.speed;
    for (let i = 0; i < steps && App.liveMatch.match.status === 'live'; i++) {
      stepMinute(state, App.liveMatch.match);
    }
    updateLiveDOM();
    if (App.liveMatch && App.liveMatch.match.status === 'finished') {
      timers.clearInterval(App.liveMatch.timer);
      updateLiveDOM();
      toast('Fim de jogo!', 'success');
    }
  }, 420);
}

/** Atualiza apenas os elementos dinâmicos (sem re-render completo). */
function updateLiveDOM() {
  const lm = App.liveMatch;
  if (!lm) return;
  const m = lm.match;
  const score = document.getElementById('liveScore');
  if (!score) return;
  score.textContent = `${m.score[0]} - ${m.score[1]}`;
  const clock = document.getElementById('liveClock');
  if (clock) clock.textContent = m.status === 'finished' ? 'Fim de jogo' : `${m.minute}'`;
  const comm = document.getElementById('liveComm');
  if (comm) comm.innerHTML = m.events.slice().reverse().slice(0, 40).map((e) => commLine(e)).join('');
  const stats = document.getElementById('liveStats');
  if (stats) stats.innerHTML = statsHTML(m);
  const poss = document.getElementById('livePoss');
  if (poss) poss.textContent = `Posse: ${m.possession}% / ${100 - m.possession}%`;
  const controls = document.getElementById('liveControls');
  if (controls && m.status === 'finished' && !lm.recorded) {
    controls.innerHTML = `<button class="btn btn--gold btn--lg" data-act="finish-match">Encerrar e registrar resultado</button>`;
  }
  drawVisual();
}

// ---------------------------------------------------------------------------
// Modo visual (canvas)
// ---------------------------------------------------------------------------
let rafId = null;

function drawVisual() {
  const lm = App.liveMatch;
  const canvas = document.getElementById('matchCanvas');
  if (!lm || !canvas) { if (rafId) { cancelAnimationFrame(rafId); rafId = null; } return; }
  const ctx = canvas.getContext ? canvas.getContext('2d') : null;
  if (!ctx) return;
  const m = lm.match;
  const W = canvas.width, H = canvas.height;
  const v = m.visual;

  // gramado
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#166035' : '#14532d';
    ctx.fillRect((W / 10) * i, 0, W / 10, H);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, W - 28, H - 28);
  ctx.beginPath(); ctx.moveTo(W / 2, 14); ctx.lineTo(W / 2, H - 14); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 70, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(14, H / 2 - 110, 110, 220);
  ctx.strokeRect(W - 124, H / 2 - 110, 110, 220);

  // posiciona jogadores: formação do usuário (bottom → top) e IA
  const placeTeam = (lineup, formationKey, isHomeTeam, color1, color2) => {
    const formation = FORMATIONS[formationKey] || FORMATIONS['4-3-3'];
    const slots = formation.slots;
    let i = 0;
    for (const slot of slots) {
      const pid = lineup[slot.id];
      if (!pid) continue;
      const baseX = slot.x / 100, baseY = slot.y / 100;
      // y invertido para time da casa (ataca para cima)
      const x = isHomeTeam ? baseX : 1 - baseX;
      const y = isHomeTeam ? 1 - baseY : baseY;
      const wob = Math.sin((m.minute * 0.6 + i * 1.7)) * 0.02;
      const px = clamp(x + wob + (v.ballX / 100 - 0.5) * 0.1, 0.04, 0.96) * W;
      const py = clamp(y + Math.cos(m.minute * 0.5 + i) * 0.015, 0.05, 0.95) * H;
      ctx.beginPath();
      ctx.arc(px, py, 11, 0, Math.PI * 2);
      ctx.fillStyle = color1;
      ctx.fill();
      ctx.strokeStyle = color2;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      i++;
    }
  };

  const homeLineup = m.lineupHome, awayLineup = m.lineupAway;
  placeTeam(homeLineup, m.tacHome.formation, true, '#d4af37', '#0b1124');
  placeTeam(awayLineup, m.tacAway.formation, false, '#4d8dff', '#050a18');

  // bola
  const bx = (v.ballX / 100) * W;
  const by = (v.ballY / 100) * H;
  ctx.beginPath();
  ctx.arc(bx, by, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  ctx.stroke();

  // placar flutuante
  ctx.fillStyle = 'rgba(5,10,24,0.85)';
  ctx.fillRect(W / 2 - 90, 8, 180, 40);
  ctx.fillStyle = '#d4af37';
  ctx.font = 'bold 22px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${m.score[0]} - ${m.score[1]}  ·  ${m.minute}'`, W / 2, 36);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '13px Segoe UI, sans-serif';
  ctx.fillText(v.phase || '', W / 2, 62);

  rafId = requestAnimationFrame(drawVisual);
}

// ---------------------------------------------------------------------------
// Substituições
// ---------------------------------------------------------------------------
function openSubsModal() {
  const lm = App.liveMatch;
  if (!lm) return;
  const state = App.state;
  const m = lm.match;
  const side = lm.info.fixture.home === state.career.clubId ? 'home' : 'away';
  const lineup = side === 'home' ? m.lineupHome : m.lineupAway;
  const bench = side === 'home' ? m.benchHome : m.benchAway;
  const used = m.subs[side].filter((s) => !s.red).length;

  openModal(`
    <div class="modal-title">Substituições</div>
    <div class="modal-sub">Máximo 5 · utilizadas: ${used} · lado: ${side === 'home' ? escapeHTML(m.teamH.short) : escapeHTML(m.teamA.short)}</div>
    <div class="form-control"><label>Sai</label>
      <select id="subOut">${Object.values(lineup).map((pid) => {
        const p = state.players[pid];
        return p ? `<option value="${attr(pid)}">${escapeHTML(p.name)} (${p.position} · ${m.ratings[pid]?.toFixed(1) || '6.4'})</option>` : '';
      }).join('')}</select>
    </div>
    <div class="form-control"><label>Entra</label>
      <select id="subIn">${bench.map((pid) => {
        const p = state.players[pid];
        return p && !p.injury ? `<option value="${attr(pid)}">${escapeHTML(p.name)} (${p.position} · OVR ${p.overall})</option>` : '';
      }).join('')}</select>
    </div>
    <div class="row" style="margin-top:14px">
      <button class="btn btn--gold" data-act="confirm-sub" data-side="${side}">Confirmar substituição</button>
      <button class="btn btn--ghost" data-act="close-modal">Cancelar</button>
    </div>
  `, { wide: false });
}

/** Finaliza e registra o resultado. */
function finishLiveMatch() {
  const lm = App.liveMatch;
  if (!lm || lm.recorded) return;
  const state = App.state;
  try {
    recordUsersResult(state, lm.info, lm.match);
    lm.recorded = true;
  } catch (err) {
    console.error(err);
    toast(err.message, 'error');
    return;
  }
  if (lm.timer) timers.clearInterval(lm.timer);
  const m = lm.match;
  const res = matchResultLine(m);
  const userGoalsIdx = lm.info.fixture.home === state.career.clubId ? 0 : 1;
  const oppGoalsIdx = userGoalsIdx === 0 ? 1 : 0;
  const verdict = m.score[userGoalsIdx] > m.score[oppGoalsIdx] ? 'Vitória! 🎉' : m.score[userGoalsIdx] === m.score[oppGoalsIdx] ? 'Empate.' : 'Derrota.';
  App.liveMatch = null;
  navigate('overview');
  toast(`${verdict} ${res}`, m.score[userGoalsIdx] > m.score[oppGoalsIdx] ? 'success' : m.score[userGoalsIdx] === m.score[oppGoalsIdx] ? 'info' : 'error', 5000);
}

export { openSubsModal, finishLiveMatch, scheduleTick, updateLiveDOM };
