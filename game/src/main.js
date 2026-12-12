// Lantern Labyrinth: game state, input, the main loop and level flow.
// Move with WASD/arrows or click-to-walk; dash, hint and flare are tools
// that change the route; wraiths, locked doors and the clock punish detours.

import { TILE, DIFFICULTIES, levelConfig } from './levels.js';
import { findPath } from './maze.js';
import { buildLevel, blockedDoorSet, moveCircle, updateSentry, Particles, tileCenter, toTile } from './entities.js';
import { SoundBoard } from './audio.js';
import {
  VIEW, drawWorld, drawHud, drawPanel, drawMenu, drawHelp, drawPause,
  drawLevelComplete, drawGameOver,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
document.getElementById('fallback').style.display = 'none';

const game = {
  state: 'menu', // menu | help | playing | paused | complete | over | victory
  time: 0,
  levelNumber: 1,
  difficulty: DIFFICULTIES[1],
  config: null,
  level: null,
  player: null,
  camera: { x: 0, y: 0 },
  particles: new Particles(),
  sound: new SoundBoard(),
  score: 0,
  bestScore: Number(localStorage.getItem('lantern-labyrinth-best') || 0),
  hearts: 3,
  maxHearts: 3,
  keysHeld: 0,
  steps: 0,
  totalSteps: 0,
  totalGems: 0,
  timeLeft: 0,
  timeTotal: 1,
  hints: 3,
  flares: 2,
  hintPath: null,
  hintTimer: 0,
  message: '',
  messageTimer: 0,
  hurtFlash: 0,
  shake: 0,
  lastBonus: 0,
  lastStars: 1,
  mouse: { x: -99, y: -99 },
  buttons: [],
  keys: new Set(),
  stepAccumulator: 0,
  seedBase: Math.floor(Math.random() * 1e9),
};

function say(text) {
  game.message = text;
  game.messageTimer = 2.6;
}

function startRun(difficulty) {
  game.difficulty = difficulty;
  game.score = 0;
  game.totalSteps = 0;
  game.totalGems = 0;
  game.maxHearts = difficulty.hearts;
  game.hearts = difficulty.hearts;
  game.hints = 3;
  game.flares = 2;
  game.seedBase = Math.floor(Math.random() * 1e9);
  startLevel(1);
}

function startLevel(levelNumber) {
  game.levelNumber = levelNumber;
  game.config = levelConfig(levelNumber);
  const seed = game.seedBase + levelNumber * 7919;
  game.level = buildLevel(game.config, seed, game.difficulty);
  game.player = {
    x: tileCenter(game.level.start[0]),
    y: tileCenter(game.level.start[1]),
    facing: 1,
    moving: false,
    invuln: 0,
    stamina: 1,
    clickPath: [],
  };
  game.keysHeld = 0;
  game.steps = 0;
  game.timeTotal = Math.round(game.config.seconds * game.difficulty.timeScale);
  game.timeLeft = game.timeTotal;
  game.hintPath = null;
  game.hintTimer = 0;
  game.particles = new Particles();
  updateCamera(1);
  markExplored(3.6);
  game.state = 'playing';
  say(`Depth ${levelNumber}: ${game.config.theme.name}`);
}

function markExplored(radiusTiles) {
  const { level, player } = game;
  const cx = player.x / TILE, cy = player.y / TILE;
  const r = Math.ceil(radiusTiles);
  for (let ty = Math.floor(cy) - r; ty <= Math.floor(cy) + r; ty++) {
    for (let tx = Math.floor(cx) - r; tx <= Math.floor(cx) + r; tx++) {
      if (tx < 0 || ty < 0 || tx >= level.maze.tw || ty >= level.maze.th) continue;
      if (Math.hypot(tx + 0.5 - cx, ty + 0.5 - cy) > radiusTiles) continue;
      const i = ty * level.maze.tw + tx;
      if (!level.explored[i]) { level.explored[i] = 1; level.exploredCount++; }
    }
  }
}

function updateCamera(snap = 0) {
  const mazeW = game.level.maze.tw * TILE;
  const mazeH = game.level.maze.th * TILE;
  const targetX = Math.max(0, Math.min(Math.max(0, mazeW - VIEW.w), game.player.x - VIEW.w / 2));
  const targetY = Math.max(0, Math.min(Math.max(0, mazeH - VIEW.h), game.player.y - VIEW.h / 2));
  const k = snap ? 1 : 0.12;
  game.camera.x += (targetX - game.camera.x) * k;
  game.camera.y += (targetY - game.camera.y) * k;
  if (mazeW < VIEW.w) game.camera.x = (mazeW - VIEW.w) / 2;
  if (mazeH < VIEW.h) game.camera.y = (mazeH - VIEW.h) / 2;
}

function layoutButtons() {
  const b = [];
  const add = (x, y, w, h, label, action, primary = false, fontSize = 20) =>
    b.push({ x, y, w, h, label, action, primary, fontSize });
  if (game.state === 'menu') {
    DIFFICULTIES.forEach((d, i) => {
      const chosen = game.difficulty.id === d.id;
      add(370 + i * 190, 356, 176, 52, (chosen ? '● ' : '') + d.label,
        () => { game.difficulty = d; game.sound.click(); }, chosen, 19);
    });
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    add(490, 438, 300, 62, '▶  Start Adventure', () => { game.sound.ensure(); startRun(game.difficulty); }, true, 24);
    add(490, 516, 300, 50, 'How to Play', () => { game.state = 'help'; game.sound.click(); });
    add(490, 578, 300, 50, game.sound.muted ? 'Sound: Off' : 'Sound: On',
      () => { game.sound.muted = !game.sound.muted; game.sound.click(); });
  } else if (game.state === 'help') {
    add(520, 556, 240, 52, 'Back', () => { game.state = 'menu'; game.sound.click(); }, true);
  } else if (game.state === 'paused') {
    add(520, 330, 240, 54, 'Resume', () => { game.state = 'playing'; game.sound.click(); }, true);
    add(520, 398, 240, 50, 'Restart Level', () => { startLevel(game.levelNumber); });
    add(520, 462, 240, 50, 'Quit to Menu', () => { game.state = 'menu'; game.sound.click(); });
  } else if (game.state === 'complete') {
    const last = game.levelNumber >= 8;
    add(500, 506, 280, 58, last ? 'Claim the Heart ✦' : `Descend to Depth ${game.levelNumber + 1}`,
      () => { if (last) finishRun(true); else startLevel(game.levelNumber + 1); }, true, 21);
  } else if (game.state === 'over' || game.state === 'victory') {
    add(500, 410, 280, 58, 'Play Again', () => startRun(game.difficulty), true, 22);
    add(500, 482, 280, 50, 'Main Menu', () => { game.state = 'menu'; game.sound.click(); });
  }
  game.buttons = b;
}

function finishRun(victory) {
  game.state = victory ? 'victory' : 'over';
  if (game.score > game.bestScore) {
    game.bestScore = game.score;
    localStorage.setItem('lantern-labyrinth-best', String(game.bestScore));
  }
  if (victory) game.sound.victory(); else game.sound.gameOver();
}

function completeLevel() {
  game.lastBonus = Math.round(game.timeLeft) * 5;
  game.score += 500 + game.lastBonus;
  const gemsGot = game.level.gems.filter(g => g.taken).length;
  game.lastStars = 1
    + (game.timeLeft > game.timeTotal * 0.35 ? 1 : 0)
    + (gemsGot >= Math.ceil(game.level.gems.length * 0.7) ? 1 : 0);
  game.hints = Math.min(5, game.hints + 1);
  game.flares = Math.min(4, game.flares + 1);
  game.sound.levelClear();
  game.particles.burst(game.player.x, game.player.y - 10, '#ffd166', 42, 150, 1.1, 3.6);
  game.state = 'complete';
}

function hurtPlayer(cause) {
  if (game.player.invuln > 0) return;
  game.hearts--;
  game.player.invuln = 2;
  game.hurtFlash = 1;
  game.shake = 9;
  game.sound.hurt();
  game.particles.burst(game.player.x, game.player.y, '#ff5d73', 20, 120, 0.8, 3.4);
  if (game.hearts <= 0) { finishRun(false); return; }
  say(cause === 'time' ? 'Out of time! A heart burns away…' : 'A wraith touched you!');
  if (cause === 'time') game.timeLeft = 45;
}

function useHint() {
  if (game.state !== 'playing') return;
  if (game.hints <= 0) { say('No hints left — trust the compass.'); return; }
  const path = findPath(game.level.maze, toTile(game.player.x), toTile(game.player.y),
    game.level.exit[0], game.level.exit[1], blockedDoorSet(game.level));
  if (!path) { say('A locked door blocks the way — find a key.'); return; }
  game.hints--;
  game.score = Math.max(0, game.score - 50);
  game.hintPath = path;
  game.hintTimer = 4;
  game.sound.hint();
  say('The lantern remembers the way…');
}

function useFlare() {
  if (game.state !== 'playing') return;
  if (game.flares <= 0) { say('No flares left.'); return; }
  game.flares--;
  markExplored(8.5);
  game.sound.flare();
  game.particles.burst(game.player.x, game.player.y - 16, '#ffe9ad', 30, 170, 0.9, 3);
  say('Flare! The map blooms around you.');
}

function updatePlaying(dt) {
  const { player, level } = game;
  game.timeLeft -= dt;
  if (game.timeLeft <= 0) { game.timeLeft = 0; hurtPlayer('time'); if (game.state !== 'playing') return; }
  player.invuln = Math.max(0, player.invuln - dt);
  game.hurtFlash = Math.max(0, game.hurtFlash - dt * 1.6);
  game.hintTimer = Math.max(0, game.hintTimer - dt);

  let dx = 0, dy = 0;
  if (game.keys.has('arrowleft') || game.keys.has('a')) dx -= 1;
  if (game.keys.has('arrowright') || game.keys.has('d')) dx += 1;
  if (game.keys.has('arrowup') || game.keys.has('w')) dy -= 1;
  if (game.keys.has('arrowdown') || game.keys.has('s')) dy += 1;
  const dashing = (game.keys.has('shift') || game.keys.has(' ')) && player.stamina > 0.05 && (dx || dy);
  if (dashing) {
    player.stamina = Math.max(0, player.stamina - dt * 0.55);
    if (Math.random() < 0.7) game.particles.drift(player.x, player.y + 10, '#2ee6a8');
  } else {
    player.stamina = Math.min(1, player.stamina + dt * 0.32);
  }
  const speed = dashing ? 330 : 205;

  if (dx || dy) {
    player.clickPath = [];
    const len = Math.hypot(dx, dy);
    moveCircle(level, player, (dx / len) * speed * dt, (dy / len) * speed * dt, 13);
    if (dx) player.facing = dx > 0 ? 1 : -1;
    player.moving = true;
  } else if (player.clickPath.length) {
    const [tx, ty] = player.clickPath[0];
    const gx = tileCenter(tx), gy = tileCenter(ty);
    const vx = gx - player.x, vy = gy - player.y;
    const dist = Math.hypot(vx, vy);
    if (dist < 4) player.clickPath.shift();
    else {
      moveCircle(level, player, (vx / dist) * speed * dt, (vy / dist) * speed * dt, 13);
      if (Math.abs(vx) > 2) player.facing = vx > 0 ? 1 : -1;
    }
    player.moving = true;
  } else {
    player.moving = false;
  }

  if (player.moving) {
    game.stepAccumulator += speed * dt;
    if (game.stepAccumulator > TILE) {
      game.stepAccumulator -= TILE;
      game.steps++;
      game.totalSteps++;
      game.sound.step();
    }
    if (Math.random() < 0.25) game.particles.drift(player.x, player.y + 12, 'rgba(255,233,173,0.8)');
  }

  markExplored(3.6);
  updateCamera();

  for (const door of level.doors) {
    if (door.open && door.anim < 1) door.anim = Math.min(1, door.anim + dt * 1.6);
    if (!door.open) {
      const d = Math.hypot(tileCenter(door.tx) - player.x, tileCenter(door.ty) - player.y);
      if (d < TILE * 1.15) {
        if (game.keysHeld > 0) {
          game.keysHeld--;
          door.open = true;
          game.sound.door();
          game.score += 150;
          say('The golden door grinds open!');
          game.particles.burst(tileCenter(door.tx), tileCenter(door.ty), '#ffd166', 24, 110, 0.9, 3.4);
        } else if (!door.warned || game.time - door.warned > 3) {
          door.warned = game.time;
          say('Locked! Find a golden key.');
        }
      }
    }
  }
  for (const key of level.keys) {
    if (!key.taken && Math.hypot(tileCenter(key.tx) - player.x, tileCenter(key.ty) - player.y) < 26) {
      key.taken = true;
      game.keysHeld++;
      game.score += 200;
      game.sound.key();
      say('Golden key! Find the locked door.');
      game.particles.burst(tileCenter(key.tx), tileCenter(key.ty), '#ffd166', 22, 100, 0.8, 3.2);
    }
  }
  for (const gem of level.gems) {
    if (!gem.taken && Math.hypot(tileCenter(gem.tx) - player.x, tileCenter(gem.ty) - player.y) < 24) {
      gem.taken = true;
      game.totalGems++;
      game.score += 100;
      game.timeLeft += 3;
      game.sound.gem();
      game.particles.burst(tileCenter(gem.tx), tileCenter(gem.ty),
        ['#57d9ff', '#ff7ab8', '#9dff70'][gem.hue], 16, 90, 0.7, 3);
    }
  }
  if (level.heart && !level.heart.taken &&
      Math.hypot(tileCenter(level.heart.tx) - player.x, tileCenter(level.heart.ty) - player.y) < 26) {
    level.heart.taken = true;
    if (game.hearts < game.maxHearts) { game.hearts++; say('A spare heart!'); }
    else { game.score += 250; say('Full hearts — +250 score.'); }
    game.sound.heart();
    game.particles.burst(tileCenter(level.heart.tx), tileCenter(level.heart.ty), '#ff5d73', 20, 100, 0.8, 3.2);
  }
  for (const sentry of level.sentries) {
    updateSentry(level, sentry, player, dt);
    if (Math.hypot(sentry.x - player.x, sentry.y - player.y) < 27) {
      hurtPlayer('wraith');
      if (game.state !== 'playing') return;
      // The wraith recoils to a far corridor after striking.
      const floors = [];
      for (let ty = 1; ty < level.maze.th; ty += 2)
        for (let tx = 1; tx < level.maze.tw; tx += 2) floors.push([tx, ty]);
      const far = floors.filter(([tx, ty]) =>
        Math.hypot(tileCenter(tx) - player.x, tileCenter(ty) - player.y) > TILE * 9);
      if (far.length) {
        const [tx, ty] = far[Math.floor(Math.random() * far.length)];
        sentry.x = tileCenter(tx);
        sentry.y = tileCenter(ty);
        sentry.path = [];
      }
    }
  }
  if (Math.hypot(tileCenter(level.exit[0]) - player.x, tileCenter(level.exit[1]) - player.y) < 24) {
    completeLevel();
  }
}

function draw() {
  ctx.clearRect(0, 0, 1280, 720);
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#0d2733');
  bg.addColorStop(1, '#07131a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1280, 720);
  ctx.save();
  if (game.shake > 0) {
    ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
    game.shake *= 0.86;
    if (game.shake < 0.4) game.shake = 0;
  }
  drawHud(ctx, game);
  drawWorld(ctx, game);
  drawPanel(ctx, game);
  ctx.restore();
  layoutButtons();
  if (game.state === 'menu') drawMenu(ctx, game);
  else if (game.state === 'help') drawHelp(ctx, game);
  else if (game.state === 'paused') drawPause(ctx, game);
  else if (game.state === 'complete') drawLevelComplete(ctx, game);
  else if (game.state === 'over') drawGameOver(ctx, game, false);
  else if (game.state === 'victory') drawGameOver(ctx, game, true);
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.05, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  game.time += dt;
  game.messageTimer = Math.max(0, game.messageTimer - dt);
  if (game.state === 'playing') updatePlaying(dt);
  else if (game.state === 'menu' || game.state === 'help') {
    // The menu drifts over a living maze behind the title.
    game.camera.x = Math.max(0, Math.min(game.level.maze.tw * TILE - VIEW.w,
      (game.level.maze.tw * TILE - VIEW.w) / 2 + Math.sin(game.time * 0.14) * 60));
    game.camera.y = Math.max(0, Math.min(game.level.maze.th * TILE - VIEW.h,
      (game.level.maze.th * TILE - VIEW.h) / 2 + Math.cos(game.time * 0.11) * 34));
    for (const s of game.level.sentries) updateSentry(game.level, s, game.player, dt);
    if (Math.random() < 0.3)
      game.particles.drift(game.player.x + (Math.random() - 0.5) * 500,
        game.player.y + (Math.random() - 0.5) * 320, 'rgba(255,217,138,0.7)');
  }
  game.particles.update(dt);
  game.sound.updateMusic(dt, game.state === 'playing');
  draw();
  requestAnimationFrame(frame);
}

function canvasPos(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (720 / rect.height),
  };
}

canvas.addEventListener('mousemove', (event) => { game.mouse = canvasPos(event); });
canvas.addEventListener('mousedown', (event) => {
  game.sound.ensure();
  const pos = canvasPos(event);
  game.mouse = pos;
  for (const b of game.buttons) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      b.action();
      return;
    }
  }
  if (game.state === 'playing' &&
      pos.x >= VIEW.x && pos.x <= VIEW.x + VIEW.w &&
      pos.y >= VIEW.y && pos.y <= VIEW.y + VIEW.h) {
    const tx = toTile(pos.x - VIEW.x + game.camera.x);
    const ty = toTile(pos.y - VIEW.y + game.camera.y);
    const path = findPath(game.level.maze, toTile(game.player.x), toTile(game.player.y),
      tx, ty, blockedDoorSet(game.level));
    if (path && path.length > 1) {
      game.player.clickPath = path.slice(1);
      game.sound.click();
    }
  }
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  game.keys.add(key);
  if (key === 'm') { game.sound.muted = !game.sound.muted; say(game.sound.muted ? 'Sound off' : 'Sound on'); }
  if ((key === 'p' || key === 'escape')) {
    if (game.state === 'playing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'playing';
  }
  if (key === 'h') useHint();
  if (key === 'f') useFlare();
  if (key === 'r' && (game.state === 'playing' || game.state === 'paused')) startLevel(game.levelNumber);
  if (key === 'enter') {
    if (game.state === 'menu') { game.sound.ensure(); startRun(game.difficulty); }
    else if (game.state === 'complete') {
      if (game.levelNumber >= 8) finishRun(true); else startLevel(game.levelNumber + 1);
    } else if (game.state === 'over' || game.state === 'victory') startRun(game.difficulty);
  }
});
window.addEventListener('keyup', (event) => game.keys.delete(event.key.toLowerCase()));

