import * as THREE from 'three';
import { addEdges, clamp, createCameraModel, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

/**
 * The picture on the overview page: a small game level on a floating slab of
 * tiles. A block hops around a path, a camera on a pole turns to follow it,
 * and the stage light draws real shadows. One idea from each topic, in one
 * scene.
 */

/** One character per tile. 0, 1, 2: ground by height. p: path. w: water. */
const MAP = ['22110000', '21ppppp0', '11p110p0', '00p120p0', '00p000p0', '00ppppp0', '000000ww', '00000www'] as const;

const SIZE = MAP.length;
const TILE = 0.72;
const BOARD = SIZE * TILE;
const STEP = 0.3;
/** The underside of every tile, where the slab begins. */
const FLOOR = -0.2;

/** The path as a closed loop of tiles, in walking order. */
const LOOP: readonly (readonly [number, number])[] = [
  [2, 1], [3, 1], [4, 1], [5, 1], [6, 1], [6, 2], [6, 3], [6, 4],
  [6, 5], [5, 5], [4, 5], [3, 5], [2, 5], [2, 4], [2, 3], [2, 2],
];

const TREES: readonly (readonly [number, number])[] = [
  [0, 0], [1, 0], [0, 2], [3, 0], [7, 0], [7, 2], [7, 3], [1, 4], [0, 5], [2, 7], [3, 6], [5, 3],
];

const ROCKS: readonly (readonly [number, number])[] = [
  [0, 1],
  [4, 4],
  [5, 0],
];

/** Seconds for one hop from tile to tile. */
const HOP = 0.64;
/** Share of each hop spent on the ground, at its start and again at its end. */
const GROUNDED = 0.16;
const LEAP = 0.42;

function tileTop(kind: string): number {
  if (kind === '1') return STEP;
  if (kind === '2') return STEP * 2;
  if (kind === 'w') return -0.1;
  return 0;
}

function tilePoint(column: number, row: number, target = new THREE.Vector3()): THREE.Vector3 {
  const kind = MAP[row]?.[column] ?? '0';
  return target.set((column - (SIZE - 1) / 2) * TILE, tileTop(kind), (row - (SIZE - 1) / 2) * TILE);
}

const definition: DemoDefinition = {
  camera: { azimuth: Math.PI / 4, elevation: 0.5, distance: 11.4, target: [0, -0.15, 0], fov: 30 },
  ground: false,
  orbit: false,
  previewTime: 2.2,

  setup({ scene, palette }) {
    const random = createRandom(31);
    const world = new THREE.Group();
    scene.add(world);

    // The tiles: one box per square of the map, drawn in a single call.
    const tones: Record<string, number> = {
      '0': palette.purple,
      '1': palette.lilac,
      '2': palette.pink,
      p: palette.sage,
      w: palette.blue,
    };
    const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), matte(0xffffff), SIZE * SIZE);
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const edgeCorners = boxEdges.getAttribute('position');
    const outline: number[] = [];
    const matrix = new THREE.Matrix4();
    const centre = new THREE.Vector3();
    const corner = new THREE.Vector3();
    const size = new THREE.Vector3();
    const upright = new THREE.Quaternion();
    const color = new THREE.Color();

    for (let row = 0; row < SIZE; row += 1) {
      for (let column = 0; column < SIZE; column += 1) {
        const kind = MAP[row]?.[column] ?? '0';
        const index = row * SIZE + column;
        tilePoint(column, row, centre);
        const height = centre.y - FLOOR;
        centre.y = FLOOR + height / 2;
        matrix.compose(centre, upright, size.set(TILE, height, TILE));
        tiles.setMatrixAt(index, matrix);
        tiles.setColorAt(index, color.setHex(tones[kind] ?? palette.purple));
        for (let i = 0; i < edgeCorners.count; i += 1) {
          corner.fromBufferAttribute(edgeCorners, i).applyMatrix4(matrix);
          outline.push(corner.x, corner.y, corner.z);
        }
      }
    }
    boxEdges.dispose();
    world.add(solid(tiles));

    const outlineGeometry = new THREE.BufferGeometry();
    outlineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(outline, 3));
    const grid = new THREE.LineSegments(
      outlineGeometry,
      new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.45 }),
    );
    world.add(grid);

    // The slab under the tiles, stepping in toward a point so the level reads as afloat.
    const layers = [
      { width: BOARD, top: FLOOR, depth: 0.42 },
      { width: BOARD - 1.5, top: FLOOR - 0.42, depth: 0.42 },
      { width: BOARD - 3, top: FLOOR - 0.84, depth: 0.42 },
      { width: BOARD - 4.5, top: FLOOR - 1.26, depth: 0.42 },
    ];
    for (const layer of layers) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(layer.width, layer.depth, layer.width), matte(palette.stone));
      block.position.y = layer.top - layer.depth / 2;
      addEdges(block, palette.ink, 0.45);
      world.add(solid(block));
    }

    // Loose blocks drifting below the slab.
    const debrisShape = new THREE.BoxGeometry(1, 1, 1);
    const debrisMaterial = matte(palette.stone);
    const debris = [
      { x: -2.5, y: -1.5, z: 1.5, size: 0.3 },
      { x: 2.4, y: -1.2, z: -1.6, size: 0.24 },
      { x: 1.5, y: -2.1, z: 1.9, size: 0.18 },
      { x: -1.7, y: -2.3, z: -1.5, size: 0.22 },
    ].map((spec) => {
      const block = new THREE.Mesh(debrisShape, debrisMaterial);
      block.scale.setScalar(spec.size);
      addEdges(block, palette.ink, 0.45);
      world.add(solid(block));
      return { ...spec, block, phase: random() * Math.PI * 2 };
    });

    // Trees: a trunk and a five-sided canopy, in two greens.
    const trunkShape = new THREE.BoxGeometry(0.08, 0.2, 0.08).translate(0, 0.1, 0);
    const canopyShape = new THREE.ConeGeometry(0.25, 0.62, 5).translate(0, 0.5, 0);
    const trunkMaterial = matte(palette.ink);
    const canopyMaterials = [matte(palette.neon, { flatShading: true }), matte(palette.green, { flatShading: true })];
    const trees = TREES.map(([column, row], index) => {
      const tree = new THREE.Group();
      tree.add(new THREE.Mesh(trunkShape, trunkMaterial), new THREE.Mesh(canopyShape, canopyMaterials[index % 3 === 2 ? 1 : 0]));
      tilePoint(column, row, tree.position);
      tree.position.x += (random() - 0.5) * 0.2;
      tree.position.z += (random() - 0.5) * 0.2;
      tree.rotation.y = random() * Math.PI;
      tree.scale.setScalar(0.85 + random() * 0.45);
      world.add(solid(tree));
      return { tree, phase: random() * Math.PI * 2 };
    });

    const rockShape = new THREE.DodecahedronGeometry(0.17, 0);
    const rockMaterial = matte(palette.stone, { flatShading: true });
    for (const [column, row] of ROCKS) {
      const rock = new THREE.Mesh(rockShape, rockMaterial);
      tilePoint(column, row, rock.position);
      rock.position.y += 0.1;
      rock.rotation.set(random() * 3, random() * 3, random() * 3);
      rock.scale.set(1 + random() * 0.4, 0.8 + random() * 0.3, 1 + random() * 0.4);
      world.add(solid(rock));
    }

    // A flag on the hill inside the path.
    const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8).translate(0, 0.4, 0), matte(palette.ink));
    tilePoint(4, 3, flagPole.position);
    const flag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.4, 0.24).translate(0.2, 0, 0),
      matte(palette.red, { side: THREE.DoubleSide }),
    );
    flag.position.y = 0.68;
    flagPole.add(flag);
    world.add(solid(flagPole));

    // The route: a dotted line around the path, a hand above the tiles.
    const spots = LOOP.map(([column, row]) => tilePoint(column, row));
    const route = spots.map((spot) => spot.clone().setY(spot.y + 0.015));
    const start = route[0];
    if (start) route.push(start.clone());
    world.add(staticLine(route, palette.ink, { width: 2, dotted: true }));

    // The walker: a block with two eyes, so its facing shows.
    const walker = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36).translate(0, 0.18, 0), matte(palette.yellow));
    addEdges(body, palette.ink, 0.7);
    const eyeShape = new THREE.BoxGeometry(0.05, 0.08, 0.02);
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: 0x0b0b0d });
    for (const x of [-0.08, 0.08]) {
      const eye = new THREE.Mesh(eyeShape, eyeMaterial);
      eye.position.set(x, 0.23, 0.185);
      body.add(eye);
    }
    walker.add(body);
    world.add(solid(walker, true, false));

    // A camera on a pole at the near corner. It turns to keep the walker in view.
    const polePoint = tilePoint(0, 7);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 8).translate(0, 0.8, 0), matte(palette.ink));
    pole.position.copy(polePoint);
    world.add(solid(pole));

    const rig = new THREE.Group();
    rig.position.copy(polePoint).setY(polePoint.y + 1.72);
    const cameraModel = createCameraModel(palette.ink, palette.cyan);
    cameraModel.scale.setScalar(0.7);
    rig.add(cameraModel);

    // Its view, sketched as four dotted rays and the rectangle they reach.
    const lens = new THREE.Vector3(0, 0, -0.46);
    const reach = [
      new THREE.Vector3(-0.66, 0.42, -2.5),
      new THREE.Vector3(0.66, 0.42, -2.5),
      new THREE.Vector3(0.66, -0.42, -2.5),
      new THREE.Vector3(-0.66, -0.42, -2.5),
    ];
    const first = reach[0];
    if (first) rig.add(staticLine([...reach, first], palette.ink, { width: 1.6, dotted: true }));
    for (const point of reach) rig.add(staticLine([lens, point], palette.ink, { width: 1.6, dotted: true }));
    world.add(rig);

    const watched = new THREE.Vector3();
    const look = new THREE.Matrix4();
    const count = spots.length;

    return {
      update(_dt, time) {
        // The whole level sways and bobs a little, so every side gets seen.
        world.rotation.y = Math.sin(time * 0.24) * 0.36;
        world.position.y = Math.sin(time * 0.7) * 0.07;

        const hop = time / HOP;
        const index = Math.floor(hop) % count;
        const t = hop - Math.floor(hop);
        const from = spots[index];
        const to = spots[(index + 1) % count];
        const before = spots[(index - 1 + count) % count];
        if (from && to && before) {
          const air = clamp((t - GROUNDED) / (1 - GROUNDED * 2), 0, 1);
          watched.lerpVectors(from, to, air);
          walker.position.copy(watched);
          walker.position.y += 4 * LEAP * air * (1 - air);

          // Squash on landing, hold it into the next crouch, stretch while rising and falling.
          let stretch = 0.24 * Math.sin(air * Math.PI * 2) ** 2;
          if (t > 1 - GROUNDED) stretch = -0.3 * Math.sin(((t - (1 - GROUNDED)) / GROUNDED) * (Math.PI / 2));
          else if (t < GROUNDED) stretch = -0.3 * Math.cos((t / GROUNDED) * (Math.PI / 2));
          const tall = 1 + stretch;
          const wide = 1 / Math.sqrt(tall);
          body.scale.set(wide, tall, wide);

          // Turn toward the next tile while still on the ground.
          const heading = Math.atan2(to.x - from.x, to.z - from.z);
          const previous = Math.atan2(from.x - before.x, from.z - before.z);
          const turn = Math.atan2(Math.sin(heading - previous), Math.cos(heading - previous));
          walker.rotation.y = previous + turn * smoothstep(t / GROUNDED);

          watched.y += 0.2;
          look.lookAt(rig.position, watched, THREE.Object3D.DEFAULT_UP);
          rig.quaternion.setFromRotationMatrix(look);
        }

        for (const { tree, phase } of trees) {
          tree.rotation.z = Math.sin(time * 1.1 + phase) * 0.04;
          tree.rotation.x = Math.cos(time * 0.9 + phase) * 0.03;
        }
        flag.rotation.y = Math.sin(time * 2.2) * 0.3;

        for (const { block, x, y, z, phase } of debris) {
          block.position.set(x, y + Math.sin(time * 0.6 + phase) * 0.12, z);
          block.rotation.set(time * 0.2 + phase, time * 0.3 + phase, 0);
        }
      },
    };
  },
};

export default definition;
