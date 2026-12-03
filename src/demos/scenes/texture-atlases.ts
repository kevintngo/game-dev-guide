import * as THREE from 'three';
import { Polyline, addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import { createRandom } from '../kit/noise.ts';
import type { DemoDefinition } from '../kit/types.ts';

const KINDS = 6;
const COLUMNS = 6;
const CARDS = 24;
const CARD = 0.56;
const PITCH = 0.68;
const BOARD = { x: 2.4, z: 1, top: 0.12 };
const SWATCH = 0.64;
const WALL_Z = -1.8;
/** Texels along one side of a picture. */
const TILE = 32;
const HOLD = 1.6;
const CORNERS: readonly (readonly [number, number])[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]];

/** Six pictures, each a few filled rectangles on an 8 by 8 grid: left, top, width, height. */
const PICTURES: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[2, 2, 4, 4]],
  [[3, 1, 2, 6], [1, 3, 6, 2]],
  [[1, 1, 6, 2], [1, 5, 6, 2]],
  [[1, 1, 2, 2], [5, 1, 2, 2], [1, 5, 2, 2], [5, 5, 2, 2]],
  [[1, 5, 6, 2], [3, 3, 4, 2], [5, 1, 2, 2]],
  [[1, 1, 6, 1], [1, 6, 6, 1], [1, 2, 1, 4], [6, 2, 1, 4]],
];

interface Side {
  atlas: boolean;
  cards: THREE.Mesh[];
  /** Where each picture's own texture, or its region of the atlas, hangs on the wall. */
  slots: THREE.Vector3[];
  pegs: THREE.InstancedMesh;
  cursor: THREE.Object3D;
  ring: THREE.Object3D;
  beam: Polyline;
  beamPoints: [THREE.Vector3, THREE.Vector3];
}

const css = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;

