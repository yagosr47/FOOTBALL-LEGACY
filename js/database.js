// js/database.js — geração determinística do mundo fictício: países, clubes, jogadores-base
import { mulberry32, hashStr, pick, randInt, shuffle, clamp } from './utils.js';
import { WORLD_DATA } from './data/world.js';

export const WORLD_SEED = 20261215;

// ---------------------------------------------------------------------------
// Pools de nomes fictícios (originais, sem marcas reais)
// ---------------------------------------------------------------------------
const FIRST_NAMES = [
  'Adriano', 'Álvaro', 'André', 'Antônio', 'Ari', 'Benício', 'Caio', 'Danilo', 'Davi', 'Diego',
  'Edilson', 'Éder', 'Fabiano', 'Fábio', 'Felipe', 'Fernando', 'Geraldo', 'Gilberto', 'Gustavo', 'Heitor',
  'Hugo', 'Igor', 'Ivo', 'João', 'Joaquim', 'Jonas', 'Juliano', 'Kaique', 'Leandro', 'Leonardo',
  'Lucas', 'Marcel', 'Mateus', 'Murilo', 'Nelson', 'Otávio', 'Paulo', 'Pedro', 'Rafael', 'Renato',
  'Ricardo', 'Rodrigo', 'Rogério', 'Samuel', 'Thiago', 'Tiago', 'Válter', 'Vicente', 'Vitor', 'Wagner',
  'Zé', 'Alessandro', 'Bruno', 'Cauã', 'Elias', 'Enzo', 'Gilmar', 'Ivan', 'Jorge', 'Lorenzo',
  'Nuno', 'Osvaldo', 'Ramon', 'Sérgio', 'Túlio', 'Vanderlei', 'Xavier', 'Yuri', 'Zico', 'Amadeu',
  'Bento', 'Cristóvão', 'Dorival', 'Everaldo', 'Flávio', 'Gonzalo', 'Horácio', 'Isaías', 'Júlio', 'Kléber',
];

const LAST_NAMES = [
  'Aragão', 'Barcelos', 'Bittencourt', 'Cabral', 'Cardoso', 'Coelho', 'Correia', 'Cunha', 'Duarte', 'Esteves',
  'Faria', 'Ferraz', 'Fonseca', 'Freitas', 'Gomes', 'Guimarães', 'Machado', 'Marinho', 'Matos', 'Mendes',
  'Monteiro', 'Nogueira', 'Oliveira', 'Padilha', 'Peixoto', 'Queiroz', 'Ramires', 'Rebelo', 'Ribeiro', 'Rocha',
  'Sampaio', 'Siqueira', 'Tavares', 'Valente', 'Vasques', 'Ximenes', 'Zaluar', 'Almeida', 'Andrade', 'Azevedo',
  'Barros', 'Braga', 'Camargo', 'Dantas', 'Falcão', 'Godoy', 'Herzog', 'Iglesias', 'Junqueira', 'Klava',
  'Leal', 'Miranda', 'Nunes', 'Ostrowski', 'Pereira', 'Quaresma', 'Rezende', 'Serrano', 'Trindade', 'Vieira',
  'Weber', 'Yamada', 'Zambrano', 'Amaral', 'Bittar', 'Castro', 'Delfino', 'Escobar', 'Furtado', 'Gaioso',
  'Honorato', 'Iarama', 'Jardim', 'Kondo', 'Lobato', 'Medeiros', 'Noronha', 'Ortiz', 'Pacheco', 'Rangel',
];

const FOREIGN_NAMES = [
  ['Lars', 'Johansson'], ['Milan', 'Kovačević'], ['Kenji', 'Nakamura'], ['Ousmane', 'Diallo'],
  ['Piotr', 'Nowak'], ['Diego', 'Ferrari'], ['Sofía', 'Ramírez'], ['Nikolai', 'Volkov'],
  ['Ahmed', 'El Amrani'], ['Liam', 'O\'Brien'], ['Joon-ho', 'Park'], ['Mateo', 'González'],
  ['Emil', 'Larsen'], ['Radu', 'Popescu'], ['Youssef', 'Belhadj'], ['Tomás', 'Herrera'],
  ['Aleksandar', 'Petrov'], ['Hiroshi', 'Tanaka'], ['Kwame', 'Mensah'], ['Gustav', 'Andersen'],
  ['Paolo', 'Ricci'], ['Ivan', 'Kozlov'], ['Fernando', 'Silva'], ['Björn', 'Lindqvist'],
];

