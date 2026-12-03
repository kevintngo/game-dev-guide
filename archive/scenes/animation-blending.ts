import * as THREE from 'three';
import { addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const THIGH = 0.5;
const SHIN = 0.5;
const PAD = 0.08;
const SPACING = 3.5;
const TRACK_Z = 1.7;
const FADE_TIME = 8;
const RAD = Math.PI / 180;

/** One stride as a table of joint angles in degrees: eight keys from one heel strike to the next. */
interface Clip {
  /** Seconds for one full stride. */
  duration: number;
  hip: readonly number[];
  knee: readonly number[];
  shoulder: readonly number[];
  elbow: readonly number[];
  lean: number;
  bounce: number;
}

const WALK: Clip = {
  duration: 1.1,
  hip: [24, 14, 0, -12, -20, -8, 12, 25],
  knee: [4, 14, 8, 6, 30, 58, 46, 14],
  shoulder: [-20, -13, 0, 13, 20, 13, 0, -13],
  elbow: [10, 10, 12, 16, 20, 16, 12, 10],
  lean: 3,
  bounce: 0.02,
};

const RUN: Clip = {
  duration: 0.62,
  hip: [40, 20, -4, -26, -34, -6, 30, 48],
  knee: [24, 40, 28, 20, 60, 108, 96, 50],
  shoulder: [-48, -32, 0, 32, 48, 32, 0, -32],
  elbow: [80, 82, 86, 90, 94, 90, 86, 82],
  lean: 14,
  bounce: 0.12,
};

interface Side {
  hip: THREE.Group;
  knee: THREE.Group;
  foot: THREE.Mesh;
  shoulder: THREE.Group;
  elbow: THREE.Group;
  /** The second side runs half a stride behind the first. */
  offset: number;
}

interface Figure {
  root: THREE.Group;
  torso: THREE.Group;
  sides: Side[];
  phase: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const key = (track: readonly number[], index: number): number => track[(index + track.length) % track.length] ?? 0;

/** Read a looping track at a phase from 0 to 1, on a smooth curve through the keys. */
function sample(track: readonly number[], phase: number): number {
  const x = (phase - Math.floor(phase)) * track.length;
  const i = Math.floor(x);
  const t = x - i;
  const a = key(track, i - 1);
  const b = key(track, i);
  const c = key(track, i + 1);
  const d = key(track, i + 2);
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** The heart of the demo: read both clips at the same point in the stride and mix the two angles. */
function blend(walk: readonly number[], run: readonly number[], phase: number, weight: number): number {
  return mix(sample(walk, phase), sample(run, phase), weight) * RAD;
}

/** A box that hangs from a joint. Turn the returned group to swing it. */
function limb(parent: THREE.Object3D, length: number, width: number, color: number, ink: number): THREE.Group {
  const joint = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, length, width), matte(color));
  box.position.y = -length / 2;
  addEdges(box, ink, 0.5);
  joint.add(box);
  parent.add(joint);
  return joint;
}

/** A figure that faces +X. The limbs on its far side are grey, so the two legs can be told apart. */
function createFigure(color: number, far: number, ink: number): Figure {
  const root = new THREE.Group();
  const torso = new THREE.Group();
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.8, 0.5), matte(color));
  chest.position.y = 0.4;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), matte(color));
  head.position.set(0.03, 1.02, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, 0.24), matte(ink));
  visor.position.set(0.2, 1.05, 0);
  addEdges(chest, ink, 0.5);
  addEdges(head, ink, 0.5);
  torso.add(chest, head, visor);
  root.add(torso);

  const sides = [-1, 1].map((sign): Side => {
    const tone = sign > 0 ? color : far;
    const hip = limb(root, THIGH, 0.2, tone, ink);
    hip.position.z = sign * 0.15;
    const knee = limb(hip, SHIN, 0.17, tone, ink);
    knee.position.y = -THIGH;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.19), matte(tone));
    foot.geometry.translate(0.07, 0, 0);
    foot.position.y = -SHIN;
    knee.add(foot);
    const shoulder = limb(torso, 0.4, 0.14, tone, ink);
    shoulder.position.set(0, 0.74, sign * 0.33);
    const elbow = limb(shoulder, 0.36, 0.12, tone, ink);
    elbow.position.y = -0.4;
    return { hip, knee, foot, shoulder, elbow, offset: sign > 0 ? 0 : 0.5 };
  });
  return { root: solid(root), torso, sides, phase: 0 };
}

