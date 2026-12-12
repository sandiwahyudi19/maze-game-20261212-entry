// Who and what lives in the maze: placing the exit, locked doors, keys,
// gems and wraith sentries, then moving the keeper and the wraiths.

import { TILE } from './levels.js';
import { generateMaze, bfsDistances, findPath, floorTiles, deadEnds, isWall } from './maze.js';

export const tileCenter = (t) => t * TILE + TILE / 2;
export const toTile = (px) => Math.floor(px / TILE);

export function buildLevel(config, seed, difficulty) {
  const maze = generateMaze(config.cellsW, config.cellsH, config.braid, seed);
  const rng = maze.rng;
  const start = [1, 1];
  const dist = bfsDistances(maze, start[0], start[1]);
  const distAt = (x, y) => dist[y * maze.tw + x];

  // The exit portal sits on the floor tile farthest from the entrance.
  let exit = start, best = -1;
  for (const [x, y] of floorTiles(maze)) {
    if (distAt(x, y) > best) { best = distAt(x, y); exit = [x, y]; }
  }
  const solution = findPath(maze, start[0], start[1], exit[0], exit[1]) || [start, exit];

  // Locked doors block the solution route; each key hides in a side branch
  // reachable before its door, so the level is always solvable in order.
  const doors = [];
  const keys = [];
  const taken = new Set([start.join(','), exit.join(',')]);
  for (let i = 0; i < config.doors; i++) {
    const frac = (i + 1) / (config.doors + 1);
    let idx = Math.floor(solution.length * frac);
    let doorTile = null;
    while (idx < solution.length - 2 && !doorTile) {
      const [x, y] = solution[idx];
      if (!taken.has(x + ',' + y) && distAt(x, y) > 6) doorTile = [x, y];
      idx++;
    }
    if (!doorTile) break;
    doors.push({ tx: doorTile[0], ty: doorTile[1], open: false, anim: 0 });
    taken.add(doorTile.join(','));
    const blocked = new Set(doors.filter(d => !d.open).map(d => d.tx + ',' + d.ty));
    const reach = bfsDistances(maze, start[0], start[1], blocked);
    const ends = deadEnds(maze).filter(([x, y]) =>
      reach[y * maze.tw + x] > 4 && !taken.has(x + ',' + y));
    const pool = ends.length ? ends : floorTiles(maze).filter(([x, y]) =>
      reach[y * maze.tw + x] > 4 && !taken.has(x + ',' + y));
    if (pool.length) {
      pool.sort((a, b) => reach[b[1] * maze.tw + b[0]] - reach[a[1] * maze.tw + a[0]]);
      const keyTile = pool[Math.floor(rng.range(0, Math.min(4, pool.length)))];
      keys.push({ tx: keyTile[0], ty: keyTile[1], taken: false });
      taken.add(keyTile.join(','));
    }
  }

  // Gems reward exploring dead ends; a spare heart hides in one of them too.
  const gems = [];
  const gemPool = rng.shuffle(deadEnds(maze).filter(([x, y]) => !taken.has(x + ',' + y)));
  for (const [x, y] of gemPool) {
    if (gems.length >= config.gems) break;
    gems.push({ tx: x, ty: y, taken: false, hue: rng.pick([0, 1, 2]) });
    taken.add(x + ',' + y);
  }
  let heart = null;
  const heartPool = gemPool.slice(gems.length);
  if (heartPool.length && rng.chance(0.8)) {
    heart = { tx: heartPool[0][0], ty: heartPool[0][1], taken: false };
    taken.add(heart.tx + ',' + heart.ty);
  }

  // Wraith sentries spawn far from the entrance and never on the exit.
  const sentries = [];
  const far = rng.shuffle(floorTiles(maze).filter(([x, y]) =>
    distAt(x, y) > 14 && !taken.has(x + ',' + y)));
  for (const [x, y] of far) {
    if (sentries.length >= config.sentries) break;
    if (sentries.some(s => Math.abs(s.tx - x) + Math.abs(s.ty - y) < 6)) continue;
    sentries.push({
      x: tileCenter(x), y: tileCenter(y), tx: x, ty: y,
      path: [], repath: rng.range(0, 0.5), speed: 92 * difficulty.sentryScale,
      wobble: rng.range(0, Math.PI * 2), mode: 'patrol',
    });
  }

  return {
    maze, start, exit, solution, doors, keys, gems, heart, sentries,
    explored: new Uint8Array(maze.tw * maze.th),
    exploredCount: 0,
    floorCount: floorTiles(maze).length,
  };
}

