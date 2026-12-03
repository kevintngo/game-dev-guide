import * as THREE from 'three';
import { addEdges, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

const START = -4.6;
const END = 4.6;
/** How far one step carries the body, and how many seconds two steps take. */
const STEP = 0.9;
const CYCLE = 1;
/** The speed the walk was animated for. It is the only speed at which the feet do not slide. */
const STRIDE_SPEED = (2 * STEP) / CYCLE;
const HIP = 1;
/** Length of the thigh, and of the shin. */
const BONE = 0.56;
/** How far the hip sits from a planted foot: a little less than the full leg, so the knee stays soft. */
const REACH = BONE * 2 * 0.97;
const ANKLE = 0.06;
const LIFT = 0.24;
const FOOT = 0.36;
const HOLD = 1;
const MARKS = 14;

interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
  foot: THREE.Group;
  z: number;
  /** The far leg runs half a stride behind the near one. */
  offset: number;
  planted: boolean;
  landedAt: number;
  mark: THREE.Mesh | undefined;
}

interface Walker {
  root: THREE.Group;
  legs: Leg[];
  marks: THREE.Mesh[];
  used: number;
  x: number;
  lane: number;
  status: LabelHandle;
}

function part(width: number, height: number, depth: number, color: number, ink: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), matte(color));
  addEdges(mesh, ink, 0.5);
  return mesh;
}