/** Put a figure in the pose for this point in the stride. A weight of 0 is the walk, 1 is the run. */
function pose(figure: Figure, weight: number): void {
  let drop = 0;
  for (const side of figure.sides) {
    const at = figure.phase + side.offset;
    const hip = blend(WALK.hip, RUN.hip, at, weight);
    const knee = Math.max(0, blend(WALK.knee, RUN.knee, at, weight));
    side.hip.rotation.z = hip;
    side.knee.rotation.z = -knee;
    side.foot.rotation.z = knee - hip;
    // The arm swings against the leg on the same side.
    side.shoulder.rotation.z = blend(WALK.shoulder, RUN.shoulder, at, weight);
    side.elbow.rotation.z = blend(WALK.elbow, RUN.elbow, at, weight);
    drop = Math.max(drop, THIGH * Math.cos(hip) + SHIN * Math.cos(hip - knee));
  }
  // Stand on whichever foot reaches lowest, plus a small hop between steps.
  const hop = 0.5 - 0.5 * Math.cos((figure.phase - 0.15) * Math.PI * 4);
  figure.root.position.y = PAD + 0.05 + drop + mix(WALK.bounce, RUN.bounce, weight) * hop;
  figure.torso.rotation.z = -mix(WALK.lean, RUN.lean, weight) * RAD;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.42, elevation: 0.28, distance: 12, target: [0.3, 1.15, 0.4] },
  previewTime: 2,
  controls: [
    { kind: 'toggle', id: 'auto', label: 'Cross-fade by itself', value: true },
    {
      kind: 'range',
      id: 'blend',
      label: 'Blend, when not cross-fading',
      min: 0,
      max: 1,
      step: 0.05,
      value: 0.5,
      format: (value) => `${Math.round(value * 100)}% run`,
      describe: (value) => `${Math.round((1 - value) * 100)} percent walk, ${Math.round(value * 100)} percent run`,
    },
  ],
  readouts: [
    { id: 'walk', label: 'Walk weight' },
    { id: 'run', label: 'Run weight' },
    { id: 'stride', label: 'Time for one stride' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const walker = createFigure(palette.sky, palette.stone, palette.ink);
    const mixed = createFigure(palette.purple, palette.stone, palette.ink);
    const runner = createFigure(palette.red, palette.stone, palette.ink);
    const figures = [walker, mixed, runner];

    figures.forEach((figure, index) => {
      const x = (index - 1) * SPACING;
      figure.root.position.x = x;
      const pad = solid(new THREE.Mesh(new THREE.BoxGeometry(2, PAD, 1.1), matte(palette.clay)));
      pad.position.set(x, PAD / 2, 0);
      addEdges(pad, palette.ink, 0.5);
      scene.add(figure.root, pad);
    });
    label('Walk', new THREE.Vector3(-SPACING, 2.55, 0), [0, -4]);
    label('Run', new THREE.Vector3(SPACING, 2.55, 0), [0, -4]);
    const mixLabel = label('', new THREE.Vector3(0, 2.55, 0), [0, -4]);

    // A track on the floor from the walk to the run. The marker shows where the mix sits.
    scene.add(
      staticLine([new THREE.Vector3(-SPACING, 0.012, TRACK_Z), new THREE.Vector3(SPACING, 0.012, TRACK_Z)], palette.ink, {
        width: 2,
        dotted: true,
      }),
    );
    for (const x of [-SPACING, SPACING]) {
      scene.add(staticLine([new THREE.Vector3(x, 0.012, TRACK_Z - 0.2), new THREE.Vector3(x, 0.012, TRACK_Z + 0.2)], palette.ink));
    }
    const marker = solid(new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.4, 4), matte(palette.purple)));
    marker.rotation.x = Math.PI;
    addEdges(marker, palette.ink, 0.5);
    scene.add(marker);

    let fade = 0;

    return {
      update(dt) {
        const auto = flag('auto');
        if (auto) fade += dt;
        const weight = auto ? 0.5 - 0.5 * Math.cos((fade / FADE_TIME) * Math.PI * 2) : number('blend');

        // Blend the timing as well as the pose, so the mixed stride stays in step with both clips.
        const stride = mix(WALK.duration, RUN.duration, weight);
        walker.phase = (walker.phase + dt / WALK.duration) % 1;
        runner.phase = (runner.phase + dt / RUN.duration) % 1;
        mixed.phase = (mixed.phase + dt / stride) % 1;

        pose(walker, 0);
        pose(runner, 1);
        pose(mixed, weight);
        marker.position.set(mix(-SPACING, SPACING, weight), 0.24, TRACK_Z);

        const run = Math.round(weight * 100);
        mixLabel.setText(`Mix: ${run}% run`);
        readout('walk', `${100 - run}%`);
        readout('run', `${run}%`);
        readout('stride', `${stride.toFixed(2)} s`);
      },
    };
  },
};

export default definition;
