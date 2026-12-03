import * as THREE from 'three';
import { addEdges, circlePoints, matte, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** The pool: no more than this many particles are ever alive. */
const MAX = 400;
const NOZZLE = 0.36;
const CONE = 1.3;

/** Everything that makes one effect different from another. */
interface Preset {
  /** Shortest and longest life, in seconds. */
  life: readonly [number, number];
  /** Slowest and fastest launch speed. */
  speed: readonly [number, number];
  /** Pull along y in m/s². Negative falls, positive rises. */
  gravity: number;
  /** Share of its speed a particle loses each second. */
  drag: number;
  /** Size at birth and at death. */
  size: readonly [number, number];
  /** Thickness: 1 is a ball, a small number is a flat flake. */
  flat: number;
  spin: number;
  sway: number;
  bounce: number;
  tints: readonly THREE.Color[];
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.24, distance: 9.6, target: [0, 1.95, 0] },
  previewTime: 1.8,
  controls: [
    {
      kind: 'choice',
      id: 'preset',
      label: 'Preset',
      value: 'sparks',
      options: [
        { value: 'sparks', label: 'Sparks' },
        { value: 'smoke', label: 'Smoke' },
        { value: 'confetti', label: 'Confetti' },
      ],
    },
    {
      kind: 'range',
      id: 'rate',
      label: 'Rate',
      min: 10,
      max: 200,
      step: 10,
      value: 80,
      format: (value) => `${value} per second`,
      describe: (value) => `${value} particles per second`,
    },
    {
      kind: 'range',
      id: 'spread',
      label: 'Spread',
      min: 0,
      max: 90,
      step: 5,
      value: 25,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees`,
    },
  ],
  readouts: [
    { id: 'alive', label: 'Alive' },
    { id: 'life', label: 'Lifetime' },
    { id: 'gravity', label: 'Gravity' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    const random = createRandom(23);
    const tints = (...colours: number[]): THREE.Color[] => colours.map((colour) => new THREE.Color(colour));

    // The same code runs all three effects. Only these numbers change.
    const presets: Record<string, Preset> = {
      sparks: {
        life: [0.6, 1.1], speed: [5, 8], gravity: -12, drag: 0.6, size: [0.17, 0.05],
        flat: 1, spin: 0, sway: 0, bounce: 0.45, tints: tints(palette.red, palette.yellow, palette.red),
      },
      smoke: {
        life: [2.4, 3.4], speed: [0.9, 1.5], gravity: 0.5, drag: 0.5, size: [0.14, 0.62],
        flat: 1, spin: 0.4, sway: 0.25, bounce: 0, tints: tints(palette.inkSoft, palette.stone),
      },
      confetti: {
        life: [3, 4.2], speed: [6.5, 9.5], gravity: -4, drag: 2.2, size: [0.24, 0.24],
        flat: 0.14, spin: 6, sway: 0.8, bounce: 0,
        tints: tints(palette.purple, palette.sky, palette.neon, palette.pink, palette.red, palette.yellow),
      },
    };

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, NOZZLE, 28), matte(palette.clay));
    nozzle.position.y = NOZZLE / 2;
    addEdges(nozzle, palette.ink, 0.6);
    scene.add(solid(nozzle));
    label('Emitter', new THREE.Vector3(0, 0, 0.5), [0, 28]);

    // The cone that launch directions are picked from: a ring and four spokes.
    const ring = staticLine(circlePoints(1), palette.inkSoft, { width: 1.5, dotted: true });
    const spokes = [0, 1, 2, 3].map((quarter) => {
      const spoke = staticLine([new THREE.Vector3(), new THREE.Vector3(1, 1, 0)], palette.inkSoft, { width: 1.5 });
      spoke.position.y = NOZZLE;
      spoke.rotation.y = (quarter * Math.PI) / 2;
      return spoke;
    });
    scene.add(ring, ...spokes);

    const mesh = solid(
      new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.5, 1), matte(palette.white, { flatShading: true }), MAX),
    );
    mesh.frustumCulled = false;
    scene.add(mesh);

    // One slot per particle. A life of 0 means the slot is free.
    const position = new Float32Array(MAX * 3);
    const velocity = new Float32Array(MAX * 3);
    const age = new Float32Array(MAX);
    const life = new Float32Array(MAX);
    const seed = new Float32Array(MAX);
    const placement = new THREE.Object3D();
    let cursor = 0;
    let budget = 0;

    const spawn = (preset: Preset, spread: number): void => {
      for (let tries = 0; tries < MAX; tries += 1) {
        cursor = (cursor + 1) % MAX;
        if (life[cursor]! > 0) continue;
        // Pick a direction inside the cone, then a speed and a lifetime inside the preset's ranges.
        const tilt = Math.acos(1 - random() * (1 - Math.cos(spread)));
        const around = random() * Math.PI * 2;
        const speed = preset.speed[0] + random() * (preset.speed[1] - preset.speed[0]);
        const p = cursor * 3;
        position[p] = 0;
        position[p + 1] = NOZZLE;
        position[p + 2] = 0;
        velocity[p] = Math.sin(tilt) * Math.cos(around) * speed;
        velocity[p + 1] = Math.cos(tilt) * speed;
        velocity[p + 2] = Math.sin(tilt) * Math.sin(around) * speed;
        age[cursor] = 0;
        life[cursor] = preset.life[0] + random() * (preset.life[1] - preset.life[0]);
        seed[cursor] = random() * 100;
        return;
      }
    };

    return {
      onControl(id) {
        // A new preset starts from an empty stage.
        if (id === 'preset') life.fill(0);
      },
      update(dt) {
        const preset = presets[text('preset')] ?? presets['sparks']!;
        const spread = THREE.MathUtils.degToRad(number('spread'));

        budget += number('rate') * dt;
        for (; budget >= 1; budget -= 1) spawn(preset, spread);

        const keep = Math.exp(-preset.drag * dt);
        let alive = 0;
        for (let i = 0; i < MAX; i += 1) {
          if (life[i]! <= 0) continue;
          age[i] = age[i]! + dt;
          if (age[i]! >= life[i]!) {
            life[i] = 0;
            continue;
          }
          const p = i * 3;
          const t = age[i]! / life[i]!;
          // Shrink to nothing at the very end, so a particle never pops out of view.
          const size = (preset.size[0] + (preset.size[1] - preset.size[0]) * t) * Math.min(1, (1 - t) / 0.12);
          const floor = (size * preset.flat) / 2;

          velocity[p + 1] = velocity[p + 1]! + preset.gravity * dt;
          for (let axis = 0; axis < 3; axis += 1) {
            velocity[p + axis] = velocity[p + axis]! * keep;
            position[p + axis] = position[p + axis]! + velocity[p + axis]! * dt;
          }
          position[p] = position[p]! + Math.sin(age[i]! * 5 + seed[i]!) * preset.sway * dt;
          const landed = position[p + 1]! <= floor;
          if (landed) {
            position[p + 1] = floor;
            velocity[p] = velocity[p]! * (1 - Math.min(1, dt * 8));
            velocity[p + 1] = Math.abs(velocity[p + 1]!) * preset.bounce;
            velocity[p + 2] = velocity[p + 2]! * (1 - Math.min(1, dt * 8));
          }

          const turn = landed ? 0 : age[i]! * preset.spin + seed[i]!;
          placement.position.set(position[p]!, position[p + 1]!, position[p + 2]!);
          placement.rotation.set(turn, seed[i]!, turn * 0.7);
          placement.scale.set(size, size * preset.flat, size);
          placement.updateMatrix();
          mesh.setMatrixAt(alive, placement.matrix);
          mesh.setColorAt(alive, preset.tints[Math.floor(seed[i]!) % preset.tints.length]!);
          alive += 1;
        }
        mesh.count = alive;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

        const radius = Math.max(0.02, Math.sin(spread) * CONE);
        const height = Math.cos(spread) * CONE;
        ring.position.y = NOZZLE + height;
        ring.scale.set(radius, 1, radius);
        for (const spoke of spokes) spoke.scale.set(radius, Math.max(0.001, height), 1);

        readout('alive', `${alive} of ${MAX}`);
        readout('life', `${preset.life[0].toFixed(1)} to ${preset.life[1].toFixed(1)} s`);
        readout('gravity', `${Math.abs(preset.gravity)} m/s² ${preset.gravity < 0 ? 'down' : 'up'}`);
      },
    };
  },
};

export default definition;