// Deep links: ?level=3&seed=42 opens that depth; ?state=menu|help picks a
// screen. Handy for sharing a maze and for taking the entry screenshots.
function applyUrlOptions() {
  const params = new URLSearchParams(location.search);
  if (params.has('seed')) game.seedBase = Number(params.get('seed')) || game.seedBase;
  const diff = DIFFICULTIES.find(d => d.id === params.get('difficulty'));
  if (diff) game.difficulty = diff;
  game.config = levelConfig(1);
  game.level = buildLevel(game.config, game.seedBase + 7919, game.difficulty);
  game.player = {
    x: tileCenter(game.level.start[0]), y: tileCenter(game.level.start[1]),
    facing: 1, moving: false, invuln: 0, stamina: 1, clickPath: [],
  };
  game.timeTotal = game.config.seconds;
  game.timeLeft = game.config.seconds;
  markExplored(3.6);
  updateCamera(1);
  if (params.has('level')) {
    game.maxHearts = game.difficulty.hearts;
    game.hearts = game.difficulty.hearts;
    startLevel(Math.max(1, Math.min(12, Number(params.get('level')) || 1)));
    const explore = Number(params.get('explore') || 0);
    if (explore > 0) {
      // Walk the solution part-way so the map, steps and clock tell a story.
      const path = game.level.solution;
      const upto = Math.floor(path.length * Math.min(0.92, explore));
      for (let i = 0; i <= upto; i++) {
        game.player.x = tileCenter(path[i][0]);
        game.player.y = tileCenter(path[i][1]);
        markExplored(3.6);
      }
      game.steps = upto;
      game.totalSteps = upto;
      game.timeLeft = Math.max(20, game.timeTotal - upto * 1.4);
      game.score = 100 * Math.floor(upto / 9);
      for (const gem of game.level.gems.slice(0, 2)) gem.taken = true;
      updateCamera(1);
    }
    if (params.get('hint') === '1') {
      game.hintPath = findPath(game.level.maze, toTile(game.player.x), toTile(game.player.y),
        game.level.exit[0], game.level.exit[1], blockedDoorSet(game.level));
      game.hintTimer = 99;
    }
  }
  const wanted = params.get('state');
  if (wanted === 'menu' || wanted === 'help') game.state = wanted;
  else if (wanted === 'paused' && params.has('level')) game.state = 'paused';
  else if (wanted === 'complete' && params.has('level')) {
    game.lastBonus = Math.round(game.timeLeft) * 5;
    game.score += 500 + game.lastBonus;
    game.lastStars = 3;
    game.state = 'complete';
  }
}

applyUrlOptions();
requestAnimationFrame(frame);
