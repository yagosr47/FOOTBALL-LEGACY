// js/clubPage.js — CENTRO DE INFORMAÇÕES DE CLUBES
//  • Tela "Clubes": lista de todos os clubes + PAINEL DE COMPARAÇÃO (2+ clubes, com gráficos)
//  • Tela "clube": página completa com 7 abas (Visão geral, Elenco, Estatísticas, Estádio,
//    Finanças, História, Competições)
//
// Honras de dados:
//  - Dados REAIS (fundação, estádio, presidente, técnico, finanças) vêm de club_facts.js com
//    fonte + data de consulta (FACTS_META). Ausente => "Informação não disponível".
//  - Overall/força/valor de elenco/tabela/temporada são AVALIAÇÃO E SIMULAÇÃO DO JOGO,
//    sempre rotulados como tal — nunca estatística oficial.
//  - Valores FIFA 22 (€, nov/2021) são referência de mercado documentada, exibidos com moeda,
//    data e fonte; receita (€) e avaliação (US$) nunca são somados ou comparados entre si.
import { App, registerScreen, registerActions, navigate, renderCurrent, toast } from './app.js';
import { escapeHTML, attr, formatMoney, formatDate } from './utils.js';
import { crestSVG } from './clubManager.js';
import { standingsFor } from './competitions.js';
import { squadOf } from './players.js';
import {
  clubStrength, clubFactsView, formatFactMoney, oaSrcLabel, sofifaPhotoChain,
  clubRecentMatches, clubNextMatch, clubLeague, bestXI,
} from './clubProfile.js';
import { FACTS_META } from './data/club_facts.js';

const NA = '<span class="muted">Informação não disponível</span>';
const na = () => NA;

function srcLine(key) {
  const s = FACTS_META?.sources?.[key];
  if (!s) return '';
  return `<div class="tiny muted" style="margin-top:4px">Fonte: ${escapeHTML(s.label)} · consulta ${escapeHTML(s.checked)}${s.estimate ? ' · <b>estimativa de terceiros</b>' : ''}</div>`;
}

function fmtDateBR(iso) {
  if (!iso) return null;
  const str = String(iso);
  if (/^\d{4}$/.test(str)) return str; // ano sem mês/dia (não inventa dia)
  const [y, m, d] = str.split('-');
  if (!y) return str;
  return `${d || '??'}/${m || '??'}/${y}`;
}

function playableClubs(state) {
  return Object.values(state.clubs).filter((c) => c.playable !== false && !c.container);
}

function strengthOf(state, clubId) {
  try { return clubStrength(state, clubId); } catch { return null; }
}

function clubRowData(state, c) {
  const st = strengthOf(state, c.id);
  const facts = clubFactsView(c.id);
  const cap = facts?.venue?.capacity ?? null;
  return { c, st, facts, cap };
}

// ===========================================================================
// TELA: CLUBES (lista + comparação)
// ===========================================================================
registerScreen('clubs', (state) => {
  const q = (App.uiQuery?.clubs || '').trim().toLowerCase();
  const sort = App.uiSort?.clubs || 'name';
  const cmp = App.uiCompare || [];
  let rows = playableClubs(state).map((c) => clubRowData(state, c));
  if (q) rows = rows.filter(({ c }) => c.name.toLowerCase().includes(q) || (c.key || '').includes(q));
  rows.sort((a, b) => {
    if (sort === 'ovr') return (b.st?.ovrSquad || 0) - (a.st?.ovrSquad || 0);
    if (sort === 'value') return (b.st?.simValue || 0) - (a.st?.simValue || 0);
    if (sort === 'cap') return (b.cap || 0) - (a.cap || 0);
    if (sort === 'name') return a.c.name.localeCompare(b.c.name, 'pt-BR');
    return 0;
  });

  const body = rows.map(({ c, st, cap }) => {
    const inCmp = cmp.includes(c.id);
    return `
    <tr class="${inCmp ? 'me' : ''}">
      <td style="width:30px">${crestSVG(c)}</td>
      <td><b class="club-link" data-act="open-club" data-club="${attr(c.id)}">${escapeHTML(c.name)}</b></td>
      <td class="tiny muted">${escapeHTML(c.league || '—')}</td>
      <td class="num">${st ? st.ovrSquad.toFixed(1) : '—'}</td>
      <td class="num">${st ? formatMoney(st.simValue) : '—'}</td>
      <td class="num">${cap != null ? cap.toLocaleString('pt-BR') : '<span class="muted">n/d</span>'}</td>
      <td class="num">
        <button class="btn btn--sm ${inCmp ? 'btn--gold' : 'btn--ghost'}" data-act="compare-toggle" data-club="${attr(c.id)}">${inCmp ? '✓' : '+'} comparar</button>
      </td>
    </tr>`;
  }).join('');

  return `
<div class="panel">
  <div class="panel__title">Clubes <small>${rows.length} exibidos · overall e valor = avaliação/simulação do jogo</small></div>
  <div class="row" style="gap:10px;margin-bottom:10px;flex-wrap:wrap">
    <input id="clubSearch" class="input" style="max-width:240px" placeholder="Buscar clube…" value="${attr(App.uiQuery?.clubs || '')}" data-change="clubs-search" />
    <select class="input" style="max-width:230px" data-change="clubs-sort">
      <option value="name" ${sort === 'name' ? 'selected' : ''}>Ordenar: nome</option>
      <option value="ovr" ${sort === 'ovr' ? 'selected' : ''}>Ordenar: força (OVR médio)</option>
      <option value="value" ${sort === 'value' ? 'selected' : ''}>Ordenar: valor de elenco</option>
      <option value="cap" ${sort === 'cap' ? 'selected' : ''}>Ordenar: capacidade do estádio</option>
    </select>
    <span class="tiny muted">Clique no nome para abrir a página do clube.</span>
  </div>
  <div class="table-wrap">
    <table class="data">
      <thead><tr><th></th><th>Clube</th><th>Liga</th><th class="num">OVR médio</th><th class="num">Valor elenco</th><th class="num">Capacidade</th><th></th></tr></thead>
      <tbody>${body || `<tr><td colspan="7" class="muted">Nenhum clube encontrado.</td></tr>`}</tbody>
    </table>
  </div>
</div>
${comparePanelHTML(state, cmp)}`;
});

