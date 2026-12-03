import * as THREE from 'three';
import { addEdges, clamp, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** The fight is slowed to a few frames a second, so single frames can be followed. */
const FRAME_RATE = 5;
const TILE = 0.66;
const NOW_X = 4;
const TIMELINE_Z = 2.2;
const VISIBLE = 13;
const FLOOR = 0.05;
/** Seconds the scene stops for a rollback: a pause on the frame it jumps to, then each replayed frame. */
const JUMP = 0.3;
const STEP = 0.12;
const SETTLE = 0.7;
const HOLD = 0.9;

/** The other player's real inputs, one per frame: true while they hold the punch button. */
const SCRIPT = [6, 5, 7, 4, 5, 6, 4].flatMap((length, run) => Array.from({ length }, () => run % 2 === 1));

function real(frame: number): boolean {
  return SCRIPT[clamp(frame, 0, SCRIPT.length - 1)] ?? false;
}

/** The first frame of the run of equal inputs that `frame` belongs to. The opening run began long ago. */
function runStart(frame: number): number {
  let start = Math.max(0, frame);
  while (start > 0 && real(start - 1) === real(frame)) start -= 1;
  return start === 0 ? -10 : start;
}

function createFighter(color: number, ink: number): { group: THREE.Group; arm: THREE.Mesh } {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.95, 0.42), matte(color));
  body.position.y = 0.475;
  addEdges(body, ink, 0.6);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.36), matte(color));
  head.position.set(0.04, 1.14, 0);
  addEdges(head, ink, 0.6);
  // The arm grows from the shoulder toward the opponent.
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1, 0.18, 0.18).translate(0.5, 0, 0), matte(ink));
  arm.position.set(0.2, 0.72, 0.24);
  group.add(body, head, arm);
  group.scale.setScalar(1.8);
  return { group: solid(group), arm };
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.18, elevation: 0.42, distance: 13.5, target: [0.1, 0.9, 0.4] },
  previewTime: 2.2,
  controls: [
    {
      kind: 'range',
      id: 'delay',
      label: 'Delay in frames',
      min: 0,
      max: 8,
      step: 1,
      value: 3,
      format: (value) => String(value),
      describe: (value) => (value === 1 ? '1 frame' : `${value} frames`),
    },
  ],
  readouts: [
    { id: 'rollbacks', label: 'Rollbacks' },
    { id: 'replayed', label: 'Frames replayed' },
    { id: 'speed', label: 'Playback' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const near = createFighter(palette.purple, palette.ink);
    near.group.position.set(-1.45, 0, -1.3);
    const far = createFighter(palette.red, palette.ink);
    far.group.position.set(1.45, 0, -1.3);
    far.group.rotation.y = Math.PI;
    scene.add(near.group, far.group);
    label('You', new THREE.Vector3(-1.45, 0.9, -1.3), [-62, 8]);
    label('Other player', new THREE.Vector3(1.45, 0.9, -1.3), [94, 8]);
    const verdict = label('', new THREE.Vector3(1.45, 2.5, -1.3), [0, -6]);

    // The timeline: a strip with one tile for each frame. New frames enter at the right.
    const left = NOW_X - (VISIBLE - 0.5) * TILE - 0.2;
    const right = NOW_X + TILE / 2 + 0.12;
    const strip = solid(new THREE.Mesh(new THREE.BoxGeometry(right - left, FLOOR, 1.1), matte(palette.clay)));
    strip.position.set((left + right) / 2, FLOOR / 2, TIMELINE_Z);
    addEdges(strip, palette.ink, 0.5);
    const nowLine = staticLine(
      [new THREE.Vector3(NOW_X + TILE / 2, FLOOR + 0.01, TIMELINE_Z - 0.55), new THREE.Vector3(NOW_X + TILE / 2, FLOOR + 0.01, TIMELINE_Z + 0.55)],
      palette.ink,
      { width: 3 },
    );
    scene.add(strip, nowLine);
    label('Now', new THREE.Vector3(NOW_X + TILE / 2, 0.3, TIMELINE_Z), [30, 8]);

    const tileShape = new THREE.BoxGeometry(TILE * 0.84, 1, 0.8).translate(0, 0.5, 0);
    const tileEdges = new THREE.EdgesGeometry(tileShape);
    const edgeMaterial = new THREE.LineBasicMaterial({ color: palette.ink });
    const standFill = matte(palette.stone);
    const punchFill = matte(palette.red);
    const flashFill = matte(palette.yellow);
    const tiles = Array.from({ length: VISIBLE + 1 }, () => {
      const group = new THREE.Group();
      const fill = solid(new THREE.Mesh(tileShape, standFill));
      group.add(fill, new THREE.LineSegments(tileEdges, edgeMaterial));
      scene.add(group);
      return { group, fill };
    });

    // The marker that jumps back and steps forward again during a rollback.
    const cursor = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.36, 20), matte(palette.ink));
    cursor.rotation.x = Math.PI;
    scene.add(cursor);
    const replayLabel = label('', cursor, [0, -14]);
    const realPoint = new THREE.Vector3(0, 0, TIMELINE_Z + 0.55);
    const guessPoint = new THREE.Vector3(0, 0, TIMELINE_Z + 0.55);
    label('Real inputs', realPoint, [0, 26]);
    const guessLabel = label('Guesses', guessPoint, [0, 26]);

    let delay = -1;
    let frame = 0;
    let progress = 0;
    let replayFrom = -1;
    let replayClock = 0;
    let settle = 0;
    let hold = 0;
    let rollbacks = 0;
    let replayed = 0;

    const restart = (): void => {
      frame = 0;
      progress = 0;
      replayFrom = -1;
      settle = 0;
      hold = 0;
      rollbacks = 0;
      replayed = 0;
    };

    const step = (dt: number): void => {
      if (hold > 0) {
        hold -= dt;
        if (hold <= 0) restart();
      } else if (replayFrom >= 0) {
        replayClock += dt;
        if (replayClock >= JUMP + delay * STEP) {
          replayFrom = -1;
          settle = SETTLE;
        }
      } else {
        settle = Math.max(0, settle - dt);
        progress += dt * FRAME_RATE;
        if (progress < 1) return;
        if (frame + 1 >= SCRIPT.length) {
          progress = 1;
          hold = HOLD;
          return;
        }
        progress -= 1;
        frame += 1;
        // The input for an older frame arrives now. If it differs from the guess, roll back to it.
        const arrived = frame - delay;
        if (delay > 0 && arrived >= 1 && real(arrived) !== real(arrived - 1)) {
          replayFrom = arrived;
          replayClock = 0;
          progress = 0;
          rollbacks += 1;
          replayed += delay;
        }
      }
    };

    return {
      update(dt) {
        if (number('delay') !== delay) {
          delay = number('delay');
          restart();
        }
        if (dt > 0) step(dt);

        const replaying = replayFrom >= 0;
        const known = frame - delay;
        const shift = 1 - smoothstep(progress / 0.45);
        const cursorFrame = replaying ? replayFrom + clamp(Math.floor((replayClock - JUMP) / STEP), 0, delay - 1) : -1;

        for (let index = 0; index < tiles.length; index += 1) {
          const tile = tiles[index];
          if (!tile) continue;
          const tileFrame = frame - index;
          const confirmed = tileFrame <= known;
          // A guess repeats the newest real input. During a replay, tiles ahead of the marker still hold the old guess.
          const source = confirmed ? tileFrame : replaying && tileFrame > cursorFrame ? replayFrom - 1 : known;
          const flash = replaying && tileFrame === cursorFrame && replayClock >= JUMP;
          const size = Math.max(0.001, index === 0 ? 1 - shift : index === VISIBLE ? shift : 1);
          tile.group.visible = tileFrame >= 0;
          tile.group.position.set(NOW_X + (shift - index) * TILE, FLOOR, TIMELINE_Z);
          tile.group.scale.set(size, (real(source) ? 0.5 : 0.14) * size, size);
          tile.fill.visible = confirmed || flash;
          tile.fill.material = flash ? flashFill : real(source) ? punchFill : standFill;
        }

        // The far fighter shows what the game believes: the newest real input, held until now.
        const shown = replaying ? frame - 1 : frame + Math.min(progress, 1);
        const belief = replaying ? replayFrom - 1 : known;
        const held = clamp((shown - runStart(belief)) / 1.5, 0, 1);
        const reach = real(belief) ? held : 1 - held;
        far.arm.scale.x = 0.28 + 0.62 * reach;
        far.group.rotation.z = -0.12 * reach;
        near.arm.scale.x = 0.28;

        cursor.visible = replaying;
        cursor.position.set(NOW_X + (1 - (frame - cursorFrame)) * TILE, 1.05, TIMELINE_Z);
        replayLabel.setText(delay === 1 ? 'Replaying 1 frame' : `Replaying ${delay} frames`);
        replayLabel.setVisible(replaying);
        realPoint.x = NOW_X - (delay + 2.5) * TILE;
        guessPoint.x = NOW_X - ((delay - 1) / 2) * TILE;
        guessLabel.setVisible(delay > 0);
        verdict.setText(replaying ? 'Guess was wrong' : 'Corrected');
        verdict.setVisible(replaying || settle > 0);

        readout('rollbacks', String(rollbacks));
        readout('replayed', String(replayed));
        readout('speed', `${FRAME_RATE} frames a second`);
      },
      dispose() {
        standFill.dispose();
        punchFill.dispose();
        flashFill.dispose();
      },
    };
  },
};

export default definition;
