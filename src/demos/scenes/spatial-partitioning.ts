import * as THREE from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { addEdges, matte, solid } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const MAX_OBJECTS = 80;
const MAX_CELLS = 12;
/** Each floor is a square this wide. Both floors show the same moving blocks. */
const FLOOR = 4.4;
const HALF = FLOOR / 2;
const SIZE = 0.2;
const TOP = 0.08;
const CENTRES = [-2.55, 2.55] as const;

/** Separate line segments in one buffer that is rewritten in place. */
class Segments {
  readonly object: LineSegments2;
  private readonly buffer: THREE.InterleavedBuffer;
  private readonly capacity: number;
  private count = 0;

  constructor(capacity: number, color: number, width: number) {
    this.capacity = capacity;
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(new Float32Array(capacity * 6));
    this.buffer = (geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute).data;
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    this.object = new LineSegments2(geometry, new LineMaterial({ color, linewidth: width }));
    this.object.frustumCulled = false;
    this.object.raycast = () => {};
  }

  clear(): void {
    this.count = 0;
  }

  add(ax: number, az: number, bx: number, bz: number, y: number): void {
    if (this.count >= this.capacity) return;
    const array = this.buffer.array as Float32Array;
    const start = this.count * 6;
    array[start] = ax;
    array[start + 1] = y;
    array[start + 2] = az;
    array[start + 3] = bx;
    array[start + 4] = y;
    array[start + 5] = bz;
    this.count += 1;
  }

