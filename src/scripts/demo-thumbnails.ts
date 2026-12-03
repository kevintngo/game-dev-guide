/**
 * Still frames for concept cards, topic cards and glossary entries.
 *
 * Each card shows one frame of its real demo. Frames are rendered one at a time
 * on a single off-screen canvas, when the card nears the viewport, then kept
 * for the rest of the session. No image files to keep in sync with the demos.
 */

import type { ThemeName } from '../demos/kit/types.ts';
import { THUMB_PREFIX } from './frame-cache.ts';

const WIDTH = 480;
const HEIGHT = 300;

/** Frames drawn on this page. Session storage can fill up, so it is only the second place to look. */
const frames = new Map<string, string>();

const flag = '__demoThumbnailsReady';
const scope = window as unknown as Record<string, boolean>;

function currentTheme(): ThemeName {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function readCache(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeCache(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Storage full or blocked: the frame is simply rendered again next time.
  }
}

async function renderFrame(id: string, theme: ThemeName): Promise<string> {
  const key = `${THUMB_PREFIX}${theme}:${id}`;
  const cached = frames.get(key) ?? readCache(key);
  if (cached) {
    frames.set(key, cached);
    return cached;
  }

  const [{ Stage }, { loadDemo }] = await Promise.all([
    import('../demos/kit/stage.ts'),
    import('../demos/registry.ts'),
  ]);
  const definition = await loadDemo(id);
  const canvas = document.createElement('canvas');
  const stage = new Stage({ canvas, definition, theme, pixelRatio: 1 });
  try {
    stage.resize(WIDTH, HEIGHT);
    stage.advance(definition.previewTime ?? 1.5);
    stage.render();
    const url = canvas.toDataURL('image/webp', 0.85);
    frames.set(key, url);
    writeCache(key, url);
    return url;
  } finally {
    stage.dispose(true);
  }
}

if (!scope[flag]) {
  scope[flag] = true;

  const pending: HTMLElement[] = [];
  let busy = false;

  const show = (target: HTMLElement, url: string): void => {
    const image = target.querySelector('img') ?? document.createElement('img');
    // The page puts cached frames back before first paint. Leave those alone.
    if (image.src === url) return;
    image.alt = '';
    image.width = WIDTH;
    image.height = HEIGHT;
    image.decoding = 'async';
    image.addEventListener('load', () => image.toggleAttribute('data-ready', true), { once: true });
    image.src = url;
    if (!image.isConnected) target.append(image);
  };

  const work = async (): Promise<void> => {
    if (busy) return;
    busy = true;
    while (pending.length > 0) {
      const target = pending.shift();
      const id = target?.dataset.demoThumb;
      if (!target || !id) continue;
      try {
        show(target, await renderFrame(id, currentTheme()));
      } catch (error) {
        // A missing frame only leaves the plain stage colour behind the card.
        console.warn(`No still frame for "${id}"`, error);
      }
    }
    busy = false;
  };

  const targets = [...document.querySelectorAll<HTMLElement>('[data-demo-thumb]')];
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        pending.push(entry.target as HTMLElement);
      }
      void work();
    },
    { rootMargin: '300px 0px' },
  );
  for (const target of targets) observer.observe(target);

  // Scene colours follow the theme, so redraw the frames that are already shown.
  document.addEventListener('themechange', () => {
    for (const target of targets) {
      if (target.querySelector('img') && !pending.includes(target)) pending.push(target);
    }
    void work();
  });
}
