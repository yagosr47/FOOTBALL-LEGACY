// js/p2pNetwork.js — arquitetura multiplayer (PeerJS/WebRTC) + modo offline por código
// IMPORTANTE: PeerJS é uma API externa (CDN). Sem internet, o jogo usa o modo
// "Código de desafio" (seed compartilhada + escalações), 100% local e determinístico.
import { validateP2PMessage } from './security.js';
import { hashStr } from './utils.js';

export const P2P = {
  peer: null,
  conn: null,
  handlers: {},
  mode: 'offline', // 'offline' | 'p2p'
  lastError: null,
};

const PEERJS_CDN = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';

/** Carrega PeerJS dinamicamente (API externa). Retorna true se disponível. */
export async function loadPeerJS() {
  if (window.Peer) return true;
  if (P2P._loading) return P2P._loading;
  P2P._loading = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = PEERJS_CDN;
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => { P2P.lastError = 'PeerJS indisponível (sem internet). Use o Código de Desafio.'; resolve(false); };
    document.head.appendChild(s);
  });
  return P2P._loading;
}

export function onP2P(event, fn) {
  (P2P.handlers[event] ||= []).push(fn);
  return () => { P2P.handlers[event] = P2P.handlers[event].filter((f) => f !== fn); };
}

function emit(event, payload) {
  for (const fn of P2P.handlers[event] || []) {
    try { fn(payload); } catch (e) { console.error('[p2p]', e); }
  }
}

/** Cria sala (anfitrião). Requer PeerJS carregado. */
export async function createRoom() {
  const ok = await loadPeerJS();
  if (!ok) throw new Error(P2P.lastError || 'PeerJS indisponível.');
  const roomId = 'fl-' + Math.random().toString(36).slice(2, 8);
  const peer = new window.Peer(roomId);
  P2P.peer = peer;
  peer.on('open', () => { P2P.mode = 'p2p'; emit('status', { mode: 'p2p', roomId }); });
  peer.on('connection', (conn) => setupConnection(conn, true));
  peer.on('error', (err) => { P2P.lastError = String(err); emit('error', err); });
  return roomId;
}

/** Entra em uma sala. */
export async function joinRoom(roomId) {
  const ok = await loadPeerJS();
  if (!ok) throw new Error(P2P.lastError || 'PeerJS indisponível.');
  const peer = new window.Peer();
  P2P.peer = peer;
  return new Promise((resolve, reject) => {
    peer.on('open', () => {
      const conn = peer.connect(roomId, { reliable: true });
      setupConnection(conn, false);
      conn.on('open', () => { P2P.mode = 'p2p'; emit('status', { mode: 'p2p', roomId }); resolve(roomId); });
      conn.on('error', reject);
    });
    peer.on('error', (err) => { P2P.lastError = String(err); reject(new Error('Falha na conexão: ' + err.type)); });
    setTimeout(() => reject(new Error('Tempo esgotado ao conectar.')), 12000);
  });
}

function setupConnection(conn, isHost) {
  P2P.conn = conn;
  conn.on('data', (raw) => {
    const v = validateP2PMessage(raw);
    if (!v.ok) { emit('invalid', v.error); return; }
    emit('message', v.msg);
    if (v.msg.type === 'challenge') emit('challenge', v.msg);
    if (v.msg.type === 'lineup') emit('lineup', v.msg);
    if (v.msg.type === 'match-result') emit('result', v.msg);
    if (v.msg.type === 'chat') emit('chat', v.msg);
  });
  conn.on('close', () => { emit('disconnected', {}); P2P.mode = 'offline'; });
}

export function sendP2P(msg) {
  if (!P2P.conn || !P2P.conn.open) throw new Error('Sem conexão ativa.');
  const payload = { from: 'me', ...msg };
  const v = validateP2PMessage(payload);
  if (!v.ok) throw new Error(v.error);
  P2P.conn.send(v.msg);
  return true;
}

export function disconnectP2P() {
  try { P2P.conn?.close(); P2P.peer?.destroy(); } catch { /* ok */ }
  P2P.conn = null; P2P.peer = null; P2P.mode = 'offline';
  emit('disconnected', {});
}

