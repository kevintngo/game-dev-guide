import * as THREE from 'three';
import { Polyline, addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const START = -4;
const FINISH = 4;
const HOLD = 0.7;
const SAMPLES = 96;

/** The plot on the back wall. */
const PLOT = { left: -2.6, right: 2.6, bottom: 0.9, top: 3.7, z: -2.4 };

const curves: Record<string, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t * t,
  out: (t) => 1 - (1 - t) ** 3,
  'in-out': (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  overshoot: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  bounce: (t) => {
    const strength = 7.5625;
    const span = 2.75;
    if (t < 1 / span) return strength * t * t;
    if (t < 2 / span) return strength * (t - 1.5 / span) ** 2 + 0.75;
    if (t < 2.5 / span) return strength * (t - 2.25 / span) ** 2 + 0.9375;
    return strength * (t - 2.625 / span) ** 2 + 0.984375;
  },
};

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.36, distance: 15.5, target: [0, 1.7, -0.5] },
  previewTime: 0.75,
  controls: [
    {
      kind: 'choice',
      id: 'curve',
      label: 'Curve',
      value: 'in-out',
      options: [
        { value: 'in', label: 'Ease in' },
        { value: 'out', label: 'Ease out' },
        { value: 'in-out', label: 'In and out' },
        { value: 'overshoot', label: 'Overshoot' },
        { value: 'bounce', label: 'Bounce' },
      ],
    },
    {
      kind: 'range',
      id: 'duration',
      label: 'Time for one trip',
      min: 0.5,
      max: 3,
      step: 0.1,
      value: 1.5,
      format: (value) => `${value.toFixed(1)} s`,
      describe: (value) => `${value.toFixed(1)} seconds`,
    },
  ],
  readouts: [
    { id: 'time', label: 'Time passed' },
    { id: 'progress', label: 'Distance covered' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    // Two lanes: the eased block in front, the constant-speed outline behind it.
    for (const z of [1.1, -0.3]) {
      scene.add(
        staticLine([new THREE.Vector3(START, 0.012, z), new THREE.Vector3(FINISH, 0.012, z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
    }
    for (const x of [START, FINISH]) {
      scene.add(staticLine([new THREE.Vector3(x, 0.014, -0.9), new THREE.Vector3(x, 0.014, 1.7)], palette.ink, { width: 2.5 }));
    }

    const block = solid(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), matte(palette.purple)));
    addEdges(block, palette.ink, 0.6);
    scene.add(block);

    const ghost = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 0.9, 0.9)),
      new THREE.LineBasicMaterial({ color: palette.ink }),
    );
    scene.add(ghost);
    label('Constant speed', ghost, [0, -34]);

    // The plot: time runs to the right, distance runs up.
    const width = PLOT.right - PLOT.left;
    const height = PLOT.top - PLOT.bottom;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(width + 1, height + 1.5), matte(palette.clay));
    wall.position.set(0, (PLOT.top + PLOT.bottom) / 2 + 0.1, PLOT.z - 0.02);
    wall.receiveShadow = true;
    addEdges(wall, palette.ink, 0.8, 1);
    scene.add(wall);

    const plotPoint = (time: number, value: number, target = new THREE.Vector3()): THREE.Vector3 =>
      target.set(PLOT.left + time * width, PLOT.bottom + value * height, PLOT.z);

    scene.add(
      staticLine([plotPoint(0, 1.18), plotPoint(0, 0), plotPoint(1, 0)], palette.ink, { width: 2 }),
      staticLine([plotPoint(0, 1), plotPoint(1, 1)], palette.inkSoft, { width: 2, dotted: true }),
      staticLine([plotPoint(0, 0), plotPoint(1, 1)], palette.inkSoft, { width: 2, dotted: true }),
    );
    // Both axis names sit inside the plot, clear of the labels that move below it.
    label('Time', plotPoint(0.92, 0), [0, -6]);
    label('Distance', plotPoint(0, 1.18), [0, -6]);

    const curveLine = new Polyline(SAMPLES + 1, palette.purple, { width: 4 });
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshBasicMaterial({ color: palette.red }));
    scene.add(curveLine.object, marker);

    const curvePoints = Array.from({ length: SAMPLES + 1 }, () => new THREE.Vector3());
    let plotted = '';
    let clock = 0;

    return {
      update(dt) {
        const name = text('curve');
        const ease = curves[name] ?? curves['linear']!;
        if (name !== plotted) {
          plotted = name;
          curvePoints.forEach((point, index) => {
            const time = index / SAMPLES;
            plotPoint(time, ease(time), point).z += 0.02;
          });
          curveLine.set(curvePoints);
        }

        const duration = number('duration');
        clock += dt;
        if (clock > duration + HOLD) clock = 0;
        const time = Math.min(1, clock / duration);
        const value = ease(time);

        block.position.set(START + (FINISH - START) * value, 0.45, 1.1);
        ghost.position.set(START + (FINISH - START) * time, 0.45, -0.3);
        plotPoint(time, value, marker.position).z += 0.06;

        readout('time', `${Math.round(time * 100)}%`);
        readout('progress', `${Math.round(value * 100)}%`);
      },
    };
  },
};

export default definition;
