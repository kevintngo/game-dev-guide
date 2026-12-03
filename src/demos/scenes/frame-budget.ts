import * as THREE from 'three';
import { addEdges, clamp, damp, matte, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const BARS = 10;
const SPACING = 0.8;
/** Where the newest bar appears. */
const RIGHT = 3.2;
/** Seconds a bar takes to move one place. Real frames are far too quick to watch. */
const STEP = 0.5;
/** Height of one millisecond. */
const SCALE = 0.12;
const DEPTH = 0.7;
const PARTS = ['Input', 'Game logic', 'Physics', 'Drawing'] as const;

interface Bar {
  group: THREE.Group;
  parts: THREE.Mesh[];
  cap: THREE.Mesh;
  /** Milliseconds for each part. The physics entry is the cost of one body. */
  cost: [number, number, number, number];
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.28, elevation: 0.32, distance: 14, target: [0.2, 1.4, 0.9] },
  previewTime: 2.2,
  controls: [
    {
      kind: 'range',
      id: 'bodies',
      label: 'Physics load',
      min: 100,
      max: 700,
      step: 50,
      value: 300,
      format: (value) => `${value} bodies`,
      describe: (value) => `${value} moving bodies`,
    },
    {
      kind: 'choice',
      id: 'target',
      label: 'Target',
      value: '60',
      options: [
        { value: '60', label: '60 fps' },
        { value: '30', label: '30 fps' },
      ],
    },
  ],
  readouts: [
    { id: 'frame', label: 'Frame time' },
    { id: 'budget', label: 'Budget' },
    { id: 'missed', label: 'Missed frames' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    const random = createRandom(5);
    const tones = [palette.cyan, palette.blue, palette.yellow, palette.lilac];
    const box = new THREE.BoxGeometry(0.52, 1, DEPTH);
    const capShape = new THREE.BoxGeometry(0.66, 0.12, DEPTH + 0.14);
    const capMaterial = matte(palette.red);

    /** Make up the times for one frame. Every few frames the physics has a bad one. */
    let untilSpike = 2;
    const roll = (bar: Bar): void => {
      untilSpike -= 1;
      const spike = untilSpike <= 0;
      if (spike) untilSpike = 3 + Math.floor(random() * 4);
      bar.cost[0] = 0.7 + random() * 0.4;
      bar.cost[1] = 3.2 + random() * 1.1;
      bar.cost[2] = (0.01 + random() * 0.003) * (spike ? 2.6 + random() * 0.8 : 1);
      bar.cost[3] = 4.8 + random() * 1.3;
    };

    const bars: Bar[] = Array.from({ length: BARS }, () => {
      const group = new THREE.Group();
      const parts = tones.map((tone) => {
        const mesh = new THREE.Mesh(box, matte(tone));
        addEdges(mesh, palette.ink, 0.5);
        group.add(mesh);
        return mesh;
      });
      const cap = new THREE.Mesh(capShape, capMaterial);
      group.add(cap);
      scene.add(solid(group));
      const bar: Bar = { group, parts, cap, cost: [0, 0, 0, 0] };
      roll(bar);
      return bar;
    });

    // A key in front names the four parts, left to right in the order they are stacked.
    PARTS.forEach((name, index) => {
      const block = solid(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), matte(tones[index] ?? palette.ink)));
      block.position.set((index - 1.5) * 2.6 - 0.3, 0.22, 2.9);
      addEdges(block, palette.ink, 0.5);
      scene.add(block);
      label(name, block, [0, 36]);
    });

    // The budget: a rail around the row at the height a frame may reach.
    const left = RIGHT - BARS * SPACING - 0.2;
    const right = RIGHT + 2;
    const side = DEPTH / 2 + 0.14;
    const rail = staticLine(
      [
        new THREE.Vector3(left, 0, side),
        new THREE.Vector3(right, 0, side),
        new THREE.Vector3(right, 0, -side),
        new THREE.Vector3(left, 0, -side),
        new THREE.Vector3(left, 0, side),
      ],
      palette.ink,
      { width: 2.5 },
    );
    const railEnd = new THREE.Object3D();
    railEnd.position.set(RIGHT + 1.3, 0, -side);
    rail.add(railEnd);
    scene.add(rail);
    label('Budget', railEnd, [0, -6]);

    const missedAnchor = new THREE.Object3D();
    const missedLabel = label('Missed', missedAnchor, [0, -6]);

    let clock = 0;
    let head = 0;

    return {
      update(dt) {
        clock += dt;
        while (clock >= STEP) {
          clock -= STEP;
          // The oldest bar leaves the row and comes back as the newest frame.
          head = (head + BARS - 1) % BARS;
          const recycled = bars[head];
          if (recycled) roll(recycled);
        }
        const phase = clock / STEP;
        const bodies = number('bodies');
        const budget = 1000 / Number(text('target'));
        const railY = budget * SCALE;
        rail.position.y = dt === 0 ? railY : rail.position.y + (railY - rail.position.y) * damp(12, dt);

        let missed = 0;
        let newest = 0;
        let flagged = BARS;
        for (let i = 0; i < BARS; i += 1) {
          const bar = bars[i];
          if (!bar) continue;
          const place = (i - head + BARS) % BARS;
          let total = 0;
          for (let p = 0; p < PARTS.length; p += 1) {
            const part = bar.parts[p];
            if (!part) continue;
            const ms = (bar.cost[p] ?? 0) * (p === 2 ? bodies : 1);
            part.scale.y = ms * SCALE;
            part.position.y = (total + ms / 2) * SCALE;
            total += ms;
          }
          const over = total > budget;
          if (over) missed += 1;
          if (place === 0) newest = total;
          bar.cap.visible = over;
          bar.cap.position.y = total * SCALE + 0.06;

          // The newest bar grows in on the right and the oldest shrinks away on the left.
          const x = RIGHT - (place + phase) * SPACING;
          const grow = place === 0 ? clamp(phase * 3, 0.02, 1) : place === BARS - 1 ? clamp((1 - phase) * 3, 0.02, 1) : 1;
          bar.group.position.x = x;
          bar.group.scale.y = grow;
          if (over && place < flagged) {
            flagged = place;
            missedAnchor.position.set(x, (total * SCALE + 0.12) * grow, 0);
          }
        }

        missedLabel.setVisible(flagged < BARS);
        readout('frame', `${newest.toFixed(1)} ms`);
        readout('budget', `${budget.toFixed(1)} ms`);
        readout('missed', `${missed} of the last ${BARS}`);
      },
    };
  },
};

export default definition;