// ---------------------------------------------------------------- comparação
function comparePanelHTML(state, cmp) {
  if (!cmp || cmp.length < 1) {
    return `<div class="panel muted">📌 Selecione 2+ clubes em “comparar” para montar o painel de comparação.</div>`;
  }
  const entries = cmp.map((id) => ({ id, c: state.clubs[id] })).filter((x) => x.c);
  if (entries.length < 1) return '';

  const rowsDef = [
    { label: 'OVR médio do elenco', sim: true, get: (r) => r.st?.ovrSquad, fmt: (v) => v?.toFixed(1) ?? 'n/d' },
    { label: 'OVR dos titulares', sim: true, get: (r) => r.st?.ovrStarters, fmt: (v) => v?.toFixed(1) ?? 'n/d' },
    { label: 'Valor de elenco (simulado, €)', sim: true, get: (r) => r.st?.simValue, fmt: (v) => (v != null ? formatMoney(v) : 'n/d') },
    { label: 'Valor de referência FIFA 22 (€, nov/2021)', sim: false, get: (r) => (r.st?.realValueN ? r.st.realValue : null), fmt: (v) => (v ? formatMoney(v) : 'n/d') },
    { label: 'Idade média', sim: true, get: (r) => r.st?.ageAvg, fmt: (v) => (v != null ? v.toFixed(1) : 'n/d') },
    { label: 'Força ofensiva (titulares)', sim: true, get: (r) => r.st?.lines.FW, fmt: (v) => (v != null ? v.toFixed(1) : 'n/d') },
    { label: 'Força de meio', sim: true, get: (r) => r.st?.lines.MF, fmt: (v) => (v != null ? v.toFixed(1) : 'n/d') },
    { label: 'Força defensiva', sim: true, get: (r) => r.st?.lines.DF, fmt: (v) => (v != null ? v.toFixed(1) : 'n/d') },
    { label: 'Capacidade do estádio', sim: false, get: (r) => r.cap, fmt: (v) => (v != null ? v.toLocaleString('pt-BR') : 'n/d') },
    { label: 'Receita anual (moeda, exercício e fonte na célula)', sim: false, get: (r) => r.facts?.finance?.revenue ?? null, fmt: (v) => (v ? `${formatFactMoney(v.value, v.unit)} · ${v.fiscalYear} · ${SRC_SHORT[v.source] || v.source}` : 'n/d') },
    { label: 'Avaliação do clube (estimativa de terceiros)', sim: false, get: (r) => r.facts?.finance?.valuation ?? null, fmt: (v) => (v ? `${formatFactMoney(v.value, v.unit)} · ${v.fiscalYear} · ${SRC_SHORT[v.source] || v.source}` : 'n/d') },
    { label: 'Desempenho recente (últimas 5, simulação)', sim: true, get: (r) => recentScore(r.id), fmt: (v) => (v ?? 'n/d') },
    { label: 'Títulos na simulação (liga+copa+continental)', sim: true, get: (r) => (r.c.titles.league + r.c.titles.cup + r.c.titles.continental), fmt: (v) => String(v ?? 0) },
  ];

  const data = entries.map(({ c }) => clubRowData(state, c));
  const cols = entries.map(({ id, c }) => ({ id, c }));
  const colorOf = (i) => cols[i]?.c?.colors?.primary || 'var(--gold)';

  const tableRows = rowsDef.map((def) => {
    const vals = data.map((r) => def.get(r));
    const numeric = vals.filter((v) => typeof v === 'number' && isFinite(v));
    const max = numeric.length ? Math.max(...numeric.map(Math.abs)) : 0;
    const cells = vals.map((v, i) => {
      const display = def.fmt(v);
      if (typeof v !== 'number' || !isFinite(v) || max <= 0) return `<td class="num">${display}</td>`;
      const pct = Math.max(3, Math.round(Math.abs(v) / max * 100));
      return `<td class="num"><div class="mini-bar"><div class="mini-bar__fill" style="width:${pct}%;background:${colorOf(i)}"></div></div>${display}</td>`;
    }).join('');
    return `<tr><td>${def.label}${def.sim ? ' <span class="pill pill--warn" style="font-size:9px">simulado</span>' : ''}</td>${cells}</tr>`;
  }).join('');

  const header = cols.map(({ c }) => `<th class="num"><span class="row" style="gap:6px;justify-content:center">${crestSVG(c)} ${escapeHTML(c.short || c.name)}</span></th>`).join('');

  return `
<div class="panel">
  <div class="panel__title">Painel de comparação <small>${cols.length} clube(s) · não mistura moedas: € (receita/valor) ≠ US$ (avaliação)</small>
    <button class="btn btn--sm btn--ghost" style="float:right" data-act="compare-clear">Limpar</button>
  </div>
  <div class="table-wrap">
    <table class="data">
      <thead><tr><th>Métrica</th>${header}</tr></thead>
      <tbody>${tableRows}</tbody>
    </table>
  </div>
  <div class="tiny muted" style="margin-top:8px">Barras = valor relativo ao maior da linha. Métricas “simulado” vêm da simulação; demais são dados reais com fonte na página de cada clube.</div>
</div>`;
}

