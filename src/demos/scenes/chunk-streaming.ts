import * as THREE from 'three';
import { circlePoints, clamp, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COLUMNS = 9;
const ROWS = 7;
const TILE = 0.9;
const HEIGHT = 0.16;
const SPEED = 1.5;
/** How much further out a chunk is dropped than loaded, when the two radii are separate. */
const MARGIN = 1;
/** A chunk that loads again this soon after it was dropped was dropped for nothing. */
const WASTE_WINDOW = 3;

/** One lap as x and z pairs. On both long sides the player paces across a chunk border. */
const LAP: readonly (readonly [number, number])[] = [
  [-2.7, 1.2], [0.9, 1.2], [0.1, 1.2], [0.9, 1.2], [0.1, 1.2], [0.9, 1.2], [0.1, 1.2], [0.9, 1.2],
  [2.7, 1.2], [2.7, -1.2],
  [-0.9, -1.2], [-0.1, -1.2], [-0.9, -1.2], [-0.1, -1.2], [-0.9, -1.2], [-0.1, -1.2], [-0.9, -1.2],
  [-2.7, -1.2],
];

interface Chunk {
  x: number;
  z: number;
  group: THREE.Group;
  tile: THREE.Mesh;
  loaded: boolean;
  /** 0 when flat, 1 when fully raised. */
  rise: number;
  droppedAt: number;
  flash: number;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.78, distance: 13.5, target: [0, 0, 0.3] },
  previewTime: 3.2,
  controls: [
    {
      kind: 'range',
      id: 'radius',
      label: 'Load radius',
      min: 1.5,
      max: 3.5,
      step: 0.25,
      value: 2,
      format: (value) => `${value.toFixed(2)} chunks`,
      describe: (value) => `${value.toFixed(2)} chunk widths`,
    },
    { kind: 'toggle', id: 'separate', label: 'Separate unload radius', value: false },
  ],
  readouts: [
    { id: 'loaded', label: 'Loaded' },
    { id: 'wasted', label: 'Wasted reloads this lap' },
  ],

  setup({ scene, palette, number, flag, readout, label }) {
    const random = createRandom(11);
    const tileShape = new THREE.BoxGeometry(TILE, HEIGHT, TILE).translate(0, HEIGHT / 2, 0);
    const tileEdges = new THREE.EdgesGeometry(tileShape);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.5 });
    const tileMaterial = matte(palette.clay);
    const reloadMaterial = matte(palette.pink);
    const treeShape = new THREE.ConeGeometry(0.15, 0.5, 7).translate(0, 0.25, 0);
    const hutShape = new THREE.BoxGeometry(0.26, 0.2, 0.26).translate(0, 0.1, 0);
    const treeMaterial = matte(palette.green, { flatShading: true });
    const hutMaterial = matte(palette.lilac);

    // Every chunk is a raised tile with a prop or two. Its flat outline stays on the ground when it unloads.
    const chunks: Chunk[] = [];
    const outline: number[] = [];
    const half = TILE / 2;
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
    for (let index = 0; index < COLUMNS * ROWS; index += 1) {
      const x = (index % COLUMNS) - (COLUMNS - 1) / 2;
      const z = Math.floor(index / COLUMNS) - (ROWS - 1) / 2;
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      const tile = new THREE.Mesh(tileShape, tileMaterial);
      tile.add(new THREE.LineSegments(tileEdges, edgeMaterial));
      group.add(tile);
      for (let i = random() < 0.5 ? 1 : 0; i < 2; i += 1) {
        const prop = random() < 0.7 ? new THREE.Mesh(treeShape, treeMaterial) : new THREE.Mesh(hutShape, hutMaterial);
        prop.position.set((random() - 0.5) * 0.56, HEIGHT, (random() - 0.5) * 0.56);
        prop.scale.setScalar(0.8 + random() * 0.5);
        // Leave the player's path clear.
        const clearZ = Math.abs(Math.abs(z + prop.position.z) - 1.2) > 0.24;
        const clearX = Math.abs(Math.abs(x + prop.position.x) - 2.7) > 0.24;
        if (clearX && clearZ) group.add(prop);
      }
      scene.add(solid(group));
      chunks.push({ x, z, group, tile, loaded: false, rise: 0, droppedAt: -Infinity, flash: 0 });

      corners.forEach(([cornerX, cornerZ], corner) => {
        const [nextX, nextZ] = corners[(corner + 1) % 4]!;
        outline.push(x + cornerX, 0.012, z + cornerZ, x + nextX, 0.012, z + nextZ);
      });
    }
    const outlineShape = new THREE.BufferGeometry();
    outlineShape.setAttribute('position', new THREE.Float32BufferAttribute(outline, 3));
    scene.add(new THREE.LineSegments(outlineShape, new THREE.LineBasicMaterial({ color: palette.inkSoft })));

    const player = solid(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 6, 16), matte(palette.red)));
    scene.add(player);
    label('Player', player, [0, 32]);

    // Both rings ride along with the player, just above the tiles.
    const rings = new THREE.Group();
    const loadRing = staticLine(circlePoints(1), palette.purple, { width: 3.5 });
    const unloadRing = staticLine(circlePoints(3, 180), palette.ink, { width: 2.5, dotted: true });
    const loadAnchor = new THREE.Object3D();
    const unloadAnchor = new THREE.Object3D();
    rings.add(loadRing, unloadRing, loadAnchor, unloadAnchor);
    scene.add(rings);
    label('Load radius', loadAnchor, [0, -6]);
    const unloadLabel = label('Unload radius', unloadAnchor, [0, 26]);

    const route = LAP.map(([x, z]) => new THREE.Vector3(x, HEIGHT + 0.3, z));
    const ends: number[] = [];
    let lapLength = 0;
    route.forEach((point, index) => {
      lapLength += point.distanceTo(route[(index + 1) % route.length]!);
      ends.push(lapLength);
    });

    let clock = 0;
    let travelled = 0;
    let wasted = 0;

    return {
      update(dt) {
        clock += dt;
        travelled += SPEED * dt;
        if (travelled >= lapLength) {
          travelled -= lapLength;
          wasted = 0;
        }
        let leg = 0;
        while (leg < ends.length - 1 && travelled > (ends[leg] ?? 0)) leg += 1;
        const from = route[leg];
        const to = route[(leg + 1) % route.length];
        const legStart = leg === 0 ? 0 : (ends[leg - 1] ?? 0);
        if (from && to) player.position.lerpVectors(from, to, (travelled - legStart) / ((ends[leg] ?? 1) - legStart));

        const loadRadius = number('radius');
        const separate = flag('separate');
        const unloadRadius = separate ? loadRadius + MARGIN : loadRadius;

        let count = 0;
        for (const chunk of chunks) {
          const distance = Math.hypot(chunk.x - player.position.x, chunk.z - player.position.z);
          if (!chunk.loaded && distance <= loadRadius) {
            chunk.loaded = true;
            if (clock - chunk.droppedAt < WASTE_WINDOW) {
              wasted += 1;
              chunk.flash = 0.5;
            }
          } else if (chunk.loaded && distance > unloadRadius) {
            chunk.loaded = false;
            chunk.droppedAt = clock;
          }
          if (chunk.loaded) count += 1;

          // Tiles pop up and sink back quickly. While paused they jump straight to their state.
          const goal = chunk.loaded ? 1 : 0;
          chunk.rise = dt === 0 ? goal : clamp(chunk.rise + (chunk.loaded ? dt : -dt) * 6, 0, 1);
          chunk.flash = Math.max(0, chunk.flash - dt);
          chunk.group.visible = chunk.rise > 0;
          chunk.group.scale.y = Math.max(0.02, smoothstep(chunk.rise));
          chunk.tile.material = chunk.flash > 0 ? reloadMaterial : tileMaterial;
        }

        rings.position.set(player.position.x, HEIGHT + 0.05, player.position.z);
        loadRing.scale.set(loadRadius, 1, loadRadius);
        unloadRing.scale.set(unloadRadius / 3, 1, unloadRadius / 3);
        unloadRing.visible = separate;
        unloadLabel.setVisible(separate);
        loadAnchor.position.z = -loadRadius;
        unloadAnchor.position.z = unloadRadius;

        readout('loaded', `${count} of ${chunks.length}`);
        readout('wasted', String(wasted));
      },
      onControl() {
        // A change of settings moves the rings, so chunks dropped by it are not counted as waste.
        wasted = 0;
        for (const chunk of chunks) chunk.droppedAt = -Infinity;
      },
    };
  },
};

export default definition;
