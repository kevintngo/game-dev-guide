import * as THREE from 'three';
import { addEdges, clamp, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** The steady physics clock: 60 steps per second. */
const STEP = 1 / 60;
/** Spring stiffness divided by the weight's mass. A stiff spring, about 2.8 swings per second. */
const STIFFNESS = 17.5 ** 2;
const REST = 2;
const PULL = 0.4;
/** Further from rest than this and the weight leaves its spring. */
const LIMIT = 1.5;
const CALM_FRAMES = 72;
const BURST = 3;
const RUN = 8;
const HOLD = 1.3;
const TILE = 0.24;
const MAX_TILES = 14;
const COIL_BASE = 0.12;
const WEIGHT_HEIGHT = 0.5;

interface Rig {
  /** Height above the rest position, and speed. */
  offset: number;
  speed: number;
  weight: THREE.Mesh;
  coil: THREE.Mesh;
}

/** A coil one unit tall. Scaling it on y stretches the spring. */
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }

  override getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const angle = t * Math.PI * 14;
    return target.set(Math.cos(angle) * 0.24, t, Math.sin(angle) * 0.24);
  }
}

/** One physics step: the spring pulls on the speed, then the speed moves the weight. */
function integrate(rig: Rig, dt: number): void {
  rig.speed -= STIFFNESS * rig.offset * dt;
  rig.offset += rig.speed * dt;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.24, elevation: 0.34, distance: 12.5, target: [0, 1.5, 0.4] },
  previewTime: 1.5,
  controls: [
    {
      kind: 'range',
      id: 'slow',
      label: 'Length of a slow frame',
      min: 20,
      max: 200,
      step: 10,
      value: 120,
      format: (value) => `${value} ms`,
      describe: (value) => `${value} milliseconds`,
    },
  ],
  readouts: [
    { id: 'frame', label: 'Frame time' },
    { id: 'steps', label: 'Fixed steps this frame' },
    { id: 'swing', label: 'Swing, one step and fixed steps' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const coilShape = new THREE.TubeGeometry(new Helix(), 168, 0.035, 6);
    const tileShape = new THREE.BoxGeometry(1, 0.08, 0.6);

    const createRig = (x: number, color: number): Rig => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, COIL_BASE, 32), matte(palette.clay));
      base.position.set(x, COIL_BASE / 2, 0);
      addEdges(base, palette.ink, 0.5);
      const coil = new THREE.Mesh(coilShape, matte(palette.inkSoft));
      coil.position.set(x, COIL_BASE, 0);
      const weight = new THREE.Mesh(new THREE.BoxGeometry(0.95, WEIGHT_HEIGHT, 0.95), matte(color));
      weight.position.x = x;
      addEdges(weight, palette.ink, 0.6);
      scene.add(solid(base), solid(coil), solid(weight));
      return { offset: -PULL, speed: 0, weight, coil };
    };

    const createTile = (color: number): THREE.Mesh => {
      const tile = solid(new THREE.Mesh(tileShape, matte(color)), false);
      addEdges(tile, palette.ink, 0.5);
      scene.add(tile);
      return tile;
    };

    const raw = createRig(-2.7, palette.red);
    const fixed = createRig(2.7, palette.purple);
    const rigs = [raw, fixed];

    // The time used by this frame, drawn on the ground: one long slab on the left,
    // equal slices of 1/60 s on the right.
    const slab = createTile(palette.red);
    const slices = Array.from({ length: MAX_TILES }, (_, index) => {
      const tile = createTile(palette.purple);
      tile.scale.x = TILE - 0.06;
      tile.position.set(1.3 + (index + 0.5) * TILE, 0.04, 2);
      return tile;
    });

    label('One step per frame', new THREE.Vector3(-2.7, 0, 2), [0, 48]);
    label('Fixed steps of 1/60 s', new THREE.Vector3(2.7, 0, 2), [0, 48]);
    const lost = label('Flew off', new THREE.Vector3(-2.7, 3.3, 0));

    /** Real time waiting to be used by the demo's own frame clock. */
    let pending = 0;
    let frameTime = STEP;
    let calm = 0;
    let burstLeft = 0;
    let accumulator = 0;
    let steps = 1;
    let runClock = 0;
    let broken = false;
    let flight = 0;
    let launchHeight = REST;

    const restart = (): void => {
      for (const rig of rigs) {
        rig.offset = -PULL;
        rig.speed = 0;
      }
      calm = 0;
      burstLeft = 0;
      accumulator = 0;
      runClock = 0;
      broken = false;
      flight = 0;
    };

    /** Start the next frame of the demo's own clock and run the physics for it. */
    const nextFrame = (slow: number): void => {
      if (burstLeft > 0) {
        burstLeft -= 1;
        frameTime = slow;
      } else {
        frameTime = STEP;
        calm += 1;
        if (calm >= CALM_FRAMES) {
          calm = 0;
          burstLeft = BURST;
        }
      }

      // Left: one step as long as the frame, however long that is.
      if (!broken) {
        integrate(raw, frameTime);
        if (Math.abs(raw.offset) > LIMIT) {
          broken = true;
          launchHeight = clamp(REST + raw.offset, 0.6, 3.4);
        }
      }

      // Right: bank the frame time, then spend it in equal steps.
      accumulator += frameTime;
      steps = 0;
      while (accumulator >= STEP - 1e-9) {
        integrate(fixed, STEP);
        accumulator -= STEP;
        steps += 1;
      }
    };

    /** How far the weight swings from rest, worked out from where it is and how fast it moves. */
    const swing = (rig: Rig): number =>
      Math.sqrt(Math.max(0, rig.offset ** 2 + rig.speed ** 2 / STIFFNESS - STEP * rig.offset * rig.speed));

    return {
      update(dt) {
        const slow = Math.max(STEP, number('slow') / 1000);
        pending += dt;
        runClock += dt;
        while (pending >= frameTime) {
          pending -= frameTime;
          nextFrame(slow);
        }
        if (broken) flight += dt;
        if (flight > HOLD || (!broken && runClock > RUN)) restart();

        for (const rig of rigs) {
          const flying = broken && rig === raw;
          const height = flying ? launchHeight + flight * 6 : REST + rig.offset;
          rig.weight.position.y = height;
          rig.weight.rotation.z = flying ? flight * 5 : 0;
          const top = flying ? REST : height;
          rig.coil.scale.y = Math.max(0.04, top - WEIGHT_HEIGHT / 2 - COIL_BASE);
        }

        slab.scale.x = (frameTime / STEP) * TILE - 0.06;
        slab.position.set(-4.1 + (frameTime / STEP) * TILE * 0.5, 0.04, 2);
        for (let i = 0; i < slices.length; i += 1) slices[i]!.visible = i < steps;
        lost.setVisible(broken);

        readout('frame', `${Math.round(frameTime * 1000)} ms`);
        readout('steps', String(steps));
        readout('swing', `${broken ? 'Flew off' : `${swing(raw).toFixed(2)} m`} and ${swing(fixed).toFixed(2)} m`);
      },
    };
  },
};

export default definition;
