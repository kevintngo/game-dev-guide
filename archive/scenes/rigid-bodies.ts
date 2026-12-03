import * as THREE from 'three';
import { addEdges, clamp, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition, LabelHandle } from '../kit/types.ts';

/** The physics always moves on by this much, however long the frame took. */
const STEP = 1 / 120;
const RADIUS = 0.34;
const WALL = 5;
const DEPTH = 4.6;
const DROP_HEIGHT = 3.6;
const RAMP = { topX: -WALL, topY: 1.5, footX: -1.5 };
const PLATFORM = { centre: 1.55, reach: 1.75, rate: 1.3, halfWidth: 0.6, height: 0.7 };
const FRICTION = 0.5;
const MAX_BOUNCE = 0.95;
/** An impact slower than this does not bounce, so a ball can come to rest. */
const SETTLE_SPEED = 0.7;
const ROLL_DRAG = 0.35;
const RUN_TIME = 12;

interface Ball {
  mesh: THREE.Group;
  tag: LabelHandle;
  /** Share of its speed the ball keeps after an impact, before the control scales it. */
  bounce: number;
  startX: number;
  z: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.5, distance: 15, target: [0, 1.1, 0] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'range',
      id: 'bounce',
      label: 'Bounciness',
      min: 0,
      max: 1.2,
      step: 0.05,
      value: 1,
      format: (value) => `${Math.round(value * 100)}%`,
      describe: (value) => `${Math.round(value * 100)} percent of the normal bounce`,
    },
    {
      kind: 'range',
      id: 'gravity',
      label: 'Gravity',
      min: 2,
      max: 20,
      step: 0.2,
      value: 9.8,
      format: (value) => `${value.toFixed(1)} m/s²`,
      describe: (value) => `${value.toFixed(1)} metres per second squared`,
    },
    { kind: 'action', id: 'drop', label: 'Drop again' },
  ],
  readouts: [
    { id: 'bounciness', label: 'Bounciness of the balls' },
    { id: 'speed', label: 'Speed of the bounciest ball' },
    { id: 'bounces', label: 'Bounces since the drop' },
  ],

  setup({ scene, palette, number, readout, label }) {
    // The fixed world: a floor, a ramp and a wall at each end.
    const wedge = new THREE.Shape();
    wedge.moveTo(RAMP.topX, 0).lineTo(RAMP.footX, 0).lineTo(RAMP.topX, RAMP.topY).closePath();
    const ramp = new THREE.Mesh(
      new THREE.ExtrudeGeometry(wedge, { depth: DEPTH, bevelEnabled: false }).translate(0, 0, -DEPTH / 2),
      matte(palette.clay),
    );
    addEdges(ramp, palette.ink, 0.5);
    scene.add(solid(ramp));
    for (const [x, height] of [[-WALL - 0.1, 2.6], [WALL + 0.1, 1.2]] as const) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, height, DEPTH), matte(palette.stone));
      wall.position.set(x, height / 2, 0);
      addEdges(wall, palette.ink, 0.5);
      scene.add(solid(wall));
    }

    // The platform is moved by code along this line. Nothing can push it back.
    const platform = new THREE.Mesh(new THREE.BoxGeometry(PLATFORM.halfWidth * 2, PLATFORM.height, DEPTH), matte(palette.purple));
    addEdges(platform, palette.ink, 0.6);
    scene.add(solid(platform));
    const platformFoot = new THREE.Object3D();
    platformFoot.position.set(0, -PLATFORM.height / 2, DEPTH / 2);
    platform.add(platformFoot);
    label('Kinematic platform', platformFoot, [0, 32]);
    const railZ = DEPTH / 2 + 0.3;
    const railEnd = PLATFORM.reach + PLATFORM.halfWidth;
    scene.add(
      staticLine(
        [new THREE.Vector3(PLATFORM.centre - railEnd, 0.012, railZ), new THREE.Vector3(PLATFORM.centre + railEnd, 0.012, railZ)],
        palette.purple,
        { width: 2.5, dotted: true },
      ),
    );

    const bandShape = new THREE.TorusGeometry(RADIUS, 0.022, 8, 40);
    const bandMaterial = matte(palette.ink);
    const tones = [palette.sky, palette.neon, palette.red];
    const balls: Ball[] = [0.2, 0.5, 0.85].map((bounce, index) => {
      const mesh = new THREE.Group();
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 32, 20), matte(tones[index] ?? palette.sky)));
      // Two bands make the spin visible.
      const flat = new THREE.Mesh(bandShape, bandMaterial);
      flat.rotation.x = Math.PI / 2;
      const upright = new THREE.Mesh(bandShape, bandMaterial);
      upright.rotation.y = Math.PI / 2;
      mesh.add(flat, upright);
      scene.add(solid(mesh));
      const startX = -4.2 + index * 0.8;
      return { mesh, tag: label('', mesh, [0, -24]), bounce, startX, z: 1.5 - index * 1.5, x: startX, y: DROP_HEIGHT, vx: 0, vy: 0, angle: 0, spin: 0 };
    });

    const rampX = RAMP.footX - RAMP.topX;
    const rampLength = rampX * rampX + RAMP.topY * RAMP.topY;
    let pending = 0;
    let runClock = 0;
    let platformClock = 0;
    let bounceCount = 0;
    let shownScale = -1;
    let bounciness = '';

    const platformX = (): number => PLATFORM.centre + Math.sin(platformClock * PLATFORM.rate) * PLATFORM.reach;

    const drop = (): void => {
      runClock = 0;
      bounceCount = 0;
      for (const ball of balls) {
        ball.x = ball.startX;
        ball.y = DROP_HEIGHT;
        ball.vx = ball.vy = ball.angle = ball.spin = 0;
      }
    };

    /** Push a ball out of a surface, then bounce it and let friction turn sliding into spin. */
    const contact = (ball: Ball, nx: number, ny: number, depth: number, surfaceSpeed: number, bounce: number): void => {
      ball.x += nx * depth;
      ball.y += ny * depth;
      const approach = (ball.vx - surfaceSpeed) * nx + ball.vy * ny;
      if (approach >= 0) return;
      const hard = -approach > SETTLE_SPEED;
      if (hard) bounceCount += 1;
      const push = -(1 + (hard ? bounce : 0)) * approach;
      ball.vx += nx * push;
      ball.vy += ny * push;

      // Friction acts along the surface, and it can never be stronger than the push allows.
      const slip = (ball.vx - surfaceSpeed) * -ny + ball.vy * nx - ball.spin * RADIUS;
      const grip = clamp(-slip / 3.5, -FRICTION * push, FRICTION * push);
      ball.vx += -ny * grip;
      ball.vy += nx * grip;
      ball.spin -= grip / (0.4 * RADIUS);
      ball.spin *= 1 - ROLL_DRAG * STEP;
    };

    /** Test a ball against the nearest point of a shape. */
    const touch = (ball: Ball, x: number, y: number, surfaceSpeed: number, bounce: number): void => {
      const distance = Math.hypot(ball.x - x, ball.y - y);
      if (distance >= RADIUS || distance < 1e-6) return;
      contact(ball, (ball.x - x) / distance, (ball.y - y) / distance, RADIUS - distance, surfaceSpeed, bounce);
    };

    const step = (gravity: number, scale: number): void => {
      platformClock += STEP;
      const x = platformX();
      const speed = Math.cos(platformClock * PLATFORM.rate) * PLATFORM.reach * PLATFORM.rate;
      for (const ball of balls) {
        const bounce = Math.min(MAX_BOUNCE, ball.bounce * scale);
        ball.vy -= gravity * STEP;
        ball.x += ball.vx * STEP;
        ball.y += ball.vy * STEP;
        ball.angle += ball.spin * STEP;

        if (ball.y < RADIUS) contact(ball, 0, 1, RADIUS - ball.y, 0, bounce);
        if (ball.x < -WALL + RADIUS) contact(ball, 1, 0, -WALL + RADIUS - ball.x, 0, bounce);
        if (ball.x > WALL - RADIUS) contact(ball, -1, 0, ball.x - WALL + RADIUS, 0, bounce);
        const along = clamp(((ball.x - RAMP.topX) * rampX - (ball.y - RAMP.topY) * RAMP.topY) / rampLength, 0, 1);
        touch(ball, RAMP.topX + rampX * along, RAMP.topY * (1 - along), 0, bounce);
        touch(ball, clamp(ball.x, x - PLATFORM.halfWidth, x + PLATFORM.halfWidth), Math.min(ball.y, PLATFORM.height), speed, bounce);
      }
    };

    return {
      update(dt) {
        const scale = number('bounce');
        runClock += dt;
        if (runClock > RUN_TIME) drop();
        pending += dt;
        while (pending >= STEP) {
          pending -= STEP;
          step(number('gravity'), scale);
        }

        platform.position.set(platformX(), PLATFORM.height / 2, 0);
        for (const ball of balls) {
          ball.mesh.position.set(ball.x, ball.y, ball.z);
          ball.mesh.rotation.z = ball.angle;
        }
        if (scale !== shownScale) {
          shownScale = scale;
          for (const ball of balls) ball.tag.setText(Math.min(MAX_BOUNCE, ball.bounce * scale).toFixed(2));
          bounciness = balls.map((ball) => Math.min(MAX_BOUNCE, ball.bounce * scale).toFixed(2)).join(', ');
        }
        readout('bounciness', bounciness);
        const lively = balls[balls.length - 1];
        if (lively) readout('speed', `${Math.hypot(lively.vx, lively.vy).toFixed(1)} m/s`);
        readout('bounces', String(bounceCount));
      },
      onControl(id) {
        if (id === 'drop') drop();
      },
    };
  },
};

export default definition;
