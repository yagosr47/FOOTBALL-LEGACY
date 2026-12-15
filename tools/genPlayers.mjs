// tools/genPlayers.mjs — gera assets/players/*.svg + manifest.json (retratos individuais únicos)
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'fs';
import { join } from 'path';
import { generateWorld, WORLD_SEED } from '../js/database.js';
import { portraitSVG } from '../js/portraits.js';

const OUT = join('assets', 'players');
if (!existsSync('assets')) mkdirSync('assets');
if (existsSync(OUT)) rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const world = generateWorld(WORLD_SEED);
const clubsById = {};
for (const c of world.clubs) clubsById[c.id] = c;

const manifest = { generated: new Date().toISOString(), seed: WORLD_SEED, players: [] };
let count = 0;

for (const p of world.players) {
  const n = String(p.id).match(/(\d+)$/)?.[1];
  if (!n) continue; // jogadores gerados em runtime usam retrato procedural
  const num = String(parseInt(n, 10)).padStart(4, '0');
  const club = p.clubId ? clubsById[p.clubId] : null;
  const svg = portraitSVG(p, club);
  writeFileSync(join(OUT, `player_${num}.svg`), svg, 'utf8');
  manifest.players.push({
    id: p.id,
    file: `assets/players/player_${num}.svg`,
    name: p.name,
    position: p.position,
    overall: p.overall,
    club: club ? club.name : 'Sem clube',
  });
  count++;
}

writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1), 'utf8');
console.log(`Gerados ${count} retratos em ${OUT}/`);
