import * as THREE from 'three';
import { Polyline, clamp, createCameraModel, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** The panel of cells that stands for the screen. */
const SCREEN = { width: 5.6, height: 3.5, y: 1.87, z: -2.4 };
const FRONT = SCREEN.z + 0.06;
const EYE = new THREE.Vector3(0, SCREEN.y, 2.5);
const MAX_CELLS = 40 * 25;
/** One run: the triangle turns, the cells are tested one by one, then the picture holds. */
const MOVE = 0.9;
const SCAN = 4.5;
const HOLD = 1.4;

const definition: DemoDefinition = {
  camera: { azimuth: 0.62, elevation: 0.36, distance: 12.5, target: [0.6, 1.8, -0.4] },
  previewTime: 3.6,
  controls: [
    {
      kind: 'choice',
      id: 'method',
      label: 'Method',
      value: 'raster',
      options: [
        { value: 'raster', label: 'Rasterise' },
        { value: 'trace', label: 'Ray trace' },
      ],
    },
    {
      kind: 'range',
      id: 'across',
      label: 'Pixels across',
      min: 8,
      max: 40,
      step: 4,
      value: 16,
      format: (value) => String(value),
      describe: (value) => `${value} pixels across`,
    },
  ],
  readouts: [
    { id: 'filled', label: 'Pixels filled' },
    { id: 'tests', label: 'Tests so far' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    const board = solid(new THREE.Mesh(new THREE.BoxGeometry(SCREEN.width + 0.2, SCREEN.height + 0.2, 0.1), matte(palette.ink)));
    board.position.set(0, SCREEN.y, SCREEN.z - 0.07);
    const grid = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 0.08), matte(palette.white), MAX_CELLS);
    grid.frustumCulled = false;
    grid.castShadow = true;
    const marker = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.03), new THREE.MeshBasicMaterial({ color: palette.red }));
    scene.add(board, grid, marker);

    const blank = new THREE.Color(palette.clay);
    const missed = new THREE.Color(palette.stone);
    const filled = new THREE.Color(palette.purple);
    for (let i = 0; i < MAX_CELLS; i += 1) grid.setColorAt(i, blank);

    // The eye: a camera prop whose lens tip is the point every ray starts from.
    const prop = createCameraModel(palette.ink, palette.cyan);
    prop.position.set(EYE.x, EYE.y, EYE.z + 0.63);
    const post = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, EYE.y - 0.2, 12), matte(palette.ink)));
    post.position.set(EYE.x, (EYE.y - 0.2) / 2, EYE.z + 0.63);
    scene.add(prop, post);
    label('Eye', prop, [0, -24]);

    // The triangle floats between the eye and the screen.
    const shape = new THREE.Group();
    shape.position.set(0.1, SCREEN.y + 0.05, 0.4);
    const local = [new THREE.Vector3(-0.55, -0.36, 0), new THREE.Vector3(0.6, -0.27, 0), new THREE.Vector3(0, 0.52, 0)] as const;
    const face = new THREE.BufferGeometry().setFromPoints([...local]);
    face.computeVertexNormals();
    shape.add(
      solid(new THREE.Mesh(face, matte(palette.lilac, { side: THREE.DoubleSide })), true, false),
      staticLine([...local, local[0]], palette.ink, { width: 2.5 }),
    );
    scene.add(shape);
    label('Triangle', shape, [0, -40]);
    const question = label('', new THREE.Vector3(0, SCREEN.y + SCREEN.height / 2 + 0.15, SCREEN.z), [0, -4]);

    const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const flat = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const box = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const pixel = new THREE.Vector3();
    const hitPoint = new THREE.Vector3();
    const ray = new THREE.Ray();
    const placer = new THREE.Object3D();

    // Rasterise: the three corners projected onto the screen, and the box of cells around them.
    const outline = new Polyline(4, palette.ink, { width: 3 });
    const outlinePoints = [flat[0], flat[1], flat[2], flat[0]];
    const boxLine = new Polyline(5, palette.ink, { width: 1.6, opacity: 0.55 });
    const boxPoints = [box[0], box[1], box[2], box[3], box[0]];
    const sights = flat.map((point) => ({ line: new Polyline(2, palette.ink, { width: 1.4, opacity: 0.35 }), points: [EYE, point] }));
    // Ray trace: the ray through the cell being tested, and the spot where it lands on the triangle.
    const rayLine = new Polyline(2, palette.red, { width: 2.5 });
    const rayPoints = [EYE, pixel];
    const hitDot = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ color: palette.red }));
    scene.add(outline.object, boxLine.object, rayLine.object, hitDot, ...sights.map((sight) => sight.line.object));

    let across = 0;
    let rows = 0;
    let cell = 0;
    let clock = 0;
    let run = 0;

    const layout = (count: number): void => {
      across = count;
      rows = Math.round(count * 0.625);
      cell = Math.min(SCREEN.width / across, SCREEN.height / rows);
      for (let i = 0; i < across * rows; i += 1) {
        placer.position.set(((i % across) + 0.5 - across / 2) * cell, SCREEN.y + (rows / 2 - Math.floor(i / across) - 0.5) * cell, SCREEN.z);
        placer.scale.set(cell * 0.9, cell * 0.9, 1);
        placer.updateMatrix();
        grid.setMatrixAt(i, placer.matrix);
      }
      grid.count = across * rows;
      grid.instanceMatrix.needsUpdate = true;
    };

    const centreOf = (column: number, row: number): THREE.Vector3 =>
      pixel.set((column + 0.5 - across / 2) * cell, SCREEN.y + (rows / 2 - row - 0.5) * cell, FRONT);

    /** Which side of the line from a to b the point lies on. */
    const edge = (a: THREE.Vector3, b: THREE.Vector3, point: THREE.Vector3): number =>
      (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);

    const insideEdges = (point: THREE.Vector3): boolean => {
      const first = edge(flat[0], flat[1], point);
      const second = edge(flat[1], flat[2], point);
      const third = edge(flat[2], flat[0], point);
      return (first >= 0 && second >= 0 && third >= 0) || (first <= 0 && second <= 0 && third <= 0);
    };

    const rayHits = (point: THREE.Vector3): boolean => {
      ray.origin.copy(EYE);
      ray.direction.subVectors(point, EYE).normalize();
      return ray.intersectTriangle(corner[0], corner[1], corner[2], false, hitPoint) !== null;
    };

    return {
      update(dt) {
        clock += dt;
        if (clock > MOVE + SCAN + HOLD) {
          clock = 0;
          run += 1;
        }
        if (number('across') !== across) layout(number('across'));
        const tracing = text('method') === 'trace';

        // The triangle turns to a new pose at the start of each run, then holds still.
        shape.rotation.set(0, 0.3, 0.4 + (run - 1 + smoothstep(clock / MOVE)) * 0.8);
        shape.updateMatrixWorld();
        let left = Infinity;
        let right = -Infinity;
        let bottom = Infinity;
        let top = -Infinity;
        for (let i = 0; i < 3; i += 1) {
          const world = corner[i] ?? corner[0];
          const onScreen = flat[i] ?? flat[0];
          world.copy(local[i] ?? local[0]).applyMatrix4(shape.matrixWorld);
          // Project the corner: follow the line from the eye through it until it meets the screen.
          onScreen.copy(world).sub(EYE).multiplyScalar((FRONT - EYE.z) / (world.z - EYE.z)).add(EYE);
          left = Math.min(left, onScreen.x);
          right = Math.max(right, onScreen.x);
          bottom = Math.min(bottom, onScreen.y);
          top = Math.max(top, onScreen.y);
        }

        // Ray tracing visits every cell. Rasterising only visits the box of cells around the triangle.
        const firstColumn = tracing ? 0 : clamp(Math.floor(left / cell + across / 2), 0, across - 1);
        const lastColumn = tracing ? across - 1 : clamp(Math.floor(right / cell + across / 2), 0, across - 1);
        const firstRow = tracing ? 0 : clamp(Math.floor(rows / 2 - (top - SCREEN.y) / cell), 0, rows - 1);
        const lastRow = tracing ? rows - 1 : clamp(Math.floor(rows / 2 - (bottom - SCREEN.y) / cell), 0, rows - 1);
        const columns = lastColumn - firstColumn + 1;
        const total = columns * (lastRow - firstRow + 1);
        const tested = Math.floor(clamp((clock - MOVE) / SCAN, 0, 1) * total);

        let count = 0;
        for (let i = 0; i < across * rows; i += 1) grid.setColorAt(i, blank);
        for (let n = 0; n < tested; n += 1) {
          const column = firstColumn + (n % columns);
          const row = firstRow + Math.floor(n / columns);
          const hit = tracing ? rayHits(centreOf(column, row)) : insideEdges(centreOf(column, row));
          if (hit) count += 1;
          grid.setColorAt(row * across + column, hit ? filled : missed);
        }
        if (grid.instanceColor) grid.instanceColor.needsUpdate = true;

        // The red marker sits on the cell being tested now.
        const scanning = clock > MOVE && tested < total;
        marker.visible = scanning;
        centreOf(firstColumn + (tested % columns), firstRow + Math.floor(tested / columns));
        marker.position.copy(pixel);
        marker.scale.set(cell, cell, 1);
        const hitNow = scanning && tracing && rayHits(pixel);
        rayLine.object.visible = scanning && tracing;
        rayLine.set(rayPoints);
        hitDot.visible = hitNow;
        hitDot.position.copy(hitPoint);

        outline.object.visible = !tracing;
        boxLine.object.visible = !tracing;
        const x0 = (firstColumn - across / 2) * cell;
        const x1 = (lastColumn + 1 - across / 2) * cell;
        const y0 = SCREEN.y + (rows / 2 - firstRow) * cell;
        const y1 = SCREEN.y + (rows / 2 - lastRow - 1) * cell;
        box[0].set(x0, y0, FRONT + 0.02);
        box[1].set(x1, y0, FRONT + 0.02);
        box[2].set(x1, y1, FRONT + 0.02);
        box[3].set(x0, y1, FRONT + 0.02);
        boxLine.set(boxPoints);
        outline.set(outlinePoints);
        for (const sight of sights) {
          sight.line.object.visible = !tracing;
          sight.line.set(sight.points);
        }

        question.setText(tracing ? 'Does the ray hit the triangle?' : 'Is the centre inside all three edges?');
        readout('filled', String(count));
        readout('tests', `${tested} of ${total}`);
      },
    };
  },
};

export default definition;