/** A canvas holding a grid of pictures, as a texture with hard texel edges. */
function paintTexture(kinds: readonly number[], columns: number, papers: readonly string[], ink: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = columns * TILE;
  canvas.height = Math.ceil(kinds.length / columns) * TILE;
  const context = canvas.getContext('2d');
  const unit = TILE / 8;
  kinds.forEach((kind, index) => {
    if (!context) return;
    const left = (index % columns) * TILE;
    const top = Math.floor(index / columns) * TILE;
    context.fillStyle = papers[kind] ?? ink;
    context.fillRect(left, top, TILE, TILE);
    context.fillStyle = ink;
    for (const [x, y, width, height] of PICTURES[kind] ?? []) {
      context.fillRect(left + x * unit, top + y * unit, width * unit, height * unit);
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  return texture;
}

/** A unit square whose UVs cover one region of the atlas: three pictures across, two down. */
function createRegion(kind: number): THREE.PlaneGeometry {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, ((kind % 3) + uv.getX(i)) / 3, (1 - Math.floor(kind / 3) + uv.getY(i)) / 2);
  }
  return geometry;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.12, elevation: 0.66, distance: 13, target: [0, 0.3, 0.45] },
  previewTime: 2.7,
  controls: [
    {
      kind: 'choice',
      id: 'order',
      label: 'Draw order',
      value: 'mixed',
      options: [
        { value: 'mixed', label: 'Mixed' },
        { value: 'sorted', label: 'Sorted by picture' },
      ],
    },
    {
      kind: 'range',
      id: 'rate',
      label: 'Cards drawn per second',
      min: 2,
      max: 12,
      step: 1,
      value: 5,
      format: (value) => String(value),
      describe: (value) => `${value} cards per second`,
    },
  ],
  readouts: [
    { id: 'drawn', label: 'Cards drawn' },
    { id: 'separate', label: 'Six textures' },
    { id: 'atlas', label: 'One atlas' },
  ],

  setup({ scene, palette, theme, number, text, readout, label }) {
    const papers = [palette.cyan, palette.neon, palette.pink, palette.yellow, palette.lilac, palette.sky].map(css);
    const ink = css(theme === 'dark' ? palette.stone : palette.ink);
    const kinds = Array.from({ length: KINDS }, (_, kind) => kind);

    // The same six pictures twice: as six small textures, and packed into one atlas.
    const singles = kinds.map((kind) => matte(palette.white, { map: paintTexture([kind], 1, papers, ink) }));
    const atlasMaterial = matte(palette.white, { map: paintTexture(kinds, 3, papers, ink) });
    const whole = new THREE.PlaneGeometry(1, 1);
    const regions = kinds.map(createRegion);
    const pegShape = new THREE.BoxGeometry(0.1, 0.32, 0.1).translate(0, 0.16, 0);
    const pegMaterial = matte(palette.red);
    const loop = (size: number, flat: boolean): THREE.Vector3[] =>
      CORNERS.map(([a, b]) => (flat ? new THREE.Vector3(a * size, 0.03, b * size) : new THREE.Vector3(a * size, b * size, 0.02)));

    const createSide = (x: number, atlas: boolean): Side => {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(COLUMNS * PITCH + 0.22, BOARD.top, 4 * PITCH + 0.22), matte(palette.clay));
      slab.position.set(x, BOARD.top / 2, BOARD.z);
      addEdges(slab, palette.ink, 0.5);
      scene.add(solid(slab));

      const cards = Array.from({ length: CARDS }, (_, index) => {
        const card: THREE.Mesh = new THREE.Mesh(whole, atlasMaterial);
        card.rotation.x = -Math.PI / 2;
        card.scale.setScalar(CARD);
        card.position.set(
          x + ((index % COLUMNS) - 2.5) * PITCH,
          BOARD.top + 0.012,
          BOARD.z + (Math.floor(index / COLUMNS) - 1.5) * PITCH,
        );
        card.receiveShadow = true;
        scene.add(card);
        return card;
      });

      const backing = (width: number, height: number, centreX: number, centreY: number): void => {
        const box = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, height + 0.1, 0.08), matte(palette.stone));
        box.position.set(centreX, centreY, WALL_Z - 0.05);
        addEdges(box, palette.ink, 0.5);
        scene.add(solid(box));
      };
      // Separate textures hang apart in a row. The regions of the atlas touch, three across and two down.
      const slots = kinds.map((kind) =>
        atlas
          ? new THREE.Vector3(x + ((kind % 3) - 1) * SWATCH, (1.5 - Math.floor(kind / 3)) * SWATCH + 0.06, WALL_Z)
          : new THREE.Vector3(x + (kind - 2.5) * (SWATCH + 0.08), SWATCH / 2 + 0.06, WALL_Z),
      );
      slots.forEach((slot, kind) => {
        const swatch = new THREE.Mesh(atlas ? regions[kind] : whole, atlas ? atlasMaterial : singles[kind]);
        swatch.position.copy(slot);
        swatch.scale.setScalar(SWATCH);
        addEdges(swatch, palette.ink, 0.8, 1);
        scene.add(swatch);
        if (!atlas) backing(SWATCH, SWATCH, slot.x, slot.y);
      });
      if (atlas) backing(3 * SWATCH, 2 * SWATCH, x, SWATCH + 0.06);

      const pegs = new THREE.InstancedMesh(pegShape, pegMaterial, CARDS);
      pegs.count = 0;
      pegs.castShadow = true;
      pegs.frustumCulled = false;
      const cursor = staticLine(loop(CARD + 0.1, true), palette.red, { width: 4 });
      const ring = staticLine(loop(SWATCH, false), palette.red, { width: 5 });
      const beam = new Polyline(2, palette.red, { width: 2, opacity: 0.6 });
      scene.add(pegs, cursor, ring, beam.object);
      return { atlas, cards, slots, pegs, cursor, ring, beam, beamPoints: [new THREE.Vector3(), new THREE.Vector3()] };
    };

    const sides = [createSide(-BOARD.x, false), createSide(BOARD.x, true)];
    label('Six textures', new THREE.Vector3(-BOARD.x, SWATCH + 0.2, WALL_Z), [0, -8]);
    label('One atlas', new THREE.Vector3(BOARD.x, 2 * SWATCH + 0.2, WALL_Z), [0, -8]);

    // Two orders for the same 24 cards: shuffled, and grouped by picture.
    const random = createRandom(5);
    const mixed = Array.from({ length: CARDS }, (_, index) => index % KINDS);
    for (let i = CARDS - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const swap = mixed[i] ?? 0;
      mixed[i] = mixed[j] ?? 0;
      mixed[j] = swap;
    }
    const sorted = [...mixed].sort((a, b) => a - b);
    let order: number[] = [];

    const deal = (next: number[]): void => {
      order = next;
      for (const side of sides) {
        side.cards.forEach((card, index) => {
          const kind = order[index] ?? 0;
          if (side.atlas) card.geometry = regions[kind] ?? whole;
          else card.material = singles[kind] ?? atlasMaterial;
        });
      }
    };

    const peg = new THREE.Object3D();
    let clock = 0;

    return {
      update(dt) {
        const wanted = text('order') === 'sorted' ? sorted : mixed;
        if (wanted !== order) {
          deal(wanted);
          clock = 0;
        }
        const rate = number('rate');
        clock += dt;
        if (clock > CARDS / rate + HOLD) clock = 0;
        const drawn = Math.min(CARDS, Math.floor(clock * rate) + 1);
        const kind = order[drawn - 1] ?? 0;

        for (const side of sides) {
          let calls = 0;
          for (let i = 0; i < CARDS; i += 1) {
            const card = side.cards[i];
            if (!card) continue;
            card.visible = i < drawn;
            // A new draw call starts at the first card, and again each time the texture changes.
            const starts = i === 0 || (!side.atlas && order[i] !== order[i - 1]);
            if (card.visible && starts) {
              peg.position.set(card.position.x - 0.2, card.position.y, card.position.z - 0.2);
              peg.updateMatrix();
              side.pegs.setMatrixAt(calls, peg.matrix);
              calls += 1;
            }
          }
          side.pegs.count = calls;
          side.pegs.instanceMatrix.needsUpdate = true;

          // The cursor sits on the newest card, and a line runs to the texture that card reads.
          const card = side.cards[drawn - 1];
          const slot = side.slots[kind];
          if (card && slot) {
            side.cursor.position.copy(card.position);
            side.ring.position.copy(slot);
            side.beamPoints[0].copy(card.position);
            side.beamPoints[1].copy(slot);
            side.beam.set(side.beamPoints);
          }
          readout(side.atlas ? 'atlas' : 'separate', calls === 1 ? '1 draw call' : `${calls} draw calls`);
        }
        readout('drawn', `${drawn} of ${CARDS}`);
      },
    };
  },
};

export default definition;
