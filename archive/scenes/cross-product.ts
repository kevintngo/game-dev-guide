import * as THREE from 'three';
import { Arrow, Polyline, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

/** Where the two arrows start. */
const ORIGIN = new THREE.Vector3(-2.2, 2.1, 0);
/** Metres on the stage for an arrow one unit long. */
const UNIT = 2;
const ARC = 32;

const definition: DemoDefinition = {
  camera: { azimuth: 0.5, elevation: 0.55, distance: 12, target: [0.2, 1.8, 0] },
  previewTime: 0.8,
  controls: [
    { kind: 'toggle', id: 'sweep', label: 'Sweep arrow B', value: true },
    {
      kind: 'range',
      id: 'angle',
      label: 'Angle, when not sweeping',
      min: 0,
      max: 360,
      step: 5,
      value: 60,
      format: (value) => `${value}°`,
      describe: (value) => `${value} degrees`,
    },
    { kind: 'toggle', id: 'swap', label: 'Swap the order', value: false },
  ],
  readouts: [
    { id: 'angle', label: 'Angle between A and B' },
    { id: 'length', label: 'Length of the result' },
    { id: 'side', label: 'Result points' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    // The plate: the flat shape that A and B span. Its four corners move every frame.
    const plateGeometry = new THREE.BufferGeometry();
    const platePosition = new THREE.BufferAttribute(new Float32Array(12), 3);
    plateGeometry.setAttribute('position', platePosition);
    plateGeometry.setIndex([0, 1, 2, 0, 2, 3]);
    const plate = new THREE.Mesh(
      plateGeometry,
      new THREE.MeshBasicMaterial({ color: palette.lilac, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    );
    plate.castShadow = true;
    plate.frustumCulled = false;
    const plateEdge = new Polyline(5, palette.ink, { width: 1.6, opacity: 0.5 });
    const arc = new Polyline(ARC + 1, palette.ink, { width: 2 });
    const hub = solid(new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), matte(palette.ink)));
    hub.position.copy(ORIGIN);
    const drop = staticLine([ORIGIN, new THREE.Vector3(ORIGIN.x, 0, ORIGIN.z)], palette.inkSoft, { width: 2, dotted: true });

    const arrowA = new Arrow(palette.blue, 4, 0.26);
    const arrowB = new Arrow(palette.red, 4, 0.26);
    const arrowC = new Arrow(palette.purple, 5, 0.3);
    scene.add(plate, plateEdge.object, arc.object, hub, drop, arrowA.object, arrowB.object, arrowC.object);

    // A triangle that tumbles. The same sum gives its normal from two of its edges.
    const facet = new THREE.Group();
    facet.position.set(3, 1.9, 0);
    const local = [new THREE.Vector3(-1.08, -0.66, 0.36), new THREE.Vector3(1.14, -0.48, -0.24), new THREE.Vector3(-0.12, 1.02, 0)] as const;
    const facetGeometry = new THREE.BufferGeometry().setFromPoints([...local]);
    facetGeometry.computeVertexNormals();
    facet.add(
      solid(new THREE.Mesh(facetGeometry, matte(palette.sky, { side: THREE.DoubleSide })), true, false),
      staticLine([...local, local[0]], palette.ink, { width: 2 }),
    );
    const edgeA = new Arrow(palette.blue, 3.5, 0.22);
    const edgeB = new Arrow(palette.red, 3.5, 0.22);
    const normalArrow = new Arrow(palette.purple, 4.5, 0.28);
    scene.add(facet, edgeA.object, edgeB.object, normalArrow.object);
    label('Normal from two edges', new THREE.Vector3(3, 3.9, 0), [0, 0]);

    const tipA = new THREE.Vector3();
    const tipB = new THREE.Vector3();
    const tipC = new THREE.Vector3();
    const far = new THREE.Vector3();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const cross = new THREE.Vector3();
    const corner = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
    const centre = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const normalTip = new THREE.Vector3();
    const arcMiddle = new THREE.Vector3();
    const platePoints = [ORIGIN, tipA, far, tipB, ORIGIN];
    const arcPoints = Array.from({ length: ARC + 1 }, () => new THREE.Vector3());

    label('A', tipA, [0, -8]);
    label('B', tipB, [0, -8]);
    const resultLabel = label('A × B', tipC, [0, -8]);
    const angleLabel = label('', arcMiddle, [0, 8]);

    let angle = 0.9;
    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        if (flag('sweep')) angle = (angle + dt * 0.45) % (Math.PI * 2);
        else angle = THREE.MathUtils.degToRad(number('angle'));
        const swap = flag('swap');

        // A stays put. B turns round the start point, flat like the hand of a clock.
        a.set(1, 0, 0);
        b.set(Math.cos(angle), 0, -Math.sin(angle));
        if (swap) cross.crossVectors(b, a);
        else cross.crossVectors(a, b);
        const length = cross.length();
        const between = a.angleTo(b);

        tipA.copy(ORIGIN).addScaledVector(a, UNIT);
        tipB.copy(ORIGIN).addScaledVector(b, UNIT);
        tipC.copy(ORIGIN).addScaledVector(cross, UNIT);
        far.copy(tipA).addScaledVector(b, UNIT);
        arrowA.set(ORIGIN, tipA);
        arrowB.set(ORIGIN, tipB);
        arrowC.set(ORIGIN, tipC);

        for (let i = 0; i < 4; i += 1) {
          const point = platePoints[i] ?? ORIGIN;
          platePosition.setXYZ(i, point.x, point.y, point.z);
        }
        platePosition.needsUpdate = true;
        plateEdge.set(platePoints);

        // A small arc marks the angle, measured the short way round.
        const short = angle > Math.PI ? angle - Math.PI * 2 : angle;
        for (let i = 0; i <= ARC; i += 1) {
          const turn = (short * i) / ARC;
          arcPoints[i]?.set(ORIGIN.x + 0.6 * Math.cos(turn), ORIGIN.y, ORIGIN.z - 0.6 * Math.sin(turn));
        }
        arc.set(arcPoints);
        arcMiddle.set(ORIGIN.x + 0.95 * Math.cos(short / 2), ORIGIN.y, ORIGIN.z - 0.95 * Math.sin(short / 2));

        // The triangle on the right: two edges from one corner, crossed, then made one unit long.
        facet.rotation.set(0.5 * Math.sin(clock * 0.5), clock * 0.35, 0);
        facet.updateMatrixWorld();
        for (let i = 0; i < 3; i += 1) corner[i]?.copy(local[i] ?? local[0]).applyMatrix4(facet.matrixWorld);
        a.subVectors(corner[1], corner[0]);
        b.subVectors(corner[2], corner[0]);
        if (swap) normal.crossVectors(b, a).normalize();
        else normal.crossVectors(a, b).normalize();
        centre.copy(corner[0]).add(corner[1]).add(corner[2]).divideScalar(3);
        normalTip.copy(centre).addScaledVector(normal, 1.3);
        edgeA.set(corner[0], corner[1]);
        edgeB.set(corner[0], corner[2]);
        normalArrow.set(centre, normalTip);

        const degrees = Math.round(THREE.MathUtils.radToDeg(between));
        const flat = length < 0.02;
        const name = swap ? 'B × A' : 'A × B';
        resultLabel.setText(flat ? `${name} is zero` : name);
        angleLabel.setText(`${degrees}°`);
        readout('angle', `${degrees}°`);
        readout('length', length.toFixed(2));
        readout('side', flat ? 'Nowhere' : cross.y > 0 ? 'Up' : 'Down');
      },
    };
  },
};

export default definition;