function recentScore(clubId) {
  const state = App.state;
  const last = clubRecentMatches(state, clubId, 5);
  if (!last.length) return null;
  return last.map((r) => r.result).join('');
}

// ===========================================================================
// TELA: PÁGINA DO CLUBE (7 abas)
// ===========================================================================
registerScreen('club', (state) => {
  const clubId = App.uiClubId;
  const c = clubId ? state.clubs[clubId] : null;
  if (!c) {
    return `<div class="panel muted">Nenhum clube selecionado. <b class="club-link" data-act="open-clubs">Ver lista de clubes</b></div>`;
  }
  const tab = App.uiTab?.club || 'vis';
  const tabs = [
    ['vis', 'Visão geral'], ['elenco', 'Elenco'], ['stats', 'Estatísticas'],
    ['estadio', 'Estádio'], ['financas', 'Finanças'], ['historia', 'História'], ['comp', 'Competições'],
  ];
  const st = strengthOf(state, c.id);
  const facts = clubFactsView(c.id);
  const league = clubLeague(state, c.id);
  const inCmp = (App.uiCompare || []).includes(c.id);

  let body = '';
  if (tab === 'vis') body = overviewTab(state, c, st, facts, league);
  else if (tab === 'elenco') body = squadTab(state, c, st);
  else if (tab === 'stats') body = statsTab(state, c, st, league);
  else if (tab === 'estadio') body = stadiumTab(c, facts);
  else if (tab === 'financas') body = financeTab(c, facts);
  else if (tab === 'historia') body = historyTab(c, facts);
  else if (tab === 'comp') body = compsTab(state, c, league);

  return `
<div class="panel">
  <div class="row" style="gap:14px;align-items:center;flex-wrap:wrap">
    <span style="width:44px;height:48px;display:inline-block">${crestSVG(c)}</span>
    <div style="flex:1;min-width:200px">
      <div class="panel__title" style="margin:0">${escapeHTML(c.name)} <small>${escapeHTML(c.short || '')}</small></div>
      <div class="tiny muted">${facts?.wikidata ? `Wikidata: ${escapeHTML(facts.wikidata)} · ` : ''}dados reais consultados em ${escapeHTML(FACTS_META?.consulted || '—')}</div>
    </div>
    <div class="row" style="gap:8px">
      <button class="btn btn--sm ${inCmp ? 'btn--gold' : 'btn--ghost'}" data-act="compare-toggle" data-club="${attr(c.id)}">${inCmp ? '✓ na comparação' : '+ comparar'}</button>
      <button class="btn btn--sm btn--ghost" data-act="open-clubs">← Todos os clubes</button>
    </div>
  </div>
</div>
<div class="tabs">
  ${tabs.map(([id, label]) => `<button class="tab ${tab === id ? 'active' : ''}" data-act="tab" data-group="club" data-tab="${id}">${label}</button>`).join('')}
</div>
${body}`;
});

// Rótulo curto de fontes financeiras para o painel de comparação
const SRC_SHORT = {
  deloitte: 'Deloitte 2026',
  deloitte2025: 'Deloitte 2025',
  sportsvalue: 'Sports Value Brasil',
  club_reports: 'Relatório oficial do clube',
  footballbenchmark: 'Football Benchmark 2026',
  forbes: 'Forbes 2026',
  forbes_mls: 'Forbes MLS 2025',
  wikidata: 'Wikidata',
};

