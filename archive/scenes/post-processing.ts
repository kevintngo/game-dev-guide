import * as THREE from 'three';
import { addEdges, disposeObject, matte, solid } from '../kit/helpers.ts';
import type { DemoDefinition } from '../kit/types.ts';

const WIDTH = 7.2;
const HEIGHT = 4.5;
const MIDDLE = 2.85;

const EFFECTS: Record<string, { index: number; name: string; note: string; passes: string }> = {
  bloom: { index: 0, name: 'With bloom', note: 'Bright areas spread a glow', passes: '3: blur across, blur down, add' },
  tone: { index: 1, name: 'With tone mapping', note: 'Bright colours squeezed into range', passes: '1' },
  grade: { index: 2, name: 'With a colour grade', note: 'Warm tint and more contrast', passes: '1' },
  pixelate: { index: 3, name: 'Pixelated', note: 'One colour for each block', passes: '1' },
};

/** Covers the whole target, whatever camera is used. */
const PASS_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/** Blur along one direction. The threshold keeps only the part of a colour above full brightness. */
const BLUR_FRAGMENT = /* glsl */ `
  uniform sampler2D source;
  uniform vec2 direction;
  uniform float threshold;
  varying vec2 vUv;
  void main() {
    vec3 sum = vec3(0.0);
    float total = 0.0;
    for (int i = -16; i <= 16; i++) {
      float weight = exp(-float(i * i) / 90.0);
      vec3 texel = texture2D(source, vUv + direction * float(i)).rgb;
      sum += max(texel - threshold, 0.0) * weight;
      total += weight;
    }
    gl_FragColor = vec4(sum / total, 1.0);
  }
`;

const SCREEN_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** Shows the picture, and changes only the part to the right of the dividing line. */
const SCREEN_FRAGMENT = /* glsl */ `
  uniform sampler2D picture;
  uniform sampler2D glow;
  uniform float split;
  uniform float strength;
  uniform int effect;
  varying vec2 vUv;

  vec3 squeeze(vec3 x) {
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
  }

  void main() {
    bool changed = vUv.x > split;
    vec2 uv = vUv;
    if (changed && effect == 3) {
      vec2 blocks = vec2(16.0, 10.0) * mix(12.0, 2.0, strength);
      uv = (floor(uv * blocks) + 0.5) / blocks;
    }
    vec3 colour = texture2D(picture, uv).rgb;
    if (changed && effect == 0) colour += texture2D(glow, uv).rgb * strength * 1.4;
    if (changed && effect == 1) colour = mix(min(colour, vec3(1.0)), squeeze(colour * 0.7), strength);
    if (changed && effect == 2) {
      vec3 graded = pow(colour / 0.25, vec3(1.5)) * 0.25 * vec3(1.3, 0.95, 0.55);
      colour = mix(colour, graded, strength);
    }
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`;

