import * as THREE from 'three';
import { addEdges, createCameraModel, matte, smoothstep, solid } from '../kit/helpers.ts';
import type { Palette } from '../kit/palette.ts';
import type { DemoDefinition } from '../kit/types.ts';

const HALF = 2.2;
const WALL_HEIGHT = 3.3;
/** The middle of the little world, and how far the camera walks either side of it. */
const HOME = -1.7;
const WALK = 1.2;
const EYE_HEIGHT = 0.8;
const WALK_TIME = 5;
const TURN_TIME = 1.8;

const css = (color: THREE.Color): string => `#${color.getHexString()}`;

/** Paint the four walls side by side as one strip: flat sky, a sun, clouds and two rows of hills. */
function paintSky(palette: Palette, grass: THREE.Color): THREE.CanvasTexture {
  const width = 2048;
  const height = 384;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context) {
    const disc = (x: number, y: number, radius: number): void => {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.fill();
    };
    context.fillStyle = css(new THREE.Color(palette.sky));
    context.fillRect(0, 0, width, height);
    // The sun sits in the middle of the wall the camera first walks towards.
    context.fillStyle = css(new THREE.Color(palette.yellow));
    disc(width * 0.375, height * 0.3, 46);
    context.fillStyle = css(new THREE.Color(palette.white));
    for (const [u, v] of [[0.09, 0.2], [0.3, 0.14], [0.44, 0.36], [0.62, 0.18], [0.87, 0.28]] as const) {
      disc(u * width - 30, v * height + 8, 20);
      disc(u * width, v * height, 28);
      disc(u * width + 34, v * height + 10, 18);
    }
    // The horizon is at the camera's eye height. The strip joins up with itself at both ends.
    const horizon = height * (1 - EYE_HEIGHT / WALL_HEIGHT);
    const ridge = (fill: THREE.Color, base: number, rise: number, waves: number): void => {
      context.fillStyle = css(fill);
      context.beginPath();
      context.moveTo(0, height);
      for (let x = 0; x <= width; x += 8) {
        const turn = (x / width) * Math.PI * 2;
        context.lineTo(x, base - rise * (0.5 + 0.35 * Math.sin(turn * waves) + 0.15 * Math.sin(turn * (waves * 2 + 1) + 1.3)));
      }
      context.lineTo(width, height);
      context.fill();
    };
    ridge(new THREE.Color(palette.green), horizon - 8, 70, 5);
    ridge(grass, horizon + 2, 26, 8);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.32, elevation: 0.52, distance: 16.5, target: [0.3, 0.9, 0] },
  previewTime: 3.2,
  controls: [{ kind: 'toggle', id: 'follow', label: 'Box follows the camera', value: true }],
  readouts: [
    { id: 'gap', label: 'Camera to the nearest wall' },
    { id: 'sky', label: 'The painted sky' },
  ],

  setup({ scene, renderer, palette, flag, readout, label }) {
    const grass = new THREE.Color(palette.green).lerp(new THREE.Color(palette.neon), 0.4);

    // The sky box: four painted walls and a lid, all facing inwards. Seen from outside,
    // the near faces point away from the viewer and are not drawn, so the inside shows.
    const box = new THREE.Group();
    const sky = new THREE.MeshBasicMaterial({ map: paintSky(palette, grass) });
    for (let k = 0; k < 4; k += 1) {
      const geometry = new THREE.PlaneGeometry(HALF * 2, WALL_HEIGHT);
      const uv = geometry.getAttribute('uv');
      const slot = (4 - k) % 4;
      for (let i = 0; i < uv.count; i += 1) uv.setX(i, (slot + uv.getX(i)) / 4);
      const wall = new THREE.Mesh(geometry, sky);
      const angle = (k * Math.PI) / 2;
      wall.position.set(Math.sin(angle) * HALF, WALL_HEIGHT / 2, Math.cos(angle) * HALF);
      wall.rotation.y = angle + Math.PI;
      box.add(wall);
    }
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, HALF * 2), new THREE.MeshBasicMaterial({ color: palette.sky }));
    lid.position.y = WALL_HEIGHT;
    lid.rotation.x = Math.PI / 2;
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(HALF * 2, WALL_HEIGHT, HALF * 2)),
      new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.55 }),
    );
    outline.position.y = WALL_HEIGHT / 2;
    const corner = new THREE.Object3D();
    corner.position.set(0, WALL_HEIGHT, -HALF);
    box.add(lid, outline, corner);
    scene.add(box);
    const boxLabel = label('Box follows the camera', corner, [0, -8]);

    // The little world. It never moves.
    const ground = new THREE.Mesh(new THREE.BoxGeometry((HALF + WALK) * 2 + 0.3, 0.04, HALF * 2 + 0.3), matte(grass.getHex()));
    ground.position.set(HOME, 0.02, 0);
    scene.add(solid(ground, false));
    for (const [x, z] of [[-0.5, -0.9], [0.6, -0.75]] as const) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.4, 8), matte(palette.bronze));
      trunk.position.y = 0.2;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 7), matte(palette.green, { flatShading: true }));
      crown.position.y = 0.8;
      tree.add(trunk, crown);
      tree.position.set(HOME + x, 0.04, z);
      scene.add(solid(tree));
    }
    const rock = solid(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.4), matte(palette.stone)));
    rock.position.set(HOME + 0.2, 0.21, 0.85);
    rock.rotation.y = 0.4;
    addEdges(rock, palette.ink, 0.5);
    const marker = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 16), matte(palette.red)));
    marker.position.set(HOME - 0.6, 0.44, 0.75);
    scene.add(rock, marker);

    // The walking camera: a prop for the reader, and a real camera that draws what it sees.
    const walker = new THREE.Group();
    const model = createCameraModel(palette.ink, palette.cyan);
    model.position.y = EYE_HEIGHT;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, EYE_HEIGHT - 0.2, 10), matte(palette.ink));
    leg.position.y = (EYE_HEIGHT - 0.2) / 2 + 0.04;
    walker.add(model, solid(leg));
    scene.add(walker);
    label('Camera', model, [0, -26]);

    const eye = new THREE.PerspectiveCamera(58, 1.6, 0.05, 30);
    const target = new THREE.WebGLRenderTarget(640, 400, { type: THREE.HalfFloatType, samples: 4 });
    const frame = solid(new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.15, 0.2), matte(palette.ink)));
    frame.position.set(4, 1.9, -0.6);
    addEdges(frame, palette.ink, 0.6);
    const stand = solid(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.85, 0.3), matte(palette.stone)));
    stand.position.set(4, 0.425, -0.6);
    const monitor = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.875), new THREE.MeshBasicMaterial({ map: target.texture }));
    monitor.position.set(4, 1.9, -0.49);
    scene.add(frame, stand, monitor);
    label('What the camera sees', new THREE.Vector3(4, 3, -0.6));

    const hidden = [walker, outline, monitor];
    const cycle = (WALK_TIME + TURN_TIME) * 2;
    let clock = 0;

    return {
      update(dt) {
        clock = (clock + dt) % cycle;
        // Walk towards the sun, turn round, walk back, turn round again.
        const returning = clock >= cycle / 2;
        const local = returning ? clock - cycle / 2 : clock;
        const stride = smoothstep(local / WALK_TIME);
        const turn = smoothstep((local - WALK_TIME) / TURN_TIME);
        const yaw = Math.PI / 2 + (returning ? Math.PI : 0) + Math.PI * turn + 0.3 * Math.sin(stride * Math.PI * 2);
        walker.position.x = HOME + (returning ? -1 : 1) * WALK * (1 - 2 * stride);
        walker.rotation.y = yaw;

        // The whole trick: the box copies the camera's position, but never its rotation.
        const follow = flag('follow');
        box.position.x = follow ? walker.position.x : HOME;

        eye.position.set(walker.position.x, EYE_HEIGHT, 0);
        eye.rotation.set(0, yaw, 0);
        const previous = renderer.getRenderTarget();
        for (const object of hidden) object.visible = false;
        renderer.setRenderTarget(target);
        renderer.render(scene, eye);
        renderer.setRenderTarget(previous);
        for (const object of hidden) object.visible = true;

        const gap = HALF - Math.abs(walker.position.x - box.position.x);
        boxLabel.setText(follow ? 'Box follows the camera' : 'Box stays where it is');
        readout('gap', follow ? `${gap.toFixed(2)} m, never changes` : `${gap.toFixed(2)} m`);
        readout('sky', follow ? 'Stays far away' : 'Grows and shrinks like a wall');
      },
      dispose() {
        target.dispose();
      },
    };
  },
};

export default definition;