// ------------------------------------------------------------------ 1. visão geral
function overviewTab(state, c, st, facts, league) {
  const row = (label, value) => `<div class="stat-line"><span>${label}</span><b>${value}</b></div>`;
  const pos = league ? standingsFor(state, league.id).find((r) => r.clubId === c.id) : null;
  const next = clubNextMatch(state, c.id);
  const recent = clubRecentMatches(state, c.id, 5);
  const opp = (m) => (m ? state.clubs[m.home === c.id ? m.away : m.home] : null);
  const founded = facts?.f?.founded ? fmtDateBR(facts.f.founded) : null;

  return `
<div class="row" style="gap:14px;align-items:flex-start;flex-wrap:wrap">
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Identidade e dados reais <small>fontes: Wikidata + lista do projeto (consulta ${escapeHTML(FACTS_META?.consulted || '—')})</small></div>
    ${row('País', escapeHTML(facts?.f?.country || (state.nations?.[c.country]?.name) || c.country || '—'))}
    ${row('Nome oficial', facts?.f?.officialName ? escapeHTML(facts.f.officialName) : na())}
    ${row('Cidade (estádio)', facts?.venue?.city ? escapeHTML(facts.venue.city) : na())}
    ${row('Fundação', founded ? `${founded}${facts?.f?.foundedNote ? ` <span class="tiny muted">(${escapeHTML(facts.f.foundedNote)})</span>` : ''} <span class="tiny muted">(lista de identidade · ${escapeHTML(FACTS_META?.sources?.identity?.checked || FACTS_META?.consulted || '—')})</span>` : na())}
    ${row('Técnico atual', facts?.f?.coach ? `${escapeHTML(facts.f.coach)} <span class="tiny muted">(fonte: presidentes e técnicos · ${escapeHTML(FACTS_META?.sources?.people?.checked || FACTS_META?.consulted || '—')})</span>` : na())}
    ${row('Presidente', facts?.f?.president ? `${escapeHTML(facts.f.president)} <span class="tiny muted">(fonte: presidentes e técnicos · ${escapeHTML(FACTS_META?.sources?.people?.checked || FACTS_META?.consulted || '—')})</span>` : na())}
    ${row('Liga', league ? `${escapeHTML(league.name)} · ${escapeHTML(league.season)}` : na())}
    ${row('Posição atual', pos ? `${pos.pos}º · ${pos.pts} pts (simulação)` : na())}
  </div>
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Elenco — avaliação do jogo <span class="pill pill--warn">não é estatística oficial</span></div>
    ${st ? `
      ${row('Força (OVR titulares)', `${st.ovrStarters.toFixed(1)} <span class="tiny muted">melhor escalação pelo algoritmo do jogo</span>`)}
      ${row('OVR médio do elenco', st.ovrSquad.toFixed(1))}
      ${row('Jogadores', `${st.n} (11 titulares usados no cálculo)`)}
      ${row('Idade média', st.ageAvg.toFixed(1))}
      ${row('Maior / menor OVR', `${escapeHTML(st.ovrBest.name)} ${st.ovrBest.overall} · ${escapeHTML(st.ovrWorst.name)} ${st.ovrWorst.overall}`)}
      ${row('Valor do elenco (simulado)', formatMoney(st.simValue))}
      ${row('Referência de mercado FIFA 22', st.realValueN ? `${formatMoney(st.realValue)} <span class="tiny muted">€ · ${st.realValueN} jogadores com dado · nov/2021</span>` : na())}
    ` : na()}
  </div>
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Próximos e últimos <span class="pill">simulação</span></div>
    ${next ? row('Próxima partida', `${next.day <= state.season.day ? 'hoje' : `dia ${formatDate(next.day)}`} · ${next.home === c.id ? 'x' : '@'} ${escapeHTML(opp(next)?.name || '?')} (${next.home === c.id ? 'casa' : 'fora'})`) : row('Próxima partida', na())}
    ${recent.length ? `
      <div class="stat-line"><span>Últimos 5</span><b>${recent.map((r) => `<span class="chip chip--${r.result}" style="padding:2px 7px;font-size:10px">${r.result} ${r.gf}-${r.ga}</span>`).join(' ')}</b></div>
    ` : row('Últimos resultados', na())}
    <div class="tiny muted" style="margin-top:8px">Resultados vêm da SIMULAÇÃO da carreira, não de um banco de dados oficial de partidas.</div>
  </div>
</div>`;
}

