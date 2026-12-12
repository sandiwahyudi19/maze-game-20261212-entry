// Level table and colour themes. Each depth of the labyrinth is bigger,
// darker and better guarded than the one above it, and wears its own stone.

export const TILE = 40;

export const THEMES = [
  { name: 'Mossgate', wallTop: '#2e6f63', wallFace: '#17473f', wallEdge: '#3f8a76',
    floorA: '#cdbb93', floorB: '#bfae84', accent: '#f0c75e', glow: '#ffd98a', moss: '#57a773' },
  { name: 'Violet Deep', wallTop: '#5b4a8a', wallFace: '#372a5c', wallEdge: '#7a63b8',
    floorA: '#c9b8a6', floorB: '#b7a48f', accent: '#ffb3e2', glow: '#ffd1ec', moss: '#8a6fd6' },
  { name: 'Ember Halls', wallTop: '#8a4a35', wallFace: '#5c2d1e', wallEdge: '#b06a48',
    floorA: '#d3b48f', floorB: '#bf9f76', accent: '#ffb347', glow: '#ffcf87', moss: '#c96f3f' },
  { name: 'Frost Vault', wallTop: '#3d6e8f', wallFace: '#244a63', wallEdge: '#5b93b8',
    floorA: '#c3cfd4', floorB: '#aebfc6', accent: '#aee7ff', glow: '#d8f4ff', moss: '#7fc4d8' },
  { name: 'Sunken Gold', wallTop: '#7a6428', wallFace: '#4f3f16', wallEdge: '#a3873a',
    floorA: '#d6c08e', floorB: '#c2a976', accent: '#ffe27a', glow: '#fff0b0', moss: '#9aa04e' },
  { name: 'Rose Crypt', wallTop: '#8a3d57', wallFace: '#5c2438', wallEdge: '#b85b7d',
    floorA: '#d0b3a4', floorB: '#bb9c8c', accent: '#ffb3c2', glow: '#ffd6de', moss: '#c26a86' },
  { name: 'Night Garden', wallTop: '#2c5c46', wallFace: '#183c2c', wallEdge: '#418065',
    floorA: '#b9bd93', floorB: '#a4a87f', accent: '#b8ffb0', glow: '#e2ffd8', moss: '#6fce8f' },
  { name: 'The Heart', wallTop: '#6e2f4f', wallFace: '#451b31', wallEdge: '#9c4670',
    floorA: '#cbb09b', floorB: '#b69a83', accent: '#ffd166', glow: '#ffe6a8', moss: '#d66a9c' },
];

// cellsW/cellsH are maze cells; the tile grid is 2*cells+1 in each axis.
export const LEVELS = [
  { cellsW: 10, cellsH: 7,  sentries: 1, gems: 6,  doors: 1, seconds: 150, braid: 0.10 },
  { cellsW: 11, cellsH: 8,  sentries: 1, gems: 7,  doors: 1, seconds: 165, braid: 0.10 },
  { cellsW: 12, cellsH: 8,  sentries: 2, gems: 8,  doors: 1, seconds: 180, braid: 0.12 },
  { cellsW: 13, cellsH: 9,  sentries: 2, gems: 9,  doors: 2, seconds: 195, braid: 0.12 },
  { cellsW: 14, cellsH: 10, sentries: 3, gems: 10, doors: 2, seconds: 210, braid: 0.14 },
  { cellsW: 15, cellsH: 10, sentries: 3, gems: 11, doors: 2, seconds: 225, braid: 0.14 },
  { cellsW: 16, cellsH: 11, sentries: 4, gems: 12, doors: 3, seconds: 240, braid: 0.16 },
  { cellsW: 17, cellsH: 12, sentries: 5, gems: 14, doors: 3, seconds: 270, braid: 0.16 },
];

export const DIFFICULTIES = [
  { id: 'story',     label: 'Story',     timeScale: 1.5, sentryScale: 0.75, hearts: 5,
    blurb: 'A gentle stroll. More time, slower wraiths.' },
  { id: 'adventure', label: 'Adventure', timeScale: 1.0, sentryScale: 1.0,  hearts: 3,
    blurb: 'The intended descent. Every wrong turn costs.' },
  { id: 'nightmare', label: 'Nightmare', timeScale: 0.75, sentryScale: 1.25, hearts: 2,
    blurb: 'Thin light, fast wraiths, no mercy.' },
];

export function levelConfig(levelNumber) {
  const idx = Math.min(levelNumber - 1, LEVELS.length - 1);
  const base = LEVELS[idx];
  const extra = Math.max(0, levelNumber - LEVELS.length);
  return {
    ...base,
    cellsW: base.cellsW + extra,
    cellsH: base.cellsH + Math.floor(extra / 2),
    sentries: base.sentries + Math.floor(extra / 2),
    seconds: base.seconds + extra * 15,
    theme: THEMES[idx % THEMES.length],
    isFinale: levelNumber === LEVELS.length,
  };
}
