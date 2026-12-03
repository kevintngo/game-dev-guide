import * as THREE from 'three';
import { addEdges, clamp, matte, smoothstep, solid } from '../kit/helpers.ts';
import { createNoise2D, createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** Seconds between hits. The light and the heavy block take turns. */
const SLOT = 2;
const GRAVITY = 22;
/** Trauma lost per second. */
const DECAY = 1;
const BUTTON_TRAUMA = 0.5;
/** How fast the smooth shake wanders, in noise steps per second. */
const NOISE_SPEED = 13;
/** Roll in radians for each metre of maximum offset. */
const ROLL = 0.22;
const BAR_HEIGHT = 3;
/** The point the world turns around when it rolls: the middle of the view. */
const PIVOT = new THREE.Vector3(0.3, 1.3, 0);

interface Dropper {
  mesh: THREE.Mesh;
  size: number;
  height: number;
  trauma: number;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.46, distance: 13.5, target: [0.3, 1.3, 0] },
  previewTime: 4.13,
  ground: false,
  controls: [
    {
      kind: 'choice',
      id: 'curve',
      label: 'Shake curve',
      value: 'smooth',
      options: [
        { value: 'smooth', label: 'Trauma squared, smooth noise' },
        { value: 'raw', label: 'Raw trauma, new random offset each frame' },
      ],
    },
    {
      kind: 'range',
      id: 'reach',
      label: 'Maximum offset',
      min: 0,
      max: 0.6,
      step: 0.02,
      value: 0.3,
      format: (value) => `${value.toFixed(2)} m`,
      describe: (value) => `${value.toFixed(2)} metres`,
    },
    { kind: 'action', id: 'hit', label: 'Hit now' },
  ],
  readouts: [
    { id: 'trauma', label: 'Trauma' },
    { id: 'shake', label: 'Shake strength' },
  ],

  setup({ scene, camera, renderer, palette, number, text, readout, label }) {
    // Everything that should shake lives in `world`. The stage camera cannot move, so the world moves instead.
    const shaker = new THREE.Group();
    const world = new THREE.Group();
    world.position.copy(PIVOT).negate();
    shaker.add(world);
    scene.add(shaker);

    const floor = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 4.6), matte(palette.clay));
    floor.position.set(-1.1, -0.15, 0);
    addEdges(floor, palette.ink, 0.5);
    const dotPositions: number[] = [];
    for (let x = -4; x <= 2; x += 1) {
      for (let z = -2; z <= 2; z += 1) dotPositions.push(x, 0.004, z);
    }
    const dotGeometry = new THREE.BufferGeometry();
    dotGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dotPositions, 3));
    const dots = new THREE.Points(
      dotGeometry,
      new THREE.PointsMaterial({ color: palette.inkSoft, size: 2 * renderer.getPixelRatio(), sizeAttenuation: false }),
    );

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 28), matte(palette.neon));
    pillar.position.set(-4.2, 0.75, -1.9);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), matte(palette.stone));
    crate.position.set(1.6, 0.4, -1.5);
    crate.rotation.y = 0.4;
    addEdges(crate, palette.ink, 0.5);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.3), matte(palette.pink));
    wall.position.set(1.3, 0.25, 1.6);
    addEdges(wall, palette.ink, 0.5);
    world.add(solid(floor, false), dots, solid(pillar), solid(crate), solid(wall));

    const createDropper = (size: number, x: number, color: number, height: number, trauma: number): Dropper => {
      const mesh = solid(new THREE.Mesh(new THREE.BoxGeometry(size, size, size), matte(color)));
      mesh.position.set(x, size / 2, 0.2);
      addEdges(mesh, palette.ink, 0.6);
      world.add(mesh);
      return { mesh, size, height, trauma };
    };
    const light = createDropper(0.6, -2.4, palette.sky, 1.4, 0.4);
    const heavy = createDropper(1.25, -0.3, palette.purple, 2.9, 0.9);
    label('Light hit', light.mesh, [0, -30]);
    label('Heavy hit', heavy.mesh, [0, -52]);

    // Two meters stand outside the world, so they stay still like a heads-up display.
    const createBar = (x: number, color: number, name: string): THREE.Mesh => {
      const frame = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.5, BAR_HEIGHT, 0.5)),
        new THREE.LineBasicMaterial({ color: palette.ink }),
      );
      frame.position.set(x, BAR_HEIGHT / 2, 0);
      const shape = new THREE.BoxGeometry(0.44, 1, 0.44);
      shape.translate(0, 0.5, 0);
      const fill = new THREE.Mesh(shape, matte(color));
      fill.position.set(x, 0, 0);
      scene.add(frame, fill);
      label(name, new THREE.Vector3(x, BAR_HEIGHT, 0), [0, -8]);
      return fill;
    };
    const traumaBar = createBar(3.5, palette.purple, 'Trauma');
    const shakeBar = createBar(4.7, palette.red, 'Shake');
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.9), matte(palette.stone));
    stand.position.set(4.1, -0.07, 0);
    addEdges(stand, palette.ink, 0.5);
    scene.add(stand);

    const noise = createNoise2D(11);
    const random = createRandom(5);
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const forward = new THREE.Vector3();
    let clock = 0;
    let noiseClock = 0;
    let trauma = 0;
    let offsetX = 0;
    let offsetY = 0;
    let roll = 0;

    /** Height of a block above the floor: lift, hang, then fall and land exactly when its slot ends. */
    const dropHeight = (dropper: Dropper, time: number): number => {
      const fall = Math.sqrt((2 * dropper.height) / GRAVITY);
      const fallStart = SLOT - fall;
      const liftEnd = fallStart - 0.25;
      if (time < 0.15 || time >= SLOT) return 0;
      if (time < liftEnd) return dropper.height * smoothstep((time - 0.15) / (liftEnd - 0.15));
      if (time < fallStart) return dropper.height;
      return Math.max(0, dropper.height - 0.5 * GRAVITY * (time - fallStart) ** 2);
    };

    const setBar = (bar: THREE.Mesh, value: number): void => {
      bar.visible = value > 0.004;
      bar.scale.y = Math.max(0.004, value) * BAR_HEIGHT;
    };

    return {
      update(dt) {
        // A block lands at the end of each slot and adds its trauma. Trauma then drains at a steady rate.
        const before = Math.floor(clock / SLOT);
        clock = (clock + dt) % (SLOT * 2);
        if (Math.floor(clock / SLOT) !== before) {
          trauma = Math.min(1, trauma + (before === 0 ? light.trauma : heavy.trauma));
        }
        trauma = Math.max(0, trauma - DECAY * dt);
        noiseClock += dt;

        light.mesh.position.y = light.size / 2 + dropHeight(light, clock);
        heavy.mesh.position.y = heavy.size / 2 + dropHeight(heavy, clock - SLOT);

        const smooth = text('curve') !== 'raw';
        const strength = smooth ? trauma * trauma : trauma;
        if (smooth) {
          // Smooth noise: each value is close to the last one, so the view sways and does not flicker.
          const t = noiseClock * NOISE_SPEED;
          offsetX = clamp(noise(t, 0.5) * 1.5, -1, 1);
          offsetY = clamp(noise(t, 20.5) * 1.5, -1, 1);
          roll = clamp(noise(t, 40.5) * 1.5, -1, 1);
        } else if (dt > 0) {
          offsetX = random() * 2 - 1;
          offsetY = random() * 2 - 1;
          roll = random() * 2 - 1;
        }

        // Shift the world across the screen and roll it around the line of sight.
        const reach = number('reach') * strength;
        right.set(1, 0, 0).applyQuaternion(camera.quaternion);
        up.set(0, 1, 0).applyQuaternion(camera.quaternion);
        forward.set(0, 0, 1).applyQuaternion(camera.quaternion);
        shaker.position.copy(PIVOT).addScaledVector(right, offsetX * reach).addScaledVector(up, offsetY * reach);
        shaker.quaternion.setFromAxisAngle(forward, roll * reach * ROLL);

        setBar(traumaBar, trauma);
        setBar(shakeBar, strength);
        readout('trauma', trauma.toFixed(2));
        readout('shake', `${Math.round(strength * 100)}%`);
      },
      onControl(id) {
        if (id === 'hit') trauma = Math.min(1, trauma + BUTTON_TRAUMA);
      },
    };
  },
};

export default definition;
