// Every image the game shows is painted here, at load, with the 2D canvas: a small tile atlas of
// block textures, an isometric icon per block for the hotbar, and the crack stages the mining overlay
// steps through. No image files, no network request.
import THREE from './three.js';
import { GRASS, WOOD, STONE, PLANK, CRYSTAL } from './blocks.js';

const TILE = 16;
const COLS = 4;
const ROWS = 4;
const CRACK_SIZE = 32;

/** A tiny deterministic generator so a reload paints exactly the same textures. */
function seeded(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function speckle(ctx, random, palette, count) {
  for (let i = 0; i < count; i += 1) {
    ctx.fillStyle = palette[Math.floor(random() * palette.length)];
    ctx.fillRect(Math.floor(random() * TILE), Math.floor(random() * TILE), 1, 1);
  }
}

function grassTop(ctx, random) {
  ctx.fillStyle = '#6da848';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, random, ['#79b453', '#639b40', '#84bd5c', '#5b913c', '#71ad4c'], 130);
  // A few blades so the turf reads as turf, not noise.
  for (let i = 0; i < 8; i += 1) {
    const x = Math.floor(random() * TILE);
    const y = Math.floor(random() * (TILE - 3));
    ctx.fillStyle = random() > 0.5 ? '#8cc764' : '#4f8434';
    ctx.fillRect(x, y, 1, 2 + Math.floor(random() * 2));
  }
}

function soil(ctx, random, base) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, random, ['#8a6341', '#6d4b2e', '#94704b', '#5d3e25', '#7d5838'], 120);
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = random() > 0.5 ? '#a07a52' : '#563a22';
    ctx.fillRect(Math.floor(random() * (TILE - 2)), Math.floor(random() * (TILE - 2)), 2, 1);
  }
}