// ------------------------------------------------------------------ 2. elenco
function squadTab(state, c, st) {
  const sort = App.uiSort?.clubSquad || 'ovr';
  const squad = st ? [...st.squad] : squadOf(state, c.id);
  squad.sort((a, b) => {
    if (sort === 'ovr') return b.overall - a.overall;
    if (sort === 'ovr-asc') return a.overall - b.overall;
    if (sort === 'age') return a.age - b.age;
    if (sort === 'value') return (b.value || 0) - (a.value || 0);
    if (sort === 'pos') return (a.position || '').localeCompare(b.position || '');
    return 0;
  });
  const groups = [
    ['GOL', ['GK'], 'Goleiros'],
    ['ZAG', ['CB', 'LB', 'RB'], 'Zagueiros e laterais'],
    ['MEI', ['DM', 'CM', 'AM'], 'Meio-campistas'],
    ['ATA', ['LW', 'RW', 'ST'], 'Atacantes'],
  ];
  const starters = st?.starterIds || new Set();

  const tables = groups.map(([gid, positions, label]) => {
    const list = squad.filter((p) => positions.includes(p.position));
    if (!list.length) return '';
    const rows = list.map((p) => {
      const chain = sofifaPhotoChain(p);
      const fallback = `assets/players/${p.id}.png`;
      const photo = chain
        ? `<img class="squad-photo" src="${attr(chain[0])}" data-photo-chain="${attr(chain.join('|'))}" data-photo-fallback="${attr(fallback)}" alt="" />`
        : `<img class="squad-photo" src="${attr(fallback)}" alt="" />`;
      return `
      <tr class="${starters.has(p.id) ? 'me' : ''}">
        <td>${starters.has(p.id) ? '★' : ''} ${photo}</td>
        <td><b class="club-link" data-act="open-player" data-player="${attr(p.id)}">${escapeHTML(p.name)}</b></td>
        <td>${escapeHTML(p.position)}</td>
        <td class="num">${p.age}</td>
        <td>${escapeHTML(state.nations?.[p.nat]?.flag || '')} ${escapeHTML(state.nations?.[p.nat]?.name || p.nat || '')}</td>
        <td class="num"><b>${p.overall}</b><div class="tiny muted">${escapeHTML(oaSrcLabel(p.oaSrc))}</div></td>
        <td class="num">${formatMoney(p.value || 0)}</td>
        <td class="num">${p.valueEur ? `${formatMoney(p.valueEur)}<div class="tiny muted">FIFA 22 · nov/2021</div>` : '<span class="muted">n/d</span>'}</td>
        <td>${escapeHTML(p.foot || '—')}</td>
        <td class="num">${p.height || '—'}cm</td>
      </tr>`;
    }).join('');
    return `
    <div class="panel">
      <div class="panel__title">${label} <small>${list.length} jogadores</small></div>
      <div class="table-wrap"><table class="data">
        <thead><tr><th></th><th>Jogador</th><th>Pos</th><th class="num">Idade</th><th>Nacionalidade</th><th class="num">OVR (jogo)</th><th class="num">Valor (simulado)</th><th class="num">Referência FIFA 22</th><th>Pé</th><th class="num">Altura</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>
    </div>`;
  }).join('');

  return `
<div class="panel">
  <div class="panel__title">Elenco completo <small>★ = titular na melhor escalação do algoritmo do jogo</small>
    <select class="input" style="float:right;max-width:230px" data-change="club-squad-sort">
      <option value="ovr" ${sort === 'ovr' ? 'selected' : ''}>Ordenar: OVR ↓</option>
      <option value="ovr-asc" ${sort === 'ovr-asc' ? 'selected' : ''}>Ordenar: OVR ↑</option>
      <option value="age" ${sort === 'age' ? 'selected' : ''}>Ordenar: idade</option>
      <option value="value" ${sort === 'value' ? 'selected' : ''}>Ordenar: valor</option>
      <option value="pos" ${sort === 'pos' ? 'selected' : ''}>Ordenar: posição</option>
    </select>
  </div>
  <div class="tiny muted">OVR e valor = avaliação/simulação do jogo. “Referência FIFA 22” = valor de mercado real registrado no EA SPORTS FIFA 22 (€, nov/2021), quando disponível. Foto: SoFIFA (hotlink) com fallback para retrato local.</div>
</div>
${tables}`;
}

// ------------------------------------------------------------------ 3. estatísticas
function statsTab(state, c, st, league) {
  if (!st) return `<div class="panel muted">Sem elenco para calcular estatísticas.</div>`;
  const topGoals = [...st.squad].sort((a, b) => (b.seasonStats?.goals || 0) - (a.seasonStats?.goals || 0)).slice(0, 5);
  const topAssists = [...st.squad].sort((a, b) => (b.seasonStats?.assists || 0) - (a.seasonStats?.assists || 0)).slice(0, 5);
  const lineBar = (label, v, max = 100) => `
    <div class="attr-row"><span>${label}</span><div class="bar"><div class="bar__fill" style="width:${Math.min(100, Math.round(v / max * 100))}%"></div></div><span class="attr-row__val">${v.toFixed(1)}</span></div>`;
  const posCounts = Object.entries(st.byPos).sort((a, b) => b[1] - a[1]);
  const posMax = posCounts.length ? posCounts[0][1] : 1;

  const statRow = (arr, key, label) => `
    <div class="panel" style="flex:1;min-width:260px">
      <div class="panel__title">${label} <span class="pill pill--warn">simulação</span></div>
      ${arr.map((p) => `<div class="stat-line"><span class="club-link" data-act="open-player" data-player="${attr(p.id)}">${escapeHTML(p.name)}</span><b>${p.seasonStats?.[key] || 0}</b></div>`).join('') || '<div class="muted">Sem dados.</div>'}
    </div>`;

  return `
<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start">
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Composição do elenco <span class="pill pill--warn">jogo</span></div>
    ${Object.entries(st.byGroup).map(([g, n]) => lineBar({ GK: 'Goleiros', DF: 'Defesa', MF: 'Meio', FW: 'Ataque' }[g] || g, (n / st.n) * 100)).join('')}
    <div class="panel__title" style="margin-top:10px">Jogadores por posição</div>
    <div class="row" style="gap:6px;flex-wrap:wrap">
      ${posCounts.map(([pos, n]) => `<span class="pill">${escapeHTML(pos)}: ${n}</span>`).join('')}
    </div>
    <div class="panel__title" style="margin-top:10px">Médias por linha (titulares)</div>
    ${lineBar('Goleiro', st.lines.GK)}${lineBar('Defesa', st.lines.DF)}${lineBar('Meio', st.lines.MF)}${lineBar('Ataque', st.lines.FW)}
    <div class="tiny muted" style="margin-top:6px">Fórmula do jogo: média do OVR dos titulares ajustada pela aptidão de posição. Avaliação própria do simulador.</div>
  </div>
  ${statRow(topGoals, 'goals', 'Artilharia do clube (temporada)')}
  ${statRow(topAssists, 'assists', 'Assistências (temporada)')}
</div>
${league ? (() => {
    const table = standingsFor(state, league.id);
    const i = table.findIndex((r) => r.clubId === c.id);
    const from = Math.max(0, i - 3);
    const slice = table.slice(from, from + 7);
    return `
<div class="panel">
  <div class="panel__title">Classificação — ${escapeHTML(league.name)} <span class="pill pill--warn">simulação</span></div>
  <div class="table-wrap"><table class="data">
    <thead><tr><th>#</th><th>Clube</th><th class="num">P</th><th class="num">J</th><th class="num">V</th><th class="num">E</th><th class="num">D</th><th class="num">SG</th></tr></thead>
    <tbody>${slice.map((r) => {
      const cc = state.clubs[r.clubId];
      return `<tr class="${r.clubId === c.id ? 'me' : ''}"><td>${r.pos}</td><td>${escapeHTML(cc?.name || '')}</td><td class="num">${r.pts}</td><td class="num">${r.p}</td><td class="num">${r.w}</td><td class="num">${r.d}</td><td class="num">${r.l}</td><td class="num">${r.gf - r.ga}</td></tr>`;
    }).join('')}</tbody>
  </table></div>
</div>`;
  })() : ''}`;
}

