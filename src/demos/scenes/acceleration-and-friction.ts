import * as THREE from 'three';
import { Arrow, Polyline, addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const MAX_SPEED = 3;
const STEP = 1 / 60;
/** The scripted input: how long each stretch lasts and which key is held (1 right, -1 left, 0 none). */
const SCRIPT: readonly (readonly [number, number])[] = [[0.3, 0], [1.2, 1], [0.7, 0], [1, -1], [1, 1], [1.2, -1], [0.8, 0]];
const CYCLE = SCRIPT.reduce((total, [duration]) => total + duration, 0);
const STEPS = Math.round(CYCLE / STEP);
const START_X = -1.8;
/** The plot on the back wall: time runs to the right, speed runs up (right) and down (left). */
const PLOT = { left: -4, right: 4, mid: 2.5, amp: 1.05, z: -2.7 };
const KEY_Z = 2.9;

function inputAt(time: number): number {
  let end = 0;
  for (const [duration, direction] of SCRIPT) {
    end += duration;
    if (time < end) return direction;
  }
  return 0;
}

function sample(table: Float32Array, index: number, blend: number): number {
  const a = table[index] ?? 0;
  return a + ((table[index + 1] ?? a) - a) * blend;
}

function describeSpeed(speed: number): string {
  const direction = speed > 0.05 ? ' right' : speed < -0.05 ? ' left' : '';
  return `${Math.abs(speed).toFixed(1)} m/s${direction}`;
}

const seconds = (value: number): string => `${value.toFixed(2)} s`;
const describeSeconds = (value: number): string => `${value.toFixed(2)} seconds`;

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.5, distance: 15.5, target: [0, 1.3, 0] },
  previewTime: 3.28,
  controls: [
    { kind: 'range', id: 'accel', label: 'Time to full speed', min: 0.05, max: 1, step: 0.05, value: 0.4, format: seconds, describe: describeSeconds },
    { kind: 'range', id: 'stop', label: 'Time to stop', min: 0.05, max: 1, step: 0.05, value: 0.25, format: seconds, describe: describeSeconds },
  ],
  readouts: [
    { id: 'input', label: 'Key held' },
    { id: 'instant', label: 'Instant' },
    { id: 'smooth', label: 'Gradual' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const width = PLOT.right - PLOT.left;
    const plotPoint = (time: number, speed: number, lift: number, target = new THREE.Vector3()): THREE.Vector3 =>
      target.set(PLOT.left + (time / CYCLE) * width, PLOT.mid + (speed / MAX_SPEED) * PLOT.amp, PLOT.z + lift);

    const wall = new THREE.Mesh(new THREE.PlaneGeometry(width + 1, 4.4), matte(palette.clay));
    wall.position.set(0, 2.4, PLOT.z - 0.02);
    wall.receiveShadow = true;
    addEdges(wall, palette.ink, 0.8, 1);
    scene.add(
      wall,
      staticLine([plotPoint(0, -MAX_SPEED * 1.2, 0), plotPoint(0, MAX_SPEED * 1.2, 0)], palette.ink, { width: 2 }),
      staticLine([plotPoint(0, 0, 0), plotPoint(CYCLE, 0, 0)], palette.inkSoft, { width: 2, dotted: true }),
    );
    label('Speed', plotPoint(0, MAX_SPEED * 1.2, 0), [0, -6]);
    label('Time', plotPoint(CYCLE * 0.97, 0, 0), [0, -6]);

    // One character per lane, each with an arrow for its velocity, a trace on the wall and its name in both places.
    const createRunner = (z: number, color: number, lift: number, legendX: number, name: string) => {
      scene.add(
        staticLine([new THREE.Vector3(-3.8, 0.012, z), new THREE.Vector3(4.5, 0.012, z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      const body = solid(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.6), matte(color)));
      body.position.set(START_X, 0.45, z);
      addEdges(body, palette.ink, 0.6);
      const arrow = new Arrow(color, 4, 0.26);
      const trace = new Polyline(STEPS + 1, color, { width: 3.5 });
      const marker = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color }));
      const legendY = PLOT.mid + PLOT.amp + 0.55;
      scene.add(
        body,
        arrow.object,
        trace.object,
        marker,
        staticLine(
          [new THREE.Vector3(legendX - 0.35, legendY, PLOT.z + lift), new THREE.Vector3(legendX + 0.35, legendY, PLOT.z + lift)],
          color,
          { width: 3.5 },
        ),
      );
      label(name, new THREE.Vector3(legendX, legendY, PLOT.z), [0, -8]);
      label(name, new THREE.Vector3(-4.6, 0.3, z), [0, 10]);
      return {
        z,
        lift,
        body,
        arrow,
        trace,
        marker,
        speeds: new Float32Array(STEPS + 1),
        places: new Float32Array(STEPS + 1),
        points: Array.from({ length: STEPS + 1 }, () => new THREE.Vector3()),
      };
    };
    const instant = createRunner(-1, palette.red, 0.03, -1.8, 'Instant');
    const smooth = createRunner(0.7, palette.purple, 0.05, 1.8, 'Gradual');
    const runners = [instant, smooth];

    const cursor = staticLine([plotPoint(0, -MAX_SPEED * 1.15, 0.01), plotPoint(0, MAX_SPEED * 1.15, 0.01)], palette.ink, {
      width: 1.6,
      opacity: 0.5,
    });
    scene.add(cursor);

    // The player's two arrow keys. A held key sinks into the base.
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.3), matte(palette.stone));
    base.position.set(0, 0.06, KEY_Z);
    addEdges(base, palette.ink, 0.5);
    scene.add(solid(base));
    const createKey = (direction: number): THREE.Mesh => {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 0.95), matte(palette.clay));
      cap.position.set(direction * 0.6, 0.44, KEY_Z);
      addEdges(cap, palette.ink, 0.6);
      const glyph = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 3), matte(palette.ink));
      glyph.rotation.y = (direction * Math.PI) / 2;
      glyph.position.y = 0.2;
      cap.add(glyph);
      scene.add(solid(cap));
      return cap;
    };
    const leftKey = createKey(-1);
    const rightKey = createKey(1);

    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    let builtAccel = -1;
    let builtStop = -1;
    let clock = 0;

    /** Play the whole script through once and store both speeds and positions for every step. */
    const rebuild = (accelTime: number, stopTime: number): void => {
      builtAccel = accelTime;
      builtStop = stopTime;
      let instantX = START_X;
      let smoothX = START_X;
      let speed = 0;
      for (let i = 0; i <= STEPS; i += 1) {
        const input = inputAt(i * STEP);
        const wanted = input * MAX_SPEED;
        instant.speeds[i] = wanted;
        instant.places[i] = instantX;
        smooth.speeds[i] = speed;
        smooth.places[i] = smoothX;
        plotPoint(i * STEP, wanted, instant.lift, instant.points[i]);
        plotPoint(i * STEP, speed, smooth.lift, smooth.points[i]);

        // Speed up at one rate, slow down at another, and use both when the input points the other way.
        let rate = input === 0 ? MAX_SPEED / stopTime : MAX_SPEED / accelTime;
        if (input * speed < 0) rate = MAX_SPEED / stopTime + MAX_SPEED / accelTime;
        const change = Math.min(Math.abs(wanted - speed), rate * STEP);
        speed += Math.sign(wanted - speed) * change;
        instantX += wanted * STEP;
        smoothX += speed * STEP;
      }
      instant.trace.set(instant.points);
      smooth.trace.set(smooth.points);
    };

    const pressKey = (key: THREE.Mesh, held: boolean): void => {
      key.position.y = held ? 0.3 : 0.44;
      (key.material as THREE.MeshStandardMaterial).color.setHex(held ? palette.neon : palette.clay);
    };

    return {
      update(dt) {
        const accelTime = number('accel');
        const stopTime = number('stop');
        if (accelTime !== builtAccel || stopTime !== builtStop) rebuild(accelTime, stopTime);

        clock = (clock + dt) % CYCLE;
        const index = Math.min(STEPS - 1, Math.floor(clock / STEP));
        const blend = clock / STEP - index;
        const input = inputAt(clock);
        pressKey(leftKey, input < 0);
        pressKey(rightKey, input > 0);

        for (const runner of runners) {
          const speed = runner === instant ? (runner.speeds[index] ?? 0) : sample(runner.speeds, index, blend);
          const x = sample(runner.places, index, blend);
          runner.body.position.x = x;
          // The velocity arrow sticks out of the side the character is moving toward.
          from.set(x + Math.sign(speed) * 0.34, 0.5, runner.z);
          to.set(from.x + (speed / MAX_SPEED) * 1.4, 0.5, runner.z);
          runner.arrow.set(from, to);
          runner.arrow.object.visible = Math.abs(speed) > 0.3;
          plotPoint(clock, speed, 0.08, runner.marker.position);
          readout(runner === instant ? 'instant' : 'smooth', describeSpeed(speed));
        }

        cursor.position.x = (clock / CYCLE) * width;
        readout('input', input > 0 ? 'Right' : input < 0 ? 'Left' : 'None');
      },
    };
  },
};

export default definition;
