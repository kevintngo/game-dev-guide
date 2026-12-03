import * as THREE from 'three';
import { Polyline, addEdges, clamp, createCameraModel, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const SPEED = 3.2;
const PAUSE = 0.15;
const HOLD = 0.8;
const TRACK_END = 4.4;
/** Distance from a player's track back to the rail its camera rides on. */
const RAIL_GAP = 1.3;
const ZONE_DEPTH = 1.2;
/** Where the player walks to, in order: small steps around one spot, then a long run to the next. */
const STOPS = [0.6, -0.5, 0.5, -0.6, 0.4, 3.2, 2.6, 3.3, 2.7, 3.2, -3.0, -2.4, -3.2, -2.5, -3.0, 0];

interface Lane {
  trackZ: number;
  player: THREE.Mesh;
  rig: THREE.Group;
  centreMark: THREE.Mesh;
  sight: Polyline;
  sightPoints: [THREE.Vector3, THREE.Vector3];
  /** Total distance the camera has moved in this run. */
  travel: number;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.25, elevation: 0.62, distance: 13, target: [0, 0.3, -0.1] },
  previewTime: 5.6,
  controls: [
    {
      kind: 'range',
      id: 'width',
      label: 'Zone width',
      min: 0.4,
      max: 4,
      step: 0.2,
      value: 2,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'follow', label: 'Plain camera has moved' },
    { id: 'zone', label: 'Dead zone camera has moved' },
  ],

  setup({ scene, palette, number, readout, label }) {
    const createLane = (trackZ: number): Lane => {
      const railZ = trackZ - RAIL_GAP;
      scene.add(
        staticLine([new THREE.Vector3(-TRACK_END, 0.012, trackZ), new THREE.Vector3(TRACK_END, 0.012, trackZ)], palette.inkSoft, {
          width: 2,
          dotted: true,
        }),
      );
      const rail = new THREE.Mesh(new THREE.BoxGeometry(TRACK_END * 2 + 0.6, 0.08, 0.14), matte(palette.stone));
      rail.position.set(0, 0.04, railZ);
      addEdges(rail, palette.ink, 0.5);

      const player = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), matte(palette.red));
      player.position.set(0, 0.4, trackZ);
      addEdges(player, palette.ink, 0.6);

      // The camera rides the rail on a small carriage and looks forward at the track.
      const rig = new THREE.Group();
      rig.position.z = railZ;
      rig.rotation.y = Math.PI;
      const carriage = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.4), matte(palette.clay));
      carriage.position.y = 0.19;
      addEdges(carriage, palette.ink, 0.5);
      const model = createCameraModel(palette.ink, palette.cyan);
      model.position.y = 0.56;
      model.rotation.x = -0.12;
      model.scale.setScalar(1.15);
      rig.add(carriage, model);

      // A ring on the track marks the middle of this camera's picture.
      const centreMark = new THREE.Mesh(
        new THREE.RingGeometry(0.1, 0.16, 24),
        new THREE.MeshBasicMaterial({ color: palette.ink, side: THREE.DoubleSide }),
      );
      centreMark.rotation.x = -Math.PI / 2;
      centreMark.position.set(0, 0.03, trackZ);
      const sight = new Polyline(2, palette.ink, { width: 1.6, opacity: 0.45 });
      const sightPoints: [THREE.Vector3, THREE.Vector3] = [
        new THREE.Vector3(0, 0.6, railZ + 0.6),
        new THREE.Vector3(0, 0.03, trackZ),
      ];

      scene.add(solid(rail, false), solid(player), solid(rig), centreMark, sight.object);
      return { trackZ, player, rig, centreMark, sight, sightPoints, travel: 0 };
    };

    const follow = createLane(-1.2);
    const zone = createLane(1.9);

    // The dead zone: a box on the ground that travels with the second camera.
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(1, ZONE_DEPTH),
      new THREE.MeshBasicMaterial({ color: palette.lilac, transparent: true, opacity: 0.35, depthWrite: false }),
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(0, 0.008, zone.trackZ);
    fill.renderOrder = 1;
    const outline = new Polyline(5, palette.purple, { width: 3 });
    const corners = Array.from({ length: 5 }, () => new THREE.Vector3());
    scene.add(fill, outline.object);

    label('No dead zone: copies every step', new THREE.Vector3(0, 0, follow.trackZ - RAIL_GAP - 0.5), [0, -30]);
    const zoneLabel = label('Dead zone', new THREE.Vector3(0, 0, zone.trackZ + ZONE_DEPTH / 2), [0, 34]);

    let x = 0;
    let index = 0;
    let wait = 0;
    let centre = 0;
    let moving = false;

    const place = (lane: Lane, cameraX: number): void => {
      lane.player.position.x = x;
      lane.rig.position.x = cameraX;
      lane.centreMark.position.x = cameraX;
      lane.sightPoints[0].x = cameraX;
      lane.sightPoints[1].x = cameraX;
      lane.sight.set(lane.sightPoints);
    };

    return {
      update(dt) {
        // The player walks to the next stop, waits a moment, then picks the one after.
        const before = x;
        if (wait > 0) {
          wait -= dt;
          if (wait <= 0 && index === 0) {
            follow.travel = 0;
            zone.travel = 0;
          }
        } else if (dt > 0) {
          const stop = STOPS[index] ?? 0;
          const step = SPEED * dt;
          if (Math.abs(stop - x) <= step) {
            x = stop;
            index = (index + 1) % STOPS.length;
            wait = index === 0 ? HOLD : PAUSE;
          } else {
            x += Math.sign(stop - x) * step;
          }
        }

        // The dead zone camera moves only as far as it must to keep the player inside the box.
        const half = number('width') / 2;
        const held = centre;
        centre = clamp(centre, x - half, x + half);
        if (dt > 0) {
          follow.travel += Math.abs(x - before);
          zone.travel += Math.abs(centre - held);
          moving = centre !== held;
        }

        place(follow, x);
        place(zone, centre);

        fill.position.x = centre;
        fill.scale.x = half * 2;
        const near = zone.trackZ + ZONE_DEPTH / 2;
        const far = zone.trackZ - ZONE_DEPTH / 2;
        corners[0]?.set(centre - half, 0.02, far);
        corners[1]?.set(centre + half, 0.02, far);
        corners[2]?.set(centre + half, 0.02, near);
        corners[3]?.set(centre - half, 0.02, near);
        corners[4]?.set(centre - half, 0.02, far);
        outline.set(corners);

        zoneLabel.setText(moving ? 'Dead zone: camera is pushed along' : 'Dead zone: camera stays put');
        readout('follow', `${follow.travel.toFixed(1)} m`);
        readout('zone', `${zone.travel.toFixed(1)} m`);
      },
      onControl() {
        // A new width starts a fresh count, so the two totals stay comparable.
        follow.travel = 0;
        zone.travel = 0;
      },
    };
  },
};

export default definition;