const CLUB_ROOTS = [
  'Montelume', 'Varginha', 'Santa Aurora', 'Porto Vellho', 'Rio Prata', 'Campo Verde', 'Bela Vista',
  'Serra Alta', 'Costa Dourada', 'Vila Nova', 'Boa Esperança', 'Ponta Firme', 'Lago Azul', 'Pedra Branca',
  'Sol Nascente', 'Vale do Sol', 'Fortaleza Nova', 'Praia Grande', 'Monte Claro', 'Rio Doce',
  'Estrela', 'Alvorada', 'Barra Mansa', 'Cidade Alta', 'Jardim Real', 'Laguna', 'Maracanã', 'Neva',
  'Orvalho', 'Pomerana', 'Quirino', 'Ribeirão', 'Sagrada', 'Tijuca', 'Umuarama', 'Vinhedo',
  'Westfalen', 'Ypiranga', 'Zumara', 'Aclimação', 'Bandeirantes', 'Cruzeiro', 'Dourados', 'Eldorado',
  'Figueira', 'Gravataí', 'Iporã', 'Joinville', 'Cabo Norte', 'Libertade', 'Mirante', 'Nova Iguaçu',
];

const CLUB_PREFIXES = ['FC', 'SC', 'AC', 'EC', 'Athletic', 'Sporting', 'Racing', 'Deportivo', 'Atlético', 'Union'];
const CLUB_SUFFIXES = ['', '', 'FC', 'EC', 'United', 'AC', 'SC'];

const STADIUM_NAMES = [
  'Arena Central', 'Estádio do Povo', 'Campo dos Leões', 'Pelegrine Arena', 'Estádio Municipal',
  'Parque das Nações', 'Vila Belmiro Nova', 'Estádio Horizonte', 'Arena Dourada', 'Campo do Estrela',
  'Estádio da Serra', 'Ninho das Águias', 'Estádio Beira-Rio Novo', 'Arena Metropolitana',
  'Estádio Independência', 'Campo do Futuro', 'Estádio dos Campeões', 'Arena da Capital',
];

const NICKNAMES = ['Leões', 'Águias', 'Tigres', 'Falcões', 'Gigantes', 'Estrelas', 'Vulcões', 'Corsários', 'Guerreiros', 'Halcões'];

export const COUNTRIES = [
  { id: 'ENG', name: 'Inglaterra', code: 'ENG', strength: 1.00, style: 'técnico' },
  { id: 'ESP', name: 'Espanha', code: 'ESP', strength: 0.97, style: 'técnico' },
  { id: 'GER', name: 'Alemanha', code: 'GER', strength: 0.96, style: 'físico' },
  { id: 'ITA', name: 'Itália', code: 'ITA', strength: 0.95, style: 'defensivo' },
  { id: 'BRA', name: 'Brasil', code: 'BRA', strength: 0.95, style: 'ofensivo' },
  { id: 'FRA', name: 'França', code: 'FRA', strength: 0.94, style: 'ofensivo' },
  { id: 'POR', name: 'Portugal', code: 'POR', strength: 0.90, style: 'técnico' },
  { id: 'NED', name: 'Holanda', code: 'NED', strength: 0.90, style: 'ofensivo' },
  { id: 'USA', name: 'Estados Unidos', code: 'USA', strength: 0.82, style: 'físico' },
];

// liga -> país (ids de COUNTRIES)
const LEAGUE_COUNTRY = {
  eng: 'ENG', esp: 'ESP', ita: 'ITA', ger: 'GER', fra: 'FRA',
  por: 'POR', ned: 'NED', bra: 'BRA', mls: 'USA',
};

export const POSITION_GROUPS = ['GK', 'DF', 'MF', 'FW'];
export const POSITIONS = ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST'];

// ---------------------------------------------------------------------------
// Atributos e overall
// ---------------------------------------------------------------------------
export const ATTR_KEYS = [
  // técnicos
  'fin', 'pas', 'dri', 'cro', 'pow', 'hd', 'mar', 'tlv', 'def',
  // físicos
  'vel', 'acc', 'agt', 'jmp', 'phy', 'sta',
  // mentais
  'pos', 'vis', 'cmp', 'con',
  // goleiro
  'ref', 'gkh', 'gkv',
];

/** Rótulos PT-BR dos atributos principais do jogador. */
export const ATTR_LABELS = {
  // técnicos
  fin: 'Finalização', pas: 'Passe', dri: 'Drible', cro: 'Cruzamento',
  pow: 'Poder de chute', hd: 'Cabeceio', mar: 'Marcação', tlv: 'Tiro livre', def: 'Defesa',
  // físicos
  vel: 'Velocidade', acc: 'Aceleração', agt: 'Agilidade', jmp: 'Salto', phy: 'Físico', sta: 'Resistência',
  // mentais
  pos: 'Posicionamento', vis: 'Visão', cmp: 'Frialdade', con: 'Concentração',
  // goleiro
  ref: 'Reflexos', gkh: 'Manuseio', gkv: 'Mergulho',
};

