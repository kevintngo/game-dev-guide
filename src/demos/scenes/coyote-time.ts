import * as THREE from 'three';
import { Polyline, addEdges, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const TOP = 1.4;
const START = -4.2;
const EDGE = -1;
const LANDING = 1.4;
const FINISH = 4.2;
const DEPTH = 1.3;
const SPEED = 4;
const GRAVITY = 30;
const JUMP = 10;
const HOLD = 1;
const EDGE_TIME = (EDGE - START) / SPEED;
const FALL_TIME = Math.sqrt((2 * TOP) / GRAVITY);
const CYCLE = (FINISH - START) / SPEED + HOLD;

type Outcome = 'running' | 'cleared' | 'fell';

interface Lane {
  z: number;
  runner: THREE.Mesh;
  /** A point on top of the runner, for a label that follows it. */
  head: THREE.Object3D;
  outcome: Outcome;
}

/**
 * Where a runner is at a given time. The whole run follows from the settings, so it can be drawn
 * for any moment: run to the edge, fall, and jump only if the press comes inside the window.
 */
function place(lane: Lane, time: number, window: number, delay: number): void {
  let x = START + SPEED * time;
  let y = TOP;
  lane.outcome = 'running';
  const air = time - EDGE_TIME;
  if (air > 0 && delay <= window) {
    y = TOP - 0.5 * GRAVITY * Math.min(air, delay) ** 2;
    const since = air - delay;
    if (since > 0) {
      const flight = (JUMP + Math.sqrt(JUMP * JUMP - 2 * GRAVITY * (TOP - y))) / GRAVITY;
      y = since < flight ? y + JUMP * since - 0.5 * GRAVITY * since * since : TOP;
      if (since >= flight) lane.outcome = 'cleared';
    }
    x = Math.min(x, FINISH);
  } else if (air > 0) {
    y = Math.max(0, TOP - 0.5 * GRAVITY * air * air);
    if (air >= FALL_TIME) {
      x = EDGE + SPEED * FALL_TIME;
      lane.outcome = 'fell';
    }
  }
  lane.runner.position.set(x, y + 0.4, lane.z);
}

const seconds = (value: number): string => `${value.toFixed(2)} s`;
const describeSeconds = (value: number): string => `${value.toFixed(2)} seconds`;

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.45, distance: 13.5, target: [0, 1.5, 0] },
  previewTime: 1.15,
  controls: [
    { kind: 'range', id: 'grace', label: 'Grace window', min: 0, max: 0.2, step: 0.01, value: 0.1, format: seconds, describe: describeSeconds },
    { kind: 'range', id: 'late', label: 'How late the press is', min: 0, max: 0.2, step: 0.01, value: 0.06, format: seconds, describe: describeSeconds },
  ],
  readouts: [
    { id: 'plain', label: 'No coyote time' },
    { id: 'coyote', label: 'Coyote time' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const createLane = (z: number, color: number): Lane => {
      for (const [from, to] of [
        [START - 0.6, EDGE],
        [LANDING, FINISH + 0.6],
      ] as const) {
        const platform = new THREE.Mesh(new THREE.BoxGeometry(to - from, TOP, DEPTH), matte(palette.clay));
        platform.position.set((from + to) / 2, TOP / 2, z);
        addEdges(platform, palette.ink, 0.5);
        scene.add(solid(platform));
      }
      const runner = solid(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), matte(color)));
      addEdges(runner, palette.ink, 0.6);
      const head = new THREE.Object3D();
      head.position.y = 0.4;
      runner.add(head);
      scene.add(runner);
      return { z, runner, head, outcome: 'running' };
    };

    // The lane without the window is in front, so its fall into the gap is in plain view.
    const coyote = createLane(-1.4, palette.purple);
    const plain = createLane(1.4, palette.red);
    // The back runner carries its name. The front lane has its name on the platform and a result that trails the runner.
    const coyoteLabel = label('Coyote time', coyote.head, [0, -8]);
    label('No coyote time', new THREE.Vector3((START - 0.6 + EDGE) / 2, TOP / 2, plain.z + DEPTH / 2), [0, 11]);
    const plainResult = label('Fell', plain.runner, [-56, 11]);

    // The grace window, drawn as a ghost strip of ledge. A press made over the strip still counts.
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.08, DEPTH),
      new THREE.MeshBasicMaterial({ color: palette.lilac, transparent: true, opacity: 0.45, depthWrite: false }),
    );
    strip.geometry.translate(0.5, -0.04, 0);
    strip.position.set(EDGE, TOP, coyote.z);
    addEdges(strip, palette.purple);
    scene.add(strip);

    // The press: one line through both lanes at the spot where the runners are when the button goes down.
    const pressLine = new Polyline(3, palette.ink, { width: 2 });
    const pressPoints = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const pressFoot = new THREE.Vector3();
    const dotShape = new THREE.SphereGeometry(0.1, 20, 14);
    const dotMaterial = new THREE.MeshBasicMaterial({ color: palette.ink });
    const dots = [coyote, plain].map((lane) => {
      const dot = new THREE.Mesh(dotShape, dotMaterial);
      dot.position.z = lane.z;
      return dot;
    });
    scene.add(pressLine.object, ...dots);
    label('Jump pressed here', pressFoot, [0, 28]);

    let clock = 0;

    return {
      update(dt) {
        clock = (clock + dt) % CYCLE;
        const grace = number('grace');
        const delay = number('late');

        place(coyote, clock, grace, delay);
        place(plain, clock, 0, delay);

        strip.visible = grace > 0;
        strip.scale.x = Math.max(0.001, SPEED * grace);

        const pressX = EDGE + SPEED * delay;
        const pressY = TOP - 0.5 * GRAVITY * delay * delay;
        pressPoints[0]?.set(pressX, pressY, coyote.z);
        pressPoints[1]?.set(pressX, pressY, plain.z + 1.5);
        pressPoints[2]?.set(pressX, 0.01, plain.z + 1.5);
        pressLine.set(pressPoints);
        pressFoot.set(pressX, 0, plain.z + 1.5);
        for (const dot of dots) dot.position.set(pressX, pressY, dot.position.z);

        coyoteLabel.setText(
          coyote.outcome === 'cleared' ? 'Coyote time: cleared' : coyote.outcome === 'fell' ? 'Coyote time: fell' : 'Coyote time',
        );
        plainResult.setText(plain.outcome === 'cleared' ? 'Cleared' : 'Fell');
        plainResult.setVisible(plain.outcome !== 'running');
        // The result depends only on the two settings, so the readouts can show it at any moment.
        readout('coyote', delay <= grace ? 'Cleared' : 'Fell');
        readout('plain', delay <= 0 ? 'Cleared' : 'Fell');
      },
    };
  },
};

export default definition;