// ------------------------------------------------------------------ 4. estádio
function stadiumTab(c, facts) {
  const v = facts?.venue;
  if (!v) {
    return `<div class="panel"><div class="panel__title">Estádio</div>${na()}<div class="tiny muted" style="margin-top:8px">Nenhum estádio documentado para este clube nas fontes consultadas (Wikidata P115 ausente).</div></div>`;
  }
  const shared = (facts.sharedWith || []).map((id) => App.state?.clubs?.[id]?.name || id);
  const capReal = v.capacity;
  const photo = v.photo
    ? `<img src="${attr(v.photo)}" alt="Foto do estádio" style="width:100%;max-height:260px;object-fit:cover;border-radius:10px" onerror="this.style.display='none'" />`
    : '';
  const row = (label, value) => `<div class="stat-line"><span>${label}</span><b>${value}</b></div>`;
  return `
<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start">
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">${escapeHTML(v.name)}${v.commonName ? ` <small>(${escapeHTML(v.commonName)})</small>` : ''}</div>
    ${photo ? `<div style="margin-bottom:10px">${photo}</div>` : ''}
    ${row('Relação com o clube', `utilizado como <b>mandante</b> pelo ${escapeHTML(c.name)}${/^Q\d+$/.test(String(facts.f.venue || '')) ? ` <span class="tiny muted">(Wikidata P115 do clube → ${escapeHTML(facts.f.venue)})</span>` : ''}`)}
    ${row('Capacidade oficial', capReal != null
      ? `${Number(capReal).toLocaleString('pt-BR')} <span class="tiny muted">(${v.capSrc === 'stadiums_list' ? 'lista de estádios do projeto' : 'Wikidata P1083'} · consulta ${escapeHTML(FACTS_META?.sources?.stadiums?.checked || FACTS_META?.consulted || '—')})</span>`
      : `${na()} <div class="tiny muted">No jogo, a simulação usa ${Number(c.stadium?.capacity || 0).toLocaleString('pt-BR')} (padrão do jogo — não é dado oficial)</div>`)}
    ${v.capacityNote ? `<div class="tiny muted" style="margin-top:4px">Nota de capacidade: ${escapeHTML(v.capacityNote)}</div>` : ''}
    ${row('Cidade', v.city ? escapeHTML(v.city) : na())}
    ${row('Inauguração', v.opened ? `${v.opened} <span class="tiny muted">(Wikidata P571)${v.openedNote ? ' · ' + escapeHTML(v.openedNote) : ''}</span>` : na())}
    ${row('Tipo (cobertura/estrutura)', na())}
    ${row('Dimensões do gramado', na())}
  </div>
  <div class="panel" style="flex:1;min-width:280px">
    <div class="panel__title">Propriedade e compartilhamento</div>
    ${row('Uso', `mandante: ${escapeHTML(c.name)} · propriedade: <span class="muted">não afirmada pelas fontes consultadas</span>`)}
    ${shared.length
      ? row('Compartilhado com', `${shared.map(escapeHTML).join(', ')} <span class="tiny muted">(mesmo item Wikidata ${escapeHTML(facts.f.venue)} — os clubes apontam para o mesmo estádio)</span>`)
      : row('Compartilhado', `nenhum outro clube do jogo aponta para este estádio <span class="tiny muted">(verificado entre os ${Object.keys(CLUB_FACTS_COUNT)} clubes com fatos)</span>`)}
    ${v.nameNote ? `<div class="tiny muted" style="margin-top:8px">Nota do nome: ${escapeHTML(v.nameNote)}</div>` : ''}
    ${/^Q\d+$/.test(String(facts.f.venue || '')) ? srcLine('wikidata') : ''}
    ${srcLine('stadiums')}
    ${v.photo ? `<div class="tiny muted" style="margin-top:8px">Fotos: Wikimedia Commons (arquivo P18 do estádio), exibidas por hotlink — licença livre no site de origem.</div>` : ''}
  </div>
</div>`;
}

