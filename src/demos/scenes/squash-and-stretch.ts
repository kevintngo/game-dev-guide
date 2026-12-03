import * as THREE from 'three';
import { matte, smoothstep, solid, staticLine, circlePoints } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const RADIUS = 0.62;
const PEAK = 3.3;
const AIR_TIME = 1.15;
const CONTACT_TIME = 0.11;
const CYCLE = AIR_TIME + CONTACT_TIME;
const TOP_SPEED = (4 * PEAK) / AIR_TIME;

function createBall(color: number, stripe: number): THREE.Group {
  // The pivot is at the bottom of the ball, so it squashes against the ground.
  const pivot = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 48, 32), matte(color, { roughness: 0.75 }));
  ball.position.y = RADIUS;
  const band = new THREE.Mesh(new THREE.TorusGeometry(RADIUS * 1.005, 0.035, 10, 64), matte(stripe));
  band.rotation.x = Math.PI / 2;
  ball.add(band);
  const upright = band.clone();
  upright.rotation.set(0, 0, 0);
  ball.add(upright);
  pivot.add(ball);
  return solid(pivot);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.22, elevation: 0.22, distance: 12.5, target: [0, 2.15, 0] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'range',
      id: 'amount',
      label: 'Amount',
      min: 0,
      max: 100,
      step: 5,
      value: 60,
      format: (value) => `${value}%`,
      describe: (value) => `${value} percent`,
    },
    { kind: 'toggle', id: 'volume', label: 'Keep the volume', value: true },
  ],
  readouts: [
    { id: 'speed', label: 'Speed' },
    { id: 'shape', label: 'Height of the right ball' },
  ],

  setup({ scene, palette, number, flag, readout, label }) {
    const rigid = createBall(palette.sky, palette.ink);
    rigid.position.x = -1.9;
    const lively = createBall(palette.sky, palette.ink);
    lively.position.x = 1.9;
    scene.add(rigid, lively);

    for (const ball of [rigid, lively]) {
      const ring = staticLine(circlePoints(RADIUS * 1.5, 48, 0.012), palette.inkSoft, { width: 2, dotted: true });
      ring.position.x = ball.position.x;
      scene.add(ring);
    }
    label('Rigid', new THREE.Vector3(-1.9, PEAK + RADIUS * 2, 0), [0, -18]);
    label('Squash and stretch', new THREE.Vector3(1.9, PEAK + RADIUS * 2, 0), [0, -18]);

    let clock = 0.3;

    return {
      update(dt) {
        clock = (clock + dt) % CYCLE;
        const amount = number('amount') / 100;

        let height = 0;
        let speed = 0;
        let scale = 1;

        if (clock < AIR_TIME) {
          // In the air: a plain arc. Stretch with speed, fading out near the ground.
          const p = clock / AIR_TIME;
          height = 4 * PEAK * p * (1 - p);
          speed = Math.abs(TOP_SPEED * (1 - 2 * p));
          const clear = smoothstep(Math.min(p, 1 - p) / 0.1);
          scale = 1 + amount * 0.38 * (speed / TOP_SPEED) * clear;
        } else {
          // On the ground: flatten, then spring back.
          const p = (clock - AIR_TIME) / CONTACT_TIME;
          scale = 1 - amount * 0.45 * Math.sin(p * Math.PI);
        }

        const sideways = flag('volume') ? 1 / Math.sqrt(scale) : 1;
        rigid.position.y = height;
        lively.position.y = height;
        lively.scale.set(sideways, scale, sideways);

        readout('speed', `${speed.toFixed(1)} m/s`);
        readout('shape', `${Math.round(scale * 100)}%`);
      },
    };
  },
};

export default definition;
