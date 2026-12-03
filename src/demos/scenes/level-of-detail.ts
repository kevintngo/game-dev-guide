import * as THREE from 'three';
import { addEdges, createCameraModel, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const CAMERA_X = -6;
const RADIUS = 0.95;
const NEAR = 2;
const FAR = 11;
/** How far past a line the rock must go before it swaps. Stops flicker at the line. */
const MARGIN = 0.25;
const VIEW_ANGLE = 40;

const levels = [
  { name: 'High detail', detail: 7, until: 5 },
  { name: 'Medium detail', detail: 2, until: 8 },
  { name: 'Low detail', detail: 0, until: Infinity },
] as const;

/** A lumpy rock. Every level uses the same bumps, sampled with fewer triangles. */
function createRock(detail: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(RADIUS, detail);
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i).normalize();
    const bumps =
      Math.sin(point.x * 3.1 + 1.3) * Math.sin(point.y * 2.7 + 0.4) * Math.sin(point.z * 3.3 + 2.1) +
      0.45 * Math.sin(point.x * 6.3 + point.y * 5.1) * Math.sin(point.z * 5.7 + 0.8);
    point.multiplyScalar(RADIUS * (1 + 0.2 * bumps));
    position.setXYZ(i, point.x, point.y * 0.82, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.22, elevation: 0.44, distance: 16, target: [-0.4, 0.6, 0] },
  previewTime: 0.6,
  controls: [
    { kind: 'toggle', id: 'auto', label: 'Move by itself', value: true },
    {
      kind: 'range',
      id: 'distance',
      label: 'Distance, when not moving by itself',
      min: NEAR,
      max: FAR,
      step: 0.1,
      value: 4,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
    { kind: 'toggle', id: 'wire', label: 'Show the triangles', value: true },
  ],
  readouts: [
    { id: 'triangles', label: 'Triangles' },
    { id: 'distance', label: 'Distance' },
    { id: 'share', label: 'Share of the view height' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const prop = createCameraModel(palette.ink, palette.cyan);
    prop.rotation.y = -Math.PI / 2;
    prop.position.set(CAMERA_X, 0.95, 0);
    const stand = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 0.75, 16), matte(palette.stone)));
    stand.position.set(CAMERA_X, 0.375, 0);
    scene.add(prop, stand);
    label('Camera', prop, [0, -20]);

    const rock = new THREE.Group();
    scene.add(rock);
    const tones = [palette.purple, palette.lilac, palette.pink];
    const meshes = levels.map((level, index) => {
      const mesh = solid(new THREE.Mesh(createRock(level.detail), matte(tones[index] ?? palette.purple, { flatShading: true })));
      mesh.position.y = RADIUS * 0.72;
      const wires = addEdges(mesh, palette.ink, 0.55, 0);
      rock.add(mesh);
      return { mesh, wires, triangles: 20 * (level.detail + 1) ** 2 };
    });
    const tag = label(levels[0].name, rock, [0, -74]);

    // One dotted line on the ground for each swap distance.
    for (const level of levels) {
      if (!Number.isFinite(level.until)) continue;
      const x = CAMERA_X + level.until;
      scene.add(
        staticLine([new THREE.Vector3(x, 0.012, -2.6), new THREE.Vector3(x, 0.012, 2.6)], palette.ink, { width: 2.4, dotted: true }),
      );
      label(`${level.until} m`, new THREE.Vector3(x, 0, -2.6), [0, -6]);
    }

    let current = 0;

    return {
      update(_dt, time) {
        const distance = flag('auto')
          ? (NEAR + FAR) / 2 + ((FAR - NEAR) / 2) * Math.sin(time * 0.5 - 1.2)
          : number('distance');
        rock.position.x = CAMERA_X + distance;
        rock.rotation.y = time * 0.25;

        // Step down when the rock is clearly past a line, and back up when it is clearly inside it.
        while (current < levels.length - 1 && distance > (levels[current]?.until ?? Infinity) + MARGIN) current += 1;
        while (current > 0 && distance < (levels[current - 1]?.until ?? 0) - MARGIN) current -= 1;

        const showWires = flag('wire');
        meshes.forEach((entry, index) => {
          entry.mesh.visible = index === current;
          entry.wires.visible = showWires;
        });
        tag.setText(levels[current]?.name ?? '');

        const viewHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(VIEW_ANGLE / 2));
        readout('triangles', (meshes[current]?.triangles ?? 0).toLocaleString('en'));
        readout('distance', `${distance.toFixed(1)} m`);
        readout('share', `${Math.round(((RADIUS * 2 * 0.82) / viewHeight) * 100)}%`);
      },
    };
  },
};

export default definition;
