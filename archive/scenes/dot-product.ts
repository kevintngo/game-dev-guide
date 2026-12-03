import * as THREE from 'three';
import { Arrow, Polyline, addEdges, circlePoints, clamp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** A direction of length one is drawn this long, in metres. */
const UNIT = 2.8;
/** How far the view wedge reaches, and the radius of the circle the target walks. */
const REACH = 4.6;
const PATH = 3.8;
const SEGMENTS = 48;
const WALK = 0.5;
/** The way the guard faces, as an angle on the ground. */
const FACING = -0.15;
const LIFT = 0.03;

/** Two decimals, without a minus sign on zero. */
const two = (value: number): string => (Math.round(value * 100) / 100 || 0).toFixed(2);

const definition: DemoDefinition = {
  camera: { azimuth: 0.25, elevation: 0.72, distance: 15.5, target: [0.4, 0.2, 0.3] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'range',
      id: 'fov',
      label: 'Field of view',
      min: 30,
      max: 180,
      step: 5,
      value: 90,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees`,
    },
  ],
  readouts: [
    { id: 'dot', label: 'Dot product' },
    { id: 'angle', label: 'Angle between' },
    { id: 'needed', label: 'Seen when' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const forward = new THREE.Vector3(Math.cos(FACING), 0, Math.sin(FACING));
    const origin = new THREE.Vector3(0, LIFT, 0);

    // The guard: it stands still and looks along its forward arrow.
    const guard = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 1, 28), matte(palette.purple));
    body.position.y = 0.5;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.5), matte(palette.clay));
    head.position.y = 1.24;
    addEdges(head, palette.ink, 0.5);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.38), matte(palette.ink));
    visor.position.set(0.27, 1.27, 0);
    guard.add(body, head, visor);
    guard.rotation.y = -FACING;
    scene.add(solid(guard));
    label('Guard', new THREE.Vector3(0, 1.5, 0), [0, -8]);

    // The target walks a circle around the guard.
    const seenMaterial = matte(palette.red);
    const unseenMaterial = matte(palette.stone);
    const target = solid(new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.5, 8, 20), unseenMaterial));
    const targetTop = new THREE.Object3D();
    targetTop.position.y = 0.6;
    target.add(targetTop);
    scene.add(target, staticLine(circlePoints(PATH, 96, 0.012), palette.inkSoft, { width: 2, dotted: true }));
    const status = label('Not seen', targetTop, [0, -8]);

    // The view wedge is a flat fan on the ground. Its points are rewritten when the angle changes.
    const wedgePositions = new THREE.BufferAttribute(new Float32Array((SEGMENTS + 2) * 3), 3);
    const wedgeShape = new THREE.BufferGeometry();
    wedgeShape.setAttribute('position', wedgePositions);
    wedgeShape.setIndex(Array.from({ length: SEGMENTS }, (_, i) => [0, i + 2, i + 1]).flat());
    const fill = { transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide } as const;
    const calm = new THREE.MeshBasicMaterial({ color: palette.sky, ...fill });
    const alert = new THREE.MeshBasicMaterial({ color: palette.red, ...fill });
    const wedge = new THREE.Mesh(wedgeShape, calm);
    wedge.frustumCulled = false;
    const outline = new Polyline(SEGMENTS + 3, palette.ink, { width: 2 });
    const outlinePoints = Array.from({ length: SEGMENTS + 3 }, () => new THREE.Vector3(0, 0.02, 0));
    scene.add(wedge, outline.object);

    const shapeWedge = (fov: number): void => {
      const half = THREE.MathUtils.degToRad(fov / 2);
      wedgePositions.setXYZ(0, 0, 0.012, 0);
      for (let i = 0; i <= SEGMENTS; i += 1) {
        const angle = FACING - half + (i / SEGMENTS) * half * 2;
        const x = Math.cos(angle) * REACH;
        const z = Math.sin(angle) * REACH;
        wedgePositions.setXYZ(i + 1, x, 0.012, z);
        outlinePoints[i + 1]?.set(x, 0.02, z);
      }
      wedgePositions.needsUpdate = true;
      outline.set(outlinePoints);
    };

    // Two arrows of length one: where the guard looks, and where the target is.
    const forwardTip = forward.clone().multiplyScalar(UNIT).setY(LIFT);
    const forwardArrow = new Arrow(palette.ink, 4, 0.3);
    forwardArrow.set(origin, forwardTip);
    const aimArrow = new Arrow(palette.blue, 4, 0.3);
    const axis = staticLine([forwardTip.clone().negate().setY(LIFT), origin], palette.inkSoft, { width: 2, dotted: true });
    label('Forward', forwardTip, [0, -16]);

    // The dot product is how far the arrow to the target reaches along the forward arrow.
    // It is drawn as a wide band under the forward arrow, ending in a dot.
    const tip = new THREE.Vector3();
    const foot = new THREE.Vector3();
    const dropPoints = [tip, foot];
    const sharePoints = [new THREE.Vector3(0, LIFT - 0.01, 0), foot];
    const drop = new Polyline(2, palette.ink, { width: 1.8, opacity: 0.55 });
    const share = new Polyline(2, palette.red, { width: 10 });
    const mark = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: palette.red }));
    scene.add(axis, forwardArrow.object, aimArrow.object, drop.object, share.object, mark);
    const amount = label('0.00', foot, [0, 28]);

    const aim = new THREE.Vector3();
    let shaped = 0;
    let walk = FACING - 1.3;

    return {
      update(dt) {
        const fov = number('fov');
        if (fov !== shaped) {
          shaped = fov;
          shapeWedge(fov);
        }

        walk += dt * WALK;
        target.position.set(Math.cos(walk) * PATH, 0.51, Math.sin(walk) * PATH);

        // Both directions have length one, so the dot product is the cosine of the angle between them.
        aim.set(target.position.x, 0, target.position.z).normalize();
        const dot = forward.dot(aim);
        const needed = Math.cos(THREE.MathUtils.degToRad(fov / 2));
        const seen = dot > needed;

        tip.copy(aim).multiplyScalar(UNIT).setY(LIFT);
        foot.copy(forward).multiplyScalar(dot * UNIT).setY(LIFT - 0.01);
        aimArrow.set(origin, tip);
        drop.set(dropPoints);
        share.set(sharePoints);
        mark.position.copy(foot);

        target.material = seen ? seenMaterial : unseenMaterial;
        wedge.material = seen ? alert : calm;
        status.setText(seen ? 'Seen' : 'Not seen');
        amount.setText(two(dot));
        readout('dot', two(dot));
        readout('angle', `${Math.round(THREE.MathUtils.radToDeg(Math.acos(clamp(dot, -1, 1))))}°`);
        readout('needed', `above ${two(needed)}`);
      },
      dispose() {
        for (const material of [seenMaterial, unseenMaterial, calm, alert]) material.dispose();
      },
    };
  },
};

export default definition;
