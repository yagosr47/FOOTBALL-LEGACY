// js/screens.js — Telas: Visão geral, Elenco, Táticas, Calendário
import { App, registerScreen, bar, sparkline, navigate, openModal, closeModal, toast } from './app.js';
import { escapeHTML, attr, formatMoney, formatDate, dayOfWeek, clamp, round1 } from './utils.js';
import { crestSVG } from './clubManager.js';
import { renderCard, renderMiniCard, rarityName, positionShort } from './playerCards.js';
import { portraitSrc, portraitObjectStyle, portraitZoom, searchPortrait, portraitPath } from './portraits.js';
import { FORMATIONS, autoLineup, validateLineup, tacticsPitchSVG, MENTALITIES, PRESSINGS, LINES, TEMPOS, PASSING, TRANSITIONS, INSTRUCTIONS, positionFit, slotScore, changeFormation, trainFamiliarity } from './tactics.js';
import { squadOf, freeAgents, marketValue, refreshDerived, avgRating } from './players.js';
import { standingsFor, topScorers } from './competitions.js';
import { previewNextMatch, advanceDay, createUsersMatch, recordUsersResult, overviewModel, isSuspended } from './seasonEngine.js';
import { renewContract, loanOut, respondToOffer, makeOffer, askingPrice, shortlist, toggleShortlist, MAX_SQUAD, MIN_SQUAD } from './transfers.js';
import { setTrainingFocus, TRAINING_TYPES } from './training.js';
import { playFullMatch, applySubstitution } from './matchEngine.js';
import { unreadCount, markAllRead, newsDate } from './news.js';

export function myClub(state) { return state.clubs[state.career.clubId]; }

function phaseLabel(phase) {
  return { preseason: 'Pré-temporada', winter: 'Janela de inverno', regular: 'Temporada regular', end: 'Encerramento' }[phase] || phase;
}

