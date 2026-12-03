import * as THREE from 'three';
import { Polyline, circlePoints, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const PLANET_ORBIT = 3.3;
const MOON_ORBIT = 1.05;
const HEIGHT = 1.3;

const point = (vector: THREE.Vector3): string => `${vector.x.toFixed(1)}, ${vector.z.toFixed(1)}`;

const definition: DemoDefinition = {
  camera: { azimuth: 0.45, elevation: 0.62, distance: 15, target: [0, 0.6, 0] },
  previewTime: 2.2,
  controls: [
    { kind: 'toggle', id: 'parented', label: 'Moon is a child of the planet', value: true },
    {
      kind: 'range',
      id: 'speed',
      label: 'Planet speed',
      min: 0,
      max: 2,
      step: 0.1,
      value: 1,
      format: (value) => `${value.toFixed(1)}×`,
      describe: (value) => `${value.toFixed(1)} times normal speed`,
    },
  ],
  readouts: [
    { id: 'local', label: 'Moon, local' },
    { id: 'world', label: 'Moon, world' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const sun = solid(new THREE.Mesh(new THREE.SphereGeometry(0.75, 48, 32), matte(palette.yellow)));
    sun.position.y = HEIGHT;
    scene.add(sun);

    // The planet hangs off a pivot at the sun, so turning the pivot moves the planet.
    const sunPivot = new THREE.Group();
    sunPivot.position.y = HEIGHT;
    scene.add(sunPivot);

    const planet = solid(new THREE.Mesh(new THREE.SphereGeometry(0.46, 40, 28), matte(palette.purple)));
    planet.position.x = PLANET_ORBIT;
    sunPivot.add(planet);

    // The moon hangs off a pivot at the planet in the same way.
    const moonPivot = new THREE.Group();
    planet.add(moonPivot);
    const moon = solid(new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 20), matte(palette.sky)));
    moon.position.x = MOON_ORBIT;
    moonPivot.add(moon);
    moonPivot.add(staticLine(circlePoints(MOON_ORBIT, 64), palette.ink, { width: 2, dotted: true }));

    const planetRing = staticLine(circlePoints(PLANET_ORBIT, 128, HEIGHT), palette.inkSoft, { width: 2, dotted: true });
    scene.add(planetRing);

    const link = new Polyline(2, palette.ink, { width: 2 });
    scene.add(link.object);

    label('Sun', sun, [0, -34]);
    label('Planet', planet, [0, -24]);
    label('Moon', moon, [0, -14]);

    const planetWorld = new THREE.Vector3();
    const moonWorld = new THREE.Vector3();
    let attached = true;

    const setParent = (parented: boolean): void => {
      if (parented === attached) return;
      attached = parented;
      if (parented) {
        // Back under the planet, at the planet's own centre.
        planet.add(moonPivot);
        moonPivot.position.set(0, 0, 0);
        moonPivot.scale.setScalar(1);
      } else {
        // Keep its place in the world, but stop following the planet.
        scene.attach(moonPivot);
      }
    };

    return {
      update(dt) {
        setParent(flag('parented'));
        sunPivot.rotation.y += dt * 0.45 * number('speed');
        moonPivot.rotation.y += dt * 1.7;

        scene.updateMatrixWorld();
        planet.getWorldPosition(planetWorld);
        moon.getWorldPosition(moonWorld);
        link.object.visible = attached;
        link.set([planetWorld, moonWorld]);

        // Local means "measured from the parent". With no parent, that is the world itself.
        readout('local', attached ? point(moon.position.clone().applyQuaternion(moonPivot.quaternion)) : point(moonWorld));
        readout('world', point(moonWorld));
      },
    };
  },
};

export default definition;
