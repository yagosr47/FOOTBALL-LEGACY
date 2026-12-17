// js/portraits.js — retratos individuais: banco de imagens, geração procedural única,
// editor de fotos (upload, remoção de fundo, zoom, posicionamento).
import { hashStr, mulberry32, escapeHTML } from './utils.js';

// ---------------------------------------------------------------------------
// Banco de imagens: assets/players/player_NNNN.svg  (mapeado por ID do jogador)
// ---------------------------------------------------------------------------
let manifestCache = null;

function numericPart(playerId) {
  const m = String(playerId).match(/(\d+)$/);
  return m ? String(parseInt(m[1], 10)).padStart(4, '0') : null;
}

/** Caminho canônico da imagem de um jogador base. */
export function portraitPath(playerId) {
  const n = numericPart(playerId);
  if (!n) return null;
  return `assets/players/player_${n}.svg`;
}

/** Carrega o manifest de imagens (busca por nome/id). */
export async function loadManifest() {
  if (manifestCache) return manifestCache;
  try {
    const res = await fetch('assets/players/manifest.json', { cache: 'force-cache' });
    if (res.ok) manifestCache = await res.json();
  } catch { manifestCache = null; }
  return manifestCache || { players: [] };
}

/** Busca retratos por nome ou ID no banco. */
export async function searchPortrait(query) {
  const man = await loadManifest();
  const q = String(query || '').trim().toLowerCase();
  if (!q || !man.players) return [];
  return man.players.filter((p) =>
    p.id.toLowerCase() === q || p.name.toLowerCase().includes(q)
  ).slice(0, 24);
}

// ---------------------------------------------------------------------------
// Retrato procedural único (SVG) — usado como fallback e para jogadores novos
// ---------------------------------------------------------------------------
const SKIN = ['#f5c9a5', '#e8b48a', '#d99a6c', '#c47f4e', '#a9643a', '#8a4e2c', '#6d3b1f', '#f7d7b8', '#e0a878'];
const HAIR_BLACK = ['#1b1b1b', '#2c1e14', '#3b2a1a', '#4a3423', '#5b4433'];
const HAIR_COLOR = ['#1b1b1b', '#2c1e14', '#3b2a1a', '#7a4a20', '#a8763a', '#c9a227', '#8a8a8a', '#d9d9d9'];

function esc(s) { return escapeHTML(s); }

/**
 * Gera SVG único do retrato (cintura para cima, fundo transparente).
 * Determinístico por id + cores do clube.
 */