// ===========================================================================
// 1. VISÃO GERAL
// ===========================================================================
registerScreen('overview', (state) => {
  const ov = overviewModel(state);
  const club = ov.club;
  const recent = state.season.results.slice(-6).reverse();
  const form = state.season.results.slice(-10).map((r) => (r.result === 'V' ? 3 : r.result === 'E' ? 1 : 0));
  const ledger = (state.ledger[club.id] || []).slice(0, 8);
  const balanceHist = (state.ledger[club.id] || []).slice(0, 20).map((e) => e.amount).reverse();
  const squad = squadOf(state, club.id);

  return `
<div class="hero">
  <div class="hero__crest">${crestSVG(club)}</div>
  <div>
    <div class="hero__name">${escapeHTML(club.name)}</div>
    <div class="hero__meta">
      <span>Treinador: <b>${escapeHTML(ov.manager)}</b></span>
      <span>Temporada <b>${ov.season}</b> · ${phaseLabel(ov.phase)}</span>
      <span>Divisão <b>${ov.division}ª</b></span>
      <span>${escapeHTML(ov.date)} (${dayOfWeek(state.season.day)})</span>
    </div>
    <div class="hero__meta" style="margin-top:8px">
      <span>${state.season.windowOpen ? '🟢 Janela de transferências <b>aberta</b>' : '⚪ Janela <b>fechada</b>'}</span>
      <span>Torcida <b>${ov.fans}%</b></span>
      <span>Diretoria <b>${ov.board}%</b></span>
    </div>
  </div>
  <div class="hero__right">
    <div class="hero__pos">${ov.position}<small>º</small></div>
    <div class="tiny muted">${ov.points} pontos · Divisão ${ov.division}</div>
    <div class="result-chips" style="justify-content:flex-end;margin-top:6px">
      ${recent.slice(0, 5).map((r) => `<span class="chip chip--${r.result}" title="${escapeHTML(r.opponent)} ${r.score}">${r.result}</span>`).join('') || '<span class="tiny muted">Sem jogos</span>'}
    </div>
  </div>
</div>

<div class="kpi">
  <div class="kpi__card"><div class="kpi__label">Saldo financeiro</div><div class="kpi__value ${club.budget < 0 ? 'red' : 'gold'}">${formatMoney(club.budget)}</div><div class="kpi__sub">Crédito: ${formatMoney(club.credit || 0)}</div></div>
  <div class="kpi__card"><div class="kpi__label">Moral da equipe</div><div class="kpi__value">${ov.morale}</div><div class="bar ${ov.morale > 60 ? 'bar--green' : ov.morale < 40 ? 'bar--red' : ''}"><div class="bar__fill" style="width:${ov.morale}%"></div></div></div>
  <div class="kpi__card"><div class="kpi__label">Elenco</div><div class="kpi__value">${squad.length}</div><div class="kpi__sub">jogadores · folha ${formatMoney(club.wageSpend || 0)}/sem</div></div>
  <div class="kpi__card"><div class="kpi__label">Prestígio</div><div class="kpi__value">${club.reputation}</div><div class="kpi__sub">Nac. ${club.reputationNat} · Int. ${club.reputationInt}</div></div>
  <div class="kpi__card"><div class="kpi__label">Forma (10 jogos)</div><div class="kpi__value">${form.length ? (form.reduce((a, b) => a + b, 0) / form.length).toFixed(1) : '—'}</div>${sparkline(form.length > 1 ? form : [1, 1])}</div>
  <div class="kpi__card"><div class="kpi__label">Moedas (cartas)</div><div class="kpi__value gold">${state.cards.coins}</div><div class="kpi__sub">${Object.keys(state.cards.owned).length} cartas na coleção</div></div>
</div>

${ov.nextMatch ? `
<div class="match-banner">
  <div class="match-banner__teams">
    <span>${escapeHTML(myClub(state).name)}</span>
    <span class="match-banner__vs">VS</span>
    <span>${escapeHTML(ov.nextMatch.opponent.name)}</span>
  </div>
  <div class="match-banner__info">
    ${ov.nextMatch.home ? '🏠 Em casa' : '✈️ Fora'} · ${ov.nextMatch.comp === 'cup' ? 'Copa' : 'Liga'} · ${formatDate(ov.nextMatch.day)}
  </div>
  <div class="row">
    <button class="btn btn--gold" data-act="nav" data-screen="matches">Ir para a partida</button>
    <button class="btn" data-act="advance-to-match">Avançar até o jogo</button>
  </div>
</div>` : `
<div class="match-banner">
  <div class="match-banner__info">Nenhuma partida marcada para hoje. Avance o calendário.</div>
  <div class="row">
    <button class="btn" data-act="advance-day">Avançar 1 dia</button>
    <button class="btn btn--gold" data-act="advance-to-match">Avançar até o próximo jogo</button>
  </div>
</div>`}

<div class="grid grid--2">
  <div class="panel">
    <div class="panel__title">Objetivos da diretoria <small>Avaliação: ${ov.board}%</small></div>
    ${(club.board.objectives || []).map((o) => `
      <div class="stat-line"><span>${escapeHTML(o.text)}</span><b>${objectiveProgress(state, o)}</b></div>
    `).join('')}
    <div style="margin-top:8px">${bar(ov.board, 100, ov.board > 55 ? 'bar--green' : ov.board < 35 ? 'bar--red' : '')}</div>
  </div>
  <div class="panel">
    <div class="panel__title">Últimos resultados</div>
    ${recent.length ? recent.map((r) => `
      <div class="stat-line">
        <span><span class="chip chip--${r.result}">${r.result}</span> ${r.home ? 'x' : 'vs'} ${escapeHTML(r.opponent)} <span class="tiny muted">${r.comp}</span></span>
        <b>${r.gf}-${r.ga}</b>
      </div>`).join('') : '<div class="muted tiny">A temporada ainda não começou.</div>'}
  </div>
  <div class="panel">
    <div class="panel__title">Notícias do clube <button class="btn btn--ghost btn--sm" data-act="open-news">Ver todas (${unreadCount(state)})</button></div>
    ${state.news.slice(0, 5).map((n) => newsItemHTML(state, n)).join('') || '<div class="muted tiny">Sem notícias.</div>'}
  </div>
  <div class="panel">
    <div class="panel__title">Fluxo de caixa recente</div>
    ${balanceHist.length ? sparkline(balanceHist, { color: '#4d8dff' }) : ''}
    ${ledger.map((e) => `
      <div class="stat-line"><span>${escapeHTML(e.label)} <span class="tiny muted">${formatDate(e.day)}</span></span>
      <b class="${e.amount >= 0 ? 'green' : 'red'}">${e.amount >= 0 ? '+' : ''}${formatMoney(e.amount)}</b></div>`).join('') || '<div class="muted tiny">Sem movimentações.</div>'}
  </div>
</div>`;
});

