/**
 * Per-biome light and grade: the open sea and every biome light and grade the page their own way, by day and by night
 * (a rule: the table is keyed by biome, so a new biome cannot come without its look), blended by the looks round the
 * ship or the captain (smoothed in time). The open sea is a clear, cool light that keeps the water blue (a warm sun
 * over the pale blue page turns it teal-green), its night the plain night; the jungle is a warm, humid green under a
 * soft canopy light; the rocks a cool, clear, crisp light; the beach a white-hot sun with a dusty rose fill; the meadow
 * peach and lilac (the blossom); the pine woods a weak warm sun through the canopy, teal and misty.
 *
 * The biome tables are written against a base look of their own, not our plain look (config/view.ts), so a biome is
 * applied as the change it makes to that base look, applied to ours: colours scaled channel by channel (linear),
 * intensities, exposure, sizes and distances scaled, contrast and saturation shifted. The haze's amount stays ours.
 * render/day-night.ts and render/post.ts read the two looks.
 */
import * as THREE from 'three';
import { LIGHTS, NIGHT, PAPER, POST } from '../config/view';
import { clamp } from '../core/math';
import { BIOMES, type Biome, type LandField } from '../world/land';

/** The terms of the look a biome changes. */
export interface Look {
  key: { color: THREE.Color; intensity: number };
  fill: { color: THREE.Color; intensity: number };
  hemi: { sky: THREE.Color; ground: THREE.Color; intensity: number };
  /** The key shadow's penumbra per unit of blocker distance, and the warm light leaking into it. */
  lightSize: number;
  leak: THREE.Color;
  gobo: { key: number; tint: number };
  /** The far haze: its colour, and where it starts and ends (world units at the normal framing). */
  fade: { color: THREE.Color; start: number; end: number };
  background: THREE.Color;
  exposure: number;
  contrast: number;
  saturation: number;
  tint: [number, number, number];
  shadowTint: THREE.Color;
  aoTint: THREE.Color;
  greenPull: number;
  vignette: number;
  split: number;
  focusBand: number;
  farGain: number;
}

/** A look as numbers and hex colours, as the biome tables are written. */
type LookSpec = {
  key: { color: string; intensity: number };
  fill: { color: string; intensity: number };
  hemi: { sky: string; ground: string; intensity: number };
  lightSize: number;
  leak: string;
  gobo: { key: number; tint: number };
  fade: { color: string; start: number; end: number };
  background: string;
  exposure: number;
  contrast: number;
  saturation: number;
  tint: readonly [number, number, number];
  shadowTint: string;
  aoTint: string;
  greenPull: number;
  vignette: number;
  split: number;
  focusBand: number;
  farGain: number;
};
type Partial2<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends readonly number[] ? T[K] : Partial<T[K]>) : T[K] };

/** The base look the biome tables change, by day and by night. */
const BASE_DAY: LookSpec = {
  key: { color: '#ffd29c', intensity: 2.9 },
  fill: { color: '#f3cfa6', intensity: 0.95 },
  hemi: { sky: '#ffe9cc', ground: '#b98858', intensity: 0.42 },
  lightSize: 0.26,
  leak: '#7c5634',
  gobo: { key: 0.12, tint: 0.07 },
  fade: { color: '#a8804f', start: 6.5, end: 13.5 },
  background: '#96744a',
  exposure: 0.79,
  contrast: 1.1,
  saturation: 0.92,
  tint: [1.05, 0.96, 1.0],
  shadowTint: '#3a200c',
  aoTint: '#5a3214',
  greenPull: 0.7,
  vignette: 0.1,
  split: 0.025,
  focusBand: 0.36,
  farGain: 1.0,
};
const BASE_NIGHT: LookSpec = {
  ...BASE_DAY,
  key: { color: '#8fb0f0', intensity: 1.05 },
  fill: { color: '#3a58ac', intensity: 0.38 },
  hemi: { sky: '#4666c8', ground: '#16285c', intensity: 0.5 },
  lightSize: 0.22,
  leak: '#16286a',
  gobo: { key: 0.2, tint: 0.05 },
  fade: { color: '#070c2a', start: 5.0, end: 11.5 },
  background: '#070a24',
  exposure: 0.92,
  contrast: 1.1,
  saturation: 0.74,
  tint: [0.82, 0.97, 1.2],
  shadowTint: '#091638',
  aoTint: '#081030',
  greenPull: 0.45,
  vignette: 0.34,
  split: 0.02,
};

