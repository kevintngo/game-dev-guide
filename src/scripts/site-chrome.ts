/** Theme switch, mobile menu and small interface details shared by every page. */

type Theme = 'light' | 'dark';

const root = document.documentElement;
const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

function currentTheme(): Theme {
  return root.dataset.theme === 'dark' ? 'dark' : 'light';
}

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem('theme');
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function applyTheme(theme: Theme): void {
  if (currentTheme() !== theme) {
    root.dataset.theme = theme;
    document.dispatchEvent(new CustomEvent<Theme>('themechange', { detail: theme }));
  }
  // The button names the theme it switches to.
  for (const label of document.querySelectorAll('[data-theme-label]')) {
    label.textContent = theme === 'dark' ? 'Light theme' : 'Dark theme';
  }
}

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')) {
  button.addEventListener('click', () => {
    const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Private windows may refuse storage. The choice still applies to this page.
    }
    applyTheme(next);
  });
}

systemDark.addEventListener('change', (event) => {
  if (!storedTheme()) applyTheme(event.matches ? 'dark' : 'light');
});

applyTheme(currentTheme());

// Mobile menu
const navDialog = document.querySelector<HTMLDialogElement>('#nav-dialog');

if (navDialog) {
  for (const button of document.querySelectorAll('[data-nav-open]')) {
    button.addEventListener('click', () => navDialog.showModal());
  }
  for (const button of navDialog.querySelectorAll('[data-nav-close]')) {
    button.addEventListener('click', () => navDialog.close());
  }
  navDialog.addEventListener('click', (event) => {
    if (event.target === navDialog) navDialog.close();
  });
  window.matchMedia('(min-width: 62rem)').addEventListener('change', (event) => {
    if (event.matches && navDialog.open) navDialog.close();
  });
}

// Show the search shortcut the way this keyboard writes it.
const apple = /Mac|iPhone|iPad/.test(navigator.platform);
for (const hint of document.querySelectorAll('[data-shortcut-hint]')) {
  hint.textContent = apple ? '⌘K' : 'Ctrl K';
}

export {};