/** A body on two legs that faces +X. Each leg is a thigh and a shin that reach for the foot. */
function createBody(color: number, far: number, ink: number): { root: THREE.Group; legs: Leg[] } {
  const root = new THREE.Group();
  const chest = part(0.36, 0.72, 0.5, color, ink);
  chest.position.y = HIP + 0.36;
  const head = part(0.32, 0.32, 0.32, color, ink);
  head.position.set(0.03, HIP + 0.92, 0);
  const visor = part(0.05, 0.1, 0.22, ink, ink);
  visor.position.set(0.2, HIP + 0.95, 0);
  root.add(chest, head, visor);

  const legs = [1, -1].map((sign): Leg => {
    const tone = sign > 0 ? color : far;
    const hip = new THREE.Group();
    hip.position.set(0, HIP, sign * 0.16);
    const knee = new THREE.Group();
    knee.position.y = -BONE;
    const thigh = part(0.2, BONE, 0.2, tone, ink);
    const shin = part(0.17, BONE, 0.17, tone, ink);
    thigh.position.y = -BONE / 2;
    shin.position.y = -BONE / 2;
    // The foot turns at the ankle, so it can stay flat while the shin leans.
    const foot = new THREE.Group();
    foot.position.y = -BONE;
    const sole = part(FOOT, 0.1, 0.18, tone, ink);
    sole.position.x = 0.06;
    foot.add(sole);
    knee.add(shin, foot);
    hip.add(thigh, knee);
    root.add(hip);
    return { hip, knee, foot, z: sign * 0.16, offset: sign > 0 ? 0 : 0.5, planted: false, landedAt: 0, mark: undefined };
  });
  return { root: solid(root), legs };
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.22, elevation: 0.6, distance: 12.5, target: [-0.2, 1.3, 0] },
  previewTime: 3,
  controls: [
    {
      kind: 'range',
      id: 'speed',
      label: 'Code speed',
      min: 0.6,
      max: 3,
      step: 0.1,
      value: 2.6,
      format: (value) => `${value.toFixed(1)} m/s`,
      describe: (value) => `${value.toFixed(1)} metres per second`,
    },
  ],
  readouts: [
    { id: 'pushed', label: 'Foot slide per step, moved by code' },
    { id: 'rooted', label: 'Foot slide per step, root motion' },
    { id: 'stride', label: 'Speed the stride was made for' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const createWalker = (lane: number, color: number, markColor: number): Walker => {
      const { root, legs } = createBody(color, palette.stone, palette.ink);
      const markShape = new THREE.BoxGeometry(1, 0.012, 0.2);
      const markMaterial = matte(markColor);
      const marks = Array.from({ length: MARKS }, () => {
        const mark = new THREE.Mesh(markShape, markMaterial);
        mark.receiveShadow = true;
        mark.visible = false;
        return mark;
      });
      // The far lane is named above head height and the near lane below the floor line,
      // so neither name hides a lane.
      const status = lane < 0 ? label('', new THREE.Vector3(0, 2.5, lane), [0, -4]) : label('', new THREE.Vector3(0, 0, lane), [0, 46]);
      scene.add(
        root,
        ...marks,
        staticLine([new THREE.Vector3(START, 0.004, lane), new THREE.Vector3(END + 0.4, 0.004, lane)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      return { root, legs, marks, used: 0, x: START, lane, status };
    };

    const pushed = createWalker(-1.6, palette.red, palette.red);
    const rooted = createWalker(1.6, palette.purple, palette.ink);
    const walkers = [pushed, rooted];
    let stride = 0;
    let hold = 0;

    const restart = (): void => {
      stride = 0;
      hold = 0;
      for (const walker of walkers) {
        walker.x = START;
        walker.used = 0;
        for (const mark of walker.marks) mark.visible = false;
        for (const leg of walker.legs) {
          leg.planted = false;
          leg.mark = undefined;
        }
      }
    };

    const place = (walker: Walker): void => {
      // The hips ride over the planted foot on an almost straight leg, so the body bobs a little.
      const support = STEP / 2 - STEP * ((stride * 2) % 1);
      const hipHeight = ANKLE + Math.sqrt(REACH * REACH - support * support);
      walker.root.position.set(walker.x, hipHeight - HIP, walker.lane);
      for (const leg of walker.legs) {
        const at = stride + leg.offset;
        const phase = at - Math.floor(at);
        const planted = phase < 0.5;
        // Seen from the body, a planted foot is carried backwards, then it lifts and swings forward.
        const swing = (phase - 0.5) / 0.5;
        const ahead = planted ? STEP / 2 - STEP * (phase / 0.5) : -STEP / 2 + STEP * smoothstep(swing);
        const down = hipHeight - ANKLE - (planted ? 0 : Math.sin(swing * Math.PI) * LIFT);

        // Bend the knee just enough for the leg to span from the hip to the foot.
        const aim = Math.atan2(ahead, down);
        const fold = Math.acos(Math.min(Math.hypot(ahead, down) / (2 * BONE), 1));
        leg.hip.rotation.z = aim + fold;
        leg.knee.rotation.z = -2 * fold;
        leg.foot.rotation.z = fold - aim;

        // A foot marks the floor from the spot where it landed to the spot where it is now.
        const footX = walker.x + ahead;
        if (planted && !leg.planted) {
          leg.landedAt = footX;
          leg.mark = walker.marks[walker.used % MARKS];
          walker.used += 1;
        }
        leg.planted = planted;
        if (planted && leg.mark) {
          leg.mark.visible = true;
          leg.mark.position.set((leg.landedAt + footX) / 2 + 0.06, 0.008, walker.lane + leg.z);
          leg.mark.scale.x = Math.abs(footX - leg.landedAt) + FOOT;
        }
      }
    };

    return {
      update(dt) {
        const speed = number('speed');
        if (Math.max(pushed.x, rooted.x) >= END) {
          hold += dt;
          if (hold > HOLD) restart();
        } else {
          stride += dt / CYCLE;
          // Code picks a speed and pushes the body along, whatever the legs are doing.
          pushed.x += speed * dt;
          // Root motion asks the stride how far it has carried the body.
          rooted.x = START + stride * 2 * STEP;
        }
        place(pushed);
        place(rooted);

        const slide = (Math.abs(speed - STRIDE_SPEED) * CYCLE) / 2;
        pushed.status.setText(slide < 0.005 ? 'Moved by code: feet stay put' : 'Moved by code: feet slide');
        rooted.status.setText('Root motion: feet stay put');
        readout('pushed', `${slide.toFixed(2)} m`);
        readout('rooted', '0.00 m');
        readout('stride', `${STRIDE_SPEED.toFixed(1)} m/s`);
      },
    };
  },
};

export default definition;
