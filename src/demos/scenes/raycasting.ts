import * as THREE from 'three';
import { Arrow, Polyline, addEdges, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const ORIGIN = new THREE.Vector3(-4.4, 0.85, 0);

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.62, distance: 15.5, target: [0, 0.5, 0] },
  previewTime: 1.4,
  controls: [
    { kind: 'toggle', id: 'sweep', label: 'Sweep the ray', value: true },
    {
      kind: 'range',
      id: 'aim',
      label: 'Aim, when not sweeping',
      min: -40,
      max: 40,
      step: 1,
      value: -12,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees`,
    },
    {
      kind: 'range',
      id: 'reach',
      label: 'Maximum distance',
      min: 2,
      max: 10,
      step: 0.5,
      value: 9,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'hit', label: 'Hit' },
    { id: 'distance', label: 'Distance' },
  ],

  setup({ scene, palette, flag, number, readout }) {
    // Three shapes to aim at.
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.7, 1.5), matte(palette.purple));
    box.position.set(0.4, 0.85, -1.9);
    box.rotation.y = 0.5;
    box.name = 'Box';
    addEdges(box, palette.ink, 0.6);

    const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), matte(palette.sky));
    ball.position.set(2.3, 1, 0.5);
    ball.name = 'Ball';

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.9, 40), matte(palette.neon));
    pillar.position.set(-0.6, 0.95, 2);
    pillar.name = 'Pillar';

    const targets = [box, ball, pillar];
    scene.add(...targets.map((target) => solid(target)));

    // The emitter: a base that stays put and a head that turns with the ray.
    const base = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.6, 32), matte(palette.clay)));
    base.position.set(ORIGIN.x, 0.3, ORIGIN.z);
    addEdges(base, palette.ink, 0.5);
    const head = new THREE.Group();
    head.position.copy(ORIGIN);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.5), matte(palette.ink));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.6, 16), matte(palette.ink));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.x = 0.5;
    head.add(solid(housing), solid(barrel));
    scene.add(base, head);

    const ray = new Polyline(2, palette.red, { width: 3.5 });
    const beyond = new Polyline(2, palette.red, { width: 2, opacity: 0.25 });
    const normalArrow = new Arrow(palette.blue, 3.5, 0.26);
    const hitDot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshBasicMaterial({ color: palette.red }));
    const endMark = new THREE.Mesh(
      new THREE.RingGeometry(0.1, 0.16, 24),
      new THREE.MeshBasicMaterial({ color: palette.red, side: THREE.DoubleSide }),
    );
    scene.add(ray.object, beyond.object, normalArrow.object, hitDot, endMark);

    const raycaster = new THREE.Raycaster();
    const direction = new THREE.Vector3();
    const end = new THREE.Vector3();
    const limit = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const arrowTip = new THREE.Vector3();
    let sweep = 0;

    return {
      update(dt, time) {
        if (flag('sweep')) sweep = Math.sin(time * 0.55) * 0.66;
        else sweep = THREE.MathUtils.degToRad(-number('aim'));
        void dt;

        direction.set(Math.cos(sweep), 0, Math.sin(sweep));
        head.rotation.y = -sweep;

        const reach = number('reach');
        raycaster.set(ORIGIN, direction);
        raycaster.far = reach;
        const hit = raycaster.intersectObjects(targets, false)[0];
        limit.copy(ORIGIN).addScaledVector(direction, reach);

        if (hit && hit.face) {
          end.copy(hit.point);
          normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
          arrowTip.copy(end).addScaledVector(normal, 1);
          normalArrow.set(end, arrowTip);
          hitDot.position.copy(end);
          readout('hit', hit.object.name);
          readout('distance', `${hit.distance.toFixed(2)} m`);
        } else {
          end.copy(limit);
          endMark.position.copy(end);
          endMark.lookAt(ORIGIN);
          readout('hit', 'Nothing');
          readout('distance', `over ${reach.toFixed(1)} m`);
        }

        const found = Boolean(hit);
        normalArrow.object.visible = found;
        hitDot.visible = found;
        endMark.visible = !found;
        beyond.object.visible = found;
        ray.set([ORIGIN, end]);
        beyond.set([end, limit]);
      },
    };
  },
};

export default definition;
