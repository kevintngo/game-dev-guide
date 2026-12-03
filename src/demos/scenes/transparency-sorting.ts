import * as THREE from 'three';
import { addEdges, matte, solid } from '../kit/helpers.ts';
import type { Palette } from '../kit/palette.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

const SPACING = 0.8;
const PANE_WIDTH = 2.1;
const PANE_HEIGHT = 1.5;
const TURN_SPEED = 0.42;

type Pane = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

interface Platform {
  group: THREE.Group;
  /** Pane 1 has the highest local Z. Pane 3 has the lowest and stands just in front of the ball. */
  panes: Pane[];
}

function createPlatform(
  x: number,
  palette: Palette,
  label: (text: string, anchor: THREE.Object3D, offset?: readonly [number, number]) => LabelHandle,
): Platform {
  const group = new THREE.Group();
  group.position.x = x;

  const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.2, 64), matte(palette.clay));
  disc.position.y = 0.1;
  addEdges(disc, palette.ink, 0.5);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 40, 28), matte(palette.purple));
  ball.position.set(0, 0.7, -1.55);
  group.add(solid(disc), solid(ball));

  const tints = [palette.red, palette.yellow, palette.blue];
  const panes = tints.map((tint, index) => {
    const pane: Pane = new THREE.Mesh(
      new THREE.PlaneGeometry(PANE_WIDTH, PANE_HEIGHT),
      new THREE.MeshBasicMaterial({ color: tint, transparent: true, side: THREE.DoubleSide }),
    );
    pane.position.set((index - 1) * 0.55, 0.3 + PANE_HEIGHT / 2, (1 - index) * SPACING);
    addEdges(pane, palette.ink, 1, 1);
    const rail = solid(new THREE.Mesh(new THREE.BoxGeometry(PANE_WIDTH, 0.1, 0.14), matte(palette.stone)));
    rail.position.set(pane.position.x, 0.25, pane.position.z);
    const corner = new THREE.Object3D();
    corner.position.set((index - 1) * 0.6, PANE_HEIGHT / 2, 0);
    pane.add(corner);
    label(String(index + 1), corner, [0, -4]);
    group.add(pane, rail);
    return pane;
  });
  return { group, panes };
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.36, distance: 11.8, target: [0, 0.95, 0] },
  previewTime: 0.6,
  controls: [
    { kind: 'toggle', id: 'depth', label: 'Glass writes depth', value: true },
    {
      kind: 'range',
      id: 'opacity',
      label: 'Glass opacity',
      min: 20,
      max: 90,
      step: 5,
      value: 55,
      format: (value) => `${value}%`,
      describe: (value) => `${value} percent`,
    },
  ],
  readouts: [
    { id: 'fixed', label: 'Fixed order 1, 2, 3' },
    { id: 'sorted', label: 'Back to front' },
  ],

  setup({ scene, camera, palette, flag, number, readout, label }) {
    const fixed = createPlatform(-2.45, palette, label);
    const sorted = createPlatform(2.45, palette, label);
    scene.add(fixed.group, sorted.group);

    const fixedLabel = label('', new THREE.Vector3(-2.45, 2.55, 0), [0, -8]);
    label('Sorted back to front: correct', new THREE.Vector3(2.45, 2.55, 0), [0, -8]);

    const viewer = new THREE.Vector3();
    let clock = 0;

    /** The panes are parallel, so the furthest one is decided by the side the camera is on. */
    const cameraInFront = (platform: Platform): boolean => {
      platform.group.updateMatrixWorld();
      return platform.group.worldToLocal(viewer.copy(camera.position)).z > 0;
    };

    return {
      update(dt) {
        clock += dt;
        const depthWrite = flag('depth');
        const opacity = number('opacity') / 100;

        for (const platform of [fixed, sorted]) {
          platform.group.rotation.y = 0.35 + clock * TURN_SPEED;
          for (const pane of platform.panes) {
            pane.material.opacity = opacity;
            pane.material.depthWrite = depthWrite;
          }
        }

        // Left: always pane 1, then 2, then 3, whatever the view.
        fixed.panes.forEach((pane, index) => {
          pane.renderOrder = index + 1;
        });
        // Right: the furthest pane first. Seen from the front that is pane 3.
        const front = cameraInFront(sorted);
        sorted.panes.forEach((pane, index) => {
          pane.renderOrder = front ? 3 - index : index + 1;
        });

        // The fixed order is only right while pane 1 happens to be the furthest.
        const fixedIsRight = !cameraInFront(fixed);
        const fault = depthWrite ? 'near glass hides far glass' : 'colours mix in the wrong order';
        // The label stays short. The readout says what exactly went wrong.
        fixedLabel.setText(fixedIsRight ? 'Fixed order: correct by luck' : 'Fixed order: wrong');
        readout('fixed', fixedIsRight ? 'Correct, by luck' : `Wrong: ${fault}`);
        readout('sorted', `${front ? '3, 2, 1' : '1, 2, 3'}: correct`);
      },
    };
  },
};

export default definition;