/**
 * Preenche atributos ausentes (saves/mundo antigos com os 7 originais)
 * derivando-os dos existentes, com jitter determinístico por id.
 */
export function ensurePlayerAttrs(p) {
  if (!p || !p.attrs) return p;
  const a = p.attrs;
  const n = (v) => clamp(Math.round(Number(v) || 0), 1, 99);
  const g = (k, d) => (Number.isFinite(Number(a[k])) ? Number(a[k]) : d);
  const vel = g('vel', 50), fin = g('fin', 50), pas = g('pas', 50);
  const dri = g('dri', 50), def = g('def', 50), phy = g('phy', 50), sta = g('sta', 50);
  const j = (k) => (hashStr(String(p.id || 'x') + k) % 13) - 6; // −6..+6
  if (!Number.isFinite(Number(a.hd))) a.hd = n(0.50 * phy + 0.35 * fin + 0.15 * def + j('hd'));
  if (!Number.isFinite(Number(a.pos))) a.pos = n(0.40 * fin + 0.35 * sta + 0.25 * def + j('pos'));
  if (!Number.isFinite(Number(a.pow))) a.pow = n(0.55 * phy + 0.45 * fin + j('pow'));
  if (!Number.isFinite(Number(a.vis))) a.vis = n(0.60 * pas + 0.40 * dri + j('vis'));
  if (!Number.isFinite(Number(a.ref))) {
    a.ref = p.position === 'GK'
      ? n(0.70 * def + 0.30 * sta + j('ref'))
      : n(0.45 * sta + 0.35 * def + 0.20 * vel + j('ref'));
  }
  // — expansão: técnicos / físicos / mentais / goleiro —
  const hd = g('hd', 50), pos = g('pos', 50), vis = g('vis', 50), ref = g('ref', 50);
  if (!Number.isFinite(Number(a.cro))) a.cro = n(0.50 * pas + 0.30 * dri + 0.20 * vel + j('cro'));
  if (!Number.isFinite(Number(a.mar))) a.mar = n(0.60 * def + 0.25 * pos + 0.15 * phy + j('mar'));
  if (!Number.isFinite(Number(a.tlv))) a.tlv = n(0.50 * fin + 0.30 * pas + 0.20 * dri + j('tlv'));
  if (!Number.isFinite(Number(a.acc))) a.acc = n(0.60 * vel + 0.25 * dri + 0.15 * sta + j('acc'));
  if (!Number.isFinite(Number(a.agt))) a.agt = n(0.50 * dri + 0.30 * vel + 0.20 * sta + j('agt'));
  if (!Number.isFinite(Number(a.jmp))) a.jmp = n(0.60 * phy + 0.25 * hd + 0.15 * vel + j('jmp'));
  if (!Number.isFinite(Number(a.cmp))) a.cmp = n(0.40 * vis + 0.30 * pos + 0.30 * sta + j('cmp'));
  if (!Number.isFinite(Number(a.con))) a.con = n(0.40 * sta + 0.30 * def + 0.30 * pos + j('con'));
  if (!Number.isFinite(Number(a.gkh))) a.gkh = n(0.50 * def + 0.30 * phy + 0.20 * sta + j('gkh'));
  if (!Number.isFinite(Number(a.gkv))) {
    a.gkv = p.position === 'GK'
      ? n(0.50 * ref + 0.30 * vel + 0.20 * phy + j('gkv'))
      : n(0.40 * vel + 0.30 * phy + 0.30 * sta + j('gkv'));
  }
  return p;
}

