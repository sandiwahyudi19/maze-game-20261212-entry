// Maze generation and pathfinding. A recursive-backtracker carves a perfect
// maze over a cell grid, then a few walls are knocked through ("braiding")
// so loops exist and a wraith can be dodged instead of cornering you.

import { makeRng } from './rng.js';

export const WALL = 1;
export const FLOOR = 0;

export function generateMaze(cellsW, cellsH, braid, seed) {
  const rng = makeRng(seed);
  const tw = cellsW * 2 + 1;
  const th = cellsH * 2 + 1;
  const tiles = new Uint8Array(tw * th).fill(WALL);
  const at = (x, y) => y * tw + x;
  const visited = new Uint8Array(cellsW * cellsH);
  const stack = [[0, 0]];
  visited[0] = 1;
  tiles[at(1, 1)] = FLOOR;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => [cx + dx, cy + dy, dx, dy])
      .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < cellsW && ny < cellsH && !visited[ny * cellsW + nx]);
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = rng.pick(options);
    tiles[at(cx * 2 + 1 + dx, cy * 2 + 1 + dy)] = FLOOR;
    tiles[at(nx * 2 + 1, ny * 2 + 1)] = FLOOR;
    visited[ny * cellsW + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: open some interior walls that separate two floors.
  for (let y = 1; y < th - 1; y++) {
    for (let x = 1; x < tw - 1; x++) {
      if (tiles[at(x, y)] !== WALL) continue;
      const horiz = tiles[at(x - 1, y)] === FLOOR && tiles[at(x + 1, y)] === FLOOR;
      const vert = tiles[at(x, y - 1)] === FLOOR && tiles[at(x, y + 1)] === FLOOR;
      if ((horiz || vert) && rng.chance(braid)) tiles[at(x, y)] = FLOOR;
    }
  }
  return { tiles, tw, th, cellsW, cellsH, rng };
}

export function isWall(maze, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= maze.tw || ty >= maze.th) return true;
  return maze.tiles[ty * maze.tw + tx] === WALL;
}

// Breadth-first distances over floor tiles. `blocked` is an optional Set of
// "x,y" keys (locked doors) treated as walls.
export function bfsDistances(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.tw * maze.th).fill(-1);
  const queue = [sx, sy];
  dist[sy * maze.tw + sx] = 0;
  for (let head = 0; head < queue.length; head += 2) {
    const x = queue[head], y = queue[head + 1];
    const d = dist[y * maze.tw + x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isWall(maze, nx, ny)) continue;
      if (blocked && blocked.has(nx + ',' + ny)) continue;
      if (dist[ny * maze.tw + nx] !== -1) continue;
      dist[ny * maze.tw + nx] = d + 1;
      queue.push(nx, ny);
    }
  }
  return dist;
}

// Shortest tile path from A to B (inclusive), or null when unreachable.
export function findPath(maze, sx, sy, gx, gy, blocked = null) {
  if (sx === gx && sy === gy) return [[sx, sy]];
  const prev = new Int32Array(maze.tw * maze.th).fill(-2);
  const queue = [sx, sy];
  prev[sy * maze.tw + sx] = -1;
  for (let head = 0; head < queue.length; head += 2) {
    const x = queue[head], y = queue[head + 1];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (isWall(maze, nx, ny)) continue;
      if (blocked && blocked.has(nx + ',' + ny) && !(nx === gx && ny === gy)) continue;
      if (prev[ny * maze.tw + nx] !== -2) continue;
      prev[ny * maze.tw + nx] = y * maze.tw + x;
      if (nx === gx && ny === gy) {
        const path = [];
        let cur = gy * maze.tw + gx;
        while (cur !== -1) {
          path.push([cur % maze.tw, Math.floor(cur / maze.tw)]);
          cur = prev[cur];
        }
        return path.reverse();
      }
      queue.push(nx, ny);
    }
  }
  return null;
}

export function floorTiles(maze) {
  const out = [];
  for (let y = 0; y < maze.th; y++)
    for (let x = 0; x < maze.tw; x++)
      if (!isWall(maze, x, y)) out.push([x, y]);
  return out;
}

export function deadEnds(maze) {
  return floorTiles(maze).filter(([x, y]) => {
    let open = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
      if (!isWall(maze, x + dx, y + dy)) open++;
    return open === 1;
  });
}
