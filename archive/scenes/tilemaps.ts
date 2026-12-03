import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addEdges, clamp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COLUMNS = 10;
const ROWS = 6;
const TILES = COLUMNS * ROWS;
const CELL = 0.8;
const GRID_Z = -1.4;
const RACK_Z = -3.3;
const RACK_GAP = 1.9;
const FALL_TIME = 0.35;
const FALL_HEIGHT = 1.6;
const HOLD = 2.4;
const KINDS = ['Grass', 'Path', 'Water', 'Wall', 'Tree'] as const;

/** Each level is only a list of numbers: one per cell, row by row. Each number picks a tile from the rack. */
const LEVELS: Record<string, readonly number[]> = {
  meadow: [
    4, 0, 0, 0, 1, 0, 0, 4, 4, 0,
    0, 0, 4, 0, 1, 0, 3, 3, 3, 0,
    0, 0, 0, 0, 1, 1, 1, 0, 3, 0,
    2, 2, 0, 0, 0, 0, 1, 0, 0, 4,
    2, 2, 2, 0, 0, 0, 1, 1, 1, 1,
    2, 2, 2, 2, 0, 4, 0, 0, 0, 0,
  ],
  island: [
    2, 2, 2, 2, 2, 2, 2, 2, 2, 2,
    2, 2, 0, 0, 0, 4, 0, 2, 2, 2,
    2, 0, 0, 4, 0, 0, 0, 0, 2, 2,
    2, 0, 1, 1, 1, 1, 0, 4, 0, 2,
    2, 2, 0, 0, 4, 1, 0, 0, 2, 2,
    2, 2, 2, 2, 2, 1, 2, 2, 2, 2,
  ],
  fort: [
    0, 0, 3, 3, 3, 3, 3, 3, 0, 4,
    0, 0, 3, 1, 1, 1, 1, 3, 0, 0,
    1, 1, 1, 1, 0, 0, 1, 3, 0, 0,
    0, 0, 3, 1, 0, 0, 1, 3, 0, 4,
    0, 0, 3, 1, 1, 1, 1, 3, 0, 0,
    4, 0, 3, 3, 3, 1, 3, 3, 0, 0,
  ],
};

const cellX = (column: number): number => (column - (COLUMNS - 1) / 2) * CELL;
const cellZ = (row: number): number => GRID_Z + row * CELL;
const rackX = (kind: number): number => (kind - (KINDS.length - 1) / 2) * RACK_GAP;

function slab(height: number): THREE.BufferGeometry {
  return new THREE.BoxGeometry(CELL * 0.92, height, CELL * 0.92).translate(0, height / 2, 0);
}