export const POSITION_WEIGHTS = {
  //            vel   fin   pas   dri   def   phy   sta | hd    pos   pow   vis   ref | cro   mar   tlv | acc   agt   jmp | cmp   con | gkh   gkv
  // GK: com a semântica nova (reflexos/manuseio/mergulho = atributos de goleiro),
  //     `defesa` de goleiro no documento é baixa — o peso migrou de def p/ ref/gkh/gkv.
  GK: { vel: 0.02, fin: 0.01, pas: 0.06, dri: 0.01, def: 0.03, phy: 0.06, sta: 0.06, hd: 0.01, pos: 0.10, pow: 0.02, vis: 0.03, ref: 0.27, cro: 0.00, mar: 0.01, tlv: 0.00, acc: 0.02, agt: 0.02, jmp: 0.04, cmp: 0.05, con: 0.05, gkh: 0.23, gkv: 0.21 },
  CB: { vel: 0.12, fin: 0.02, pas: 0.10, dri: 0.05, def: 0.36, phy: 0.25, sta: 0.10, hd: 0.10, pos: 0.07, pow: 0.03, vis: 0.02, ref: 0.01, cro: 0.01, mar: 0.13, tlv: 0.01, acc: 0.03, agt: 0.01, jmp: 0.08, cmp: 0.03, con: 0.05, gkh: 0.00, gkv: 0.00 },
  LB: { vel: 0.20, fin: 0.05, pas: 0.14, dri: 0.13, def: 0.24, phy: 0.13, sta: 0.11, hd: 0.04, pos: 0.06, pow: 0.05, vis: 0.05, ref: 0.01, cro: 0.08, mar: 0.07, tlv: 0.03, acc: 0.06, agt: 0.04, jmp: 0.02, cmp: 0.02, con: 0.03, gkh: 0.00, gkv: 0.00 },
  RB: { vel: 0.20, fin: 0.05, pas: 0.14, dri: 0.13, def: 0.24, phy: 0.13, sta: 0.11, hd: 0.04, pos: 0.06, pow: 0.05, vis: 0.05, ref: 0.01, cro: 0.08, mar: 0.07, tlv: 0.03, acc: 0.06, agt: 0.04, jmp: 0.02, cmp: 0.02, con: 0.03, gkh: 0.00, gkv: 0.00 },
  DM: { vel: 0.09, fin: 0.05, pas: 0.19, dri: 0.11, def: 0.27, phy: 0.18, sta: 0.11, hd: 0.05, pos: 0.07, pow: 0.04, vis: 0.08, ref: 0.01, cro: 0.02, mar: 0.09, tlv: 0.03, acc: 0.03, agt: 0.03, jmp: 0.03, cmp: 0.03, con: 0.06, gkh: 0.00, gkv: 0.00 },
  CM: { vel: 0.11, fin: 0.11, pas: 0.23, dri: 0.16, def: 0.14, phy: 0.13, sta: 0.12, hd: 0.04, pos: 0.08, pow: 0.05, vis: 0.11, ref: 0.01, cro: 0.05, mar: 0.03, tlv: 0.05, acc: 0.04, agt: 0.04, jmp: 0.02, cmp: 0.04, con: 0.05, gkh: 0.00, gkv: 0.00 },
  AM: { vel: 0.14, fin: 0.19, pas: 0.22, dri: 0.22, def: 0.05, phy: 0.09, sta: 0.09, hd: 0.03, pos: 0.10, pow: 0.07, vis: 0.13, ref: 0.01, cro: 0.05, mar: 0.00, tlv: 0.05, acc: 0.04, agt: 0.05, jmp: 0.01, cmp: 0.07, con: 0.04, gkh: 0.00, gkv: 0.00 },
  LW: { vel: 0.23, fin: 0.17, pas: 0.13, dri: 0.24, def: 0.05, phy: 0.10, sta: 0.08, hd: 0.04, pos: 0.09, pow: 0.08, vis: 0.08, ref: 0.01, cro: 0.09, mar: 0.00, tlv: 0.04, acc: 0.07, agt: 0.06, jmp: 0.02, cmp: 0.04, con: 0.03, gkh: 0.00, gkv: 0.00 },
  RW: { vel: 0.23, fin: 0.17, pas: 0.13, dri: 0.24, def: 0.05, phy: 0.10, sta: 0.08, hd: 0.04, pos: 0.09, pow: 0.08, vis: 0.08, ref: 0.01, cro: 0.09, mar: 0.00, tlv: 0.04, acc: 0.07, agt: 0.06, jmp: 0.02, cmp: 0.04, con: 0.03, gkh: 0.00, gkv: 0.00 },
  ST: { vel: 0.16, fin: 0.34, pas: 0.10, dri: 0.17, def: 0.03, phy: 0.15, sta: 0.05, hd: 0.12, pos: 0.11, pow: 0.10, vis: 0.05, ref: 0.01, cro: 0.02, mar: 0.00, tlv: 0.03, acc: 0.05, agt: 0.04, jmp: 0.07, cmp: 0.06, con: 0.04, gkh: 0.00, gkv: 0.00 },
};

export function computeOverall(player) {
  const w = POSITION_WEIGHTS[player.position] || POSITION_WEIGHTS.CM;
  let total = 0, wsum = 0;
  for (const k of ATTR_KEYS) {
    const v = clamp(Number(player.attrs?.[k] ?? 50), 1, 99);
    total += v * (w[k] ?? 0);
    wsum += (w[k] ?? 0);
  }
  return Math.round(total / (wsum || 1));
}

