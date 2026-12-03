/** Search over the inline index: a combobox with a list of links. */

interface SearchItem {
  title: string;
  detail: string;
  kind: string;
  href: string;
  words: string;
}

const dialog = document.querySelector<HTMLDialogElement>('#search-dialog');
const input = document.querySelector<HTMLInputElement>('#search-input');
const results = document.querySelector<HTMLElement>('#search-results');
const statusNode = document.querySelector<HTMLElement>("[data-search-status]");
const indexSource = document.querySelector('#search-index');

if (dialog && input && results && indexSource) {
  const index = JSON.parse(indexSource.textContent ?? '[]') as SearchItem[];
  let options: HTMLAnchorElement[] = [];
  let active = -1;

  const rank = (query: string): SearchItem[] => {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return index.filter((item) => item.kind.startsWith('Concept')).slice(0, 6);

    return index
      .map((item) => {
        const title = item.title.toLowerCase();
        const words = item.words.toLowerCase();
        let score = 0;
        for (const term of terms) {
          if (title.startsWith(term)) score += 6;
          else if (title.includes(term)) score += 4;
          else if (words.includes(term)) score += 1;
          else return { item, score: 0 };
        }
        return { item, score };
      })
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 8)
      .map((entry) => entry.item);
  };

  const setActive = (next: number): void => {
    active = options.length === 0 ? -1 : (next + options.length) % options.length;
    options.forEach((option, position) => {
      option.setAttribute('aria-selected', String(position === active));
    });
    const current = options[active];
    if (current) {
      input.setAttribute('aria-activedescendant', current.id);
      current.scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  };

  const render = (): void => {
    const query = input.value.trim();
    const matches = rank(query);
    results.replaceChildren();

    options = matches.map((item, position) => {
      const option = document.createElement('a');
      option.className = 'search-option';
      option.id = `search-option-${position}`;
      option.href = item.href;
      option.setAttribute('role', 'option');
      option.tabIndex = -1;

      const title = document.createElement('span');
      title.className = 'search-option-title';
      title.textContent = item.title;
      const detail = document.createElement('span');
      detail.className = 'search-option-detail';
      detail.textContent = `${item.kind}. ${item.detail}`;
      option.append(title, detail);
      return option;
    });

    if (options.length > 0) {
      results.append(...options);
    } else {
      const empty = document.createElement('p');
      empty.className = 'search-empty';
      empty.textContent = `Nothing matches "${query}". Try a shorter word, or open the glossary.`;
      results.append(empty);
    }

    if (statusNode) {
      statusNode.textContent = query
        ? `${options.length} ${options.length === 1 ? 'result' : 'results'}`
        : 'Suggested concepts are listed. Type to search.';
    }
    setActive(options.length > 0 ? 0 : -1);
  };

  const open = (): void => {
    if (dialog.open) return;
    document.querySelector<HTMLDialogElement>('#nav-dialog')?.close();
    input.value = '';
    dialog.showModal();
    render();
    input.focus();
  };

  input.addEventListener('input', render);

  input.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive(active + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive(active - 1);
    } else if (event.key === 'Home' && options.length > 0) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === 'End' && options.length > 0) {
      event.preventDefault();
      setActive(options.length - 1);
    } else if (event.key === 'Enter') {
      const current = options[active];
      if (current) {
        event.preventDefault();
        window.location.assign(current.href);
      }
    }
  });

  results.addEventListener('click', (event) => {
    // A link to a term on the page you are already on should still close the dialog.
    if ((event.target as Element).closest('a')) dialog.close();
  });

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });

  for (const button of document.querySelectorAll('[data-search-open]')) {
    button.addEventListener('click', open);
  }
  for (const button of dialog.querySelectorAll('[data-search-close]')) {
    button.addEventListener('click', () => dialog.close());
  }

  // The shortcut needs a modifier key, so typing a letter can never trigger it (2.1.4).
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      open();
    }
  });
}

export {};