export function portraitSVG(player, club) {
  const rng = mulberry32(hashStr(String(player.id)));
  const skin = SKIN[Math.floor(rng() * SKIN.length) % SKIN.length];
  const hairCol = HAIR_COLOR[Math.floor(rng() * HAIR_COLOR.length) % HAIR_COLOR.length];
  const primary = club?.colors?.primary || '#1e3a8a';
  const secondary = club?.colors?.secondary || '#f8fafc';
  const w = 200, h = 260;

  // Cabeça
  const headR = 40 + Math.floor(rng() * 6);
  const cx = 100, cy = 92;
  const jaw = rng() < 0.5 ? 'round' : 'square';
  // Orelhas
  // Estilo de cabelo
  const hairStyle = Math.floor(rng() * 7);
  // Barba
  const beard = rng() < 0.28;
  // Faixa de cabelo acessório
  const headband = rng() < 0.15;
  // Olhos
  const eyeCol = ['#3b2f23', '#2f4a6b', '#3e6b4f', '#5a4632', '#2b2b2b'][Math.floor(rng() * 5) % 5];
  // Sorriso / boca
  const mouth = rng() < 0.6 ? 'smile' : 'neutral';
  // Gola do uniforme
  const collar = Math.floor(rng() * 3);

  const shoulderY = 196;
  const hair = hairPath(hairStyle, cx, cy, headR, hairCol);
  const beardSvg = beard
    ? `<path d="M ${cx - headR * 0.72} ${cy + headR * 0.18} Q ${cx} ${cy + headR * 1.45} ${cx + headR * 0.72} ${cy + headR * 0.18} Q ${cx + headR * 0.5} ${cy + headR * 0.75} ${cx} ${cy + headR * 0.8} Q ${cx - headR * 0.5} ${cy + headR * 0.75} ${cx - headR * 0.72} ${cy + headR * 0.18} Z" fill="${hairCol}" opacity="0.95"/>`
    : '';
  const headbandSvg = headband
    ? `<rect x="${cx - headR - 2}" y="${cy - headR * 0.55}" width="${headR * 2 + 4}" height="10" rx="5" fill="${secondary}"/>`
    : '';

  const collarSvg = collar === 0
    ? `<path d="M ${cx - 30} ${shoulderY} L ${cx} ${shoulderY + 26} L ${cx + 30} ${shoulderY} L ${cx + 18} ${shoulderY - 6} L ${cx} ${shoulderY + 8} L ${cx - 18} ${shoulderY - 6} Z" fill="${secondary}" opacity="0.95"/>`
    : collar === 1
      ? `<rect x="${cx - 34}" y="${shoulderY - 8}" width="68" height="16" rx="6" fill="${secondary}"/>`
      : `<path d="M ${cx - 24} ${shoulderY - 4} Q ${cx} ${shoulderY + 30} ${cx + 24} ${shoulderY - 4}" fill="none" stroke="${secondary}" stroke-width="9" stroke-linecap="round"/>`;

  const stripes = rng() < 0.35
    ? `<g opacity="0.55" fill="${secondary}">
        <rect x="46" y="${shoulderY}" width="14" height="70"/>
        <rect x="86" y="${shoulderY + 8}" width="14" height="70"/>
        <rect x="126" y="${shoulderY}" width="14" height="70"/>
        <rect x="166" y="${shoulderY + 8}" width="14" height="70"/>
      </g>`
    : '';

  const mouthSvg = mouth === 'smile'
    ? `<path d="M ${cx - 12} ${cy + 22} Q ${cx} ${cy + 32} ${cx + 12} ${cy + 22}" fill="none" stroke="#8d4a44" stroke-width="3" stroke-linecap="round"/>`
    : `<path d="M ${cx - 10} ${cy + 24} L ${cx + 10} ${cy + 24}" stroke="#8d4a44" stroke-width="3" stroke-linecap="round"/>`;

  const nose = `<path d="M ${cx} ${cy + 2} L ${cx - 4} ${cy + 16} L ${cx + 4} ${cy + 16}" fill="none" stroke="${shade(skin, -18)}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Retrato de ${esc(player.name)}">
  <g>
    <path d="M ${cx - 78} ${h} Q ${cx - 74} ${shoulderY + 8} ${cx - 34} ${shoulderY - 14} L ${cx + 34} ${shoulderY - 14} Q ${cx + 74} ${shoulderY + 8} ${cx + 78} ${h} Z" fill="${primary}"/>
    ${stripes}
    ${collarSvg}
    <rect x="${cx - 16}" y="${cy + headR - 14}" width="32" height="34" fill="${skin}"/>
    <ellipse cx="${cx - headR + 4}" cy="${cy + 6}" rx="8" ry="11" fill="${skin}"/>
    <ellipse cx="${cx + headR - 4}" cy="${cy + 6}" rx="8" ry="11" fill="${skin}"/>
    ${jaw === 'round'
      ? `<circle cx="${cx}" cy="${cy}" r="${headR}" fill="${skin}"/>`
      : `<rect x="${cx - headR}" y="${cy - headR}" width="${headR * 2}" height="${headR * 2}" rx="${headR * 0.42}" fill="${skin}"/>`}
    ${beardSvg}
    <ellipse cx="${cx - 15}" cy="${cy - 4}" rx="5.5" ry="6.5" fill="#fff"/>
    <ellipse cx="${cx + 15}" cy="${cy - 4}" rx="5.5" ry="6.5" fill="#fff"/>
    <circle cx="${cx - 15}" cy="${cy - 3}" r="3" fill="${eyeCol}"/>
    <circle cx="${cx + 15}" cy="${cy - 3}" r="3" fill="${eyeCol}"/>
    <path d="M ${cx - 24} ${cy - 16} Q ${cx - 15} ${cy - 21} ${cx - 7} ${cy - 17}" fill="none" stroke="${hairCol}" stroke-width="3" stroke-linecap="round"/>
    <path d="M ${cx + 7} ${cy - 17} Q ${cx + 15} ${cy - 21} ${cx + 24} ${cy - 16}" fill="none" stroke="${hairCol}" stroke-width="3" stroke-linecap="round"/>
    ${nose}
    ${mouthSvg}
    ${hair}
    ${headbandSvg}
  </g>
</svg>`;
}

