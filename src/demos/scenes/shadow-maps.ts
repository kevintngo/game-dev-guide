import * as THREE from 'three';
import { addEdges, disposeObject, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const LAMP_DISTANCE = 7.5;
const NEAR = 2;
const FAR = 13;

const definition: DemoDefinition = {
  camera: { azimuth: 0.7, elevation: 0.6, distance: 21, target: [0, 1.3, 0] },
  previewTime: 1,
  controls: [
    {
      kind: 'choice',
      id: 'resolution',
      label: 'Shadow map size',
      value: '256',
      options: [
        { value: '64', label: '64' },
        { value: '256', label: '256' },
        { value: '1024', label: '1024' },
        { value: '4096', label: '4096' },
      ],
    },
    {
      kind: 'range',
      id: 'area',
      label: 'Area covered',
      min: 8,
      max: 40,
      step: 1,
      value: 12,
      format: (value) => `${value} m`,
      describe: (value) => `${value} metres wide`,
    },
    { kind: 'toggle', id: 'turn', label: 'Move the lamp', value: true },
  ],
  readouts: [{ id: 'texel', label: 'One shadow pixel covers' }],

  setup({ scene, renderer, palette, lights, number, text, flag, readout, label }) {
    // Hard-edged lookups, so every pixel of the shadow map can be seen.
    renderer.shadowMap.type = THREE.BasicShadowMap;
    lights.key.shadow.normalBias = 0.05;
    lights.ambient.intensity = 1.5;

    const floor = new THREE.Mesh(new THREE.CircleGeometry(6.2, 72), matte(palette.clay));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.004;
    floor.receiveShadow = true;
    scene.add(floor);

    const props: THREE.Mesh[] = [];
    const tower = new THREE.Mesh(new THREE.BoxGeometry(1, 2.6, 1), matte(palette.purple));
    tower.position.set(-1.6, 1.3, -0.8);
    addEdges(tower, palette.ink, 0.5);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.8, 48, 32), matte(palette.sky));
    ball.position.set(1.2, 0.8, 1.1);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.2, 20, 56), matte(palette.neon));
    arch.position.set(1.9, 1.1, -1.9);
    arch.rotation.y = 0.7;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.6, 6), matte(palette.red, { flatShading: true }));
    cone.position.set(-0.9, 0.8, 2);
    props.push(tower, ball, arch, cone);
    scene.add(...props.map((prop) => solid(prop)));

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), new THREE.MeshBasicMaterial({ color: palette.yellow }));
    addEdges(lamp, palette.ink, 0.6);
    scene.add(lamp);
    label('Lamp', lamp, [0, -20]);

    // The dotted box: the volume the lamp's depth picture covers.
    const volume = new THREE.Group();
    scene.add(volume);

    const buildVolume = (half: number): void => {
      disposeObject(volume);
      volume.clear();
      const corner = (x: number, y: number, z: number) => new THREE.Vector3(x * half, y * half, z);
      const style = { width: 2.2, dotted: true } as const;
      // A plain object looks along its own +Z axis, so the box runs that way from the lamp.
      for (const depth of [NEAR, FAR]) {
        volume.add(
          staticLine(
            [corner(-1, -1, depth), corner(1, -1, depth), corner(1, 1, depth), corner(-1, 1, depth), corner(-1, -1, depth)],
            palette.ink,
            style,
          ),
        );
      }
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        volume.add(staticLine([corner(x, y, NEAR), corner(x, y, FAR)], palette.ink, style));
      }
    };

    const shadow = lights.key.shadow;
    const camera = shadow.camera as THREE.OrthographicCamera;
    camera.near = NEAR;
    camera.far = FAR;
    let builtSize = 0;
    let builtArea = 0;
    let angle = 0.9;

    return {
      update(dt) {
        if (flag('turn')) angle += dt * 0.22;

        const size = Number(text('resolution'));
        const area = number('area');
        if (size !== builtSize) {
          builtSize = size;
          shadow.mapSize.set(size, size);
          // The depth texture is created lazily, so dropping it rebuilds it at the new size.
          shadow.map?.dispose();
          shadow.map = null;
        }
        if (area !== builtArea) {
          builtArea = area;
          const half = area / 2;
          camera.left = -half;
          camera.right = half;
          camera.top = half;
          camera.bottom = -half;
          camera.updateProjectionMatrix();
          buildVolume(half);
        }

        lamp.position.set(Math.cos(angle) * 7.5, 7, Math.sin(angle) * 7.5).setLength(LAMP_DISTANCE);
        lights.key.position.copy(lamp.position);
        lights.key.target.position.set(0, 0, 0);
        volume.position.copy(lamp.position);
        volume.lookAt(0, 0, 0);

        const centimetres = (area / size) * 100;
        readout('texel', centimetres >= 10 ? `${centimetres.toFixed(0)} cm` : `${centimetres.toFixed(1)} cm`);
      },
    };
  },
};

export default definition;
