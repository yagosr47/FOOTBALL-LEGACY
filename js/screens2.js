// js/screens2.js — Telas: Competições, Mercado, Base, Finanças, Diretoria, História, Cartas, Estatísticas
import { App, registerScreen, bar, sparkline, openModal, closeModal, toast, navigate } from './app.js';
import { escapeHTML, attr, formatMoney, formatMoneyFull, formatDate, clamp } from './utils.js';
import { crestSVG } from './clubManager.js';
import { renderCard, renderMiniCard, rarityName, RARITIES } from './playerCards.js';
import { portraitSrc, portraitObjectStyle } from './portraits.js';
import { standingsFor, topScorers, topAssists, winnerOfTie } from './competitions.js';
import { squadOf, marketValue, refreshDerived } from './players.js';
import { askingPrice, respondToOffer, renewContract, loanOut, recallLoan, sellToAI, shortlist, toggleShortlist, MAX_SQUAD, MIN_SQUAD, windowOpen } from './transfers.js';
import { hireStaff, fireStaff, STAFF_ROLES, staffSummary } from './staff.js';
import { hireScout, fireScout, promoteYouth, releaseYouth, scoutCandidates } from './youthAcademy.js';
import { clubFinanceView, wageHealth, adjustBudget } from './finances.js';
import { PACK_TYPES, openPack, ownedCards, collectionProgress } from './market.js';
import { ACHIEVEMENTS, achievementState } from './achievements.js';
import { myClub, newsItemHTML } from './screens.js';

// ===========================================================================
// 6. COMPETIÇÕES
// ===========================================================================
registerScreen('competitions', (state) => {
  const tab = App.uiTab?.comp || 'lg1';
  const s = state.season;
  const cups = state.competitions.cups;
  const conts = state.competitions.continentals || {};

  const tabs = [
    ['lg1', 'Liga Divisão 1'], ['lg2', 'Liga Divisão 2'], ['cup', 'Copa Nacional'],
    ['sc', 'Supercopa'],
  ];
  if (s.continentalId) tabs.push(['cont', 'Continental']);
  tabs.push(['scorers', 'Artilharia']);

  let body = '';
  if (tab === 'lg1' || tab === 'lg2') {
    body = leagueTableHTML(state, tab === 'lg1' ? s.leagueId : s.league2Id);
  } else if (tab === 'cup') {
    body = cupHTML(state, cups[s.cupId]);
  } else if (tab === 'sc') {
    body = cupHTML(state, cups[s.superCupId]);
  } else if (tab === 'cont') {
    body = cupHTML(state, conts[s.continentalId]);
  } else if (tab === 'scorers') {
    body = scorersHTML(state, s.leagueId);
  }

  return `
<div class="tabs">
  ${tabs.map(([id, label]) => `<button class="tab ${tab === id ? 'active' : ''}" data-act="tab" data-group="comp" data-tab="${id}">${label}</button>`).join('')}
</div>
${body}`;
});