/** What has a look of its own: the open sea and each biome. */
type Grade = 'sea' | Biome;

/** Each grade's table; a night entry overrides the base look's night. */
const BASE_GRADE: Record<Grade, { day: Partial2<LookSpec>; night: Partial2<LookSpec> }> = {
  sea: {
    day: {
      key: { color: '#ffe6c4' },
      fill: { color: '#d0dcec' },
      hemi: { sky: '#e6f0ff', ground: '#8aa0b0' },
      leak: '#5a6a7c',
      fade: { color: '#9cb0b8' },
      background: '#8aa4b0',
      tint: [1.0, 0.98, 1.06],
      shadowTint: '#1a2638',
      aoTint: '#3a4a5a',
    },
    night: {},
  },
  jungle: {
    day: {
      key: { color: '#ffe2a8', intensity: 2.7 },
      fill: { color: '#c2d29a', intensity: 1.0 },
      hemi: { sky: '#f2efc4', ground: '#86905a', intensity: 0.52 },
      gobo: { key: 0.14, tint: 0.06 },
      lightSize: 0.34,
      leak: '#646c34',
      fade: { color: '#98985e', start: 5.8, end: 12.5 },
      background: '#8c8e5c',
      exposure: 0.8,
      contrast: 1.06,
      saturation: 0.98,
      tint: [1.02, 1.0, 0.95],
      shadowTint: '#1c2a10',
      aoTint: '#3a4a20',
      greenPull: 0.5,
      vignette: 0.12,
    },
    night: { fade: { color: '#06141e' }, background: '#061218', saturation: 0.72 },
  },
  rocky: {
    day: {
      key: { color: '#fff4e4', intensity: 3.0 },
      fill: { color: '#b8c4d4', intensity: 1.0 },
      hemi: { sky: '#e8ecf0', ground: '#9a9488', intensity: 0.45 },
      gobo: { key: 0.12, tint: 0.04 },
      lightSize: 0.24,
      leak: '#6a6870',
      fade: { color: '#9a9ca0', start: 7.0, end: 14.5 },
      background: '#90928e',
      exposure: 0.78,
      contrast: 1.16,
      saturation: 0.86,
      tint: [1.0, 0.99, 1.0],
      shadowTint: '#1a1e2a',
      aoTint: '#3c3c44',
      split: 0.02,
    },
    night: { fade: { color: '#080e26' }, background: '#070b22', saturation: 0.7 },
  },
  beach: {
    day: {
      key: { color: '#fff0d2', intensity: 3.3 },
      fill: { color: '#e0c0b4', intensity: 0.95 },
      hemi: { sky: '#ffeccc', ground: '#c8a080', intensity: 0.5 },
      gobo: { key: 0.15, tint: 0.08 },
      lightSize: 0.28,
      leak: '#8c6a5c',
      fade: { color: '#c0a070', start: 7.0, end: 14.0 },
      background: '#b4905e',
      exposure: 0.75,
      contrast: 1.1,
      saturation: 1.0,
      tint: [1.02, 0.975, 0.95],
      shadowTint: '#2c1a24',
      aoTint: '#5a3a30',
    },
    night: { fade: { color: '#0c0c2c' }, background: '#0a0a28' },
  },
  meadow: {
    day: {
      key: { color: '#ffe6cc', intensity: 2.9 },
      fill: { color: '#c9b9da', intensity: 1.15 },
      hemi: { sky: '#fff1ec', ground: '#c4a6b8', intensity: 0.5 },
      gobo: { key: 0.18, tint: 0.09 },
      lightSize: 0.32,
      leak: '#8c6c88',
      fade: { color: '#bc9ea4', start: 6.5, end: 13.5 },
      background: '#b0969e',
      exposure: 0.8,
      contrast: 1.05,
      saturation: 1.05,
      tint: [1.03, 0.98, 0.97],
      shadowTint: '#2a1832',
      aoTint: '#5a3848',
      greenPull: 0.3,
      vignette: 0.1,
    },
    night: { fade: { color: '#0b0d2e' }, background: '#0a0b28', saturation: 0.68 },
  },
  pine: {
    day: {
      key: { color: '#f8e2b6', intensity: 2.8 },
      fill: { color: '#62857f', intensity: 1.05 },
      hemi: { sky: '#c0d6cc', ground: '#55786e', intensity: 0.6 },
      gobo: { key: 0.14, tint: 0.03 },
      lightSize: 0.4,
      leak: '#44685c',
      fade: { color: '#788e84', start: 4.8, end: 11.5 },
      background: '#748a82',
      exposure: 0.86,
      contrast: 1.08,
      saturation: 0.98,
      tint: [0.99, 1.0, 0.97],
      shadowTint: '#0a2420',
      aoTint: '#2c4c44',
      greenPull: 0.4,
      vignette: 0.13,
      split: 0.02,
      farGain: 0.75,
      focusBand: 0.3,
    },
    night: {
      key: { color: '#86a8e8', intensity: 0.95 },
      fill: { color: '#3a64a8', intensity: 0.5 },
      hemi: { sky: '#4a74c0', ground: '#1a3c60', intensity: 0.85 },
      fade: { color: '#0b2238', start: 4.6, end: 10.5 },
      background: '#06162a',
      tint: [0.84, 0.99, 1.16],
    },
  },
};