function objectiveProgress(state, o) {
  const club = myClub(state);
  const table = standingsFor(state, state.season.leagueId);
  const pos = table.find((r) => r.clubId === club.id)?.pos;
  switch (o.type) {
    case 'position': return pos ? `${pos}º de ${o.value}º alvo` : '—';
    case 'promotion': return pos ? `${pos}º (top 2 = acesso)` : '—';
    case 'cupRound': return `Progresso: ${state.competitions._cupRound || 'em andamento'}`;
    case 'youthPromotions': return `${club.board.youthPromotions || 0}/${o.value}`;
    case 'wageRatio': return `${Math.round(((club.wageSpend || 0) / Math.max(1, club.wageBudget || 1)) * 100)}% da folha`;
    default: return '—';
  }
}

function newsItemHTML(state, n) {
  return `
<div class="news-item ${n.read ? '' : 'news-item--unread'}" data-act="read-news" data-id="${attr(n.id)}">
  <span class="news-item__cat" data-cat="${attr(n.category)}">${escapeHTML(n.category)}</span>
  <div class="news-item__body">
    <div class="news-item__title">${escapeHTML(n.title)}</div>
    <div class="news-item__text">${escapeHTML(n.text)}</div>
    <div class="news-item__date">${formatDate(n.day)} · Temporada ${n.season}</div>
  </div>
</div>`;
}

// ===========================================================================
// 2. ELENCO
// ===========================================================================
registerScreen('squad', (state) => {
  const club = myClub(state);
  const tab = App.uiTab?.squad || 'prof';
  const squad = squadOf(state, club.id);
  const sort = App.uiSort?.squad || 'overall';
  const filter = App.uiFilter?.squad || 'all';
  const query = (App.uiQuery?.squad || '').toLowerCase();

  let list = squad.slice();
  if (filter !== 'all') list = list.filter((p) => groupOf(p.position) === filter);
  if (query) list = list.filter((p) => p.name.toLowerCase().includes(query));
  list.sort((a, b) => {
    if (sort === 'overall') return b.overall - a.overall;
    if (sort === 'age') return a.age - b.age;
    if (sort === 'value') return b.value - a.value;
    if (sort === 'form') return b.form - a.form;
    if (sort === 'position') return a.position.localeCompare(b.position);
    return a.lastName.localeCompare(b.lastName);
  });

  const others = tab === 'livres'
    ? freeAgents(state).filter((p) => !query || p.name.toLowerCase().includes(query)).sort((a, b) => b.overall - a.overall).slice(0, 60)
    : tab === 'obs'
      ? shortlist(state).sort((a, b) => b.overall - a.overall)
      : [];

  const expiring = squad.filter((p) => p.contract.years <= 1);

  return `
<div class="tabs">
  <button class="tab ${tab === 'prof' ? 'active' : ''}" data-act="tab" data-group="squad" data-tab="prof">Profissionais (${squad.length})</button>
  <button class="tab ${tab === 'livres' ? 'active' : ''}" data-act="tab" data-group="squad" data-tab="livres">Livres no mercado</button>
  <button class="tab ${tab === 'obs' ? 'active' : ''}" data-act="tab" data-group="squad" data-tab="obs">Observados (${shortlist(state).length})</button>
</div>

<div class="panel">
  <div class="panel__title">
    ${tab === 'prof' ? 'Elenco profissional' : tab === 'livres' ? 'Jogadores sem clube' : 'Lista de observação'}
    <div class="row">
      <input type="search" placeholder="Buscar jogador…" value="${attr(App.uiQuery?.squad || '')}" data-change="squad-search" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:7px 10px;font-size:13px;width:170px" />
      ${tab === 'prof' ? `
      <select data-change="squad-sort" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:7px 9px;font-size:13px">
        <option value="overall" ${sort === 'overall' ? 'selected' : ''}>Overall</option>
        <option value="age" ${sort === 'age' ? 'selected' : ''}>Idade</option>
        <option value="value" ${sort === 'value' ? 'selected' : ''}>Valor</option>
        <option value="form" ${sort === 'form' ? 'selected' : ''}>Forma</option>
        <option value="position" ${sort === 'position' ? 'selected' : ''}>Posição</option>
        <option value="name" ${sort === 'name' ? 'selected' : ''}>Nome</option>
      </select>
      <select data-change="squad-filter" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:7px 9px;font-size:13px">
        <option value="all" ${filter === 'all' ? 'selected' : ''}>Todas linhas</option>
        <option value="GK" ${filter === 'GK' ? 'selected' : ''}>Goleiros</option>
        <option value="DF" ${filter === 'DF' ? 'selected' : ''}>Defensores</option>
        <option value="MF" ${filter === 'MF' ? 'selected' : ''}>Meio-campistas</option>
        <option value="FW" ${filter === 'FW' ? 'selected' : ''}>Atacantes</option>
      </select>` : ''}
    </div>
  </div>

  ${tab === 'prof' && expiring.length ? `<div class="tiny" style="color:var(--orange);margin-bottom:10px">⚠ ${expiring.length} contrato(s) expirando ao fim da temporada: ${expiring.slice(0, 4).map((p) => escapeHTML(p.lastName)).join(', ')}${expiring.length > 4 ? '…' : ''}</div>` : ''}

  ${tab === 'prof' ? squadCardsHTML(state, list) : `
  <div class="squad-list">
    ${others.map((p) => renderMiniCard(p, p.clubId ? state.clubs[p.clubId] : null, { clickable: true })).join('')
      || '<div class="muted">Nenhum jogador encontrado.</div>'}
  </div>`}
</div>`;
});

