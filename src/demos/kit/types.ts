import type * as THREE from 'three';
import type { Palette } from './palette.ts';

export type ThemeName = 'light' | 'dark';
export type ControlValue = number | boolean | string;

export interface RangeControl {
  kind: 'range';
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  /** Short text for the visible value, such as "45°". */
  format?: (value: number) => string;
  /** Full words for screen readers, such as "45 degrees". */
  describe?: (value: number) => string;
}

export interface ToggleControl {
  kind: 'toggle';
  id: string;
  label: string;
  value: boolean;
}

export interface ChoiceControl {
  kind: 'choice';
  id: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
}

export interface ActionControl {
  kind: 'action';
  id: string;
  label: string;
}

export type DemoControl = RangeControl | ToggleControl | ChoiceControl | ActionControl;

export interface ReadoutSpec {
  id: string;
  label: string;
}

/** Where the camera sits: angles in radians around a target point. */
export interface CameraPose {
  azimuth: number;
  elevation: number;
  distance: number;
  target: readonly [number, number, number];
  /** Vertical field of view in degrees at a 16:10 aspect. */
  fov?: number;
}

export interface LabelHandle {
  setText(text: string): void;
  setVisible(visible: boolean): void;
}

export interface StageLights {
  /** Main light. Casts the shadows. */
  key: THREE.DirectionalLight;
  /** Weak light from the other side. */
  fill: THREE.DirectionalLight;
  /** Even light from the sky and the ground. */
  ambient: THREE.HemisphereLight;
}

export interface DemoContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  /** The stage lighting, for scenes that need to move or dim it. */
  lights: StageLights;
  palette: Palette;
  theme: ThemeName;
  /** Current control values, read as the right type. */
  number(id: string): number;
  flag(id: string): boolean;
  text(id: string): string;
  /** Show a value in the readout row under the canvas. */
  readout(id: string, text: string): void;
  /** Pin a text label to a point or an object in the scene. */
  label(text: string, anchor: THREE.Vector3 | THREE.Object3D, offset?: readonly [number, number]): LabelHandle;
}

export interface DemoInstance {
  /**
   * Advance the scene. `dt` is 0 when the demo is paused and only a control
   * changed, so the scene must be drawable from the current values alone.
   */
  update(dt: number, time: number): void;
  /** Called when an action button is pressed or a value changes. */
  onControl?(id: string, value: ControlValue): void;
  dispose?(): void;
}

export interface DemoDefinition {
  camera: CameraPose;
  controls?: readonly DemoControl[];
  readouts?: readonly ReadoutSpec[];
  /** Seconds to simulate before the still frame used for thumbnails and reduced motion. */
  previewTime?: number;
  /** Draw the dotted ground and its soft shadow. On by default. */
  ground?: boolean;
  /** Let the reader turn the view. On by default. */
  orbit?: boolean;
  setup(context: DemoContext): DemoInstance;
}