/** The looks blended: the open sea's first (the look before any land is near), then each biome's. */
const GRADES: ReadonlyArray<Grade> = ['sea', ...BIOMES];
const SEA = GRADES.indexOf('sea');
/**
 * Where the looks are read: the ship's or the captain's point (FOCUS_WEIGHT) and RING_POINTS round it on each of these
 * rings (each once), so the land's look grows from nothing when the coast is the outer ring's distance away to all of
 * it when every sample is ashore.
 */
const SAMPLE_RINGS = [3, 6];
const FOCUS_WEIGHT = 2;
const RING_POINTS = 8;
/** The weight of all the samples. */
const SAMPLE_WEIGHT = FOCUS_WEIGHT + RING_POINTS * SAMPLE_RINGS.length;
/** How fast the blend follows (1 - exp(-dt * 2.2)), and its quantum (standing still rewrites none). */
const FOLLOW = 2.2;
const QUANTUM = 512;
/** A colour channel scales by no more than this either way (very dark night colours make wild ratios). */
const MAX_SCALE = 4;

/** Our plain look by day and by night (config/view.ts; the night takes the day's terms it does not set). */
const OUR_DAY: LookSpec = {
  key: { color: LIGHTS.key.color, intensity: LIGHTS.key.intensity },
  fill: { color: LIGHTS.fill.color, intensity: LIGHTS.fill.intensity },
  hemi: { sky: LIGHTS.hemi.sky, ground: LIGHTS.hemi.ground, intensity: LIGHTS.hemi.intensity },
  lightSize: LIGHTS.lightSize,
  leak: PAPER.shadowLeak,
  gobo: { key: POST.gobo.key, tint: POST.gobo.tint },
  fade: { color: POST.fade.color, start: POST.fade.start, end: POST.fade.end },
  background: POST.background,
  exposure: POST.exposure,
  contrast: POST.contrast,
  saturation: POST.saturation,
  tint: POST.tint,
  shadowTint: POST.shadowTint,
  aoTint: POST.aoTint,
  greenPull: POST.greenPull,
  vignette: POST.vignette,
  split: POST.split,
  focusBand: POST.focusBand,
  farGain: POST.farGain,
};
const OUR_NIGHT: LookSpec = {
  ...OUR_DAY,
  key: { color: NIGHT.key.color, intensity: NIGHT.key.intensity },
  fill: { color: NIGHT.fill.color, intensity: NIGHT.fill.intensity },
  hemi: { sky: NIGHT.hemi.sky, ground: NIGHT.hemi.ground, intensity: NIGHT.hemi.intensity },
  lightSize: NIGHT.lightSize,
  leak: NIGHT.paper.shadowLeak,
  gobo: { key: NIGHT.gobo.key, tint: NIGHT.gobo.tint },
  fade: { color: NIGHT.fade.color, start: NIGHT.fade.start, end: NIGHT.fade.end },
  background: NIGHT.background,
  exposure: NIGHT.exposure,
  contrast: NIGHT.contrast,
  saturation: NIGHT.saturation,
  tint: NIGHT.tint,
  shadowTint: NIGHT.shadowTint,
  aoTint: NIGHT.aoTint,
  greenPull: NIGHT.greenPull,
  vignette: NIGHT.vignette,
  split: NIGHT.split,
};

