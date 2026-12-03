import * as THREE from 'three';
import { addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const START = -5;
const FINISH = 5;
const SPEED = 3;
/** The step the first cart takes each frame. It was tuned by eye at 60 frames per second. */
const FIXED_STEP = SPEED / 60;
const HOLD = 1;
const MAX_DOTS = 420;

interface Lane {
  z: number;
  cart: THREE.Group;
  x: number;
  dots: THREE.Points;
  count: number;
}

function createCart(body: number, trim: number, ink: number): THREE.Group {
  const cart = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1, 0.34, 0.62), matte(body));
  base.position.y = 0.33;
  addEdges(base, ink, 0.6);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.5), matte(trim));
  cab.position.set(-0.16, 0.65, 0);
  addEdges(cab, ink, 0.6);
  cart.add(base, cab);
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.33, 0.33]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 20), matte(ink));
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(x, 0.16, z);
      cart.add(wheel);
    }
  }
  return solid(cart);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.18, elevation: 0.55, distance: 15.5, target: [0, 0.3, 0] },
  previewTime: 2.4,
  controls: [
    {
      kind: 'range',
      id: 'rate',
      label: 'Frame rate',
      min: 10,
      max: 120,
      step: 5,
      value: 20,
      format: (value) => `${value} fps`,
      describe: (value) => `${value} frames per second`,
    },
  ],
  readouts: [
    { id: 'fixed', label: 'Fixed step cart' },
    { id: 'delta', label: 'Delta time cart' },
    { id: 'frame', label: 'Delta time' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const createLane = (z: number, body: number): Lane => {
      scene.add(
        staticLine([new THREE.Vector3(START, 0.012, z), new THREE.Vector3(FINISH + 0.5, 0.012, z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_DOTS * 3), 3));
      geometry.setDrawRange(0, 0);
      const dots = new THREE.Points(geometry, new THREE.PointsMaterial({ color: body, size: 5, sizeAttenuation: false }));
      dots.frustumCulled = false;
      const cart = createCart(body, palette.clay, palette.ink);
      scene.add(dots, cart);
      return { z, cart, x: START, dots, count: 0 };
    };

    const fixed = createLane(-1.3, palette.red);
    const delta = createLane(1.3, palette.purple);
    const lanes = [fixed, delta];

    // Start and finish lines.
    for (const x of [START, FINISH]) {
      scene.add(staticLine([new THREE.Vector3(x, 0.014, -2.3), new THREE.Vector3(x, 0.014, 2.3)], palette.ink, { width: 2.5 }));
    }
    label('Start', new THREE.Vector3(START, 0, -2.3), [0, -6]);
    label('Finish', new THREE.Vector3(FINISH, 0, -2.3), [0, -6]);
    label('Fixed step each frame', fixed.cart, [0, -44]);
    label('Speed times delta time', delta.cart, [0, -44]);

    let pending = 0;
    let lapClock = 0;

    const drop = (lane: Lane): void => {
      if (lane.count >= MAX_DOTS) return;
      const position = lane.dots.geometry.getAttribute('position') as THREE.BufferAttribute;
      position.setXYZ(lane.count, lane.x, 0.05, lane.z + 0.62);
      position.needsUpdate = true;
      lane.count += 1;
      lane.dots.geometry.setDrawRange(0, lane.count);
    };

    const restart = (): void => {
      lapClock = 0;
      pending = 0;
      for (const lane of lanes) {
        lane.x = START;
        lane.count = 0;
        lane.dots.geometry.setDrawRange(0, 0);
      }
    };

    return {
      update(dt) {
        const rate = number('rate');
        const frameTime = 1 / rate;

        lapClock += dt;
        pending += dt;
        // Play back whole frames at the chosen rate, however fast the page itself draws.
        while (pending >= frameTime) {
          pending -= frameTime;
          if (fixed.x < FINISH) {
            fixed.x = Math.min(FINISH, fixed.x + FIXED_STEP);
            drop(fixed);
          }
          if (delta.x < FINISH) {
            delta.x = Math.min(FINISH, delta.x + SPEED * frameTime);
            drop(delta);
          }
        }
        if (lapClock > (FINISH - START) / SPEED + HOLD) restart();

        for (const lane of lanes) lane.cart.position.set(lane.x, 0, lane.z);

        readout('fixed', `${(FIXED_STEP * rate).toFixed(1)} m/s`);
        readout('delta', `${SPEED.toFixed(1)} m/s`);
        readout('frame', `${(frameTime * 1000).toFixed(0)} ms`);
      },
    };
  },
};

export default definition;
