import * as THREE from 'three';
import { clamp, disposeObject } from './helpers.ts';
import { getPalette, type Palette } from './palette.ts';
import type {
  ControlValue,
  DemoContext,
  DemoDefinition,
  DemoInstance,
  LabelHandle,
  StageLights,
  ThemeName,
} from './types.ts';

/** Scenes are composed for this aspect. Narrower canvases widen the lens to keep the sides in view. */
const DESIGN_ASPECT = 1.6;
const DEFAULT_FOV = 32;
const MAX_STEP = 1 / 20;

export interface StageOptions {
  canvas: HTMLCanvasElement;
  definition: DemoDefinition;
  theme: ThemeName;
  /** Control values to start from. Missing ids fall back to the demo's defaults. */
  values?: Readonly<Record<string, ControlValue>>;
  /** Element that holds the text labels. Leave out for thumbnails. */
  labelLayer?: HTMLElement | null;
  pixelRatio?: number;
  onReadout?: (id: string, text: string) => void;
  /**
   * A square in the bottom right corner that labels must stay out of, for a button drawn over
   * the stage. `size` is its side and `inset` its distance from both edges, in CSS pixels.
   */
  keepClear?: { size: number; inset: number };
}

interface Label {
  element: HTMLElement;
  anchor: THREE.Vector3 | THREE.Object3D;
  offset: readonly [number, number];
  visible: boolean;
  /** Size on screen in CSS pixels. Zero means "measure again". */
  width: number;
  height: number;
  /** How far the label sits from its own spot, to stay on the stage and clear of other labels. */
  dx: number;
  dy: number;
  /** Shown in the last frame, so a move can be eased. */
  placed: boolean;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Labels keep this far from the edge of the stage and from each other, in CSS pixels. */
const LABEL_EDGE = 4;
const LABEL_GAP = 3;

/**
 * One WebGL canvas with a camera, lights, a dotted ground and a demo on top.
 * The stage owns the render loop, so demos only describe how the scene changes.
 */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(DEFAULT_FOV, DESIGN_ASPECT, 0.1, 200);
  readonly palette: Palette;
  readonly values: Record<string, ControlValue> = {};

  private readonly definition: DemoDefinition;
  private readonly instance: DemoInstance;
  private readonly labelLayer: HTMLElement | null;
  private readonly keepClear: { size: number; inset: number } | null;
  private readonly labels: Label[] = [];
  private readonly onReadout: ((id: string, text: string) => void) | undefined;
  private readonly projected = new THREE.Vector3();
  private readonly boxes: Box[] = [];
  private labelTime = 0;
  private readonly target = new THREE.Vector3();

  private azimuth: number;
  private elevation: number;
  private width = 1;
  private height = 1;
  private time = 0;
  private running = false;
  private frame = 0;
  private last = 0;
  private dirty = true;
  private disposed = false;