/** Força de um grupo posicional (para montar elenco equilibrado). */
function profileFor(position) {
  const base = {
    GK: { def: 8, phy: 3, pas: 2, sta: 1, vel: -4, fin: -14, dri: -6, ref: 26, hd: -14, pow: -8, vis: -6, pos: 0, cro: -10, mar: 2, tlv: -6, acc: 0, agt: 1, jmp: 2, cmp: 2, con: 4, gkh: 14, gkv: 12 },
    CB: { def: 8, phy: 6, vel: 1, pas: -1, fin: -10, dri: -4, sta: 1, hd: 10, pos: 2, pow: 2, vis: -6, ref: 1, cro: -4, mar: 8, tlv: 2, acc: 0, agt: -3, jmp: 6, cmp: 1, con: 3, gkh: -20, gkv: -18 },
    LB: { def: 4, vel: 6, sta: 3, fin: -6, dri: 2, pas: 2, hd: -2, pos: 3, pow: 2, vis: 2, ref: 0, cro: 6, mar: 4, tlv: 3, acc: 4, agt: 2, jmp: -1, cmp: 0, con: 2, gkh: -20, gkv: -18 },
    RB: { def: 4, vel: 6, sta: 3, fin: -6, dri: 2, pas: 2, hd: -2, pos: 3, pow: 2, vis: 2, ref: 0, cro: 6, mar: 4, tlv: 3, acc: 4, agt: 2, jmp: -1, cmp: 0, con: 2, gkh: -20, gkv: -18 },
    DM: { def: 5, phy: 4, pas: 2, fin: -5, vel: 1, hd: 0, pos: 4, pow: 0, vis: 4, ref: 0, cro: 1, mar: 6, tlv: 2, acc: 0, agt: 0, jmp: 0, cmp: 2, con: 4, gkh: -20, gkv: -18 },
    CM: { pas: 6, sta: 4, def: 1, fin: -1, hd: -2, pos: 4, pow: 1, vis: 6, ref: 0, cro: 3, mar: 1, tlv: 4, acc: 1, agt: 2, jmp: -1, cmp: 3, con: 4, gkh: -20, gkv: -18 },
    AM: { pas: 5, dri: 6, fin: 3, def: -4, hd: -6, pos: 7, pow: 4, vis: 8, ref: 0, cro: 3, mar: -4, tlv: 4, acc: 3, agt: 4, jmp: -3, cmp: 5, con: 2, gkh: -20, gkv: -18 },
    LW: { vel: 6, dri: 6, fin: 3, def: -5, hd: -6, pos: 6, pow: 5, vis: 4, ref: 0, cro: 7, mar: -5, tlv: 3, acc: 5, agt: 5, jmp: -3, cmp: 2, con: 1, gkh: -20, gkv: -18 },
    RW: { vel: 6, dri: 6, fin: 3, def: -5, hd: -6, pos: 6, pow: 5, vis: 4, ref: 0, cro: 7, mar: -5, tlv: 3, acc: 5, agt: 5, jmp: -3, cmp: 2, con: 1, gkh: -20, gkv: -18 },
    ST: { fin: 9, vel: 3, dri: 3, def: -6, pas: -2, hd: 9, pos: 8, pow: 8, vis: -3, ref: 0, cro: -2, mar: -6, tlv: 3, acc: 3, agt: 2, jmp: 6, cmp: 5, con: 2, gkh: -20, gkv: -18 },
  };
  return base[position] || {};
}

// ---------------------------------------------------------------------------
// Geração de clubes
// ---------------------------------------------------------------------------
function makeClubNames(rng) {
  const names = new Set();
  while (names.size < 24) {
    const root = pick(rng, CLUB_ROOTS);
    let name;
    const mode = rng();
    if (mode < 0.45) name = `${pick(rng, CLUB_PREFIXES)} ${root}`;
    else if (mode < 0.75) name = `${root} ${pick(rng, CLUB_SUFFIXES.filter(Boolean))}`;
    else name = root;
    names.add(name.replace(/\s+/g, ' ').trim());
  }
  return [...names];
}

function shortCode(name, used) {
  const words = name.split(/\s+/).filter((w) => w.length > 2 && !['FC', 'SC', 'AC', 'EC'].includes(w));
  let code = (words.map((w) => w[0]).join('') || name.slice(0, 3)).toUpperCase().slice(0, 3);
  if (code.length < 3) code = (code + name.replace(/\s/g, '')).toUpperCase().slice(0, 3);
  let c = code, i = 1;
  while (used.has(c)) { c = code.slice(0, 2) + i; i++; }
  used.add(c);
  return c;
}

