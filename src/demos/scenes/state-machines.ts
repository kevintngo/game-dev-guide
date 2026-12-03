import * as THREE from 'three';
import { Arrow, addEdges, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

type State = 'idle' | 'run' | 'jump' | 'fall' | 'land' | 'attack';
type Signal = 'move' | 'stop' | 'jump' | 'attack' | 'peak' | 'ground' | 'done';

/** The whole machine: for each state, the events it listens to and where each one leads. */
const transitions: Record<State, Partial<Record<Signal, State>>> = {
  idle: { move: 'run', attack: 'attack' },
  run: { stop: 'idle', jump: 'jump' },
  jump: { peak: 'fall' },
  fall: { ground: 'land' },
  land: { done: 'idle' },
  attack: { done: 'idle' },
};

const stateNames: Record<State, string> = {
  idle: 'Idle',
  run: 'Run',
  jump: 'Jump',
  fall: 'Fall',
  land: 'Land',
  attack: 'Attack',
};
const signalNames: Record<Signal, string> = {
  move: 'Move pressed',
  stop: 'Move released',
  jump: 'Jump pressed',
  attack: 'Attack pressed',
  peak: 'Reached the top',
  ground: 'Touched the ground',
  done: 'Timer ran out',
};

/** Column and row of each tile on the board. */
const layout: Record<State, readonly [number, number]> = {
  idle: [-1, 1],
  run: [0, 1],
  jump: [1, 1],
  attack: [-1, 0],
  land: [0, 0],
  fall: [1, 0],
};
const states = Object.keys(layout) as State[];

const BOARD_Z = -2.3;
const TILE = { width: 1.7, height: 0.8 };
const COURSE_Z = 1.5;
const END = 3.3;
const SPEED = 3;
const JUMP_SPEED = 6.4;
const GRAVITY = 17;
/** Jump this far before the hurdle to land the same distance after it. */
const TAKE_OFF = (SPEED * JUMP_SPEED) / GRAVITY;
const ATTACK_TIME = 0.45;

const tileCentre = (state: State, target: THREE.Vector3): THREE.Vector3 =>
  target.set(layout[state][0] * 3, 2.35 + layout[state][1] * 1.6, BOARD_Z);

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.3, distance: 14, target: [0, 1.7, -0.4] },
  previewTime: 2.45,
  controls: [{ kind: 'action', id: 'attack', label: 'Press attack' }],
  readouts: [
    { id: 'state', label: 'State' },
    { id: 'event', label: 'Last event' },
  ],

  setup({ scene, palette, readout, label }) {
    // The board: one tile per state, one arrow per allowed change.
    const board = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 3.3), matte(palette.clay));
    board.position.set(0, 3.15, BOARD_Z - 0.02);
    board.receiveShadow = true;
    addEdges(board, palette.ink, 0.8, 1);
    scene.add(board);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), matte(palette.stone));
      leg.position.set(side * 4.1, 0.75, BOARD_Z - 0.1);
      scene.add(solid(leg));
    }

    const tiles = states.map((name) => {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(TILE.width, TILE.height, 0.3), matte(palette.stone));
      tileCentre(name, tile.position);
      addEdges(tile, palette.ink, 0.6);
      scene.add(solid(tile));
      label(stateNames[name], tile, [0, 10]);
      return { name, tile };
    });

    const from = new THREE.Vector3();
    const to = new THREE.Vector3();
    const along = new THREE.Vector3();
    for (const state of states) {
      for (const next of Object.values(transitions[state])) {
        tileCentre(state, from);
        tileCentre(next, to);
        along.subVectors(to, from).normalize();
        // Start and stop at the tile edges, and keep to one side so a pair of arrows does not overlap.
        const acrossTile = TILE.width / 2 / Math.abs(along.x || 1e-6);
        const upTile = TILE.height / 2 / Math.abs(along.y || 1e-6);
        const edge = Math.min(acrossTile, upTile) + 0.1;
        from.addScaledVector(along, edge);
        to.addScaledVector(along, -edge);
        for (const point of [from, to]) point.set(point.x + along.y * 0.15, point.y - along.x * 0.15, BOARD_Z + 0.2);
        const arrow = new Arrow(palette.ink, 2.5, 0.24);
        arrow.set(from, to);
        scene.add(arrow.object);
      }
    }

    // The course: a hurdle to jump and a post to hit at each end.
    scene.add(
      staticLine([new THREE.Vector3(-4.4, 0.012, COURSE_Z), new THREE.Vector3(4.4, 0.012, COURSE_Z)], palette.inkSoft, {
        width: 2,
        dotted: true,
      }),
    );
    const hurdle = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.55, 1), matte(palette.stone));
    hurdle.position.set(0, 0.275, COURSE_Z);
    addEdges(hurdle, palette.ink, 0.6);
    scene.add(solid(hurdle));
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.1, 24), matte(palette.neon));
      post.position.set(side * (END + 1), 0.55, COURSE_Z);
      scene.add(solid(post));
    }

    // The character faces along its own +X axis.
    const character = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.5).translate(0, 0.4, 0), matte(palette.red));
    addEdges(body, palette.ink, 0.6);
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.26), matte(palette.ink));
    eye.position.set(0.31, 0.58, 0);
    body.add(eye);
    const arm = new THREE.Group();
    arm.position.set(0.1, 0.5, 0.3);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.05).translate(0.55, 0, 0), matte(palette.ink));
    arm.add(blade);
    character.add(body, arm);
    scene.add(solid(character));
    // Notes about a press appear on the ground in front of the character.
    const noteAnchor = new THREE.Object3D();
    scene.add(noteAnchor);
    const note = label('', noteAnchor, [0, 26]);

    let state: State = 'idle';
    let stateClock = 0;
    let lastEvent = 'None yet';
    let noteClock = 0;
    let x = -END;
    let y = 0;
    let speedY = 0;
    let facing = -1;
    let attacked = false;
    let jumped = false;
    let airPress = false;

    /** The only way the state ever changes: look the event up in the table. */
    const send = (signal: Signal): void => {
      const next = transitions[state][signal];
      if (next) {
        lastEvent = `${signalNames[signal]}: ${stateNames[state]} to ${stateNames[next]}`;
        state = next;
        stateClock = 0;
      } else {
        lastEvent = `${signalNames[signal]}: ignored in ${stateNames[state]}`;
        note.setText(`Attack ignored: no arrow from ${stateNames[state]}`);
        noteClock = 1.6;
      }
    };

    /** The simulated player and the physics. They only ever send events. */
    const step = (dt: number): void => {
      const atEnd = Math.abs(x) > END - 0.01;
      if (state === 'idle') {
        if (atEnd && !attacked && stateClock > 0.5) {
          attacked = true;
          send('attack');
        } else if (stateClock > 0.4 && (attacked || !atEnd)) {
          if (atEnd) {
            facing = x > 0 ? -1 : 1;
            jumped = false;
            airPress = false;
          }
          send('move');
        }
      } else if (state === 'run') {
        x += facing * SPEED * dt;
        if (!jumped && facing * x > -TAKE_OFF) {
          jumped = true;
          speedY = JUMP_SPEED;
          send('jump');
        } else if (facing * x >= END) {
          x = facing * END;
          attacked = false;
          send('stop');
        }
      } else if (state === 'jump' || state === 'fall') {
        x += facing * SPEED * dt;
        speedY -= GRAVITY * dt;
        y = Math.max(0, y + speedY * dt);
        if (state === 'fall') {
          if (y <= 0) send('ground');
        } else if (!airPress && speedY < JUMP_SPEED * 0.55) {
          airPress = true;
          send('attack');
        } else if (speedY <= 0) {
          send('peak');
        }
      } else if (stateClock > (state === 'land' ? 0.22 : ATTACK_TIME)) {
        send('done');
      }
    };

    return {
      update(dt) {
        stateClock += dt;
        noteClock = Math.max(0, noteClock - dt);
        if (dt > 0) step(dt);

        character.position.set(x, y, COURSE_Z);
        noteAnchor.position.set(x, 0, COURSE_Z + 0.9);
        character.rotation.y = facing > 0 ? 0 : Math.PI;
        const stretch = state === 'land' ? 0.72 : state === 'jump' ? 1.12 : 1;
        body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
        body.rotation.z = state === 'run' ? -0.14 : 0;
        arm.visible = state === 'attack';
        arm.rotation.z = 1.9 - 2.5 * smoothstep(stateClock / (ATTACK_TIME * 0.7));

        // The active tile stands out from the board.
        for (const { name, tile } of tiles) {
          const active = name === state;
          tile.position.z = BOARD_Z + (active ? 0.55 : 0.15);
          tile.material.color.setHex(active ? palette.lilac : palette.stone);
        }
        note.setVisible(noteClock > 0);
        readout('state', stateNames[state]);
        readout('event', lastEvent);
      },
      onControl(id) {
        if (id === 'attack') send('attack');
      },
    };
  },
};

export default definition;
