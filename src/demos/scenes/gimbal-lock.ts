import * as THREE from 'three';
import { Polyline, matte, solid, staticLine } from '../kit/helpers.ts';
import type { Palette } from '../kit/palette.ts';
import type { DemoDefinition } from '../kit/types.ts';

const CENTRE = 2.05;
const RADIUS = 1.45;
const SWING = THREE.MathUtils.degToRad(40);
/** Seconds for one swing there and back. Each ring makes two swings, then the other takes over. */
const PERIOD = 2.4;
const TURN = PERIOD * 2;
/** The tip of the craft's right wing. Its path shows how each swing turns the craft. */
const WING_TIP = new THREE.Vector3(0.8, 0, -0.15);
const ARC_POINTS = 25;
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

interface Rig {
  root: THREE.Group;
  outer: THREE.Group;
  middle: THREE.Group;
  inner: THREE.Group;
  outerPath: Polyline;
  innerPath: Polyline;
}

function ring(radius: number, color: number): THREE.Mesh {
  return new THREE.Mesh(new THREE.TorusGeometry(radius, 0.055, 12, 80), matte(color));
}

/** A short pin that joins two rings. It lies along the axis that the smaller ring turns about. */
function pin(from: number, to: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, Math.abs(to - from), 10), matte(color));
  mesh.position.y = (from + to) / 2;
  return mesh;
}

function createCraft(palette: Palette): THREE.Group {
  const craft = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.2, 4), matte(palette.sky, { flatShading: true }));
  hull.rotation.x = Math.PI / 2;
  hull.scale.z = 0.45;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(WING_TIP.x * 2, 0.04, 0.3), matte(palette.sky));
  wing.position.z = WING_TIP.z;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.34), matte(palette.neon));
  tail.position.set(0, 0.2, -0.42);
  const marker = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), matte(palette.ink));
  marker.position.copy(WING_TIP);
  craft.add(hull, wing, tail, marker);
  return craft;
}

/**
 * Three nested rings. The outer ring turns about the upright axis, the middle
 * ring about the X axis of the outer ring, and the inner ring about the Z axis
 * of the middle ring. The craft is fixed to the inner ring, nose along Z.
 */
function createRig(x: number, palette: Palette): Rig {
  const root = new THREE.Group();
  root.position.set(x, CENTRE, 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.14, 40), matte(palette.stone));
  base.position.y = 0.07 - CENTRE;
  const outer = new THREE.Group();
  const middle = new THREE.Group();
  const inner = new THREE.Group();
  const middleRadius = RADIUS - 0.23;
  const innerRadius = RADIUS - 0.46;

  const flat = ring(middleRadius, palette.inkSoft);
  flat.rotation.x = Math.PI / 2;
  const upright = ring(innerRadius, palette.red);
  upright.rotation.y = Math.PI / 2;
  outer.add(ring(RADIUS, palette.purple), middle);
  middle.add(flat, inner);
  inner.add(upright, createCraft(palette));
  for (const side of [-1, 1]) {
    const toOuter = pin(middleRadius * side, RADIUS * side, palette.inkSoft);
    toOuter.rotation.z = -Math.PI / 2;
    toOuter.position.set(toOuter.position.y, 0, 0);
    const toInner = pin(innerRadius * side, middleRadius * side, palette.red);
    toInner.rotation.x = Math.PI / 2;
    toInner.position.set(0, 0, toInner.position.y);
    middle.add(toOuter, toInner);
  }
  root.add(base, pin(-CENTRE, -RADIUS, palette.stone), outer);
  solid(root);

  // Outer ring: a thick line for its axis and for the path it gives the wing tip.
  // Inner ring: thin lines, drawn on top, so they still show when they lie inside the thick ones.
  const thin = { width: 2.5, depthTest: false };
  const innerAxis = staticLine([new THREE.Vector3(0, 0, -RADIUS - 0.5), new THREE.Vector3(0, 0, RADIUS + 0.5)], palette.red, thin);
  const outerPath = new Polyline(ARC_POINTS, palette.purple, { width: 7 });
  const innerPath = new Polyline(ARC_POINTS, palette.red, thin);
  innerAxis.renderOrder = 2;
  innerPath.object.renderOrder = 2;
  outer.add(staticLine([new THREE.Vector3(0, -RADIUS, 0), new THREE.Vector3(0, RADIUS + 0.4, 0)], palette.purple, { width: 7 }));
  middle.add(innerAxis);
  root.add(outerPath.object, innerPath.object);
  return { root, outer, middle, inner, outerPath, innerPath };
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.3, distance: 12.6, target: [0, 1.9, 0] },
  previewTime: PERIOD * 0.25,
  controls: [
    {
      kind: 'range',
      id: 'tilt',
      label: 'Middle ring angle, right side',
      min: 0,
      max: 90,
      step: 5,
      value: 90,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees`,
    },
  ],
  readouts: [
    { id: 'free', label: 'Free directions, right' },
    { id: 'between', label: 'Outer to inner axis' },
    { id: 'turning', label: 'Swinging now' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const free = createRig(-2.7, palette);
    const locked = createRig(2.7, palette);
    scene.add(free.root, locked.root);

    label('Middle ring at 0°', new THREE.Vector3(-2.7, CENTRE + RADIUS + 0.4, 0), [0, -8]);
    const lockedLabel = label('', new THREE.Vector3(2.7, CENTRE + RADIUS + 0.4, 0), [0, -8]);
    const turnLabel = label('', new THREE.Vector3(0, 0, 2.6), [0, 0]);

    const points = Array.from({ length: ARC_POINTS }, () => new THREE.Vector3());
    /** Where the wing tip goes when one ring swings from end to end while the other stays put. */
    const trace = (path: Polyline, tilt: number, ringName: 'outer' | 'inner'): void => {
      points.forEach((point, index) => {
        const angle = (index / (ARC_POINTS - 1) - 0.5) * 2 * SWING;
        point
          .copy(WING_TIP)
          .applyAxisAngle(AXES.z, ringName === 'inner' ? angle : 0)
          .applyAxisAngle(AXES.x, -tilt)
          .applyAxisAngle(AXES.y, ringName === 'outer' ? angle : 0);
      });
      path.set(points);
    };
    trace(free.outerPath, 0, 'outer');
    trace(free.innerPath, 0, 'inner');

    let clock = 0;
    let traced = -1;

    return {
      update(dt) {
        clock = (clock + dt) % (TURN * 2);
        const outerTurns = clock < TURN;
        const swing = Math.sin((clock / PERIOD) * Math.PI * 2) * SWING;
        const degrees = number('tilt');
        const tilt = THREE.MathUtils.degToRad(degrees);

        for (const rig of [free, locked]) {
          rig.outer.rotation.y = outerTurns ? swing : 0;
          rig.inner.rotation.z = outerTurns ? 0 : swing;
        }
        // A negative turn about X lifts the nose of the craft.
        locked.middle.rotation.x = -tilt;
        if (degrees !== traced) {
          traced = degrees;
          trace(locked.outerPath, tilt, 'outer');
          trace(locked.innerPath, tilt, 'inner');
        }

        const isLocked = degrees >= 90;
        lockedLabel.setText(isLocked ? 'Middle ring at 90°: locked' : `Middle ring at ${degrees}°`);
        turnLabel.setText(outerTurns ? 'The outer ring swings' : 'The inner ring swings');
        readout('free', isLocked ? '2' : '3');
        readout('between', `${90 - degrees}°`);
        readout('turning', outerTurns ? 'Outer ring' : 'Inner ring');
      },
    };
  },
};

export default definition;
