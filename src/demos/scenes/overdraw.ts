import * as THREE from 'three';
import { Polyline, addEdges, createCameraModel, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const MAX_LAYERS = 12;
/** The point the camera prop looks from. It looks along +X, through the cards, as far as FAR_X. */
const EYE = new THREE.Vector3(-4, 1.35, 0);
const FAR_X = 3.4;
const REACH = FAR_X - EYE.x;
/** The picture is 16 by 10 large pixels. FAR is the size of one of them where the view ends. */
const COLUMNS = 16;
const ROWS = 10;
const FAR = 0.2;
/** The wall behind shows the same pixels as flat tiles. */
const TILE = 0.28;
const WALL = new THREE.Vector3(0.9, 3.3, -2.9);
/** Radius of the round smoke picture, as a share of the card's width. */
const PUFF = 0.42;
const SMOKE_OPACITY = 0.3;

/** A pixel's column and row, counted from the middle of the picture. */
const column = (index: number): number => (index % COLUMNS) - (COLUMNS - 1) / 2;
const row = (index: number): number => Math.floor(index / COLUMNS) - (ROWS - 1) / 2;

const definition: DemoDefinition = {
  camera: { azimuth: 0.42, elevation: 0.34, distance: 14.5, target: [-0.5, 2, -0.6] },
  previewTime: 1.5,
  controls: [
    { kind: 'toggle', id: 'overdraw', label: 'Overdraw view', value: true },
    { kind: 'range', id: 'layers', label: 'Layers', min: 1, max: MAX_LAYERS, step: 1, value: 8, format: (value) => String(value) },
    {
      kind: 'range',
      id: 'size',
      label: 'Card size',
      min: 0.8,
      max: 2.2,
      step: 0.1,
      value: 1.5,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'busiest', label: 'Layers on the busiest pixel' },
    { id: 'work', label: 'Pixel work' },
  ],

  setup({ scene, palette, number, flag, readout, label }) {
    const prop = createCameraModel(palette.ink, palette.cyan);
    prop.rotation.y = -Math.PI / 2;
    prop.position.set(EYE.x - 0.65, EYE.y, 0);
    const stand = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, EYE.y - 0.2, 16), matte(palette.stone)));
    stand.position.set(prop.position.x, (EYE.y - 0.2) / 2, 0);
    scene.add(prop, stand);
    label('Camera', prop, [0, -20]);

    // Dotted lines from the camera to a frame mark what it can see.
    const halfWidth = (COLUMNS * FAR) / 2;
    const halfHeight = (ROWS * FAR) / 2;
    const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]] as const;
    const frame = corners.map(([y, z]) => new THREE.Vector3(FAR_X, EYE.y + y * halfHeight, z * halfWidth));
    scene.add(staticLine(frame, palette.ink, { width: 2 }));
    for (const corner of frame.slice(1)) scene.add(staticLine([EYE, corner], palette.inkSoft, { width: 2, dotted: true }));

    // The wall: one flat tile for each pixel the camera draws.
    const wallHeight = WALL.y + (ROWS * TILE) / 2 + 0.2;
    const wall = solid(new THREE.Mesh(new THREE.BoxGeometry(COLUMNS * TILE + 0.4, wallHeight, 0.16), matte(palette.stone)));
    wall.position.set(WALL.x, wallHeight / 2, WALL.z - 0.1);
    addEdges(wall, palette.ink, 0.5);
    const pixels = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(TILE * 0.9, TILE * 0.9),
      new THREE.MeshBasicMaterial({ color: palette.white }),
      COLUMNS * ROWS,
    );
    pixels.position.copy(WALL);
    const placement = new THREE.Matrix4();
    for (let p = 0; p < COLUMNS * ROWS; p += 1) pixels.setMatrixAt(p, placement.makeTranslation(column(p) * TILE, row(p) * TILE, 0));
    scene.add(wall, pixels);
    label('What the camera draws', new THREE.Vector3(WALL.x, wallHeight, WALL.z), [0, -6]);

    // The smoke cards: a round puff on a square card. The whole square is shaded, corners included.
    const see = { transparent: true, side: THREE.DoubleSide, depthWrite: false } as const;
    const smoke = new THREE.MeshBasicMaterial({ color: palette.inkSoft, opacity: SMOKE_OPACITY, ...see });
    const step = new THREE.MeshBasicMaterial({ color: palette.red, opacity: 0.16, ...see });
    const quadShape = new THREE.PlaneGeometry(1, 1);
    const puffShape = new THREE.CircleGeometry(PUFF, 40);
    const edgeShape = new THREE.EdgesGeometry(quadShape);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.5 });
    const dotShape = new THREE.SphereGeometry(0.085, 14, 10);
    const dotMaterial = new THREE.MeshBasicMaterial({ color: palette.ink });
    const cards = Array.from({ length: MAX_LAYERS }, (_, index) => {
      const group = new THREE.Group();
      group.rotation.y = -Math.PI / 2;
      group.position.x = 2.9 - index * 0.36;
      const quad = new THREE.Mesh(quadShape, step);
      const puff = new THREE.Mesh(puffShape, smoke);
      const dot = new THREE.Mesh(dotShape, dotMaterial);
      group.add(quad, puff, new THREE.LineSegments(edgeShape, edgeMaterial));
      scene.add(group, dot);
      // How far along the view this card sits, from 0 at the camera to 1 at the frame.
      return { group, quad, puff, dot, depth: (group.position.x - EYE.x) / REACH };
    });
    label('Smoke cards', new THREE.Vector3(1.2, 0, 1.5), [0, 24]);

    // A line from the camera along the busiest pixel, with a dot on every card it crosses.
    const ray = new Polyline(2, palette.ink, { width: 3 });
    const rayEnd = new THREE.Vector3();
    const rayPoints = [EYE, rayEnd];
    const rayLabel = new THREE.Object3D();
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(TILE * Math.SQRT1_2, TILE * Math.SQRT1_2 * 1.4, 4, 1, Math.PI / 4),
      new THREE.MeshBasicMaterial({ color: palette.ink }),
    );
    scene.add(ray.object, marker);
    label('Busiest pixel', rayLabel, [0, 30]);

    const blank = new THREE.Color(palette.clay);
    const hot = new THREE.Color(palette.red);
    const grey = new THREE.Color(palette.inkSoft);
    const tint = new THREE.Color();

    return {
      update(_dt, time) {
        const layers = number('layers');
        const half = number('size') / 2;
        const overdraw = flag('overdraw');

        for (let i = 0; i < MAX_LAYERS; i += 1) {
          const card = cards[i];
          if (!card) continue;
          card.group.visible = i < layers;
          card.group.position.y = EYE.y + 0.25 * card.depth * Math.sin(time * 0.31 + i * 2.6);
          card.group.position.z = 0.9 * card.depth * Math.sin(time * 0.4 + i * 1.9);
          card.group.scale.setScalar(half * 2);
          card.quad.visible = overdraw;
          card.puff.visible = !overdraw;
        }

        // For every pixel, follow its line of sight and count the cards it passes through.
        let busiest = 0;
        let most = -1;
        let nearest = Infinity;
        let total = 0;
        for (let p = 0; p < COLUMNS * ROWS; p += 1) {
          const y = row(p) * FAR;
          const z = column(p) * FAR;
          let quads = 0;
          let puffs = 0;
          for (let i = 0; i < layers; i += 1) {
            const card = cards[i];
            if (!card) continue;
            const dy = y * card.depth - (card.group.position.y - EYE.y);
            const dz = z * card.depth - card.group.position.z;
            if (Math.abs(dy) > half || Math.abs(dz) > half) continue;
            quads += 1;
            if (Math.hypot(dy, dz) <= PUFF * 2 * half) puffs += 1;
          }
          total += quads;
          const offCentre = y * y + z * z;
          if (quads > most || (quads === most && offCentre < nearest)) {
            busiest = p;
            most = quads;
            nearest = offCentre;
          }
          if (overdraw) tint.lerpColors(blank, hot, quads / MAX_LAYERS);
          else tint.lerpColors(blank, grey, 1 - (1 - SMOKE_OPACITY) ** puffs);
          pixels.setColorAt(p, tint);
        }
        if (pixels.instanceColor) pixels.instanceColor.needsUpdate = true;

        rayEnd.set(FAR_X, EYE.y + row(busiest) * FAR, column(busiest) * FAR);
        ray.set(rayPoints);
        rayLabel.position.lerpVectors(EYE, rayEnd, 0.16);
        marker.position.set(WALL.x + column(busiest) * TILE, WALL.y + row(busiest) * TILE, WALL.z + 0.02);
        for (let i = 0; i < MAX_LAYERS; i += 1) {
          const card = cards[i];
          if (!card) continue;
          card.dot.position.lerpVectors(EYE, rayEnd, card.depth);
          const dy = card.dot.position.y - card.group.position.y;
          const dz = card.dot.position.z - card.group.position.z;
          card.dot.visible = i < layers && Math.abs(dy) <= half && Math.abs(dz) <= half;
        }

        readout('busiest', `${most} of ${layers}`);
        readout('work', `${(total / (COLUMNS * ROWS)).toFixed(1)} screens of pixels`);
      },
    };
  },
};

export default definition;
