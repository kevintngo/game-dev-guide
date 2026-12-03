import * as THREE from 'three';
import { Arrow, addEdges, circlePoints, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** Slider stops in metres, from 10 m to 10,000 km. Each is a whole number a 32-bit float holds exactly. */
const STOPS = [10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 4e6, 8e6, 1e7];
const WALK_CENTRE = new THREE.Vector3(-1.5, 0, 0);
const WALK_RADIUS = 1.1;
const GRID_LINES = 81;
const GRID_REACH = 4.8;

function distanceText(metres: number, long = false): string {
  if (metres < 1000) return `${metres} ${long ? 'metres' : 'm'}`;
  return `${(metres / 1000).toLocaleString('en')} ${long ? 'kilometres' : 'km'}`;
}

/** The gap between two neighbouring 32-bit floats near a value. */
function floatStep(value: number): number {
  return 2 ** (Math.floor(Math.log2(Math.abs(value))) - 23);
}

function stepText(step: number): string {
  if (step >= 1) return `${step} m`;
  const millimetres = step * 1000;
  return millimetres < 0.01 ? 'Under 0.01 mm' : `${Number(millimetres.toPrecision(3))} mm`;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.36, distance: 10.5, target: [0.5, 0.75, 0.3] },
  previewTime: 2.6,
  controls: [
    {
      kind: 'range',
      id: 'far',
      label: 'Distance from the origin',
      min: 0,
      max: STOPS.length - 1,
      step: 1,
      value: 17,
      format: (value) => distanceText(STOPS[value] ?? 10),
      describe: (value) => distanceText(STOPS[value] ?? 10, true),
    },
    { kind: 'toggle', id: 'floating', label: 'Floating origin', value: false },
  ],
  readouts: [
    { id: 'step', label: 'Smallest step' },
    { id: 'origin', label: 'World origin' },
  ],

  setup({ scene, palette, number, flag, readout, label }) {
    const parts: { socket: THREE.Object3D; mesh: THREE.Mesh }[] = [];

    /** Hang a block on a rig. The rig says where it should be; the block is drawn where the number can be stored. */
    const attach = (parent: THREE.Object3D, shape: THREE.BufferGeometry, color: number, x: number, y: number, z: number): THREE.Object3D => {
      const socket = new THREE.Object3D();
      socket.position.set(x, y, z);
      parent.add(socket);
      const mesh = solid(new THREE.Mesh(shape, matte(color)));
      addEdges(mesh, palette.ink, 0.5);
      scene.add(mesh);
      parts.push({ socket, mesh });
      return socket;
    };

    // The walker faces along its own +X. Arms and legs hang from pivots that swing.
    const walker = new THREE.Group();
    attach(walker, new THREE.BoxGeometry(0.32, 0.66, 0.5), palette.purple, 0, 1.05, 0);
    attach(walker, new THREE.BoxGeometry(0.32, 0.32, 0.32), palette.pink, 0.02, 1.56, 0);
    const limbs = [1, -1].flatMap((side) => {
      const shoulder = new THREE.Object3D();
      shoulder.position.set(0, 1.36, side * 0.33);
      const hip = new THREE.Object3D();
      hip.position.set(0, 0.72, side * 0.13);
      walker.add(shoulder, hip);
      attach(shoulder, new THREE.BoxGeometry(0.13, 0.62, 0.13), palette.lilac, 0, -0.3, 0);
      attach(hip, new THREE.BoxGeometry(0.17, 0.72, 0.19), palette.blue, 0, -0.36, 0);
      return [
        { pivot: shoulder, swing: -side },
        { pivot: hip, swing: side },
      ];
    });
    label('Walker', walker, [0, -104]);

    // A cart that rolls slowly, so each step shows as a small jump.
    const cart = new THREE.Group();
    attach(cart, new THREE.BoxGeometry(1.1, 0.3, 0.62), palette.clay, 0, 0.42, 0);
    attach(cart, new THREE.BoxGeometry(0.34, 0.34, 0.34), palette.neon, 0.25, 0.74, 0);
    for (const x of [-0.34, 0.34]) {
      attach(cart, new THREE.CylinderGeometry(0.2, 0.2, 0.7, 24), palette.ink, x, 0.2, 0).rotation.x = Math.PI / 2;
    }
    label('Slow cart', cart, [0, -58]);

    // Lines on the floor at every X a 32-bit float can hold. They are one unit apart and stretched to the step.
    const lines: number[] = [];
    for (let n = 0; n < GRID_LINES; n += 1) {
      const k = n % 2 === 1 ? (n + 1) / 2 : -n / 2;
      lines.push(k, 0, -2.4, k, 0, 2.5);
    }
    const gridShape = new THREE.BufferGeometry();
    gridShape.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    const grid = new THREE.LineSegments(gridShape, new THREE.LineBasicMaterial({ color: palette.inkSoft, transparent: true, opacity: 0.6 }));
    grid.position.y = 0.012;
    grid.frustumCulled = false;
    scene.add(grid);
    const gridLabel = label('Storable positions', new THREE.Vector3(1.9, 0, 2.5), [0, 26]);

    // Where the origin is: far off to the left, or under the walker's feet.
    const away = new Arrow(palette.ink, 3, 0.24);
    away.set(new THREE.Vector3(-0.9, 0.05, 2.2), new THREE.Vector3(-2.3, 0.05, 2.2));
    const awayLabel = label('', new THREE.Vector3(-1.6, 0.05, 2.2), [0, -10]);
    const originRing = staticLine(circlePoints(0.55, 48), palette.ink, { width: 2.5 });
    scene.add(away.object, originRing);
    const originLabel = label('Origin', originRing, [0, 34]);

    const point = new THREE.Vector3();
    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        const distance = STOPS[number('far')] ?? 10;
        const floating = flag('floating');
        // A floating origin re-centres the world on the player, so the stored numbers stay small.
        const offset = floating ? 0 : distance;
        const step = floatStep(floating ? 4 : distance);

        const angle = clock * 0.55;
        walker.position.set(WALK_CENTRE.x + Math.cos(angle) * WALK_RADIUS, 0, WALK_CENTRE.z + Math.sin(angle) * WALK_RADIUS);
        walker.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));
        for (const limb of limbs) limb.pivot.rotation.z = Math.sin(clock * 5) * 0.6 * limb.swing;
        cart.position.set(2.4 + Math.sin(clock * 0.2) * 0.8, 0, 0.3);

        for (const part of parts) {
          part.socket.getWorldPosition(point);
          part.socket.getWorldQuaternion(part.mesh.quaternion);
          // Keep only the X position that a 32-bit float can hold this far from the origin.
          part.mesh.position.set(Math.fround(offset + point.x) - offset, point.y, point.z);
        }

        grid.visible = step >= 0.1;
        grid.scale.x = step;
        gridShape.setDrawRange(0, Math.min(GRID_LINES, 2 * Math.floor(GRID_REACH / step) + 1) * 2);
        gridLabel.setVisible(grid.visible);

        away.object.visible = !floating;
        awayLabel.setVisible(!floating);
        awayLabel.setText(`Origin: ${distanceText(distance)}`);
        originRing.visible = floating;
        originRing.position.set(walker.position.x, 0.02, walker.position.z);
        originLabel.setVisible(floating);

        readout('step', stepText(step));
        readout('origin', floating ? 'Follows the player' : `${distanceText(distance)} away`);
      },
    };
  },
};

export default definition;
