import * as THREE from 'three';
import { clamp, matte } from '../kit/helpers.ts';
import { createNoise2D, fractal } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const CELLS = 64;
const SIZE = 9;
const FLOOR = 0.55;
const SLAB = 0.5;
const SEA = 0.3;
const DRIFT = 0.22;

const definition: DemoDefinition = {
  camera: { azimuth: 0.62, elevation: 0.56, distance: 18.5, target: [0, 1.5, 0] },
  previewTime: 0.5,
  controls: [
    {
      kind: 'range',
      id: 'octaves',
      label: 'Octaves',
      min: 1,
      max: 6,
      step: 1,
      value: 4,
      format: (value) => String(value),
    },
    {
      kind: 'range',
      id: 'feature',
      label: 'Size of the hills',
      min: 1.5,
      max: 6,
      step: 0.1,
      value: 3.4,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
    {
      kind: 'range',
      id: 'height',
      label: 'Height',
      min: 0.4,
      max: 3,
      step: 0.1,
      value: 2,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
    { kind: 'action', id: 'seed', label: 'New seed' },
  ],
  readouts: [
    { id: 'seed', label: 'Seed' },
    { id: 'peak', label: 'Highest point' },
  ],

  setup({ scene, palette, number, readout }) {
    const side = CELLS + 1;
    const heights = new Float32Array(side * side);
    const raw = new Float32Array(side * side);

    // Two triangles for each cell, each with its own flat colour.
    const triangleCount = CELLS * CELLS * 2;
    const positions = new Float32Array(triangleCount * 9);
    const colors = new Float32Array(triangleCount * 9);
    const surface = new THREE.BufferGeometry();
    surface.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    surface.setAttribute('color', new THREE.BufferAttribute(colors, 3).setUsage(THREE.DynamicDrawUsage));
    const land = new THREE.Mesh(surface, matte(0xffffff, { vertexColors: true, flatShading: true }));
    land.castShadow = true;
    land.receiveShadow = true;
    land.frustumCulled = false;

    // Walls that close the four sides, so the land reads as a solid block.
    const wallPositions = new Float32Array(CELLS * 4 * 18);
    const walls = new THREE.BufferGeometry();
    walls.setAttribute('position', new THREE.BufferAttribute(wallPositions, 3).setUsage(THREE.DynamicDrawUsage));
    const sides = new THREE.Mesh(walls, matte(palette.bronze, { flatShading: true, side: THREE.DoubleSide }));
    sides.castShadow = true;
    sides.frustumCulled = false;

    const base = new THREE.Mesh(new THREE.BoxGeometry(SIZE, 0.08, SIZE), matte(palette.bronze));
    base.position.y = FLOOR;
    base.castShadow = true;
    scene.add(land, sides, base);

    const bands = [
      { below: 0.16, color: new THREE.Color(palette.blue) },
      { below: SEA, color: new THREE.Color(palette.sky) },
      { below: 0.36, color: new THREE.Color(palette.yellow) },
      { below: 0.58, color: new THREE.Color(palette.neon) },
      { below: 0.8, color: new THREE.Color(0x2f9e4f) },
      { below: 0.93, color: new THREE.Color(palette.stone) },
      { below: Infinity, color: new THREE.Color(palette.white) },
    ];
    const bandFor = (level: number): THREE.Color => {
      for (const band of bands) if (level < band.below) return band.color;
      return bands[bands.length - 1]!.color;
    };

    let seed = 2026;
    let noise = createNoise2D(seed);
    let drift = 0;

    const worldAt = (index: number): number => (index / CELLS - 0.5) * SIZE;

    const rebuild = (): void => {
      const octaves = number('octaves');
      const feature = number('feature');
      const scale = number('height');
      let peak = 0;

      for (let row = 0; row < side; row += 1) {
        for (let column = 0; column < side; column += 1) {
          const sample = fractal(noise, worldAt(column) / feature + drift, worldAt(row) / feature, octaves);
          // Noise runs from about -1 to 1. Bring it to 0..1, then sharpen the peaks.
          const level = clamp(sample * 0.62 + 0.5, 0, 1) ** 1.35;
          const index = row * side + column;
          raw[index] = level;
          heights[index] = Math.max(level, SEA) * scale;
          peak = Math.max(peak, heights[index] ?? 0);
        }
      }

      let cursor = 0;
      const put = (column: number, row: number): void => {
        positions[cursor] = worldAt(column);
        positions[cursor + 1] = FLOOR + SLAB + (heights[row * side + column] ?? 0);
        positions[cursor + 2] = worldAt(row);
        cursor += 3;
      };
      const paint = (start: number, color: THREE.Color): void => {
        for (let i = 0; i < 3; i += 1) {
          colors[start + i * 3] = color.r;
          colors[start + i * 3 + 1] = color.g;
          colors[start + i * 3 + 2] = color.b;
        }
      };
      const level = (column: number, row: number): number => raw[row * side + column] ?? 0;

      for (let row = 0; row < CELLS; row += 1) {
        for (let column = 0; column < CELLS; column += 1) {
          const first = cursor;
          put(column, row);
          put(column, row + 1);
          put(column + 1, row);
          paint(first, bandFor((level(column, row) + level(column, row + 1) + level(column + 1, row)) / 3));
          const second = cursor;
          put(column + 1, row);
          put(column, row + 1);
          put(column + 1, row + 1);
          paint(second, bandFor((level(column + 1, row) + level(column, row + 1) + level(column + 1, row + 1)) / 3));
        }
      }
      surface.getAttribute('position').needsUpdate = true;
      surface.getAttribute('color').needsUpdate = true;

      // Side walls: one quad per cell along each of the four edges.
      let wall = 0;
      const quad = (ax: number, az: number, ah: number, bx: number, bz: number, bh: number): void => {
        const bottom = FLOOR;
        const values = [ax, bottom, az, bx, bottom, bz, ax, ah, az, bx, bottom, bz, bx, bh, bz, ax, ah, az];
        wallPositions.set(values, wall);
        wall += 18;
      };
      const top = (column: number, row: number): number => FLOOR + SLAB + (heights[row * side + column] ?? 0);
      for (let i = 0; i < CELLS; i += 1) {
        quad(worldAt(i), worldAt(0), top(i, 0), worldAt(i + 1), worldAt(0), top(i + 1, 0));
        quad(worldAt(i), worldAt(CELLS), top(i, CELLS), worldAt(i + 1), worldAt(CELLS), top(i + 1, CELLS));
        quad(worldAt(0), worldAt(i), top(0, i), worldAt(0), worldAt(i + 1), top(0, i + 1));
        quad(worldAt(CELLS), worldAt(i), top(CELLS, i), worldAt(CELLS), worldAt(i + 1), top(CELLS, i + 1));
      }
      walls.getAttribute('position').needsUpdate = true;

      readout('seed', String(seed));
      readout('peak', `${peak.toFixed(1)} m`);
    };

    return {
      update(dt) {
        drift += (dt * DRIFT) / number('feature');
        rebuild();
      },
      onControl(id) {
        if (id !== 'seed') return;
        seed = 1000 + Math.floor(Math.random() * 9000);
        noise = createNoise2D(seed);
      },
    };
  },
};

export default definition;