  commit(): void {
    this.buffer.needsUpdate = true;
    this.object.geometry.instanceCount = this.count;
  }
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.1, elevation: 0.82, distance: 13.6, target: [-0.3, 0, 0.1] },
  previewTime: 2,
  controls: [
    {
      kind: 'range',
      id: 'objects',
      label: 'Objects',
      min: 8,
      max: MAX_OBJECTS,
      step: 4,
      value: 32,
      format: (value) => String(value),
      describe: (value) => `${value} blocks on each floor`,
    },
    {
      kind: 'range',
      id: 'cells',
      label: 'Grid cells per side',
      min: 2,
      max: MAX_CELLS,
      step: 1,
      value: 8,
      format: (value) => `${value} by ${value}`,
      describe: (value) => `${value} by ${value} cells`,
    },
  ],
  readouts: [
    { id: 'all', label: 'Checks, every pair' },
    { id: 'grid', label: 'Checks, with the grid' },
    { id: 'overlaps', label: 'Overlaps found' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const random = createRandom(11);
    const x = new Float32Array(MAX_OBJECTS);
    const z = new Float32Array(MAX_OBJECTS);
    const vx = new Float32Array(MAX_OBJECTS);
    const vz = new Float32Array(MAX_OBJECTS);
    const reach = HALF - SIZE / 2;
    for (let i = 0; i < MAX_OBJECTS; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 0.35 + random() * 0.6;
      x[i] = (random() * 2 - 1) * reach;
      z[i] = (random() * 2 - 1) * reach;
      vx[i] = Math.cos(angle) * speed;
      vz[i] = Math.sin(angle) * speed;
    }

    for (const centre of CENTRES) {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(FLOOR + 0.3, TOP, FLOOR + 0.3), matte(palette.clay));
      plate.position.set(centre, TOP / 2, 0);
      addEdges(plate, palette.ink, 0.5);
      scene.add(solid(plate, false));
    }

    // The cells around the followed block: the only ones the grid looks in.
    const nearby = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matte(palette.stone));
    nearby.rotation.x = -Math.PI / 2;
    nearby.position.y = TOP + 0.004;
    nearby.receiveShadow = true;
    scene.add(nearby);

    const blockShape = new THREE.BoxGeometry(SIZE, SIZE, SIZE);
    blockShape.translate(0, SIZE / 2, 0);
    const blocks = solid(new THREE.InstancedMesh(blockShape, matte(palette.white), MAX_OBJECTS * 2));
    blocks.frustumCulled = false;
    scene.add(blocks);

    const cellLines = new Segments((MAX_CELLS + 1) * 2, palette.inkSoft, 1.5);
    const testLines = new Segments(MAX_OBJECTS * 2, palette.ink, 1.3);
    scene.add(cellLines.object, testLines.object);

    label('Test every pair', new THREE.Vector3(CENTRES[0], 0, HALF + 0.15), [0, 34]);
    label('Test nearby cells only', new THREE.Vector3(CENTRES[1], 0, HALF + 0.15), [0, 34]);
    const followedLeft = new THREE.Vector3();
    const followedRight = new THREE.Vector3();
    label('Followed block', followedLeft, [0, -8]);
    label('Followed block', followedRight, [0, -8]);

    // Which blocks each method found touching another one.
    const hitAll = new Uint8Array(MAX_OBJECTS);
    const hitGrid = new Uint8Array(MAX_OBJECTS);
    // The grid: the first block in each cell, then a chain from block to block.
    const first = new Int16Array(MAX_CELLS * MAX_CELLS);
    const next = new Int16Array(MAX_OBJECTS);
    const cellOf = new Int16Array(MAX_OBJECTS);

    const placement = new THREE.Object3D();
    const colours = {
      plain: new THREE.Color(palette.sky),
      touching: new THREE.Color(palette.red),
      followed: new THREE.Color(palette.purple),
    };
    let cells = 1;
    let cell = FLOOR;
    let drawnCells = 0;
    let readoutClock = 1;

    const touching = (a: number, b: number): boolean =>
      Math.abs(x[a]! - x[b]!) < SIZE && Math.abs(z[a]! - z[b]!) < SIZE;
    /** The column or row of cells that a position falls in. */
    const column = (value: number): number => Math.min(cells - 1, Math.max(0, Math.floor((value + HALF) / cell)));

    return {
      update(dt) {
        const count = Math.min(MAX_OBJECTS, Math.max(2, Math.round(number('objects'))));
        cells = Math.min(MAX_CELLS, Math.max(1, Math.round(number('cells'))));
        cell = FLOOR / cells;

        for (let i = 0; i < count; i += 1) {
          x[i] = x[i]! + vx[i]! * dt;
          z[i] = z[i]! + vz[i]! * dt;
          if (Math.abs(x[i]!) > reach) {
            x[i] = Math.sign(x[i]!) * reach;
            vx[i] = -vx[i]!;
          }
          if (Math.abs(z[i]!) > reach) {
            z[i] = Math.sign(z[i]!) * reach;
            vz[i] = -vz[i]!;
          }
        }

        // Without a grid: test each block against every other block.
        hitAll.fill(0);
        let checksAll = 0;
        let pairsAll = 0;
        for (let a = 0; a < count; a += 1) {
          for (let b = a + 1; b < count; b += 1) {
            checksAll += 1;
            if (!touching(a, b)) continue;
            hitAll[a] = hitAll[b] = 1;
            pairsAll += 1;
          }
        }

        // With a grid: file each block under its cell, then test it against
        // the blocks in that cell and the eight cells around it.
        first.fill(-1);
        for (let i = 0; i < count; i += 1) {
          const index = column(x[i]!) + column(z[i]!) * cells;
          cellOf[i] = index;
          next[i] = first[index]!;
          first[index] = i;
        }
        hitGrid.fill(0);
        testLines.clear();
        let checksGrid = 0;
        let pairsGrid = 0;
        for (let a = 0; a < count; a += 1) {
          const home = cellOf[a]!;
          const cx = home % cells;
          const cz = (home - cx) / cells;
          for (let nz = Math.max(0, cz - 1); nz <= Math.min(cells - 1, cz + 1); nz += 1) {
            for (let nx = Math.max(0, cx - 1); nx <= Math.min(cells - 1, cx + 1); nx += 1) {
              for (let b = first[nx + nz * cells]!; b >= 0; b = next[b]!) {
                if (b <= a) continue;
                checksGrid += 1;
                if (a === 0) testLines.add(CENTRES[1] + x[0]!, z[0]!, CENTRES[1] + x[b]!, z[b]!, TOP + SIZE / 2);
                if (!touching(a, b)) continue;
                hitGrid[a] = hitGrid[b] = 1;
                pairsGrid += 1;
              }
            }
          }
        }
        for (let b = 1; b < count; b += 1) {
          testLines.add(CENTRES[0] + x[0]!, z[0]!, CENTRES[0] + x[b]!, z[b]!, TOP + SIZE / 2);
        }
        testLines.commit();

        // Draw both floors from the same positions, each with its own results.
        for (let side = 0; side < 2; side += 1) {
          const hits = side === 0 ? hitAll : hitGrid;
          for (let i = 0; i < count; i += 1) {
            placement.position.set(CENTRES[side]! + x[i]!, TOP, z[i]!);
            placement.scale.set(1, hits[i] ? 2.4 : 1, 1);
            placement.updateMatrix();
            const slot = side * count + i;
            blocks.setMatrixAt(slot, placement.matrix);
            blocks.setColorAt(slot, i === 0 ? colours.followed : hits[i] ? colours.touching : colours.plain);
          }
        }
        blocks.count = count * 2;
        blocks.instanceMatrix.needsUpdate = true;
        if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;

        if (cells !== drawnCells) {
          drawnCells = cells;
          cellLines.clear();
          for (let i = 0; i <= cells; i += 1) {
            const at = -HALF + i * cell;
            cellLines.add(CENTRES[1] + at, -HALF, CENTRES[1] + at, HALF, TOP + 0.008);
            cellLines.add(CENTRES[1] - HALF, at, CENTRES[1] + HALF, at, TOP + 0.008);
          }
          cellLines.commit();
        }

        const fx = column(x[0]!);
        const fz = column(z[0]!);
        const left = Math.max(0, fx - 1);
        const right = Math.min(cells - 1, fx + 1) + 1;
        const back = Math.max(0, fz - 1);
        const front = Math.min(cells - 1, fz + 1) + 1;
        nearby.scale.set((right - left) * cell, (front - back) * cell, 1);
        nearby.position.x = CENTRES[1] - HALF + ((left + right) / 2) * cell;
        nearby.position.z = -HALF + ((back + front) / 2) * cell;
        followedLeft.set(CENTRES[0] + x[0]!, TOP + SIZE * 2.4, z[0]!);
        followedRight.set(CENTRES[1] + x[0]!, TOP + SIZE * 2.4, z[0]!);

        // The grid's count changes every frame, so show it a few times a second.
        readoutClock += dt;
        if (dt === 0 || readoutClock >= 0.25) {
          readoutClock = 0;
          readout('all', checksAll.toLocaleString('en'));
          readout('grid', checksGrid.toLocaleString('en'));
          readout('overlaps', pairsAll === pairsGrid ? `${pairsAll} on both floors` : `${pairsAll} and ${pairsGrid}`);
        }
      },
    };
  },
};

export default definition;
