import * as THREE from 'three';
import { addEdges, damp, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const COLUMN_GAP = 1.4;
const ROW_GAP = 0.7;
const TABLE_X = -4.3;
const FIRST_Z = -2.1;
const LANE = { start: 1.5, end: 4.7 };
const ROW_TIME = 0.24;
const PAUSE = 0.35;

const COMPONENTS = ['Position', 'Velocity', 'Spin', 'Health'] as const;
/** One row per entity, one letter per component it has. An entity is nothing more than this row and its number. */
const ENTITIES = ['PVSH', 'PV-H', 'P-SH', 'PV--', 'P--H', 'PVS-', 'P-S-', 'P--H'] as const;
const ROWS = ENTITIES.length;
/** A system names the components it needs, and runs on every entity that has them all. */
const SYSTEMS = [
  { id: 'movement', name: 'Movement', needs: [0, 1] },
  { id: 'spin', name: 'Spin', needs: [2] },
] as const;
/** The entity that the toggle gives a velocity to, counted from 0. */
const GIFTED = 2;

/** The data inside the components: where each entity starts, how far it moves and how far it turns on each pass. */
const STARTS = [1.9, 3.4, 2.5, 4.2, 3, 2.2, 3.8, 2.8];
const STEPS = [0.8, 0.55, 0.7, 0.9, 0.6, 0.65, 0.5, 0.6];
const TURNS = [0.9, 0.8, 1.2, 0.8, 0.8, 0.7, 1.1, 0.8];

const rowZ = (row: number): number => FIRST_Z + row * ROW_GAP;
const columnX = (column: number): number => TABLE_X + column * COLUMN_GAP;

const definition: DemoDefinition = {
  camera: { azimuth: 0.12, elevation: 0.82, distance: 14, target: [-0.2, 0, -0.4] },
  previewTime: 0.85,
  controls: [{ kind: 'toggle', id: 'gift', label: 'Give entity 3 a velocity', value: false }],
  readouts: [
    { id: 'system', label: 'System running' },
    { id: 'movement', label: 'Movement matched' },
    { id: 'spin', label: 'Spin matched' },
  ],

  setup({ scene, palette, flag, readout, label }) {
    const has = ENTITIES.map((row) => [...row].map((letter) => letter !== '-'));
    const matches = (needs: readonly number[], row: number): boolean => {
      for (const column of needs) if (has[row]?.[column] !== true) return false;
      return true;
    };

    // The table: a raised tile where an entity has the component, an empty outline where it does not.
    const tileShape = new THREE.BoxGeometry(1.05, 0.16, 0.46).translate(0, 0.08, 0);
    const slotShape = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.05, 0.01, 0.46));
    const slotMaterial = new THREE.LineBasicMaterial({ color: palette.inkSoft });
    const tones = [palette.blue, palette.red, palette.purple, palette.neon];
    const tiles = has.map((row, r) =>
      row.map((_, column) => {
        const slot = new THREE.LineSegments(slotShape, slotMaterial);
        slot.position.set(columnX(column), 0.012, rowZ(r));
        const tile = new THREE.Mesh(tileShape, matte(tones[column] ?? palette.blue));
        tile.position.set(columnX(column), 0, rowZ(r));
        tile.visible = row[column] === true;
        addEdges(tile, palette.ink, 0.5);
        scene.add(slot, solid(tile));
        return tile;
      }),
    );
    const giftTile = tiles[GIFTED]?.[1];
    // The column names sit on two levels, so that neighbours never run into each other.
    COMPONENTS.forEach((name, column) => label(name, new THREE.Vector3(columnX(column), 0, FIRST_Z - 1.5), [0, column % 2 === 0 ? -26 : 0]));
    label('Entities', new THREE.Vector3((LANE.start + LANE.end) / 2, 0, FIRST_Z - 1.5), [0, 0]);

    // The entities: a shape and a number each. Everything else about them is in the table.
    const shapes = [
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      new THREE.CylinderGeometry(0.27, 0.27, 0.4, 3),
      new THREE.OctahedronGeometry(0.3),
      new THREE.CylinderGeometry(0.26, 0.26, 0.4, 5),
      new THREE.BoxGeometry(0.5, 0.3, 0.3),
      new THREE.ConeGeometry(0.3, 0.46, 4),
      new THREE.BoxGeometry(0.32, 0.5, 0.32),
      new THREE.CylinderGeometry(0.26, 0.26, 0.36, 6),
    ];
    const entities = shapes.map((shape, row) => {
      const mesh = new THREE.Mesh(shape, matte(palette.yellow, { flatShading: true }));
      mesh.position.set(STARTS[row] ?? LANE.start, 0.3, rowZ(row));
      addEdges(mesh, palette.ink, 0.8);
      scene.add(
        solid(mesh),
        staticLine(
          [new THREE.Vector3(LANE.start - 0.3, 0.012, rowZ(row)), new THREE.Vector3(LANE.end + 0.3, 0.012, rowZ(row))],
          palette.inkSoft,
          { width: 2, dotted: true },
        ),
      );
      label(String(row + 1), mesh, [-28, 11]);
      return { mesh, x: mesh.position.x, step: STEPS[row] ?? 0.6, angle: 0, turn: TURNS[row] ?? 0.8 };
    });

    // Each system reads the table through a frame that covers only the columns it needs.
    const heads = SYSTEMS.map((system) => {
      const left = columnX(system.needs[0]) - 0.62;
      const right = columnX(system.needs[system.needs.length - 1] ?? 0) + 0.62;
      const corners = [[left, -0.3], [right, -0.3], [right, 0.3], [left, 0.3], [left, -0.3]];
      const frame = staticLine(corners.map(([x, z]) => new THREE.Vector3(x, 0.22, z)), palette.ink, { width: 4 });
      const anchor = new THREE.Object3D();
      anchor.position.set((left + right) / 2, 0.22, 0);
      frame.add(anchor);
      scene.add(frame);
      return { system, frame, text: label('', anchor, [0, -16]), match: `${system.name}: match`, skip: `${system.name}: skip` };
    });

    let clock = 0;
    let lastVisit = -1;

    return {
      update(dt) {
        // Adding a component is the only change: one more tile in the table.
        const gifted = has[GIFTED];
        if (gifted && giftTile) giftTile.visible = gifted[1] = flag('gift');

        // The systems take turns. Each one passes down the table, one row at a time.
        clock += dt;
        const passTime = ROWS * ROW_TIME + PAUSE;
        const turn = Math.floor(clock / passTime) % SYSTEMS.length;
        const within = clock % passTime;
        const row = Math.floor(within / ROW_TIME);
        const system = SYSTEMS[turn] ?? SYSTEMS[0];
        const working = row < ROWS;
        const matched = working && matches(system.needs, row);

        // On arriving at a row that has every component it needs, the system changes that entity's data.
        const visit = turn * ROWS + row;
        const entity = entities[row];
        if (working && visit !== lastVisit && matched && entity) {
          if (system.id === 'spin') entity.angle += entity.turn;
          else {
            if (entity.x + entity.step > LANE.end || entity.x + entity.step < LANE.start) entity.step = -entity.step;
            entity.x += entity.step;
          }
        }
        lastVisit = visit;

        for (const head of heads) {
          const active = working && head.system === system;
          head.frame.visible = active;
          head.text.setVisible(active);
          if (!active) continue;
          const slide = row === 0 ? 1 : smoothstep((within / ROW_TIME - row) * 3);
          head.frame.position.z = rowZ(row) - ROW_GAP * (1 - slide);
          head.text.setText(matched ? head.match : head.skip);
        }

        const ease = damp(14, dt);
        for (const item of entities) {
          item.mesh.position.x += (item.x - item.mesh.position.x) * ease;
          item.mesh.rotation.y += (item.angle - item.mesh.rotation.y) * ease;
        }

        readout('system', working ? system.name : 'Between passes');
        for (const each of SYSTEMS) {
          let count = 0;
          for (let index = 0; index < ROWS; index += 1) if (matches(each.needs, index)) count += 1;
          readout(each.id, `${count} of ${ROWS}`);
        }
      },
    };
  },
};

export default definition;
