// Cuts the die-cut cards out of the generated sprite sheets (assets-src/flow) into trimmed PNGs with alpha
// (public/art/<name>.png) plus public/art/manifest.json.
//
//   node tools/art/cut-sprites.mjs [config]
//
// config defaults to tools/art/sprite-sheets.json (the game's sprites); tools/art/model-sheets.json holds the
// printed faces of the Blender-built models (cut to assets-src/models/faces, then packed into their atlas) and
// tools/art/ship-sheets.json the ship's printed wood and details (public/models/tex) and the terrain swatches the
// mountains are painted over (assets-src/models/swatches: that sheet's own "out").
//
// How: each sheet is processed in a headless Edge page (canvas); its background is taken away, the remaining connected
// components are the cards, sorted in reading order (rows by vertical overlap, then left to right) and named from the
// config (a null name skips a piece nobody uses). Cards go to the config's "out" folder, or to the sheet's own "out";
// the manifest ({ name: { w, h } }) of the cards in the config's folder is written there unless the config says
// "manifest": false.
//
// Every sheet is keyed ("key": "#rrggbb", per sheet or for the whole config): its pieces lie on one flat key colour
// that appears in none of them. Every pixel near the key is background, enclosed openings included, and the key is
// un-mixed out of the soft cut. The pieces come with their cut edge printed (a thin dark line, a pale highlight on the
// lit side), so nothing is added to it. Per sheet also: "tears" (torn cloth, below), "merge" (pieces of one item
// cut apart by a narrow gap, below) and "trim" (px taken off every side of each card: a swatch whose texture tiles,
// the ship's wood, trimmed of its printed cut line).
//
// For comparing two cuts: ART_OUT=<dir> writes every card there instead.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../browser.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const config = JSON.parse(readFileSync(resolve(root, process.argv[2] ?? 'tools/art/sprite-sheets.json'), 'utf8'));
const outDir = (folder) => process.env.ART_OUT ?? join(root, folder);
mkdirSync(outDir(config.out), { recursive: true });

const browser = await launch();
const page = await browser.newPage();
await page.setContent('<html><body></body></html>');

const manifest = {};
for (const sheet of config.sheets) {
  const bytes = readFileSync(resolve(root, config.source, sheet.file));
  const mime = bytes[0] === 0x89 ? 'image/png' : 'image/jpeg';
  const dataUrl = `data:${mime};base64,${bytes.toString('base64')}`;
  const key = sheet.key ?? config.key;
  if (!key) throw new Error(`${sheet.file}: no key colour (every sheet is keyed)`);
  const sprites = await page.evaluate(cutSheet, { dataUrl, merge: sheet.merge ?? 0, key, tears: sheet.tears ?? 0, trim: sheet.trim ?? 0 });
  if (sprites.length !== sheet.names.length) {
    console.warn(`${sheet.file}: found ${sprites.length} cards, expected ${sheet.names.length}`);
  }
  const dir = outDir(sheet.out ?? config.out);
  mkdirSync(dir, { recursive: true });
  sprites.slice(0, sheet.names.length).forEach((s, i) => {
    const name = sheet.names[i];
    if (!name) return; // a piece of the sheet nobody uses (or a broken one)
    writeFileSync(join(dir, `${name}.png`), Buffer.from(s.png.split(',')[1], 'base64'));
    if (!sheet.out) manifest[name] = { w: s.w, h: s.h };
    console.log(`${sheet.file} -> ${name}.png ${s.w}x${s.h}`);
  });
}
if (config.manifest !== false) writeFileSync(join(outDir(config.out), 'manifest.json'), JSON.stringify(manifest, null, 1));
await browser.close();

