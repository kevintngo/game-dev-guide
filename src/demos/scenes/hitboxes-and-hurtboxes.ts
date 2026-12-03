import * as THREE from 'three';
import type { Line2 } from 'three/addons/lines/Line2.js';
import { OBB } from 'three/addons/math/OBB.js';
import { addEdges, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const WIND_UP = 0.6;
const STRIKE = 0.6;
const RECOVERY = 0.5;
const SWING = WIND_UP + STRIKE + RECOVERY + 0.7;
/** The blade rests at 1.6 radians to one side and is pulled back to 1.9 before it sweeps across. */
const REST_ANGLE = 1.6;
const BACK_ANGLE = 1.9;
const BLADE_HEIGHT = 1.15;
const ATTACKER_X = -0.9;
const DEFENDER_X = 1.4;
const HIT_SIZE = new THREE.Vector3(1.9, 0.36, 0.4);
const HURT_WIDTH = 0.76;
const HURT_DEPTH = 0.66;

/** A box outline with real line width, one unit on each side. Scale it to size. */
function wireBox(color: number): Line2 {
  const xs = [-0.5, 0.5, 0.5, -0.5];
  const zs = [-0.5, -0.5, 0.5, 0.5];
  const at = (corner: number, y: number) => new THREE.Vector3(xs[corner % 4] ?? 0, y, zs[corner % 4] ?? 0);
  // One unbroken path: round the bottom, then round the top, dipping down each upright on the way.
  const path = [at(0, -0.5), at(1, -0.5), at(2, -0.5), at(3, -0.5), at(0, -0.5)];
  for (let corner = 0; corner <= 4; corner += 1) path.push(at(corner, 0.5), at(corner, -0.5), at(corner, 0.5));
  return staticLine(path, color, { width: 3 });
}

function createFighter(color: number, ink: number, facing: number): THREE.Mesh {
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.4, 0.5).translate(0, 0.7, 0), matte(color));
  addEdges(body, ink, 0.6);
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.28), matte(ink));
  eye.position.set(facing * 0.31, 1.12, 0);
  body.add(eye);
  return solid(body);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.42, distance: 9.5, target: [0.25, 0.6, 0] },
  previewTime: 0.92,
  controls: [
    { kind: 'toggle', id: 'duck', label: 'Defender ducks', value: false },
    {
      kind: 'range',
      id: 'active',
      label: 'Active time',
      min: 0.05,
      max: STRIKE,
      step: 0.05,
      value: 0.4,
      format: (value) => `${value.toFixed(2)} s`,
      describe: (value) => `${value.toFixed(2)} seconds`,
    },
  ],
  readouts: [
    { id: 'box', label: 'Hitbox' },
    { id: 'result', label: 'Result' },
    { id: 'hits', label: 'Hits landed' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const attacker = createFighter(palette.purple, palette.ink, 1);
    attacker.position.x = ATTACKER_X;
    const defender = createFighter(palette.sky, palette.ink, -1);
    scene.add(attacker, defender);

    // The arm and the blade turn around the attacker. The hitbox rides on the blade.
    const swing = new THREE.Group();
    swing.position.set(ATTACKER_X, BLADE_HEIGHT, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.14).translate(0.4, 0, 0), matte(palette.purple));
    const blade = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.2).translate(1.6, 0, 0), matte(palette.ink));
    const hitWire = wireBox(palette.red);
    hitWire.position.x = 1.75;
    hitWire.scale.copy(HIT_SIZE);
    const hitAnchor = new THREE.Object3D();
    hitAnchor.position.set(1.1, 0.18, 0);
    swing.add(solid(arm), solid(blade), hitWire, hitAnchor);
    scene.add(swing);

    const hurtWire = wireBox(palette.blue);
    const hurtTop = new THREE.Object3D();
    const hurtFoot = new THREE.Object3D();
    scene.add(hurtWire, hurtTop, hurtFoot);

    const hitLabel = label('Hitbox', hitAnchor, [0, -8]);
    label('Hurtbox', hurtFoot, [0, 30]);
    const outcome = label('', hurtTop, [0, -10]);

    // The two shapes the game really tests. The models play no part in it.
    const hitBox = new OBB(new THREE.Vector3(), HIT_SIZE.clone().multiplyScalar(0.5));
    const hurtBox = new THREE.Box3();

    let clock = 0;
    let side = 1;
    let decided = false;
    let result = 'Swinging';
    let hits = 0;
    let swings = 0;
    let recoil = 0;

    return {
      update(dt) {
        clock += dt;
        if (clock >= SWING) {
          clock -= SWING;
          side = -side;
          decided = false;
          result = 'Swinging';
        }
        recoil = Math.max(0, recoil - dt * 2.2);

        // Wind up, sweep across, recover. The next swing comes back the other way.
        const strike = (clock - WIND_UP) / STRIKE;
        let angle = REST_ANGLE + (BACK_ANGLE - REST_ANGLE) * smoothstep(clock / WIND_UP);
        if (strike > 0) angle = BACK_ANGLE * (1 - 2 * Math.min(1, strike));
        if (strike > 1) angle += (BACK_ANGLE - REST_ANGLE) * smoothstep((clock - WIND_UP - STRIKE) / RECOVERY);
        swing.rotation.y = -side * angle;
        attacker.rotation.y = -side * angle * 0.35;

        const ducking = flag('duck');
        const height = ducking ? 0.73 : 1.5;
        defender.scale.y = ducking ? 0.45 : 1;
        defender.position.x = DEFENDER_X + 0.45 * recoil * recoil;
        hurtWire.position.set(defender.position.x, height / 2, 0);
        hurtWire.scale.set(HURT_WIDTH, height, HURT_DEPTH);
        hurtTop.position.set(defender.position.x, height, 0);
        hurtFoot.position.set(defender.position.x, 0, HURT_DEPTH / 2);
        hurtBox.setFromCenterAndSize(hurtWire.position, hurtWire.scale);

        // The hitbox only exists for the active time, counted from the start of the sweep.
        const active = strike >= 0 && clock < WIND_UP + number('active');
        swing.updateMatrixWorld();
        hitWire.getWorldPosition(hitBox.center);
        hitBox.rotation.setFromMatrix4(swing.matrixWorld);
        const overlap = active && hitBox.intersectsBox3(hurtBox);

        if (dt > 0 && !decided) {
          if (overlap) {
            decided = true;
            result = 'Hit';
            hits += 1;
            swings += 1;
            recoil = 1;
          } else if (strike >= 1) {
            decided = true;
            result = ducking ? 'Missed: passed over' : 'Missed: hitbox ended early';
            swings += 1;
          }
        }

        hitWire.visible = active;
        hitLabel.setVisible(active);
        hurtWire.material.color.setHex(decided && result === 'Hit' ? palette.red : palette.blue);
        outcome.setText(result);
        outcome.setVisible(decided);
        readout('box', active ? 'Active' : 'Not active');
        readout('result', decided ? result : 'Swinging');
        readout('hits', `${hits} of ${swings} swings`);
      },
      onControl() {
        // Count again from zero, so the total describes the current settings.
        hits = 0;
        swings = 0;
      },
    };
  },
};

export default definition;