function hairPath(style, cx, cy, r, col) {
  const top = cy - r;
  switch (style) {
    case 0: // curto
      return `<path d="M ${cx - r} ${cy - 4} Q ${cx - r} ${top - 6} ${cx} ${top - 8} Q ${cx + r} ${top - 6} ${cx + r} ${cy - 4} Q ${cx + r - 6} ${cy - r * 0.45} ${cx + r * 0.5} ${cy - r * 0.55} Q ${cx} ${cy - r * 0.75} ${cx - r * 0.5} ${cy - r * 0.55} Q ${cx - r + 6} ${cy - r * 0.45} ${cx - r} ${cy - 4} Z" fill="${col}"/>`;
    case 1: // raspado lateral / volume
      return `<path d="M ${cx - r * 0.92} ${cy - 8} Q ${cx - r * 0.9} ${top - 10} ${cx} ${top - 12} Q ${cx + r * 0.9} ${top - 10} ${cx + r * 0.92} ${cy - 8} Q ${cx + r * 0.55} ${cy - r * 0.7} ${cx} ${cy - r * 0.62} Q ${cx - r * 0.55} ${cy - r * 0.7} ${cx - r * 0.92} ${cy - 8} Z" fill="${col}"/>`;
    case 2: // cachos
      return `<g fill="${col}"><circle cx="${cx - r * 0.7}" cy="${top + 4}" r="13"/><circle cx="${cx - r * 0.3}" cy="${top - 4}" r="14"/><circle cx="${cx + r * 0.15}" cy="${top - 6}" r="14"/><circle cx="${cx + r * 0.55}" cy="${top - 2}" r="13"/><circle cx="${cx + r * 0.82}" cy="${top + 8}" r="12"/><circle cx="${cx - r * 0.88}" cy="${top + 14}" r="12"/></g>`;
    case 3: // franja
      return `<path d="M ${cx - r} ${cy - 2} Q ${cx - r - 2} ${top - 6} ${cx} ${top - 8} Q ${cx + r + 2} ${top - 6} ${cx + r} ${cy - 2} L ${cx + r - 4} ${cy - 6} Q ${cx + r * 0.5} ${cy - r * 0.5} ${cx - 2} ${cy - r * 0.35} Q ${cx - r * 0.6} ${cy - r * 0.45} ${cx - r + 4} ${cy - 8} Z" fill="${col}"/>`;
    case 4: // grande / afro
      return `<circle cx="${cx}" cy="${cy - r * 0.35}" r="${r + 12}" fill="${col}"/><circle cx="${cx}" cy="${cy - 4}" r="${r - 4}" fill="transparent"/>`;
    case 5: // moicano
      return `<path d="M ${cx - r * 0.8} ${cy - 10} Q ${cx - r * 0.6} ${top - 24} ${cx} ${top - 26} Q ${cx + r * 0.6} ${top - 24} ${cx + r * 0.8} ${cy - 10} L ${cx + r * 0.55} ${cy - 14} Q ${cx + r * 0.4} ${top - 12} ${cx} ${top - 13} Q ${cx - r * 0.4} ${top - 12} ${cx - r * 0.55} ${cy - 14} Z" fill="${col}"/>`;
    default: // recuo
      return `<path d="M ${cx - r} ${cy - 4} Q ${cx - r} ${top - 4} ${cx} ${top - 6} Q ${cx + r} ${top - 4} ${cx + r} ${cy - 4} Q ${cx + r * 0.8} ${cy - r * 0.62} ${cx} ${cy - r * 0.68} Q ${cx - r * 0.8} ${cy - r * 0.62} ${cx - r} ${cy - 4} Z" fill="${col}"/>`;
  }
}

