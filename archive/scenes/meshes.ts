import * as THREE from 'three';
import { matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const RADIUS = 1.3;

/** A ball of triangles with every corner pushed in or out a little, so it reads as a rock. */
function rockGeometry(detail: number): THREE.BufferGeometry {
  const geometry = new THREE.IcosahedronGeometry(RADIUS, detail);
  const position = geometry.getAttribute('position');
  const point = new THREE.Vector3();
  for (let i = 0; i < position.count; i += 1) {
    point.fromBufferAttribute(position, i).normalize();
    const bump = Math.sin(point.x * 3.1 + 1.3) * Math.cos(point.y * 2.7 + 0.4) + 0.5 * Math.sin(point.z * 5.3 + 2.1);
    point.multiplyScalar(RADIUS * (1 + 0.14 * bump));
    position.setXYZ(i, point.x, point.y * 0.85, point.z);
  }
  // Each triangle keeps its own three corners here, so this gives one flat direction per triangle.
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  return geometry;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.4, distance: 12.5, target: [0, 1.15, 0] },
  previewTime: 0.6,
  controls: [
    {
      kind: 'choice',
      id: 'view',
      label: 'View',
      value: 'solid',
      options: [
        { value: 'solid', label: 'Solid' },
        { value: 'wireframe', label: 'Wireframe' },
        { value: 'vertices', label: 'Vertices' },
      ],
    },
    {
      kind: 'range',
      id: 'detail',
      label: 'Detail',
      min: 0,
      max: 5,
      step: 1,
      value: 2,
      format: (value) => `Level ${value + 1}`,
      describe: (value) => `level ${value + 1} of 6`,
    },
    { kind: 'toggle', id: 'culling', label: 'Backface culling', value: true },
  ],
  readouts: [
    { id: 'vertices', label: 'Vertices' },
    { id: 'triangles', label: 'Triangles' },
  ],

  setup({ scene, palette, number, flag, text, readout, label }) {
    // The rock: one skin of triangles, drawn three ways.
    const rock = new THREE.Group();
    rock.position.x = -2.4;
    // The faces sit a hair behind their own edge lines, so the lines stay crisp.
    const skin = matte(palette.lilac, { flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    // Draws nothing, but the rock keeps its shadow.
    const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const body = solid(new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), skin), true, false);
    const wireMaterial = new THREE.LineBasicMaterial({ color: palette.ink, transparent: true });
    const wires = new THREE.LineSegments(new THREE.BufferGeometry(), wireMaterial);
    const dots = new THREE.Points(body.geometry, new THREE.PointsMaterial({ color: palette.ink, size: 5, sizeAttenuation: false }));
    rock.add(body, wires, dots);
    scene.add(rock);
    label('Rock', new THREE.Vector3(-2.4, 2.75, 0), [0, 0]);

    const rebuild = (detail: number): void => {
      body.geometry.dispose();
      wires.geometry.dispose();
      body.geometry = rockGeometry(detail);
      dots.geometry = body.geometry;
      wires.geometry = new THREE.WireframeGeometry(body.geometry);
      rock.position.y = 0.03 - (body.geometry.boundingBox?.min.y ?? -RADIUS);
    };

    // The shell: half a ball with nothing inside. The same triangles are seen from the front and from behind.
    const shell = new THREE.Group();
    shell.position.set(2.5, 1.22, 0);
    shell.rotation.y = 1.2;
    const dome = new THREE.SphereGeometry(1.2, 14, 9, 0, Math.PI);
    const offset = { flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
    const outside = solid(new THREE.Mesh(dome, matte(palette.sky, { ...offset, shadowSide: THREE.DoubleSide })), true, false);
    const inside = new THREE.Mesh(dome, matte(palette.pink, { ...offset, side: THREE.BackSide }));
    // Faint edge lines stay on show, so a skipped triangle is still seen to be there.
    const ghost = new THREE.LineSegments(
      new THREE.WireframeGeometry(dome),
      new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.3 }),
    );
    shell.add(outside, inside, ghost);
    scene.add(shell);
    const shellLabel = label('Inside faces skipped', new THREE.Vector3(2.5, 2.75, 0), [0, 0]);

    let built = -1;

    return {
      update(dt) {
        const detail = number('detail');
        if (detail !== built) {
          built = detail;
          rebuild(detail);
        }
        rock.rotation.y += dt * 0.35;
        shell.rotation.y += dt * 0.5;

        const view = text('view');
        body.material = view === 'solid' ? skin : unseen;
        wireMaterial.opacity = view === 'solid' ? 0.4 : view === 'wireframe' ? 0.9 : 0.3;
        dots.visible = view === 'vertices';

        // With culling on, a triangle seen from behind is not drawn at all.
        const culling = flag('culling');
        inside.visible = !culling;
        shellLabel.setText(culling ? 'Inside faces skipped' : 'Inside faces drawn');

        // On a closed skin of triangles, corners = triangles / 2 + 2.
        const triangles = body.geometry.getAttribute('position').count / 3;
        readout('vertices', String(triangles / 2 + 2));
        readout('triangles', String(triangles));
      },
      dispose() {
        skin.dispose();
        unseen.dispose();
      },
    };
  },
};

export default definition;
