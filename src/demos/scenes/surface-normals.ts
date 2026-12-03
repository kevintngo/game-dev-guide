import * as THREE from 'three';
import { Arrow, addEdges, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const RADIUS = 1.6;
const CENTRE = new THREE.Vector3(0, 2, 0);
const LAMP_ORBIT = 3.6;

const definition: DemoDefinition = {
  camera: { azimuth: 0.5, elevation: 0.4, distance: 13, target: [0, 1.8, 0] },
  previewTime: 1.6,
  controls: [
    { kind: 'toggle', id: 'smooth', label: 'Smooth normals', value: false },
    { kind: 'toggle', id: 'lines', label: 'Show the normals', value: true },
    {
      kind: 'range',
      id: 'height',
      label: 'Lamp height',
      min: 0.5,
      max: 5.5,
      step: 0.1,
      value: 4,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [{ id: 'lit', label: 'Faces lit' }],

  setup({ scene, palette, lights, flag, number, readout, label }) {
    // Lower the even light, so the lamp does the shading.
    lights.ambient.intensity = 0.6;
    lights.fill.intensity = 0;
    lights.key.intensity = 2.3;

    const geometry = new THREE.IcosahedronGeometry(RADIUS, 1);
    const position = geometry.getAttribute('position');
    const faceCount = position.count / 3;

    // Two sets of normals for the same triangles.
    const flat = new Float32Array(geometry.getAttribute('normal').array);
    const smooth = new Float32Array(position.count * 3);
    const vertex = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i).normalize();
      smooth.set([vertex.x, vertex.y, vertex.z], i * 3);
    }
    const normal = new THREE.BufferAttribute(new Float32Array(flat), 3);
    geometry.setAttribute('normal', normal);

    const gem = solid(new THREE.Mesh(geometry, matte(palette.cyan)));
    gem.position.copy(CENTRE);
    const edges = addEdges(gem, palette.ink, 0.45, 1);
    scene.add(gem);

    // One short line per face, and one per corner for the smooth case.
    const faceNormals: THREE.Vector3[] = [];
    const faceLines: number[] = [];
    const cornerLines: number[] = [];
    const seen = new Set<string>();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let face = 0; face < faceCount; face += 1) {
      a.fromBufferAttribute(position, face * 3);
      b.fromBufferAttribute(position, face * 3 + 1);
      c.fromBufferAttribute(position, face * 3 + 2);
      const centroid = a.clone().add(b).add(c).divideScalar(3);
      const direction = new THREE.Vector3().fromArray(flat, face * 9);
      faceNormals.push(direction);
      const tip = centroid.clone().addScaledVector(direction, 0.42);
      faceLines.push(centroid.x, centroid.y, centroid.z, tip.x, tip.y, tip.z);
      for (const corner of [a, b, c]) {
        const key = `${corner.x.toFixed(3)},${corner.y.toFixed(3)},${corner.z.toFixed(3)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const end = corner.clone().multiplyScalar(1 + 0.42 / RADIUS);
        cornerLines.push(corner.x, corner.y, corner.z, end.x, end.y, end.z);
      }
    }
    const lineMaterial = new THREE.LineBasicMaterial({ color: palette.ink });
    const makeLines = (values: number[]): THREE.LineSegments => {
      const lineGeometry = new THREE.BufferGeometry();
      lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3));
      const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
      gem.add(lines);
      return lines;
    };
    const faceLineSet = makeLines(faceLines);
    const cornerLineSet = makeLines(cornerLines);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), new THREE.MeshBasicMaterial({ color: palette.yellow }));
    addEdges(lamp, palette.ink, 0.6, 30);
    scene.add(lamp);
    label('Lamp', lamp, [0, -16]);

    const toLamp = new Arrow(palette.bronze, 2.5, 0.22);
    scene.add(toLamp.object);

    const lightDirection = new THREE.Vector3();
    const arrowEnd = new THREE.Vector3();
    let showingSmooth: boolean | null = null;

    return {
      update(_dt, time) {
        const smoothed = flag('smooth');
        if (smoothed !== showingSmooth) {
          showingSmooth = smoothed;
          (normal.array as Float32Array).set(smoothed ? smooth : flat);
          normal.needsUpdate = true;
          edges.visible = !smoothed;
        }
        const lines = flag('lines');
        faceLineSet.visible = lines && !smoothed;
        cornerLineSet.visible = lines && smoothed;

        const angle = time * 0.5 + 0.6;
        lamp.position.set(Math.cos(angle) * LAMP_ORBIT, number('height'), Math.sin(angle) * LAMP_ORBIT);
        lights.key.position.copy(lamp.position);
        lights.key.target.position.copy(CENTRE);

        lightDirection.subVectors(lamp.position, CENTRE).normalize();
        arrowEnd.copy(CENTRE).addScaledVector(lightDirection, RADIUS + 1.1);
        toLamp.set(CENTRE.clone().addScaledVector(lightDirection, RADIUS + 0.15), arrowEnd);

        // A face catches light when its normal and the direction to the lamp agree.
        let lit = 0;
        for (const direction of faceNormals) {
          if (direction.dot(lightDirection) > 0) lit += 1;
        }
        readout('lit', `${lit} of ${faceCount}`);
      },
      dispose() {
        lineMaterial.dispose();
      },
    };
  },
};

export default definition;