/** Runs in the page. */
async function cutSheet({ dataUrl, merge, key, tears, trim }) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const W = img.width;
  const H = img.height;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, W, H).data;

  const N = W * H;
  const BG = 1;
  const label = new Uint8Array(N);
  const stack = new Int32Array(N);
  let sp = 0;
  // ---- the background is one flat key colour that appears in no piece, so every pixel near it is
  // background, enclosed pockets included; a pixel's opacity is how far its colour stands from the key. The key is the
  // mean of the image's outer frame where it is near the asked colour (the generator drifts, to a duller magenta say).
  // The soft edge round each cut is a mix of the cut line and the key (and the JPEG smears the key's hue into the line
  // itself): within SPILL px of the background, or anywhere the tint is strong (a speck of key in a narrow notch), a
  // pixel whose key tint shows (its strong channels standing above its weak ones by t, out of the key's own span) is
  // 1 - t / span opaque and takes the sheet's cut-line colour (the mean of the clean dark pixels at its cuts); the dark
  // line pixels at the cut are re-inked in that colour too, so every cut is one warm brown ----
  const keyed = (() => {
    const asked = [1, 3, 5].map((k) => parseInt(key.slice(k, k + 2), 16));
    const sum = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < N; i++) {
      const x = i % W, y = (i / W) | 0;
      if (x > 2 && y > 2 && x < W - 3 && y < H - 3) continue;
      const c = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
      if (Math.hypot(c[0] - asked[0], c[1] - asked[1], c[2] - asked[2]) > 160) continue;
      for (let k = 0; k < 3; k++) sum[k] += c[k];
      n++;
    }
    return n ? sum.map((v) => v / n) : asked;
  })();
  const opacity = new Float32Array(N).fill(1);
  const [near, far] = [70, 170];
  for (let i = 0; i < N; i++) {
    const d = Math.hypot(data[i * 4] - keyed[0], data[i * 4 + 1] - keyed[1], data[i * 4 + 2] - keyed[2]);
    opacity[i] = Math.min(1, Math.max(0, (d - near) / (far - near)));
    if (opacity[i] < 0.5) label[i] = BG;
  }
  const SPILL = 4;
  const hi = [0, 1, 2].filter((k) => keyed[k] > 128);
  const lo = [0, 1, 2].filter((k) => keyed[k] <= 128);
  const span = Math.min(...hi.map((k) => keyed[k])) - Math.max(0, ...lo.map((k) => keyed[k]));
  const tint = (i) => Math.min(...hi.map((k) => data[i * 4 + k])) - Math.max(0, ...lo.map((k) => data[i * 4 + k]));
  // torn cloth ("tears": a share of the key's span): slits too narrow to show the key cleanly come out as a dark mix
  // of cloth and key; any pixel whose key tint reaches the share is the key showing through a tear: a hole
  if (tears > 0) for (let i = 0; i < N; i++) if (tint(i) >= tears * span) [label[i], opacity[i]] = [BG, 0];
  const near4 = (i) => { const x = i % W; return [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1]; };
  const ring = new Uint8Array(N).fill(255);
  const queue = new Int32Array(N);
  let qh = 0, qt = 0;
  for (let i = 0; i < N; i++) if (label[i] === BG) { ring[i] = 0; queue[qt++] = i; }
  while (qh < qt) {
    const i = queue[qh++];
    if (ring[i] >= SPILL) continue;
    for (const j of near4(i)) if (j >= 0 && ring[j] === 255) { ring[j] = ring[i] + 1; queue[qt++] = j; }
  }
  const line = [0, 0, 0];
  let lineN = 0;
  for (let q = 0; q < qt; q++) {
    const i = queue[q];
    if (ring[i] === 0 || tint(i) > 0 || data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2] > 330) continue;
    for (let k = 0; k < 3; k++) line[k] += data[i * 4 + k];
    lineN++;
  }
  // (mostly the cut-line brown #4a2812, P.rim's: the measured line is lightened by its own soft edge and
  // reddened by the key's hue smeared into it)
  const lineColour = [74, 40, 18].map((v, k) => (lineN ? 0.3 * (line[k] / lineN) + 0.7 * v : v));
  const lineSum = lineColour[0] + lineColour[1] + lineColour[2];
  // a two-channel key (magenta) is a hue the prompt keeps out of every piece, so even a faint tint of it is the
  // key's; a one-channel key (green) is natural in leaves, so only a strong tint away from the cut is
  const STRONG = (hi.length === 2 ? 0.12 : 0.3) * span;
  for (let i = 0; i < N; i++) {
    if (label[i] === BG) continue;
    const t = tint(i);
    const sum = data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2];
    const atCut = ring[i] <= SPILL;
    if (t > 0 && (atCut || t >= STRONG)) {
      opacity[i] = Math.min(opacity[i], Math.max(0.05, 1 - t / span));
      for (let k = 0; k < 3; k++) data[i * 4 + k] = lineColour[k];
    } else if (atCut && sum < 330) {
      // the dark cut line itself, re-inked in the one brown, keeping its own light and shade
      const lift = Math.min(1.6, Math.max(0.4, sum / lineSum));
      for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.min(255, lineColour[k] * lift);
    }
  }
  // ---- components of the foreground ----
  const comp = new Int32Array(N).fill(-1);
  const boxes = [];
  for (let start = 0; start < N; start++) {
    if (label[start] === BG || comp[start] >= 0) continue;
    const id = boxes.length;
    let minX = W, minY = H, maxX = 0, maxY = 0, area = 0;
    sp = 0;
    stack[sp++] = start;
    comp[start] = id;
    while (sp > 0) {
      const i = stack[--sp];
      const x = i % W, y = (i / W) | 0;
      area++;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i >= W ? i - W : -1, i < N - W ? i + W : -1];
      for (const j of nb) if (j >= 0 && label[j] !== BG && comp[j] < 0) { comp[j] = id; stack[sp++] = j; }
    }
    boxes.push({ id, minX, minY, maxX, maxY, area });
  }
  // (a generator may rule lines between its pieces: thin strips, or a lattice that fills little of its box)
  const ruled = (b) => Math.min(b.maxX - b.minX, b.maxY - b.minY) < 0.02 * Math.min(W, H) || b.area < 0.05 * (b.maxX - b.minX + 1) * (b.maxY - b.minY + 1);
  let cards = boxes.filter((b) => b.area > N * 0.002 && !ruled(b));

  // ---- merge: pieces of one item cut apart by a narrow gap (shells and a starfish, a heap of stones) join into one
  // card when their boxes come within merge x the sheet's width of each other (the items themselves stand far apart)
  if (merge > 0) {
    const gap = merge * W;
    const near = (a, b) => a.minX - gap <= b.maxX && b.minX - gap <= a.maxX && a.minY - gap <= b.maxY && b.minY - gap <= a.maxY;
    const pieces = boxes.filter((b) => b.area > N * 0.0004 && !ruled(b));
    const parent = new Map(pieces.map((b) => [b.id, b.id]));
    const find = (id) => { while (parent.get(id) !== id) id = parent.get(id); return id; };
    for (let a = 0; a < pieces.length; a++) for (let b = a + 1; b < pieces.length; b++) if (near(pieces[a], pieces[b])) parent.set(find(pieces[a].id), find(pieces[b].id));
    const groups = new Map();
    for (const b of pieces) {
      const r = find(b.id);
      const g = groups.get(r) ?? { id: r, minX: W, minY: H, maxX: 0, maxY: 0, area: 0 };
      g.minX = Math.min(g.minX, b.minX); g.minY = Math.min(g.minY, b.minY); g.maxX = Math.max(g.maxX, b.maxX); g.maxY = Math.max(g.maxY, b.maxY);
      g.area += b.area;
      groups.set(r, g);
    }
    const into = new Map(pieces.map((b) => [b.id, find(b.id)]));
    for (let i = 0; i < N; i++) if (comp[i] >= 0 && into.has(comp[i])) comp[i] = into.get(comp[i]);
    cards = [...groups.values()].filter((g) => g.area > N * 0.002);
  }

  // ---- reading order: rows by vertical overlap, then left to right ----
  cards.sort((a, b) => a.minY - b.minY);
  const rows = [];
  for (const c of cards) {
    const row = rows.find((r) => c.minY < r.maxY && c.maxY > r.minY && Math.min(c.maxY, r.maxY) - Math.max(c.minY, r.minY) > 0.3 * Math.min(c.maxY - c.minY, r.maxY - r.minY));
    if (row) { row.items.push(c); row.minY = Math.min(row.minY, c.minY); row.maxY = Math.max(row.maxY, c.maxY); }
    else rows.push({ minY: c.minY, maxY: c.maxY, items: [c] });
  }
  rows.sort((a, b) => a.minY - b.minY);
  const ordered = rows.flatMap((r) => r.items.sort((a, b) => a.minX - b.minX));

  // ---- export each card cropped to its box (and a pad round it, or, trimmed, `trim` px inside it), its opacity the
  // key's soft cut ----
  return ordered.map((c) => {
    const pad = trim > 0 ? -trim : 2;
    const x0 = Math.max(0, c.minX - pad), y0 = Math.max(0, c.minY - pad);
    const x1 = Math.min(W - 1, c.maxX + pad), y1 = Math.min(H - 1, c.maxY + pad);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const octx = out.getContext('2d');
    const od = octx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y0 + y) * W + (x0 + x);
        const o = (y * w + x) * 4;
        if (comp[i] !== c.id) continue;
        for (let k = 0; k < 3; k++) od.data[o + k] = data[i * 4 + k];
        od.data[o + 3] = Math.round(255 * opacity[i]);
      }
    }
    octx.putImageData(od, 0, 0);
    return { png: out.toDataURL('image/png'), w, h };
  });
}
