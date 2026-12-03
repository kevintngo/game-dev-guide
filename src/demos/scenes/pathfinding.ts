import * as THREE from 'three';
import { Polyline, matte } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COLUMNS = 14;
const ROWS = 9;
const TILE = 0.8;
const TILES = COLUMNS * ROWS;
const START = Math.floor(ROWS / 2) * COLUMNS + 1;
const GOAL = Math.floor(ROWS / 2) * COLUMNS + COLUMNS - 2;
/** Tiles the search checks each second. */
const SEARCH_RATE = 26;
const STEP_TIME = 0.14;
const HOLD = 1.6;

interface Result {
  /** Tiles in the order the search checked them. */
  order: number[];
  /** The route from start to goal, or an empty list when there is none. */
  path: number[];
}

const columnOf = (tile: number): number => tile % COLUMNS;
const rowOf = (tile: number): number => Math.floor(tile / COLUMNS);

function neighbours(tile: number): number[] {
  const column = columnOf(tile);
  const row = rowOf(tile);
  const list: number[] = [];
  if (column < COLUMNS - 1) list.push(tile + 1);
  if (row > 0) list.push(tile - COLUMNS);
  if (row < ROWS - 1) list.push(tile + COLUMNS);
  if (column > 0) list.push(tile - 1);
  return list;
}

/** Straight-line guess of the steps left, counted in tiles along the grid. */
function guess(tile: number): number {
  return Math.abs(columnOf(tile) - columnOf(GOAL)) + Math.abs(rowOf(tile) - rowOf(GOAL));
}

/**
 * One search for both methods. Breadth-first always takes the tile with the
 * fewest steps so far. A-star adds the guess of the steps left, so it heads for
 * the goal first.
 */
function search(walls: Uint8Array, useGuess: boolean): Result {
  const steps = new Float32Array(TILES).fill(Infinity);
  const cameFrom = new Int32Array(TILES).fill(-1);
  const closed = new Uint8Array(TILES);
  const open: number[] = [START];
  const order: number[] = [];
  steps[START] = 0;

  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i += 1) {
      const candidate = open[i] ?? 0;
      const leader = open[best] ?? 0;
      const candidateScore = (steps[candidate] ?? 0) + (useGuess ? guess(candidate) : 0);
      const leaderScore = (steps[leader] ?? 0) + (useGuess ? guess(leader) : 0);
      // On a tie, A-star prefers the tile that is closer to the goal.
      if (candidateScore < leaderScore || (useGuess && candidateScore === leaderScore && guess(candidate) < guess(leader))) {
        best = i;
      }
    }
    const [tile] = open.splice(best, 1);
    if (tile === undefined || closed[tile]) continue;
    closed[tile] = 1;
    order.push(tile);

    if (tile === GOAL) {
      const path: number[] = [];
      for (let at = GOAL; at !== -1; at = cameFrom[at] ?? -1) path.unshift(at);
      return { order, path };
    }

    for (const next of neighbours(tile)) {
      if (walls[next] || closed[next]) continue;
      const cost = (steps[tile] ?? 0) + 1;
      if (cost < (steps[next] ?? Infinity)) {
        steps[next] = cost;
        cameFrom[next] = tile;
        open.push(next);
      }
    }
  }
  return { order, path: [] };
}

