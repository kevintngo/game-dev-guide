import * as THREE from 'three';
import { matte } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const MAX_TREES = 3000;
const FOREST_RADIUS = 9;

interface Tree {
  x: number;
  z: number;
  turn: number;
  scale: number;
  tone: number;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.4, elevation: 0.46, distance: 22, target: [0, 0.3, 0] },
  previewTime: 0.4,
  controls: [
    { kind: 'toggle', id: 'instanced', label: 'Instancing', value: true },
    {
      kind: 'range',
      id: 'count',
      label: 'Trees',
      min: 100,
      max: MAX_TREES,
      step: 100,
      value: 900,
      format: (value) => value.toLocaleString('en'),
    },
  ],
  readouts: [
    { id: 'trees', label: 'Trees' },
    { id: 'calls', label: 'Draw calls for the forest' },
    { id: 'rate', label: 'Frames per second' },
  ],

  setup({ scene, palette, flag, number, readout }) {
    const random = createRandom(31);
    const tones = [palette.green, palette.green, 0x2f9e4f, 0x2f9e4f, palette.neon];

    // Decide once where every tree stands. The first trees in the list are spread over the whole disc.
    const trees: Tree[] = Array.from({ length: MAX_TREES }, () => {
      const distance = Math.sqrt(random()) * FOREST_RADIUS;
      const angle = random() * Math.PI * 2;
      return {
        x: Math.cos(angle) * distance,
        z: Math.sin(angle) * distance,
        turn: random() * Math.PI,
        scale: 0.7 + random() * 0.7,
        tone: Math.floor(random() * tones.length),
      };
    });

    // One tree: a trunk and a crown. Both shapes are shared by the whole forest.
    const trunkShape = new THREE.CylinderGeometry(0.05, 0.075, 0.36, 6);
    trunkShape.translate(0, 0.18, 0);
    const crownShape = new THREE.ConeGeometry(0.26, 0.8, 7);
    crownShape.translate(0, 0.72, 0);
    const trunkMaterial = matte(palette.bronze);
    const crownMaterial = matte(0xffffff, { flatShading: true });
    const crownMaterials = tones.map((tone) => matte(tone, { flatShading: true }));

    const forest = new THREE.Group();
    scene.add(forest);

    const clear = (): void => {
      for (const child of forest.children) {
        if (child instanceof THREE.InstancedMesh) child.dispose();
      }
      forest.clear();
    };

    const buildInstanced = (count: number): void => {
      const trunks = new THREE.InstancedMesh(trunkShape, trunkMaterial, count);
      const crowns = new THREE.InstancedMesh(crownShape, crownMaterial, count);
      const placement = new THREE.Object3D();
      const color = new THREE.Color();
      for (let i = 0; i < count; i += 1) {
        const tree = trees[i];
        if (!tree) break;
        placement.position.set(tree.x, 0, tree.z);
        placement.rotation.y = tree.turn;
        placement.scale.setScalar(tree.scale);
        placement.updateMatrix();
        trunks.setMatrixAt(i, placement.matrix);
        crowns.setMatrixAt(i, placement.matrix);
        crowns.setColorAt(i, color.setHex(tones[tree.tone] ?? palette.green));
      }
      for (const mesh of [trunks, crowns]) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
      forest.add(trunks, crowns);
    };

    const buildSeparate = (count: number): void => {
      for (let i = 0; i < count; i += 1) {
        const tree = trees[i];
        if (!tree) break;
        const trunk = new THREE.Mesh(trunkShape, trunkMaterial);
        const crown = new THREE.Mesh(crownShape, crownMaterials[tree.tone] ?? crownMaterial);
        for (const mesh of [trunk, crown]) {
          mesh.position.set(tree.x, 0, tree.z);
          mesh.rotation.y = tree.turn;
          mesh.scale.setScalar(tree.scale);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          forest.add(mesh);
        }
      }
    };

    let builtCount = 0;
    let builtInstanced: boolean | null = null;
    let lastFrame = 0;
    let rate = 0;

    return {
      update(dt) {
        const count = number('count');
        const instanced = flag('instanced');
        if (count !== builtCount || instanced !== builtInstanced) {
          builtCount = count;
          builtInstanced = instanced;
          clear();
          if (instanced) buildInstanced(count);
          else buildSeparate(count);
          rate = 0;
        }

        forest.rotation.y += dt * 0.07;

        // Measure the real time between frames, and smooth it so the number is readable.
        const now = performance.now();
        const elapsed = now - lastFrame;
        lastFrame = now;
        if (dt > 0 && elapsed > 4 && elapsed < 500) {
          const sample = 1000 / elapsed;
          rate = rate === 0 ? sample : rate + (sample - rate) * 0.08;
        }

        readout('trees', count.toLocaleString('en'));
        readout('calls', (instanced ? 2 : count * 2).toLocaleString('en'));
        readout('rate', dt === 0 || rate === 0 ? 'Paused' : String(Math.round(rate)));
      },
      dispose() {
        clear();
        trunkShape.dispose();
        crownShape.dispose();
        trunkMaterial.dispose();
        crownMaterial.dispose();
        for (const material of crownMaterials) material.dispose();
      },
    };
  },
};

export default definition;