const colour = (hex: string) => new THREE.Color(hex);

/** Our colour, scaled channel by channel as the biome scales the base look's (linear RGB). */
function shiftColour(ours: string, base: string, graded: string | undefined): THREE.Color {
  const out = colour(ours);
  if (graded === undefined) return out;
  const a = colour(base);
  const b = colour(graded);
  const k = (from: number, to: number) => (from < 1e-4 ? 1 : clamp(to / from, 1 / MAX_SCALE, MAX_SCALE));
  return out.setRGB(out.r * k(a.r, b.r), out.g * k(a.g, b.g), out.b * k(a.b, b.b));
}

/** Our value scaled (or, delta: shifted) as the biome changes the base look's. */
const scale = (ours: number, base: number, graded: number | undefined) => (graded === undefined ? ours : (ours * graded) / base);
const shift = (ours: number, base: number, graded: number | undefined) => (graded === undefined ? ours : ours + graded - base);

/** Our look in a biome: our plain look changed the way the biome changes the base look. */
function inBiome(ours: LookSpec, base: LookSpec, g: Partial2<LookSpec>): Look {
  return {
    key: { color: shiftColour(ours.key.color, base.key.color, g.key?.color), intensity: scale(ours.key.intensity, base.key.intensity, g.key?.intensity) },
    fill: { color: shiftColour(ours.fill.color, base.fill.color, g.fill?.color), intensity: scale(ours.fill.intensity, base.fill.intensity, g.fill?.intensity) },
    hemi: {
      sky: shiftColour(ours.hemi.sky, base.hemi.sky, g.hemi?.sky),
      ground: shiftColour(ours.hemi.ground, base.hemi.ground, g.hemi?.ground),
      intensity: scale(ours.hemi.intensity, base.hemi.intensity, g.hemi?.intensity),
    },
    lightSize: scale(ours.lightSize, base.lightSize, g.lightSize),
    leak: shiftColour(ours.leak, base.leak, g.leak),
    gobo: { key: scale(ours.gobo.key, base.gobo.key, g.gobo?.key), tint: scale(ours.gobo.tint, base.gobo.tint, g.gobo?.tint) },
    fade: {
      color: shiftColour(ours.fade.color, base.fade.color, g.fade?.color),
      start: scale(ours.fade.start, base.fade.start, g.fade?.start),
      end: scale(ours.fade.end, base.fade.end, g.fade?.end),
    },
    background: shiftColour(ours.background, base.background, g.background),
    exposure: scale(ours.exposure, base.exposure, g.exposure),
    contrast: shift(ours.contrast, base.contrast, g.contrast),
    saturation: shift(ours.saturation, base.saturation, g.saturation),
    tint: [0, 1, 2].map((i) => scale(ours.tint[i], base.tint[i], g.tint?.[i])) as [number, number, number],
    shadowTint: shiftColour(ours.shadowTint, base.shadowTint, g.shadowTint),
    aoTint: shiftColour(ours.aoTint, base.aoTint, g.aoTint),
    greenPull: scale(ours.greenPull, base.greenPull, g.greenPull),
    vignette: scale(ours.vignette, base.vignette, g.vignette),
    split: scale(ours.split, base.split, g.split),
    focusBand: scale(ours.focusBand, base.focusBand, g.focusBand),
    farGain: scale(ours.farGain, base.farGain, g.farGain),
  };
}

/** The look of each grade (GRADES order), by day and by night (a night keeps its biome's day depth of field). */
const DAY_LOOKS = GRADES.map((g) => inBiome(OUR_DAY, BASE_DAY, BASE_GRADE[g].day));
const NIGHT_LOOKS = GRADES.map((g, i) => {
  const look = inBiome(OUR_NIGHT, BASE_NIGHT, BASE_GRADE[g].night);
  look.focusBand = DAY_LOOKS[i].focusBand;
  look.farGain = DAY_LOOKS[i].farGain;
  return look;
});

/** An empty look to blend into. */
function blank(): Look {
  return inBiome(OUR_DAY, BASE_DAY, {});
}