  constructor(options: StageOptions) {
    const { canvas, definition, theme } = options;
    this.definition = definition;
    this.labelLayer = options.labelLayer ?? null;
    this.keepClear = options.keepClear ?? null;
    this.onReadout = options.onReadout;
    this.palette = getPalette(theme);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(options.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    for (const control of definition.controls ?? []) {
      if (control.kind !== 'action') this.values[control.id] = options.values?.[control.id] ?? control.value;
    }

    this.azimuth = definition.camera.azimuth;
    this.elevation = definition.camera.elevation;
    this.target.fromArray(definition.camera.target);

    const lights = this.buildLights(theme);
    if (definition.ground !== false) this.buildGround();

    const context: DemoContext = {
      scene: this.scene,
      camera: this.camera,
      renderer: this.renderer,
      lights,
      palette: this.palette,
      theme,
      number: (id) => Number(this.values[id] ?? 0),
      flag: (id) => this.values[id] === true,
      text: (id) => String(this.values[id] ?? ''),
      readout: (id, text) => this.onReadout?.(id, text),
      label: (text, anchor, offset = [0, -10]) => this.addLabel(text, anchor, offset),
    };

    this.instance = definition.setup(context);
    this.applyCamera();
    this.instance.update(0, 0);
  }

  /** Angle the reader has turned the view by, in degrees from the starting pose. */
  get viewAngle(): number {
    return THREE.MathUtils.radToDeg(this.azimuth - this.definition.camera.azimuth);
  }

  set viewAngle(degrees: number) {
    this.azimuth = this.definition.camera.azimuth + THREE.MathUtils.degToRad(degrees);
    this.invalidate();
  }

  /** Turn the view by a drag distance in pixels. */
  orbitBy(deltaX: number, deltaY: number): void {
    this.azimuth -= deltaX * 0.008;
    this.elevation = clamp(this.elevation + deltaY * 0.006, 0.08, 1.4);
    // Keep the angle readable by the view slider: wrap to one full turn.
    const base = this.definition.camera.azimuth;
    const turn = Math.PI * 2;
    this.azimuth = base + ((((this.azimuth - base + Math.PI) % turn) + turn) % turn) - Math.PI;
    this.invalidate();
  }

  resize(width: number, height: number): void {
    if (width < 1 || height < 1) return;
    this.width = width;
    this.height = height;
    this.renderer.setSize(width, height, false);
    // Labels wrap on a narrow stage, so their sizes change with it.
    for (const label of this.labels) label.width = 0;

    const aspect = width / height;
    const fov = this.definition.camera.fov ?? DEFAULT_FOV;
    if (aspect < DESIGN_ASPECT) {
      const horizontal = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * DESIGN_ASPECT);
      this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(horizontal / 2) / aspect));
    } else {
      this.camera.fov = fov;
    }
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }

  setControl(id: string, value: ControlValue): void {
    this.values[id] = value;
    this.instance.onControl?.(id, value);
    this.invalidate();
  }

  /** Press an action button. */
  trigger(id: string): void {
    this.instance.onControl?.(id, true);
    this.invalidate();
  }

  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.last = 0;
    this.schedule();
  }

  stop(): void {
    this.running = false;
  }

  /** Run the simulation forward without drawing. Used for still frames. */
  advance(seconds: number): void {
    const step = 1 / 60;
    for (let elapsed = 0; elapsed < seconds; elapsed += step) {
      this.instance.update(step, this.time);
      this.time += step;
    }
    this.invalidate();
  }

  /** Draw one frame now. */
  render(): void {
    if (this.disposed) return;
    this.dirty = false;
    this.applyCamera();
    this.renderer.render(this.scene, this.camera);
    this.placeLabels();
  }

  /** Ask for a redraw while paused, for example after a control changed. */
  invalidate(): void {
    this.dirty = true;
    this.schedule();
  }

  dispose(loseContext = false): void {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.instance.dispose?.();
    disposeObject(this.scene);
    for (const label of this.labels) label.element.remove();
    this.renderer.dispose();
    if (loseContext) this.renderer.forceContextLoss();
  }

  private schedule(): void {
    if (this.frame !== 0 || this.disposed) return;
    this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (this.disposed) return;

    if (this.running) {
      const dt = this.last === 0 ? 1 / 60 : Math.min((now - this.last) / 1000, MAX_STEP);
      this.last = now;
      this.instance.update(dt, this.time);
      this.time += dt;
      this.render();
      this.schedule();
    } else if (this.dirty) {
      this.instance.update(0, this.time);
      this.render();
    }
  };

  private applyCamera(): void {
    const { distance } = this.definition.camera;
    const flat = Math.cos(this.elevation) * distance;
    this.camera.position.set(
      this.target.x + Math.sin(this.azimuth) * flat,
      this.target.y + Math.sin(this.elevation) * distance,
      this.target.z + Math.cos(this.azimuth) * flat,
    );
    this.camera.lookAt(this.target);
  }

  private buildLights(theme: ThemeName): StageLights {
    const hemisphere = new THREE.HemisphereLight(0xffffff, theme === 'dark' ? 0x3a3842 : 0xd6ddd8, 1.7);
    this.scene.add(hemisphere);

    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(5, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -10;
    key.shadow.camera.right = 10;
    key.shadow.camera.top = 10;
    key.shadow.camera.bottom = -10;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 40;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.03;
    key.shadow.radius = 3;
    this.scene.add(key, key.target);

    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(-6, 4, -5);
    this.scene.add(fill);
    return { key, fill, ambient: hemisphere };
  }

  private buildGround(): void {
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.ShadowMaterial({ opacity: this.palette.shadowOpacity }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.receiveShadow = true;
    shadow.raycast = () => {};
    this.scene.add(shadow);

    // A disc of dots, one per unit, echoing the dotted rules on the page.
    const positions: number[] = [];
    const radius = 11;
    for (let x = -radius; x <= radius; x += 1) {
      for (let z = -radius; z <= radius; z += 1) {
        if (x * x + z * z <= radius * radius) positions.push(x, 0.002, z);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const dots = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: this.palette.inkSoft,
        size: 2 * this.renderer.getPixelRatio(),
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    dots.raycast = () => {};
    this.scene.add(dots);
  }

  private addLabel(
    text: string,
    anchor: THREE.Vector3 | THREE.Object3D,
    offset: readonly [number, number],
  ): LabelHandle {
    const element = document.createElement('span');
    element.className = 'demo-label';
    element.textContent = text;
    const label: Label = { element, anchor, offset, visible: true, width: 0, height: 0, dx: 0, dy: 0, placed: false };
    if (this.labelLayer) {
      this.labelLayer.append(element);
      this.labels.push(label);
    }
    return {
      setText: (next) => {
        if (element.textContent === next) return;
        element.textContent = next;
        label.width = 0;
      },
      setVisible: (visible) => {
        label.visible = visible;
      },
    };
  }

  /**
   * Put each label above its anchor, then keep it readable: inside the stage and
   * clear of the labels placed before it. Labels are placed in the order the demo
   * made them, so the first ones keep their spot and later ones give way.
   */
  private placeLabels(): void {
    if (this.labels.length === 0) return;

    // While the demo runs, a label that has to give way glides. A still frame snaps.
    const now = performance.now();
    const elapsed = now - this.labelTime;
    const ease = this.running && elapsed < 100 ? 1 - Math.exp(-elapsed / 70) : 1;
    this.labelTime = now;

    const boxes = this.boxes;
    boxes.length = 0;
    if (this.keepClear) {
      const { size, inset } = this.keepClear;
      boxes.push({ x: this.width - inset - size, y: this.height - inset - size, w: size, h: size });
    }
    const maxX = this.width - LABEL_EDGE;
    const maxY = this.height - LABEL_EDGE;

    for (const label of this.labels) {
      if (label.anchor instanceof THREE.Vector3) this.projected.copy(label.anchor);
      else label.anchor.getWorldPosition(this.projected);
      this.projected.project(this.camera);

      const shown =
        label.visible && this.projected.z < 1 && Math.abs(this.projected.x) < 1.1 && Math.abs(this.projected.y) < 1.1;
      if (label.element.hidden === shown) {
        label.element.hidden = !shown;
        label.width = 0;
      }
      if (!shown) {
        label.placed = false;
        continue;
      }
      if (label.width === 0) {
        label.width = label.element.offsetWidth;
        label.height = label.element.offsetHeight;
      }

      const w = label.width;
      const h = label.height;
      const homeX = (this.projected.x * 0.5 + 0.5) * this.width + label.offset[0] - w / 2;
      const homeY = (-this.projected.y * 0.5 + 0.5) * this.height + label.offset[1] - h;
      const startX = clamp(homeX, LABEL_EDGE, Math.max(LABEL_EDGE, maxX - w));
      const startY = clamp(homeY, LABEL_EDGE, Math.max(LABEL_EDGE, maxY - h));
      let x = startX;
      let y = startY;

      const blocked = (cx: number, cy: number): boolean =>
        boxes.some(
          (box) =>
            cx < box.x + box.w + LABEL_GAP &&
            cx + w + LABEL_GAP > box.x &&
            cy < box.y + box.h + LABEL_GAP &&
            cy + h + LABEL_GAP > box.y,
        );

      if (blocked(x, y)) {
        // Try the free spots right above, below and beside every label already placed, and
        // take the nearest. A label that has already moved one way keeps to that side, so
        // it does not flip back and forth while things move.
        let best = Infinity;
        const consider = (cx: number, cy: number, keeps: boolean): void => {
          if (cx < LABEL_EDGE || cy < LABEL_EDGE || cx + w > maxX || cy + h > maxY) return;
          const cost = (Math.abs(cx - startX) + Math.abs(cy - startY)) * (keeps ? 0.6 : 1);
          if (cost >= best || blocked(cx, cy)) return;
          best = cost;
          x = cx;
          y = cy;
        };
        for (const box of boxes) {
          consider(startX, box.y - h - LABEL_GAP, label.dy < -1);
          consider(startX, box.y + box.h + LABEL_GAP, label.dy > 1);
          consider(box.x - w - LABEL_GAP, startY, label.dx < -1);
          consider(box.x + box.w + LABEL_GAP, startY, label.dx > 1);
        }
      }
      boxes.push({ x, y, w, h });

      const k = label.placed ? ease : 1;
      label.dx += (x - homeX - label.dx) * k;
      label.dy += (y - homeY - label.dy) * k;
      label.placed = true;
      label.element.style.transform = `translate(${(homeX + label.dx).toFixed(1)}px, ${(homeY + label.dy).toFixed(1)}px)`;
    }
  }
}
