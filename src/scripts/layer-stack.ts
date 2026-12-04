/**
 * Layer stacks: a frame that tilts, spreads into its layers, names each one and folds back, on a
 * loop. The script only writes custom properties; the CSS turns them into the 3D stack, so without
 * script, or with reduced motion, the CSS defaults leave the stack spread out and still.
 */

const flag = '__layerStacksReady';
const scope = window as unknown as Record<string, boolean>;

/** Seconds into the loop for each beat. */
const beat = {
  tilt: [1.5, 3.0],
  spread: [2.3, 3.6],
  frameOut: [2.4, 2.9],
  firstLayer: 3.8,
  perLayer: 1.7,
  fold: [12.5, 13.7],
  frameIn: [13.2, 13.6],
  loop: 17,
} as const;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const segment = (t: number, [from, to]: readonly [number, number]) => clamp((t - from) / (to - from));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

function start(figure: HTMLElement) {
  const stage = figure.querySelector<HTMLElement>('.stack-stage');
  const button = figure.querySelector<HTMLButtonElement>('.stack-toggle');
  if (!stage || !button) return;
  const planes = [...stage.querySelectorAll<HTMLElement>('.stack-plane')];
  const rows = [...stage.querySelectorAll<HTMLElement>('.stack-list li')];
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let time = 0;
  let last = 0;
  let paused = false;
  let visible = false;
  let frame = 0;
  /** While paused, frames still run until the chosen layer has eased into place. */
  let settling = false;
  const picks = rows.map((row) => row.querySelector<HTMLButtonElement>('.stack-pick'));
  const lift = planes.map(() => 0);

  const draw = (t: number, dt: number) => {
    const fold = easeInOut(segment(t, beat.fold));
    const tilt = easeInOut(segment(t, beat.tilt)) * (1 - fold);
    const spread = easeInOut(segment(t, beat.spread)) * (1 - fold);
    const full = 1 - segment(t, beat.frameOut) + segment(t, beat.frameIn);
    const step = Math.floor((t - beat.firstLayer) / beat.perLayer);
    const active = t >= beat.firstLayer && step < planes.length ? step : -1;

    stage.style.setProperty('--a', tilt.toFixed(4));
    stage.style.setProperty('--sep', spread.toFixed(4));
    stage.style.setProperty('--full', clamp(full).toFixed(3));
    stage.style.setProperty('--rows', spread.toFixed(3));

    const ease = 1 - Math.exp(-dt * 9);
    planes.forEach((plane, index) => {
      const was = lift[index] ?? 0;
      const now = was + ((index === active ? 1 : 0) - was) * ease;
      lift[index] = now;
      const dim = active < 0 || index === active ? 1 : 0.4;
      plane.style.setProperty('--lift', now.toFixed(4));
      plane.style.setProperty('--op', (1 + (dim - 1) * spread).toFixed(3));
    });
    rows.forEach((row, index) => row.classList.toggle('is-active', index === active));
    picks.forEach((pick, index) => pick?.setAttribute('aria-pressed', String(paused && index === active)));
    settling = lift.some((value, index) => Math.abs((index === active ? 1 : 0) - value) > 0.002);
  };

  const tick = (now: number) => {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!paused) time = (time + dt) % beat.loop;
    draw(time, dt);
    frame = 0;
    update();
    if (!frame) last = 0;
  };

  const update = () => {
    const run = visible && (!paused || settling) && !motion.matches && !document.hidden;
    if (run && !frame) {
      frame = requestAnimationFrame(tick);
    } else if (!run && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    }
  };

  const setMotion = () => {
    figure.classList.toggle('is-animated', !motion.matches);
    button.hidden = motion.matches;
    if (motion.matches) {
      ['--a', '--sep', '--full', '--rows'].forEach((name) => stage.style.removeProperty(name));
      planes.forEach((plane) => {
        plane.style.removeProperty('--lift');
        plane.style.removeProperty('--op');
      });
      rows.forEach((row) => row.classList.remove('is-active'));
    } else {
      draw(time, 0);
    }
    update();
  };

  const setPaused = (value: boolean) => {
    paused = value;
    button.textContent = paused ? 'Play' : 'Pause';
    button.setAttribute('aria-label', paused ? 'Play the layer animation' : 'Pause the layer animation');
  };

  button.addEventListener('click', () => {
    setPaused(!paused);
    last = 0;
    draw(time, 0);
    update();
  });
  button.setAttribute('aria-label', 'Pause the layer animation');

  // Choosing a layer holds the spread-out stack on it; Play carries on from there.
  picks.forEach((pick, index) => {
    pick?.addEventListener('click', () => {
      time = beat.firstLayer + (index + 0.5) * beat.perLayer;
      setPaused(true);
      if (motion.matches) {
        draw(time, 1);
        return;
      }
      settling = true;
      last = 0;
      update();
    });
  });

  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    update();
  }).observe(stage);
  document.addEventListener('visibilitychange', update);
  motion.addEventListener('change', setMotion);
  setMotion();
}

if (!scope[flag]) {
  scope[flag] = true;
  document.querySelectorAll<HTMLElement>('[data-stack]').forEach(start);
}

export {};