export function blockedDoorSet(level) {
  return new Set(level.doors.filter(d => !d.open).map(d => d.tx + ',' + d.ty));
}

function collides(level, x, y, r) {
  const maze = level.maze;
  const x0 = toTile(x - r), x1 = toTile(x + r);
  const y0 = toTile(y - r), y1 = toTile(y + r);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      const solid = isWall(maze, tx, ty) ||
        level.doors.some(d => !d.open && d.tx === tx && d.ty === ty);
      if (!solid) continue;
      const nx = Math.max(tx * TILE, Math.min(x, tx * TILE + TILE));
      const ny = Math.max(ty * TILE, Math.min(y, ty * TILE + TILE));
      if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
    }
  }
  return false;
}

// Move a circle through the maze, sliding along walls axis by axis.
export function moveCircle(level, body, dx, dy, radius) {
  if (!collides(level, body.x + dx, body.y, radius)) body.x += dx;
  if (!collides(level, body.x, body.y + dy, radius)) body.y += dy;
}

export function updateSentry(level, sentry, player, dt) {
  sentry.wobble += dt * 3;
  sentry.repath -= dt;
  const stx = toTile(sentry.x), sty = toTile(sentry.y);
  const ptx = toTile(player.x), pty = toTile(player.y);
  if (sentry.repath <= 0) {
    sentry.repath = 0.45;
    const toPlayer = findPath(level.maze, stx, sty, ptx, pty, blockedDoorSet(level));
    if (toPlayer && toPlayer.length <= 9) {
      sentry.mode = 'chase';
      sentry.path = toPlayer.slice(1);
    } else {
      sentry.mode = 'patrol';
      if (!sentry.path.length) {
        const floors = floorTiles(level.maze);
        for (let tries = 0; tries < 12; tries++) {
          const [gx, gy] = floors[Math.floor(Math.random() * floors.length)];
          const p = findPath(level.maze, stx, sty, gx, gy, blockedDoorSet(level));
          if (p && p.length > 4 && p.length < 22) { sentry.path = p.slice(1); break; }
        }
      }
    }
  }
  if (!sentry.path.length) return;
  const [tx, ty] = sentry.path[0];
  const gx = tileCenter(tx), gy = tileCenter(ty);
  const dx = gx - sentry.x, dy = gy - sentry.y;
  const len = Math.hypot(dx, dy);
  const speed = sentry.speed * (sentry.mode === 'chase' ? 1.18 : 0.72);
  if (len < 3) { sentry.path.shift(); return; }
  sentry.x += (dx / len) * speed * dt;
  sentry.y += (dy / len) * speed * dt;
}

export class Particles {
  constructor() { this.list = []; }
  burst(x, y, colour, count = 14, speed = 90, life = 0.7, size = 3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 26,
        life: life * (0.6 + Math.random() * 0.7), age: 0, colour,
        size: size * (0.6 + Math.random() * 0.8),
      });
    }
  }
  drift(x, y, colour) {
    this.list.push({
      x: x + (Math.random() - 0.5) * 26, y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 14, vy: -18 - Math.random() * 22,
      life: 1.1, age: 0, colour, size: 2.2,
    });
  }
  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      p.vx *= 0.98;
    }
    this.list = this.list.filter(p => p.age < p.life);
  }
  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}
