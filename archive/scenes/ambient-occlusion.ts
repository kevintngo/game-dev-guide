import * as THREE from 'three';
import { Polyline, addEdges, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const WIDTH = 3.6;
const DEPTH = 3;
const HEIGHT = 2.4;
/** Distance between vertices. Occlusion is stored once per vertex, so this sets how fine the shading is. */
const SPACING = 0.1;
const RAYS = 32;
/** The two rooms sit this far either side of the middle. */
const ROOM_X = 2.1;
const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);

/** A box that blocks rays: centre, half size and a turn about the upright axis. */
interface Blocker {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  cos: number;
  sin: number;
}

function blocker(x: number, y: number, z: number, width: number, height: number, depth: number, turn = 0): Blocker {
  return { x, y, z, hx: width / 2, hy: height / 2, hz: depth / 2, cos: Math.cos(turn), sin: Math.sin(turn) };
}

/** The stretch of the current ray that is inside the current box. */
const span = { near: 0, far: 0 };

/** Narrow the span to one pair of faces. Returns false as soon as the ray misses. */
function clip(origin: number, direction: number, half: number): boolean {
  if (Math.abs(direction) < 1e-9) return Math.abs(origin) <= half;
  const first = (-half - origin) / direction;
  const second = (half - origin) / direction;
  span.near = Math.max(span.near, Math.min(first, second));
  span.far = Math.min(span.far, Math.max(first, second));
  return span.near <= span.far;
}

/** Distance along a ray to the first blocker, or Infinity when nothing is hit within `reach`. */
function castRay(blockers: readonly Blocker[], origin: THREE.Vector3, direction: THREE.Vector3, reach: number): number {
  let nearest = Infinity;
  for (const box of blockers) {
    // Turn the ray into the box's own frame, where its faces line up with the axes.
    const px = origin.x - box.x;
    const pz = origin.z - box.z;
    span.near = 0;
    span.far = reach;
    if (
      clip(px * box.cos - pz * box.sin, direction.x * box.cos - direction.z * box.sin, box.hx) &&
      clip(origin.y - box.y, direction.y, box.hy) &&
      clip(px * box.sin + pz * box.cos, direction.x * box.sin + direction.z * box.cos, box.hz)
    ) {
      nearest = Math.min(nearest, span.near);
    }
  }
  return nearest;
}

interface Part {
  geometry: THREE.BufferGeometry;
  colour: number;
  wall: boolean;
  /** Share of the rays that were blocked, per vertex. */
  occlusion: Float32Array;
}

