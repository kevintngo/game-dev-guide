/** Before-and-after pictures: the slider moves the line between the two. */

const flag = '__compareSlidersReady';
const scope = window as unknown as Record<string, boolean>;

if (!scope[flag]) {
  scope[flag] = true;

  document.addEventListener('input', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement)) return;
    const figure = input.closest<HTMLElement>('[data-compare]');
    const stage = figure?.querySelector<HTMLElement>('.compare-stage');
    if (!figure || !stage) return;

    const value = Number(input.value);
    stage.style.setProperty('--position', `${value}%`);
    const before = figure.querySelector('.compare-tag-before')?.textContent?.toLowerCase() ?? 'before';
    const after = figure.querySelector('.compare-tag-after')?.textContent?.toLowerCase() ?? 'after';
    input.setAttribute(
      'aria-valuetext',
      value <= 0 ? `All ${after}` : value >= 100 ? `All ${before}` : `${value} percent ${before}, the rest ${after}`,
    );
  });
}

export {};
