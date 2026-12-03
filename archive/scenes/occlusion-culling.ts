import * as THREE from 'three';
import { Polyline, addEdges, clamp, createCameraModel, matte, solid } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COUNT = 30;
const CAMERA_X = -5.2;
const EYE_HEIGHT = 0.6;
const SLIDE = 1.5;
const WALL_X = -1.8;
const WALL_HEIGHT = 1.5;
const REACH = WALL_X - CAMERA_X;
/** The patch of floor the props stand on. All of it is inside the camera's view. */
const FIELD = { left: -0.9, right: 5.3, depth: 3.2 };
const FLOOR_Y = 0.012;
/** Each prop is tested at its centre and at both sides, so a prop that peeks out still counts. */
const SAMPLES = [0, -1, 1] as const;

interface Prop {
  mesh: THREE.Mesh;
  edges: THREE.LineSegments;
  material: THREE.Material;
  x: number;
  z: number;
  radius: number;
  height: number;
  seen: boolean;
  /** Where on the prop the clear line of sight lands. */
  aim: number;
}

/** Where the line from the camera to the point (x, z) crosses the plane of the wall. */
function crossing(cameraZ: number, x: number, z: number): number {
  return cameraZ + (REACH / (x - CAMERA_X)) * (z - cameraZ);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.72, distance: 15.5, target: [-0.1, 0.3, 0.5] },
  previewTime: 2.4,
  controls: [
    { kind: 'toggle', id: 'culling', label: 'Occlusion culling', value: true },
    {
      kind: 'range',
      id: 'width',
      label: 'Wall width',
      min: 1,
      max: 4,
      step: 0.2,
      value: 2.4,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'drawn', label: 'Drawn' },
    { id: 'wasted', label: 'Drawn but hidden' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const random = createRandom(11);
    const tones = [palette.purple, palette.sky, palette.neon, palette.pink].map((tone) => matte(tone));
    const skipped = new THREE.MeshBasicMaterial({ color: palette.inkSoft, transparent: true, opacity: 0.12 });

    // Scatter the props over the field, keeping them apart.
    const props: Prop[] = [];
    for (let tries = 0; props.length < COUNT && tries < 5000; tries += 1) {
      const x = FIELD.left + 0.45 + random() * (FIELD.right - FIELD.left - 0.9);
      const z = (random() * 2 - 1) * (FIELD.depth - 0.45);
      if (props.some((prop) => Math.hypot(prop.x - x, prop.z - z) < 0.75)) continue;
      const radius = 0.22 + random() * 0.12;
      const height = 0.45 + random() * 0.75;
      const kind = props.length % 3;
      const geometry =
        kind === 0
          ? new THREE.BoxGeometry(radius * 1.7, height, radius * 1.7)
          : kind === 1
            ? new THREE.CylinderGeometry(radius, radius, height, 20)
            : new THREE.ConeGeometry(radius * 1.15, height, 20);
      const material = tones[props.length % tones.length] ?? skipped;
      const mesh = solid(new THREE.Mesh(geometry, material));
      mesh.position.set(x, height / 2, z);
      mesh.rotation.y = random() * Math.PI;
      const edges = addEdges(mesh, palette.ink, 0.5);
      scene.add(mesh);
      props.push({ mesh, edges, material, x, z, radius, height, seen: true, aim: z });
    }

    const wall = solid(new THREE.Mesh(new THREE.BoxGeometry(0.3, WALL_HEIGHT, 1), matte(palette.clay)));
    wall.position.set(WALL_X, WALL_HEIGHT / 2, 0);
    addEdges(wall, palette.ink, 0.6);
    scene.add(wall);
    label('Wall', new THREE.Vector3(WALL_X, WALL_HEIGHT, 0), [0, -8]);

    // The camera that is being tested, on a short post.
    const rig = new THREE.Group();
    const model = createCameraModel(palette.ink, palette.neon);
    model.rotation.y = -Math.PI / 2;
    model.position.y = EYE_HEIGHT;
    model.scale.setScalar(1.6);
    const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, EYE_HEIGHT, 12), matte(palette.ink)));
    post.position.y = EYE_HEIGHT / 2;
    rig.add(model, post);
    scene.add(rig);
    label('Camera', rig, [0, -52]);

    // A tint on the floor the camera can see. With culling off it covers the whole field.
    const tint = new THREE.MeshBasicMaterial({
      color: palette.sky,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const corners = new THREE.BufferAttribute(new Float32Array(8 * 3), 3);
    corners.setUsage(THREE.DynamicDrawUsage);
    const seenShape = new THREE.BufferGeometry();
    seenShape.setAttribute('position', corners);
    seenShape.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const seenFloor = new THREE.Mesh(seenShape, tint);
    seenFloor.frustumCulled = false;
    const wholeFloor = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.right - FIELD.left, FIELD.depth * 2), tint);
    wholeFloor.rotation.x = -Math.PI / 2;
    wholeFloor.position.set((FIELD.left + FIELD.right) / 2, FLOOR_Y, 0);
    scene.add(seenFloor, wholeFloor);

    /** One side of the seen floor: the strip between a line that grazes the wall and the field's edge. */
    const writeStrip = (start: number, cameraZ: number, slope: number, side: 1 | -1): void => {
      const edge = side * FIELD.depth;
      let end = FIELD.right;
      if (slope * side > 1e-6) end = Math.min(end, CAMERA_X + (edge - cameraZ) / slope);
      end = Math.max(FIELD.left, end);
      const near = clamp(cameraZ + slope * (FIELD.left - CAMERA_X), -FIELD.depth, FIELD.depth);
      const far = clamp(cameraZ + slope * (end - CAMERA_X), -FIELD.depth, FIELD.depth);
      corners.setXYZ(start, FIELD.left, FLOOR_Y, near);
      corners.setXYZ(start + 1, FIELD.left, FLOOR_Y, edge);
      corners.setXYZ(start + 2, end, FLOOR_Y, edge);
      corners.setXYZ(start + 3, end, FLOOR_Y, far);
    };

    // Sight lines to a few of the props, spread from the back of the field to the front.
    const watched = [...props].sort((a, b) => a.z - b.z).filter((_, index) => index % 6 === 3);
    const sightLines = watched.map(() => new Polyline(2, palette.blue, { width: 2 }));
    const stops = watched.map(
      () => new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: palette.red })),
    );
    scene.add(...sightLines.map((line) => line.object), ...stops);

    const note = label('', new THREE.Vector3(2.2, 0, FIELD.depth), [0, 30]);
    const eye = new THREE.Vector3();
    const target = new THREE.Vector3();
    const segment = [eye, target];
    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        const culling = flag('culling');
        const half = number('width') / 2;
        const cameraZ = Math.sin(clock * 0.5) * SLIDE;
        rig.position.set(CAMERA_X, 0, cameraZ);
        wall.scale.z = half * 2;
        eye.set(CAMERA_X, EYE_HEIGHT, cameraZ);

        // A prop is hidden only when every line to it is blocked by the wall.
        let drawn = 0;
        let hidden = 0;
        for (const prop of props) {
          prop.seen = false;
          prop.aim = prop.z;
          for (const sample of SAMPLES) {
            const z = prop.z + sample * prop.radius;
            if (Math.abs(crossing(cameraZ, prop.x, z)) <= half) continue;
            prop.seen = true;
            prop.aim = z;
            break;
          }
          if (!prop.seen) hidden += 1;
          const show = prop.seen || !culling;
          if (show) drawn += 1;
          prop.mesh.material = show ? prop.material : skipped;
          prop.mesh.castShadow = show;
          (prop.edges.material as THREE.LineBasicMaterial).opacity = show ? 0.5 : 0.3;
        }

        writeStrip(0, cameraZ, (half - cameraZ) / REACH, 1);
        writeStrip(4, cameraZ, (-half - cameraZ) / REACH, -1);
        corners.needsUpdate = true;
        seenFloor.visible = culling;
        wholeFloor.visible = !culling;

        for (let i = 0; i < watched.length; i += 1) {
          const prop = watched[i];
          const line = sightLines[i];
          const stop = stops[i];
          if (!prop || !line || !stop) continue;
          if (prop.seen) {
            target.set(prop.x, prop.height / 2, prop.aim);
          } else {
            // The line ends where it meets the wall.
            const along = REACH / (prop.x - CAMERA_X);
            const height = EYE_HEIGHT + along * (prop.height / 2 - EYE_HEIGHT);
            target.set(WALL_X - 0.15, height, crossing(cameraZ, prop.x, prop.z));
            stop.position.copy(target);
          }
          line.set(segment);
          line.object.material.color.setHex(prop.seen ? palette.blue : palette.red);
          line.object.visible = culling;
          stop.visible = culling && !prop.seen;
        }

        note.setText(culling ? 'Outlined: hidden, so skipped' : 'Hidden props are drawn too');
        readout('drawn', `${drawn} of ${props.length}`);
        readout('wasted', culling ? 'None' : String(hidden));
      },
      dispose() {
        skipped.dispose();
        for (const tone of tones) tone.dispose();
      },
    };
  },
};

export default definition;
