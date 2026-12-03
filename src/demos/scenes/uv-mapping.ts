import * as THREE from 'three';
import { addEdges, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const SIZE = 1.6;
const COLUMNS = 4;
const ROWS = 3;
/** The net is four faces wide. Shift it so the flat layout sits in the middle of the stage. */
const SHIFT = -SIZE / 2;

interface Cell {
  column: number;
  row: number;
  pips: number;
  tone: string;
}

/** Where each face of the cube sits in the image. Opposite faces of a die add up to seven. */
const cells = {
  west: { column: 0, row: 1, pips: 3, tone: '#99edff' },
  top: { column: 1, row: 1, pips: 1, tone: '#adff00' },
  east: { column: 2, row: 1, pips: 4, tone: '#ffc4d8' },
  bottom: { column: 3, row: 1, pips: 6, tone: '#c0b1ff' },
  north: { column: 1, row: 0, pips: 2, tone: '#3fb5fe' },
  south: { column: 1, row: 2, pips: 5, tone: '#fff000' },
} satisfies Record<string, Cell>;

const pipLayouts: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Paint the image: one flat colour per face, with square pips. */
function paintImage(): THREE.CanvasTexture {
  const cell = 256;
  const canvas = document.createElement('canvas');
  canvas.width = cell * COLUMNS;
  canvas.height = cell * ROWS;
  const context = canvas.getContext('2d');
  if (context) {
    for (const face of Object.values(cells)) {
      const left = face.column * cell;
      const top = face.row * cell;
      context.fillStyle = face.tone;
      context.fillRect(left, top, cell, cell);
      context.fillStyle = '#0b0b0d';
      const pip = cell * 0.15;
      for (const [x, y] of pipLayouts[face.pips] ?? []) {
        context.fillRect(left + cell / 2 + x * cell * 0.27 - pip / 2, top + cell / 2 + y * cell * 0.27 - pip / 2, pip, pip);
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A flat square that faces up, with its texture coordinates set to one cell of the image. */
function createFace(cell: Cell, offsetX: number, offsetZ: number, material: THREE.Material, ink: number): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(SIZE, SIZE);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, (cell.column + uv.getX(i)) / COLUMNS, (ROWS - 1 - cell.row + uv.getY(i)) / ROWS);
  }
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(offsetX, 0, offsetZ);
  const face = solid(new THREE.Mesh(geometry, material));
  addEdges(face, ink, 0.9, 1);
  return face;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.42, elevation: 0.74, distance: 12.5, target: [0, 0.45, 0] },
  previewTime: 0.3,
  controls: [
    { kind: 'toggle', id: 'auto', label: 'Fold and unfold by itself', value: true },
    {
      kind: 'range',
      id: 'unfold',
      label: 'Unfolded, when not moving by itself',
      min: 0,
      max: 100,
      step: 1,
      value: 55,
      format: (value) => `${value}%`,
      describe: (value) => `${value} percent`,
    },
  ],
  readouts: [{ id: 'state', label: 'Unfolded' }],

  setup({ scene, palette, flag, number, readout, label }) {
    const material = matte(0xffffff, { map: paintImage(), side: THREE.DoubleSide });
    const half = SIZE / 2;

    // The top face stays level. The four walls hang from its edges, and the
    // bottom face hangs from the far edge of the east wall.
    const net = new THREE.Group();
    net.position.x = SHIFT;
    scene.add(net);

    net.add(createFace(cells.top, 0, 0, material, palette.ink));

    const hinge = (x: number, z: number, parent: THREE.Object3D): THREE.Group => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      parent.add(group);
      return group;
    };
    const west = hinge(-half, 0, net);
    west.add(createFace(cells.west, -half, 0, material, palette.ink));
    const east = hinge(half, 0, net);
    east.add(createFace(cells.east, half, 0, material, palette.ink));
    const north = hinge(0, -half, net);
    north.add(createFace(cells.north, 0, -half, material, palette.ink));
    const south = hinge(0, half, net);
    south.add(createFace(cells.south, 0, half, material, palette.ink));
    const bottom = hinge(SIZE, 0, east);
    bottom.add(createFace(cells.bottom, half, 0, material, palette.ink));

    // The dotted frame is the whole image, from 0 to 1 in both directions.
    const left = SHIFT - SIZE * 1.5;
    const right = SHIFT + SIZE * 2.5;
    const depth = SIZE * 1.5;
    const corners = [
      new THREE.Vector3(left, 0.012, -depth),
      new THREE.Vector3(right, 0.012, -depth),
      new THREE.Vector3(right, 0.012, depth),
      new THREE.Vector3(left, 0.012, depth),
    ];
    scene.add(staticLine([...corners, corners[0] ?? new THREE.Vector3()], palette.ink, { width: 2.4, dotted: true }));
    label('The whole image', new THREE.Vector3(left + SIZE * 0.5, 0, -depth), [0, -8]);

    return {
      update(_dt, time) {
        const unfolded = flag('auto')
          ? smoothstep(Math.sin(time * 0.8) * 0.75 + 0.5)
          : number('unfold') / 100;
        const fold = (1 - unfolded) * (Math.PI / 2);

        west.rotation.z = fold;
        east.rotation.z = -fold;
        north.rotation.x = -fold;
        south.rotation.x = fold;
        bottom.rotation.z = -fold;
        // Lower the top as the walls open, so their free edges stay on the ground.
        net.position.y = SIZE * Math.sin(fold) + 0.02;

        readout('state', `${Math.round(unfolded * 100)}%`);
      },
    };
  },
};

export default definition;