/** Scatter walls, and keep trying until a route exists. */
function createMaze(seed: number, density: number): Uint8Array {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const random = createRandom(seed * 97 + attempt);
    const walls = new Uint8Array(TILES);
    for (let tile = 0; tile < TILES; tile += 1) {
      if (tile !== START && tile !== GOAL && random() < density) walls[tile] = 1;
    }
    if (search(walls, true).path.length > 0) return walls;
  }
  return new Uint8Array(TILES);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.22, elevation: 0.86, distance: 17.5, target: [0, 0, 0.2] },
  previewTime: 4.2,
  controls: [
    {
      kind: 'choice',
      id: 'method',
      label: 'Search method',
      value: 'a-star',
      options: [
        { value: 'a-star', label: 'A-star' },
        { value: 'breadth-first', label: 'Breadth-first' },
      ],
    },
    {
      kind: 'range',
      id: 'walls',
      label: 'Walls',
      min: 10,
      max: 40,
      step: 2,
      value: 26,
      format: (value) => `${value}%`,
      describe: (value) => `${value} percent of the tiles`,
    },
    { kind: 'action', id: 'maze', label: 'New maze' },
  ],
  readouts: [
    { id: 'checked', label: 'Tiles checked' },
    { id: 'route', label: 'Route length' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    const place = (tile: number, y: number, target = new THREE.Vector3()): THREE.Vector3 =>
      target.set((columnOf(tile) - (COLUMNS - 1) / 2) * TILE, y, (rowOf(tile) - (ROWS - 1) / 2) * TILE);

    const floor = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE * 0.92, 0.1, TILE * 0.92), matte(0xffffff), TILES);
    floor.receiveShadow = true;
    floor.castShadow = true;
    const blocks = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE * 0.92, 0.62, TILE * 0.92), matte(palette.purple), TILES);
    blocks.castShadow = true;
    blocks.receiveShadow = true;
    scene.add(floor, blocks);

    const walker = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 20), matte(palette.red));
    walker.castShadow = true;
    const route = new Polyline(TILES, palette.ink, { width: 4 });
    scene.add(walker, route.object);

    label('Start', place(START, 0.1), [0, -30]);
    label('Goal', place(GOAL, 0.1), [0, -14]);

    const tones = {
      open: new THREE.Color(palette.stone),
      checked: new THREE.Color(palette.cyan),
      route: new THREE.Color(palette.neon),
      start: new THREE.Color(palette.lilac),
      goal: new THREE.Color(palette.yellow),
    };

    const placement = new THREE.Object3D();
    const routePoints: THREE.Vector3[] = [];
    let seed = 3;
    let walls: Uint8Array = new Uint8Array(TILES);
    let result: Result = { order: [], path: [] };
    let builtKey = '';
    let clock = 0;
    let drawn = -1;

    const build = (): void => {
      walls = createMaze(seed, number('walls') / 100);
      result = search(walls, text('method') === 'a-star');

      let count = 0;
      for (let tile = 0; tile < TILES; tile += 1) {
        if (!walls[tile]) continue;
        place(tile, 0.36, placement.position);
        placement.updateMatrix();
        blocks.setMatrixAt(count, placement.matrix);
        count += 1;
      }
      blocks.count = count;
      blocks.instanceMatrix.needsUpdate = true;

      routePoints.length = 0;
      for (const tile of result.path) routePoints.push(place(tile, 0.24));
      clock = 0;
      drawn = -1;
    };

    /** Colour and raise the floor tiles for the current moment of the search. */
    const paint = (revealed: number, found: boolean): void => {
      const state = new Uint8Array(TILES);
      for (let i = 0; i < revealed; i += 1) state[result.order[i] ?? 0] = 1;
      if (found) for (const tile of result.path) state[tile] = 2;

      for (let tile = 0; tile < TILES; tile += 1) {
        const kind = state[tile] ?? 0;
        // Checked tiles rise a little and route tiles rise more, so the result does not rely on colour alone.
        place(tile, kind === 2 ? 0.1 : kind === 1 ? 0.04 : 0, placement.position);
        placement.updateMatrix();
        floor.setMatrixAt(tile, placement.matrix);
        const tone = tile === START ? tones.start : tile === GOAL ? tones.goal : kind === 2 ? tones.route : kind === 1 ? tones.checked : tones.open;
        floor.setColorAt(tile, tone);
      }
      floor.instanceMatrix.needsUpdate = true;
      if (floor.instanceColor) floor.instanceColor.needsUpdate = true;
    };

    return {
      update(dt) {
        const key = `${seed}:${number('walls')}:${text('method')}`;
        if (key !== builtKey) {
          builtKey = key;
          build();
        }

        clock += dt;
        const searchTime = result.order.length / SEARCH_RATE;
        const walkTime = Math.max(0, result.path.length - 1) * STEP_TIME;
        if (clock > searchTime + walkTime + HOLD) clock = 0;

        const revealed = Math.min(result.order.length, Math.floor(clock * SEARCH_RATE) + 1);
        const found = clock >= searchTime;
        const stamp = found ? TILES + 1 : revealed;
        if (stamp !== drawn) {
          drawn = stamp;
          paint(revealed, found);
        }

        route.object.visible = found;
        if (found) route.set(routePoints);

        // The walker waits at the start, then hops along the route one tile at a time.
        const travelled = found ? Math.min(result.path.length - 1, (clock - searchTime) / STEP_TIME) : 0;
        const from = result.path[Math.floor(travelled)] ?? START;
        const to = result.path[Math.min(result.path.length - 1, Math.floor(travelled) + 1)] ?? from;
        const part = travelled - Math.floor(travelled);
        place(from, 0.4, walker.position).lerp(place(to, 0.4), part);
        walker.position.y += Math.sin(part * Math.PI) * 0.28;

        readout('checked', String(revealed));
        readout('route', found ? `${result.path.length - 1} steps` : 'Searching');
      },
      onControl(id) {
        if (id === 'maze') seed += 1;
      },
    };
  },
};

export default definition;
