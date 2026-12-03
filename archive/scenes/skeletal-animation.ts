import * as THREE from 'three';
import { Polyline, addEdges, clamp, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const LENGTH = 4.2;
const MAX_BONES = 8;
const RINGS = 42;
const SIDES = 20;

/** Two flat colours in bands along the limb, so the bend of the surface is easy to read. */
function stripes(first: number, second: number, bands: number): THREE.DataTexture {
  const bytes = [first, second].flatMap((color) => [color >> 16, (color >> 8) & 255, color & 255, 255]);
  const texture = new THREE.DataTexture(new Uint8Array(bytes), 1, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, bands / 2);
  texture.needsUpdate = true;
  return texture;
}

/** Tie every vertex to the bone it sits on, and share it with the next bone near a joint. */
function weigh(geometry: THREE.BufferGeometry, boneCount: number): void {
  const position = geometry.getAttribute('position');
  const indices = geometry.getAttribute('skinIndex') as THREE.BufferAttribute;
  const weights = geometry.getAttribute('skinWeight') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const along = clamp((position.getY(i) / LENGTH) * boneCount, 0, boneCount - 1e-4);
    const bone = Math.floor(along);
    // From -0.5 at the lower joint of this bone to 0.5 at the upper one.
    const side = along - bone - 0.5;
    const neighbour = clamp(bone + Math.sign(side), 0, boneCount - 1);
    const share = neighbour === bone ? 0 : Math.abs(side);
    indices.setXYZW(i, bone, neighbour, 0, 0);
    weights.setXYZW(i, 1 - share, share, 0, 0);
  }
  indices.needsUpdate = true;
  weights.needsUpdate = true;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.35, elevation: 0.26, distance: 10.6, target: [0, 2.35, 0] },
  previewTime: 1.5,
  controls: [
    { kind: 'toggle', id: 'bones', label: 'Show the bones', value: true },
    { kind: 'toggle', id: 'mesh', label: 'Show the mesh', value: true },
    {
      kind: 'range',
      id: 'count',
      label: 'Bones',
      min: 2,
      max: MAX_BONES,
      step: 1,
      value: 4,
      format: (value) => String(value),
      describe: (value) => `${value} bones`,
    },
  ],
  readouts: [
    { id: 'count', label: 'Bones' },
    { id: 'vertices', label: 'Vertices moved' },
  ],

  setup({ scene, palette, flag, number, readout, label }) {
    const pot = solid(new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 0.36, 40), matte(palette.stone)));
    pot.position.y = 0.18;
    addEdges(pot, palette.ink, 0.5);
    scene.add(pot);

    // The skin: a tapered tube. It never moves by itself, only through the bones.
    const geometry = new THREE.CylinderGeometry(0.14, 0.42, LENGTH, SIDES, RINGS);
    geometry.translate(0, LENGTH / 2, 0);
    const vertexCount = geometry.getAttribute('position').count;
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(vertexCount * 4), 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(vertexCount * 4), 4));
    const skin = matte(palette.white, { map: stripes(palette.sky, palette.cyan, RINGS / 2) });
    const mesh = solid(new THREE.SkinnedMesh(geometry, skin));
    mesh.position.y = 0.25;
    mesh.frustumCulled = false;
    scene.add(mesh);

    // The bones, drawn on top of the skin: a dot at each joint and a line along each bone.
    const chain = new Polyline(MAX_BONES + 1, palette.purple, { width: 4, depthTest: false });
    chain.object.material.transparent = true;
    chain.object.renderOrder = 4;
    const jointShape = new THREE.SphereGeometry(0.13, 20, 14);
    const jointMaterial = new THREE.MeshBasicMaterial({ color: palette.red, depthTest: false, transparent: true });
    const markers = Array.from({ length: MAX_BONES }, () => {
      const marker = new THREE.Mesh(jointShape, jointMaterial);
      marker.renderOrder = 5;
      return marker;
    });
    const points = Array.from({ length: MAX_BONES + 1 }, () => new THREE.Vector3());
    scene.add(chain.object, ...markers);

    const tip = new THREE.Object3D();
    const middle = new THREE.Object3D();
    const boneLabel = label('Bone', middle, [-56, 8]);
    const jointLabel = label('Joint', markers[1] ?? tip, [52, 8]);
    const meshLabel = label('Mesh', tip, [0, -14]);

    let bones: THREE.Bone[] = [];
    let skeleton: THREE.Skeleton | null = null;
    let clock = 0;

    /** Make a fresh chain of bones in a straight line and bind the skin to it. */
    const rebuild = (count: number): void => {
      const oldRoot = bones[0];
      if (oldRoot) mesh.remove(oldRoot);
      skeleton?.dispose();

      const segment = LENGTH / count;
      bones = Array.from({ length: count }, () => new THREE.Bone());
      bones.forEach((bone, index) => {
        const parent = bones[index - 1];
        if (!parent) return;
        parent.add(bone);
        bone.position.y = segment;
      });
      const root = bones[0];
      const last = bones[count - 1];
      if (!root || !last) return;
      mesh.add(root);
      root.add(middle);
      middle.position.y = segment / 2;
      last.add(tip);
      tip.position.y = segment;

      weigh(geometry, count);
      skeleton = new THREE.Skeleton(bones);
      mesh.bind(skeleton);
    };

    return {
      update(dt) {
        const count = number('count');
        if (count !== bones.length) rebuild(count);
        clock += dt;

        // Only the bones are turned. The same total curl is shared out between the joints.
        const curl = Math.sin(clock * 0.8) * 1.9;
        for (let i = 0; i < count; i += 1) {
          const bone = bones[i];
          if (!bone) continue;
          const along = i / count;
          const share = i === 0 ? 0.04 : 1 / (count - 1);
          bone.rotation.z = (curl + Math.sin(clock * 2.3 - along * 5) * 0.5) * share;
          bone.rotation.x = Math.sin(clock * 1.1 - along * 3) * 0.6 * share;
        }

        const showBones = flag('bones');
        const showMesh = flag('mesh');
        mesh.visible = showMesh;
        mesh.updateMatrixWorld(true);
        for (let i = 0; i <= MAX_BONES; i += 1) {
          const point = points[i];
          const source = i < count ? bones[i] : tip;
          if (!point || !source) continue;
          if (i <= count) point.setFromMatrixPosition(source.matrixWorld);
          const marker = markers[i];
          if (!marker) continue;
          marker.visible = showBones && i < count;
          marker.position.copy(point);
        }
        chain.set(points, count + 1);
        chain.object.visible = showBones;

        boneLabel.setVisible(showBones);
        jointLabel.setVisible(showBones);
        meshLabel.setVisible(showMesh);
        readout('count', String(count));
        readout('vertices', vertexCount.toLocaleString('en'));
      },
      dispose() {
        skeleton?.dispose();
      },
    };
  },
};

export default definition;