/** Give every corner of a shape the same colour, so two shapes can be joined into one tile. */
function paint(geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const tone = new THREE.Color(hex);
  const count = geometry.getAttribute('position').count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) tone.toArray(colours, i * 3);
  return geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.25, elevation: 0.72, distance: 13.8, target: [0, 0.2, -0.1] },
  previewTime: 4.6,
  controls: [
    {
      kind: 'choice',
      id: 'level',
      label: 'Level',
      value: 'meadow',
      options: [
        { value: 'meadow', label: 'Meadow' },
        { value: 'island', label: 'Island' },
        { value: 'fort', label: 'Fort' },
      ],
    },
    {
      kind: 'range',
      id: 'rate',
      label: 'Building speed',
      min: 2,
      max: 20,
      step: 1,
      value: 7,
      format: (value) => `${value} per second`,
      describe: (value) => `${value} tiles per second`,
    },
  ],
  readouts: [
    { id: 'placed', label: 'Tiles placed' },
    { id: 'kinds', label: 'Kinds used' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    // The rack: one model for each kind of tile. Everything in the level is a copy of one of these.
    const tree = mergeGeometries([
      paint(slab(0.2), palette.neon),
      paint(new THREE.ConeGeometry(0.27, 0.72, 7).translate(0, 0.56, 0), palette.green),
    ]);
    const kinds = [
      { shape: slab(0.2), material: matte(palette.neon) },
      { shape: slab(0.12), material: matte(palette.bronze) },
      { shape: slab(0.06), material: matte(palette.sky) },
      { shape: slab(0.75), material: matte(palette.purple) },
      { shape: tree, material: matte(palette.white, { vertexColors: true, flatShading: true }) },
    ];

    const shelf = new THREE.Mesh(new THREE.BoxGeometry(RACK_GAP * KINDS.length, 0.1, 1.2).translate(0, 0.05, 0), matte(palette.clay));
    shelf.position.z = RACK_Z;
    addEdges(shelf, palette.ink, 0.5);
    scene.add(solid(shelf));

    const rack = kinds.map(({ shape, material }, kind) => {
      const sample = new THREE.Mesh(shape, material);
      addEdges(sample, palette.ink, 0.5);
      scene.add(solid(sample));
      label(`${kind} ${KINDS[kind] ?? ''}`, new THREE.Vector3(rackX(kind), 1.4, RACK_Z), [0, 0]);
      return sample;
    });
    // The level: one instanced mesh per kind draws every copy of that tile in a single call.
    const layers = kinds.map(({ shape, material }) => {
      const mesh = new THREE.InstancedMesh(shape, material, TILES);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return mesh;
    });

    const halfWidth = (COLUMNS * CELL) / 2;
    const back = GRID_Z - CELL / 2;
    const front = back + ROWS * CELL;
    const border = [[-halfWidth, back], [halfWidth, back], [halfWidth, front], [-halfWidth, front], [-halfWidth, back]];
    scene.add(staticLine(border.map(([x, z]) => new THREE.Vector3(x, 0.012, z)), palette.inkSoft, { width: 2, dotted: true }));

    // A frame on the shelf marks the rack tile that is being copied.
    const reach = CELL * 0.62;
    const frame = staticLine(
      [[-reach, -reach], [reach, -reach], [reach, reach], [-reach, reach], [-reach, -reach]].map(([x, z]) => new THREE.Vector3(x, 0.12, z)),
      palette.red,
      { width: 4 },
    );
    const falling = new THREE.Object3D();
    scene.add(frame, falling);
    const fallingLabel = label('', falling, [0, -4]);
    const rowLabel = label('', new THREE.Vector3(0, 0, front), [0, 44]);

    const placement = new THREE.Object3D();
    const starts = new Float32Array(TILES);
    const counts = new Array<number>(KINDS.length).fill(0);
    let built = '';
    let clock = 0;
    let budget = 1;
    let started = 0;
    let described = -1;

    return {
      update(dt) {
        const name = text('level');
        const map = LEVELS[name] ?? [];
        clock += dt;
        const finished = started >= TILES && clock - (starts[TILES - 1] ?? 0) > FALL_TIME + HOLD;
        if (name !== built || finished) {
          built = name;
          clock = 0;
          budget = 1;
          started = 0;
          described = -1;
        }
        // Read the next numbers from the array and start one tile for each.
        if (started < TILES) budget += dt * number('rate');
        while (budget >= 1 && started < TILES) {
          budget -= 1;
          starts[started] = clock;
          started += 1;
        }

        counts.fill(0);
        let landed = 0;
        let lastFall = 1;
        for (let i = 0; i < started; i += 1) {
          const kind = map[i] ?? 0;
          const slot = counts[kind] ?? 0;
          lastFall = clamp((clock - (starts[i] ?? 0)) / FALL_TIME, 0, 1);
          if (lastFall >= 1) landed += 1;
          placement.position.set(cellX(i % COLUMNS), FALL_HEIGHT * (1 - lastFall * lastFall), cellZ(Math.floor(i / COLUMNS)));
          placement.updateMatrix();
          layers[kind]?.setMatrixAt(slot, placement.matrix);
          counts[kind] = slot + 1;
        }
        let used = 0;
        for (let index = 0; index < layers.length; index += 1) {
          const layer = layers[index];
          if (!layer) continue;
          layer.count = counts[index] ?? 0;
          layer.instanceMatrix.needsUpdate = true;
          if (layer.count > 0) used += 1;
        }

        // Lift the rack tile that is being copied, and show the number that asked for it.
        const newest = started - 1;
        const placing = lastFall < 1;
        const kind = map[newest] ?? 0;
        for (let index = 0; index < rack.length; index += 1) {
          rack[index]?.position.set(rackX(index), placing && index === kind ? 0.45 : 0.1, RACK_Z);
        }
        falling.position.copy(placement.position).setY(placement.position.y + 0.35);
        fallingLabel.setVisible(placing);
        frame.visible = placing;
        frame.position.set(rackX(kind), 0, RACK_Z);
        if (newest !== described) {
          described = newest;
          const row = Math.floor(newest / COLUMNS);
          const numbers = map.slice(row * COLUMNS, (row + 1) * COLUMNS).map((value, column) => (column === newest % COLUMNS ? `[${value}]` : value));
          fallingLabel.setText(String(kind));
          rowLabel.setText(`Row ${row + 1} of the array: ${numbers.join(' ')}`);
        }

        readout('placed', `${landed} of ${TILES}`);
        readout('kinds', `${used} of ${KINDS.length}`);
      },
    };
  },
};

export default definition;
