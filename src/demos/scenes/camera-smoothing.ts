import * as THREE from 'three';
import { Polyline, addEdges, createCameraModel, damp, matte, solid } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const TRAIL = 150;
const RUN_SPEED = 11;
const OFFSET = new THREE.Vector3(0, 2.3, 2.7);

/** Keep the newest points of a path and draw them as a line on the ground. */
class Trail {
  readonly line: Polyline;
  private readonly points: THREE.Vector3[] = [];

  constructor(color: number) {
    this.line = new Polyline(TRAIL, color, { width: 3.2 });
  }

  add(x: number, z: number): void {
    const last = this.points[this.points.length - 1];
    if (last && Math.hypot(last.x - x, last.z - z) < 0.04) return;
    if (this.points.length >= TRAIL) this.points.shift();
    this.points.push(new THREE.Vector3(x, 0.02, z));
    this.line.set(this.points);
  }
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.32, elevation: 0.66, distance: 17, target: [0, 0.7, 0.9] },
  previewTime: 3.2,
  controls: [
    { kind: 'toggle', id: 'smooth', label: 'Smoothing', value: true },
    {
      kind: 'range',
      id: 'sharpness',
      label: 'Sharpness',
      min: 1,
      max: 20,
      step: 0.5,
      value: 4,
      format: (value) => value.toFixed(1),
    },
  ],
  readouts: [{ id: 'gap', label: 'Gap to the target spot' }],

  setup({ scene, palette, flag, number, readout, label }) {
    const random = createRandom(7);

    const runner = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.5, 8, 20), matte(palette.red));
    body.position.y = 0.53;
    runner.add(body);
    scene.add(solid(runner));
    label('Runner', runner, [0, -52]);

    // The rig: a camera prop that hangs behind and above the runner.
    const rig = new THREE.Group();
    const model = createCameraModel(palette.ink, palette.cyan);
    model.rotation.y = Math.PI;
    model.scale.setScalar(1.5);
    rig.add(model);
    scene.add(rig);
    label('Camera', rig, [0, -22]);

    const spot = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.27, 28),
      new THREE.MeshBasicMaterial({ color: palette.ink, side: THREE.DoubleSide }),
    );
    spot.rotation.x = -Math.PI / 2;
    scene.add(spot);

    const sightLine = new Polyline(2, palette.ink, { width: 1.6, opacity: 0.4 });
    const pole = new Polyline(2, palette.purple, { width: 1.6, opacity: 0.6 });
    const runnerTrail = new Trail(palette.red);
    const rigTrail = new Trail(palette.purple);
    scene.add(sightLine.object, pole.object, runnerTrail.line.object, rigTrail.line.object);

    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.7), matte(palette.stone));
    stone.position.set(-3.6, 0.25, -2.4);
    addEdges(stone, palette.ink, 0.5);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 20), matte(palette.neon));
    post.position.set(3.4, 0.6, -2);
    scene.add(solid(stone), solid(post));

    const goal = new THREE.Vector3(1.5, 0, 0.4);
    const wanted = new THREE.Vector3();
    const lookAt = new THREE.Vector3();
    const foot = new THREE.Vector3();
    let rest = 0.2;
    runner.position.set(-2.5, 0, -0.5);
    rig.position.copy(runner.position).add(OFFSET);

    return {
      update(dt) {
        // The runner sprints to a spot, waits a moment, then picks the next one.
        const toGoal = goal.clone().sub(runner.position);
        const distance = toGoal.length();
        if (distance > 0.001) {
          runner.position.addScaledVector(toGoal, Math.min(1, (RUN_SPEED * dt) / distance));
        } else {
          rest -= dt;
          if (rest <= 0) {
            goal.set(-4 + random() * 8, 0, -2.2 + random() * 3.6);
            rest = 0.25 + random() * 0.6;
          }
        }

        // The camera wants to sit at a fixed offset from the runner.
        wanted.copy(runner.position).add(OFFSET);
        if (flag('smooth')) rig.position.lerp(wanted, damp(number('sharpness'), dt));
        else rig.position.copy(wanted);

        lookAt.copy(runner.position).setY(0.55);
        rig.lookAt(lookAt);
        spot.position.set(wanted.x, 0.02, wanted.z);
        sightLine.set([rig.position, lookAt]);
        pole.set([rig.position, foot.set(rig.position.x, 0.02, rig.position.z)]);

        if (dt > 0) {
          runnerTrail.add(runner.position.x, runner.position.z);
          rigTrail.add(rig.position.x, rig.position.z);
        }
        readout('gap', `${rig.position.distanceTo(wanted).toFixed(2)} m`);
      },
    };
  },
};

export default definition;
