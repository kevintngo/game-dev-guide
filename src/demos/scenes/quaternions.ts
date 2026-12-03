import * as THREE from 'three';
import { Polyline, dotGlobe, matte, smoothstep, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const GLOBE = 1.55;
const HEIGHT = 2;
const HOLD = 0.7;
const TRAIL = 220;

const degrees = THREE.MathUtils.degToRad;

/**
 * Both craft turn between the same two facings. The Euler angles of the
 * second facing are written the "long way round" (each angle shifted by half a
 * turn), which describes the same rotation but makes a number-by-number blend
 * tumble. Real projects hit this whenever an angle wraps past 180 degrees.
 */
const FROM = new THREE.Euler(0, degrees(-70), 0, 'XYZ');
const TO = new THREE.Euler(degrees(200), degrees(110), degrees(180), 'XYZ');

function createCraft(body: number, fin: number): THREE.Group {
  const craft = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.25, 4), matte(body, { flatShading: true }));
  hull.rotation.x = Math.PI / 2;
  hull.scale.z = 0.45;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.4), matte(fin));
  tail.position.set(0, 0.22, -0.4);
  craft.add(hull, tail);
  return solid(craft, true, false);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.25, elevation: 0.3, distance: 13.5, target: [0, HEIGHT - 0.15, 0] },
  previewTime: 2.3,
  controls: [
    {
      kind: 'range',
      id: 'duration',
      label: 'Time for one turn',
      min: 1,
      max: 6,
      step: 0.5,
      value: 3,
      format: (value) => `${value.toFixed(1)} s`,
      describe: (value) => `${value.toFixed(1)} seconds`,
    },
  ],
  readouts: [
    { id: 'euler', label: 'Euler path' },
    { id: 'quaternion', label: 'Quaternion path' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const fromQuaternion = new THREE.Quaternion().setFromEuler(FROM);
    const toQuaternion = new THREE.Quaternion().setFromEuler(TO);
    // Two quaternions can describe one rotation. Pick the pair that is closest.
    if (fromQuaternion.dot(toQuaternion) < 0) {
      toQuaternion.set(-toQuaternion.x, -toQuaternion.y, -toQuaternion.z, -toQuaternion.w);
    }

    const sides = [
      { x: -2.5, name: 'Euler angles', tone: palette.red, id: 'euler' },
      { x: 2.5, name: 'Quaternion', tone: palette.purple, id: 'quaternion' },
    ].map((side) => {
      const centre = new THREE.Vector3(side.x, HEIGHT, 0);
      const globe = dotGlobe(GLOBE, palette.inkSoft, 12, 26, 2);
      globe.position.copy(centre);
      const craft = createCraft(side.tone, palette.neon);
      craft.position.copy(centre);
      const trail = new Polyline(TRAIL, side.tone, { width: 3.5 });
      scene.add(globe, craft, trail.object);
      label(side.name, new THREE.Vector3(side.x, HEIGHT + GLOBE, 0), [0, -12]);
      return { ...side, centre, craft, trail, points: [] as THREE.Vector3[], travelled: 0, last: new THREE.Vector3() };
    });

    const blend = new THREE.Euler();
    const nose = new THREE.Vector3();
    let leg = 0;
    let clock = 0;

    const reset = (): void => {
      for (const side of sides) {
        side.points.length = 0;
        side.travelled = 0;
        side.last.set(0, 0, 0);
      }
    };

    return {
      update(dt) {
        const duration = number('duration');
        clock += dt;
        if (clock > duration + HOLD) {
          clock = 0;
          leg += 1;
          reset();
        }

        const linear = Math.min(1, clock / duration);
        const eased = smoothstep(linear);
        const t = leg % 2 === 0 ? eased : 1 - eased;

        // Left: blend the three angles one by one.
        blend.set(
          THREE.MathUtils.lerp(FROM.x, TO.x, t),
          THREE.MathUtils.lerp(FROM.y, TO.y, t),
          THREE.MathUtils.lerp(FROM.z, TO.z, t),
          'XYZ',
        );
        sides[0]?.craft.quaternion.setFromEuler(blend);
        // Right: one blend along the shortest arc.
        sides[1]?.craft.quaternion.slerpQuaternions(fromQuaternion, toQuaternion, t);

        for (const side of sides) {
          nose.set(0, 0, 1).applyQuaternion(side.craft.quaternion);
          if (dt > 0 && linear < 1) {
            if (side.last.lengthSq() > 0) side.travelled += side.last.angleTo(nose);
            side.last.copy(nose);
            if (side.points.length < TRAIL) {
              side.points.push(nose.clone().multiplyScalar(GLOBE).add(side.centre));
            }
          }
          side.trail.set(side.points);
          readout(side.id, `${Math.round(THREE.MathUtils.radToDeg(side.travelled))}°`);
        }
      },
    };
  },
};

export default definition;