function generateClubs(rng) {
  const clubs = [];
  let idx = 0;
  const usedCodes = new Set();
  for (const country of COUNTRIES) {
    const names = makeClubNames(rng);
    for (const division of [1, 2]) {
      const count = division === 1 ? 12 : 10;
      for (let i = 0; i < count; i++) {
        idx++;
        const name = names[(division - 1) * 10 + i];
        const repBase = division === 1 ? randInt(rng, 52, 82) : randInt(rng, 34, 56);
        const reputation = clamp(Math.round(repBase * country.strength), 30, 92);
        const palette = pickPalette(rng);
        clubs.push({
          id: `c_${country.id}_${division}_${String(i + 1).padStart(2, '0')}`,
          name,
          short: shortCode(name, usedCodes),
          country: country.id,
          division,
          reputation,
          nickname: pick(rng, NICKNAMES),
          stadium: {
            name: `${pick(rng, STADIUM_NAMES)}`,
            capacity: division === 1 ? randInt(rng, 12000, 52000) : randInt(rng, 5000, 16000),
          },
          colors: palette,
          budget: 0, // definido na criação da carreira
          credit: 0,
          board: { confidence: 65, objectives: [], firedLastSeason: false },
          fans: { satisfaction: 60 },
          reputationNat: Math.round(reputation * 0.9),
          reputationInt: Math.round(reputation * 0.55),
          titles: { league: 0, cup: 0, continental: 0 },
          aiManager: pick(rng, FIRST_NAMES) + ' ' + pick(rng, LAST_NAMES),
          crest: { seed: hashStr(name) % 100000 },
          finances: { wageBudget: 0, lastBalance: 0 },
        });
      }
    }
  }
  return clubs;
}

const PALETTES = [
  { primary: '#1e3a8a', secondary: '#f8fafc' },
  { primary: '#7f1d1d', secondary: '#fbbf24' },
  { primary: '#14532d', secondary: '#f8fafc' },
  { primary: '#3b0764', secondary: '#c4b5fd' },
  { primary: '#0f172a', secondary: '#f59e0b' },
  { primary: '#0c4a6e', secondary: '#f97316' },
  { primary: '#831843', secondary: '#fce7f3' },
  { primary: '#365314', secondary: '#fde047' },
  { primary: '#7c2d12', secondary: '#fed7aa' },
  { primary: '#1e40af', secondary: '#fca5a5' },
  { primary: '#4c1d95', secondary: '#a5f3fc' },
  { primary: '#155e75', secondary: '#fef08a' },
];

function pickPalette(rng) {
  const p = PALETTES[Math.floor(rng() * PALETTES.length) % PALETTES.length];
  return { primary: p.primary, secondary: p.secondary };
}

// ---------------------------------------------------------------------------
// Geração de jogadores
// ---------------------------------------------------------------------------
function squadSlots(division) {
  if (division === 1) {
    return ['GK', 'GK', 'CB', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'RW', 'ST', 'ST', 'CM', 'CB', 'ST'];
  }
  return ['GK', 'GK', 'CB', 'CB', 'LB', 'RB', 'DM', 'CM', 'CM', 'AM', 'LW', 'ST', 'ST', 'CB', 'RW', 'CM'];
}

function ageForRoster(rng) {
  const r = rng();
  if (r < 0.14) return randInt(rng, 17, 20);   // promessas
  if (r < 0.62) return randInt(rng, 21, 27);   // principais
  if (r < 0.9) return randInt(rng, 28, 31);    // experientes
  return randInt(rng, 32, 36);                 // veteranos
}

