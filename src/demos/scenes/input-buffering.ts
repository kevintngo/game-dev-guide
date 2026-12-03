import * as THREE from 'three';
import type { Line2 } from 'three/addons/lines/Line2.js';
import { addEdges, circlePoints, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

/** The scene plays at half speed, so a window of a tenth of a second is easy to see. */
const PLAYBACK = 0.5;
const AIR_TIME = 0.7;
const PEAK = 2.3;
const FIRST_JUMP = 0.4;
const LANDING = FIRST_JUMP + AIR_TIME;
const CYCLE = LANDING + AIR_TIME + 0.7;
const MAX_WINDOW = 0.2;
const BAR_WIDTH = 1.3;
const PRESS_HOLD = 0.14;

interface Lane {
  id: string;
  buffered: boolean;
  body: THREE.Group;
  mark: THREE.Object3D;
  markLabel: LabelHandle;
  status: LabelHandle;
}

/** Height of the feet, `t` seconds into a jump. */
function arc(t: number): number {
  if (t <= 0 || t >= AIR_TIME) return 0;
  const p = t / AIR_TIME;
  return 4 * PEAK * p * (1 - p);
}

/** The outline of the character's body, drawn as one unbroken line. */
function createGhost(color: number): Line2 {
  const xs = [-0.31, 0.31, 0.31, -0.31];
  const zs = [-0.25, -0.25, 0.25, 0.25];
  const at = (corner: number, y: number) => new THREE.Vector3(xs[corner % 4] ?? 0, y, zs[corner % 4] ?? 0);
  const path = [at(0, 0), at(1, 0), at(2, 0), at(3, 0), at(0, 0)];
  for (let corner = 0; corner <= 4; corner += 1) path.push(at(corner, 0.8), at(corner, 0), at(corner, 0.8));
  return staticLine(path, color, { width: 2.5 });
}

function createCharacter(color: number, ink: number): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.5), matte(color));
  body.position.y = 0.4;
  addEdges(body, ink, 0.6);
  group.add(body);
  for (const x of [-0.13, 0.13]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), matte(ink));
    eye.position.set(x, 0.56, 0.26);
    group.add(eye);
  }
  return solid(group);
}

const seconds = {
  format: (value: number) => `${value.toFixed(2)} s`,
  describe: (value: number) => `${value.toFixed(2)} seconds`,
};

const definition: DemoDefinition = {
  camera: { azimuth: 0.24, elevation: 0.2, distance: 10.5, target: [0, 1.65, 0] },
  previewTime: 2.75,
  controls: [
    { kind: 'range', id: 'window', label: 'Buffer window', min: 0, max: MAX_WINDOW, step: 0.01, value: 0.12, ...seconds },
    { kind: 'range', id: 'early', label: 'How early the press is', min: 0, max: 0.2, step: 0.01, value: 0.08, ...seconds },
  ],
  readouts: [
    { id: 'plain', label: 'Without buffer' },
    { id: 'buffered', label: 'With buffer' },
    { id: 'speed', label: 'Playback' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const createLane = (id: string, x: number, buffered: boolean, title: string): Lane => {
      const body = createCharacter(buffered ? palette.purple : palette.sky, palette.ink);
      body.position.x = x;
      const spot = staticLine(circlePoints(0.75, 48, 0.012), palette.inkSoft, { width: 2, dotted: true });
      spot.position.x = x;
      // An outline that stays where the character was when the button went down.
      const mark = createGhost(palette.red);
      mark.position.x = x;
      scene.add(body, spot, mark);
      // The name sits above the top of the jump, and the result on the ground in front.
      label(title, new THREE.Vector3(x, PEAK + 1.45, 0), [0, 0]);
      const markLabel = label('Pressed here', mark, [x < 0 ? -84 : 84, 2]);
      const status = label('', new THREE.Vector3(x, 0, 1.15), [0, 30]);
      return { id, buffered, body, mark, markLabel, status };
    };

    const lanes = [
      createLane('plain', -2.4, false, 'Without buffer'),
      createLane('buffered', 2.4, true, 'With buffer'),
    ];

    // One button drives both characters.
    const base = solid(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.95), matte(palette.stone)));
    base.position.set(0, 0.1, 1.5);
    addEdges(base, palette.ink, 0.5);
    const cap = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.24, 32), matte(palette.red)));
    scene.add(base, cap);
    label('Jump button', base, [0, -30]);

    // The remembered press: an outline as long as the window, and a fill that runs down.
    const bar = new THREE.Group();
    bar.position.set(-BAR_WIDTH / 2, 1.08, 0);
    const slot = new THREE.BoxGeometry(1, 0.2, 0.2).translate(0.5, 0, 0);
    const fill = new THREE.Mesh(slot, matte(palette.neon));
    const track = new THREE.LineSegments(new THREE.EdgesGeometry(slot), new THREE.LineBasicMaterial({ color: palette.ink }));
    bar.add(fill, track);
    lanes[1]?.body.add(bar);

    let clock = 0;

    return {
      update(dt) {
        clock = (clock + dt * PLAYBACK) % CYCLE;
        const windowTime = number('window');
        const early = number('early');
        const pressTime = LANDING - early;
        const pressed = clock >= pressTime;
        const landed = clock >= LANDING;
        const remaining = windowTime - (clock - pressTime);

        for (const lane of lanes) {
          // A press counts if it is still remembered when the feet touch the ground.
          const jumpsAgain = early <= (lane.buffered ? windowTime : 0) + 1e-6;
          if (!landed) lane.body.position.y = arc(clock - FIRST_JUMP);
          else lane.body.position.y = jumpsAgain ? arc(clock - LANDING) : 0;

          lane.mark.position.y = arc(pressTime - FIRST_JUMP);
          lane.mark.visible = pressed;
          lane.markLabel.setVisible(pressed);

          let status = '';
          if (landed) status = jumpsAgain ? 'Jumped again' : 'Press lost';
          else if (pressed && !lane.buffered) status = 'Press ignored';
          else if (pressed) status = remaining > 0 ? 'Press remembered' : 'Press forgotten';
          lane.status.setText(status);
          lane.status.setVisible(status !== '');
          readout(lane.id, status === '' ? 'Waiting for the press' : status);
        }

        const holding = pressed && !landed && remaining > 0;
        bar.visible = holding;
        track.scale.x = Math.max(0.001, (windowTime / MAX_WINDOW) * BAR_WIDTH);
        fill.scale.x = Math.max(0.001, (remaining / MAX_WINDOW) * BAR_WIDTH);

        const down =
          (clock >= FIRST_JUMP && clock < FIRST_JUMP + PRESS_HOLD) || (pressed && clock < pressTime + PRESS_HOLD);
        cap.position.set(0, down ? 0.21 : 0.32, 1.5);
        readout('speed', 'Half speed');
      },
    };
  },
};

export default definition;