// ---------------------------------------------------------------------------
// Modo offline: Código de Desafio (funcional sem internet)
// ---------------------------------------------------------------------------
/**
 * Exporta desafio: seed determinística + escalação do usuário.
 * O amigo importa o código, a engine roda com a MESMA seed e valida o resultado.
 */
export function exportChallengeCode(state, matchInfo) {
  const tac = state.tactics[state.career.clubId];
  const payload = {
    v: 1,
    seed: hashStr(`${state.career.clubId}_${matchInfo.fixture.id}_${state.season.year}`),
    club: state.clubs[state.career.clubId].name,
    opponent: state.clubs[matchInfo.opponentId]?.name || '',
    formation: tac.formation,
    lineup: Object.values(tac.players),
    day: state.season.day,
  };
  return 'FL1.' + btoa(JSON.stringify(payload)).replace(/=+$/, '');
}

/** Importa desafio de um amigo. */
export function importChallengeCode(code) {
  try {
    const b64 = String(code).replace(/^FL1\./, '');
    const json = atob(b64);
    const payload = JSON.parse(json);
    if (!payload || payload.v !== 1 || !Number.isInteger(payload.seed)) throw new Error('formato');
    return payload;
  } catch {
    throw new Error('Código de desafio inválido.');
  }
}

/**
 * Executa um confronto determinístico com seed compartilhada.
 * Ambos os lados obtêm exatamente o mesmo resultado — nenhum navegador
 * é autoridade: o resultado é função apenas da seed + escalações declaradas.
 */
export function describeDeterminism(seed) {
  return `Seed ${seed} — mesma entrada produz o mesmo resultado em qualquer dispositivo.`;
}

// ---------------------------------------------------------------------------
// Desafio determinístico entre amigos (funciona offline via código)
// ---------------------------------------------------------------------------
import { mulberry32 } from './utils.js';
import { FORMATIONS, tacticalModifiers, positionFit } from './tactics.js';
import { computeOverall } from './database.js';

/**
 * Monta o payload de um desafio: escalações completas (snapshots) + seed.
 * Ambos os lados executam EXATAMENTE a mesma simulação — nenhum navegador
 * é autoridade sobre o resultado.
 */
export function buildFriendlyChallenge(state, seedOverride) {
  const userId = state.career.clubId;
  const tac = state.tactics[userId];
  const club = state.clubs[userId];
  const starters = Object.values(tac.players).map((pid) => snapshotPlayer(state.players[pid])).filter(Boolean);
  if (starters.length < 11) throw new Error('Escalação incompleta para o desafio.');
  const seed = Number.isInteger(seedOverride) ? seedOverride : (hashStrSafe(`${userId}_${state.season.day}_${starters.length}`));
  return {
    v: 1,
    kind: 'friendly-challenge',
    seed,
    club: { id: club.id, name: club.name, colors: club.colors, short: club.short, reputation: club.reputation },
    formation: tac.formation,
    starters,
    createdAt: Date.now(),
  };
}

function snapshotPlayer(p) {
  if (!p) return null;
  return {
    id: p.id, name: p.name, position: p.position, secondary: p.secondary || [],
    age: p.age, attrs: { ...p.attrs }, overall: computeOverall(p),
    moral: p.moral, form: p.form, fitness: p.fitness, fatigue: p.fatigue,
    discipline: p.discipline, aggression: p.aggression, experience: p.experience,
    height: p.height, weight: p.weight,
  };
}

