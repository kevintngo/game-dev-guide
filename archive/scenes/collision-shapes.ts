import * as THREE from 'three';
import { addEdges, circlePoints, clamp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const CENTRE = new THREE.Vector3(0, 1.2, 0);
const BALL = 0.3;
/** The ball swings over the model on an arc around its centre, and just clips the head. */
const PATH_RADIUS = 1.42;
const SWEEP = 2;
const PASS_TIME = 5;

/** The detailed model: boxes as centre x, y, z and size x, y, z, plus a round head. */
const PARTS = [
  [-0.17, 0.5, 0, 0.24, 1, 0.28],
  [0.17, 0.5, 0, 0.24, 1, 0.28],
  [0, 1.42, 0, 0.66, 0.84, 0.4],
  [-0.44, 1.4, 0, 0.18, 0.86, 0.22],
  [0.44, 1.4, 0, 0.18, 0.86, 0.22],
] as const;
const HEAD = new THREE.Vector3(0, 2.1, 0);
const HEAD_RADIUS = 0.28;

const names: Record<string, string> = { sphere: 'Sphere collider', box: 'Box collider', capsule: 'Capsule collider' };
const SPHERE_RADIUS = 1.3;
const BOX = { x: 0.6, y: 1.2, z: 0.3 };
const CAPSULE = { radius: 0.6, low: 0.6, high: 1.8 };

/** Distance from a point to a box. Zero inside it. */
function boxDistance(p: THREE.Vector3, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number): number {
  return Math.hypot(
    Math.max(Math.abs(p.x - cx) - hx, 0),
    Math.max(Math.abs(p.y - cy) - hy, 0),
    Math.max(Math.abs(p.z - cz) - hz, 0),
  );
}

/** The cheap tests. Each one is a line or two of arithmetic. */
const colliders: Record<string, (p: THREE.Vector3) => number> = {
  sphere: (p) => Math.max(0, p.distanceTo(CENTRE) - SPHERE_RADIUS),
  box: (p) => boxDistance(p, CENTRE.x, CENTRE.y, CENTRE.z, BOX.x, BOX.y, BOX.z),
  capsule: (p) => Math.max(0, Math.hypot(p.x, p.y - clamp(p.y, CAPSULE.low, CAPSULE.high), p.z) - CAPSULE.radius),
};

/** The costly test: every part of the model in turn. */
function modelDistance(p: THREE.Vector3): number {
  let nearest = Math.max(0, p.distanceTo(HEAD) - HEAD_RADIUS);
  for (const [cx, cy, cz, sx, sy, sz] of PARTS) {
    nearest = Math.min(nearest, boxDistance(p, cx, cy, cz, sx / 2, sy / 2, sz / 2));
  }
  return nearest;
}

/** Share of a collider that holds no model, measured by sampling a grid of points. */
function wastedSpace(distance: (p: THREE.Vector3) => number): number {
  const p = new THREE.Vector3();
  let inside = 0;
  let filled = 0;
  for (let x = -1.3; x <= 1.3; x += 0.05) {
    for (let y = -0.1; y <= 2.5; y += 0.05) {
      for (let z = -1.3; z <= 1.3; z += 0.05) {
        if (distance(p.set(x, y, z)) > 0) continue;
        inside += 1;
        if (modelDistance(p) === 0) filled += 1;
      }
    }
  }
  return 1 - filled / Math.max(1, inside);
}

/** The side view of a capsule: two half circles joined by straight lines. */
function capsuleOutline(): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const half = (CAPSULE.high - CAPSULE.low) / 2;
  for (let i = 0; i <= 64; i += 1) {
    const angle = (i / 32) * Math.PI;
    const centre = i <= 32 ? half : -half;
    if (i === 33) points.push(new THREE.Vector3(-CAPSULE.radius, -half, 0));
    points.push(new THREE.Vector3(Math.cos(angle) * CAPSULE.radius, Math.sin(angle) * CAPSULE.radius + centre, 0));
  }
  points.push(new THREE.Vector3(CAPSULE.radius, half, 0));
  return points;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.42, elevation: 0.2, distance: 7.6, target: [0, 1.3, 0] },
  previewTime: 1.75,
  controls: [
    {
      kind: 'choice',
      id: 'shape',
      label: 'Collider',
      value: 'box',
      options: [
        { value: 'sphere', label: 'Sphere' },
        { value: 'box', label: 'Box' },
        { value: 'capsule', label: 'Capsule' },
      ],
    },
  ],
  readouts: [
    { id: 'contact', label: 'Contact' },
    { id: 'wasted', label: 'Wasted space' },
  ],

  setup({ scene, palette, text, readout, label }) {
    const model = new THREE.Group();
    PARTS.forEach(([cx, cy, cz, sx, sy, sz], index) => {
      const colour = index === 2 ? palette.purple : palette.lilac;
      const part = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), matte(colour));
      part.position.set(cx, cy, cz);
      addEdges(part, palette.ink, 0.6);
      model.add(part);
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(HEAD_RADIUS, 32, 24), matte(palette.pink));
    head.position.copy(HEAD);
    model.add(head);
    scene.add(solid(model));

    // One wireframe per collider. Only the chosen one is shown.
    const line = { width: 2.5 };
    const sphere = new THREE.Group();
    for (const [turnX, turnZ] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) {
      const ring = staticLine(circlePoints(SPHERE_RADIUS), palette.blue, line);
      ring.rotation.set(turnX, 0, turnZ);
      sphere.add(ring);
    }
    const box = new THREE.Group();
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const;
    const loop = (y: number) => corners.map(([x, z]) => new THREE.Vector3(x * BOX.x, y, z * BOX.z));
    box.add(staticLine(loop(-BOX.y), palette.blue, line), staticLine(loop(BOX.y), palette.blue, line));
    for (const top of loop(BOX.y).slice(1)) box.add(staticLine([top, top.clone().setY(-BOX.y)], palette.blue, line));
    const capsule = new THREE.Group();
    for (const turn of [0, Math.PI / 2]) {
      const outline = staticLine(capsuleOutline(), palette.blue, line);
      outline.rotation.y = turn;
      capsule.add(outline);
    }
    const half = (CAPSULE.high - CAPSULE.low) / 2;
    for (const y of [-half, half]) capsule.add(staticLine(circlePoints(CAPSULE.radius, 64, y), palette.blue, line));

    const wires = Object.entries({ sphere, box, capsule });
    const wasted: Record<string, number> = {};
    for (const [name, wire] of wires) {
      wire.position.copy(CENTRE);
      scene.add(wire);
      wasted[name] = wastedSpace(colliders[name] ?? colliders['box']!);
    }

    const arc = Array.from({ length: 65 }, (_, i) => {
      const angle = (i / 32 - 1) * SWEEP;
      return new THREE.Vector3(Math.sin(angle) * PATH_RADIUS, CENTRE.y + Math.cos(angle) * PATH_RADIUS, 0);
    });
    scene.add(staticLine(arc, palette.inkSoft, { width: 2, dotted: true }));

    const ballMaterial = matte(palette.clay);
    const ball = solid(new THREE.Mesh(new THREE.SphereGeometry(BALL, 32, 24), ballMaterial));
    scene.add(ball);
    const ballLabel = label('', ball, [0, -26]);
    const shapeLabel = label('', new THREE.Vector3(0, 0, 0.7), [0, 26]);

    let clock = 0;

    return {
      update(dt) {
        clock = (clock + dt) % (PASS_TIME * 2);
        const shape = text('shape');
        for (const [name, wire] of wires) wire.visible = name === shape;

        // Out along the arc and back again, at a steady pace.
        const pass = clock / PASS_TIME;
        const angle = ((pass < 1 ? pass : 2 - pass) * 2 - 1) * SWEEP;
        ball.position.set(Math.sin(angle) * PATH_RADIUS, CENTRE.y + Math.cos(angle) * PATH_RADIUS, 0);

        const contact = (colliders[shape] ?? colliders['box']!)(ball.position) < BALL;
        const touching = modelDistance(ball.position) < BALL;
        const state = !contact ? 'No contact' : touching ? 'Contact' : 'False contact';
        ballMaterial.color.setHex(!contact ? palette.clay : touching ? palette.red : palette.yellow);
        ballLabel.setText(state);
        shapeLabel.setText(names[shape] ?? '');

        readout('contact', !contact ? 'No' : touching ? 'Yes' : 'Yes, but the model is not touched');
        readout('wasted', `About ${Math.round((wasted[shape] ?? 0) * 100)}%`);
      },
    };
  },
};

export default definition;
