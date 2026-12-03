/** Seeded random numbers and smooth 2D noise for terrain, rocks and scatter. */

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

/** Gradient noise in two dimensions. Returns values from about -1 to 1. */
export function createNoise2D(seed: number): (x: number, y: number) => number {
  const random = createRandom(seed);
  const size = 256;
  const permutation = new Uint8Array(size * 2);
  const order = Array.from({ length: size }, (_, index) => index);
  for (let i = size - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = order[i] ?? 0;
    order[i] = order[j] ?? 0;
    order[j] = swap;
  }
  for (let i = 0; i < size * 2; i += 1) permutation[i] = order[i % size] ?? 0;

  const gradients = Array.from({ length: 16 }, (_, index) => {
    const angle = (index / 16) * Math.PI * 2;
    return [Math.cos(angle), Math.sin(angle)] as const;
  });
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const corner = (ix: number, iy: number, dx: number, dy: number) => {
    const hash = permutation[(permutation[ix & 255] ?? 0) + (iy & 255)] ?? 0;
    const gradient = gradients[hash & 15] ?? gradients[0]!;
    return gradient[0] * dx + gradient[1] * dy;
  };

  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const dx = x - x0;
    const dy = y - y0;
    const u = fade(dx);
    const v = fade(dy);
    const top = corner(x0, y0, dx, dy) + (corner(x0 + 1, y0, dx - 1, dy) - corner(x0, y0, dx, dy)) * u;
    const bottom =
      corner(x0, y0 + 1, dx, dy - 1) + (corner(x0 + 1, y0 + 1, dx - 1, dy - 1) - corner(x0, y0 + 1, dx, dy - 1)) * u;
    return (top + (bottom - top) * v) * 1.5;
  };
}

/** Stack octaves of noise: each has twice the frequency and half the amplitude of the last. */
export function fractal(
  noise: (x: number, y: number) => number,
  x: number,
  y: number,
  octaves: number,
): number {
  let total = 0;
  let amplitude = 1;
  let frequency = 1;
  let range = 0;
  for (let i = 0; i < octaves; i += 1) {
    total += noise(x * frequency, y * frequency) * amplitude;
    range += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return total / range;
}