/** looks blended by the weights w into out. */
function blendLooks(out: Look, looks: Look[], w: Float32Array): void {
  const num = (get: (l: Look) => number) => looks.reduce((s, l, i) => s + get(l) * w[i], 0);
  const col = (o: THREE.Color, get: (l: Look) => THREE.Color) => {
    o.setRGB(0, 0, 0);
    looks.forEach((l, i) => {
      const c = get(l);
      o.r += c.r * w[i];
      o.g += c.g * w[i];
      o.b += c.b * w[i];
    });
  };
  col(out.key.color, (l) => l.key.color);
  out.key.intensity = num((l) => l.key.intensity);
  col(out.fill.color, (l) => l.fill.color);
  out.fill.intensity = num((l) => l.fill.intensity);
  col(out.hemi.sky, (l) => l.hemi.sky);
  col(out.hemi.ground, (l) => l.hemi.ground);
  out.hemi.intensity = num((l) => l.hemi.intensity);
  out.lightSize = num((l) => l.lightSize);
  col(out.leak, (l) => l.leak);
  out.gobo.key = num((l) => l.gobo.key);
  out.gobo.tint = num((l) => l.gobo.tint);
  col(out.fade.color, (l) => l.fade.color);
  out.fade.start = num((l) => l.fade.start);
  out.fade.end = num((l) => l.fade.end);
  col(out.background, (l) => l.background);
  out.exposure = num((l) => l.exposure);
  out.contrast = num((l) => l.contrast);
  out.saturation = num((l) => l.saturation);
  for (let i = 0; i < 3; i++) out.tint[i] = num((l) => l.tint[i]);
  col(out.shadowTint, (l) => l.shadowTint);
  col(out.aoTint, (l) => l.aoTint);
  out.greenPull = num((l) => l.greenPull);
  out.vignette = num((l) => l.vignette);
  out.split = num((l) => l.split);
  out.focusBand = num((l) => l.focusBand);
  out.farGain = num((l) => l.farGain);
}

export class BiomeLook {
  /** The look here by day and by night (day-night.ts blends the two by the clock). */
  readonly day = blank();
  readonly night = blank();
  /** Bumped whenever the looks change (post.ts recomputes its grade then). */
  version = 0;
  private readonly smooth = new Float32Array(GRADES.length);
  private readonly weights = new Float32Array(GRADES.length);
  private readonly target = new Float32Array(GRADES.length);
  private readonly next = new Float32Array(GRADES.length);
  private placed = false;

  constructor() {
    this.smooth[SEA] = 1;
    this.weights[SEA] = 1;
    blendLooks(this.day, DAY_LOOKS, this.weights);
    blendLooks(this.night, NIGHT_LOOKS, this.weights);
  }

  /** Follows the biomes round the ship or the captain at (x, z) (dt 0: at once). */
  update(dt: number, land: LandField, x: number, z: number): void {
    const t = this.target;
    t.fill(0);
    this.count(land, x, z, FOCUS_WEIGHT);
    for (const r of SAMPLE_RINGS) {
      for (let i = 0; i < RING_POINTS; i++) {
        const a = (i * 2 * Math.PI) / RING_POINTS;
        this.count(land, x + Math.cos(a) * r, z + Math.sin(a) * r, 1);
      }
    }
    const k = !this.placed || dt <= 0 ? 1 : 1 - Math.exp(-dt * FOLLOW);
    this.placed = true;
    let changed = false;
    let wsum = 0;
    const w = this.next;
    for (let b = 0; b < GRADES.length; b++) {
      this.smooth[b] += (t[b] / SAMPLE_WEIGHT - this.smooth[b]) * k;
      w[b] = Math.round(this.smooth[b] * QUANTUM) / QUANTUM;
      wsum += w[b];
    }
    for (let b = 0; b < GRADES.length; b++) {
      w[b] /= wsum;
      if (Math.abs(w[b] - this.weights[b]) > 1e-4) changed = true;
    }
    if (!changed) return;
    this.weights.set(w);
    blendLooks(this.day, DAY_LOOKS, w);
    blendLooks(this.night, NIGHT_LOOKS, w);
    this.version++;
  }

  /**
   * Adds weight to the target of the look at (px, pz): the open sea's on the water, so by a coast the land's look comes
   * in only as far as the land lies round the ship, and grows as she closes with it; the beach's on the strip of sand
   * along the coast, the biome inland of it beyond.
   */
  private count(land: LandField, px: number, pz: number, weight: number): void {
    const d = land.distance(px, pz);
    if (d >= 0) {
      this.target[SEA] += weight;
      return;
    }
    this.target[GRADES.indexOf(land.biome(px, pz, d))] += weight;
  }
}
