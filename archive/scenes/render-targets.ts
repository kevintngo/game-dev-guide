import * as THREE from 'three';
import { addEdges, createCameraModel, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const ASPECT = 1.6;
/** Where the second camera sits and what it looks at. */
const EYE = new THREE.Vector3(0.8, 3.1, 2.4);
const SUBJECT = new THREE.Vector3(-2.9, 0.5, -0.2);
const ORBIT = 1.6;

const definition: DemoDefinition = {
  camera: { azimuth: 0.28, elevation: 0.48, distance: 16, target: [0.9, 1.2, 0] },
  previewTime: 2,
  controls: [
    {
      kind: 'range',
      id: 'resolution',
      label: 'Resolution',
      min: 32,
      max: 512,
      step: 32,
      value: 64,
      format: (value) => `${value} px`,
      describe: (value) => `${value} pixels wide`,
    },
    {
      kind: 'choice',
      id: 'refresh',
      label: 'Refresh',
      value: 'every',
      options: [
        { value: 'every', label: 'Every frame' },
        { value: 'tenth', label: 'Every tenth frame' },
      ],
    },
  ],
  readouts: [
    { id: 'pixels', label: 'Pixels drawn into the target' },
    { id: 'draws', label: 'Extra draw calls per frame' },
  ],

  setup({ scene, renderer, palette, number, text, readout, label }) {
    // The ground dots have a fixed size in pixels, so they would swamp a small picture.
    const dots = scene.children.find((child) => child instanceof THREE.Points);

    // A few moving shapes for the second camera to watch.
    const box = solid(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), matte(palette.purple)));
    box.position.copy(SUBJECT);
    addEdges(box, palette.ink, 0.6);
    const ball = solid(new THREE.Mesh(new THREE.SphereGeometry(0.45, 40, 24), matte(palette.red)));
    const hopper = solid(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 6), matte(palette.neon, { flatShading: true })));
    scene.add(box, ball, hopper);

    // The second camera: a prop on a pole, and the real camera that draws its picture.
    const pole = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, EYE.y - 0.3, 12), matte(palette.ink)));
    pole.position.set(EYE.x, (EYE.y - 0.3) / 2, EYE.z);
    const prop = new THREE.Group();
    const model = createCameraModel(palette.ink, palette.cyan);
    model.rotation.y = Math.PI;
    model.scale.setScalar(1.3);
    prop.add(model);
    prop.position.copy(EYE);
    prop.lookAt(SUBJECT);
    const sight = staticLine([EYE, SUBJECT], palette.inkSoft, { width: 2, dotted: true });
    scene.add(pole, prop, sight);
    label('Second camera', prop, [0, -30]);

    const spy = new THREE.PerspectiveCamera(46, ASPECT, 0.3, 40);
    spy.position.copy(EYE);
    spy.lookAt(SUBJECT);
    const backdrop = new THREE.Color(palette.stone);

    // The render target: a texture the second camera draws into. Nearest filtering keeps its pixels square.
    const target = new THREE.WebGLRenderTarget(64, 40, {
      type: THREE.HalfFloatType,
      magFilter: THREE.NearestFilter,
      minFilter: THREE.NearestFilter,
    });
    const picture = new THREE.MeshBasicMaterial({ map: target.texture });

    // Two uses of the same texture: a monitor and the faces of a turning box.
    const frame = solid(new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.65, 0.2), matte(palette.ink)));
    frame.position.set(3.6, 2, -0.9);
    addEdges(frame, palette.ink, 0.6);
    const stand = solid(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.7, 0.3), matte(palette.stone)));
    stand.position.set(3.6, 0.35, -0.9);
    const monitor = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.8 / ASPECT), picture);
    monitor.position.set(3.6, 2, -0.79);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), picture);
    crate.position.set(3.2, 0.75, 2.1);
    addEdges(crate, palette.ink, 0.8);
    scene.add(frame, stand, monitor, crate);
    label('Its picture, used as a texture', new THREE.Vector3(3.6, 3.35, -0.9));
    label('Same texture on a box', new THREE.Vector3(3.2, 0, 2.9), [0, 30]);

    // Things the second camera must not draw: itself, its sight line and anything that shows its own picture.
    const hidden = [prop, sight, monitor, crate, ...(dots ? [dots] : [])];
    let clock = 0;
    let frames = 0;
    let stale = true;
    let calls = 0;

    const capture = (): void => {
      const previousTarget = renderer.getRenderTarget();
      const previousBackground = scene.background;
      for (const object of hidden) object.visible = false;
      scene.background = backdrop;
      renderer.setRenderTarget(target);
      renderer.render(scene, spy);
      calls = renderer.info.render.calls;
      renderer.setRenderTarget(previousTarget);
      scene.background = previousBackground;
      for (const object of hidden) object.visible = true;
    };

    return {
      update(dt) {
        clock += dt;
        if (dt > 0) frames += 1;

        const angle = clock * 1.1;
        box.rotation.y = clock * 0.8;
        ball.position.set(SUBJECT.x + Math.cos(angle) * ORBIT, 0.45, SUBJECT.z + Math.sin(angle) * ORBIT);
        hopper.position.set(
          SUBJECT.x - Math.cos(angle) * ORBIT,
          0.45 + Math.abs(Math.sin(clock * 3)) * 0.7,
          SUBJECT.z - Math.sin(angle) * ORBIT,
        );
        crate.rotation.y = clock * 0.5;

        const width = number('resolution');
        const height = Math.round(width / ASPECT);
        if (target.width !== width) {
          target.setSize(width, height);
          stale = true;
        }
        const tenth = text('refresh') === 'tenth';
        if (stale || !tenth || (dt > 0 && frames % 10 === 0)) {
          capture();
          stale = false;
        }

        readout('pixels', `${width} × ${height} = ${(width * height).toLocaleString('en')}`);
        readout('draws', tenth ? `${(calls / 10).toFixed(1)}, as ${calls} on every tenth frame` : `${calls}`);
      },
      dispose() {
        target.dispose();
      },
    };
  },
};

export default definition;
