import * as THREE from 'three';
import { Polyline, addEdges, circlePoints, clamp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

type Task = 'chase' | 'look' | 'patrol';

/** Seconds between two runs of the tree. A game runs it far more often; this is slowed down to watch. */
const TICK = 1.2;
/** Seconds the check spends on each tile. */
const CHECK = 0.2;
const BOARD_Z = -2.6;
const TILE = { width: 3.1, height: 0.85 };
const FLOOR_Z = 1.4;
const NOISE_EVERY = 9;
const KEEP_BACK = 1.5;
/** The guard never leaves this patch of floor, however far the visitor goes. */
const BEAT = { x: 2.6, back: 0.5, front: 1.6 };

/** The tiles on the board. Branches are tried from left to right. */
const NODES = [
  { name: 'Root: try in order', x: 0, y: 3.9 },
  { name: 'Visitor seen?', x: -3.4, y: 2.6 },
  { name: 'Chase', x: -3.4, y: 1.05 },
  { name: 'Noise heard?', x: 0, y: 2.6 },
  { name: 'Go and look', x: 0, y: 1.05 },
  { name: 'Patrol', x: 3.4, y: 2.6 },
] as const;
/** The tiles each outcome visits, in the order they are checked. The last one is the task. */
const ROUTES: Record<Task, readonly number[]> = { chase: [0, 1, 2], look: [0, 1, 3, 4], patrol: [0, 1, 3, 5] };
const ACTIONS = [2, 4, 5] as const;
const TASK_NAMES: Record<Task, string> = { chase: 'Chase', look: 'Go and look', patrol: 'Patrol' };
const NOISE_SPOTS = [[2.4, 2.1], [-2.5, 0.5], [0.4, 2.1], [-1.8, 2.1]] as const;

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.36, distance: 13.2, target: [0, 1.2, -0.3] },
  previewTime: 3,
  controls: [
    {
      kind: 'range',
      id: 'sight',
      label: 'Sight range',
      min: 1.6,
      max: 3,
      step: 0.1,
      value: 2.2,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
    { kind: 'action', id: 'noise', label: 'Make a noise' },
  ],
  readouts: [
    { id: 'task', label: 'Running task' },
    { id: 'sees', label: 'Visitor in sight' },
  ],

  setup({ scene, palette, number, readout, label }) {
    // The board: one tile per node of the tree, joined from the root down.
    const board = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 4), matte(palette.clay));
    board.position.set(0, 2.45, BOARD_Z - 0.02);
    board.receiveShadow = true;
    addEdges(board, palette.ink, 0.8, 1);
    scene.add(board);
    const wire = (points: readonly (readonly [number, number])[]): void => {
      scene.add(staticLine(points.map(([x, y]) => new THREE.Vector3(x, y, BOARD_Z + 0.02)), palette.ink, { width: 2 }));
    };
    wire([[-3.4, 3.02], [-3.4, 3.25], [3.4, 3.25], [3.4, 3.02]]);
    wire([[0, 3.48], [0, 3.02]]);
    wire([[-3.4, 2.18], [-3.4, 1.47]]);
    wire([[0, 2.18], [0, 1.47]]);

    const tiles = NODES.map((node) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(TILE.width, TILE.height, 0.2), matte(palette.stone));
      mesh.position.set(node.x, node.y, BOARD_Z + 0.1);
      addEdges(mesh, palette.ink, 0.6);
      scene.add(solid(mesh));
      return { mesh, name: node.name, text: label(node.name, mesh, [0, 11]) };
    });
    const mark = (index: number, tone: number, running = false): void => {
      const tile = tiles[index];
      if (!tile) return;
      tile.mesh.material.color.setHex(tone);
      tile.mesh.position.z = BOARD_Z + (running ? 0.45 : 0.1);
      tile.text.setText(running ? `${tile.name}: running` : tile.name);
    };
    // The answer to each question sits on the line that leads down to its task.
    const answers = [-3.4, 0].map((x) => {
      const handle = label('', new THREE.Vector3(x, 1.82, BOARD_Z + 0.1), [0, 11]);
      handle.setVisible(false);
      return handle;
    });
    const answer = (index: number, yes: boolean | null): void => {
      answers[index]?.setVisible(yes !== null);
      if (yes !== null) answers[index]?.setText(yes ? 'Yes' : 'No');
      mark(index * 2 + 1, yes === null ? palette.stone : yes ? palette.neon : palette.pink);
    };
    // A frame that hops to the tile being checked.
    const w = TILE.width / 2 + 0.1;
    const h = TILE.height / 2 + 0.1;
    const cursor = staticLine(
      [[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]].map(([x, y]) => new THREE.Vector3(x, y, 0)),
      palette.red,
      { width: 4 },
    );
    scene.add(cursor);

    // The floor: a guard with a ring that shows how far it sees, a visitor and a noise.
    const above = (parent: THREE.Object3D, y: number): THREE.Object3D => {
      const anchor = new THREE.Object3D();
      anchor.position.y = y;
      parent.add(anchor);
      return anchor;
    };
    const guard = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.5).translate(0, 0.45, 0), matte(palette.purple));
    addEdges(body, palette.ink, 0.6);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.06), matte(palette.ink));
    visor.position.set(0, 0.66, 0.26);
    guard.add(body, visor);
    guard.position.set(-2.2, 0, FLOOR_Z);
    const visitor = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.4, 8, 20).translate(0, 0.46, 0), matte(palette.red));
    const noise = new THREE.Group();
    const bell = new THREE.Mesh(new THREE.OctahedronGeometry(0.22).translate(0, 0.34, 0), matte(palette.yellow));
    addEdges(bell, palette.ink, 0.6);
    const ripple = staticLine(circlePoints(0.5, 40, 0.03), palette.ink, { width: 2.5 });
    noise.add(solid(bell), ripple);
    const ring = staticLine(circlePoints(1, 96, 0.03), palette.purple, { width: 2.5 });
    const sightLine = new Polyline(2, palette.red, { width: 2.5 });
    scene.add(solid(guard), solid(visitor), noise, ring, sightLine.object);
    label('Guard', above(guard, 1), [0, -6]);
    label('Visitor', above(visitor, 1), [0, -6]);
    const noiseLabel = label('Noise', above(noise, 0.7), [0, -6]);

    const post = new THREE.Vector3(2.2, 0, FLOOR_Z);
    const toTarget = new THREE.Vector3();
    const eye = new THREE.Vector3();
    const chest = new THREE.Vector3();
    const sightPoints = [eye, chest];
    let task: Task = 'patrol';
    let planned: Task = 'patrol';
    let sawVisitor = false;
    let heardNoise = false;
    let tickClock = 0;
    let reached = 0;
    let orbit = 0.9;
    let heard = false;
    let linger = 0;
    let noiseClock = 3;
    let spot = 0;

    const makeNoise = (): void => {
      const [x, z] = NOISE_SPOTS[spot % NOISE_SPOTS.length] ?? [0, FLOOR_Z];
      spot += 1;
      noise.position.set(x, 0, z);
      heard = true;
      linger = 0;
      noiseClock = 0;
    };

    /** Walk the guard towards a point and return how far away it still is. */
    const walk = (target: THREE.Vector3, speed: number, stopAt: number, dt: number): number => {
      toTarget.subVectors(target, guard.position).setY(0);
      const distance = toTarget.length();
      if (distance > stopAt) {
        guard.position.addScaledVector(toTarget, Math.min(distance - stopAt, speed * dt) / distance);
        guard.position.x = clamp(guard.position.x, -BEAT.x, BEAT.x);
        guard.position.z = clamp(guard.position.z, BEAT.back, BEAT.front);
        guard.rotation.y = Math.atan2(toTarget.x, toTarget.z);
      }
      return distance;
    };

    /** The check arrives at a tile: show its answer. On the last tile, switch the guard's task. */
    const visit = (index: number): void => {
      if (index === 1) answer(0, sawVisitor);
      else if (index === 3) answer(1, heardNoise);
      else if (index !== 0) {
        // Anything the check did not reach this time goes blank.
        task = planned;
        if (planned === 'chase') answer(1, null);
        for (const action of ACTIONS) mark(action, action === index ? palette.lilac : palette.stone, action === index);
      }
    };

    return {
      update(dt, time) {
        const sight = number('sight');

        // The world moves on by itself: the visitor walks a loop and a noise goes off now and then.
        orbit += dt * 0.5;
        visitor.position.set(Math.cos(orbit) * 4, 0, FLOOR_Z + Math.sin(orbit) * 1.1);
        noiseClock += dt;
        if (!heard && noiseClock > NOISE_EVERY) makeNoise();

        // The guard carries out whichever task the tree chose last.
        if (task === 'chase') walk(visitor.position, 1.5, KEEP_BACK, dt);
        else if (task === 'patrol' && walk(post, 1, 0, dt) < 0.05) post.x = -post.x;
        else if (task === 'look' && heard && walk(noise.position, 1.4, 0.6, dt) < 0.65) {
          linger += dt;
          if (linger > 0.9) heard = false;
        }
        const sees = guard.position.distanceTo(visitor.position) <= sight;

        // Run the tree again from the root, then let the check move down one tile at a time.
        tickClock += dt;
        if (tickClock >= TICK) {
          tickClock -= TICK;
          reached = 0;
          sawVisitor = sees;
          heardNoise = heard;
          planned = sees ? 'chase' : heard ? 'look' : 'patrol';
        }
        const route = ROUTES[planned];
        const due = Math.min(route.length, Math.floor(tickClock / CHECK) + 1);
        for (; reached < due; reached += 1) visit(route[reached] ?? 0);
        const current = tiles[route[due - 1] ?? 0];
        if (current) cursor.position.copy(current.mesh.position).setZ(current.mesh.position.z + 0.12);
        cursor.visible = tickClock < route.length * CHECK + 0.1;

        ring.position.copy(guard.position);
        ring.scale.set(sight, 1, sight);
        sightLine.object.visible = sees;
        eye.copy(guard.position).setY(0.66);
        chest.copy(visitor.position).setY(0.5);
        sightLine.set(sightPoints);
        noise.visible = heard;
        noiseLabel.setVisible(heard);
        ripple.scale.setScalar(1 + 0.25 * Math.sin(time * 7));

        readout('task', TASK_NAMES[task]);
        readout('sees', sees ? 'Yes' : 'No');
      },
      onControl(id) {
        if (id === 'noise') makeNoise();
      },
    };
  },
};

export default definition;