function groupOf(pos) {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB'].includes(pos)) return 'DF';
  if (['DM', 'CM', 'AM'].includes(pos)) return 'MF';
  return 'FW';
}

// Cartas embutidas no elenco: cartas completas agrupadas por setor do time.
const SQUAD_SECTORS = [
  ['GK', '🧤 Goleiros'],
  ['DF', '🛡️ Defesa'],
  ['MF', '🎯 Meio-campo'],
  ['FW', '⚽ Ataque'],
];

function squadCardsHTML(state, list) {
  if (!list.length) return '<div class="muted">Nenhum jogador encontrado.</div>';
  return SQUAD_SECTORS.map(([gid, label]) => {
    const players = list.filter((p) => groupOf(p.position) === gid);
    if (!players.length) return '';
    return `
    <div class="squad-sector">
      <div class="squad-sector__title">${label} <span>${players.length} ${players.length === 1 ? 'jogador' : 'jogadores'}</span></div>
      <div class="card-grid squad-cards">
        ${players.map((p) => `
        <div class="squad-card-wrap">
          ${renderCard(p, p.clubId ? state.clubs[p.clubId] : null, { clickable: true, size: 'sm' })}
          ${isSuspended(state, p.id) ? '<span class="pill pill--warn squad-card-wrap__badge">Suspenso</span>' : ''}
          ${p.injury ? `<span class="pill pill--danger squad-card-wrap__badge">Lesionado · ${p.injury.days}d</span>` : ''}
        </div>`).join('')}
      </div>
    </div>`;
  }).join('');
}

