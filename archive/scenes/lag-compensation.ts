import * as THREE from 'three';
import { Polyline, clamp, matte, smoothstep, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

/** The scene plays at quarter speed and stops for a moment at the instant of the shot. */
const PLAYBACK = 0.25;
const SPEED = 6;
const RUN = 3.8 / SPEED;
const FIRE = 0.42;
const LEAD = 0.5;
const FREEZE = 1.8;
const TAIL = 0.6;
const FIRE_AT = LEAD + FIRE / PLAYBACK;
const CYCLE = FIRE_AT + FREEZE + (RUN - FIRE) / PLAYBACK + TAIL;
/** The server saves a position this often, and keeps this many of them. */
const TICK = 0.05;
const HISTORY = 8;
const PATH_Z = -1.5;
const SHOOTER_Z = 2.4;
const HALF_WIDTH = 0.28;
const AIM_HEIGHT = 0.62;
const UP = new THREE.Vector3(0, 1, 0);

interface Lane {
  compensated: boolean;
  centre: number;
  startX: number;
  target: THREE.Group;
  body: THREE.Mesh;
  ghost: THREE.Group;
  shooter: THREE.Group;
  beam: Polyline;
  hitDot: THREE.Mesh;
  ticks: THREE.Mesh[];
  rewound: THREE.Group;
  result: LabelHandle;
  ghostLabel: LabelHandle;
  rewoundLabel: LabelHandle;
}

/** Game time for a moment on the scene's clock. */
function gameTime(clock: number): number {
  if (clock < FIRE_AT) return (clock - LEAD) * PLAYBACK;
  if (clock < FIRE_AT + FREEZE) return FIRE;
  return FIRE + (clock - FIRE_AT - FREEZE) * PLAYBACK;
}

/** How far the target has run at a given game time. */
function travelled(time: number): number {
  return SPEED * clamp(time, 0, RUN);
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.1, elevation: 0.62, distance: 13, target: [0, 0.4, 0] },
  previewTime: 3.1,
  controls: [
    {
      kind: 'range',
      id: 'delay',
      label: 'Delay',
      min: 0,
      max: 300,
      step: 10,
      value: 150,
      format: (value) => `${value} ms`,
      describe: (value) => `${value} milliseconds`,
    },
  ],
  readouts: [
    { id: 'plain', label: 'Without compensation' },
    { id: 'rewound', label: 'With compensation' },
    { id: 'rewind', label: 'Server rewound' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const shape = new THREE.BoxGeometry(0.56, 1.1, 0.42).translate(0, 0.55, 0);
    const outline = new THREE.EdgesGeometry(shape);
    const hitbox = new THREE.BoxGeometry(0.72, 1.22, 0.58).translate(0, 0.61, 0);

    const createLane = (centre: number, compensated: boolean, title: string): Lane => {
      const startX = centre - 1.9;
      scene.add(
        staticLine([new THREE.Vector3(centre - 2.2, 0.012, PATH_Z), new THREE.Vector3(centre + 2.2, 0.012, PATH_Z)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );

      // The target as the server has it. It tips over when a shot counts.
      const target = new THREE.Group();
      const body = solid(new THREE.Mesh(shape, matte(palette.neon)));
      body.add(new THREE.LineSegments(outline, new THREE.LineBasicMaterial({ color: palette.ink })));
      const top = new THREE.Object3D();
      top.position.y = 1.2;
      target.add(body, top);
      target.position.z = PATH_Z;
      label('True position', top, [0, -8]);

      // The target as the shooter sees it: the same shape, late.
      const ghost = new THREE.Group();
      ghost.add(
        new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: palette.neon, transparent: true, opacity: 0.28, depthWrite: false })),
        new THREE.LineSegments(outline, new THREE.LineBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.7 })),
      );
      ghost.position.z = PATH_Z;

      const shooter = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.6), matte(compensated ? palette.purple : palette.sky));
      base.position.y = 0.4;
      base.add(new THREE.LineSegments(new THREE.EdgesGeometry(base.geometry), new THREE.LineBasicMaterial({ color: palette.ink })));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 14), matte(palette.ink));
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, AIM_HEIGHT, -0.55);
      shooter.add(base, barrel);
      shooter.position.set(centre, 0, SHOOTER_Z);
      solid(shooter);

      const beam = new Polyline(2, palette.red, { width: 3.5 });
      const hitDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 12), new THREE.MeshBasicMaterial({ color: palette.red }));

      // The server's history: one mark on the ground for each saved position.
      const ticks = Array.from({ length: HISTORY }, () => {
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.66), new THREE.MeshBasicMaterial({ color: palette.inkSoft }));
        tick.position.set(startX, 0.02, PATH_Z);
        return tick;
      });
      const rewound = new THREE.Group();
      rewound.add(
        new THREE.Mesh(hitbox, new THREE.MeshBasicMaterial({ color: palette.purple, transparent: true, opacity: 0.22, depthWrite: false })),
        new THREE.LineSegments(new THREE.EdgesGeometry(hitbox), new THREE.LineBasicMaterial({ color: palette.purple })),
      );
      rewound.position.z = PATH_Z;
      const rewoundTop = new THREE.Object3D();
      rewoundTop.position.y = 1.3;
      rewound.add(rewoundTop);

      scene.add(target, ghost, shooter, beam.object, hitDot, rewound, ...ticks);
      label(title, new THREE.Vector3(centre, 0, SHOOTER_Z + 0.4), [0, 28]);
      return {
        compensated,
        centre,
        startX,
        target,
        body,
        ghost,
        shooter,
        beam,
        hitDot,
        ticks,
        rewound,
        result: label('', new THREE.Vector3(centre, 0.5, SHOOTER_Z), [54, 8]),
        ghostLabel: label('Shooter sees', ghost, [-58, 40]),
        rewoundLabel: label('', rewoundTop, [0, -30]),
      };
    };

    const lanes = [createLane(-2.6, false, 'Without compensation'), createLane(2.6, true, 'With compensation')];
    scene.add(staticLine([new THREE.Vector3(0, 0.012, -3), new THREE.Vector3(0, 0.012, 3.2)], palette.inkSoft, { width: 2, dotted: true }));

    const muzzle = new THREE.Vector3();
    const end = new THREE.Vector3();
    const segment = [muzzle, end];
    let clock = 0;

    return {
      update(dt) {
        clock = (clock + dt) % CYCLE;
        const delayMs = number('delay');
        const delay = delayMs / 1000;
        const fired = clock >= FIRE_AT;
        const frozen = fired && clock < FIRE_AT + FREEZE;
        const time = gameTime(clock);
        // The shooter aims at the picture on their screen, which is `delay` old.
        const aimOffset = travelled(FIRE - delay);
        const gap = travelled(FIRE) - aimOffset;

        for (const lane of lanes) {
          // Without compensation the shot only counts if the target has barely moved.
          const hit = lane.compensated || gap <= HALF_WIDTH;
          const down = fired && hit;
          const laneTime = down ? FIRE : time;
          const aimX = lane.startX + aimOffset;
          const ghostX = lane.startX + travelled(laneTime - delay);

          lane.target.position.x = lane.startX + travelled(laneTime);
          lane.body.rotation.x = down ? (-Math.PI / 2) * smoothstep((clock - FIRE_AT) / 0.45) : 0;
          lane.ghost.position.x = ghostX;
          lane.ghost.visible = !down || frozen;
          lane.ghostLabel.setVisible(lane.ghost.visible);

          const lookX = fired && (frozen || hit) ? aimX : ghostX;
          lane.shooter.rotation.y = Math.atan2(lane.centre - lookX, SHOOTER_Z - PATH_Z);

          // The shot: a straight line through the spot the shooter aimed at.
          muzzle.set(0, AIM_HEIGHT, -0.9).applyAxisAngle(UP, lane.shooter.rotation.y).add(lane.shooter.position);
          end.set(aimX, AIM_HEIGHT, PATH_Z + 0.22);
          if (!hit) end.sub(muzzle).multiplyScalar((-3.4 - muzzle.z) / (PATH_Z + 0.22 - muzzle.z)).add(muzzle);
          lane.beam.set(segment);
          lane.beam.object.visible = frozen;
          lane.hitDot.position.copy(end);
          lane.hitDot.visible = frozen && hit;

          const newest = Math.floor(laneTime / TICK);
          for (let i = 0; i < lane.ticks.length; i += 1) {
            const tick = lane.ticks[i];
            if (!tick) continue;
            const saved = (newest - i) * TICK;
            tick.visible = lane.compensated && saved >= 0;
            tick.position.x = lane.startX + travelled(saved);
          }
          lane.rewound.visible = lane.compensated && fired;
          lane.rewound.position.x = aimX;
          lane.rewoundLabel.setText(`Rewound ${delayMs} ms`);
          lane.rewoundLabel.setVisible(lane.rewound.visible);

          const outcome = hit ? 'Hit' : 'Miss';
          lane.result.setText(outcome);
          lane.result.setVisible(fired);
          readout(lane.compensated ? 'rewound' : 'plain', fired ? outcome : 'Aiming');
        }
        readout('rewind', `${delayMs} ms, ${gap.toFixed(2)} m`);
      },
    };
  },
};

export default definition;
