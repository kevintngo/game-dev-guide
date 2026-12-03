import * as THREE from 'three';
import { addEdges, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const CYCLE = 2.7;
/** Times on a lane's own clock, in seconds. */
const WIND_UP = 0.4;
const CONTACT = 0.75;
const FOLLOW = 0.25;
const RETURN_START = 1.75;
const RETURN_TIME = 0.6;
/** Hammer angles in radians, measured from hanging straight down. */
const RAISED = -1.9;
const THROUGH = 0.45;
const ARM = 2.3;
const PIVOT_X = -1.6;
const PIVOT_Y = 2.9;
const HEAD = 0.7;
const BLOCK = 0.9;
const BLOCK_REST = PIVOT_X + HEAD / 2 + BLOCK / 2;
const LAUNCH = 9;
const FRICTION = 14;
const SLIDE_TIME = LAUNCH / FRICTION;
const SLIDE = (LAUNCH * LAUNCH) / (2 * FRICTION);
const SPARKS = 14;
const SPARK_LIFE = 0.55;
const SPARK_GRAVITY = 14;

interface Lane {
  z: number;
  /** True for the lane that freezes on contact. */
  stops: boolean;
  hammer: THREE.Group;
  block: THREE.Mesh;
  sparks: THREE.InstancedMesh;
  /** The lane's own clock. It stands still during a freeze. */
  action: number;
  frozen: number;
  struck: boolean;
  sparkTime: number;
}

function hammerAngle(action: number): number {
  if (action < WIND_UP) return RAISED;
  if (action < CONTACT) return RAISED * (1 - ((action - WIND_UP) / (CONTACT - WIND_UP)) ** 2);
  if (action < CONTACT + FOLLOW) return THROUGH * (1 - (1 - (action - CONTACT) / FOLLOW) ** 2);
  return THROUGH + (RAISED - THROUGH) * smoothstep((action - RETURN_START) / RETURN_TIME);
}

/** How far the target has slid from its resting place. */
function blockOffset(action: number): number {
  const time = action - CONTACT;
  if (time <= 0) return 0;
  if (time < SLIDE_TIME) return LAUNCH * time - 0.5 * FRICTION * time * time;
  return SLIDE * (1 - smoothstep((action - RETURN_START) / RETURN_TIME));
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.25, elevation: 0.42, distance: 12.5, target: [-0.1, 1.5, 0] },
  previewTime: 0.83,
  controls: [
    {
      kind: 'range',
      id: 'freeze',
      label: 'Freeze length',
      min: 0,
      max: 200,
      step: 10,
      value: 120,
      format: (value) => `${value} ms`,
      describe: (value) => `${value} milliseconds`,
    },
    { kind: 'toggle', id: 'slow', label: 'Slow motion', value: false },
  ],
  readouts: [
    { id: 'pause', label: 'Pause on contact' },
    { id: 'frames', label: 'At 60 frames per second' },
  ],

  setup({ scene, palette, number, flag, readout, label }) {
    const random = createRandom(3);
    const velocities = Array.from({ length: SPARKS }, () =>
      new THREE.Vector3(-1 + random() * 5, 2 + random() * 4.5, (random() - 0.5) * 5),
    );
    const sparkShape = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const sparkMaterial = new THREE.MeshBasicMaterial({ color: palette.red });
    const placement = new THREE.Object3D();

    const createLane = (z: number, stops: boolean): Lane => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, PIVOT_Y + 0.15, 0.22), matte(palette.stone));
      post.position.set(PIVOT_X, (PIVOT_Y + 0.15) / 2, z - 0.6);
      addEdges(post, palette.ink, 0.5);
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 16), matte(palette.ink));
      axle.rotation.x = Math.PI / 2;
      axle.position.set(PIVOT_X, PIVOT_Y, z - 0.3);

      // The hammer hangs from the pivot, so turning the group swings the head.
      const hammer = new THREE.Group();
      hammer.position.set(PIVOT_X, PIVOT_Y, z);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, ARM, 0.12), matte(palette.ink));
      arm.position.y = -ARM / 2;
      const head = new THREE.Mesh(new THREE.BoxGeometry(HEAD, 0.6, 0.7), matte(palette.purple));
      head.position.y = -ARM;
      addEdges(head, palette.ink, 0.6);
      hammer.add(arm, head);

      const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK), matte(palette.sky));
      block.position.set(BLOCK_REST, BLOCK / 2, z);
      addEdges(block, palette.ink, 0.6);

      const sparks = new THREE.InstancedMesh(sparkShape, sparkMaterial, SPARKS);
      sparks.frustumCulled = false;
      sparks.castShadow = true;

      const trackEnd = BLOCK_REST + SLIDE + BLOCK / 2;
      scene.add(
        solid(post),
        solid(axle),
        solid(hammer),
        solid(block),
        sparks,
        staticLine([new THREE.Vector3(BLOCK_REST, 0.012, z), new THREE.Vector3(trackEnd, 0.012, z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      label(stops ? 'With hit stop' : 'No hit stop', new THREE.Vector3(trackEnd + 1.3, 0.3, z), [0, 10]);
      return { z, stops, hammer, block, sparks, action: 0, frozen: 0, struck: false, sparkTime: 0 };
    };

    const plain = createLane(-1.5, false);
    const stopped = createLane(1.5, true);
    const lanes = [plain, stopped];
    const frozenLabel = label('Frozen', new THREE.Vector3(PIVOT_X - HEAD / 2, 0.75, stopped.z), [-40, 6]);

    let clock = 0;

    const placeSparks = (lane: Lane): void => {
      const age = lane.sparkTime;
      const alive = lane.struck && age < SPARK_LIFE;
      for (let i = 0; i < SPARKS; i += 1) {
        const velocity = velocities[i];
        if (!velocity) continue;
        placement.position.set(
          PIVOT_X + HEAD / 2 + velocity.x * age,
          Math.max(0.06, 0.6 + velocity.y * age - 0.5 * SPARK_GRAVITY * age * age),
          lane.z + velocity.z * age,
        );
        placement.rotation.set(age * 7, age * 5, 0);
        placement.scale.setScalar(alive ? 1 - age / SPARK_LIFE : 0);
        placement.updateMatrix();
        lane.sparks.setMatrixAt(i, placement.matrix);
      }
      lane.sparks.instanceMatrix.needsUpdate = true;
    };

    return {
      update(dt) {
        const step = dt * (flag('slow') ? 0.25 : 1);
        const freeze = number('freeze') / 1000;

        clock += step;
        if (clock >= CYCLE) {
          clock = 0;
          for (const lane of lanes) {
            lane.action = 0;
            lane.frozen = 0;
            lane.struck = false;
            lane.sparkTime = 0;
          }
        }

        for (const lane of lanes) {
          let rest = step;
          if (!lane.struck && lane.action + rest >= CONTACT) {
            // Contact. Hit stop holds the lane's clock still; the sparks are not held.
            rest -= CONTACT - lane.action;
            lane.action = CONTACT;
            lane.struck = true;
            lane.frozen = lane.stops ? freeze : 0;
          }
          if (lane.struck) lane.sparkTime += rest;
          const held = Math.min(lane.frozen, rest);
          lane.frozen -= held;
          lane.action += rest - held;

          lane.hammer.rotation.z = hammerAngle(lane.action);
          lane.block.position.x = BLOCK_REST + blockOffset(lane.action);
          placeSparks(lane);
        }

        frozenLabel.setVisible(stopped.frozen > 0);
        const milliseconds = number('freeze');
        readout('pause', `${milliseconds} ms`);
        readout('frames', `${(milliseconds * 0.06).toFixed(1)} frames`);
      },
    };
  },
};

export default definition;
