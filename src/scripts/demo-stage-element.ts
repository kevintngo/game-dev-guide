/**
 * <demo-stage>: upgrades the static demo shell into a live 3D stage.
 *
 * Accessibility decisions, all from WCAG 2.2:
 * - Three.js and the scene load only when the stage nears the viewport.
 * - The demo runs only while it is on screen and the tab is visible.
 * - A pause button is always there (2.2.2), and with reduced motion the demo
 *   starts paused on a still frame.
 * - Every setting is a native form control, so the keyboard reaches all of it
 *   (2.1.3). Dragging the view is optional: the view angle has a slider (2.5.7).
 */

import type { Stage } from '../demos/kit/stage.ts';
import type { ControlValue, DemoControl, DemoDefinition, ThemeName } from '../demos/kit/types.ts';
import { POSTER_PREFIX } from './frame-cache.ts';

/**
 * A browser gives a page only so many WebGL contexts. A topic page holds up to
 * seven demos, so off-screen ones give theirs up once this many are in use. A
 * demo that gives its context up is rebuilt, with the same settings, when it
 * comes back. Demos on screen always keep theirs.
 */
const MAX_LIVE = 5;
const live: DemoStageElement[] = [];

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const VIEW_ID = '__view';

function currentTheme(): ThemeName {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

class DemoStageElement extends HTMLElement {
  private stage: Stage | null = null;
  private definition: DemoDefinition | null = null;
  private StageClass: typeof Stage | null = null;
  private loading = false;
  private onScreen = false;
  private paused = reducedMotion.matches;
  private readonly readoutNodes = new Map<string, HTMLElement>();
  private viewInput: HTMLInputElement | null = null;
  private viewOutput: HTMLOutputElement | null = null;
  private observer: IntersectionObserver | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private drag: { id: number; x: number; y: number } | null = null;
  private saved: { values: Record<string, ControlValue>; viewAngle: number } | null = null;
  private posterSaved = false;

  private get demoId(): string {
    return this.dataset.demo ?? '';
  }

  /** Only the default variant shows its caption and takes input on the stage itself. */
  private get full(): boolean {
    return (this.dataset.variant ?? 'default') === 'default';
  }

  private ref<T extends HTMLElement>(name: string): T | null {
    return this.querySelector<T>(`[data-${name}]`);
  }

  connectedCallback(): void {
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          this.onScreen = entry.isIntersecting;
          if (this.onScreen) {
            if (this.definition && !this.stage) this.mount(this.saved?.values, this.saved?.viewAngle);
            else void this.load();
          }
          this.sync();
        }
      },
      { rootMargin: '200px 0px' },
    );
    this.observer.observe(this);

    this.ref<HTMLButtonElement>('play')?.addEventListener('click', () => {
      this.paused = !this.paused;
      this.sync();
    });
    this.ref<HTMLButtonElement>('reset')?.addEventListener('click', () => this.mount());
    this.ref<HTMLFormElement>('controls')?.addEventListener('submit', (event) => event.preventDefault());

    document.addEventListener('visibilitychange', this.sync);
    document.addEventListener('themechange', this.onThemeChange);
    this.bindPointer();
  }

  disconnectedCallback(): void {
    this.observer?.disconnect();
    this.resizeObserver?.disconnect();
    document.removeEventListener('visibilitychange', this.sync);
    document.removeEventListener('themechange', this.onThemeChange);
    this.stage?.dispose(true);
    this.stage = null;
    this.release();
  }

  /** Mark this demo as the most recently used, and let the oldest off-screen ones go. */
  private claim(): void {
    this.release();
    live.push(this);
    while (live.length > MAX_LIVE) {
      const idle = live.find((entry) => !entry.onScreen);
      if (!idle) break;
      idle.suspend();
    }
  }

  private release(): void {
    const at = live.indexOf(this);
    if (at >= 0) live.splice(at, 1);
  }

  /** Give the WebGL context back. The settings are kept for the next mount. */
  private suspend(): void {
    this.release();
    if (!this.stage) return;
    this.saved = { values: { ...this.stage.values }, viewAngle: this.stage.viewAngle };
    this.resizeObserver?.disconnect();
    this.stage.dispose(true);
    this.stage = null;
    const canvas = this.ref<HTMLCanvasElement>('canvas');
    canvas?.replaceWith(canvas.cloneNode(false));
  }

  /** Keep one still frame for this session, so the next visit shows it before the demo has loaded. */
  private savePoster(canvas: HTMLCanvasElement): void {
    if (this.posterSaved) return;
    this.posterSaved = true;
    try {
      const key = `${POSTER_PREFIX}${currentTheme()}:${this.demoId}:${this.dataset.variant ?? 'default'}`;
      sessionStorage.setItem(key, canvas.toDataURL('image/webp', 0.8));
    } catch {
      // Storage full or blocked: the stage simply starts empty next time.
    }
  }

  private readonly onThemeChange = (): void => {
    // Scene colours depend on the theme, so rebuild with the same settings.
    if (this.stage) this.mount({ ...this.stage.values }, this.stage.viewAngle);
  };

  private async load(): Promise<void> {
    if (this.loading || this.definition) return;
    this.loading = true;
    const status = this.ref('status');
    try {
      const [{ Stage: StageClass }, { loadDemo }] = await Promise.all([
        import('../demos/kit/stage.ts'),
        import('../demos/registry.ts'),
      ]);
      this.StageClass = StageClass;
      this.definition = await loadDemo(this.demoId);
      this.mount();
      if (status) status.hidden = true;
      for (const name of ['play', 'reset']) {
        const button = this.ref<HTMLButtonElement>(name);
        if (button) button.disabled = false;
      }
    } catch (error) {
      console.error(`Demo "${this.demoId}" failed to start`, error);
      if (status) {
        status.hidden = false;
        status.textContent = this.full
          ? 'This 3D demo could not start in your browser. The text below describes what it shows.'
          : 'This 3D demo could not start in your browser.';
      }
    } finally {
      this.loading = false;
    }
  }

  /** Build, or rebuild, the stage. With no arguments it returns to the demo's defaults. */
  private mount(values?: Record<string, ControlValue>, viewAngle = 0): void {
    let canvas = this.ref<HTMLCanvasElement>('canvas');
    const viewport = this.ref('viewport');
    if (!this.definition || !this.StageClass || !canvas || !viewport) return;

    if (this.stage) {
      // A WebGL context cannot be handed to a second renderer cleanly, so a
      // rebuild releases the old context and starts on a fresh canvas.
      this.stage.dispose(true);
      const fresh = canvas.cloneNode(false) as HTMLCanvasElement;
      canvas.replaceWith(fresh);
      canvas = fresh;
    }
    // A preview draws its pause button over the stage. Labels keep out of that corner.
    const toggle = this.querySelector<HTMLElement>('.demo-toggle');
    const keepClear = toggle
      ? {
          size: toggle.offsetWidth,
          inset: viewport.getBoundingClientRect().right - toggle.getBoundingClientRect().right,
        }
      : null;
    this.stage = new this.StageClass({
      canvas,
      definition: this.definition,
      theme: currentTheme(),
      ...(values ? { values } : {}),
      ...(keepClear ? { keepClear } : {}),
      labelLayer: this.ref('labels'),
      onReadout: (id, text) => {
        const node = this.readoutNodes.get(id);
        if (node && node.textContent !== text) node.textContent = text;
      },
    });

    this.buildReadouts(this.definition);
    this.buildControls(this.definition, this.stage.values);
    this.stage.viewAngle = viewAngle;
    this.setViewAngle(viewAngle);

    const size = viewport.getBoundingClientRect();
    this.stage.resize(size.width, size.height);
    this.resizeObserver?.disconnect();
    this.resizeObserver = new ResizeObserver(([entry]) => {
      if (entry) this.stage?.resize(entry.contentRect.width, entry.contentRect.height);
    });
    this.resizeObserver.observe(viewport);

    // Show a representative moment first, so a paused demo is never empty.
    this.stage.advance(this.definition.previewTime ?? 1.5);
    this.stage.render();
    if (!values) this.savePoster(canvas);
    viewport.style.backgroundImage = '';
    viewport.removeAttribute('data-poster');
    this.saved = null;
    this.claim();
    this.sync();
  }

  private readonly sync = (): void => {
    const running = !this.paused && this.onScreen && document.visibilityState === 'visible';
    if (running) this.stage?.start();
    else this.stage?.stop();

    this.toggleAttribute('data-paused', this.paused);
    const label = this.ref('play-label');
    if (label) label.textContent = this.paused ? 'Play' : 'Pause';
  };

  private buildReadouts(definition: DemoDefinition): void {
    const list = this.ref('readouts');
    if (!list) return;
    list.replaceChildren();
    this.readoutNodes.clear();
    for (const readout of definition.readouts ?? []) {
      const row = element('div');
      const value = element('dd', undefined, '–');
      row.append(element('dt', undefined, readout.label), value);
      list.append(row);
      this.readoutNodes.set(readout.id, value);
    }
  }

  private buildControls(definition: DemoDefinition, values: Readonly<Record<string, ControlValue>>): void {
    const form = this.ref('controls');
    if (!form) return;
    form.replaceChildren();

    for (const control of definition.controls ?? []) {
      form.append(this.buildControl(control, values[control.id]));
    }

    this.viewInput = null;
    this.viewOutput = null;
    if (definition.orbit !== false) {
      const view = this.buildRange(
        {
          kind: 'range',
          id: VIEW_ID,
          label: 'View angle',
          min: -180,
          max: 180,
          step: 5,
          value: 0,
          format: (value) => `${Math.round(value)}°`,
          describe: (value) => `${Math.round(value)} degrees`,
        },
        0,
        (value) => {
          if (this.stage) this.stage.viewAngle = value;
        },
      );
      this.viewInput = view.querySelector('input');
      this.viewOutput = view.querySelector('output');
      form.append(view);
    }
  }

  private buildControl(control: DemoControl, current: ControlValue | undefined): HTMLElement {
    const id = `${this.demoId}-${control.id}`;

    if (control.kind === 'range') {
      return this.buildRange(control, typeof current === 'number' ? current : control.value, (value) =>
        this.stage?.setControl(control.id, value),
      );
    }

    if (control.kind === 'toggle') {
      const wrapper = element('div', 'control');
      const label = element('label', 'switch');
      const input = element('input');
      input.type = 'checkbox';
      input.id = id;
      input.setAttribute('role', 'switch');
      input.checked = typeof current === 'boolean' ? current : control.value;
      input.addEventListener('change', () => this.stage?.setControl(control.id, input.checked));
      label.append(input, element('span', 'switch-track'), element('span', undefined, control.label));
      wrapper.append(label);
      return wrapper;
    }

    if (control.kind === 'choice') {
      const fieldset = element('fieldset', 'control');
      fieldset.append(element('legend', undefined, control.label));
      const segments = element('div', 'segments');
      const selected = typeof current === 'string' ? current : control.value;
      for (const option of control.options) {
        const label = element('label', 'segment');
        const input = element('input');
        input.type = 'radio';
        input.name = id;
        input.value = option.value;
        input.checked = option.value === selected;
        input.addEventListener('change', () => {
          if (input.checked) this.stage?.setControl(control.id, option.value);
        });
        label.append(input, element('span', undefined, option.label));
        segments.append(label);
      }
      fieldset.append(segments);
      return fieldset;
    }

    const wrapper = element('div', 'control control-action');
    const button = element('button', 'button button-quiet button-small', control.label);
    button.type = 'button';
    button.addEventListener('click', () => this.stage?.trigger(control.id));
    wrapper.append(button);
    return wrapper;
  }

  private buildRange(
    control: Extract<DemoControl, { kind: 'range' }>,
    value: number,
    onInput: (value: number) => void,
  ): HTMLElement {
    const id = `${this.demoId}-${control.id}`;
    const format = control.format ?? ((next: number) => String(next));
    const describe = control.describe ?? format;

    const wrapper = element('div', 'control');
    const head = element('div', 'control-head');
    const label = element('label', undefined, control.label);
    label.htmlFor = id;
    const output = element('output', undefined, format(value));
    output.htmlFor.add(id);
    head.append(label, output);

    const input = element('input');
    input.type = 'range';
    input.id = id;
    input.min = String(control.min);
    input.max = String(control.max);
    input.step = String(control.step);
    input.value = String(value);
    input.setAttribute('aria-valuetext', describe(value));
    input.addEventListener('input', () => {
      const next = Number(input.value);
      output.textContent = format(next);
      input.setAttribute('aria-valuetext', describe(next));
      onInput(next);
    });

    wrapper.append(head, input);
    return wrapper;
  }

  private setViewAngle(degrees: number): void {
    const rounded = Math.round(degrees / 5) * 5;
    if (this.viewInput) {
      this.viewInput.value = String(rounded);
      this.viewInput.setAttribute('aria-valuetext', `${rounded} degrees`);
    }
    if (this.viewOutput) this.viewOutput.textContent = `${rounded}°`;
  }

  /** Optional pointer control: drag sideways to turn the view. */
  private bindPointer(): void {
    const viewport = this.ref('viewport');
    // A preview is a picture inside a link, so it does not take drags.
    if (!viewport || !this.full) return;

    viewport.addEventListener('pointerdown', (event) => {
      if (!this.stage || this.definition?.orbit === false || event.button !== 0) return;
      this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
      viewport.setPointerCapture(event.pointerId);
      viewport.toggleAttribute('data-dragging', true);
    });

    viewport.addEventListener('pointermove', (event) => {
      if (!this.drag || this.drag.id !== event.pointerId || !this.stage) return;
      this.stage.orbitBy(event.clientX - this.drag.x, event.clientY - this.drag.y);
      this.drag.x = event.clientX;
      this.drag.y = event.clientY;
      this.setViewAngle(this.stage.viewAngle);
    });

    const end = (event: PointerEvent): void => {
      if (this.drag?.id !== event.pointerId) return;
      this.drag = null;
      viewport.removeAttribute('data-dragging');
    };
    viewport.addEventListener('pointerup', end);
    viewport.addEventListener('pointercancel', end);
  }
}

if (!customElements.get('demo-stage')) {
  customElements.define('demo-stage', DemoStageElement);
}