// ------------------------------------------------------------------ 5. finanças
function financeTab(c, facts) {
  const fin = facts?.finance;
  const row = (label, value) => `<div class="stat-line"><span>${label}</span><b>${value}</b></div>`;

  const rev = fin?.revenue;
  const val = fin?.valuation;
  const lists = fin?.lists;
  const listsRow = lists ? row('Participação em listas', escapeHTML(lists)) : '';
  const realPanel = `
  <div class="panel" style="flex:1;min-width:320px">
    <div class="panel__title">Dados financeiros reais <span class="pill pill--ok">fonte documentada</span></div>
    ${rev ? `
      ${row('Receita anual', `${formatFactMoney(rev.value, rev.unit)} <span class="tiny muted">· exercício ${escapeHTML(rev.fiscalYear)}</span>`)}
      ${rev.breakdown ? `
        <div class="attr-row"><span>Transmissão</span><div class="bar"><div class="bar__fill" style="width:${Math.round(rev.breakdown.broadcast / rev.value * 100)}%"></div></div><span class="attr-row__val">${rev.breakdown.broadcast}</span></div>
        <div class="attr-row"><span>Bilheteria</span><div class="bar"><div class="bar__fill" style="width:${Math.round(rev.breakdown.matchday / rev.value * 100)}%"></div></div><span class="attr-row__val">${rev.breakdown.matchday}</span></div>
        <div class="attr-row"><span>Comercial</span><div class="bar"><div class="bar__fill" style="width:${Math.round(rev.breakdown.commercial / rev.value * 100)}%"></div></div><span class="attr-row__val">${rev.breakdown.commercial}</span></div>
        <div class="tiny muted">Valores em € milhões; soma das partes = receita total. <b>Receita ≠ lucro</b> (lucro não consta na fonte consultada).</div>
      ` : ''}
      ${rev.note ? `<div class="tiny muted" style="margin-top:4px">Nota: ${escapeHTML(rev.note)}</div>` : ''}
      ${srcLine(rev.source)}
    ` : `<div>${na()}<div class="tiny muted">Sem receita anual nesta fonte para o clube.</div></div>`}
    <div class="panel__title" style="margin-top:12px">Avaliação do clube</div>
    ${val ? `
      ${row('Valor do clube', `${formatFactMoney(val.value, val.unit)} <span class="pill pill--warn">estimativa</span> <span class="tiny muted">· ${escapeHTML(val.fiscalYear)}</span>`)}
      ${srcLine(val.source)}
      <div class="tiny muted" style="margin-top:6px">Avaliação empresarial (US$/€) ≠ valor de mercado do elenco (€) ≠ receita. Estimativa de terceiros.</div>
    ` : `<div>${na()}</div>`}
    ${lists ? `<div class="attr-row" style="align-items:flex-start"><span style="min-width:150px">Participação em listas</span><div style="flex:1;text-align:right">${escapeHTML(lists)}</div></div>` : ''}
  </div>`;

  const simPanel = `
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Simulação da carreira <span class="pill pill--warn">não é dado real</span></div>
    ${row('Orçamento de transferências', formatMoney(c.budget || 0))}
    ${row('Crédito', formatMoney(c.credit || 0))}
    ${row('Folha salarial (semana)', formatMoney(c.finances?.wageBudget || 0))}
    ${row('Saldo do clube', formatMoney(c.finances?.lastBalance || 0))}
    ${row('Confiança da diretoria', `${c.board?.confidence ?? '—'}%`)}
    <div class="tiny muted" style="margin-top:8px">Valores gerados pela SIMULAÇÃO. Transferências feitas na carreira alteram apenas estes números — os dados históricos reais acima nunca são modificados.</div>
    ${c.id === App.state?.career?.clubId ? '<div class="tiny muted" style="margin-top:6px">Orçamento inicial da carreira usa a receita real documentada como referência (quando disponível), com multiplicador limitado — ver clubManager.initialBudget.</div>' : ''}
  </div>`;

  if (!rev && !val) {
    return `<div class="panel"><div class="panel__title">Finanças</div>${listsRow || na()}<div class="tiny muted" style="margin-top:6px">${lists ? 'Receita/avaliação: Informação não disponível nas fontes atuais; a participação em listas acima foi verificada.' : 'Nenhum dado financeiro real documentado nas fontes consultadas (Deloitte Money League 2026 / Forbes 2026) para este clube.'}</div></div>
<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start">${simPanel}</div>`;
  }
  return `<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start">${realPanel}${simPanel}</div>`;
}

// ------------------------------------------------------------------ 6. história
function historyTab(c, facts) {
  const row = (label, value) => `<div class="stat-line"><span>${label}</span><b>${value}</b></div>`;
  const founded = facts?.f?.founded ? fmtDateBR(facts.f.founded) : null;
  return `
<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start">
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">História verificável <small>só o que está documentado</small></div>
    ${row('Fundação', founded ? `${founded}${facts?.f?.foundedNote ? ` <span class="tiny muted">(${escapeHTML(facts.f.foundedNote)})</span>` : ''} <span class="tiny muted">(lista de identidade · ${escapeHTML(FACTS_META?.sources?.identity?.checked || FACTS_META?.consulted || '—')})</span>` : na())}
    ${row('Identidade', facts?.wikidata ? `item Wikidata ${escapeHTML(facts.wikidata)}` : na())}
    ${row('Participação em listas financeiras', facts?.finance?.revenue ? `Deloitte Money League — temporada ${escapeHTML(facts.finance.revenue.fiscalYear)}` : na())}
    ${row('Títulos nacionais/internacionais', `${na()} <div class="tiny muted">Fonte de títulos não consultada nesta versão — nada foi inventado para preencher o campo.</div>`)}
    ${row('Maiores artilheiros históricos', na())}
    ${row('Recordes do clube', na())}
  </div>
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Títulos na simulação <span class="pill pill--warn">carreira atual</span></div>
    ${row('Liga', c.titles?.league ?? 0)}
    ${row('Copa', c.titles?.cup ?? 0)}
    ${row('Continental', c.titles?.continental ?? 0)}
    <div class="tiny muted" style="margin-top:8px">Conquistas dentro da SIMULAÇÃO desta carreira — separadas dos dados históricos reais. Transferências e títulos da carreira nunca alteram os dados reais acima.</div>
  </div>
</div>`;
}

