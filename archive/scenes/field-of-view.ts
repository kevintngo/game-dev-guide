import * as THREE from 'three';
import { Polyline, addEdges, createCameraModel, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const ASPECT = 16 / 9;
const EYE_X = -4.2;
const EYE_Y = 0.8;
/** Seconds for one trip of the two moving blocks. */
const LOOP = 10;

/** Fixed shapes: distance in front of the camera, distance to its right, kind of shape. */
const SPOTS: readonly (readonly [number, number, number])[] = [
  [2.4, -1.0, 0],
  [1.5, 1.7, 1],
  [3.2, 1.25, 2],
  [3.2, -3.0, 3],
  [5.3, -1.6, 1],
  [5.5, 2.3, 0],
  [7.2, 1.1, 2],
];

/** The corners of a rectangle in drawing order, ending where it started. */
const CORNERS = [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]] as const;

interface Shape {
  mesh: THREE.Mesh;
  paint: THREE.Material;
  box: THREE.Box3;
  inView: boolean;
}

function shapeGeometry(kind: number): THREE.BufferGeometry {
  if (kind === 0) return new THREE.BoxGeometry(0.7, 1.2, 0.7).translate(0, 0.6, 0);
  if (kind === 1) return new THREE.CylinderGeometry(0.36, 0.36, 1.4, 24).translate(0, 0.7, 0);
  if (kind === 2) return new THREE.ConeGeometry(0.5, 1.4, 4).translate(0, 0.7, 0);
  if (kind === 3) return new THREE.IcosahedronGeometry(0.6, 0).translate(0, 0.58, 0);
  return new THREE.BoxGeometry(0.55, 1.2, 0.55).translate(0, 0.6, 0);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.4, elevation: 0.5, distance: 17.5, target: [-0.2, 0.9, 0.3] },
  previewTime: 2,
  controls: [
    {
      kind: 'range',
      id: 'fov',
      label: 'Field of view',
      min: 30,
      max: 110,
      step: 1,
      value: 60,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees from side to side`,
    },
    {
      kind: 'range',
      id: 'near',
      label: 'Near plane',
      min: 0.3,
      max: 3,
      step: 0.1,
      value: 0.8,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
    {
      kind: 'range',
      id: 'far',
      label: 'Far plane',
      min: 3.5,
      max: 8.5,
      step: 0.5,
      value: 6,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'count', label: 'In view' },
    { id: 'width', label: 'Width seen at 5 m' },
  ],

  setup({ scene, renderer, palette, number, readout, label }) {
    const hollow = new THREE.MeshBasicMaterial({ visible: false });
    const tones = [palette.purple, palette.sky, palette.neon, palette.lilac, palette.blue, palette.yellow, palette.pink];

    const addShape = (kind: number, tone: number, depth: number, side: number): Shape => {
      const paint = matte(tone, { flatShading: kind === 2 || kind === 3 });
      const mesh = solid(new THREE.Mesh(shapeGeometry(kind), paint));
      mesh.position.set(EYE_X + depth, 0, side);
      addEdges(mesh, palette.ink, 0.7);
      scene.add(mesh);
      return { mesh, paint, box: new THREE.Box3().setFromObject(mesh), inView: true };
    };
    const shapes = SPOTS.map(([depth, side, kind], index) => addShape(kind, tones[index] ?? palette.purple, depth, side));

    // Two red blocks walk in and out of the view: one along it, one across it.
    const movers = [addShape(4, palette.red, 0, 0), addShape(4, palette.red, 0, 0)] as const;
    const moverBox = new THREE.Box3().setFromObject(movers[0].mesh).translate(new THREE.Vector3(-EYE_X, 0, 0));
    shapes.push(...movers);

    // The camera prop. Its lens tip sits where the real projection starts.
    const rig = new THREE.Group();
    rig.position.set(EYE_X, EYE_Y, 0);
    rig.rotation.y = -Math.PI / 2;
    const model = createCameraModel(palette.ink, palette.cyan);
    model.scale.setScalar(1.15);
    model.position.z = 0.75;
    const eye = new THREE.PerspectiveCamera(40, ASPECT, 0.8, 6);
    const volume = new THREE.Group();
    rig.add(model, eye, volume);
    const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, EYE_Y - 0.24, 12), matte(palette.ink)));
    post.position.set(EYE_X - 0.75, (EYE_Y - 0.24) / 2, 0);
    scene.add(rig, post);
    rig.updateMatrixWorld(true);
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    label('Camera', model, [-24, -30]);

    // The view volume: a near rectangle, a far rectangle and the four edges between.
    const corners = (): THREE.Vector3[] => Array.from({ length: 5 }, () => new THREE.Vector3());
    const nearCorners = corners();
    const farCorners = corners();
    const nearLoop = new Polyline(5, palette.ink, { width: 2.5 });
    const farLoop = new Polyline(5, palette.ink, { width: 2.5 });
    const edges = [0, 1, 2, 3].map((index) => ({
      line: new Polyline(2, palette.ink, { width: 1.8, opacity: 0.6 }),
      points: [nearCorners[index]!, farCorners[index]!],
    }));
    const tint = new THREE.MeshBasicMaterial({
      color: palette.sky,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const nearFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tint);
    const farFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), tint);
    const nearTag = new THREE.Object3D();
    const farTag = new THREE.Object3D();
    volume.add(nearLoop.object, farLoop.object, nearFill, farFill, nearTag, farTag, ...edges.map((edge) => edge.line.object));
    label('Near plane', nearTag, [0, -6]);
    label('Far plane', farTag, [0, -6]);

    const placeRectangle = (points: THREE.Vector3[], fill: THREE.Mesh, tag: THREE.Object3D, tan: number, depth: number): void => {
      const halfWidth = tan * depth;
      const halfHeight = halfWidth / ASPECT;
      for (let i = 0; i < points.length; i += 1) {
        const sign = CORNERS[i] ?? CORNERS[0];
        points[i]?.set(sign[0] * halfWidth, sign[1] * halfHeight, -depth);
      }
      fill.position.z = -depth;
      fill.scale.set(halfWidth * 2, halfHeight * 2, 1);
      tag.position.set(0, Math.min(halfHeight, 3.5 - EYE_Y), -depth);
    };

    // The monitor shows the picture the camera prop takes.
    const picture = new THREE.WebGLRenderTarget(512, 288, { samples: 4 });
    const backdrop = new THREE.Color(palette.stone);
    const monitor = new THREE.Group();
    monitor.position.set(-3.5, 0, -3);
    monitor.rotation.y = 0.2;
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2, 0.12), matte(palette.ink));
    bezel.position.y = 2.9;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshBasicMaterial({ map: picture.texture }));
    screen.position.set(0, 2.9, 0.07);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 12), matte(palette.ink));
    stand.position.y = 0.95;
    const monitorTag = new THREE.Object3D();
    monitorTag.position.y = 3.9;
    monitor.add(solid(bezel), screen, solid(stand), monitorTag);
    scene.add(monitor);
    label('What the camera sees', monitorTag, [0, -6]);

    const hidden = [model, post, volume, monitor];
    const frustum = new THREE.Frustum();
    const matrix = new THREE.Matrix4();
    let clock = 0;

    const paintShape = (shape: Shape, filled: boolean): void => {
      shape.mesh.material = filled ? shape.paint : hollow;
      shape.mesh.castShadow = filled;
    };

    return {
      update(dt) {
        clock += dt;
        const turn = (clock / LOOP) * Math.PI * 2;
        movers[0].mesh.position.set(EYE_X + 4.25 + 3.75 * Math.cos(turn), 0, 0);
        movers[1].mesh.position.set(EYE_X + 4.3, 0, 3.4 * Math.sin(turn));
        for (const mover of movers) mover.box.copy(moverBox).translate(mover.mesh.position);

        // The control is the angle from side to side. The lens itself stores the angle from top to bottom.
        const near = number('near');
        const far = number('far');
        const tan = Math.tan(THREE.MathUtils.degToRad(number('fov')) / 2);
        eye.fov = THREE.MathUtils.radToDeg(2 * Math.atan(tan / ASPECT));
        eye.near = near;
        eye.far = far;
        eye.updateProjectionMatrix();
        placeRectangle(nearCorners, nearFill, nearTag, tan, near);
        placeRectangle(farCorners, farFill, farTag, tan, far);
        nearLoop.set(nearCorners);
        farLoop.set(farCorners);
        for (const edge of edges) edge.line.set(edge.points);

        frustum.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
        let count = 0;
        for (const shape of shapes) {
          shape.inView = frustum.intersectsBox(shape.box);
          if (shape.inView) count += 1;
        }

        // Take the camera's picture: every shape solid, and none of the helpers.
        for (const shape of shapes) paintShape(shape, true);
        for (const item of hidden) item.visible = false;
        const background = scene.background;
        const previous = renderer.getRenderTarget();
        scene.background = backdrop;
        renderer.setRenderTarget(picture);
        renderer.render(scene, eye);
        renderer.setRenderTarget(previous);
        scene.background = background;
        for (const item of hidden) item.visible = true;

        // On the stage, shapes outside the volume are outlines only.
        for (const shape of shapes) paintShape(shape, shape.inView);
        readout('count', `${count} of ${shapes.length}`);
        readout('width', `${(10 * tan).toFixed(1)} m`);
      },
      dispose() {
        picture.dispose();
        hollow.dispose();
        for (const shape of shapes) shape.paint.dispose();
      },
    };
  },
};

export default definition;
