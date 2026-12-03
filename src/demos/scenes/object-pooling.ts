import * as THREE from 'three';
import { addEdges, matte, solid } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const LANE_NEW = -1.5;
const LANE_POOL = 1.2;
const MUZZLE = -3.5;
const WALL = 3.6;
const HEIGHT = 0.75;
const SPEED = 9;
/** Bullets the pooled lane owns. It never makes another one. */
const POOL = 10;
/** Spent objects that pile up before the clean-up runs. */
const HEAP = 16;
const IN_FLIGHT = 12;
const PAUSE = 0.7;
const RETURN = 0.4;
const RACK_Z = 2.5;
const rackX = (slot: number): number => -4.4 + slot * 0.3;

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.5, distance: 12.8, target: [-0.2, 0.3, 0.5] },
  previewTime: 5,
  controls: [
    {
      kind: 'range',
      id: 'rate',
      label: 'Fire rate',
      min: 1,
      max: 8,
      step: 1,
      value: 4,
      format: (value) => `${value} per second`,
      describe: (value) => `${value} shots per second`,
    },
  ],
  readouts: [
    { id: 'made', label: 'Objects created, no pool' },
    { id: 'pooled', label: 'Objects created, pool' },
    { id: 'pauses', label: 'Clean-up pauses' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const random = createRandom(5);

    const createLane = (z: number): THREE.Group => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.48, 0.5, 28), matte(palette.clay));
      base.position.set(-4.3, 0.25, z);
      addEdges(base, palette.ink, 0.5);
      const head = new THREE.Group();
      head.position.set(-4.3, HEIGHT, z);
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.5), matte(palette.ink));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.6, 16), matte(palette.ink));
      barrel.rotation.z = Math.PI / 2;
      barrel.position.x = 0.5;
      head.add(housing, barrel);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.5, 1.7), matte(palette.stone));
      wall.position.set(WALL + 0.4, 0.75, z);
      addEdges(wall, palette.ink, 0.5);
      scene.add(solid(base), solid(head), solid(wall));
      return head;
    };
    const headNew = createLane(LANE_NEW);
    const headPool = createLane(LANE_POOL);

    // The rack: one marked slot for each bullet in the pool.
    const rack = new THREE.Mesh(new THREE.BoxGeometry(POOL * 0.3 + 0.2, 0.08, 0.9), matte(palette.clay));
    rack.position.set((rackX(0) + rackX(POOL - 1)) / 2, 0.04, RACK_Z);
    addEdges(rack, palette.ink, 0.5);
    scene.add(solid(rack, false));
    const slotShape = new THREE.BoxGeometry(0.22, 0.02, 0.66);
    const slotMaterial = matte(palette.stone);
    for (let i = 0; i < POOL; i += 1) {
      const slot = new THREE.Mesh(slotShape, slotMaterial);
      slot.position.set(rackX(i), 0.085, RACK_Z);
      slot.receiveShadow = true;
      scene.add(slot);
    }

    // Every bullet in the scene is one instance: in flight, spent on the heap, or in the rack.
    const bulletShape = new THREE.CapsuleGeometry(0.11, 0.3, 4, 12);
    bulletShape.rotateZ(Math.PI / 2);
    const bullets = solid(new THREE.InstancedMesh(bulletShape, matte(palette.white), IN_FLIGHT + HEAP + POOL));
    bullets.frustumCulled = false;
    scene.add(bullets);
    const colours = {
      fresh: new THREE.Color(palette.red),
      spent: new THREE.Color(palette.inkSoft),
      pooled: new THREE.Color(palette.purple),
    };

    // Where spent bullets come to rest: three loose layers at the foot of the wall.
    const placement = new THREE.Object3D();
    const pile = Array.from({ length: HEAP }, (_, index) => {
      const layer = index < 8 ? 0 : index < 13 ? 1 : 2;
      const angle = random() * Math.PI * 2;
      const spread = (0.7 - layer * 0.22) * Math.sqrt(random());
      placement.position.set(WALL - 0.85 + Math.cos(angle) * spread, 0.11 + layer * 0.2, LANE_NEW + Math.sin(angle) * spread);
      placement.rotation.set(0, random() * Math.PI, (random() - 0.5) * 0.5);
      placement.updateMatrix();
      return placement.matrix.clone();
    });

    label('New object for every shot', new THREE.Vector3(-4.3, 1.2, LANE_NEW), [0, -8]);
    label('Pool of 10, reused', new THREE.Vector3(rackX(POOL / 2), 0, RACK_Z + 0.45), [0, 32]);
    const heapLabel = label('Spent objects: 0', new THREE.Vector3(WALL - 0.85, 0, LANE_NEW + 0.9), [0, 26]);
    const pauseLabel = label('Paused to clean up', new THREE.Vector3(0, HEIGHT, LANE_NEW), [0, -22]);

    // Lane without a pool.
    const flying = new Float32Array(IN_FLIGHT);
    const alive = new Uint8Array(IN_FLIGHT);
    let cooldownNew = 0.25;
    let kickNew = 0;
    let made = 0;
    let waste = 0;
    let freeze = 0;
    let pauses = 0;
    // Lane with a pool. Each slot is in the rack (0), in flight (1) or on its way back (2).
    const phase = new Uint8Array(POOL);
    const travel = new Float32Array(POOL);
    let cooldownPool = 0.25;
    let kickPool = 0;

    let used = 0;
    const draw = (x: number, y: number, z: number, turn: number, colour: THREE.Color): void => {
      placement.position.set(x, y, z);
      placement.rotation.set(0, turn, 0);
      placement.updateMatrix();
      bullets.setMatrixAt(used, placement.matrix);
      bullets.setColorAt(used, colour);
      used += 1;
    };

    return {
      update(dt) {
        const interval = 1 / Math.max(1, number('rate'));

        if (freeze > 0) {
          // The clean-up stops this whole lane until the heap is cleared.
          freeze -= dt;
          if (freeze <= 0) {
            freeze = 0;
            waste = 0;
          }
        } else {
          kickNew = Math.max(0, kickNew - dt * 6);
          cooldownNew = Math.min(cooldownNew, interval) - dt;
          const free = alive.indexOf(0);
          if (cooldownNew <= 0 && free >= 0) {
            // Every shot makes a brand new object.
            cooldownNew += interval;
            alive[free] = 1;
            flying[free] = MUZZLE;
            made += 1;
            kickNew = 1;
          }
          for (let i = 0; i < IN_FLIGHT; i += 1) {
            if (!alive[i]) continue;
            flying[i] = flying[i]! + SPEED * dt;
            if (flying[i]! < WALL) continue;
            alive[i] = 0;
            waste += 1;
            if (waste >= HEAP && freeze === 0) {
              freeze = PAUSE;
              pauses += 1;
            }
          }
        }

        kickPool = Math.max(0, kickPool - dt * 6);
        cooldownPool = Math.min(cooldownPool, interval) - dt;
        const ready = phase.indexOf(0);
        if (cooldownPool <= 0 && ready < 0) cooldownPool = 0;
        if (cooldownPool <= 0 && ready >= 0) {
          // Every shot takes a bullet that is waiting in the rack.
          cooldownPool += interval;
          phase[ready] = 1;
          travel[ready] = MUZZLE;
          kickPool = 1;
        }
        for (let i = 0; i < POOL; i += 1) {
          if (phase[i] === 1) {
            travel[i] = travel[i]! + SPEED * dt;
            if (travel[i]! >= WALL) {
              phase[i] = 2;
              travel[i] = 0;
            }
          } else if (phase[i] === 2) {
            travel[i] = travel[i]! + dt / RETURN;
            if (travel[i]! >= 1) phase[i] = 0;
          }
        }

        used = 0;
        for (let i = 0; i < IN_FLIGHT; i += 1) {
          if (alive[i]) draw(flying[i]!, HEIGHT, LANE_NEW, 0, colours.fresh);
        }
        // The heap stays for the first half of the pause, then it is swept away.
        const heaped = freeze > 0 ? Math.ceil(HEAP * Math.min(1, freeze / (PAUSE / 2))) : Math.min(waste, HEAP);
        for (let i = 0; i < heaped; i += 1) {
          bullets.setMatrixAt(used, pile[i]!);
          bullets.setColorAt(used, colours.spent);
          used += 1;
        }
        for (let i = 0; i < POOL; i += 1) {
          const t = travel[i]!;
          if (phase[i] === 0) draw(rackX(i), 0.2, RACK_Z, Math.PI / 2, colours.pooled);
          else if (phase[i] === 1) draw(t, HEIGHT, LANE_POOL, 0, colours.pooled);
          else {
            // Back to its own slot in an arc, ready to be fired again.
            const y = HEIGHT + (0.2 - HEIGHT) * t + Math.sin(t * Math.PI) * 1.3;
            draw(WALL + (rackX(i) - WALL) * t, y, LANE_POOL + (RACK_Z - LANE_POOL) * t, (t * Math.PI) / 2, colours.pooled);
          }
        }
        bullets.count = used;
        bullets.instanceMatrix.needsUpdate = true;
        if (bullets.instanceColor) bullets.instanceColor.needsUpdate = true;

        headNew.position.x = -4.3 - kickNew * 0.14;
        headPool.position.x = -4.3 - kickPool * 0.14;
        heapLabel.setText(`Spent objects: ${heaped}`);
        pauseLabel.setVisible(freeze > 0);

        readout('made', String(made));
        readout('pooled', String(POOL));
        readout('pauses', String(pauses));
      },
    };
  },
};

export default definition;
