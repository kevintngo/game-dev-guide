import * as THREE from 'three';
import { addEdges, circlePoints, clamp, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

const RING = 2.7;
/** Angle of the Input station on the ring. The token moves on from there to Update, then Draw. */
const FIRST = (150 * Math.PI) / 180;
const TILES = 5;
const PITCH = 0.72;
const ROW_Z = 0.3;
const SCREEN_Z = -3.9;
/** The part of a frame that the hop takes. */
const HOP = 0.22;
/** Above this frame rate the stages go by too quickly to name. */
const READABLE = 10;
const STAGE_TEXT = [
  ['Input: button is up', 'Input: button is down'],
  ['Update: nothing to do', 'Update: block moves'],
  ['Draw: same picture', 'Draw: new picture'],
] as const;

interface Station {
  pad: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  /** The plain name, shown while the token is elsewhere. */
  idle: LabelHandle;
  /** What the station is doing, shown while the token is in its stage. */
  busy: LabelHandle;
}

const stationAngle = (index: number): number => FIRST - (index * Math.PI * 2) / 3;
const tileX = (index: number): number => (index - (TILES - 1) / 2) * PITCH;
/** The scripted player holds the button for a short while every second frame. `at` counts frames. */
const held = (at: number): boolean => (at + 0.45) % 2 < 0.65;

const definition: DemoDefinition = {
  camera: { azimuth: 0.25, elevation: 0.6, distance: 15, target: [-0.3, 0.7, -0.8] },
  previewTime: 4.62,
  controls: [
    {
      kind: 'range',
      id: 'fps',
      label: 'Frames per second',
      min: 1,
      max: 30,
      step: 1,
      value: 1,
      format: (value) => `${value} fps`,
      describe: (value) => `${value} frames per second`,
    },
  ],
  readouts: [
    { id: 'frame', label: 'Frame' },
    { id: 'stage', label: 'Stage' },
    { id: 'time', label: 'Time per frame' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const box = (width: number, height: number, depth: number, color: number, x: number, y: number, z: number) => {
      const mesh = solid(new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), matte(color)));
      mesh.position.set(x, y, z);
      addEdges(mesh, palette.ink, 0.5);
      scene.add(mesh);
      return mesh;
    };
    /** A thin line on the floor from a station to the thing it works on. */
    const link = (station: number, x: number, z: number): void => {
      const angle = stationAngle(station);
      const from = new THREE.Vector3(Math.cos(angle) * RING, 0.01, Math.sin(angle) * RING);
      scene.add(staticLine([from, new THREE.Vector3(x, 0.01, z)], palette.inkSoft, { width: 2 }));
    };

    // The ring: three stations, and arrows that show which way the token runs.
    scene.add(staticLine(circlePoints(RING, 128, 0.012), palette.ink, { width: 2, dotted: true }));
    const stations = ['Input', 'Update', 'Draw'].map((name, index): Station => {
      const angle = stationAngle(index);
      const pad = box(1, 0.16, 1, palette.clay, Math.cos(angle) * RING, 0.08, Math.sin(angle) * RING);
      pad.rotation.y = -angle;
      const next = angle - Math.PI / 3;
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.36, 12), matte(palette.ink));
      arrow.position.set(Math.cos(next) * RING, 0.12, Math.sin(next) * RING);
      arrow.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, new THREE.Vector3(Math.sin(next), 0, -Math.cos(next)));
      scene.add(arrow);
      // Names and reports sit on the outside of the ring, clear of the tiles in the middle.
      // The long report beside Draw needs more room than the short name.
      const idle = label(name, pad, index === 2 ? [48, 10] : [0, 46]);
      const busy = label('', pad, index === 2 ? [100, 10] : [0, 46]);
      return { pad, idle, busy };
    });
    const token = solid(new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 18), matte(palette.blue)));
    scene.add(token);

    // The player's button, wired to the Input station.
    const buttonX = -3.9;
    const buttonZ = 1.6;
    const base = box(0.9, 0.2, 0.9, palette.stone, buttonX, 0.1, buttonZ);
    const cap = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.24, 28), matte(palette.red)));
    scene.add(cap);
    label('Button', base, [0, -30]);
    link(0, buttonX, buttonZ);

    // The world: a row of tiles, a block that hops along it and a flag on the goal tile.
    // The screen behind the ring shows a flat picture of the same row.
    box(4.3, 1.6, 0.14, palette.ink, 0, 1.3, SCREEN_Z);
    box(0.3, 0.5, 0.2, palette.ink, 0, 0.25, SCREEN_Z);
    box(4.06, 1.36, 0.04, palette.clay, 0, 1.3, SCREEN_Z + 0.07);
    for (let i = 0; i < TILES; i += 1) {
      const color = i === TILES - 1 ? palette.neon : palette.stone;
      box(0.62, 0.1, 0.62, color, tileX(i), 0.05, ROW_Z);
      box(0.62, 0.12, 0.03, color, tileX(i), 0.86, SCREEN_Z + 0.105);
    }
    box(0.04, 0.7, 0.04, palette.ink, tileX(TILES - 1) + 0.24, 0.45, ROW_Z - 0.24);
    box(0.28, 0.18, 0.03, palette.red, tileX(TILES - 1) + 0.4, 0.71, ROW_Z - 0.24);
    const block = box(0.44, 0.44, 0.44, palette.purple, 0, 0, ROW_Z);
    const picture = box(0.44, 0.44, 0.03, palette.lilac, 0, 1.14, SCREEN_Z + 0.105);
    label('World', new THREE.Vector3(0, 0, ROW_Z + 0.31), [0, 30]);
    label('Screen', new THREE.Vector3(-1.5, 2.1, SCREEN_Z), [0, -4]);
    link(1, tileX(TILES - 1) + 0.31, ROW_Z);
    link(2, 0, SCREEN_Z);

    let loop = 0;
    let done = 0;
    // What the game knows. Each value changes at one station only.
    let down = false;
    let tile = 0;
    let shown = 0;
    let from = 0;
    let movedAt = -1;
    let moved = false;
    let redrawn = false;

    /** Do the work of one station. Stage 0 is Input, 1 is Update and 2 is Draw. */
    const run = (index: number): void => {
      const stage = index % 3;
      if (stage === 0) {
        down = held(index / 3);
      } else if (stage === 1) {
        moved = down;
        if (!down) return;
        from = tile;
        tile = (tile + 1) % TILES;
        movedAt = index / 3;
      } else {
        redrawn = shown !== tile;
        shown = tile;
      }
    };

    return {
      update(dt) {
        const rate = number('fps');
        loop += dt * rate;
        while (done <= Math.floor(loop * 3)) {
          run(done);
          done += 1;
        }

        const frame = Math.floor(loop);
        const part = loop - frame;
        const stage = Math.min(2, Math.floor(part * 3));
        const angle = FIRST - part * Math.PI * 2;
        token.position.set(Math.cos(angle) * RING, 0.46, Math.sin(angle) * RING);

        const readable = rate <= READABLE;
        const happened = stage === 0 ? down : stage === 1 ? moved : redrawn;
        const text = STAGE_TEXT[stage]?.[happened ? 1 : 0] ?? '';
        for (let i = 0; i < stations.length; i += 1) {
          const station = stations[i];
          if (!station) continue;
          const active = readable && i === stage;
          station.idle.setVisible(!active);
          station.busy.setVisible(active);
          if (active) station.busy.setText(text);
          station.pad.material.color.setHex(active ? palette.yellow : palette.clay);
          station.pad.scale.y = active ? 1.8 : 1;
          station.pad.position.y = 0.08 * station.pad.scale.y;
        }

        // The button moves in real time. The block and its picture wait for their stations.
        cap.position.set(buttonX, held(loop) ? 0.25 : 0.34, buttonZ);
        const hop = clamp((loop - movedAt) / HOP, 0, 1);
        block.position.x = tileX(from) + (tileX(tile) - tileX(from)) * smoothstep(hop);
        block.position.y = 0.32 + Math.sin(hop * Math.PI) * 0.4;
        picture.position.x = tileX(shown);

        readout('frame', String(frame + 1));
        readout('stage', readable ? text : 'Too fast to read');
        readout('time', `${Math.round(1000 / rate)} ms`);
      },
    };
  },
};

export default definition;