function hashStrSafe(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Executa o confronto determinístico a partir do payload (lado receptor).
 * Retorna o mesmo resultado em qualquer dispositivo com o mesmo payload.
 */
export function runFriendlyChallenge(payload, myTeam) {
  if (!payload || payload.v !== 1 || !Number.isInteger(payload.seed)) throw new Error('Payload de desafio inválido.');
  const rng = mulberry32(payload.seed);

  const power = (starters, formation, reputation) => {
    const form = FORMATIONS[formation] || FORMATIONS['4-3-3'];
    let atk = 0, def = 0, mid = 0, n = 0;
    const byPos = {};
    for (const p of starters) (byPos[p.position] ||= []).push(p);
    for (const slot of form.slots) {
      const p = starters.find((x) => x.position === slot.pos)
        || (byPos[slot.pos] || [])[0]
        || starters[n % starters.length];
      if (!p) continue;
      const g = slot.pos === 'GK' ? 'GK' : ['CB', 'LB', 'RB'].includes(slot.pos) ? 'DF' : ['DM', 'CM', 'AM'].includes(slot.pos) ? 'MF' : 'FW';
      const fit = positionFit(p, slot.pos);
      const v = p.overall * fit;
      if (g === 'GK') def += v * 0.5;
      else if (g === 'FW') { atk += v; def += v * 0.15; }
      else if (g === 'MF') { mid += v; atk += v * 0.4; def += v * 0.45; }
      else { def += v; mid += v * 0.3; }
      n++;
    }
    const rep = 0.94 + (reputation || 50) / 100 * 0.1;
    return {
      atk: (atk / Math.max(1, n)) * rep,
      mid: mid / Math.max(1, n),
      def: def / Math.max(1, n) * rep,
    };
  };

  const A = power(payload.starters, payload.formation, payload.club.reputation);
  const B = power(myTeam.starters, myTeam.formation, myTeam.reputation);

  let score = [0, 0];
  const events = [];
  for (let minute = 1; minute <= 90; minute++) {
    const possA = A.mid / (A.mid + B.mid);
    const homeAttack = rng() < possA;
    const atk = homeAttack ? A : B;
    const dfs = homeAttack ? B : A;
    if (rng() < 0.16) {
      const quality = (atk.atk - dfs.def) / 100 + 0.14 + (rng() - 0.5) * 0.4;
      if (rng() < Math.min(0.85, Math.max(0.1, quality * 0.9 + 0.34))) {
        const onT = rng() < Math.min(0.85, Math.max(0.2, 0.44 + quality * 0.32));
        if (onT) {
          const goalP = Math.min(0.8, Math.max(0.1, 0.34 + quality * 0.42 + (rng() - 0.5) * 0.2));
          if (rng() < goalP) {
            score[homeAttack ? 0 : 1]++;
            events.push(`${minute}' GOL de ${atk === A ? payload.club.short : myTeam.short}! ${score[0]}-${score[1]}`);
          }
        }
      }
    }
  }
  const winner = score[0] === score[1] ? 'empate' : score[0] > score[1] ? payload.club.name : myTeam.name;
  return { seed: payload.seed, score, events, winner, draw: score[0] === score[1] };
}

/** Codifica/decodifica o desafio em texto compartilhável. */
export function encodeChallenge(payload) {
  return 'FLC1.' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
}
export function decodeChallenge(code) {
  try {
    const json = decodeURIComponent(escape(atob(String(code).replace(/^FLC1\./, ''))));
    const p = JSON.parse(json);
    if (p.kind !== 'friendly-challenge') throw new Error('tipo');
    return p;
  } catch {
    throw new Error('Código de desafio inválido.');
  }
}

/** Snapshot da equipe do usuário (para respostas de desafio). */
export function snapshotTeam(state) {
  const userId = state.career.clubId;
  const tac = state.tactics[userId];
  const club = state.clubs[userId];
  return {
    name: club.name,
    starters: Object.values(tac.players || {}).map((pid) => snapshotPlayer(state.players[pid])).filter(Boolean),
    formation: tac.formation,
    reputation: club.reputation,
  };
}

/** Monta a resposta do desafio (resultado + equipe do respondedor). */
export function buildResultReply(payload, myTeam, result) {
  return { v: 1, kind: 'challenge-result', payload, team: myTeam, result };
}

/** O emissor verifica o resultado do amigo recalculando com a MESMA seed. */
export function verifyResultReply(reply) {
  if (!reply || reply.kind !== 'challenge-result') throw new Error('Resposta de desafio inválida.');
  const computed = runFriendlyChallenge(reply.payload, reply.team);
  const ok = computed.score[0] === reply.result.score[0]
    && computed.score[1] === reply.result.score[1]
    && computed.winner === reply.result.winner;
  return { ok, computed };
}

export function encodeReply(reply) {
  return 'FLR1.' + btoa(unescape(encodeURIComponent(JSON.stringify(reply))));
}
export function decodeReply(code) {
  try {
    const json = decodeURIComponent(escape(atob(String(code).replace(/^FLR1\./, ''))));
    const r = JSON.parse(json);
    if (r.kind !== 'challenge-result') throw new Error('tipo');
    return r;
  } catch {
    throw new Error('Código de resultado inválido.');
  }
}