function shade(hex, amt) {
  const c = hex.replace('#', '');
  const n = parseInt(c.length === 3 ? c.split('').map((x) => x + x).join('') : c, 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

export function svgToDataURI(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/**
 * Fonte da imagem do jogador: foto editada > banco de arquivos > retrato procedural.
 *
 * O banco local (assets/players/player_NNNN.svg) só cobre os jogadores
 * fictícios de ID p_0001..p_1548 (ver assets/players/manifest.json).
 * Jogadores reais (com sofifa/dob) NÃO têm foto local no repositório:
 * apontar para assets/players/<id>.png gerava 404 em todas as telas, e o
 * hotlink do CDN do SoFIFA retorna 403 para referers externos. Por isso,
 * sem foto local comprovada, o retrato procedural é a fonte — ele sempre
 * renderiza. Se fotos reais forem adicionadas ao repositório no futuro,
 * reative o caminho local aqui somente para arquivos que existirem.
 */
const BANK_PORTRAIT_MAX = 1548;

export function portraitSrc(player, club) {
  if (player.portrait?.src) return player.portrait.src;
  if (player.portraitOverride !== true) {
    const bank = /^p_(\d{4})$/.exec(String(player.id));
    if (bank) {
      const n = parseInt(bank[1], 10);
      if (n >= 1 && n <= BANK_PORTRAIT_MAX) return portraitPath(player.id);
    }
  }
  return svgToDataURI(portraitSVG(player, club));
}

/** Estilo CSS object-position derivado do posicionamento salvo. */
export function portraitObjectStyle(player) {
  const p = player.portrait;
  if (!p) return 'object-position: center top;';
  const x = 50 + (p.x || 0) * 10;
  const y = 35 + (p.y || 0) * 10;
  return `object-position:${x.toFixed(1)}% ${y.toFixed(1)}%;`;
}

export function portraitZoom(player) {
  const z = player.portrait?.zoom;
  return z && z !== 1 ? z : 1;
}

// ---------------------------------------------------------------------------
// Editor de fotos — upload, recorte, remoção de fundo (flood-fill), zoom
// ---------------------------------------------------------------------------
/** Carrega um arquivo e retorna dataURL PNG redimensionado (máx 640px). */
export function loadImageFile(file, max = 640) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type)) { reject(new Error('Arquivo de imagem inválido.')); return; }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Falha ao ler o arquivo.'));
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve({ dataURL: cv.toDataURL('image/png'), width: w, height: h });
      };
      img.onerror = () => reject(new Error('Imagem corrompida.'));
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Remoção automática de fundo por flood-fill a partir das bordas,
 * com tolerância de cor. Fundo vira transparente (PNG).
 */
export function removeBackground(dataURL, tolerance = 32) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const w = img.width, h = img.height;
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      const id = ctx.getImageData(0, 0, w, h);
      const d = id.data;
      // Amostra média das 4 bordas
      const samples = [];
      for (let x = 0; x < w; x += 7) { samples.push(px(d, x, 0), px(d, x, h - 1)); }
      for (let y = 0; y < h; y += 7) { samples.push(px(d, 0, y), px(d, w - 1, y)); }
      const bg = avgColor(samples);
      // Flood fill por fila a partir das bordas
      const visited = new Uint8Array(w * h);
      const stack = [];
      for (let x = 0; x < w; x++) { stack.push(x, 0, x, h - 1); }
      for (let y = 0; y < h; y++) { stack.push(0, y, w - 1, y); }
      const tol2 = tolerance * tolerance * 3;
      while (stack.length) {
        const y = stack.pop(), x = stack.pop();
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const i = (y * w + x);
        if (visited[i]) continue;
        visited[i] = 1;
        const o = i * 4;
        const dr = d[o] - bg[0], dg = d[o + 1] - bg[1], db = d[o + 2] - bg[2];
        if (dr * dr + dg * dg + db * db <= tol2) {
          d[o + 3] = 0;
          stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
        }
      }
      ctx.putImageData(id, 0, 0);
      resolve(cv.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Não foi possível processar a imagem.'));
    img.src = dataURL;
  });

  function px(data, x, y) {
    const o = (y * w + x) * 4;
    return [data[o], data[o + 1], data[o + 2]];
  }
  function avgColor(list) {
    let r = 0, g = 0, b = 0;
    for (const c of list) { r += c[0]; g += c[1]; b += c[2]; }
    const n = list.length || 1;
    return [r / n, g / n, b / n];
  }
}

/** Aplica zoom/posicionamento numa cópia pré-visualizável (para thumbnails). */
export function applyPortraitTransform(dataURL, { zoom = 1, x = 0, y = 0 }, outW = 240, outH = 300) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = outW; cv.height = outH;
      const ctx = cv.getContext('2d');
      const scale = Math.max(outW / img.width, outH / img.height) * zoom;
      const dw = img.width * scale, dh = img.height * scale;
      const dx = (outW - dw) / 2 + x * outW * 0.4;
      const dy = (outH - dh) / 2 + y * outH * 0.4;
      ctx.drawImage(img, dx, dy, dw, dh);
      resolve(cv.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Falha ao renderizar prévia.'));
    img.src = dataURL;
  });
}
