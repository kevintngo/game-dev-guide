import * as THREE from 'three';
import { addEdges, damp, matte, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COLUMNS = 12;
const ROWS = 8;
const AGENTS = COLUMNS * ROWS;
const GAP = 0.58;
const CROWD_X = -1.4;
/** How far from its own spot an agent may wander. */
const ROAM = 0.44;
/** One simulated frame. Far longer than a real one, so the wave is easy to follow. */
const FRAME = 0.16;
const HOP = 0.14;
const WALK = 0.3;
/** Cost of one agent in milliseconds. Moving is cheap, thinking is not. */
const MOVE_COST = 0.02;
const THINK_COST = 0.25;
const BUDGET = 16.7;
/** Height of one millisecond on the cost bar. */
const SCALE = 0.16;
const BAR_X = 3.7;

interface Agent {
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  goalX: number;
  goalZ: number;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.6, distance: 13, target: [0.7, 0.9, 0] },
  previewTime: 2.05,
  controls: [
    {
      kind: 'range',
      id: 'buckets',
      label: 'Buckets',
      min: 1,
      max: 8,
      step: 1,
      value: 6,
      format: (value) => String(value),
      describe: (value) => (value === 1 ? 'One bucket: every agent thinks in every frame' : `${value} buckets`),
    },
  ],
  readouts: [
    { id: 'rate', label: 'Decisions per agent each second' },
    { id: 'cost', label: 'Frame cost' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const random = createRandom(23);

    // Each agent wanders around its own spot, so the crowd mills about but stays in rows.
    const agents: Agent[] = Array.from({ length: AGENTS }, (_, index) => {
      const homeX = CROWD_X + ((index % COLUMNS) - (COLUMNS - 1) / 2) * GAP;
      const homeZ = (Math.floor(index / COLUMNS) - (ROWS - 1) / 2) * GAP;
      return { x: homeX, z: homeZ, homeX, homeZ, goalX: homeX + (random() - 0.5) * ROAM, goalZ: homeZ + (random() - 0.5) * ROAM };
    });

    const crowd = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.13, 0.2, 4, 12).translate(0, 0.23, 0),
      matte(palette.white),
      AGENTS,
    );
    crowd.castShadow = true;
    crowd.receiveShadow = true;
    crowd.frustumCulled = false;
    scene.add(crowd);
    const resting = new THREE.Color(palette.purple);
    const thinking = new THREE.Color(palette.yellow);
    const placement = new THREE.Object3D();
    const crowdLabel = label('', new THREE.Vector3(CROWD_X, 0, (-ROWS * GAP) / 2 - 0.5), [0, -8]);

    // The cost bar: a fixed slice for moving everyone, and on top the thinking done this frame.
    const moveMs = AGENTS * MOVE_COST;
    const barShape = new THREE.BoxGeometry(0.9, 1, 0.9).translate(0, 0.5, 0);
    const moveBar = solid(new THREE.Mesh(barShape, matte(palette.purple)));
    const thinkBar = solid(new THREE.Mesh(barShape, matte(palette.yellow)));
    for (const bar of [moveBar, thinkBar]) {
      bar.position.x = BAR_X;
      addEdges(bar, palette.ink, 0.5);
      scene.add(bar);
    }
    moveBar.scale.y = moveMs * SCALE;
    thinkBar.position.y = moveMs * SCALE;
    const barTop = new THREE.Object3D();
    scene.add(barTop);
    const costLabel = label('', barTop, [0, -8]);
    label('Frame cost', new THREE.Vector3(BAR_X, 0, 0.7), [0, 30]);

    const railY = BUDGET * SCALE;
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
    const rail = corners.map(([x, z]) => new THREE.Vector3(BAR_X + x * 0.75, railY, z * 0.75));
    scene.add(staticLine(rail, palette.ink, { width: 2.5 }));
    for (const corner of rail.slice(1)) {
      scene.add(staticLine([new THREE.Vector3(corner.x, 0, corner.z), corner], palette.inkSoft, { width: 2, dotted: true }));
    }
    label('Budget', new THREE.Vector3(BAR_X + 0.75, railY, 0), [36, 10]);

    /** The costly part: an agent that has arrived picks somewhere new to go. */
    const think = (bucket: number, buckets: number): void => {
      for (let i = bucket; i < AGENTS; i += buckets) {
        const agent = agents[i];
        if (!agent || Math.hypot(agent.goalX - agent.x, agent.goalZ - agent.z) > 0.03) continue;
        agent.goalX = agent.homeX + (random() - 0.5) * ROAM;
        agent.goalZ = agent.homeZ + (random() - 0.5) * ROAM;
      }
    };

    let clock = 0;
    let frame = 0;
    let barHeight = -1;

    return {
      update(dt) {
        const buckets = number('buckets');
        clock += dt;
        while (clock >= FRAME) {
          clock -= FRAME;
          frame += 1;
          think(frame % buckets, buckets);
        }
        const turn = frame % buckets;
        const hop = Math.min(1, clock / HOP);
        const lift = 1.3 * hop * (1 - hop);

        let thinkers = 0;
        for (let i = 0; i < AGENTS; i += 1) {
          const agent = agents[i];
          if (!agent) continue;
          // Everyone moves in every frame, whether or not it is their turn to think.
          const dx = agent.goalX - agent.x;
          const dz = agent.goalZ - agent.z;
          const distance = Math.hypot(dx, dz);
          if (distance > 1e-4) {
            const share = Math.min(1, (WALK * dt) / distance);
            agent.x += dx * share;
            agent.z += dz * share;
          }
          const active = i % buckets === turn;
          if (active) thinkers += 1;
          placement.position.set(agent.x, active ? lift : 0, agent.z);
          placement.updateMatrix();
          crowd.setMatrixAt(i, placement.matrix);
          crowd.setColorAt(i, active ? thinking : resting);
        }
        crowd.instanceMatrix.needsUpdate = true;
        if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;

        const cost = moveMs + thinkers * THINK_COST;
        const goal = thinkers * THINK_COST * SCALE;
        barHeight = dt === 0 || barHeight < 0 ? goal : barHeight + (goal - barHeight) * damp(14, dt);
        thinkBar.scale.y = Math.max(barHeight, 0.001);
        barTop.position.set(BAR_X, moveMs * SCALE + barHeight, 0);

        costLabel.setText(`${cost.toFixed(1)} ms`);
        crowdLabel.setText(`${thinkers} of ${AGENTS} thinking`);
        readout('rate', `${(60 / buckets).toFixed(1)} at 60 fps`);
        readout('cost', `${cost.toFixed(1)} ms, ${cost > BUDGET ? 'over' : 'within'} budget`);
      },
    };
  },
};

export default definition;
