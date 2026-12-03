import * as THREE from 'three';
import { addEdges, matte } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** A small shadow map, so that each of its pixels is large enough to see. */
const MAP_SIZE = 256;
/** Width of the square area that the shadow map covers, in metres. */
const AREA = 14;
const LIGHT_DISTANCE = 14;
/** A low light: about 27 degrees above the ground. */
const LIGHT_ELEVATION = 0.47;
/** Bias in centimetres. Below the first value the stripes show, above the second the shadows come loose. */
const CLEAN_FROM = 7;
const CLEAN_TO = 16;

type Shape = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.6, distance: 14.2, target: [0, 0.4, 0] },
  previewTime: 1,
  ground: false,
  controls: [
    {
      kind: 'range',
      id: 'bias',
      label: 'Shadow bias, right side',
      min: 0,
      max: 60,
      step: 1,
      value: 10,
      format: (value) => `${value} cm`,
      describe: (value) => `${value} centimetres`,
    },
  ],
  readouts: [
    { id: 'result', label: 'Result on the right' },
    { id: 'texel', label: 'One shadow pixel covers' },
  ],

  setup({ scene, renderer, palette, lights, number, readout, label }) {
    // Hard-edged lookups with no bias at all: every stripe is the real error of the shadow map.
    renderer.shadowMap.type = THREE.BasicShadowMap;
    const shadow = lights.key.shadow;
    shadow.bias = 0;
    shadow.normalBias = 0;
    shadow.mapSize.set(MAP_SIZE, MAP_SIZE);
    shadow.camera.left = -AREA / 2;
    shadow.camera.right = AREA / 2;
    shadow.camera.top = AREA / 2;
    shadow.camera.bottom = -AREA / 2;
    shadow.camera.near = 1;
    shadow.camera.far = 30;
    shadow.camera.updateProjectionMatrix();
    lights.key.target.position.set(0, 0, 0);

    /**
     * One light has one bias, so the demo applies it per object instead: while
     * the shadow map is drawn, an object is pushed away from the light by
     * `push`. That is what a depth bias does, written in metres.
     */
    const buildIsland = (x: number, push: THREE.Matrix4 | null): void => {
      const floor: Shape = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.3, 72), matte(palette.clay));
      floor.position.set(0, -0.15, 0);
      const wall: Shape = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 1.7), matte(palette.purple));
      wall.position.set(1.1, 0.6, 0.4);
      wall.rotation.y = 0.5;
      addEdges(wall, palette.ink, 0.5);
      const post: Shape = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 20), matte(palette.red));
      post.position.set(-0.3, 0.75, 1.5);
      const ball: Shape = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), matte(palette.sky));
      ball.position.set(0, 0.55, -0.9);
      const block: Shape = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), matte(palette.neon));
      block.position.set(1.5, 0.3, -1.2);
      addEdges(block, palette.ink, 0.5);

      const island = new THREE.Group();
      island.position.x = x;
      for (const shape of [floor, wall, post, ball, block]) {
        shape.castShadow = true;
        shape.receiveShadow = true;
        // Draw front faces into the shadow map, as most engines do. Back faces would hide the problem.
        shape.material.shadowSide = THREE.FrontSide;
        if (push) shape.onBeforeShadow = () => void shape.modelViewMatrix.premultiply(push);
        island.add(shape);
      }
      scene.add(island);
    };

    const push = new THREE.Matrix4();
    buildIsland(-2.9, null);
    buildIsland(2.9, push);

    label('No bias: stripes', new THREE.Vector3(-2.9, 2, 0), [0, -8]);
    const rightLabel = label('', new THREE.Vector3(2.9, 2, 0), [0, -8]);

    let clock = 0;

    return {
      update(dt) {
        // The light sways a little, so the stripes crawl.
        clock += dt;
        const turn = 0.95 + Math.sin(clock * 0.45) * 0.14;
        const flat = Math.cos(LIGHT_ELEVATION) * LIGHT_DISTANCE;
        lights.key.position.set(Math.sin(turn) * flat, Math.sin(LIGHT_ELEVATION) * LIGHT_DISTANCE, Math.cos(turn) * flat);

        const bias = number('bias');
        // The shadow camera looks down its own -Z axis, so this moves an object away from the light.
        push.makeTranslation(0, 0, -bias / 100);

        const result = bias < CLEAN_FROM ? 'Stripes' : bias <= CLEAN_TO ? 'Clean' : 'Detached shadows';
        rightLabel.setText(`Bias ${bias} cm: ${result.toLowerCase()}`);
        readout('result', result);
        readout('texel', `${((AREA / MAP_SIZE) * 100).toFixed(1)} cm`);
      },
    };
  },
};

export default definition;
