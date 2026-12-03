import * as THREE from 'three';
import { Polyline, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** Each screen is a square of large cells. */
const CELLS = 15;
const CELL = 0.2;
const HALF = (CELLS * CELL) / 2;
const SCREEN_Y = HALF + 0.12;
const SCREEN_Z = -0.5;
const LEFT_X = -3.3;
const RIGHT_X = 0.2;
/** The cell that is shown enlarged, and the enlarged copy. */
const MARKED = 7;
const ZOOM = { x: 3.55, y: 2.25, size: 1.9 };
/** The shape turns about a point just off the centre of the marked cell, so one edge always crosses it. */
const PIVOT = { x: 0.22 * CELL, y: 0.14 * CELL };
const SHAPE = [[-1.3, 0], [1.3, 0], [0.2, -1.2]] as const;

/** Where the sample points sit inside one pixel, from 0 to 1 on each axis. */
type Pattern = readonly (readonly [number, number])[];
const SINGLE: Pattern = [[0.5, 0.5]];
const PATTERNS: Record<string, Pattern> = {
  '2': [[0.25, 0.25], [0.75, 0.75]],
  '4': [[0.375, 0.125], [0.875, 0.375], [0.125, 0.625], [0.625, 0.875]],
  '16': Array.from({ length: 16 }, (_, index) => [((index % 4) + 0.5) / 4, (Math.floor(index / 4) + 0.5) / 4] as const),
};

const definition: DemoDefinition = {
  camera: { azimuth: 0.24, elevation: 0.24, distance: 12.5, target: [-0.2, 1.75, 0] },
  previewTime: 1,
  controls: [
    {
      kind: 'choice',
      id: 'samples',
      label: 'Samples per pixel',
      value: '4',
      options: [
        { value: '2', label: '2' },
        { value: '4', label: '4' },
        { value: '16', label: '16' },
      ],
    },
    { kind: 'toggle', id: 'outline', label: 'Show the true edge', value: true },
  ],
  readouts: [
    { id: 'share', label: 'Marked pixel covered' },
    { id: 'tones', label: 'Tones a pixel can take' },
    { id: 'cost', label: 'Samples per frame' },
  ],

  setup({ scene, palette, text, flag, readout, label }) {
    const cells = new THREE.InstancedMesh(new THREE.BoxGeometry(CELL * 0.92, CELL * 0.92, 0.08), matte(palette.white), CELLS * CELLS * 2);
    cells.frustumCulled = false;
    cells.castShadow = true;
    const placer = new THREE.Object3D();
    for (const [panel, x] of [LEFT_X, RIGHT_X].entries()) {
      const board = solid(new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 0.2, HALF * 2 + 0.2, 0.1), matte(palette.ink)));
      board.position.set(x, SCREEN_Y, SCREEN_Z - 0.07);
      scene.add(board);
      for (let i = 0; i < CELLS * CELLS; i += 1) {
        placer.position.set(x + ((i % CELLS) + 0.5) * CELL - HALF, SCREEN_Y + (Math.floor(i / CELLS) + 0.5) * CELL - HALF, SCREEN_Z);
        placer.updateMatrix();
        cells.setMatrixAt(panel * CELLS * CELLS + i, placer.matrix);
      }
    }
    scene.add(cells);
    label('One sample per pixel', new THREE.Vector3(LEFT_X, SCREEN_Y + HALF + 0.15, SCREEN_Z), [0, -4]);
    const rightLabel = label('', new THREE.Vector3(RIGHT_X, SCREEN_Y + HALF + 0.15, SCREEN_Z), [0, -4]);

    // The true shape, drawn as a thin outline in front of each screen.
    const outlines = [LEFT_X, RIGHT_X].map((x) => {
      const points = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
      const line = new Polyline(4, palette.ink, { width: 2 });
      scene.add(line.object);
      return { x, line, points, loop: [...points, points[0]] };
    });

    // A frame round the marked cell, and two guide lines to its enlarged copy.
    const front = SCREEN_Z + 0.07;
    const cellLeft = RIGHT_X + MARKED * CELL - HALF;
    const cellBottom = SCREEN_Y + MARKED * CELL - HALF;
    const frame = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]].map(([u, v]) => new THREE.Vector3(cellLeft + (u ?? 0) * CELL, cellBottom + (v ?? 0) * CELL, front));
    scene.add(staticLine(frame, palette.ink, { width: 3.5 }));
    for (const side of [-1, 1]) {
      const from = new THREE.Vector3(cellLeft + CELL, cellBottom + (side > 0 ? CELL : 0), front);
      const to = new THREE.Vector3(ZOOM.x - ZOOM.size / 2, ZOOM.y + (side * ZOOM.size) / 2, front);
      scene.add(staticLine([from, to], palette.inkSoft, { width: 2, dotted: true }));
    }

    // The enlarged cell: its covered part, the edge that crosses it and its sample points.
    const zoom = new THREE.Group();
    zoom.position.set(ZOOM.x, ZOOM.y, SCREEN_Z);
    const backing = solid(new THREE.Mesh(new THREE.BoxGeometry(ZOOM.size + 0.16, ZOOM.size + 0.16, 0.1), matte(palette.ink)));
    backing.position.z = -0.07;
    const face = new THREE.Mesh(new THREE.BoxGeometry(ZOOM.size, ZOOM.size, 0.08), matte(palette.clay));
    const stand = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, ZOOM.y, 12), matte(palette.ink)));
    stand.position.set(0, -ZOOM.y / 2, -0.14);
    const coverPosition = new THREE.BufferAttribute(new Float32Array(12 * 3), 3);
    const coverGeometry = new THREE.BufferGeometry().setAttribute('position', coverPosition);
    const cover = new THREE.Mesh(coverGeometry, new THREE.MeshBasicMaterial({ color: palette.purple, side: THREE.DoubleSide }));
    cover.position.z = 0.045;
    cover.frustumCulled = false;
    const edgeLine = new Polyline(2, palette.ink, { width: 3 });
    const edgePoints = [new THREE.Vector3(), new THREE.Vector3()];
    const lit = new THREE.MeshBasicMaterial({ color: palette.neon });
    const unlit = new THREE.MeshBasicMaterial({ color: palette.inkSoft });
    const dots = Array.from({ length: 16 }, () => {
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 24), unlit);
      zoom.add(dot);
      return dot;
    });
    // The tone the marked pixel ends up with on the right-hand screen.
    const swatchPaint = matte(palette.white);
    const swatch = solid(new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), swatchPaint));
    swatch.position.set(ZOOM.x, 0.3, SCREEN_Z + 1.2);
    zoom.add(backing, face, stand, cover, edgeLine.object);
    scene.add(zoom, swatch);
    label('Marked pixel, enlarged', new THREE.Vector3(ZOOM.x, ZOOM.y + ZOOM.size / 2 + 0.15, SCREEN_Z), [0, -4]);
    label('Tone drawn', swatch, [0, -30]);

    const blank = new THREE.Color(palette.clay);
    const full = new THREE.Color(palette.purple);
    const tone = new THREE.Color();
    const clip: number[] = new Array<number>(12).fill(0);
    const putCorner = (slot: number, vertex: number): void => {
      coverPosition.setXYZ(slot, (clip[vertex * 2] ?? 0) * ZOOM.size, (clip[vertex * 2 + 1] ?? 0) * ZOOM.size, 0);
    };
    let angle = 0.2;
    let cos = 1;
    let sin = 0;

    /** How far a point on a screen is above the long edge of the shape, in the shape's own frame. */
    const above = (x: number, y: number): number => -(x - PIVOT.x) * sin + (y - PIVOT.y) * cos;
    const along = (x: number, y: number): number => (x - PIVOT.x) * cos + (y - PIVOT.y) * sin;
    const side = (a: readonly [number, number], b: readonly [number, number], x: number, y: number): number =>
      (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
    const covered = (x: number, y: number): boolean => {
      const u = along(x, y);
      const v = above(x, y);
      return v <= 0 && side(SHAPE[1], SHAPE[2], u, v) <= 0 && side(SHAPE[2], SHAPE[0], u, v) <= 0;
    };
    const share = (column: number, row: number, pattern: Pattern): number => {
      let hits = 0;
      for (const [sx, sy] of pattern) {
        if (covered((column + sx) * CELL - HALF, (row + sy) * CELL - HALF)) hits += 1;
      }
      return hits;
    };

    return {
      update(dt) {
        angle += dt * 0.16;
        cos = Math.cos(angle);
        sin = Math.sin(angle);
        const pattern = PATTERNS[text('samples')] ?? SINGLE;

        for (let i = 0; i < CELLS * CELLS; i += 1) {
          const column = i % CELLS;
          const row = Math.floor(i / CELLS);
          cells.setColorAt(i, share(column, row, SINGLE) > 0 ? full : blank);
          cells.setColorAt(CELLS * CELLS + i, tone.copy(blank).lerp(full, share(column, row, pattern) / pattern.length));
        }
        if (cells.instanceColor) cells.instanceColor.needsUpdate = true;

        for (const outline of outlines) {
          outline.line.object.visible = flag('outline');
          for (let i = 0; i < 3; i += 1) {
            const [u, v] = SHAPE[i] ?? SHAPE[0];
            outline.points[i]?.set(outline.x + PIVOT.x + u * cos - v * sin, SCREEN_Y + PIVOT.y + u * sin + v * cos, front);
          }
          outline.line.set(outline.loop);
        }

        // Cut the enlarged cell along the edge. Walk its four corners and keep the covered part.
        let kept = 0;
        for (let i = 0; i < 4; i += 1) {
          const ax = i === 1 || i === 2 ? 0.5 : -0.5;
          const ay = i >= 2 ? 0.5 : -0.5;
          const bx = i === 0 || i === 1 ? 0.5 : -0.5;
          const by = i === 1 || i === 2 ? 0.5 : -0.5;
          const da = above(ax * CELL, ay * CELL);
          const db = above(bx * CELL, by * CELL);
          if (da <= 0) {
            clip[kept * 2] = ax;
            clip[kept * 2 + 1] = ay;
            kept += 1;
          }
          if ((da <= 0) !== (db <= 0)) {
            const t = da / (da - db);
            const x = ax + (bx - ax) * t;
            const y = ay + (by - ay) * t;
            clip[kept * 2] = x;
            clip[kept * 2 + 1] = y;
            edgePoints[da <= 0 ? 1 : 0]?.set(x * ZOOM.size, y * ZOOM.size, 0.06);
            kept += 1;
          }
        }
        const fan = Math.max(0, kept - 2);
        for (let i = 0; i < fan; i += 1) {
          putCorner(i * 3, 0);
          putCorner(i * 3 + 1, i + 1);
          putCorner(i * 3 + 2, i + 2);
        }
        coverPosition.needsUpdate = true;
        coverGeometry.setDrawRange(0, fan * 3);
        edgeLine.set(edgePoints);

        // Sample points of the marked cell: large and bright where the shape covers them.
        let hits = 0;
        for (let i = 0; i < dots.length; i += 1) {
          const dot = dots[i];
          const sample = pattern[i];
          if (!dot) continue;
          dot.visible = sample !== undefined;
          if (!sample) continue;
          const on = covered((MARKED + sample[0]) * CELL - HALF, (MARKED + sample[1]) * CELL - HALF);
          if (on) hits += 1;
          dot.material = on ? lit : unlit;
          dot.position.set((sample[0] - 0.5) * ZOOM.size, (sample[1] - 0.5) * ZOOM.size, 0.07);
          dot.scale.setScalar(on ? 1 : 0.5);
        }
        swatchPaint.color.copy(blank).lerp(full, hits / pattern.length);

        rightLabel.setText(`${pattern.length} samples per pixel`);
        readout('share', `${hits} of ${pattern.length} (${Math.round((hits / pattern.length) * 100)}%)`);
        readout('tones', String(pattern.length + 1));
        readout('cost', (CELLS * CELLS * pattern.length).toLocaleString('en'));
      },
      dispose() {
        lit.dispose();
        unlit.dispose();
      },
    };
  },
};

export default definition;
