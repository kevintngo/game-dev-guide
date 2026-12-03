import * as THREE from 'three';
import { Arrow, Polyline, addEdges, circlePoints, damp, matte, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const UNITS = 10;
const MAX_SPEED = 3.6;
/** Inside this distance a unit that arrives starts to slow down. */
const ARRIVE_RADIUS = 2;
/** Neighbours closer than this push a unit away. */
const SEPARATION = 1;
const PUSH = 4.5;
/** Two units closer than this are drawn on top of each other. */
const BODY = 0.5;
/** How strongly a unit corrects its velocity before the force cap applies. */
const GAIN = 6;
/** Seconds between jumps of the target: time to settle, then a change of mind in mid run. */
const JUMPS = [3.2, 0.9] as const;
const TRAIL = 70;
const ARROW_SCALE = 0.42;

const definition: DemoDefinition = {
  camera: { azimuth: 0.18, elevation: 0.7, distance: 12, target: [0, 0.2, 0.2] },
  previewTime: 4.28,
  controls: [
    { kind: 'toggle', id: 'arrive', label: 'Arrive', value: true },
    { kind: 'toggle', id: 'separation', label: 'Separation', value: true },
    {
      kind: 'range',
      id: 'force',
      label: 'Turning force',
      min: 2,
      max: 30,
      step: 1,
      value: 9,
      format: (value) => `${value} m/s²`,
      describe: (value) => `${value} metres per second squared`,
    },
  ],
  readouts: [
    { id: 'distance', label: 'Average distance to target' },
    { id: 'overlap', label: 'Units overlapping' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const random = createRandom(19);
    const px = new Float32Array(UNITS);
    const pz = new Float32Array(UNITS);
    const vx = new Float32Array(UNITS);
    const vz = new Float32Array(UNITS);
    const heading = new Float32Array(UNITS);

    // Each unit is a cone that points the way it is moving. The first one is the lead unit.
    const shape = new THREE.ConeGeometry(0.26, 0.74, 18);
    shape.rotateX(Math.PI / 2);
    const units = Array.from({ length: UNITS }, (_, index) => {
      const unit = solid(new THREE.Mesh(shape, matte(index === 0 ? palette.purple : palette.sky)));
      addEdges(unit, palette.ink, 0.5);
      px[index] = -4 + random() * 3;
      pz[index] = -2 + random() * 4;
      heading[index] = Math.PI / 2;
      scene.add(unit);
      return unit;
    });

    const target = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 12), matte(palette.ink));
    post.position.y = 0.65;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), matte(palette.red));
    knob.position.y = 1.4;
    const slowRing = staticLine(circlePoints(ARRIVE_RADIUS, 96, 0.02), palette.ink, { width: 2, dotted: true });
    target.add(solid(post), solid(knob), slowRing);
    target.position.set(2.4, 0, 0.6);
    scene.add(target);

    // The lead unit shows two arrows and the path it has taken. A thick dark arrow is the
    // velocity it has, a thin blue one the velocity it wants. A key in the front corner, clear of
    // the target and the units, names them.
    const createArrow = (wanted: boolean): Arrow => {
      const arrow = wanted ? new Arrow(palette.blue, 2.5, 0.2) : new Arrow(palette.ink, 5, 0.28);
      scene.add(arrow.object);
      return arrow;
    };
    const hasArrow = createArrow(false);
    const wantsArrow = createArrow(true);
    const hasKey = new THREE.Vector3(-2.75, 0.05, 3.9);
    const wantsKey = new THREE.Vector3(-2.55, 0.05, 4.4);
    createArrow(false).set(new THREE.Vector3(-3.5, 0.05, 3.9), hasKey);
    createArrow(true).set(new THREE.Vector3(-3.3, 0.05, 4.4), wantsKey);
    label('Velocity it has', hasKey, [66, 10]);
    label('Velocity it wants', wantsKey, [72, 10]);
    label('Target', knob, [0, -12]);
    const trail = new Polyline(TRAIL, palette.purple, { width: 2.5, opacity: 0.6 });
    const trailPoints = Array.from({ length: TRAIL }, () => new THREE.Vector3(px[0]!, 0.03, pz[0]!));
    scene.add(trail.object);
    const from = new THREE.Vector3();
    const hasTip = new THREE.Vector3();
    const wantsTip = new THREE.Vector3();

    let jumps = 0;
    let jumpClock = 0;
    let trailClock = 0;
    let leadWantX = 0;
    let leadWantZ = 0;

    return {
      update(dt) {
        const arrive = flag('arrive');
        const separation = flag('separation');
        const force = number('force');

        // The target jumps to a new spot, at least three metres from the last one.
        jumpClock += dt;
        if (jumpClock >= JUMPS[jumps % 2]!) {
          jumpClock = 0;
          jumps += 1;
          let x = 0;
          let z = 0;
          do {
            x = (random() * 2 - 1) * 3.2;
            z = (random() * 2 - 1) * 1.7;
          } while (Math.hypot(x - target.position.x, z - target.position.z) < 3);
          target.position.set(x, 0, z);
        }

        let total = 0;
        let overlapping = 0;
        for (let i = 0; i < UNITS; i += 1) {
          // 1. The velocity this unit wants: straight at the target, slower inside the ring.
          const dx = target.position.x - px[i]!;
          const dz = target.position.z - pz[i]!;
          const distance = Math.hypot(dx, dz) || 1e-6;
          const pace = arrive ? MAX_SPEED * Math.min(1, distance / ARRIVE_RADIUS) : MAX_SPEED;
          let wantX = (dx / distance) * pace;
          let wantZ = (dz / distance) * pace;

          // 2. Add a push away from every neighbour that is too close.
          let touching = false;
          for (let j = 0; j < UNITS; j += 1) {
            if (j === i) continue;
            let ox = px[i]! - px[j]!;
            let oz = pz[i]! - pz[j]!;
            let gap = Math.hypot(ox, oz);
            if (gap < BODY) touching = true;
            if (!separation || gap >= SEPARATION) continue;
            if (gap < 1e-3) {
              // Two units on the very same spot have no "away". Give each its own direction.
              ox = Math.cos(i * 2.4) * 1e-3;
              oz = Math.sin(i * 2.4) * 1e-3;
              gap = 1e-3;
            }
            const push = ((1 - gap / SEPARATION) * PUSH) / gap;
            wantX += ox * push;
            wantZ += oz * push;
          }

          // 3. Nudge the real velocity toward the wanted one, with a cap on the force.
          let fx = (wantX - vx[i]!) * GAIN;
          let fz = (wantZ - vz[i]!) * GAIN;
          const strength = Math.hypot(fx, fz);
          if (strength > force) {
            fx *= force / strength;
            fz *= force / strength;
          }
          vx[i] = vx[i]! + fx * dt;
          vz[i] = vz[i]! + fz * dt;

          total += distance;
          if (touching) overlapping += 1;
          if (i === 0) {
            leadWantX = wantX;
            leadWantZ = wantZ;
          }
        }

        for (let i = 0; i < UNITS; i += 1) {
          px[i] = px[i]! + vx[i]! * dt;
          pz[i] = pz[i]! + vz[i]! * dt;
          if (Math.hypot(vx[i]!, vz[i]!) > 0.2) {
            const turn = Math.atan2(vx[i]!, vz[i]!) - heading[i]!;
            heading[i] = heading[i]! + Math.atan2(Math.sin(turn), Math.cos(turn)) * damp(12, dt);
          }
          const unit = units[i]!;
          unit.position.set(px[i]!, 0.26, pz[i]!);
          unit.rotation.y = heading[i]!;
        }

        trailClock += dt;
        if (trailClock >= 0.04) {
          trailClock = 0;
          for (let i = 0; i < TRAIL - 1; i += 1) trailPoints[i]!.copy(trailPoints[i + 1]!);
          trailPoints[TRAIL - 1]!.set(px[0]!, 0.03, pz[0]!);
          trail.set(trailPoints);
        }

        from.set(px[0]!, 0.62, pz[0]!);
        hasTip.set(px[0]! + vx[0]! * ARROW_SCALE, 0.62, pz[0]! + vz[0]! * ARROW_SCALE);
        wantsTip.set(px[0]! + leadWantX * ARROW_SCALE, 0.62, pz[0]! + leadWantZ * ARROW_SCALE);
        hasArrow.set(from, hasTip);
        wantsArrow.set(from, wantsTip);
        slowRing.visible = arrive;

        readout('distance', `${(total / UNITS).toFixed(2)} m`);
        readout('overlap', `${overlapping} of ${UNITS}`);
      },
    };
  },
};

export default definition;
