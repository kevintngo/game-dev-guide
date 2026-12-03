import * as THREE from 'three';
import { addEdges, matte, solid } from '../kit/helpers.ts';
import type { Palette } from '../kit/palette.ts';
import type { DemoDefinition } from '../kit/types.ts';

const TABLE_X = 2.7;
const TABLE_TOP = 0.16;
const TREE_RING = 1.45;
const SPIN = 0.45;
const BAR = { width: 1.5, height: 0.26, y: 2, health: 0.65 };
const UP = new THREE.Vector3(0, 1, 0);

/** The outline of a flat tree crown, measured from the foot of its card. */
const CROWN: readonly (readonly [number, number])[] = [
  [-0.5, 0.3], [0.5, 0.3], [0.2, 0.75], [0.36, 0.75], [0, 1.35], [-0.36, 0.75], [-0.2, 0.75],
];

interface Card {
  object: THREE.Group;
  /** The rotation the card keeps when it is fixed to the table. */
  rest: THREE.Quaternion;
}

interface Side {
  table: THREE.Group;
  bar: THREE.Group;
  trees: Card[];
  billboard: boolean;
}

/** A health bar made of flat, unlit pieces: a red square, the health left and the health lost. */
function createBar(palette: Palette): THREE.Group {
  const bar = new THREE.Group();
  const stops = [0, 0.17, 0.17 + 0.83 * BAR.health, 1];
  [palette.red, palette.neon, palette.stone].forEach((color, index) => {
    const from = stops[index] ?? 0;
    const to = stops[index + 1] ?? 1;
    const piece = new THREE.Mesh(
      new THREE.PlaneGeometry((to - from) * BAR.width, BAR.height),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    piece.position.x = ((from + to) / 2 - 0.5) * BAR.width;
    addEdges(piece, palette.ink, 1, 1);
    bar.add(piece);
  });
  return bar;
}

/** A block character. The dark visor shows which way it faces. */
function createCharacter(palette: Palette): THREE.Group {
  const character = new THREE.Group();
  const block = (size: readonly [number, number, number], at: readonly [number, number, number], color: number): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), matte(color));
    mesh.position.set(...at);
    addEdges(mesh, palette.ink, 0.5);
    character.add(mesh);
  };
  block([0.26, 0.3, 0.3], [-0.19, 0.15, 0], palette.stone);
  block([0.26, 0.3, 0.3], [0.19, 0.15, 0], palette.stone);
  block([0.74, 0.7, 0.42], [0, 0.65, 0], palette.purple);
  block([0.5, 0.46, 0.44], [0, 1.23, 0], palette.clay);
  block([0.36, 0.12, 0.06], [0, 1.27, 0.24], palette.ink);
  return solid(character);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.2, elevation: 0.42, distance: 13, target: [0, 0.85, 0] },
  previewTime: 1.4,
  controls: [
    { kind: 'toggle', id: 'billboard', label: 'Billboarding', value: true },
    {
      kind: 'choice',
      id: 'trees',
      label: 'Tree facing',
      value: 'upright',
      options: [
        { value: 'upright', label: 'Upright only' },
        { value: 'full', label: 'Full' },
      ],
    },
  ],
  readouts: [
    { id: 'fixed', label: 'Fixed bar' },
    { id: 'board', label: 'Billboard bar' },
  ],

  setup({ scene, camera, palette, flag, text, readout, label }) {
    const crownShape = new THREE.ShapeGeometry(new THREE.Shape(CROWN.map(([x, y]) => new THREE.Vector2(x, y))));
    const trunkShape = new THREE.PlaneGeometry(0.16, 0.3).translate(0, 0.15, 0);
    const crownMaterial = matte(palette.green, { side: THREE.DoubleSide });
    const trunkMaterial = matte(palette.bronze, { side: THREE.DoubleSide });

    // One turntable: a character in the middle, its health bar above, three flat trees around.
    const createSide = (x: number, billboard: boolean): Side => {
      const table = new THREE.Group();
      table.position.x = x;
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, TABLE_TOP, 56), matte(palette.clay));
      disc.position.y = TABLE_TOP / 2;
      addEdges(disc, palette.ink, 0.5);
      const character = createCharacter(palette);
      character.position.y = TABLE_TOP;
      const bar = createBar(palette);
      bar.position.y = BAR.y;
      table.add(solid(disc), character, bar);

      const trees = [0.5, 2.6, 4.7].map((angle, index): Card => {
        const object = new THREE.Group();
        const crown = new THREE.Mesh(crownShape, crownMaterial);
        addEdges(crown, palette.ink, 0.6, 1);
        object.add(crown, new THREE.Mesh(trunkShape, trunkMaterial));
        object.position.set(Math.sin(angle) * TREE_RING, TABLE_TOP, Math.cos(angle) * TREE_RING);
        object.scale.setScalar(1 - index * 0.12);
        table.add(solid(object, true, false));
        // At rest a card faces outward from the middle of the table.
        return { object, rest: new THREE.Quaternion().setFromAxisAngle(UP, angle) };
      });
      scene.add(table);
      return { table, bar, trees, billboard };
    };

    const fixed = createSide(-TABLE_X, false);
    const board = createSide(TABLE_X, true);
    const sides = [fixed, board];
    label('Fixed to the character', fixed.bar, [0, -22]);
    const boardLabel = label('Faces the camera', board.bar, [0, -22]);

    const toViewer = new THREE.Vector3();
    const upright = new THREE.Quaternion();
    const undoTable = new THREE.Quaternion();
    const barNormal = new THREE.Vector3();

    /** Say in a word how the front of a bar sits compared with the camera. */
    const describe = (side: Side): string => {
      barNormal.set(0, 0, 1).applyQuaternion(side.bar.quaternion).applyQuaternion(side.table.quaternion);
      const facing = barNormal.dot(toViewer);
      if (facing > 0.35) return 'Readable';
      return facing < -0.35 ? 'Mirrored' : 'Edge-on';
    };

    /**
     * Turn the cards to the camera. This runs just before each draw, because
     * the stage only puts its camera in place at that moment.
     */
    const face = (): void => {
      toViewer.set(0, 0, 1).applyQuaternion(camera.quaternion);
      // The camera's turn around the vertical axis, with its downward tilt left out.
      upright.setFromAxisAngle(UP, Math.atan2(toViewer.x, toViewer.z));
      const treeFacing = text('trees') === 'full' ? camera.quaternion : upright;

      for (const side of sides) {
        const on = side.billboard && flag('billboard');
        // The cards ride on a turning table, so take the table's own turn back out.
        undoTable.copy(side.table.quaternion).invert();
        if (on) side.bar.quaternion.copy(undoTable).multiply(camera.quaternion);
        else side.bar.quaternion.identity();
        for (const tree of side.trees) {
          if (on) tree.object.quaternion.copy(undoTable).multiply(treeFacing);
          else tree.object.quaternion.copy(tree.rest);
        }
        side.table.updateMatrixWorld();
      }
      readout('fixed', describe(fixed));
      readout('board', describe(board));
    };
    scene.onBeforeRender = face;

    let turn = 0.9;

    return {
      update(dt) {
        turn += dt * SPIN;
        for (const side of sides) side.table.rotation.y = turn;
        boardLabel.setText(flag('billboard') ? 'Faces the camera' : 'Billboarding off');
      },
      dispose() {
        scene.onBeforeRender = () => {};
      },
    };
  },
};

export default definition;