const definition: DemoDefinition = {
  camera: { azimuth: 0.08, elevation: 0.5, distance: 13, target: [0, 0.7, 0] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'choice',
      id: 'view',
      label: 'View',
      value: 'lit',
      options: [
        { value: 'lit', label: 'Lit' },
        { value: 'occlusion', label: 'Occlusion only' },
      ],
    },
    {
      kind: 'range',
      id: 'strength',
      label: 'Strength',
      min: 0,
      max: 150,
      step: 5,
      value: 100,
      format: (value) => `${value}%`,
      describe: (value) => `${value} percent`,
    },
    {
      kind: 'range',
      id: 'reach',
      label: 'Reach',
      min: 0.2,
      max: 2,
      step: 0.1,
      value: 0.8,
      format: (value) => `${value.toFixed(1)} m`,
      describe: (value) => `${value.toFixed(1)} metres`,
    },
  ],
  readouts: [
    { id: 'rays', label: 'Rays cast in the bake' },
    { id: 'probe', label: 'At the moving point' },
  ],

  setup({ scene, palette, number, text, readout, label }) {
    // One room, described twice: as boxes that block rays, and as meshes with many vertices.
    const blocks = [
      { x: -1.2, y: 0.6, z: -0.9, width: 1.2, height: 1.2, depth: 1.2, turn: 0, colour: palette.purple },
      { x: -0.2, y: 0.4, z: -1.1, width: 0.8, height: 0.8, depth: 0.8, turn: 0, colour: palette.sky },
      { x: -1.2, y: 1.55, z: -0.9, width: 0.7, height: 0.7, depth: 0.7, turn: 0.5, colour: palette.pink },
      { x: 1, y: 0.25, z: -0.5, width: 1, height: 0.5, depth: 0.7, turn: -0.35, colour: palette.neon },
    ];
    const blockers = [
      blocker(0, -0.1, 0, WIDTH, 0.2, DEPTH),
      blocker(0, HEIGHT / 2, -DEPTH / 2 - 0.1, WIDTH, HEIGHT, 0.2),
      blocker(-WIDTH / 2 - 0.1, HEIGHT / 2, 0, 0.2, HEIGHT, DEPTH),
      ...blocks.map((b) => blocker(b.x, b.y, b.z, b.width, b.height, b.depth, b.turn)),
    ];

    const cells = (length: number): number => Math.round(length / SPACING);
    const shapes: { geometry: THREE.BufferGeometry; colour: number; wall: boolean }[] = [
      { geometry: new THREE.PlaneGeometry(WIDTH, DEPTH, cells(WIDTH), cells(DEPTH)).rotateX(-Math.PI / 2), colour: palette.sage, wall: false },
      { geometry: new THREE.PlaneGeometry(WIDTH, HEIGHT, cells(WIDTH), cells(HEIGHT)).translate(0, HEIGHT / 2, -DEPTH / 2), colour: palette.sage, wall: true },
      { geometry: new THREE.PlaneGeometry(DEPTH, HEIGHT, cells(DEPTH), cells(HEIGHT)).rotateY(Math.PI / 2).translate(-WIDTH / 2, HEIGHT / 2, 0), colour: palette.sage, wall: true },
      ...blocks.map((b) => ({
        geometry: new THREE.BoxGeometry(b.width, b.height, b.depth, cells(b.width), cells(b.height), cells(b.depth))
          .rotateY(b.turn)
          .translate(b.x, b.y, b.z),
        colour: b.colour,
        wall: false,
      })),
    ];
    const parts: Part[] = shapes.map((shape) => {
      const count = shape.geometry.getAttribute('position').count;
      shape.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
      return { ...shape, occlusion: new Float32Array(count) };
    });

    // The same set of directions is used at every point: spread over a dome, denser near the top.
    const dome = Array.from({ length: RAYS }, (_, index) => {
      const share = (index + 0.5) / RAYS;
      const angle = index * 2.399963;
      return new THREE.Vector3(Math.cos(angle) * Math.sqrt(share), Math.sin(angle) * Math.sqrt(share), Math.sqrt(1 - share));
    });
    const directions = dome.map(() => new THREE.Vector3());
    const distances = new Float32Array(RAYS);
    const origin = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const bitangent = new THREE.Vector3();

    /** Cast the dome of rays from one point on a surface. Returns how many were blocked. */
    const castDome = (point: THREE.Vector3, normal: THREE.Vector3, reach: number): number => {
      tangent.crossVectors(Math.abs(normal.y) > 0.9 ? AXIS_X : AXIS_Y, normal).normalize();
      bitangent.crossVectors(normal, tangent);
      origin.copy(point).addScaledVector(normal, 0.01);
      let blocked = 0;
      for (let i = 0; i < RAYS; i += 1) {
        const ray = dome[i];
        const direction = directions[i];
        if (!ray || !direction) continue;
        direction.copy(normal).multiplyScalar(ray.z).addScaledVector(tangent, ray.x).addScaledVector(bitangent, ray.y);
        distances[i] = castRay(blockers, origin, direction, reach);
        if ((distances[i] ?? Infinity) <= reach) blocked += 1;
      }
      return blocked;
    };

    const point = new THREE.Vector3();
    const normal = new THREE.Vector3();
    let raysCast = 0;

    /** The bake: visit every vertex once and remember how closed in it is. */
    const bake = (reach: number): void => {
      raysCast = 0;
      for (const part of parts) {
        const positions = part.geometry.getAttribute('position');
        const normals = part.geometry.getAttribute('normal');
        for (let i = 0; i < positions.count; i += 1) {
          point.fromBufferAttribute(positions, i);
          normal.fromBufferAttribute(normals, i);
          part.occlusion[i] = castDome(point, normal, reach) / RAYS;
        }
        raysCast += positions.count * RAYS;
      }
    };

    /** Turn the stored occlusion into a vertex colour that darkens the surface. */
    const shade = (strength: number): void => {
      for (const part of parts) {
        const colours = part.geometry.getAttribute('color');
        for (let i = 0; i < colours.count; i += 1) {
          const light = 1 - Math.min(1, strength * (part.occlusion[i] ?? 0));
          colours.setXYZ(i, light, light, light);
        }
        colours.needsUpdate = true;
      }
    };

    // Two copies of the room share the same vertices. Only the right one reads the stored colours.
    // It is a mirror image of the left one, so neither side wall stands between the rooms.
    const buildRoom = (x: number, shaded: boolean): THREE.Mesh[] => {
      const room = new THREE.Group();
      room.position.set(x, 0.01, 0);
      room.scale.x = shaded ? -1 : 1;
      scene.add(room);
      return parts.map((part) => {
        const side = part.wall ? THREE.DoubleSide : THREE.FrontSide;
        const mesh: THREE.Mesh = new THREE.Mesh(part.geometry, matte(part.colour, { vertexColors: shaded, side }));
        if (!part.wall) addEdges(mesh, palette.ink, 0.3);
        room.add(solid(mesh));
        return mesh;
      });
    };
    buildRoom(-ROOM_X, false);
    const shadedMeshes = buildRoom(ROOM_X, true);
    const litMaterials = shadedMeshes.map((mesh) => mesh.material);
    const occlusionOnly = new THREE.MeshBasicMaterial({ color: palette.white, vertexColors: true, side: THREE.DoubleSide });
    label('Without', new THREE.Vector3(-ROOM_X, HEIGHT + 0.1, -DEPTH / 2));
    label('With ambient occlusion', new THREE.Vector3(ROOM_X, HEIGHT + 0.1, -DEPTH / 2));

    // A point that slides over the floor of the right room and shows its own rays.
    const probe = new THREE.Group();
    const blockedRays = new Polyline(RAYS * 2 + 1, palette.red, { width: 2.5 });
    const clearRays = new Polyline(RAYS * 2 + 1, palette.ink, { width: 1.5, opacity: 0.45 });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshBasicMaterial({ color: palette.ink }));
    probe.add(blockedRays.object, clearRays.object, dot);
    probe.position.set(ROOM_X, 0.01, 0);
    scene.add(probe);
    /** Copy a point of the room into the mirrored room on the right. */
    const mirror = (target: THREE.Vector3 | undefined, source: THREE.Vector3): void => {
      target?.set(-source.x, source.y, source.z);
    };
    const probeLabel = label('', dot, [0, 34]);
    const blockedPath = Array.from({ length: RAYS * 2 + 1 }, () => new THREE.Vector3());
    const clearPath = Array.from({ length: RAYS * 2 + 1 }, () => new THREE.Vector3());
    const open = new THREE.Vector3(1.3, 0, 1.05);
    const tucked = new THREE.Vector3(-0.38, 0, -0.42);
    const end = new THREE.Vector3();

    let clock = 0;
    let bakedReach = -1;
    let shadedStrength = -1;
    let view = '';

    return {
      update(dt) {
        clock += dt;
        const reach = number('reach');
        const strength = number('strength') / 100;
        if (reach !== bakedReach) {
          bakedReach = reach;
          shadedStrength = -1;
          bake(reach);
        }
        if (strength !== shadedStrength) {
          shadedStrength = strength;
          shade(strength);
        }
        if (text('view') !== view) {
          view = text('view');
          shadedMeshes.forEach((mesh, index) => {
            mesh.material = view === 'occlusion' ? occlusionOnly : (litMaterials[index] ?? occlusionOnly);
          });
        }

        // Slide from the open floor into the corner between two blocks and back.
        point.lerpVectors(open, tucked, 0.5 - 0.5 * Math.cos(clock * 0.7 + 2));
        const blocked = castDome(point, AXIS_Y, reach);
        mirror(dot.position, origin);
        let blockedCount = 0;
        let clearCount = 0;
        for (let i = 0; i < RAYS; i += 1) {
          const direction = directions[i];
          const distance = distances[i] ?? Infinity;
          if (!direction) continue;
          end.copy(origin).addScaledVector(direction, Math.min(distance, reach));
          if (distance <= reach) {
            mirror(blockedPath[blockedCount], origin);
            mirror(blockedPath[blockedCount + 1], end);
            blockedCount += 2;
          } else {
            mirror(clearPath[clearCount], origin);
            mirror(clearPath[clearCount + 1], end);
            clearCount += 2;
          }
        }
        blockedRays.set(blockedPath, blockedCount);
        clearRays.set(clearPath, clearCount);

        const darker = Math.round(Math.min(1, (strength * blocked) / RAYS) * 100);
        probeLabel.setText(`${blocked} of ${RAYS} rays blocked`);
        readout('rays', raysCast.toLocaleString('en'));
        readout('probe', `${blocked} of ${RAYS} rays blocked, ${darker}% darker`);
      },
      dispose() {
        // Whichever set of materials is not on the meshes right now is not reached by the stage.
        occlusionOnly.dispose();
        for (const material of litMaterials.flat()) material.dispose();
      },
    };
  },
};

export default definition;
