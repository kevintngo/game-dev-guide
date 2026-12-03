import * as THREE from 'three';
import { Polyline, addEdges, circlePoints, clamp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const SHOULDER = new THREE.Vector3(-1.2, 2.7, 0);
/** The loop the target travels round. It lies in the same upright plane as the arm. */
const PATH = { x: 0.25, y: 2.7, width: 1.05, height: 1.3 };
/** Seconds for one trip round the loop, and where on it the target starts (well inside the reach). */
const LAP = 8.5;
const FIRST_ANGLE = 1.75;
/** Radius the reach ring is modelled at, before it is scaled to the arm. */
const RING = 2;
const STAND_Z = -0.75;

const degrees = (radians: number): string => `${Math.round(THREE.MathUtils.radToDeg(radians))}°`;

/** A round hub that turns about the Z axis, like a hinge pin. */
function hub(radius: number, depth: number, color: number, ink: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, depth, 28), matte(color));
  mesh.rotation.x = Math.PI / 2;
  addEdges(mesh, ink, 0.5);
  return mesh;
}

/** A bone one unit long that starts at its joint and points along +X. Scale it in X to set the length. */
function bone(thickness: number, color: number, ink: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, thickness, thickness).translate(0.5, 0, 0), matte(color));
  addEdges(mesh, ink, 0.5);
  return mesh;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.2, distance: 10.6, target: [-0.7, 2.6, 0] },
  previewTime: 0.4,
  controls: [
    {
      kind: 'choice',
      id: 'elbow',
      label: 'Elbow bends',
      value: 'up',
      options: [
        { value: 'up', label: 'Up' },
        { value: 'down', label: 'Down' },
      ],
    },
    {
      kind: 'range',
      id: 'length',
      label: 'Arm length',
      min: 1.6,
      max: 2.6,
      step: 0.1,
      value: 2,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'shoulder', label: 'Shoulder angle' },
    { id: 'elbow', label: 'Elbow bend' },
    { id: 'target', label: 'Target' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    // A stand behind the arm holds the shoulder in place.
    const foot = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 1), matte(palette.stone));
    foot.position.set(SHOULDER.x, 0.1, STAND_Z);
    addEdges(foot, palette.ink, 0.5);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, SHOULDER.y, 24), matte(palette.stone));
    post.position.set(SHOULDER.x, SHOULDER.y / 2, STAND_Z);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, -STAND_Z, 20), matte(palette.stone));
    axle.rotation.x = Math.PI / 2;
    axle.position.set(SHOULDER.x, SHOULDER.y, STAND_Z / 2);
    scene.add(solid(foot), solid(post), solid(axle));

    // The arm: the shoulder turns the upper bone, and the elbow rides on its far end.
    const shoulder = new THREE.Group();
    shoulder.position.copy(SHOULDER);
    const elbow = new THREE.Group();
    const upperBone = bone(0.28, palette.purple, palette.ink);
    const lowerBone = bone(0.22, palette.lilac, palette.ink);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), matte(palette.ink));
    shoulder.add(upperBone, hub(0.27, 0.44, palette.clay, palette.ink), elbow);
    elbow.add(lowerBone, hub(0.2, 0.36, palette.clay, palette.ink), hand);
    scene.add(solid(shoulder));

    const ball = solid(new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 20), matte(palette.neon)));
    const gap = new Polyline(2, palette.red, { width: 3 });
    scene.add(ball, gap.object);

    const ring = staticLine(circlePoints(RING, 128), palette.ink, { width: 2, dotted: true });
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(SHOULDER);
    const loop = Array.from({ length: 97 }, (_, index) => {
      const angle = (index / 96) * Math.PI * 2;
      return new THREE.Vector3(PATH.x + Math.cos(angle) * PATH.width, PATH.y + Math.sin(angle) * PATH.height, 0);
    });
    scene.add(ring, staticLine(loop, palette.inkSoft, { width: 1.5 }));

    const ringAnchor = new THREE.Vector3();
    const elbowAnchor = new THREE.Vector3();
    const reached = new THREE.Vector3();
    const gapPoints = [reached, ball.position];
    label('Shoulder', SHOULDER, [-62, 10]);
    label('Elbow', elbowAnchor, [0, 10]);
    label('Reach limit', ringAnchor, [-14, -4]);
    // Both target labels sit to the right of the ball, where the arm never comes.
    const targetLabel = label('Target', ball, [44, 10]);
    const missLabel = label('Out of reach', ball, [66, 10]);

    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        const lap = FIRST_ANGLE + (clock / LAP) * Math.PI * 2;
        ball.position.set(PATH.x + Math.cos(lap) * PATH.width, PATH.y + Math.sin(lap) * PATH.height, 0);

        const reach = number('length');
        const upper = reach / 2;
        const lower = reach - upper;
        const dx = ball.position.x - SHOULDER.x;
        const dy = ball.position.y - SHOULDER.y;
        const distance = Math.hypot(dx, dy);
        const inReach = distance <= reach;
        // Too far away: aim for the nearest point the arm can touch, which leaves it straight.
        const span = clamp(distance, 0.001, reach);
        const bend = text('elbow') === 'down' ? -1 : 1;

        // Shoulder, elbow and hand make a triangle with three known sides.
        // The law of cosines turns those sides into the angles at the shoulder and the elbow.
        const atShoulder = Math.acos(clamp((upper * upper + span * span - lower * lower) / (2 * upper * span), -1, 1));
        const atElbow = Math.acos(clamp((upper * upper + lower * lower - span * span) / (2 * upper * lower), -1, 1));
        const shoulderAngle = Math.atan2(dy, dx) + bend * atShoulder;
        shoulder.rotation.z = shoulderAngle;
        elbow.rotation.z = -bend * (Math.PI - atElbow);

        upperBone.scale.x = upper;
        lowerBone.scale.x = lower;
        elbow.position.x = upper;
        hand.position.x = lower;
        ring.scale.setScalar(reach / RING);

        reached.set(SHOULDER.x + (dx / distance) * span, SHOULDER.y + (dy / distance) * span, 0);
        gap.set(gapPoints);
        gap.object.visible = !inReach;

        // Keep the elbow label on the outside of the bend, clear of the arm.
        const out = (bend * 0.5) / distance;
        elbowAnchor.set(
          SHOULDER.x + Math.cos(shoulderAngle) * upper - dy * out,
          SHOULDER.y + Math.sin(shoulderAngle) * upper + dx * out,
          0,
        );
        ringAnchor.set(SHOULDER.x - reach * 0.64, SHOULDER.y + reach * 0.77, 0);

        targetLabel.setVisible(inReach);
        missLabel.setVisible(!inReach);
        readout('shoulder', degrees(shoulderAngle));
        readout('elbow', degrees(Math.PI - atElbow));
        readout('target', inReach ? 'In reach' : 'Out of reach');
      },
    };
  },
};

export default definition;
