import * as THREE from 'three';
import { Polyline, addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

const START = -4;
const END = 4.6;
const WALL_X = 1.2;
const HEIGHT = 0.7;
const RADIUS = 0.13;
/** The game in the demo runs at this frame rate. */
const FRAME_RATE = 60;
/** Slow motion: each game frame stays on screen this long, in seconds. */
const FRAME_TIME = 0.12;
const HOLD = 1.5;
const MAX_DOTS = 64;

interface Lane {
  z: number;
  bullet: THREE.Mesh;
  dots: THREE.InstancedMesh;
  wall: THREE.Mesh;
  result: LabelHandle;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.56, distance: 14.5, target: [-0.1, 0.2, 0] },
  previewTime: 2,
  controls: [
    {
      kind: 'range',
      id: 'speed',
      label: 'Speed',
      min: 12,
      max: 84,
      step: 4,
      value: 48,
      format: (value) => `${value} m/s`,
      describe: (value) => `${value} metres per second`,
    },
    {
      kind: 'range',
      id: 'thickness',
      label: 'Wall thickness',
      min: 0.05,
      max: 1.2,
      step: 0.05,
      value: 0.2,
      format: (value) => `${value.toFixed(2)} m`,
      describe: (value) => `${value.toFixed(2)} metres`,
    },
  ],
  readouts: [
    { id: 'step', label: 'Distance per frame' },
    { id: 'naive', label: 'Position check' },
    { id: 'swept', label: 'Path check' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const dotShape = new THREE.SphereGeometry(0.075, 14, 10);

    const createLane = (z: number, tone: number, name: string): Lane => {
      scene.add(
        staticLine([new THREE.Vector3(START, 0.012, z), new THREE.Vector3(END, 0.012, z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      const launcher = solid(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), matte(palette.ink)));
      launcher.position.set(START - 0.55, HEIGHT, z);
      const stand = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, HEIGHT, 16), matte(palette.stone)));
      stand.position.set(START - 0.55, HEIGHT / 2, z);

      const wall = solid(new THREE.Mesh(new THREE.BoxGeometry(1, 1.5, 1.5), matte(palette.clay)));
      wall.position.set(WALL_X, 0.75, z);
      addEdges(wall, palette.ink, 0.6);

      const bullet = solid(new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 24, 16), matte(tone)));
      const dots = new THREE.InstancedMesh(dotShape, new THREE.MeshBasicMaterial({ color: tone }), MAX_DOTS);
      dots.frustumCulled = false;
      scene.add(launcher, stand, wall, bullet, dots);

      label(name, launcher, [0, -30]);
      return { z, bullet, dots, wall, result: label('', bullet, [0, -18]) };
    };

    const naive = createLane(-1.6, palette.red, 'Checks each position');
    const swept = createLane(1.6, palette.purple, 'Checks the path between');

    // The path that the second lane tests: one segment per frame, joined end to end.
    const path = new Polyline(2, palette.purple, { width: 3.5 });
    scene.add(path.object);

    const matrix = new THREE.Matrix4();
    const pathStart = new THREE.Vector3(START, HEIGHT, swept.z);
    const pathEnd = new THREE.Vector3();
    let clock = 0;

    /** Draw one lane at a frame number. `stopAt` is the frame on which the bullet is caught, or -1. */
    const draw = (lane: Lane, frame: number, step: number, stopAt: number, face: number): number => {
      const last = stopAt >= 0 ? stopAt : Math.ceil((END - START) / step);
      const shown = Math.min(frame, last);
      for (let k = 0; k < Math.min(shown, MAX_DOTS); k += 1) {
        lane.dots.setMatrixAt(k, matrix.makeTranslation(START + k * step, HEIGHT, lane.z));
      }
      lane.dots.count = Math.min(shown, MAX_DOTS);
      lane.dots.instanceMatrix.needsUpdate = true;

      const stopped = stopAt >= 0 && shown === stopAt;
      const x = stopped ? face - RADIUS : Math.min(END, START + shown * step);
      lane.bullet.position.set(x, HEIGHT, lane.z);
      const passed = !stopped && x > face + RADIUS;
      lane.result.setText(stopped ? 'Stopped' : 'Passed through');
      lane.result.setVisible(stopped || passed);
      return x;
    };

    return {
      update(dt) {
        const step = number('speed') / FRAME_RATE;
        const thickness = number('thickness');
        const face = WALL_X - thickness / 2;
        const frames = Math.ceil((END - START) / step);

        clock += dt;
        if (clock > (frames + 1) * FRAME_TIME + HOLD) clock = 0;
        const frame = Math.floor(clock / FRAME_TIME);

        // First lane: is the bullet inside the wall on this frame? Nothing is asked about the gap between frames.
        let naiveStop = -1;
        // Second lane: did the segment from the last position to this one cross the wall's face?
        let sweptStop = -1;
        for (let k = 1; k <= frames; k += 1) {
          const x = START + k * step;
          if (naiveStop < 0 && Math.abs(x - WALL_X) <= thickness / 2 + RADIUS) naiveStop = k;
          if (sweptStop < 0 && x + RADIUS >= face) sweptStop = k;
        }

        for (const lane of [naive, swept]) lane.wall.scale.x = thickness;
        draw(naive, frame, step, naiveStop, face);
        const sweptX = draw(swept, frame, step, sweptStop, face);

        path.set([pathStart, pathEnd.set(sweptX, HEIGHT, swept.z)]);

        readout('step', `${step.toFixed(2)} m`);
        readout('naive', naiveStop < 0 ? 'Passes through' : 'Stops at the wall');
        readout('swept', 'Stops at the wall');
      },
    };
  },
};

export default definition;