// ===========================================================================
// 3. TÁTICAS
// ===========================================================================
registerScreen('tactics', (state) => {
  const club = myClub(state);
  const tac = state.tactics[club.id];
  if (!tac) return '<div class="panel">Táticas não configuradas.</div>';
  const errors = validateLineup(state, tac);
  const squad = squadOf(state, club.id);

  return `
<div class="tactics-layout">
  <div class="panel panel--gold">
    <div class="panel__title">Escalação — ${escapeHTML(club.name)}
      <div class="row">
        <button class="btn btn--gold btn--sm" data-act="auto-lineup">Auto escalar</button>
        <button class="btn btn--sm" data-act="train-tactic">Treinar entrosamento</button>
      </div>
    </div>
    <div class="form-row">
      <div class="form-control">
        <label>Formação</label>
        <select data-change="formation">
          ${Object.keys(FORMATIONS).map((f) => `<option value="${f}" ${tac.formation === f ? 'selected' : ''}>${f}</option>`).join('')}
        </select>
      </div>
      <div class="form-control">
        <label>Entrosamento</label>
        <div style="padding-top:8px">${bar(tac.familiarity || 60, 100)}<div class="tiny muted" style="margin-top:4px">${Math.round(tac.familiarity || 60)}% de entrosamento com a tática</div></div>
      </div>
    </div>
    <div class="form-row">
      <div class="form-control"><label>Mentalidade</label>
        <select data-change="tac-mentality">${MENTALITIES.map((m) => `<option ${tac.mentality === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="form-control"><label>Pressão</label>
        <select data-change="tac-pressing">${PRESSINGS.map((m) => `<option ${tac.pressing === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="form-control"><label>Linha defensiva</label>
        <select data-change="tac-line">${LINES.map((m) => `<option ${tac.line === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="form-control"><label>Velocidade de construção</label>
        <select data-change="tac-tempo">${TEMPOS.map((m) => `<option ${tac.tempo === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="form-control"><label>Estilo de passe</label>
        <select data-change="tac-passing">${PASSING.map((m) => `<option ${tac.passing === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      <div class="form-control"><label>Transição</label>
        <select data-change="tac-transition">${TRANSITIONS.map((m) => `<option ${tac.transition === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
    </div>
    ${errors.length ? `<div class="tiny red" style="margin-bottom:8px">⚠ ${errors.map(escapeHTML).join(' · ')}</div>` : '<div class="tiny green" style="margin-bottom:8px">✓ Escalação válida</div>'}
    <div class="pitch-holder">${tacticsPitchSVG(state, tac)}</div>
    <div class="tiny muted center" style="margin-top:6px">Toque em uma posição para trocar o jogador</div>
  </div>

  <div>
    <div class="panel">
      <div class="panel__title">Titulares e banco</div>
      <div class="squad-list">
        ${Object.entries(tac.players).map(([slot, pid]) => {
          const p = state.players[pid];
          if (!p) return '';
          const slotDef = FORMATIONS[tac.formation].slots.find((s) => s.id === slot);
          const fit = slotDef ? positionFit(p, slotDef.pos) : 1;
          return `
          <div class="mini-card" data-act="pick-slot" data-slot="${attr(slot)}">
            <img class="mini-card__img" src="${attr(portraitSrc(p, club))}" alt="" style="${portraitObjectStyle(p)}" />
            <div class="mini-card__info">
              <div class="mini-card__top"><b>${p.overall}</b> <span>${escapeHTML(positionShort(p.position))}</span> ${slotDef && slotDef.pos !== p.position ? `<span class="pill pill--warn">${slotDef.pos}</span>` : ''} ${fit < 0.9 ? '<span class="pill pill--danger">fora</span>' : ''}</div>
              <div class="mini-card__name">${escapeHTML(p.name)}</div>
              <div class="mini-card__sub">${slotDef ? slotDef.pos : slot} · For ${Math.round(p.fitness)}% · Fm ${Math.round(p.form)}</div>
            </div>
          </div>`;
        }).join('')}
      </div>
      <div class="panel__title" style="margin-top:14px">Banco de reservas</div>
      <div class="squad-list">
        ${(tac.bench || []).map((pid) => {
          const p = state.players[pid];
          if (!p) return '';
          return `<div class="mini-card" data-act="open-player" data-player="${attr(p.id)}">
            <img class="mini-card__img" src="${attr(portraitSrc(p, club))}" alt="" style="${portraitObjectStyle(p)}" />
            <div class="mini-card__info">
              <div class="mini-card__top"><b>${p.overall}</b> <span>${escapeHTML(positionShort(p.position))}</span></div>
              <div class="mini-card__name">${escapeHTML(p.name)}</div>
              <div class="mini-card__sub">Reserva · For ${Math.round(p.fitness)}%</div>
            </div>
          </div>`;
        }).join('') || '<div class="muted tiny">Banco vazio — use "Auto escalar".</div>'}
      </div>
    </div>

    <div class="panel">
      <div class="panel__title">Instruções individuais</div>
      <div class="table-wrap">
        <table class="data">
          <thead><tr><th>Jogador</th><th>Instrução</th></tr></thead>
          <tbody>
            ${squad.slice().sort((a, b) => b.overall - a.overall).map((p) => `
              <tr>
                <td><b>${p.overall}</b> ${escapeHTML(p.name)} <span class="tiny muted">${p.position}</span></td>
                <td>
                  <select data-change="instruction" data-player="${attr(p.id)}" style="background:var(--navy-850);border:1px solid var(--line);color:#fff;border-radius:7px;padding:5px 7px;font-size:12.5px">
                    ${INSTRUCTIONS.map((i) => `<option value="${i}" ${(tac.individual?.[p.id] || 'Nenhum') === i ? 'selected' : ''}>${i}</option>`).join('')}
                  </select>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>
</div>`;
});

// ===========================================================================
// 4. CALENDÁRIO
// ===========================================================================
registerScreen('calendar', (state) => {
  const userId = state.career.clubId;
  const s = state.season;
  const fixtures = [];
  for (const arr of Object.values(state.competitions.fixtures)) {
    for (const f of arr) if (f.home === userId || f.away === userId) fixtures.push({ kind: 'league', f, day: f.day });
  }
  const cups = [...Object.values(state.competitions.cups), ...(state.competitions.continentals ? Object.values(state.competitions.continentals) : [])];
  for (const cup of cups) {
    for (const round of cup.rounds) {
      for (const tie of round.matches) {
        if (tie.home === userId || tie.away === userId) fixtures.push({ kind: 'cup', f: tie, day: tie.day, cup });
      }
    }
  }
  fixtures.sort((a, b) => a.day - b.day);

  const today = state.season.day;
  const upcoming = fixtures.filter((x) => !x.f.played && x.day >= today - 1).slice(0, 8);
  const played = fixtures.filter((x) => x.f.played).sort((a, b) => b.day - a.day).slice(0, 14);

  return `
<div class="panel panel--gold">
  <div class="panel__title">Calendário — Temporada ${s.year}
    <div class="row">
      <span class="pill ${s.windowOpen ? 'pill--ok' : ''}">${s.windowOpen ? 'Janela ABERTA' : 'Janela fechada'}</span>
      <span class="pill">${phaseLabel2(s.phase)}</span>
      <span class="pill pill--gold">${formatDate(today)}</span>
    </div>
  </div>
  <div class="row" style="margin-bottom:12px">
    <button class="btn" data-act="advance-day">▶ Avançar 1 dia</button>
    <button class="btn btn--gold" data-act="advance-to-match">⏭ Avançar até o próximo jogo</button>
    <button class="btn btn--ghost" data-act="advance-vacation">🏖️ Férias (até o fim da temporada)</button>
  </div>

  <div class="grid grid--2">
    <div>
      <div class="panel__title">Próximos jogos</div>
      ${upcoming.map((x) => calRow(state, x, userId)).join('') || '<div class="muted tiny">Sem jogos futuros.</div>'}
    </div>
    <div>
      <div class="panel__title">Resultados</div>
      ${played.map((x) => calRow(state, x, userId)).join('') || '<div class="muted tiny">Nenhum jogo disputado.</div>'}
    </div>
  </div>
</div>`;
});

function phaseLabel2(p) {
  return { preseason: 'Pré-temporada', winter: 'Inverno', regular: 'Regular', end: 'Fim' }[p] || p;
}

function calRow(state, x, userId) {
  const f = x.f;
  const home = f.home === userId;
  const opp = state.clubs[home ? f.away : f.home];
  const gf = f.played ? (home ? f.score[0] : f.score[1]) : null;
  const ga = f.played ? (home ? f.score[1] : f.score[0]) : null;
  const res = !f.played ? '' : gf > ga ? 'V' : gf === ga ? 'E' : 'D';
  const pens = f.pens ? ` (${f.pens[0]}-${f.pens[1]} p)` : '';
  return `
<div class="stat-line" style="border-bottom:1px solid var(--line);padding:8px 2px">
  <span>
    ${f.played ? `<span class="chip chip--${res}">${res}</span>` : `<span class="pill">${formatDate(f.day)}</span>`}
    ${home ? '🏠' : '✈️'} <b>${escapeHTML(opp.name)}</b>
    <span class="tiny muted">${x.kind === 'cup' ? escapeHTML(x.cup?.name || 'Copa') : 'Liga'}${f.played ? ` · ${f.score[0]}-${f.score[1]}${pens}` : ''}</span>
  </span>
  ${f.played ? `<b>${gf}-${ga}</b>` : `<button class="btn btn--sm btn--gold" data-act="nav" data-screen="matches">Jogar</button>`}
</div>`;
}

export { newsItemHTML, phaseLabel };