function grassSide(ctx, random) {
  soil(ctx, random, '#7b5638');
  // Turf spills over the top edge in a ragged fringe.
  for (let x = 0; x < TILE; x += 1) {
    const depth = 3 + (random() < 0.45 ? 1 + Math.floor(random() * 4) : 0);
    for (let y = 0; y < depth; y += 1) {
      ctx.fillStyle = y < 2 ? '#6da848' : '#5b913c';
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = '#8cc764';
  for (let x = 0; x < TILE; x += 2) ctx.fillRect(x, 0, 1, 1);
}

function woodTop(ctx, random) {
  ctx.fillStyle = '#a9804e';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, random, ['#b58a57', '#9a7345', '#b98f5c'], 40);
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 1;
  for (const radius of [2, 4, 6]) {
    ctx.beginPath();
    ctx.arc(8, 8, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#6a4c2b';
  ctx.fillRect(7, 7, 2, 2);
  ctx.fillStyle = '#c49a66';
  ctx.fillRect(8, 6, 1, 4);
}

function woodSide(ctx, random) {
  ctx.fillStyle = '#6b4a2d';
  ctx.fillRect(0, 0, TILE, TILE);
  for (let x = 0; x < TILE; x += 1) {
    const shade = random();
    ctx.fillStyle = shade < 0.2 ? '#5a3d24' : shade < 0.4 ? '#7c5836' : shade < 0.55 ? '#866040' : '#6b4a2d';
    ctx.fillRect(x, 0, 1, TILE);
  }
  // Two knots and a little bark break-up.
  for (let knot = 0; knot < 2; knot += 1) {
    const cx = 2 + Math.floor(random() * (TILE - 4));
    const cy = 2 + Math.floor(random() * (TILE - 4));
    ctx.fillStyle = '#4a321e';
    ctx.fillRect(cx, cy, 2, 3);
    ctx.fillStyle = '#8f6843';
    ctx.fillRect(cx + 1, cy + 1, 1, 1);
  }
  ctx.fillStyle = '#4f3620';
  for (let x = 1; x < TILE; x += 4) ctx.fillRect(x, 0, 1, 1 + Math.floor(random() * 2));
}

function stoneFace(ctx, random) {
  ctx.fillStyle = '#7d838f';
  ctx.fillRect(0, 0, TILE, TILE);
  speckle(ctx, random, ['#888f9b', '#717884', '#959ba6', '#666d79', '#7f8793'], 140);
  for (let i = 0; i < 4; i += 1) {
    let x = Math.floor(random() * TILE);
    let y = Math.floor(random() * TILE);
    ctx.fillStyle = '#5a606b';
    for (let step = 0; step < 4; step += 1) {
      ctx.fillRect(x, y, 1, 1);
      x += random() > 0.5 ? 1 : -1;
      y += 1;
      if (x < 0 || x >= TILE || y >= TILE) break;
    }
  }
}

function plankFace(ctx, random) {
  ctx.fillStyle = '#b4885a';
  ctx.fillRect(0, 0, TILE, TILE);
  for (let x = 0; x < TILE; x += 1) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(124, 87, 49, 0.28)' : 'rgba(208, 161, 109, 0.3)';
    ctx.fillRect(x, 0, 1, TILE);
  }
  // Three boards, seams and nails.
  ctx.fillStyle = '#6d4e2c';
  for (const y of [5, 10]) ctx.fillRect(0, y, TILE, 1);
  ctx.fillStyle = '#4a3826';
  for (const [x, y] of [[2, 2], [13, 2], [2, 7], [13, 7], [2, 12], [13, 12]]) ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = '#c79a68';
  for (let i = 0; i < 5; i += 1) ctx.fillRect(Math.floor(random() * TILE), 1 + Math.floor(random() * 4) * 5, 1, 3);
}

function crystalFace(ctx, random) {
  ctx.fillStyle = '#45d8c3';
  ctx.fillRect(0, 0, TILE, TILE);
  // Facets: bright shards cut across a darker body.
  const shards = [
    [[0, 0], [7, 0], [3, 8]],
    [[8, 0], [16, 0], [16, 6], [11, 4]],
    [[0, 9], [4, 4], [6, 14], [1, 16]],
    [[16, 7], [16, 16], [7, 16], [10, 10]],
    [[6, 16], [9, 6], [13, 16]],
  ];
  for (let i = 0; i < shards.length; i += 1) {
    ctx.beginPath();
    ctx.moveTo(shards[i][0][0], shards[i][0][1]);
    for (const [x, y] of shards[i].slice(1)) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? '#8ff7e8' : '#2aae9d';
    ctx.fill();
  }
  ctx.fillStyle = '#d6fffa';
  for (const [x, y] of [[3, 2], [12, 3], [7, 8], [10, 12], [2, 12]]) ctx.fillRect(x, y, 1, 1);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fillRect(5, 1, 1, 3);
  ctx.fillRect(13, 8, 1, 2);
}

/** Paint one tile per (kind, face): face 0 is up, 1 is a side, 2 is down. */
function paintTile(ctx, kind, face, x, y) {
  const random = seeded(kind * 971 + face * 131 + 17);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.rect(0, 0, TILE, TILE);
  ctx.clip();
  if (kind === GRASS) {
    if (face === 0) grassTop(ctx, random);
    else if (face === 1) grassSide(ctx, random);
    else soil(ctx, random, '#5d412b');
  } else if (kind === WOOD) {
    if (face === 1) woodSide(ctx, random);
    else if (face === 0) woodTop(ctx, random);
    else {
      woodTop(ctx, random);
      ctx.fillStyle = 'rgba(55, 35, 18, 0.22)';
      ctx.fillRect(0, 0, TILE, TILE);
    }
  } else if (kind === STONE) {
    stoneFace(ctx, random);
    if (face !== 0) {
      ctx.fillStyle = face === 2 ? 'rgba(25, 30, 42, 0.18)' : 'rgba(25, 30, 42, 0.06)';
      ctx.fillRect(0, 0, TILE, TILE);
    }
  } else if (kind === PLANK) {
    plankFace(ctx, random);
    if (face === 0) {
      ctx.fillStyle = 'rgba(255, 230, 190, 0.1)';
      ctx.fillRect(0, 0, TILE, TILE);
    } else if (face === 2) {
      ctx.fillStyle = 'rgba(60, 40, 18, 0.15)';
      ctx.fillRect(0, 0, TILE, TILE);
    }
  } else if (kind === CRYSTAL) {
    crystalFace(ctx, random);
    if (face !== 0) {
      ctx.fillStyle = face === 2 ? 'rgba(10, 70, 80, 0.2)' : 'rgba(10, 70, 80, 0.07)';
      ctx.fillRect(0, 0, TILE, TILE);
    }
  }
  ctx.restore();
}

/** Paint a block face into an isometric icon face, then shade it. */
function iconFace(ctx, tile, origin, u, v, shade) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.transform(u[0] / TILE, u[1] / TILE, v[0] / TILE, v[1] / TILE, origin[0], origin[1]);
  ctx.drawImage(tile, 0, 0);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(origin[0], origin[1]);
  ctx.lineTo(origin[0] + u[0], origin[1] + u[1]);
  ctx.lineTo(origin[0] + u[0] + v[0], origin[1] + u[1] + v[1]);
  ctx.lineTo(origin[0] + v[0], origin[1] + v[1]);
  ctx.closePath();
  ctx.fillStyle = `rgba(8, 12, 20, ${shade})`;
  ctx.fill();
}

/** The crack overlay: one cell per stage, drawn wider and longer as the block gives way. */
function paintCracks(ctx) {
  const random = seeded(9137);
  const segments = [];
  for (let i = 0; i < 22; i += 1) {
    let x = CRACK_SIZE / 2 + (random() - 0.5) * 10;
    let y = CRACK_SIZE / 2 + (random() - 0.5) * 10;
    const angle = random() * Math.PI * 2;
    let dx = Math.cos(angle);
    let dy = Math.sin(angle);
    const points = [[x, y]];
    const length = 2 + Math.floor(random() * 5);
    for (let step = 0; step < length; step += 1) {
      dx += (random() - 0.5) * 0.7;
      dy += (random() - 0.5) * 0.7;
      x += dx * 2.1;
      y += dy * 2.1;
      points.push([x, y]);
    }
    segments.push(points);
  }

  for (let stage = 0; stage < 5; stage += 1) {
    ctx.save();
    ctx.translate(stage * CRACK_SIZE, 0);
    ctx.beginPath();
    ctx.rect(0, 0, CRACK_SIZE, CRACK_SIZE);
    ctx.clip();
    const count = Math.round(segments.length * ((stage + 1) / 5));
    // Thick and dark on purpose: the crack has to read on a block at thumbnail size.
    ctx.strokeStyle = 'rgba(8, 10, 15, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'square';
    for (let i = 0; i < count; i += 1) {
      const points = segments[i];
      ctx.beginPath();
      ctx.moveTo(points[0][0], points[0][1]);
      for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
      ctx.stroke();
    }
    if (stage >= 2) {
      ctx.strokeStyle = 'rgba(240, 235, 220, 0.3)';
      ctx.lineWidth = 1.1;
      for (let i = 0; i < count; i += 3) {
        const points = segments[i];
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

/**
 * Build the atlas, the crack strip and the hotbar icons once. `uv(kind, axis)` returns the atlas
 * rectangle for a face whose normal points up/down/sideways, `icon(kind)` a data URL.
 */
export function createBlockArt() {
  const atlasCanvas = canvasOf(COLS * TILE, ROWS * TILE);
  const atlasCtx = atlasCanvas.getContext('2d');
  const tiles = new Map();

  for (const kind of [GRASS, WOOD, STONE, PLANK, CRYSTAL]) {
    for (let face = 0; face < 3; face += 1) {
      const index = (kind - 1) * 3 + face;
      const x = (index % COLS) * TILE;
      const y = Math.floor(index / COLS) * TILE;
      paintTile(atlasCtx, kind, face, x, y);
      const tile = canvasOf(TILE, TILE);
      tile.getContext('2d').drawImage(atlasCanvas, x, y, TILE, TILE, 0, 0, TILE, TILE);
      tiles.set(`${kind}:${face}`, tile);
    }
  }

  const atlas = new THREE.CanvasTexture(atlasCanvas);
  atlas.magFilter = THREE.NearestFilter;
  atlas.minFilter = THREE.NearestFilter;
  atlas.generateMipmaps = false;
  atlas.wrapS = THREE.ClampToEdgeWrapping;
  atlas.wrapT = THREE.ClampToEdgeWrapping;
  if ('colorSpace' in atlas && THREE.SRGBColorSpace) atlas.colorSpace = THREE.SRGBColorSpace;

  const icons = new Map();
  function icon(kind) {
    if (icons.has(kind)) return icons.get(kind);
    const size = 96;
    const canvas = canvasOf(size, size);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const top = tiles.get(`${kind}:0`);
    const side = tiles.get(`${kind}:1`);
    // The cube: top diamond over two side faces, all 21 x 21 halves.
    iconFace(ctx, top, [6, 28], [42, -22], [42, 22], 0);
    iconFace(ctx, side, [6, 28], [42, 22], [0, 42], 0.16);
    iconFace(ctx, side, [48, 50], [42, -22], [0, 42], 0.3);
    const url = canvas.toDataURL('image/png');
    icons.set(kind, url);
    return url;
  }

  function uv(kind, axis) {
    const face = axis === 1 ? 0 : axis === -1 ? 2 : 1;
    const index = (kind - 1) * 3 + face;
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    const inset = 0.002;
    return [
      (col + inset) / COLS,
      1 - (row + 1 - inset) / ROWS,
      (col + 1 - inset) / COLS,
      1 - (row + inset) / ROWS,
    ];
  }

  const crackCanvas = canvasOf(CRACK_SIZE * 5, CRACK_SIZE);
  paintCracks(crackCanvas.getContext('2d'));
  const crack = new THREE.CanvasTexture(crackCanvas);
  crack.magFilter = THREE.NearestFilter;
  crack.minFilter = THREE.NearestFilter;
  crack.generateMipmaps = false;
  crack.wrapS = THREE.ClampToEdgeWrapping;
  crack.wrapT = THREE.ClampToEdgeWrapping;
  crack.repeat.set(1 / 5, 1);
  crack.offset.set(0, 0);

  return { texture: atlas, uv, icon, crackTexture: crack };
}