const definition: DemoDefinition = {
  camera: { azimuth: 0.3, elevation: 0.16, distance: 14, target: [0, 2.75, 0] },
  previewTime: 0.5,
  controls: [
    {
      kind: 'choice',
      id: 'effect',
      label: 'Effect',
      value: 'bloom',
      options: [
        { value: 'bloom', label: 'Bloom' },
        { value: 'tone', label: 'Tone mapping' },
        { value: 'grade', label: 'Colour grade' },
        { value: 'pixelate', label: 'Pixelate' },
      ],
    },
    {
      kind: 'range',
      id: 'strength',
      label: 'Strength',
      min: 0,
      max: 100,
      step: 5,
      value: 70,
      format: (value) => `${value}%`,
      describe: (value) => `${value} percent`,
    },
  ],
  readouts: [
    { id: 'effect', label: 'Effect' },
    { id: 'passes', label: 'Passes over the picture' },
  ],

  setup({ scene, renderer, palette, number, text, readout, label }) {
    // The small scene that gets photographed. It keeps colours brighter than the screen can show.
    const set = new THREE.Scene();
    set.background = new THREE.Color(palette.purple);
    const sun = new THREE.DirectionalLight(palette.white, 1.2);
    sun.position.set(3, 6, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -5;
    sun.shadow.camera.right = sun.shadow.camera.top = 5;
    sun.shadow.camera.far = 20;
    sun.shadow.normalBias = 0.03;
    const lampLight = new THREE.PointLight(new THREE.Color(palette.yellow).lerp(new THREE.Color(palette.white), 0.5), 18);
    set.add(new THREE.HemisphereLight(palette.white, palette.lilac, 1.1), sun, lampLight);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), matte(palette.lilac));
    floor.rotation.x = -Math.PI / 2;
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), matte(palette.purple));
    wall.position.set(0, 5, -2.6);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 32, 20),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.yellow).multiplyScalar(4) }),
    );
    lamp.position.set(0, 1.05, 0.2);
    lampLight.position.copy(lamp.position);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.7, 12), matte(palette.ink));
    post.position.set(0, 0.35, 0.2);
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 1), matte(palette.blue));
    box.position.set(-1.9, 0.65, -0.5);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 6), matte(palette.red, { flatShading: true }));
    cone.position.set(1.9, 0.65, -0.4);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 16, 40), matte(palette.pink));
    ring.position.set(-1, 0.56, 1.3);
    const spark = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.3, 0.3),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(palette.cyan).multiplyScalar(3) }),
    );
    set.add(solid(floor, false), solid(wall, false), lamp, post, solid(box), solid(cone), solid(ring), spark);

    const lens = new THREE.PerspectiveCamera(36, WIDTH / HEIGHT, 0.1, 60);
    lens.position.set(0, 2.4, 7.2);
    lens.lookAt(0, 0.8, 0);

    // Off-screen pictures: the scene itself, and two smaller ones for the blur.
    const picture = new THREE.WebGLRenderTarget(800, 500, { type: THREE.HalfFloatType, samples: 4 });
    const blurAcross = new THREE.WebGLRenderTarget(320, 200, { type: THREE.HalfFloatType, depthBuffer: false });
    const blurDown = new THREE.WebGLRenderTarget(320, 200, { type: THREE.HalfFloatType, depthBuffer: false });
    const blur = {
      source: { value: picture.texture },
      direction: { value: new THREE.Vector2() },
      threshold: { value: 1 },
    };
    const pass = new THREE.Scene();
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ uniforms: blur, vertexShader: PASS_VERTEX, fragmentShader: BLUR_FRAGMENT, depthTest: false }),
    );
    sheet.frustumCulled = false;
    pass.add(sheet);
    const passCamera = new THREE.Camera();

    // The screen on the stage.
    const uniforms = {
      picture: { value: picture.texture },
      glow: { value: blurDown.texture },
      split: { value: 0.5 },
      strength: { value: 0.7 },
      effect: { value: 0 },
    };
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDTH, HEIGHT),
      new THREE.ShaderMaterial({ uniforms, vertexShader: SCREEN_VERTEX, fragmentShader: SCREEN_FRAGMENT }),
    );
    screen.position.set(0, MIDDLE, 0.12);
    const frame = solid(new THREE.Mesh(new THREE.BoxGeometry(WIDTH + 0.3, HEIGHT + 0.3, 0.22), matte(palette.ink)));
    frame.position.set(0, MIDDLE, 0);
    addEdges(frame, palette.ink, 0.6);
    const footHeight = MIDDLE - HEIGHT / 2 - 0.15;
    for (const x of [-2.6, 2.6]) {
      const foot = solid(new THREE.Mesh(new THREE.BoxGeometry(0.3, footHeight, 1.3), matte(palette.stone)));
      foot.position.set(x, footHeight / 2, 0);
      addEdges(foot, palette.ink, 0.6);
      scene.add(foot);
    }
    const divider = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, HEIGHT + 0.5, 0.06),
      new THREE.MeshBasicMaterial({ color: palette.ink }),
    );
    scene.add(frame, screen, divider);

    const top = MIDDLE + HEIGHT / 2 + 0.2;
    label('Original picture', new THREE.Vector3(-WIDTH * 0.36, top, 0));
    const changed = label('With bloom', new THREE.Vector3(WIDTH * 0.36, top, 0));
    let clock = 0;

    return {
      update(dt) {
        clock += dt;
        const effect = EFFECTS[text('effect')] ?? EFFECTS['bloom']!;
        const split = 0.5 + 0.28 * Math.sin((clock - 0.5) * 0.55);
        uniforms.effect.value = effect.index;
        uniforms.strength.value = number('strength') / 100;
        uniforms.split.value = split;
        divider.position.set((split - 0.5) * WIDTH, MIDDLE, 0.16);

        // Keep the small scene moving, so the picture is plainly drawn again every frame.
        box.rotation.y = 0.5 + clock * 0.3;
        ring.rotation.y = clock * 0.9;
        spark.position.set(Math.cos(clock * 0.8) * 1.5, 0.5 + Math.sin(clock * 1.7) * 0.15, 0.2 + Math.sin(clock * 0.8) * 1.5);
        spark.rotation.set(clock, clock * 1.3, 0);

        const previous = renderer.getRenderTarget();
        renderer.setRenderTarget(picture);
        renderer.render(set, lens);
        if (effect.index === 0) {
          // Bloom needs two more passes: keep what is too bright and blur it across, then blur that down.
          blur.source.value = picture.texture;
          blur.direction.value.set(1.5 / blurAcross.width, 0);
          blur.threshold.value = 1;
          renderer.setRenderTarget(blurAcross);
          renderer.render(pass, passCamera);
          blur.source.value = blurAcross.texture;
          blur.direction.value.set(0, 1.5 / blurAcross.height);
          blur.threshold.value = 0;
          renderer.setRenderTarget(blurDown);
          renderer.render(pass, passCamera);
        }
        renderer.setRenderTarget(previous);

        changed.setText(effect.name);
        readout('effect', effect.note);
        readout('passes', effect.passes);
      },
      dispose() {
        disposeObject(set);
        disposeObject(pass);
        sun.dispose();
        picture.dispose();
        blurAcross.dispose();
        blurDown.dispose();
      },
    };
  },
};

export default definition;