// ------------------------------------------------------------------ 7. competições
function compsTab(state, c, league) {
  const row = (label, value) => `<div class="stat-line"><span>${label}</span><b>${value}</b></div>`;
  const pos = league ? standingsFor(state, league.id).find((r) => r.clubId === c.id) : null;
  const s = state.season;
  const cups = state.competitions.cups || {};
  const conts = state.competitions.continentals || {};
  const cupInfo = [];
  for (const cup of Object.values(cups)) {
    for (const round of cup.rounds || []) {
      for (const tie of round.matches || []) {
        if (tie.home === c.id || tie.away === c.id) {
          const alive = !tie.played;
          cupInfo.push({ name: cup.name, round: round.label, tie, alive });
        }
      }
    }
  }
  const contInfo = [];
  for (const cup of Object.values(conts)) {
    for (const round of cup.rounds || []) {
      for (const tie of round.matches || []) {
        if (tie.home === c.id || tie.away === c.id) contInfo.push({ name: cup.name, round: round.label, tie });
      }
    }
  }
  const tieLine = ({ name, round, tie }) => {
    const opp = state.clubs[tie.home === c.id ? tie.away : tie.home];
    const res = tie.played && tie.score
      ? `${tie.score[0]}-${tie.score[1]}`
      : `${formatDate(tie.day)}`;
    return row(`${escapeHTML(name)} · ${escapeHTML(round)}`, `${tie.home === c.id ? 'x' : '@'} ${escapeHTML(opp?.name || '?')} · ${res}${tie.played ? '' : ' (a jogar)'}`);
  };

  return `
<div class="row" style="gap:14px;flex-wrap:wrap;align-items:flex-start">
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Liga — ${league ? escapeHTML(league.name) : '—'} <span class="pill pill--warn">simulação ${escapeHTML(s.year || '')}/${escapeHTML(String((s.year || 2026) + 1).slice(2))}</span></div>
    ${pos ? row('Posição', `${pos.pos}º · ${pos.pts} pts em ${pos.p} jogos`) : na()}
    ${pos ? row('V/E/D · GP/GC', `${pos.w}/${pos.d}/${pos.l} · ${pos.gf}/${pos.ga}`) : ''}
    <div class="tiny muted" style="margin-top:8px">Classificação gerada pela SIMULAÇÃO da temporada atual.</div>
  </div>
  <div class="panel" style="flex:1;min-width:300px">
    <div class="panel__title">Copas e continental <span class="pill pill--warn">simulação</span></div>
    ${cupInfo.length ? cupInfo.map(tieLine).join('') : row('Copa Nacional/Super Copa', 'sem jogos registrados ainda')}
    ${contInfo.length ? contInfo.map(tieLine).join('') : ''}
  </div>
</div>`;
}

// ===========================================================================
// AÇÕES
// ===========================================================================
registerActions({
  'open-club': (el) => {
    App.uiClubId = el.dataset.club;
    navigate('club');
  },
  'open-clubs': () => navigate('clubs'),
  'compare-toggle': (el) => {
    const id = el.dataset.club;
    App.uiCompare = App.uiCompare || [];
    const i = App.uiCompare.indexOf(id);
    if (i >= 0) App.uiCompare.splice(i, 1);
    else {
      if (App.uiCompare.length >= 4) { toast('Máximo de 4 clubes na comparação.', 'warn'); return; }
      App.uiCompare.push(id);
    }
    renderCurrent();
  },
  'compare-clear': () => { App.uiCompare = []; renderCurrent(); },
  'change:clubs-sort': (el) => { App.uiSort = App.uiSort || {}; App.uiSort.clubs = el.value; renderCurrent(); },
  'change:club-squad-sort': (el) => { App.uiSort = App.uiSort || {}; App.uiSort.clubSquad = el.value; renderCurrent(); },
  'change:clubs-search': (el) => {
    App.uiQuery = App.uiQuery || {};
    App.uiQuery.clubs = el.value;
    renderCurrent();
    const inp = document.getElementById('clubSearch');
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  },
});

// fallback de fotos em cadeia (SoFIFO → SoFIFA 26 → retrato local)
document.addEventListener('error', (ev) => {
  const img = ev.target;
  if (!img || img.tagName !== 'IMG' || !img.dataset?.photoChain) return;
  const chain = img.dataset.photoChain.split('|');
  const next = Number(img.dataset.photoIdx || 0) + 1;
  if (next < chain.length) {
    img.dataset.photoIdx = String(next);
    img.src = chain[next];
  } else {
    img.removeAttribute('data-photo-chain');
    img.src = img.dataset.photoFallback || '';
  }
}, true);

// constante usada na aba Estádio (evita import circular de club_facts aqui)
import { CLUB_FACTS as _CF } from './data/club_facts.js';
const CLUB_FACTS_COUNT = _CF;