function generatePlayer(rng, { id, club, position, country, overallTarget, isStar }) {
  const age = ageForRoster(rng);
  const profile = profileFor(position);
  const attrs = {};
  for (const k of ATTR_KEYS) {
    let v = overallTarget + (profile[k] || 0) + randInt(rng, -7, 7);
    attrs[k] = clamp(Math.round(v), 20, 96);
  }
  // disciplina e agressividade (0-100)
  const discipline = randInt(rng, 40, 98);
  const aggression = randInt(rng, 35, 95);

  const potential = clamp(
    overallTarget + (age <= 21 ? randInt(rng, 6, 22) : age <= 25 ? randInt(rng, 2, 12) : randInt(rng, 0, 5)),
    30, 97
  );

  const first = pick(rng, FIRST_NAMES);
  const last = pick(rng, LAST_NAMES);
  const nationality = rng() < 0.78 ? country : pick(rng, COUNTRIES).id;

  const secondary = [];
  for (const p of POSITIONS) {
    if (p !== position && rng() < 0.18) secondary.push(p);
  }

  const player = {
    id,
    firstName: first,
    lastName: last,
    name: `${first} ${last}`,
    age,
    nationality,
    position,
    secondary: secondary.slice(0, 3),
    clubId: club.id,
    attrs,
    discipline,
    aggression,
    potential,
    foot: rng() < 0.72 ? 'Direito' : 'Esquerdo',
    height: randInt(rng, 165, 196),
    weight: randInt(rng, 62, 92),
    moral: randInt(rng, 55, 85),
    form: randInt(rng, 50, 80),
    experience: clamp(age * 3 + randInt(rng, -10, 25), 5, 99),
    fitness: 100,
    fatigue: 0,
    injury: null,          // {days, name}
    cards: { yellow: 0, red: 0 },
    contract: {
      years: randInt(rng, 1, 4),
      wage: 0,             // definido após overall
      releaseClause: 0,
    },
    seasonStats: { apps: 0, goals: 0, assists: 0, yellow: 0, red: 0, minutes: 0, ratingSum: 0 },
    career: [{ club: club.name, from: Math.max(16, age - randInt(rng, 1, 6)), to: age }],
    history: { clubs: [club.id], trophies: [], topScorer: false },
    youth: age <= 19,
    trainingFocus: 'auto',
    portrait: null,        // {src, zoom, x, y} quando editado pelo usuário
    portraitOverride: false,
  };
  player.overall = computeOverall(player);
  // Se alvo estrela, garante atributos mais altos
  if (isStar) {
    for (const k of ATTR_KEYS) player.attrs[k] = clamp(player.attrs[k] + randInt(rng, 2, 6), 30, 96);
    player.overall = computeOverall(player);
  }
  player.value = 0;   // calculado em players.js
  player.wage = 0;
  return player;
}

function generateFreeAgents(rng, count, idStart) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const position = pick(rng, ['GK', 'CB', 'LB', 'RB', 'DM', 'CM', 'AM', 'LW', 'RW', 'ST']);
    const fakeClub = { id: null, name: 'Sem clube' };
    const p = generatePlayer(rng, {
      id: `p_${String(idStart + i).padStart(4, '0')}`,
      club: fakeClub,
      position,
      country: pick(rng, COUNTRIES).id,
      overallTarget: randInt(rng, 44, 68),
      isStar: false,
    });
    p.clubId = null;
    p.career = [{ club: 'Sem clube', from: Math.max(16, p.age - 2), to: p.age }];
    p.contract.years = 0;
    list.push(p);
  }
  return list;
}

/**
 * Gera o mundo completo de forma determinística.
 * Mesmo seed => mesmos IDs e mesmos atributos (essencial para o banco de imagens).
 */
function stableRng(id, seed) {
  return mulberry32((hashStr(String(id)) ^ seed) >>> 0);
}

function splitName(full) {
  const parts = String(full).trim().split(/\s+/);
  if (parts.length === 1) return { first: parts[0], last: parts[0] };
  return { first: parts[0], last: parts.slice(1).join(' ') };
}

/**
 * Mundo completo determinístico a partir dos dados reais (js/data/world.js).
 * Mesmo seed => mesmos IDs e mesmos atributos (essencial para o banco de imagens).
 */
