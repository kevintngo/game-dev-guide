import * as THREE from 'three';
import { addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** The floor is two squares side by side: live on the left, baked on the right. */
const SIDE = 3.6;
const LAMP = new THREE.Vector3(0, 3.4, -2.4);
const LAMP_POWER = 27;
const LAMP_ANGLE = 1.05;
const LAMP_PENUMBRA = 0.2;
/** Pillars on the baked half. The live half mirrors them. */
const PILLARS = [
  { x: 1.5, z: -0.5, width: 0.5, height: 1.6 },
  { x: 2.3, z: -1.2, width: 0.7, height: 0.9 },
] as const;
/** Four points inside each texel, so the edge of a shadow comes out soft. */
const TAPS = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] as const;

/** The stretch of the line from floor (0) to lamp (1) that is inside the current pillar. */
const span = { near: 0, far: 1 };

function clip(origin: number, direction: number, min: number, max: number): boolean {
  if (Math.abs(direction) < 1e-9) return origin >= min && origin <= max;
  const first = (min - origin) / direction;
  const second = (max - origin) / direction;
  span.near = Math.max(span.near, Math.min(first, second));
  span.far = Math.min(span.far, Math.max(first, second));
  return span.near <= span.far;
}

/** Is there a clear line from this point on the floor to the lamp? */
function clearLine(x: number, z: number): boolean {
  for (const pillar of PILLARS) {
    const half = pillar.width / 2;
    span.near = 0;
    span.far = 1;
    if (
      clip(x, LAMP.x - x, pillar.x - half, pillar.x + half) &&
      clip(0, LAMP.y, 0, pillar.height) &&
      clip(z, LAMP.z - z, pillar.z - half, pillar.z + half)
    ) {
      return false;
    }
  }
  return true;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.55, distance: 15.5, target: [0, 1.2, -0.2] },
  previewTime: 2,
  controls: [
    {
      kind: 'choice',
      id: 'size',
      label: 'Lightmap size',
      value: '128',
      options: [
        { value: '32', label: '32' },
        { value: '64', label: '64' },
        { value: '128', label: '128' },
        { value: '256', label: '256' },
      ],
    },
    { kind: 'toggle', id: 'sway', label: 'Move the lamp', value: false },
  ],
  readouts: [
    { id: 'work', label: 'Shadow work per frame' },
    { id: 'size', label: 'Lightmap size' },
    { id: 'match', label: 'Baked shadows' },
  ],

  setup({ scene, palette, lights, flag, text, readout, label }) {
    // One lamp lights the whole floor. The stage's own main light is switched off.
    lights.key.visible = false;
    lights.ambient.intensity = 0.6;
    const lamp = new THREE.Group();
    lamp.position.set(0, 0, LAMP.z);
    const light = new THREE.SpotLight(palette.white, LAMP_POWER, 0, LAMP_ANGLE, LAMP_PENUMBRA, 2);
    light.position.y = LAMP.y;
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.camera.near = 0.5;
    light.shadow.camera.far = 14;
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.02;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), new THREE.MeshBasicMaterial({ color: palette.yellow }));
    bulb.position.y = LAMP.y;
    addEdges(bulb, palette.ink, 0.6);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, LAMP.y - 0.2, 12), matte(palette.ink));
    post.position.y = (LAMP.y - 0.2) / 2;
    lamp.add(light, bulb, post);
    scene.add(lamp, light.target);
    label('Lamp', bulb, [0, -16]);

    // The lightmap: an ordinary image. Each texel holds the light that reaches one patch of floor.
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    const lightmap = new THREE.CanvasTexture(canvas);
    lightmap.colorSpace = THREE.SRGBColorSpace;
    lightmap.magFilter = THREE.NearestFilter;
    lightmap.minFilter = THREE.LinearFilter;
    lightmap.generateMipmaps = false;

    const albedo = new THREE.Color(palette.clay);
    const tone = new THREE.Color();
    const toLamp = new THREE.Vector3();
    const axis = LAMP.clone().normalize();
    // Light that reaches the floor whatever the lamp does: the sky light and the weak fill light.
    const ambient = lights.ambient.intensity + lights.fill.intensity * lights.fill.position.clone().normalize().y;

    /** The bake: for every texel, test the line to the lamp and store the light that arrives. */
    const bake = (size: number): void => {
      if (!context) return;
      canvas.width = size;
      canvas.height = size;
      const image = context.createImageData(size, size);
      for (let row = 0; row < size; row += 1) {
        for (let column = 0; column < size; column += 1) {
          let open = 0;
          for (const [u, v] of TAPS) {
            if (clearLine(((column + u) / size) * SIDE, ((row + v) / size - 0.5) * SIDE)) open += 1;
          }
          toLamp.set(LAMP.x - ((column + 0.5) / size) * SIDE, LAMP.y, LAMP.z - ((row + 0.5) / size - 0.5) * SIDE);
          const distance = toLamp.length();
          toLamp.divideScalar(distance);
          const cone = THREE.MathUtils.smoothstep(
            toLamp.dot(axis),
            Math.cos(LAMP_ANGLE),
            Math.cos(LAMP_ANGLE * (1 - LAMP_PENUMBRA)),
          );
          const direct = (LAMP_POWER * cone * toLamp.y * (open / TAPS.length)) / (distance * distance);
          tone.copy(albedo).multiplyScalar((ambient + direct) / Math.PI).convertLinearToSRGB();
          const offset = (row * size + column) * 4;
          image.data[offset] = tone.r * 255;
          image.data[offset + 1] = tone.g * 255;
          image.data[offset + 2] = tone.b * 255;
          image.data[offset + 3] = 255;
        }
      }
      context.putImageData(image, 0, 0);
      // A texture cannot change size once it is on the graphics chip, so drop the old one.
      lightmap.dispose();
      lightmap.needsUpdate = true;
    };

    const liveFloor = new THREE.Mesh(new THREE.PlaneGeometry(SIDE, SIDE), new THREE.MeshLambertMaterial({ color: palette.clay }));
    liveFloor.rotation.x = -Math.PI / 2;
    liveFloor.position.set(-SIDE / 2, 0.006, 0);
    liveFloor.receiveShadow = true;
    const bakedFloor = new THREE.Mesh(new THREE.PlaneGeometry(SIDE, SIDE), new THREE.MeshBasicMaterial({ map: lightmap }));
    bakedFloor.rotation.x = -Math.PI / 2;
    bakedFloor.position.set(SIDE / 2, 0.006, 0);
    const seam = staticLine([new THREE.Vector3(0, 0.02, -SIDE / 2), new THREE.Vector3(0, 0.02, SIDE / 2)], palette.ink, { width: 2.5 });
    scene.add(liveFloor, bakedFloor, seam);
    label('Live: shadows drawn every frame', new THREE.Vector3(-SIDE / 2, 0, SIDE / 2), [0, 34]);
    label('Baked: shadows read from an image', new THREE.Vector3(SIDE / 2, 0, SIDE / 2), [0, 34]);

    // The same pillars and the same walking block on both halves. Only the live ones cast shadows.
    const walkers: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const live = side < 0;
      PILLARS.forEach((pillar, index) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(pillar.width, pillar.height, pillar.width),
          matte(index === 0 ? palette.purple : palette.sky),
        );
        mesh.position.set(side * pillar.x, pillar.height / 2, pillar.z);
        addEdges(mesh, palette.ink, 0.5);
        scene.add(solid(mesh, live, live));
      });
      const walker = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.5), matte(palette.red));
      walker.position.set(side, 0.35, 0.7);
      addEdges(walker, palette.ink, 0.6);
      const head = new THREE.Object3D();
      head.position.y = 0.4;
      walker.add(head);
      scene.add(solid(walker, live, live));
      label(live ? 'Moving shadow' : 'No shadow', head);
      walkers.push(walker);
    }

    // The lightmap itself, stood up behind the floor it is laid on.
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: lightmap }));
    sheet.position.set(2.5, 1.95, -2.5);
    addEdges(sheet, palette.ink, 0.9, 1);
    const easel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.75, 0.12), matte(palette.stone));
    easel.position.set(2.5, 0.375, -2.5);
    scene.add(sheet, easel);
    const sheetLabel = label('The lightmap', new THREE.Vector3(2.5, 3.2, -2.5));

    let clock = 0;
    let phase = 0;
    let bakedSize = 0;

    return {
      update(dt) {
        clock += dt;
        const size = Number(text('size'));
        if (size !== bakedSize) {
          bakedSize = size;
          bake(size);
        }

        // The lamp can move, but the bake was done with it at its starting place.
        const moving = flag('sway');
        phase = moving ? phase + dt : 0;
        lamp.position.x = Math.sin(phase * 0.8);

        const travel = 0.6 + 2.5 * (0.5 - 0.5 * Math.cos(clock * 0.9));
        for (const walker of walkers) walker.position.x = Math.sign(walker.position.x) * travel;

        sheetLabel.setText(`The lightmap, ${size} × ${size}`);
        readout('work', 'Live half: every frame. Baked half: none');
        readout('size', `${size} × ${size} texels, lit once`);
        readout('match', moving ? 'Out of date: the lamp has moved' : 'Match the lamp');
      },
    };
  },
};

export default definition;
