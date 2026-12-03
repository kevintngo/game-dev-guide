import type { Decoration, MosaicPattern } from '../data/decorations';

export interface MosaicRect {
  x: number;
  y: number;
  width: number;
  fill: string;
}

export interface PixelSquare {
  x: number;
  y: number;
  tone: string;
}

/** Small seeded random number generator, so every build draws the same art. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createValueNoise(seed: number): (x: number, y: number) => number {
  const random = createRandom(seed);
  const size = 16;
  const grid = Array.from({ length: size * size }, () => random());
  const at = (x: number, y: number) => grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)] ?? 0;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = smooth(x - x0);
    const ty = smooth(y - y0);
    const top = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * tx;
    const bottom = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * tx;
    return top + (bottom - top) * ty;
  };
}

const bayer = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

type Field = (u: number, v: number) => number;

function createField(pattern: MosaicPattern, seed: number): Field {
  const noise = createValueNoise(seed);
  const random = createRandom(seed + 99);
  switch (pattern) {
    case 'globe':
      return (u, v) => {
        const x = (u - 0.5) * 2.3;
        const y = (v - 0.5) * 2.3;
        const r2 = x * x + y * y;
        if (r2 > 1) return 0;
        const z = Math.sqrt(1 - r2);
        return Math.max(0.12, x * -0.5 + y * -0.55 + z * 0.67);
      };
    case 'swirl':
      return (u, v) => {
        const x = u - 0.5;
        const y = v - 0.5;
        const radius = Math.hypot(x, y);
        const angle = Math.atan2(y, x);
        const arm = 0.5 + 0.5 * Math.sin(angle * 2 + radius * 16 + noise(u * 5, v * 5) * 2);
        return Math.max(0, arm * (1 - radius * 1.5)) * 1.25;
      };
    case 'ribbon': {
      const phase = random() * 6;
      return (u, v) => {
        let nearest = 1;
        for (let i = 0; i < 160; i += 1) {
          const t = (i / 160) * Math.PI * 2;
          const px = 0.5 + 0.36 * Math.sin(3 * t + phase);
          const py = 0.5 + 0.36 * Math.sin(2 * t);
          nearest = Math.min(nearest, Math.hypot(u - px, v - py));
        }
        return Math.max(0, 1 - nearest * 14);
      };
    }
    case 'islands':
      return (u, v) => {
        const value = noise(u * 4, v * 4) * 0.65 + noise(u * 9, v * 9) * 0.35;
        const falloff = 1 - Math.hypot(u - 0.5, v - 0.5) * 0.9;
        return Math.max(0, (value * falloff - 0.3) * 2.6);
      };
    case 'ridges':
      return (u, v) => 0.5 + 0.5 * Math.sin((u * 3 + noise(u * 3, v * 3) * 1.5 + v) * Math.PI * 2);
    case 'static':
      return (u, v) => {
        const order = Math.max(0, (u + v) / 2 - 0.25) * 1.3;
        const dots = Math.round(u * 20) % 3 === 0 && Math.round(v * 20) % 3 === 0 ? 1 : 0;
        return random() * (1 - order) * 0.8 + dots * order;
      };
  }
}

/** Build a dithered pixel mosaic as rows of merged rectangles. */
export function buildMosaic(spec: Decoration['fallback'], size = 24): MosaicRect[] {
  const field = createField(spec.pattern, spec.seed);
  const levels = spec.inks.length;
  const rects: MosaicRect[] = [];

  for (let y = 0; y < size; y += 1) {
    let run: MosaicRect | null = null;
    for (let x = 0; x < size; x += 1) {
      const value = Math.min(0.999, Math.max(0, field((x + 0.5) / size, (y + 0.5) / size))) * levels;
      const base = Math.floor(value);
      const threshold = ((bayer[y % 4]?.[x % 4] ?? 0) + 0.5) / 16;
      const index = base + (value - base > threshold ? 1 : 0);
      const fill = index === 0 ? null : (spec.inks[Math.min(levels, index) - 1] ?? null);

      if (fill && run && run.fill === fill) {
        run.width += 1;
      } else {
        run = fill ? { x, y, width: 1, fill } : null;
        if (run) rects.push(run);
      }
    }
  }
  return rects;
}

/**
 * Scatter squares on a grid, denser toward one corner, like the pixel clusters
 * at the edges of sections.
 */
export function buildPixelCluster(options: {
  seed: number;
  columns: number;
  rows: number;
  tones: readonly string[];
  density?: number;
  corner?: 'bottom-right' | 'top-right' | 'bottom-left';
}): PixelSquare[] {
  const { seed, columns, rows, tones, density = 0.55, corner = 'bottom-right' } = options;
  const random = createRandom(seed);
  const squares: PixelSquare[] = [];

  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const u = corner === 'bottom-left' ? 1 - x / (columns - 1) : x / (columns - 1);
      const v = corner === 'top-right' ? 1 - y / (rows - 1) : y / (rows - 1);
      const weight = Math.pow(u * v, 1.6);
      if (random() < weight * density + 0.004) {
        const tone = tones[Math.floor(random() * tones.length)] ?? 'ink';
        squares.push({ x, y, tone });
      }
    }
  }
  return squares;
}
