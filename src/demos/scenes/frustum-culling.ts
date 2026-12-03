import * as THREE from 'three';
import { addEdges, disposeObject, matte, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COUNT = 72;
const NEAR = 0.5;
const ASPECT = 1.6;
const EYE_HEIGHT = 0.55;

const definition: DemoDefinition = {
  camera: { azimuth: 0.55, elevation: 0.82, distance: 21, target: [0, 0, 0] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'range',
      id: 'fov',
      label: 'Field of view',
      min: 20,
      max: 100,
      step: 1,
      value: 52,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees`,
    },
    {
      kind: 'range',
      id: 'far',
      label: 'View distance',
      min: 3,
      max: 9,
      step: 0.5,
      value: 7.5,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
    { kind: 'toggle', id: 'turn', label: 'Turn the camera', value: true },
  ],
  readouts: [{ id: 'drawn', label: 'Drawn' }],

  setup({ scene, palette, number, flag, readout }) {
    const random = createRandom(31);

    // The field of blocks. Each keeps a bounding sphere for the test.
    const drawn = matte(palette.purple);
    const skipped = new THREE.MeshBasicMaterial({ color: palette.inkSoft, transparent: true, opacity: 0.12 });
    const blocks: { mesh: THREE.Mesh; sphere: THREE.Sphere; edges: THREE.LineSegments }[] = [];

    while (blocks.length < COUNT) {
      const x = (random() * 2 - 1) * 8.5;
      const z = (random() * 2 - 1) * 8.5;
      const distance = Math.hypot(x, z);
      if (distance < 1.6 || distance > 8.8) continue;
      const width = 0.4 + random() * 0.35;
      const height = 0.35 + random() * 1.1;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, width), drawn);
      mesh.position.set(x, height / 2, z);
      mesh.rotation.y = random() * Math.PI;
      const edges = addEdges(mesh, palette.ink, 0.5);
      scene.add(solid(mesh));
      mesh.geometry.computeBoundingSphere();
      const sphere = (mesh.geometry.boundingSphere ?? new THREE.Sphere()).clone();
      sphere.center.add(mesh.position);
      blocks.push({ mesh, sphere, edges });
    }

    // The camera being tested: a small body, a lens and a real projection.
    const rig = new THREE.Group();
    rig.position.y = EYE_HEIGHT;
    scene.add(rig);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.7), matte(palette.ink));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 24), matte(palette.neon));
    lens.rotation.x = Math.PI / 2;
    lens.position.z = -0.48;
    rig.add(solid(body), solid(lens));

    const eye = new THREE.PerspectiveCamera(52, ASPECT, NEAR, 7.5);
    rig.add(eye);

    const outline = new THREE.Group();
    rig.add(outline);

    const buildOutline = (): void => {
      disposeObject(outline);
      outline.clear();

      const far = eye.far;
      const tan = Math.tan(THREE.MathUtils.degToRad(eye.fov) / 2);
      const corners = (depth: number): THREE.Vector3[] => {
        const halfHeight = tan * depth;
        const halfWidth = halfHeight * ASPECT;
        return [
          new THREE.Vector3(-halfWidth, halfHeight, -depth),
          new THREE.Vector3(halfWidth, halfHeight, -depth),
          new THREE.Vector3(halfWidth, -halfHeight, -depth),
          new THREE.Vector3(-halfWidth, -halfHeight, -depth),
        ];
      };
      const nearCorners = corners(NEAR);
      const farCorners = corners(far);
      const style = { width: 2.5, dotted: true } as const;

      const loop = (points: THREE.Vector3[]): THREE.Vector3[] => [...points, points[0]!];
      outline.add(staticLine(loop(farCorners), palette.ink, style));
      outline.add(staticLine(loop(nearCorners), palette.ink, style));
      farCorners.forEach((corner, index) => {
        outline.add(staticLine([nearCorners[index]!, corner], palette.ink, style));
      });

      // A flat tint on the ground shows the area the camera covers.
      const halfNear = tan * NEAR * ASPECT;
      const halfFar = tan * far * ASPECT;
      const shape = new THREE.Shape([
        new THREE.Vector2(-halfNear, NEAR),
        new THREE.Vector2(halfNear, NEAR),
        new THREE.Vector2(halfFar, far),
        new THREE.Vector2(-halfFar, far),
      ]);
      const footprint = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        new THREE.MeshBasicMaterial({ color: palette.sky, transparent: true, opacity: 0.22, depthWrite: false }),
      );
      footprint.rotation.x = Math.PI / 2;
      footprint.position.y = -EYE_HEIGHT + 0.012;
      outline.add(footprint);
    };

    const frustum = new THREE.Frustum();
    const matrix = new THREE.Matrix4();
    let builtFov = -1;
    let builtFar = -1;

    return {
      update(dt) {
        if (flag('turn')) rig.rotation.y -= dt * 0.42;

        const fov = number('fov');
        const far = number('far');
        if (fov !== builtFov || far !== builtFar) {
          builtFov = fov;
          builtFar = far;
          eye.fov = fov;
          eye.far = far;
          eye.updateProjectionMatrix();
          buildOutline();
        }

        rig.updateMatrixWorld(true);
        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));

        let visible = 0;
        for (const block of blocks) {
          const inside = frustum.intersectsSphere(block.sphere);
          if (inside) visible += 1;
          block.mesh.material = inside ? drawn : skipped;
          block.mesh.castShadow = inside;
          (block.edges.material as THREE.LineBasicMaterial).opacity = inside ? 0.5 : 0.28;
        }
        readout('drawn', `${visible} of ${COUNT}`);
      },
      dispose() {
        drawn.dispose();
        skipped.dispose();
      },
    };
  },
};

export default definition;