function leagueTableHTML(state, leagueId) {
  const league = state.competitions.leagues[leagueId];
  if (!league) return '<div class="panel muted">Competição não encontrada.</div>';
  const table = standingsFor(state, leagueId);
  const userId = state.career.clubId;

  return `
<div class="panel">
  <div class="panel__title">${escapeHTML(league.name)} <small>Temporada ${league.season}</small></div>
  <div class="table-wrap">
    <table class="data">
      <thead>
        <tr><th class="num">#</th><th>Clube</th><th class="num">P</th><th class="num">J</th><th class="num">V</th><th class="num">E</th><th class="num">D</th><th class="num">GP</th><th class="num">GC</th><th class="num">SG</th><th>Forma</th></tr>
      </thead>
      <tbody>
        ${table.map((r) => {
          const c = state.clubs[r.clubId];
          const cls = r.clubId === userId ? 'me' : '';
          const posCls = r.pos <= 3 ? `pos-${r.pos}` : r.pos >= table.length - 1 ? 'pos-drop' : '';
          return `
          <tr class="${cls}">
            <td class="num ${posCls}">${r.pos}</td>
            <td><div class="row" style="gap:8px"><span style="width:22px;height:24px;display:inline-block">${crestSVG(c)}</span> <b class="club-link" data-act="open-club" data-club="${attr(r.clubId)}">${escapeHTML(c.name)}</b></div></td>
            <td class="num"><b>${r.pts}</b></td><td class="num">${r.p}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td>
            <td class="num">${r.gf}</td><td class="num">${r.ga}</td><td class="num">${r.gf - r.ga}</td>
            <td>${(r.form || []).map((f) => `<span class="chip chip--${f}" style="padding:1px 6px;font-size:10px">${f}</span>`).join('')}</td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>
  </div>
  <div class="tiny muted" style="margin-top:8px">Top 3: Copa Continental · 2 últimos: rebaixamento (Divisão 2)</div>
</div>`;
}

function cupHTML(state, cup) {
  if (!cup) return '<div class="panel muted">Competição indisponível nesta temporada.</div>';
  return `
<div class="panel">
  <div class="panel__title">${escapeHTML(cup.name)}</div>
  ${cup.rounds.map((round) => {
    if (!round.matches.length) return `
      <div style="margin-bottom:12px">
        <div class="panel__title" style="color:var(--grey)">${escapeHTML(round.label)} <small>aguardando classificados</small></div>
      </div>`;
    return `
    <div style="margin-bottom:14px">
      <div class="panel__title">${escapeHTML(round.label)} <small>${formatDate(round.matches[0].day)}</small></div>
      ${round.matches.map((m) => {
        const h = state.clubs[m.home], a = state.clubs[m.away];
        if (!h || !a) return '';
        const wh = m.played ? winnerOfTie(state, m) : null;
        const pens = m.pens ? ` <span class="tiny gold">(${m.pens[0]}-${m.pens[1]} p)</span>` : '';
        return `
        <div class="stat-line" style="border-bottom:1px solid var(--line);padding:7px 2px">
          <span class="row" style="gap:8px">
            <b class="${wh === m.home ? 'gold' : m.played ? 'muted' : ''}">${escapeHTML(h.name)}</b>
            <span class="pill">${m.played ? `${m.score[0]}-${m.score[1]}` : 'vs'}</span>
            <b class="${wh === m.away ? 'gold' : m.played ? 'muted' : ''}">${escapeHTML(a.name)}</b>${pens}
          </span>
          ${wh ? `<span class="tiny green">✓ ${escapeHTML(state.clubs[wh]?.short || '')}</span>` : '<span class="tiny muted">—</span>'}
        </div>`;
      }).join('')}
    </div>`;
  }).join('')}
</div>`;
}

function scorersHTML(state, leagueId) {
  const scorers = topScorers(state, leagueId, 20);
  const assists = topAssists(state, leagueId, 10);
  return `
<div class="grid grid--2">
  <div class="panel">
    <div class="panel__title">Artilharia da liga</div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th class="num">#</th><th>Jogador</th><th>Clube</th><th class="num">Gols</th></tr></thead>
      <tbody>
        ${scorers.map((s, i) => `
          <tr class="${s.player.clubId === state.career.clubId ? 'me' : ''}">
            <td class="num">${i + 1}</td>
            <td><b>${escapeHTML(s.player.name)}</b> <span class="tiny muted">${s.player.position}</span></td>
            <td>${escapeHTML(state.clubs[s.player.clubId]?.short || '—')}</td>
            <td class="num"><b>${s.goals}</b></td>
          </tr>`).join('') || '<tr><td colspan="4" class="muted">Sem dados.</td></tr>'}
      </tbody>
    </table></div>
  </div>
  <div class="panel">
    <div class="panel__title">Assistências</div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th class="num">#</th><th>Jogador</th><th class="num">Assists</th></tr></thead>
      <tbody>
        ${assists.map((s, i) => `
          <tr class="${s.player.clubId === state.career.clubId ? 'me' : ''}">
            <td class="num">${i + 1}</td><td><b>${escapeHTML(s.player.name)}</b></td><td class="num"><b>${s.assists}</b></td>
          </tr>`).join('') || '<tr><td colspan="3" class="muted">Sem dados.</td></tr>'}
      </tbody>
    </table></div>
  </div>
</div>`;
}

// ===========================================================================
// 7. MERCADO
// ===========================================================================
registerScreen('market', (state) => {
  const tab = App.uiTab?.market || 'offers';
  const offers = state.pendingOffers || [];
  const tabs = [
    ['offers', `Propostas (${offers.length})`], ['buy', 'Comprar'], ['sell', 'Vender / Contratos'], ['loans', 'Empréstimos'],
  ];
  let body = '';
  if (tab === 'offers') body = offersHTML(state, offers);
  else if (tab === 'buy') body = buyHTML(state);
  else if (tab === 'sell') body = sellHTML(state);
  else if (tab === 'loans') body = loansHTML(state);

  return `
<div class="tabs">${tabs.map(([id, l]) => `<button class="tab ${tab === id ? 'active' : ''}" data-act="tab" data-group="market" data-tab="${id}">${l}</button>`).join('')}</div>
${windowOpen(state) ? '' : '<div class="panel" style="border-color:rgba(255,171,74,.4)"><b class="gold">Janela fechada</b> <span class="muted tiny">Negociações só durante as janelas de transferência.</span></div>'}
${body}`;
});

function offersHTML(state, offers) {
  if (!offers.length) return `<div class="panel muted">Nenhuma proposta no momento. Clubes da IA podem oferecer por seus jogadores durante a janela.</div>`;
  return `<div class="panel"><div class="panel__title">Propostas recebidas</div>
  ${offers.map((o) => {
    const p = state.players[o.playerId];
    const from = state.clubs[o.fromClubId];
    if (!p || !from) return '';
    return `
    <div class="match-banner" style="margin-bottom:10px">
      <div class="match-banner__teams"><span>${escapeHTML(from.name)}</span><span class="match-banner__vs">→</span><span>${escapeHTML(p.name)}</span></div>
      <div class="match-banner__info">Oferta: <b class="gold">${formatMoney(o.fee)}</b> · valor atual ${formatMoney(p.value)} · ${p.contract.years} ano(s) de contrato</div>
      <div class="row">
        <button class="btn btn--gold btn--sm" data-act="offer-accept" data-id="${attr(o.id)}">Aceitar</button>
        <button class="btn btn--sm btn--danger" data-act="offer-refuse" data-id="${attr(o.id)}">Recusar</button>
      </div>
    </div>`;
  }).join('')}</div>`;
}

function buyHTML(state) {
  const q = (App.uiQuery?.buy || '').toLowerCase();
  const minOvr = App.uiFilter?.buyOvr || 0;
  const pos = App.uiFilter?.buyPos || 'all';
  let pool = Object.values(state.players).filter((p) => !p.retired && p.clubId !== state.career.clubId && p.overall >= 50);
  if (q) pool = pool.filter((p) => p.name.toLowerCase().includes(q));
  if (pos !== 'all') pool = pool.filter((p) => groupOfPos(p.position) === pos);
  pool = pool.filter((p) => p.overall >= Number(minOvr));
  pool.sort((a, b) => b.value - a.value);
  const list = pool.slice(0, 40);

  return `
<div class="panel">
  <div class="panel__title">Buscar no mercado global
    <div class="row">
      <input type="search" placeholder="Nome do jogador…" value="${attr(App.uiQuery?.buy || '')}" data-change="buy-search" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:7px 10px;font-size:13px;width:170px" />
      <select data-change="buy-pos" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:7px 9px;font-size:13px">
        <option value="all" ${pos === 'all' ? 'selected' : ''}>Todas</option>
        <option value="GK" ${pos === 'GK' ? 'selected' : ''}>GK</option><option value="DF" ${pos === 'DF' ? 'selected' : ''}>DF</option>
        <option value="MF" ${pos === 'MF' ? 'selected' : ''}>MF</option><option value="FW" ${pos === 'FW' ? 'selected' : ''}>FW</option>
      </select>
      <select data-change="buy-ovr" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:7px 9px;font-size:13px">
        <option value="0" ${minOvr == 0 ? 'selected' : ''}>Qualquer OVR</option>
        <option value="70" ${minOvr == 70 ? 'selected' : ''}>70+</option>
        <option value="75" ${minOvr == 75 ? 'selected' : ''}>75+</option>
        <option value="80" ${minOvr == 80 ? 'selected' : ''}>80+</option>
      </select>
    </div>
  </div>
  <div class="table-wrap"><table class="data">
    <thead><tr><th>Jogador</th><th>Clube</th><th class="num">OVR</th><th class="num">Idade</th><th class="num">Valor</th><th class="num">Pedido</th><th></th></tr></thead>
    <tbody>
      ${list.map((p) => {
        const ask = askingPrice(state, p, state.career.clubId);
        return `
        <tr>
          <td><div class="row" style="gap:8px"><img src="${attr(portraitSrc(p, state.clubs[p.clubId]))}" alt="" style="width:30px;height:36px;object-fit:cover;object-position:center top;border-radius:5px" /><b>${escapeHTML(p.name)}</b> <span class="tiny muted">${p.position}</span></div></td>
          <td>${escapeHTML(state.clubs[p.clubId]?.short || 'Livre')}</td>
          <td class="num"><b>${p.overall}</b></td><td class="num">${p.age}</td>
          <td class="num">${formatMoney(p.value)}</td><td class="num gold"><b>${formatMoney(ask)}</b></td>
          <td><button class="btn btn--sm btn--gold" data-act="buy-offer" data-player="${attr(p.id)}" ${windowOpen(state) ? '' : 'disabled'}>Proposta</button>
              <button class="btn btn--sm btn--ghost" data-act="toggle-shortlist" data-player="${attr(p.id)}" title="Observar">👁</button></td>
        </tr>`;
      }).join('') || '<tr><td colspan="7" class="muted">Nada encontrado.</td></tr>'}
    </tbody>
  </table></div>
  <div class="tiny muted" style="margin-top:8px">Mostrando ${list.length} de ${pool.length} · valores sujeitos à negociação</div>
</div>`;
}

function groupOfPos(pos) {
  if (pos === 'GK') return 'GK';
  if (['CB', 'LB', 'RB'].includes(pos)) return 'DF';
  if (['DM', 'CM', 'AM'].includes(pos)) return 'MF';
  return 'FW';
}

function sellHTML(state) {
  const club = myClub(state);
  const squad = squadOf(state, club.id).slice().sort((a, b) => b.value - a.value);
  const health = wageHealth(state, club.id);
  return `
<div class="grid grid--2">
  <div class="panel">
    <div class="panel__title">Seu elenco para negociação <small>Caixa: ${formatMoney(club.budget)}</small></div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Jogador</th><th class="num">OVR</th><th class="num">Valor</th><th class="num">Contrato</th><th></th></tr></thead>
      <tbody>
        ${squad.map((p) => `
          <tr>
            <td><b>${escapeHTML(p.name)}</b> <span class="tiny muted">${p.position} · ${p.age}a</span></td>
            <td class="num">${p.overall}</td><td class="num">${formatMoney(p.value)}</td>
            <td class="num">${p.contract.years}a <span class="tiny ${p.contract.years <= 1 ? 'red' : 'muted'}">${p.wage ? formatMoney(p.wage) + '/sem' : ''}</span></td>
            <td>
              <button class="btn btn--sm" data-act="sell-player" data-player="${attr(p.id)}" ${windowOpen(state) ? '' : 'disabled'}>Vender</button>
              <button class="btn btn--sm btn--gold" data-act="renew-player" data-player="${attr(p.id)}">Renovar</button>
              <button class="btn btn--sm btn--ghost" data-act="loan-player" data-player="${attr(p.id)}" ${windowOpen(state) ? '' : 'disabled'}>Empréstimo</button>
            </td>
          </tr>`).join('')}
      </tbody>
    </table></div>
  </div>
  <div>
    <div class="panel">
      <div class="panel__title">Saúde financeira</div>
      <div class="stat-line"><span>Folha salarial mensal</span><b>${formatMoney(clubFinanceView(state, club.id).wageSpend)}</b></div>
      <div class="stat-line"><span>Orçamento de salários</span><b>${formatMoney(club.wageBudget)}</b></div>
      <div style="margin:8px 0">${bar(clubFinanceView(state, club.id).wageRatio * 100, 100, health.ok ? 'bar--green' : 'bar--red')}</div>
      <div class="stat-line"><span>Situação</span><b class="${health.ok ? 'green' : 'red'}">${health.label}</b></div>
      <div class="stat-line"><span>Elenco mínimo</span><b>${squad.length >= MIN_SQUAD ? '✓' : '⚠'} ${squad.length}/${MIN_SQUAD} (mín) · máx ${MAX_SQUAD}</b></div>
    </div>
    <div class="panel">
      <div class="panel__title">Lista de observação</div>
      ${shortlist(state).map((p) => `
        <div class="stat-line"><span>${escapeHTML(p.name)} <span class="tiny muted">${p.position} · OVR ${p.overall}</span></span>
        <button class="btn btn--sm btn--ghost" data-act="toggle-shortlist" data-player="${attr(p.id)}">✕</button></div>`).join('') || '<div class="muted tiny">Nenhum jogador observado. Use 👁 na busca.</div>'}
    </div>
  </div>
</div>`;
}

function loansHTML(state) {
  const out = squadOf(state, state.career.clubId).filter((p) => p.loan);
  return `
<div class="panel"><div class="panel__title">Jogadores emprestados</div>
  ${out.map((p) => `
    <div class="stat-line">
      <span><b>${escapeHTML(p.name)}</b> <span class="tiny muted">no ${escapeHTML(state.clubs[p.loan.to]?.name || '?')} · retorna na temporada ${p.loan.untilSeason}</span></span>
      <button class="btn btn--sm" data-act="recall-loan" data-player="${attr(p.id)}">Recall</button>
    </div>`).join('') || '<div class="muted tiny">Nenhum jogador emprestado.</div>'}
</div>`;
}

// ===========================================================================
// 8. CATEGORIAS DE BASE
// ===========================================================================
registerScreen('youth', (state) => {
  const youth = state.youth || { scouts: [], prospects: [] };
  const prospects = youth.prospects.map((id) => state.players[id]).filter(Boolean);
  const countries = scoutCandidates();

  return `
<div class="grid grid--2">
  <div class="panel panel--gold">
    <div class="panel__title">Olheiros <small>Máx. 4 · custo de contratação ${formatMoney(250000)}</small></div>
    ${(youth.scouts || []).map((s) => `
      <div class="stat-line">
        <span>🔭 <b>${escapeHTML(s.name)}</b> <span class="pill pill--gold">${s.level}★</span>
          <span class="tiny muted">${escapeHTML(countries.find((c) => c.country === s.country)?.name || s.country)} · ${s.wage}/sem · descobertas: ${s.found}</span></span>
        <button class="btn btn--sm btn--danger" data-act="fire-scout" data-id="${attr(s.id)}">Demitir</button>
      </div>`).join('') || '<div class="muted tiny">Nenhum olheiro contratado. Sem olheiros, sem novas promessas.</div>'}
    <div class="row" style="margin-top:12px">
      <select id="scoutCountry" style="background:var(--navy-850);border:1px solid var(--line-strong);color:#fff;border-radius:8px;padding:8px 10px">
        ${countries.map((c) => `<option value="${c.country}">${c.name}</option>`).join('')}
      </select>
      <button class="btn btn--gold" data-act="hire-scout">Contratar olheiro</button>
    </div>
    <div class="tiny muted" style="margin-top:8px">A cada mês, cada olheiro tem chance de descobrir promessas de 16-18 anos. Eventos especiais revelam grandes talentos.</div>
  </div>

  <div class="panel">
    <div class="panel__title">Resumo da base</div>
    <div class="stat-line"><span>Jogadores na base</span><b>${prospects.length}</b></div>
    <div class="stat-line"><span>Promovidos ao profissional</span><b>${myClub(state).board.youthPromotions || 0}</b></div>
    <div class="stat-line"><span>Investimento mensal</span><b>${formatMoney((youth.scouts || []).reduce((s, x) => s + x.wage, 0))}/sem</b></div>
    <div class="stat-line"><span>Conquista "Fábrica de talentos"</span><b>${state.achievements.find((a) => a.id === 'academy_debut') ? '✓' : '3 atletas da base no profissional'}</b></div>
    <div class="tiny muted" style="margin-top:10px">Jovens evoluem mais rápido no treino e podem virar estrelas — ou ser vendidos com alto lucro.</div>
  </div>
</div>

<div class="panel">
  <div class="panel__title">Promessas na base <small>${prospects.length} atleta(s)</small></div>
  <div class="squad-list">
    ${prospects.map((p) => renderMiniCard(p, myClub(state), { clickable: true })).join('') || '<div class="muted">Nenhuma promessa. Contrate olheiros!</div>'}
  </div>
</div>`;
});

// ===========================================================================
// 9. FINANÇAS
// ===========================================================================
registerScreen('finances', (state) => {
  const club = myClub(state);
  const v = clubFinanceView(state, club.id);
  const ledger = state.ledger[club.id] || [];
  const filter = App.uiFilter?.ledger || 'all';
  const shown = ledger.filter((e) => filter === 'all' || e.type === filter).slice(0, 40);

  // soma por categoria
  const byCat = {};
  for (const e of ledger) {
    const k = e.type || 'outro';
    byCat[k] = (byCat[k] || 0) + e.amount;
  }
  const cats = Object.entries(byCat).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8);
  const maxAbs = Math.max(1, ...cats.map(([, v2]) => Math.abs(v2)));

  return `
<div class="kpi">
  <div class="kpi__card"><div class="kpi__label">Caixa</div><div class="kpi__value ${club.budget < 0 ? 'red' : 'gold'}">${formatMoney(club.budget)}</div><div class="kpi__sub">Dívida/crédito: ${formatMoney(club.credit || 0)}</div></div>
  <div class="kpi__card"><div class="kpi__label">Folha mensal</div><div class="kpi__value">${formatMoney(v.wageSpend)}</div><div class="kpi__sub">de ${formatMoney(club.wageBudget)} liberados</div></div>
  <div class="kpi__card"><div class="kpi__label">Comissão técnica</div><div class="kpi__value">${formatMoney(v.staffSpend)}/sem</div><div class="kpi__sub">${(state.staff || []).length} profissional(is)</div></div>
  <div class="kpi__card"><div class="kpi__label">Manutenção estádio</div><div class="kpi__value">${formatMoney(Math.round(club.stadium.capacity * 0.06))}/sem</div><div class="kpi__sub">${club.stadium.name} · ${club.stadium.capacity} lugares</div></div>
</div>

<div class="grid grid--2">
  <div class="panel">
    <div class="panel__title">Orçamento de salários</div>
    ${bar(v.wageRatio * 100, 100, v.wageRatio <= 1 ? 'bar--green' : 'bar--red')}
    <div class="stat-line" style="margin-top:8px"><span>Comprometido</span><b>${Math.round(v.wageRatio * 100)}%</b></div>
    <div class="stat-line"><span>Patrocínio mensal</span><b class="green">+${formatMoney(Math.round((60000 + club.reputation * 14000)))}</b></div>
    <div class="stat-line"><span>TV mensal</span><b class="green">+${formatMoney(club.division === 1 ? 400000 + club.reputation * 4000 : 120000 + club.reputation * 4000)}</b></div>
    <div class="stat-line"><span>Ingresso (preço atual)</span><b>${formatMoney(club.ticketPrice || 30)}</b>
      <span class="row" style="gap:6px">
        <button class="btn btn--sm btn--ghost" data-act="ticket-down">−</button>
        <button class="btn btn--sm btn--ghost" data-act="ticket-up">+</button>
      </span>
    </div>
    <div class="tiny muted">Preço afeta presença: ${(club.lastAttendance || 0)} na última visita.</div>
  </div>

  <div class="panel">
    <div class="panel__title">Balanço por categoria</div>
    ${cats.map(([k, val]) => `
      <div class="stat-line">
        <span style="flex:1">${labelCat(k)}</span>
        <div style="flex:2"><div class="bar ${val >= 0 ? 'bar--green' : 'bar--red'}"><div class="bar__fill" style="width:${(Math.abs(val) / maxAbs * 100).toFixed(0)}%"></div></div></div>
        <b class="${val >= 0 ? 'green' : 'red'}" style="min-width:90px;text-align:right">${val >= 0 ? '+' : ''}${formatMoney(val)}</b>
      </div>`).join('') || '<div class="muted tiny">Sem movimentações ainda.</div>'}
  </div>
</div>

<div class="panel">
  <div class="panel__title">Livro caixa
    <select data-change="ledger-filter" style="background:var(--navy-850);border:1px solid var(--line);color:#fff;border-radius:8px;padding:6px 9px;font-size:12.5px">
      <option value="all" ${filter === 'all' ? 'selected' : ''}>Tudo</option>
      <option value="salario" ${filter === 'salario' ? 'selected' : ''}>Salários</option>
      <option value="transferencia" ${filter === 'transferencia' ? 'selected' : ''}>Transferências</option>
      <option value="patrocinio" ${filter === 'patrocinio' ? 'selected' : ''}>Patrocínios</option>
      <option value="entrada" ${filter === 'entrada' ? 'selected' : ''}>Bilheteria</option>
      <option value="premiacao" ${filter === 'premiacao' ? 'selected' : ''}>Premiações</option>
      <option value="base" ${filter === 'base' ? 'selected' : ''}>Base</option>
      <option value="staff" ${filter === 'staff' ? 'selected' : ''}>Comissão</option>
    </select>
  </div>
  <div class="table-wrap" style="max-height:340px;overflow-y:auto">
    <table class="data">
      <thead><tr><th>Dia</th><th>Descrição</th><th>Tipo</th><th class="num">Valor</th></tr></thead>
      <tbody>
        ${shown.map((e) => `
          <tr><td>${formatDate(e.day)}</td><td>${escapeHTML(e.label)}</td><td><span class="pill">${escapeHTML(labelCat(e.type))}</span></td>
          <td class="num ${e.amount >= 0 ? 'green' : 'red'}"><b>${e.amount >= 0 ? '+' : ''}${formatMoneyFull(e.amount)}</b></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Sem lançamentos.</td></tr>'}
      </tbody>
    </table>
  </div>
</div>`;
});

function labelCat(t) {
  return {
    salario: 'Salários', transferencia: 'Transferências', patrocinio: 'Patrocínio', tv: 'Transmissão',
    entrada: 'Bilheteria', premiacao: 'Premiação', base: 'Base', staff: 'Comissão',
    estadio: 'Estádio', contratos: 'Contratos', divida: 'Dívida', membros: 'Sócios', outro: 'Outros',
    contratos2: 'Contratos', contrato: 'Contrato',
  }[t] || 'Outros';
}

// ===========================================================================
// 10. DIRETORIA
// ===========================================================================
registerScreen('board', (state) => {
  const club = myClub(state);
  const conf = Math.round(club.board.confidence);
  const fans = Math.round(club.fans.satisfaction);
  const staff = staffSummary(state);

  return `
<div class="grid grid--3">
  <div class="panel">
    <div class="panel__title">Confiança da diretoria</div>
    <div class="center"><div style="font-size:44px;font-weight:900" class="${conf > 60 ? 'green' : conf < 30 ? 'red' : 'gold'}">${conf}%</div></div>
    ${bar(conf, 100, conf > 60 ? 'bar--green' : conf < 30 ? 'bar--red' : '')}
    <div class="tiny muted" style="margin-top:8px">${conf < 25 ? '⚠ Zona de demissão! Melhore os resultados.' : 'A diretoria avalia seu trabalho a cada partida e temporada.'}</div>
  </div>
  <div class="panel">
    <div class="panel__title">Satisfação da torcida</div>
    <div class="center"><div style="font-size:44px;font-weight:900" class="${fans > 60 ? 'green' : fans < 35 ? 'red' : 'gold'}">${fans}%</div></div>
    ${bar(fans, 100, fans > 60 ? 'bar--green' : fans < 35 ? 'bar--red' : '')}
    <div class="tiny muted" style="margin-top:8px">Vitórias, títulos e bonitos jogos agradam; derrotas e vendas de ídolos aborrecem.</div>
  </div>
  <div class="panel">
    <div class="panel__title">Reputação</div>
    <div class="stat-line"><span>Prestígio nacional</span><b>${club.reputationNat}</b></div>
    ${bar(club.reputationNat, 140)}
    <div class="stat-line" style="margin-top:8px"><span>Prestígio internacional</span><b>${club.reputationInt}</b></div>
    ${bar(club.reputationInt, 140, 'bar--blue')}
    <div class="stat-line" style="margin-top:8px"><span>Títulos</span><b>🏆 ${club.titles.league} liga · ${club.titles.cup} copa · ${club.titles.continental} continental</b></div>
  </div>
</div>

<div class="panel panel--gold">
  <div class="panel__title">Objetivos da temporada ${state.season.year}</div>
  ${(club.board.objectives || []).map((o) => `
    <div class="stat-line"><span>🎯 ${escapeHTML(o.text)}</span><b class="pill ${o.weight >= 3 ? 'pill--warn' : ''}">peso ${o.weight}</b></div>`).join('')}
  <div class="tiny muted" style="margin-top:8px">Dificuldade: <b>${state.career.difficulty}</b> · Cumprir objetivos aumenta a confiança; falhar pode levar à demissão.</div>
</div>

<div class="panel">
  <div class="panel__title">Comissão técnica <small>Qualidade melhora treino, saúde e scouting</small></div>
  <div class="grid grid--3">
    ${staff.map((s) => `
      <div class="kpi__card">
        <div class="kpi__label">${escapeHTML(s.role)}</div>
        <div class="kpi__value">${s.hired ? `${s.staff.level}★` : '—'}</div>
        <div class="kpi__sub">${escapeHTML(s.effect)}</div>
        <div class="tiny" style="margin-top:6px">${s.hired ? `${escapeHTML(s.staff.name)} · ${formatMoney(s.cost)}/sem` : `Contrato: ${formatMoney(Math.round(s.baseWage * 8))}`}</div>
        <div style="margin-top:8px">
          ${s.hired
            ? `<button class="btn btn--sm btn--danger" data-act="fire-staff" data-role="${attr(s.role)}">Demitir</button>`
            : `<button class="btn btn--sm btn--gold" data-act="hire-staff" data-role="${attr(s.role)}">Contratar</button>`}
        </div>
      </div>`).join('')}
  </div>
</div>

<div class="panel">
  <div class="panel__title">Conquistas desbloqueadas <b class="gold">${state.achievements.length}/${ACHIEVEMENTS.length}</b></div>
  <div class="choice-grid">
    ${achievementState(state).map((a) => `
      <div class="choice ${a.unlocked ? 'selected' : ''}" style="cursor:default;opacity:${a.unlocked ? 1 : .5}">
        <div class="choice__title">${a.icon} ${escapeHTML(a.name)}</div>
        <div class="choice__desc">${escapeHTML(a.desc)}</div>
        <div class="tiny ${a.unlocked ? 'green' : 'muted'}" style="margin-top:6px">${a.unlocked ? '✓ Desbloqueada' : `Recompensa: ${a.reward} moedas`}</div>
      </div>`).join('')}
  </div>
</div>`;
});

// ===========================================================================
// 11. HISTÓRIA DO CLUBE
// ===========================================================================
registerScreen('history', (state) => {
  const club = myClub(state);
  const hist = state.history.slice().reverse();
  const allTrophies = state.history.flatMap((h) => h.trophies);
  const trophyCount = {};
  for (const t of allTrophies) trophyCount[t] = (trophyCount[t] || 0) + 1;
  const bestPos = Math.min(...state.history.map((h) => h.position), 99);
  const balanceHist = state.history.map((h) => h.balance);
  const topScorersHist = state.history.filter((h) => h.topScorer);

  return `
<div class="grid grid--3">
  <div class="panel panel--gold">
    <div class="panel__title">Vitrofes</div>
    <div class="row" style="gap:14px;justify-content:center;padding:10px 0">
      ${Object.keys(trophyCount).length ? Object.entries(trophyCount).map(([t, n]) => `
        <div class="center"><div style="font-size:30px">🏆</div><b class="gold">${n}x</b><div class="tiny muted">${escapeHTML(t)}</div></div>`).join('')
        : '<div class="muted">Nenhum título ainda — a história está sendo escrita.</div>'}
    </div>
  </div>
  <div class="panel">
    <div class="panel__title">Recordes do clube</div>
    <div class="stat-line"><span>Melhor campanha</span><b>${bestPos <= 90 ? bestPos + 'º lugar' : '—'}</b></div>
    <div class="stat-line"><span>Temporadas disputadas</span><b>${state.history.length}</b></div>
    <div class="stat-line"><span>Treinador atual</span><b>${escapeHTML(state.career.managerName)}</b></div>
    <div class="stat-line"><span>Saldo atual</span><b>${formatMoney(club.budget)}</b></div>
    <div class="stat-line"><span>Prestígio internacional</span><b>${club.reputationInt}</b></div>
  </div>
  <div class="panel">
    <div class="panel__title">Evolução do patrimônio</div>
    ${balanceHist.length > 1 ? sparkline(balanceHist, { color: '#35d07f' }) : ''}
    ${balanceHist.length ? `<div class="tiny muted center">${formatMoney(balanceHist[0])} → ${formatMoney(balanceHist[balanceHist.length - 1])}</div>` : '<div class="muted tiny">Sem dados.</div>'}
    <div class="tiny muted" style="margin-top:8px">Fundado no simulado em ${new Date(state.meta.createdAt).toLocaleDateString('pt-BR')}</div>
  </div>
</div>

<div class="panel">
  <div class="panel__title">Temporadas anteriores</div>
  <div class="table-wrap"><table class="data">
    <thead><tr><th>Temporada</th><th>Treinador</th><th class="num">Div</th><th class="num">Pos</th><th class="num">Pts</th><th class="num">GP</th><th class="num">GC</th><th>Títulos</th><th>Artilheiro</th><th class="num">Caixa</th></tr></thead>
    <tbody>
      ${hist.map((h) => `
        <tr>
          <td><b>${h.season}</b></td><td>${escapeHTML(h.manager)}</td>
          <td class="num">${h.division}ª</td><td class="num"><b>${h.position}º</b></td><td class="num">${h.pts}</td>
          <td class="num">${h.gf}</td><td class="num">${h.ga}</td>
          <td>${h.trophies.map((t) => `<span class="pill pill--gold">🏆 ${escapeHTML(t)}</span>`).join(' ') || '—'}</td>
          <td>${h.topScorer ? `${escapeHTML(h.topScorer.name)} (${h.topScorer.goals})` : '—'}</td>
          <td class="num ${h.balance < 0 ? 'red' : 'green'}">${formatMoney(h.balance)}</td>
        </tr>`).join('') || '<tr><td colspan="10" class="muted">Primeira temporada em andamento.</td></tr>'}
    </tbody>
  </table></div>
</div>

<div class="panel">
  <div class="panel__title">Galeria de conquistas</div>
  <div class="choice-grid">
    ${achievementState(state).filter((a) => a.unlocked).map((a) => `
      <div class="choice selected" style="cursor:default">
        <div class="choice__title">${a.icon} ${escapeHTML(a.name)}</div>
        <div class="choice__desc">${escapeHTML(a.desc)}</div>
      </div>`).join('') || '<div class="muted tiny">Nenhuma conquista desbloqueada ainda.</div>'}
  </div>
</div>`;
});

// ===========================================================================
// 12. CARTAS
// ===========================================================================
registerScreen('cards', (state) => {
  const cards = ownedCards(state);
  const filter = App.uiFilter?.cards || 'all';
  const prog = collectionProgress(state);
  const shown = filter === 'all' ? cards : cards.filter((c) => c.rarity === filter);

  return `
<div class="kpi">
  <div class="kpi__card"><div class="kpi__label">Moedas</div><div class="kpi__value gold">${state.cards.coins}</div><div class="kpi__sub">Ganhe vencendo jogos e conquistas</div></div>
  <div class="kpi__card"><div class="kpi__label">Cartas colecionadas</div><div class="kpi__value">${cards.length}</div><div class="kpi__sub">${state.cards.packsOpened} pacotes abertos</div></div>
  <div class="kpi__card"><div class="kpi__label">Coleções completas</div><div class="kpi__value">${Object.values(state.cards.collections).filter(Boolean).length}/${prog.collections.length}</div><div class="kpi__sub">Recompensas em moedas</div></div>
  <div class="kpi__card"><div class="kpi__label">Desafios</div><div class="kpi__value">${state.cards.challengesDone.length}/${prog.challenges.length}</div><div class="kpi__sub">Montagem de elenco</div></div>
</div>

<div class="panel panel--gold">
  <div class="panel__title">Loja de pacotes <small>Cada carta ganha entra no seu elenco — simulador + cartas especiais</small></div>
  <div class="choice-grid pack-grid">
    ${PACK_TYPES.map((p) => `
      <div class="choice pack-card pack-card--${p.id}">
        <div class="pack-card__icon">${p.id === 'legend' ? '👑' : p.id === 'premium' ? '💎' : '🎴'}</div>
        <div class="choice__title">${p.name}</div>
        <div class="choice__desc">${p.desc}</div>
        <div class="pack-card__price">${p.cost.toLocaleString('pt-BR')} <small>moedas</small></div>
        <button class="btn btn--block ${state.cards.coins >= p.cost ? 'btn--gold' : ''}" data-act="open-pack" data-pack="${p.id}" ${state.cards.coins >= p.cost ? '' : 'disabled'}>${state.cards.coins >= p.cost ? 'Abrir pacote' : 'Moedas insuficientes'}</button>
      </div>`).join('')}
  </div>
  <div class="tiny muted" style="margin-top:8px">Sem pacote grátis: moedas vêm de vitórias, coleções, desafios e troféus. Duplicatas sobem o nível da carta — e todo reforço do pacote vai direto para o seu elenco.</div>
</div>

<div class="grid grid--2">
  <div class="panel">
    <div class="panel__title">Coleções</div>
    ${prog.collections.map((c) => `
      <div class="stat-line">
        <span style="flex:1">${escapeHTML(c.name)}</span>
        <div style="flex:1.4">${bar(c.progress, c.total, c.done ? 'bar--green' : '')}</div>
        <b class="tiny">${c.progress}/${c.total} · ${c.reward}🪙</b>
      </div>`).join('')}
  </div>
  <div class="panel">
    <div class="panel__title">Desafios de elenco</div>
    ${prog.challenges.map((c) => `
      <div class="stat-line">
        <span style="flex:1">${c.done ? '✅' : '🎯'} <b>${escapeHTML(c.name)}</b><br><span class="tiny muted">${escapeHTML(c.desc)}</span></span>
        <b class="${c.done ? 'green' : 'gold'}">${c.done ? 'Concluído' : c.reward + '🪙'}</b>
      </div>`).join('')}
  </div>
</div>

<div class="panel">
  <div class="panel__title">Minhas cartas
    <div class="row">
      <select data-change="cards-filter" style="background:var(--navy-850);border:1px solid var(--line);color:#fff;border-radius:8px;padding:6px 9px;font-size:12.5px">
        <option value="all" ${filter === 'all' ? 'selected' : ''}>Todas</option>
        ${RARITIES.map((r) => `<option value="${r.id}" ${filter === r.id ? 'selected' : ''}>${r.name}</option>`).join('')}
      </select>
    </div>
  </div>
  <div class="card-grid">
    ${shown.map((c) => renderCard(c.player, c.player.clubId ? state.clubs[c.player.clubId] : null, { clickable: true, size: 'sm' })).join('') || '<div class="muted">Nenhuma carta ainda — abra um pacote!</div>'}
  </div>
</div>`;
});

// ===========================================================================
// 13. ESTATÍSTICAS
// ===========================================================================
registerScreen('stats', (state) => {
  const club = myClub(state);
  const squad = squadOf(state, club.id);
  const ts = state.season.teamStats || { games: 0, poss: 0, shots: 0, onTarget: 0, passes: 0, tackles: 0, corners: 0, fouls: 0 };
  const g = Math.max(1, ts.games);
  const results = state.season.results;
  const wins = results.filter((r) => r.result === 'V').length;
  const draws = results.filter((r) => r.result === 'E').length;
  const losses = results.filter((r) => r.result === 'D').length;

  const scorers = squad.slice().sort((a, b) => b.seasonStats.goals - a.seasonStats.goals).slice(0, 10);
  const assists = squad.slice().sort((a, b) => b.seasonStats.assists - a.seasonStats.assists).slice(0, 8);
  const ratings = squad.filter((p) => p.seasonStats.apps >= 2)
    .map((p) => ({ p, r: p.seasonStats.ratingSum / Math.max(1, p.seasonStats.apps) }))
    .sort((a, b) => b.r - a.r).slice(0, 8);

  return `
<div class="kpi">
  <div class="kpi__card"><div class="kpi__label">Jogos</div><div class="kpi__value">${results.length}</div><div class="kpi__sub">${wins}V ${draws}E ${losses}D</div></div>
  <div class="kpi__card"><div class="kpi__label">Gols marcados</div><div class="kpi__value">${state.stats.goalsFor}</div><div class="kpi__sub">${state.stats.goalsAgainst} sofridos</div></div>
  <div class="kpi__card"><div class="kpi__label">Posse média</div><div class="kpi__value">${ts.games ? Math.round(ts.poss / g) : '—'}%</div><div class="kpi__sub">média por jogo</div></div>
  <div class="kpi__card"><div class="kpi__label">Finalizações/jogo</div><div class="kpi__value">${ts.games ? round1(ts.shots / g) : '—'}</div><div class="kpi__sub">${ts.games ? round1(ts.onTarget / g) : '—'} no alvo</div></div>
  <div class="kpi__card"><div class="kpi__label">Desarmes/jogo</div><div class="kpi__value">${ts.games ? Math.round(ts.tackles / g) : '—'}</div><div class="kpi__sub">${ts.games ? Math.round(ts.passes / g) : '—'} passes/jogo</div></div>
  <div class="kpi__card"><div class="kpi__label">Escanteios/jogo</div><div class="kpi__value">${ts.games ? round1(ts.corners / g) : '—'}</div><div class="kpi__sub">${state.stats.wins}V ${state.stats.draws}E ${state.stats.losses}D na carreira</div></div>
</div>

<div class="grid grid--2">
  <div class="panel">
    <div class="panel__title">Artilheiros do elenco</div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Jogador</th><th class="num">J</th><th class="num">G</th><th class="num">A</th><th class="num">Nota</th></tr></thead>
      <tbody>
        ${scorers.map((p) => `
          <tr><td><b>${escapeHTML(p.name)}</b> <span class="tiny muted">${p.position}</span></td>
          <td class="num">${p.seasonStats.apps}</td><td class="num"><b>${p.seasonStats.goals}</b></td>
          <td class="num">${p.seasonStats.assists}</td>
          <td class="num">${p.seasonStats.apps ? (p.seasonStats.ratingSum / p.seasonStats.apps).toFixed(2) : '—'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sem jogos.</td></tr>'}
      </tbody>
    </table></div>
  </div>
  <div class="panel">
    <div class="panel__title">Melhores notas e assistências</div>
    <div class="table-wrap"><table class="data">
      <thead><tr><th>Jogador</th><th class="num">Nota média</th><th class="num">Assists</th></tr></thead>
      <tbody>
        ${ratings.map(({ p, r }) => `
          <tr><td><b>${escapeHTML(p.name)}</b></td><td class="num gold"><b>${r.toFixed(2)}</b></td><td class="num">${p.seasonStats.assists}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sem dados.</td></tr>'}
      </tbody>
    </table></div>
    <div class="panel__title" style="margin-top:12px">Carreira (todos os tempos)</div>
    <div class="stat-line"><span>Partidas</span><b>${state.stats.matchesPlayed}</b></div>
    <div class="stat-line"><span>Vitórias</span><b class="green">${state.stats.wins}</b></div>
    <div class="stat-line"><span>Empates</span><b>${state.stats.draws}</b></div>
    <div class="stat-line"><span>Derrotas</span><b class="red">${state.stats.losses}</b></div>
    <div class="stat-line"><span>Aproveitamento</span><b>${state.stats.matchesPlayed ? Math.round((state.stats.wins * 3 + state.stats.draws) / (state.stats.matchesPlayed * 3) * 100) : 0}%</b></div>
  </div>
</div>`;
});

export { leagueTableHTML, cupHTML, scorersHTML };
