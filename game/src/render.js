// Everything the player sees: stone walls with depth, the lantern keeper,
// wraith sentries, the exit portal's beacon, the filling map, HUD and menus.

import { TILE } from './levels.js';
import { isWall } from './maze.js';
import { tileHash } from './rng.js';
import { tileCenter, toTile } from './entities.js';

export const VIEW = { x: 16, y: 80, w: 912, h: 624 };
export const PANEL = { x: 944, y: 80, w: 320, h: 624 };
const FONT = '"Trebuchet MS", Verdana, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panelBox(ctx, x, y, w, h, fill = 'rgba(10,28,36,0.92)') {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,94,0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawButton(ctx, b, mouse) {
  const hover = mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
  roundRect(ctx, b.x, b.y, b.w, b.h, 12);
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (b.primary) {
    grad.addColorStop(0, hover ? '#ffd98a' : '#f0c75e');
    grad.addColorStop(1, hover ? '#e0a83e' : '#c98f2b');
  } else {
    grad.addColorStop(0, hover ? '#2b5563' : '#1d404d');
    grad.addColorStop(1, hover ? '#1d404d' : '#142f3a');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = b.primary ? '#8a5f14' : 'rgba(240,199,94,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = b.primary ? '#3a2703' : '#f3e5c3';
  ctx.font = `bold ${b.fontSize || 20}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
}

function drawFloorTile(ctx, theme, tx, ty, sx, sy) {
  ctx.fillStyle = (tx + ty) % 2 === 0 ? theme.floorA : theme.floorB;
  ctx.fillRect(sx, sy, TILE, TILE);
  const h = tileHash(tx, ty, 7);
  ctx.fillStyle = 'rgba(90,70,40,0.16)';
  ctx.beginPath();
  ctx.arc(sx + 8 + h * 24, sy + 9 + tileHash(tx, ty, 8) * 22, 2.4, 0, Math.PI * 2);
  ctx.arc(sx + 26 - h * 14, sy + 30 - tileHash(tx, ty, 9) * 16, 1.7, 0, Math.PI * 2);
  ctx.fill();
  if (h > 0.86) {
    ctx.strokeStyle = 'rgba(90,70,40,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 6, sy + 30);
    ctx.lineTo(sx + 16, sy + 20);
    ctx.lineTo(sx + 24, sy + 26);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(70,54,30,0.18)';
  ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
}

function drawWallTile(ctx, theme, maze, tx, ty, sx, sy) {
  // Raised stone block: dark front lip, lighter top, bright rim toward floor.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(sx + 2, sy + 6, TILE, TILE);
  ctx.fillStyle = theme.wallFace;
  ctx.fillRect(sx, sy + 8, TILE, TILE - 8);
  ctx.fillStyle = theme.wallTop;
  ctx.fillRect(sx, sy, TILE, TILE - 8);
  const h = tileHash(tx, ty, 3);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.fillRect(sx + 4 + h * 18, sy + 4, 12, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  ctx.fillRect(sx + 6, sy + 18 + h * 8, 16, 4);
  if (tileHash(tx, ty, 4) > 0.62) {
    ctx.fillStyle = theme.moss;
    ctx.globalAlpha = 0.75;
    ctx.beginPath();
    ctx.arc(sx + 8 + h * 22, sy + 7, 5, 0, Math.PI * 2);
    ctx.arc(sx + 14 + h * 18, sy + 11, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 8);
  ctx.fillStyle = theme.wallEdge;
  if (!isWall(maze, tx, ty + 1)) ctx.fillRect(sx, sy + TILE - 11, TILE, 3);
  if (!isWall(maze, tx - 1, ty)) ctx.fillRect(sx, sy, 3, TILE - 8);
  if (!isWall(maze, tx + 1, ty)) ctx.fillRect(sx + TILE - 3, sy, 3, TILE - 8);
  if (!isWall(maze, tx, ty - 1)) ctx.fillRect(sx, sy, TILE, 3);
}

function drawGem(ctx, x, y, hue, t) {
  const colours = ['#57d9ff', '#ff7ab8', '#9dff70'];
  const bob = Math.sin(t * 3 + x * 0.05) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = colours[hue];
  ctx.shadowBlur = 14;
  ctx.fillStyle = colours[hue];
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, -2);
  ctx.lineTo(0, 12);
  ctx.lineTo(-8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(8, -2);
  ctx.lineTo(-8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKey(ctx, x, y, t) {
  const bob = Math.sin(t * 2.6) * 3;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.5);
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(-8, 0, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-1, 0);
  ctx.lineTo(15, 0);
  ctx.moveTo(10, 0);
  ctx.lineTo(10, 7);
  ctx.moveTo(15, 0);
  ctx.lineTo(15, 8);
  ctx.stroke();
  ctx.restore();
}

function drawHeart(ctx, x, y, size, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-13, -3, -8, -13, 0, -6);
  ctx.bezierCurveTo(8, -13, 13, -3, 0, 7);
  ctx.closePath();
  ctx.fillStyle = filled ? '#ff5d73' : 'rgba(255,93,115,0.22)';
  ctx.fill();
  if (filled) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-4, -5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawDoor(ctx, theme, sx, sy, door) {
  const lift = door.anim * (TILE - 6);
  ctx.fillStyle = '#3a2c18';
  ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
  ctx.save();
  ctx.beginPath();
  ctx.rect(sx, sy, TILE, TILE);
  ctx.clip();
  const grad = ctx.createLinearGradient(sx, sy, sx + TILE, sy);
  grad.addColorStop(0, '#8a5a24');
  grad.addColorStop(0.5, '#c98f3a');
  grad.addColorStop(1, '#8a5a24');
  ctx.fillStyle = grad;
  ctx.fillRect(sx + 4, sy + 2 - lift, TILE - 8, TILE - 2);
  ctx.strokeStyle = 'rgba(60,38,8,0.7)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(sx + 4 + i * (TILE - 8) / 4, sy + 2 - lift);
    ctx.lineTo(sx + 4 + i * (TILE - 8) / 4, sy + TILE - lift);
    ctx.stroke();
  }
  ctx.fillStyle = '#5c3d10';
  ctx.fillRect(sx + 4, sy + 9 - lift, TILE - 8, 4);
  ctx.fillRect(sx + 4, sy + TILE - 13 - lift, TILE - 8, 4);
  if (!door.open) {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2 - 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5c3d10';
    ctx.beginPath();
    ctx.arc(sx + TILE / 2, sy + TILE / 2 - 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(sx + TILE / 2 - 1.6, sy + TILE / 2 - 3, 3.2, 6);
  }
  ctx.restore();
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
}

function drawPortal(ctx, theme, x, y, t) {
  // Beacon of light so the way out is always marked, even across the maze.
  const beam = ctx.createLinearGradient(x, y - 230, x, y);
  beam.addColorStop(0, 'rgba(255,209,102,0)');
  beam.addColorStop(1, 'rgba(255,209,102,0.5)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 9, y - 230);
  ctx.lineTo(x + 9, y - 230);
  ctx.lineTo(x + 26, y + 10);
  ctx.lineTo(x - 26, y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = theme.accent;
  ctx.shadowBlur = 34;
  const swirl = ctx.createRadialGradient(0, -4, 2, 0, 0, 27);
  swirl.addColorStop(0, '#fff7dd');
  swirl.addColorStop(0.45, theme.accent);
  swirl.addColorStop(1, 'rgba(20,90,90,0.9)');
  ctx.fillStyle = swirl;
  ctx.beginPath();
  ctx.ellipse(0, -3, 19, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    const a = t * 2.2 + i * (Math.PI * 2 / 3);
    ctx.beginPath();
    ctx.ellipse(0, -3, 13, 19, 0, a, a + 1.5);
    ctx.stroke();
  }
  ctx.fillStyle = '#2c2113';
  ctx.fillRect(-23, 18, 46, 7);
  roundRect(ctx, -24, -48, 48, 19, 9);
  ctx.fillStyle = 'rgba(58,39,3,0.92)';
  ctx.fill();
  ctx.strokeStyle = '#f0c75e';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', 0, -34.5);
  ctx.restore();
}

function drawKeeper(ctx, player, t) {
  const bob = player.moving ? Math.abs(Math.sin(t * 11)) * 3 : Math.sin(t * 2.4) * 1.2;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.invuln > 0 && Math.floor(t * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(0, -bob);
  ctx.scale(player.facing, 1);
  // Cloak
  const cloak = ctx.createLinearGradient(0, -18, 0, 16);
  cloak.addColorStop(0, '#2e8f83');
  cloak.addColorStop(1, '#14524c');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -19);
  ctx.quadraticCurveTo(13, -14, 12, 4);
  ctx.quadraticCurveTo(11, 14, 6, 16);
  ctx.lineTo(-7, 16);
  ctx.quadraticCurveTo(-12, 12, -11, 2);
  ctx.quadraticCurveTo(-12, -14, 0, -19);
  ctx.fill();
  ctx.strokeStyle = '#f0c75e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  ctx.quadraticCurveTo(0, 16, 8, 12);
  ctx.stroke();
  // Hood and face
  ctx.fillStyle = '#1d6e64';
  ctx.beginPath();
  ctx.arc(0, -13, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(1.5, -12, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath();
  ctx.arc(4, -13, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b97a4e';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(3.4, -9.6, 2.4, 0.2, 2.4);
  ctx.stroke();
  // Scarf
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-7, -6, 14, 4.5);
  ctx.fillRect(-11, -5, 5, 10 + Math.sin(t * 6) * 1.6);
  // Arm and lantern
  const swing = player.moving ? Math.sin(t * 11) * 3 : Math.sin(t * 2.4) * 1.4;
  ctx.strokeStyle = '#14524c';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(7, -2);
  ctx.lineTo(15, 3 + swing * 0.4);
  ctx.stroke();
  ctx.save();
  ctx.translate(17, 7 + swing * 0.5);
  ctx.shadowColor = '#ffd98a';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ffe9ad';
  roundRect(ctx, -5, -6, 10, 13, 3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#6b4a12';
  ctx.lineWidth = 2;
  roundRect(ctx, -5, -6, 10, 13, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-3, -6);
  ctx.quadraticCurveTo(0, -12, 3, -6);
  ctx.stroke();
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath();
  ctx.ellipse(0, 1, 2.6, 4.2 + Math.sin(t * 13) * 0.7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawWraith(ctx, s, t) {
  ctx.save();
  ctx.translate(s.x, s.y + Math.sin(s.wobble) * 3);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 16 - Math.sin(s.wobble) * 3, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createLinearGradient(0, -20, 0, 16);
  body.addColorStop(0, s.mode === 'chase' ? '#5c1f3d' : '#2c2440');
  body.addColorStop(1, 'rgba(28,20,44,0.55)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -21);
  ctx.quadraticCurveTo(14, -16, 13, 2);
  for (let i = 0; i < 4; i++) {
    const x = 10 - i * 6.5;
    ctx.quadraticCurveTo(x - 3, 16 + Math.sin(t * 7 + i * 1.7 + s.wobble) * 3.4, x - 6.5, 9);
  }
  ctx.quadraticCurveTo(-14, -8, 0, -21);
  ctx.fill();
  ctx.shadowColor = s.mode === 'chase' ? '#ff4d6d' : '#b388ff';
  ctx.shadowBlur = 12;
  ctx.fillStyle = s.mode === 'chase' ? '#ff8098' : '#d1b3ff';
  ctx.beginPath();
  ctx.ellipse(-4.5, -11, 2.6, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5, -11, 2.6, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  if (s.mode === 'chase') {
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -28);
  }
  ctx.restore();
}

export function drawWorld(ctx, game) {
  const { level, config, camera, player } = game;
  const theme = config.theme;
  const maze = level.maze;
  ctx.save();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.clip();
  ctx.fillStyle = '#0a1c24';
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  ctx.translate(VIEW.x - camera.x, VIEW.y - camera.y);

  const tx0 = Math.max(0, toTile(camera.x) - 1);
  const ty0 = Math.max(0, toTile(camera.y) - 1);
  const tx1 = Math.min(maze.tw - 1, toTile(camera.x + VIEW.w) + 1);
  const ty1 = Math.min(maze.th - 1, toTile(camera.y + VIEW.h) + 1);
  for (let ty = ty0; ty <= ty1; ty++)
    for (let tx = tx0; tx <= tx1; tx++)
      if (!isWall(maze, tx, ty)) drawFloorTile(ctx, theme, tx, ty, tx * TILE, ty * TILE);

  // Entrance marker
  ctx.fillStyle = 'rgba(46,143,131,0.5)';
  ctx.beginPath();
  ctx.arc(tileCenter(level.start[0]), tileCenter(level.start[1]), 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eafff8';
  ctx.font = `bold 10px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('START', tileCenter(level.start[0]), tileCenter(level.start[1]) + 3.5);

  // Hint path: golden footprints toward the exit.
  if (game.hintPath && game.hintTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.hintTimer);
    game.hintPath.forEach(([tx, ty], i) => {
      if (i % 2) return;
      ctx.fillStyle = '#ffd166';
      ctx.shadowColor = '#ffd166';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(tileCenter(tx), tileCenter(ty), 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
  // Click-to-move trail
  if (player.clickPath && player.clickPath.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (const [tx, ty] of player.clickPath) {
      ctx.beginPath();
      ctx.arc(tileCenter(tx), tileCenter(ty), 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const gem of level.gems)
    if (!gem.taken) drawGem(ctx, tileCenter(gem.tx), tileCenter(gem.ty), gem.hue, game.time);
  if (level.heart && !level.heart.taken)
    drawHeart(ctx, tileCenter(level.heart.tx), tileCenter(level.heart.ty) + Math.sin(game.time * 3) * 3, 26);
  for (const key of level.keys)
    if (!key.taken) drawKey(ctx, tileCenter(key.tx), tileCenter(key.ty), game.time);

  // Walls and actors in row order so depth reads correctly.
  const actors = [
    ...level.sentries.map(s => ({ y: s.y, draw: () => drawWraith(ctx, s, game.time) })),
    { y: player.y, draw: () => drawKeeper(ctx, player, game.time) },
  ].sort((a, b) => a.y - b.y);
  let actorIdx = 0;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (isWall(maze, tx, ty)) drawWallTile(ctx, theme, maze, tx, ty, tx * TILE, ty * TILE);
    }
    for (const door of level.doors)
      if (door.ty === ty) drawDoor(ctx, theme, door.tx * TILE, door.ty * TILE, door);
    while (actorIdx < actors.length && actors[actorIdx].y < (ty + 1) * TILE) {
      actors[actorIdx].draw();
      actorIdx++;
    }
  }
  while (actorIdx < actors.length) actors[actorIdx++].draw();

  drawPortal(ctx, theme, tileCenter(level.exit[0]), tileCenter(level.exit[1]), game.time);
  game.particles.draw(ctx);
  ctx.restore();

  // Lantern light and darkness, in screen space.
  const px = VIEW.x + player.x - camera.x;
  const py = VIEW.y + player.y - camera.y;
  ctx.save();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.clip();
  const dark = ctx.createRadialGradient(px, py, 130, px, py, 560);
  dark.addColorStop(0, 'rgba(4,12,18,0)');
  dark.addColorStop(0.55, 'rgba(4,12,18,0.16)');
  dark.addColorStop(1, 'rgba(3,9,14,0.58)');
  ctx.fillStyle = dark;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  const glow = ctx.createRadialGradient(px, py, 4, px, py, 190);
  glow.addColorStop(0, 'rgba(255,217,138,0.30)');
  glow.addColorStop(1, 'rgba(255,217,138,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  if (game.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255,45,70,${game.hurtFlash * 0.32})`;
    ctx.fillRect(VIEW.x, VIEW.y, VIEW.w, VIEW.h);
  }
  // Off-screen exit arrow pinned to the view edge.
  const ex = VIEW.x + tileCenter(level.exit[0]) - camera.x;
  const ey = VIEW.y + tileCenter(level.exit[1]) - camera.y;
  if (ex < VIEW.x + 24 || ex > VIEW.x + VIEW.w - 24 || ey < VIEW.y + 24 || ey > VIEW.y + VIEW.h - 24) {
    const cx = Math.max(VIEW.x + 34, Math.min(VIEW.x + VIEW.w - 34, ex));
    const cy = Math.max(VIEW.y + 34, Math.min(VIEW.y + VIEW.h - 34, ey));
    const ang = Math.atan2(ey - cy, ex - cx);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9ad';
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('EXIT', cx, cy + 26);
  }
  ctx.restore();
  roundRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, 14);
  ctx.strokeStyle = 'rgba(240,199,94,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawMinimap(ctx, game) {
  const { level, config, player } = game;
  const maze = level.maze;
  const box = { x: PANEL.x + 18, y: PANEL.y + 52, w: PANEL.w - 36, h: 208 };
  ctx.fillStyle = '#08161e';
  roundRect(ctx, box.x - 6, box.y - 6, box.w + 12, box.h + 12, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,94,0.35)';
  ctx.stroke();
  const cell = Math.min(box.w / maze.tw, box.h / maze.th);
  const ox = box.x + (box.w - cell * maze.tw) / 2;
  const oy = box.y + (box.h - cell * maze.th) / 2;
  for (let ty = 0; ty < maze.th; ty++) {
    for (let tx = 0; tx < maze.tw; tx++) {
      const seen = level.explored[ty * maze.tw + tx];
      if (!seen) {
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
      } else if (isWall(maze, tx, ty)) {
        ctx.fillStyle = config.theme.wallFace;
      } else {
        ctx.fillStyle = '#e8d9ae';
      }
      ctx.fillRect(ox + tx * cell, oy + ty * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const dot = (tx, ty, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * cell, oy + (ty + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const door of level.doors)
    if (!door.open && level.explored[door.ty * maze.tw + door.tx]) dot(door.tx, door.ty, '#c98f3a', 4);
  for (const key of level.keys)
    if (!key.taken && level.explored[key.ty * maze.tw + key.tx]) dot(key.tx, key.ty, '#ffd166', 4);
  for (const s of level.sentries) {
    const tx = toTile(s.x), ty = toTile(s.y);
    if (level.explored[ty * maze.tw + tx]) dot(tx, ty, '#ff5d73', 3.6);
  }
  // The exit is always marked with a gold star: the way out is worth finding.
  const ex = ox + (level.exit[0] + 0.5) * cell;
  const ey = oy + (level.exit[1] + 0.5) * cell;
  ctx.save();
  ctx.translate(ex, ey);
  ctx.shadowColor = '#ffd166';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 3.4 : 7.5;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const pulse = 4.5 + Math.sin(game.time * 5) * 1.2;
  dot(toTile(player.x), toTile(player.y), '#2ee6a8', pulse);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (toTile(player.x) + 0.5) * cell, oy + (toTile(player.y) + 0.5) * cell, pulse, 0, Math.PI * 2);
  ctx.stroke();
}

function statPill(ctx, x, y, label, value, colour = '#f3e5c3', width = 132) {
  roundRect(ctx, x, y, width, 46, 10);
  ctx.fillStyle = 'rgba(10,28,36,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,94,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fc4bd';
  ctx.font = `bold 10px ${FONT}`;
  ctx.fillText(label, x + 12, y + 16);
  ctx.fillStyle = colour;
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(value, x + 12, y + 38);
}

export function drawHud(ctx, game) {
  const gemsGot = game.level.gems.filter(g => g.taken).length;
  statPill(ctx, 16, 16, `DEPTH ${game.levelNumber} · ${game.config.theme.name.toUpperCase()}`,
    `${game.levelNumber} / 8`, '#ffd166', 176);
  const lowTime = game.timeLeft < 20;
  statPill(ctx, 204, 16, 'TIME LEFT', formatTime(game.timeLeft), lowTime ? '#ff8098' : '#f3e5c3', 118);
  statPill(ctx, 334, 16, 'SCORE', String(game.score), '#f3e5c3', 118);
  statPill(ctx, 464, 16, 'GEMS', `${gemsGot} / ${game.level.gems.length}`, '#8be9ff', 108);
  statPill(ctx, 584, 16, 'STEPS', String(game.steps), '#f3e5c3', 108);
  statPill(ctx, 704, 16, 'KEYS', `${game.keysHeld} held`, '#ffd166', 108);
  // Hearts and timer bar on the right of the top strip.
  roundRect(ctx, 824, 16, 440, 46, 10);
  ctx.fillStyle = 'rgba(10,28,36,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,199,94,0.4)';
  ctx.stroke();
  for (let i = 0; i < game.maxHearts; i++)
    drawHeart(ctx, 856 + i * 34, 39, 26, i < game.hearts);
  const frac = Math.max(0, game.timeLeft / game.timeTotal);
  roundRect(ctx, 1052, 30, 196, 14, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  roundRect(ctx, 1052, 30, Math.max(14, 196 * frac), 14, 7);
  ctx.fillStyle = lowTime ? '#ff5d73' : '#f0c75e';
  ctx.fill();
}

export function drawPanel(ctx, game) {
  panelBox(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 17px ${SERIF}`;
  const exploredPct = Math.round(100 * game.level.exploredCount / (game.level.maze.tw * game.level.maze.th));
  ctx.fillText(`MAP · ${exploredPct}% explored`, PANEL.x + 18, PANEL.y + 32);
  drawMinimap(ctx, game);

  let y = PANEL.y + 300;
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 16px ${SERIF}`;
  ctx.fillText('QUEST', PANEL.x + 18, y);
  y += 24;
  ctx.fillStyle = '#e8f2ec';
  ctx.font = `15px ${FONT}`;
  const locked = game.level.doors.filter(d => !d.open).length;
  const quest = locked
    ? (game.keysHeld ? 'Unlock the golden door, then reach the EXIT portal.'
      : 'Find a golden key, unlock the door, reach the EXIT.')
    : 'Reach the glowing EXIT portal.';
  wrapText(ctx, quest, PANEL.x + 18, y, PANEL.w - 36, 20);
  y += 48;
  // Compass to the exit
  const ang = Math.atan2(
    tileCenter(game.level.exit[1]) - game.player.y,
    tileCenter(game.level.exit[0]) - game.player.x);
  const distTiles = Math.round(Math.hypot(
    tileCenter(game.level.exit[0]) - game.player.x,
    tileCenter(game.level.exit[1]) - game.player.y) / TILE);
  ctx.fillStyle = '#9fc4bd';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText('EXIT COMPASS', PANEL.x + 18, y);
  ctx.save();
  ctx.translate(PANEL.x + 52, y + 34);
  ctx.strokeStyle = 'rgba(240,199,94,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(ang);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(19, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#e8f2ec';
  ctx.font = `15px ${FONT}`;
  ctx.fillText(`Portal ${distTiles} tiles away`, PANEL.x + 92, y + 40);
  y += 78;
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 16px ${SERIF}`;
  ctx.fillText('TOOLS', PANEL.x + 18, y);
  y += 22;
  ctx.font = `14.5px ${FONT}`;
  ctx.fillStyle = '#e8f2ec';
  ctx.fillText(`Shift  Dash`, PANEL.x + 18, y);
  roundRect(ctx, PANEL.x + 150, y - 11, 132, 11, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fill();
  roundRect(ctx, PANEL.x + 150, y - 11, 132 * game.player.stamina, 11, 5);
  ctx.fillStyle = '#2ee6a8';
  ctx.fill();
  y += 26;
  ctx.fillStyle = '#e8f2ec';
  ctx.fillText(`H  Hint path   × ${game.hints}`, PANEL.x + 18, y);
  ctx.fillText(`F  Flare map   × ${game.flares}`, PANEL.x + 168, y);
  y += 34;
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 16px ${SERIF}`;
  ctx.fillText('CONTROLS', PANEL.x + 18, y);
  y += 22;
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = '#cfe3da';
  for (const line of [
    'WASD / Arrows — move',
    'Click a corridor — walk there',
    'P / Esc — pause      M — sound',
    'R — restart level',
  ]) {
    ctx.fillText(line, PANEL.x + 18, y);
    y += 21;
  }
  if (game.message && game.messageTimer > 0) {
    // Toast floats over the maze's lower edge, clear of the panel text.
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.messageTimer);
    ctx.font = `bold 17px ${FONT}`;
    const w = ctx.measureText(game.message).width + 44;
    panelBox(ctx, VIEW.x + (VIEW.w - w) / 2, VIEW.y + VIEW.h - 56, w, 42, 'rgba(58,39,3,0.94)');
    ctx.fillStyle = '#ffe9ad';
    ctx.textAlign = 'center';
    ctx.fillText(game.message, VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h - 28);
    ctx.restore();
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, y);
}

function overlayShade(ctx) {
  ctx.fillStyle = 'rgba(4,12,18,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
}

export function drawMenu(ctx, game) {
  overlayShade(ctx);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = '#f0c75e';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffe9ad';
  ctx.font = `bold 84px ${SERIF}`;
  ctx.fillText('LANTERN', 640, 138);
  ctx.fillText('LABYRINTH', 640, 222);
  ctx.restore();
  ctx.fillStyle = '#bfe6d8';
  ctx.font = `italic 21px ${SERIF}`;
  ctx.fillText('Eight depths of shifting stone. One lantern. Every wrong turn costs time.', 640, 262);
  ctx.fillStyle = '#e8f2ec';
  ctx.font = `16.5px ${FONT}`;
  ctx.fillText('Find golden keys, dodge the wraiths, gather gems and reach the EXIT portal', 640, 300);
  ctx.fillText('before your light runs out. Your map fills in as you explore.', 640, 324);
  for (const b of game.buttons) drawButton(ctx, b, game.mouse);
  ctx.fillStyle = '#9fc4bd';
  ctx.font = `14.5px ${FONT}`;
  ctx.fillText('WASD / Arrows or click to move · Shift dash · H hint path · F flare · P pause · M sound', 640, 692);
}

export function drawHelp(ctx, game) {
  overlayShade(ctx);
  panelBox(ctx, 340, 92, 600, 536);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 36px ${SERIF}`;
  ctx.fillText('How to play', 640, 152);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8f2ec';
  ctx.font = `17px ${FONT}`;
  const lines = [
    '•  Move with WASD / arrow keys, or click a corridor',
    '    and the keeper walks the shortest route there.',
    '•  The EXIT portal glows gold. Its beacon and the',
    '    compass always mark the way out.',
    '•  Golden doors need golden keys, hidden in branches.',
    '•  Wraiths patrol, then chase when you are near.',
    '    A touch costs a heart. Dash (Shift) to escape.',
    '•  Gems add score and +3 seconds. Hearts heal.',
    '•  H spends a hint to light the path for a few seconds.',
    '•  F fires a flare that reveals the map around you.',
    '•  Finish all 8 depths to reach the Heart and win.',
    '    Score rewards speed, gems and few steps.',
  ];
  let y = 198;
  for (const line of lines) { ctx.fillText(line, 392, y); y += 31; }
  for (const b of game.buttons) drawButton(ctx, b, game.mouse);
}

export function drawPause(ctx, game) {
  overlayShade(ctx);
  panelBox(ctx, 440, 190, 400, 340);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 44px ${SERIF}`;
  ctx.fillText('Paused', 640, 262);
  ctx.fillStyle = '#cfe3da';
  ctx.font = `16px ${FONT}`;
  ctx.fillText(`Level ${game.levelNumber} · ${game.config.theme.name} · ${formatTime(game.timeLeft)} left`, 640, 296);
  for (const b of game.buttons) drawButton(ctx, b, game.mouse);
}

export function drawLevelComplete(ctx, game) {
  overlayShade(ctx);
  panelBox(ctx, 390, 130, 500, 460);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `bold 42px ${SERIF}`;
  ctx.fillText(`Depth ${game.levelNumber} cleared!`, 640, 196);
  const stars = game.lastStars || 1;
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(640 + (i - 1) * 64, 248);
    ctx.fillStyle = i < stars ? '#ffd166' : 'rgba(255,209,102,0.2)';
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = i < stars ? 16 : 0;
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 12 : 27;
      const a = -Math.PI / 2 + k * Math.PI / 5;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e8f2ec';
  ctx.font = `19px ${FONT}`;
  const rows = [
    ['Time left', formatTime(game.timeLeft)],
    ['Steps taken', String(game.steps)],
    ['Gems gathered', `${game.level.gems.filter(g => g.taken).length} / ${game.level.gems.length}`],
    ['Time bonus', `+${game.lastBonus || 0}`],
    ['Total score', String(game.score)],
  ];
  let y = 318;
  for (const [label, value] of rows) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fc4bd';
    ctx.fillText(label, 480, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f3e5c3';
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(value, 800, y);
    ctx.font = `19px ${FONT}`;
    y += 36;
  }
  for (const b of game.buttons) drawButton(ctx, b, game.mouse);
}

export function drawGameOver(ctx, game, victory) {
  overlayShade(ctx);
  panelBox(ctx, 390, 140, 500, 440);
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = victory ? '#ffd166' : '#ff5d73';
  ctx.shadowBlur = 26;
  ctx.fillStyle = victory ? '#ffe9ad' : '#ffb3c2';
  ctx.font = `bold 52px ${SERIF}`;
  ctx.fillText(victory ? 'You reached the Heart!' : 'The light went out', 640, 222);
  ctx.restore();
  ctx.fillStyle = '#e8f2ec';
  ctx.font = `18px ${FONT}`;
  ctx.fillText(victory
    ? 'All eight depths cleared. The labyrinth bows to you.'
    : `You fell on depth ${game.levelNumber} of 8. The maze reshapes itself…`, 640, 262);
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`Final score  ${game.score}`, 640, 322);
  ctx.font = `17px ${FONT}`;
  ctx.fillStyle = '#cfe3da';
  ctx.fillText(`Best score  ${game.bestScore}    ·    Gems  ${game.totalGems}    ·    Steps  ${game.totalSteps}`, 640, 356);
  for (const b of game.buttons) drawButton(ctx, b, game.mouse);
}
