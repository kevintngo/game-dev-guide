import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const SAMPLES = 6;

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.36, distance: 13, target: [0, 1.5, 0.2] },
  previewTime: 1,
  controls: [
    {
      kind: 'range',
      id: 'roughness',
      label: 'Roughness',
      min: 0,
      max: 1,
      step: 0.01,
      value: 0.22,
      format: (value) => value.toFixed(2),
    },
    { kind: 'toggle', id: 'metal', label: 'Metal', value: false },
    {
      kind: 'choice',
      id: 'colour',
      label: 'Base colour',
      value: 'violet',
      options: [
        { value: 'violet', label: 'Violet' },
        { value: 'red', label: 'Red' },
        { value: 'blue', label: 'Blue' },
        { value: 'white', label: 'White' },
      ],
    },
  ],
  readouts: [
    { id: 'roughness', label: 'Roughness' },
    { id: 'metalness', label: 'Metalness' },
  ],

  setup({ scene, renderer, palette, lights, number, flag, text, readout }) {
    // Reflections need something to reflect: a small studio room, blurred into an environment map.
    const generator = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = generator.fromScene(room, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.95;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    lights.ambient.intensity = 0.25;
    lights.fill.intensity = 0.2;
    lights.key.intensity = 1.6;

    const colours: Record<string, number> = {
      violet: palette.purple,
      red: palette.red,
      blue: palette.blue,
      white: 0xe9ecea,
    };

    const material = new THREE.MeshStandardMaterial({ color: palette.purple });
    const knot = solid(new THREE.Mesh(new THREE.TorusKnotGeometry(0.95, 0.34, 240, 36), material));
    knot.position.set(0, 2.25, -0.9);
    scene.add(knot);

    // The reference row: the same material at six roughness values, smooth on the left.
    const sampleMaterials: THREE.MeshStandardMaterial[] = [];
    const sphere = new THREE.SphereGeometry(0.42, 48, 32);
    for (let i = 0; i < SAMPLES; i += 1) {
      const sampleMaterial = new THREE.MeshStandardMaterial({ roughness: i / (SAMPLES - 1) });
      sampleMaterials.push(sampleMaterial);
      const sample = solid(new THREE.Mesh(sphere, sampleMaterial));
      sample.position.set((i - (SAMPLES - 1) / 2) * 1.15, 0.42, 2.1);
      scene.add(sample);
    }

    return {
      update(dt) {
        knot.rotation.y += dt * 0.35;
        knot.rotation.x += dt * 0.12;

        const roughness = number('roughness');
        const metalness = flag('metal') ? 1 : 0;
        const colour = colours[text('colour')] ?? palette.purple;

        material.roughness = roughness;
        material.metalness = metalness;
        material.color.setHex(colour);
        for (const sampleMaterial of sampleMaterials) {
          sampleMaterial.metalness = metalness;
          sampleMaterial.color.setHex(colour);
        }

        readout('roughness', roughness.toFixed(2));
        readout('metalness', String(metalness));
      },
      dispose() {
        scene.environment = null;
        environment.dispose();
        generator.dispose();
        room.dispose();
      },
    };
  },
};

export default definition;