export function generateWorld(seed = WORLD_SEED) {
  const data = WORLD_DATA;
  const leagueTier = {};
  for (const l of data.leagues) leagueTier[l.id] = l.tier || 1;
  const clubs = [];
  const clubById = {};

  for (const c of data.clubs) {
    const rng = stableRng(c.id, seed);
    const country = c.league ? (LEAGUE_COUNTRY[c.league] || String(c.country || '').toUpperCase())
      : String(c.country || 'OUT').toUpperCase();
    const division = c.league ? (leagueTier[c.league] || 1) : 0; // 0 = contêiner, fora das ligas
    const club = {
      id: c.id,
      name: c.name,
      short: c.short || c.name.slice(0, 3).toUpperCase(),
      country,
      division,
      reputation: c.reputation || 50,
      nickname: c.nickname || '',
      stadium: {
        name: c.stadium?.name && c.stadium.name !== '—' ? c.stadium.name : c.name,
        capacity: c.stadium?.capacity || 30000,
        // fatos reais do estádio (club_facts) — capacidade real da fonte vs default de simulação
        venueQ: c.stadium?.venueQ ?? null,
        official: c.stadium?.official || 'sourced',
        sourced: !!c.stadium?.sourced,
        capacityReal: c.stadium?.capacityReal ?? null,
        opened: c.stadium?.opened ?? null,
      },
      colors: c.colors || { primary: '#1e3a8a', secondary: '#f8fafc' },
      budget: 0, // definido na criação da carreira
      credit: 0,
      board: { confidence: 65, objectives: [], firedLastSeason: false },
      fans: { satisfaction: 60 },
      reputationNat: Math.round((c.reputation || 50) * 0.9),
      reputationInt: Math.round((c.reputation || 50) * 0.55),
      titles: { league: 0, cup: 0, continental: 0 },
      aiManager: pick(rng, FIRST_NAMES) + ' ' + pick(rng, LAST_NAMES),
      crest: { seed: c.crest?.seed ?? (hashStr(c.id) % 100000) },
      finances: { wageBudget: 0, lastBalance: 0 },
      playable: !!c.playable,
      container: !!c.container,
      league: c.league || null,
    };
    clubs.push(club);
    clubById[club.id] = club;
  }

  const players = [];
  for (const r of data.players) {
    const rng = stableRng(r.id, seed);
    const club = clubById[r.club] || null;
    const { first, last } = splitName(r.name);
    const age = r.age || 24;
    const oa = r.oa || 50;
    const positions = r.pos ? [r.pos] : ['CM'];
    const secondary = (Array.isArray(r.sec) ? r.sec : []).filter((x) => x && x !== r.pos).slice(0, 3);
    const p = {
      id: r.id,
      firstName: first,
      lastName: last,
      name: r.name,
      shortName: r.short || r.name,
      age,
      nationality: r.nat || 'OUT',
      position: positions[0],
      secondary,
      clubId: club ? club.id : null,
      attrs: { ...(r.attrs || {}) },
      discipline: r.disc != null ? r.disc : 40 + (hashStr(r.id + 'd') % 58),
      aggression: r.agr != null ? r.agr : 55,
      potential: r.pot != null ? r.pot : Math.min(95, oa + 5),
      foot: r.foot === 'left' || r.foot === 'Esquerdo' ? 'Esquerdo' : 'Direito',
      height: r.h || 178,
      weight: r.w || 74,
      moral: 55 + (hashStr(r.id + 'm') % 31),
      form: 50 + (hashStr(r.id + 'f') % 31),
      experience: clamp(age * 3 + (hashStr(r.id + 'e') % 20), 5, 99),
      fitness: 100,
      fatigue: 0,
      injury: null,
      cards: { yellow: 0, red: 0 },
      contract: {
        years: club ? 1 + (hashStr(r.id + 'c') % 4) : 0,
        wage: 0, // calculado em players.js
        releaseClause: 0,
      },
      seasonStats: { apps: 0, goals: 0, assists: 0, yellow: 0, red: 0, minutes: 0, ratingSum: 0 },
      career: [{ club: club ? club.name : 'Sem clube', from: Math.max(16, age - 2), to: age }],
      history: { clubs: club ? [club.id] : [], trophies: [], topScorer: false },
      youth: age <= 19,
      trainingFocus: 'auto',
      portrait: null,
      portraitOverride: false,
      // proveniência dos dados reais
      src: r.src || null,
      oaSrc: r.oaSrc || null,
      clubSrc: r.clubSrc || null,
      attrsSrc: r.attrsSrc || null,
      dob: r.dob || null,
      sofifa: r.sofifa || null,
      valueEur: r.valueEur ?? null,   // referência FIFA 22 (€, nov/2021) — nunca inventada
      wageEur: r.wageEur ?? null,
    };
    p.overall = oa; // overall da fonte real (não recalculado)
    p.value = 0;    // calculado em players.js
    p.wage = 0;
    ensurePlayerAttrs(p); // backfill dos 5 atributos novos (mundo gerado com os 7 originais)
    players.push(p);
  }

  // reputação dos clubes jogáveis derivada dos overalls do elenco (dado real)
  const oaSum = {};
  const oaN = {};
  for (const p of players) {
    if (!p.clubId) continue;
    oaSum[p.clubId] = (oaSum[p.clubId] || 0) + p.overall;
    oaN[p.clubId] = (oaN[p.clubId] || 0) + 1;
  }
  for (const club of clubs) {
    if (!club.playable || !oaN[club.id]) continue;
    const avg = oaSum[club.id] / oaN[club.id];
    const rep = clamp(Math.round(avg * 1.05), 30, 92);
    club.reputation = rep;
    club.reputationNat = Math.round(rep * 0.9);
    club.reputationInt = Math.round(rep * 0.55);
  }

  return { clubs, players, seed };
}

/** Busca por nome ou ID no banco de jogadores (usado pelo editor de imagens). */
export function findPlayer(world, query) {
  const q = String(query).trim().toLowerCase();
  if (!q) return [];
  return world.players.filter((p) =>
    p.id.toLowerCase() === q ||
    p.name.toLowerCase().includes(q) ||
    p.lastName.toLowerCase() === q
  ).slice(0, 20);
}
