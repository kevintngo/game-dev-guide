import * as THREE from 'three';
import { Polyline, addEdges, matte, solid, staticLine } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const SCREEN = { width: 5.6, height: 3.5, x: -1, y: 2.45 };
const TILE = { size: 1.3, x: 3.35, y: 1.75, z: 0.9 };
const PATTERNS = ['bands', 'rings', 'checker'];
/** The marked pixel visits these UV spots in turn, and stays this many seconds on each. */
const SPOTS: readonly (readonly [number, number])[] = [[0.3, 0.68], [0.7, 0.3], [0.56, 0.82], [0.16, 0.24]];
const STAY = 3;
/** A square one unit wide, as a closed loop. It is scaled to the size of one pixel. */
const CORNERS: readonly (readonly [number, number])[] = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]];

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** The whole program. It runs once for every pixel and only knows that pixel's UV and the time. */
const fragmentShader = /* glsl */ `
  uniform vec2 uGrid;
  uniform float uGap;
  uniform bool uSingle;
  uniform vec2 uOnly;
  uniform float uTime;
  uniform int uPattern;
  uniform vec3 uFirst;
  uniform vec3 uSecond;
  uniform vec3 uThird;
  uniform vec3 uGapColour;
  varying vec2 vUv;

  void main() {
    // Snap the UV to the middle of a big pixel, so the whole square gets one answer.
    vec2 uv = uSingle ? uOnly : (floor(vUv * uGrid) + 0.5) / uGrid;

    // Every pattern is a hard step: the answer is colour 0, 1 or 2, never a blend.
    float pick;
    if (uPattern == 0) {
      pick = floor(fract((uv.x * 1.6 + uv.y) * 2.0 - uTime * 0.3) * 3.0);
    } else if (uPattern == 1) {
      pick = floor(fract(length((uv - 0.5) * vec2(1.6, 1.0)) * 3.0 - uTime * 0.3) * 3.0);
    } else {
      pick = mod(floor(uv.x * 8.0 + uTime * 0.6) + floor(uv.y * 5.0), 2.0);
    }
    vec3 colour = pick < 0.5 ? uFirst : pick < 1.5 ? uSecond : uThird;

    // A thin dark gap around each big pixel, so it reads as a square.
    vec2 inside = fract(vUv * uGrid);
    vec2 keep = step(vec2(uGap), inside) * step(inside, vec2(1.0 - uGap));
    gl_FragColor = vec4(mix(uGapColour, colour, keep.x * keep.y), 1.0);
    #include <colorspace_fragment>
  }
`;

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.14, distance: 12.5, target: [0.15, 2.2, 0] },
  previewTime: 1.2,
  controls: [
    {
      kind: 'range',
      id: 'across',
      label: 'Pixels across',
      min: 8,
      max: 96,
      step: 8,
      value: 24,
      format: (value) => String(value),
      describe: (value) => `${value} pixels`,
    },
    {
      kind: 'range',
      id: 'speed',
      label: 'Speed',
      min: 0,
      max: 3,
      step: 0.1,
      value: 1,
      format: (value) => `${value.toFixed(1)}×`,
      describe: (value) => `${value.toFixed(1)} times normal speed`,
    },
    {
      kind: 'choice',
      id: 'pattern',
      label: 'Pattern',
      value: 'bands',
      options: [
        { value: 'bands', label: 'Bands' },
        { value: 'rings', label: 'Rings' },
        { value: 'checker', label: 'Checker' },
      ],
    },
  ],
  readouts: [
    { id: 'uv', label: 'Pixel UV' },
    { id: 'time', label: 'Time' },
    { id: 'runs', label: 'Runs per frame' },
  ],

  setup({ scene, palette, theme, number, text, readout, label }) {
    const dark = theme === 'dark' ? palette.stone : palette.ink;

    // Values every copy of the program shares: the time, the pattern and the palette colours.
    const shared = {
      uTime: { value: 0 },
      uPattern: { value: 0 },
      uFirst: { value: new THREE.Color(palette.purple) },
      uSecond: { value: new THREE.Color(palette.cyan) },
      uThird: { value: new THREE.Color(palette.neon) },
      uGapColour: { value: new THREE.Color(dark) },
    };
    const screenInputs = { uGrid: { value: new THREE.Vector2(24, 15) }, uGap: { value: 0.06 } };
    const tileInputs = { uOnly: { value: new THREE.Vector2(0.5, 0.5) } };
    const createMaterial = (single: boolean): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uGrid: { value: new THREE.Vector2(1, 1) },
          uGap: { value: 0 },
          uOnly: { value: new THREE.Vector2() },
          ...shared,
          ...(single ? tileInputs : screenInputs),
          uSingle: { value: single },
        },
      });

    // The monitor: a body on a stand, with the shader drawn on a flat panel at the front.
    const monitor = new THREE.Group();
    monitor.position.set(SCREEN.x, SCREEN.y, 0);
    const body = new THREE.Mesh(new THREE.BoxGeometry(SCREEN.width + 0.3, SCREEN.height + 0.3, 0.3), matte(palette.stone));
    body.position.z = -0.151;
    addEdges(body, palette.ink, 0.6);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.2), matte(palette.stone));
    neck.position.set(0, -SCREEN.height / 2 - 0.4, -0.15);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 1.1), matte(palette.stone));
    foot.position.set(0, -SCREEN.y + 0.05, -0.15);
    addEdges(foot, palette.ink, 0.6);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), createMaterial(false));
    monitor.add(solid(body), solid(neck), solid(foot), panel);
    scene.add(monitor);

    // The outline around one pixel: a wide line with a thin line of the opposite tone inside it.
    const square = CORNERS.map(([x, y]) => new THREE.Vector3(x, y, 0));
    const marker = new THREE.Group();
    const inner = staticLine(square, palette.clay, { width: 2.5 });
    inner.renderOrder = 1;
    marker.add(staticLine(square, palette.ink, { width: 7 }), inner);
    monitor.add(marker);
    label('One pixel', marker, [0, -14]);

    // The same program again on a large tile, fed with nothing but the marked pixel's UV.
    const tile = new THREE.Group();
    tile.position.set(TILE.x, TILE.y, TILE.z);
    const backing = new THREE.Mesh(new THREE.BoxGeometry(TILE.size + 0.2, TILE.size + 0.2, 0.12), matte(palette.stone));
    backing.position.z = -0.061;
    addEdges(backing, palette.ink, 0.6);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, TILE.y, 0.12), matte(palette.stone));
    post.position.set(0, -TILE.y / 2, -0.06);
    tile.add(solid(backing), solid(post), new THREE.Mesh(new THREE.PlaneGeometry(TILE.size, TILE.size), createMaterial(true)));
    scene.add(tile);
    label('Same pixel, enlarged',new THREE.Vector3(TILE.x, TILE.y + TILE.size / 2 + 0.1, TILE.z), [0, -8]);

    const from = new THREE.Vector3();
    const to = new THREE.Vector3(TILE.x - TILE.size / 2 - 0.1, TILE.y, TILE.z);
    const linkPoints = [from, to];
    const link = new Polyline(2, palette.ink, { width: 2, opacity: 0.7 });
    scene.add(link.object);

    let clock = 0;
    let visit = 0;

    return {
      update(dt) {
        clock += dt * number('speed');
        visit += dt;

        const across = number('across');
        const down = Math.round((across * SCREEN.height) / SCREEN.width);
        const [u, v] = SPOTS[Math.floor(visit / STAY) % SPOTS.length] ?? [0.5, 0.5];
        // The UV the program receives for the marked pixel: the middle of its square.
        const pixelU = (Math.floor(u * across) + 0.5) / across;
        const pixelV = (Math.floor(v * down) + 0.5) / down;

        shared.uTime.value = clock;
        shared.uPattern.value = Math.max(0, PATTERNS.indexOf(text('pattern')));
        screenInputs.uGrid.value.set(across, down);
        // The gaps would shimmer once the pixels get small, so drop them there.
        screenInputs.uGap.value = across <= 40 ? 0.06 : 0;
        tileInputs.uOnly.value.set(pixelU, pixelV);

        marker.scale.set(SCREEN.width / across, SCREEN.height / down, 1);
        marker.position.set((pixelU - 0.5) * SCREEN.width, (pixelV - 0.5) * SCREEN.height, 0.02);
        from.set(SCREEN.x + marker.position.x, SCREEN.y + marker.position.y, 0.03);
        link.set(linkPoints);

        readout('uv', `${pixelU.toFixed(2)}, ${pixelV.toFixed(2)}`);
        readout('time', `${clock.toFixed(1)} s`);
        readout('runs', `${across} × ${down} = ${(across * down).toLocaleString('en')}`);
      },
    };
  },
};

export default definition;
