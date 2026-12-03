import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

/** A soft, non-shiny surface. The default look for every object in the guide. */
export function matte(
  color: number,
  options: THREE.MeshStandardMaterialParameters = {},
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, ...options });
}

/** Make a mesh cast and receive shadows, and return it. */
export function solid<T extends THREE.Object3D>(object: T, cast = true, receive = true): T {
  object.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return object;
}

/** Draw the hard edges of a mesh as thin lines. Gives shapes a crisp, drawn look. */
export function addEdges(mesh: THREE.Mesh, color: number, opacity = 1, thresholdAngle = 30): THREE.LineSegments {
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry, thresholdAngle),
    new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }),
  );
  edges.raycast = () => {};
  mesh.add(edges);
  return edges;
}

export interface LineStyle {
  width?: number;
  /** Draw as dots, like the dotted rules on the page. */
  dotted?: boolean;
  opacity?: number;
  depthTest?: boolean;
}

function lineMaterial(color: number, style: LineStyle): LineMaterial {
  const material = new LineMaterial({
    color,
    linewidth: style.width ?? 2.5,
    transparent: (style.opacity ?? 1) < 1,
    opacity: style.opacity ?? 1,
    depthTest: style.depthTest ?? true,
  });
  if (style.dotted) {
    material.dashed = true;
    material.dashSize = 0.06;
    material.gapSize = 0.16;
  }
  return material;
}

/** A line with real pixel width that does not change after it is made. */
export function staticLine(points: readonly THREE.Vector3[], color: number, style: LineStyle = {}): Line2 {
  const geometry = new LineGeometry();
  geometry.setFromPoints(points as THREE.Vector3[]);
  const line = new Line2(geometry, lineMaterial(color, style));
  if (style.dotted) line.computeLineDistances();
  line.raycast = () => {};
  return line;
}

/**
 * A line whose points change every frame. The buffers are allocated once and
 * rewritten in place, so nothing is created while the demo runs.
 */
export class Polyline {
  readonly object: Line2;
  private readonly buffer: THREE.InterleavedBuffer;
  private readonly capacity: number;

  constructor(maxPoints: number, color: number, style: Omit<LineStyle, 'dotted'> = {}) {
    this.capacity = Math.max(2, maxPoints);
    const geometry = new LineGeometry();
    geometry.setPositions(new Float32Array(this.capacity * 3));
    this.buffer = (geometry.getAttribute('instanceStart') as THREE.InterleavedBufferAttribute).data;
    this.buffer.setUsage(THREE.DynamicDrawUsage);
    geometry.instanceCount = 0;
    this.object = new Line2(geometry, lineMaterial(color, style));
    this.object.frustumCulled = false;
    this.object.raycast = () => {};
  }

  set(points: readonly THREE.Vector3[], count = points.length): void {
    const total = Math.min(count, this.capacity);
    const array = this.buffer.array as Float32Array;
    for (let i = 0; i < total - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      if (!a || !b) break;
      array.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
    }
    this.buffer.needsUpdate = true;
    this.object.geometry.instanceCount = Math.max(0, total - 1);
  }
}

/** Points on a flat circle, for orbit rings and distance markers. */
export function circlePoints(radius: number, segments = 96, y = 0): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const angle = (i / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius));
  }
  return points;
}

/** An arrow from one point to another. Call `set` to move it. */
export class Arrow {
  readonly object = new THREE.Group();
  private readonly shaft: Polyline;
  private readonly head: THREE.Mesh;
  private readonly direction = new THREE.Vector3();
  private readonly end = new THREE.Vector3();

  constructor(color: number, width = 3, headSize = 0.2) {
    this.shaft = new Polyline(2, color, { width });
    this.head = new THREE.Mesh(
      new THREE.ConeGeometry(headSize * 0.45, headSize, 16),
      new THREE.MeshBasicMaterial({ color }),
    );
    this.head.geometry.translate(0, -headSize / 2, 0);
    this.object.add(this.shaft.object, this.head);
  }

  set(from: THREE.Vector3, to: THREE.Vector3): void {
    this.direction.subVectors(to, from);
    const length = this.direction.length();
    this.object.visible = length > 1e-4;
    if (!this.object.visible) return;
    this.direction.divideScalar(length);
    this.end.copy(to).addScaledVector(this.direction, -0.1);
    this.shaft.set([from, this.end]);
    this.head.position.copy(to);
    this.head.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.direction);
  }
}

/** A sphere drawn as rows of dots, like a point cloud. */
export function dotGlobe(radius: number, color: number, rings = 14, perRing = 28, size = 2.4): THREE.Points {
  const positions: number[] = [];
  for (let ring = 1; ring < rings; ring += 1) {
    const phi = (ring / rings) * Math.PI;
    for (let i = 0; i < perRing; i += 1) {
      const theta = (i / perRing) * Math.PI * 2;
      positions.push(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta),
      );
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({ color, size, sizeAttenuation: false });
  const points = new THREE.Points(geometry, material);
  points.raycast = () => {};
  return points;
}

/** A small camera prop: a dark body with a bright lens. It looks down its own -Z axis. */
export function createCameraModel(bodyColor: number, lensColor: number): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.7), matte(bodyColor));
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.3, 24), matte(lensColor));
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.48;
  group.add(body, lens);
  return solid(group);
}

/** Free every geometry, material and texture under an object. */
export function disposeObject(root: THREE.Object3D): void {
  root.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Smooth start and stop between 0 and 1. */
export function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

/** Frame-rate independent blend factor: how far to move toward a target this frame. */
export function damp(sharpness: number, dt: number): number {
  return 1 - Math.exp(-sharpness * dt);
}
