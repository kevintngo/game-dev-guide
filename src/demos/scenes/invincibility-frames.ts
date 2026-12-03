import * as THREE from 'three';
import { addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

/** The game checks for damage 60 times a second, whatever the page's own frame rate is. */
const TICK = 1 / 60;
const PIECES = 6;
const START = -3.6;
const SPEED = 3.2;
/** A bolt touches the character while their centres are closer than this. */
const REACH = 0.7;
/** Two pairs of bolts. The second of each pair arrives half a second after the first. */
const LAUNCHES = [0.2, 0.7, 2.4, 2.9];
const CYCLE = 2.9 + (2 * -START) / SPEED + 0.9;

interface Lane {
  id: string;
  z: number;
  guarded: boolean;
  figure: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  pieces: THREE.Mesh[];
  bolts: THREE.Mesh[];
  note: LabelHandle;
  health: number;
  safe: number;
  flash: number;
  knock: number;
  touching: boolean;
}

const definition: DemoDefinition = {
  camera: { azimuth: -0.2, elevation: 0.6, distance: 10.5, target: [0, 0.45, 0] },
  previewTime: 1.85,
  controls: [
    {
      kind: 'range',
      id: 'window',
      label: 'Safe window',
      min: 0,
      max: 1.5,
      step: 0.1,
      value: 1,
      format: (value) => `${value.toFixed(1)} s`,
      describe: (value) => `${value.toFixed(1)} seconds`,
    },
  ],
  readouts: [
    { id: 'plain', label: 'Health without the window' },
    { id: 'guarded', label: 'Health with the window' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const boltShape = new THREE.CapsuleGeometry(0.13, 0.54, 6, 16).rotateZ(Math.PI / 2);
    const pieceShape = new THREE.BoxGeometry(0.24, 0.2, 0.2);
    const pieceOutline = new THREE.EdgesGeometry(pieceShape);
    const pieceMaterial = matte(palette.neon);
    const outlineMaterial = new THREE.LineBasicMaterial({ color: palette.ink });

    const createLane = (id: string, z: number, guarded: boolean, title: string): Lane => {
      scene.add(
        staticLine([new THREE.Vector3(START, 0.012, z), new THREE.Vector3(-START, 0.012, z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      const figure = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 1.2, 0.5).translate(0, 0.6, 0),
        matte(guarded ? palette.purple : palette.sky, { transparent: true }),
      );
      addEdges(figure, palette.ink, 0.6);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.28), matte(palette.ink));
      eye.position.set(-0.31, 0.95, 0);
      figure.add(eye);
      scene.add(solid(figure));

      // The health bar: one block per piece of health, with an outline that stays when the block is gone.
      const pieces = Array.from({ length: PIECES }, (_, index) => {
        const x = (index - (PIECES - 1) / 2) * 0.3;
        const piece = new THREE.Mesh(pieceShape, pieceMaterial);
        const outline = new THREE.LineSegments(pieceOutline, outlineMaterial);
        piece.position.set(x, 1.55, z);
        outline.position.copy(piece.position);
        scene.add(piece, outline);
        return piece;
      });
      const bolts = LAUNCHES.map(() => {
        const bolt = solid(new THREE.Mesh(boltShape, matte(palette.red)));
        bolt.position.set(START, 0.72, z);
        scene.add(bolt);
        return bolt;
      });

      label(title, new THREE.Vector3(-2.5, 0, z), [0, 30]);
      const note = label('', new THREE.Vector3(0, 1.8, z), [0, -4]);
      return { id, z, guarded, figure, pieces, bolts, note, health: PIECES, safe: 0, flash: 0, knock: 0, touching: false };
    };

    const lanes = [
      createLane('plain', -2.1, false, 'No safe window'),
      createLane('guarded', 2.1, true, 'With safe window'),
    ];

    let clock = 0;
    let pending = 0;

    /** One game frame: a touching bolt costs a piece of health unless the safe timer is running. */
    const tick = (lane: Lane, windowTime: number): void => {
      lane.touching = false;
      for (const launch of LAUNCHES) {
        if (clock >= launch && Math.abs(START + SPEED * (clock - launch)) < REACH) lane.touching = true;
      }
      lane.safe = Math.max(0, lane.safe - TICK);
      lane.flash = Math.max(0, lane.flash - TICK);
      lane.knock = Math.max(0, lane.knock - TICK * 3);
      if (lane.touching && lane.health > 0 && lane.safe <= 0) {
        lane.health -= 1;
        lane.safe = lane.guarded ? windowTime : 0;
        lane.flash = 0.35;
        lane.knock = 1;
      }
    };

    return {
      update(dt) {
        const windowTime = number('window');
        pending += dt;
        while (pending >= TICK) {
          pending -= TICK;
          clock += TICK;
          if (clock >= CYCLE) {
            clock = 0;
            for (const lane of lanes) {
              lane.health = PIECES;
              lane.safe = 0;
              lane.flash = 0;
              lane.knock = 0;
            }
          }
          for (const lane of lanes) tick(lane, windowTime);
        }

        const now = clock + pending;
        for (const lane of lanes) {
          for (let i = 0; i < lane.bolts.length; i += 1) {
            const bolt = lane.bolts[i];
            if (!bolt) continue;
            bolt.position.x = START + SPEED * (now - (LAUNCHES[i] ?? 0));
            bolt.visible = bolt.position.x > START && bolt.position.x < -START;
          }

          // Knocked back on a hit, lying down at zero health, and see-through three times a second while safe.
          const out = lane.health <= 0;
          lane.figure.position.set(out ? -0.2 : 0.3 * lane.knock, out ? 0.3 : 0, lane.z);
          lane.figure.rotation.z = out ? -Math.PI / 2 : -0.3 * lane.knock;
          lane.figure.material.opacity = Math.floor(lane.safe * 6) % 2 === 1 ? 0.3 : 1;
          for (let i = 0; i < lane.pieces.length; i += 1) {
            const piece = lane.pieces[i];
            if (piece) piece.visible = i < lane.health;
          }

          let text = '';
          if (out) text = 'Out of health';
          else if (lane.flash > 0) text = 'Hit';
          else if (lane.safe > 0) text = lane.touching ? 'No damage' : `Safe for ${lane.safe.toFixed(1)} s`;
          lane.note.setText(text);
          lane.note.setVisible(text !== '');
          readout(lane.id, `${lane.health} of ${PIECES}`);
        }
      },
    };
  },
};

export default definition;
