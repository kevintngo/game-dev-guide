/** Copy the text of the element named by a button's data-copy attribute. */

const flag = '__copyButtonsReady';
const scope = window as unknown as Record<string, boolean>;

if (!scope[flag]) {
  scope[flag] = true;

  document.addEventListener('click', async (event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('[data-copy]');
    if (!button) return;

    const source = document.getElementById(button.dataset.copy ?? '');
    const text = source?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const label = button.querySelector('[data-copy-label]');
    const status = button.closest('.prompt')?.querySelector('[data-copy-status]');

    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      // No clipboard access: select the text so the reader can copy it by hand.
      if (source) {
        const range = document.createRange();
        range.selectNodeContents(source);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
    }

    if (label) label.textContent = copied ? 'Copied' : 'Selected';
    if (status) status.textContent = copied ? 'Prompt line copied.' : 'Prompt line selected. Copy it with your keyboard.';
    button.toggleAttribute('data-copied', true);

    window.setTimeout(() => {
      if (label) label.textContent = 'Copy';
      button.removeAttribute('data-copied');
    }, 2400);
  });
}

export {};
