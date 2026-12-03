# Game dev field guide

A visual guide to the ideas that decide whether a game works and feels right: 42 concepts in 7
topics. Each concept has a live 3D demo you can change and a prompt line to paste into an AI coding
tool.

It is kept small on purpose, and it starts at a glance. A topic page shows every concept in it as a
card: the moving demo, its name and one sentence. The card opens the concept's own page, which has
the demo with its controls, the prompt line, how it works and what to watch for. The glossary holds
only the words those pages use.

Guides tell the story of one whole game made with models on fal: the brief, the prompts, the
models, the pictures they made and how the code puts them on screen.

The look: white page, black ink, flat brand colours, 2 pixel corners, dotted rules and pixel-square
decorations. The layout is a documentation layout: a sidebar with the topics and one column of
content.

## Run it

```bash
npm install
npm run dev
```

The site opens at `http://localhost:4321`. Other commands:

| Command           | What it does                                        |
| ----------------- | --------------------------------------------------- |
| `npm run build`   | Type-check, then build the static site into `dist/` |
| `npm run preview` | Serve the built site                                |
| `npm run check`   | Type-check only                                     |

Node 22.23.4 or newer is needed.

## Stack

- **Astro 7**, static output. Pages ship as HTML and CSS; script loads only where a page needs it.
- **TypeScript**, strict. Every file name is kebab case.
- **Three.js** for the demos, loaded only when a demo scrolls into view.
- **Plain CSS** with design tokens in `src/styles/tokens.css`. No CSS framework.
- **Fontsource** for self-hosted fonts: Public Sans (text), Inter Tight (headings), Geist Mono (code).

## Where things are

```
src/
  content/concepts/     One Markdown file per concept: the words on the page
  demos/
    kit/                Shared 3D stage: camera, lights, ground, labels, helpers
    scenes/             One file per demo. The file name is the concept id
    registry.ts         Finds scenes by file name
  data/                 Topics, guides, glossary, decoration prompts, site name
  components/           Astro components (kebab-case files)
  layouts/              The page shell: sidebar, top bar, footer, search
  pages/                Routes: overview, concepts, topics, guides, glossary, accessibility
  scripts/              Small browser scripts: search, theme, copy, demo element, compare slider
  styles/               tokens, base, layout, components, demo stage, guide
public/
  decorations/          The decoration tiles
  guides/<id>/          Pictures and sound for each guide
archive/                Concepts, scenes and components that were cut. Not built, not type-checked
```

## Add a concept

1. Add `src/content/concepts/<id>.md`. The frontmatter needs `title`, `summary`, `topic`, `order`,
   `caption`, `prompt` and `related`. The body uses three headings: "How it works", "Where you use
   it" and "Watch out for". Pages in the topic "Pitfalls and fixes" use "What you see", "Why it
   happens" and "How to fix it".
2. Add `src/demos/scenes/<id>.ts` with the same id. It default-exports a `DemoDefinition`: a camera
   pose, a list of controls and readouts, and a `setup` function that builds the scene and returns
   an `update(dt, time)` function. `src/demos/scenes/raycasting.ts` is a good one to copy.
3. If the page links a word to the glossary, add the word to `src/data/glossary.ts` with
   `concept: '<id>'` of the demo that shows it. A word belongs in the glossary only when a page
   links to it, and every word names one concept, so every word has a picture behind it. Write the
   link as `[word](../../glossary/#id)`. Links in the Markdown are relative, so the site also works
   from a sub-folder.

Nothing else needs to change. The topic page, search, cards, glossary pictures and still frames all
read from the content and the scene.

Before adding one, ask whether it is something people get stuck on. The guide is short so that it
can be read. To bring back a concept that was cut, move its two files from `archive/concepts/` and
`archive/scenes/` into `src/content/concepts/` and `src/demos/scenes/`, and set its `topic`.

To add a topic, add it to `src/data/topics.ts` and add a tile of the same name to
`src/data/decorations.ts`.

## Add a guide

1. Add an entry to `src/data/guides.ts`: its id, title, summary, cover picture and the fal models it
   used. The sidebar, the overview, the guides page and search read from this list.
2. Add `src/pages/guides/<id>.astro`. `src/pages/guides/the-last-lantern.astro` is the one to copy.
   It uses `GuideFigure` for pictures with captions, `AnnotatedCutout` for one piece of art with
   numbered notes around it, `LineupFigure` for characters in a row on one ground line,
   `CompareSlider` for before and after, `LayerSteps` for a picture built up in layers,
   `DumbbellChart` for before and after numbers and `PromptBlock` for prompts. Its styles are in
   `src/styles/guide.css`.
3. Put its pictures and sound in `public/guides/<id>/`. Save pictures as WebP, about 1600 pixels
   wide at most, and give each one alt text that says what is in it. The caption under it says what
   to notice. Art on a transparent background sits on the page itself, with no panel behind it.

### Rules for demos

- `update` must be able to draw from the current control values when `dt` is 0. The stage calls it
  that way while a demo is paused.
- Every setting is a native control (slider, switch, choice, button). Nothing depends on dragging.
- `caption` in the Markdown file is the text alternative for the canvas. Describe what moves and
  what the reader should notice.
- Use colours from `palette`, so the scene follows the light and dark themes.

## Decorations

The square tiles in `public/decorations` were generated with GPT Image 2.6. They share one house
style: ordered-dither pixel art, two or three flat brand colours, no text. The prompt for each tile
is in `src/data/decorations.ts`.

If an image is missing, its tile is drawn as a small dithered mosaic from the same file, so the
site never shows a gap.

## Publish

The site is static, so any static host works. `.github/workflows/deploy.yml` builds it and
publishes it to GitHub Pages on every push to `main`.

A project site on GitHub Pages lives in a sub-folder (`/<repository>/`). The workflow passes that
folder to the build as `BASE_PATH`, and the address as `SITE_URL`. In the code, every internal link
and every file from `public/` goes through `withBase` in `src/lib/paths.ts`. Use it for any new
link, and the site keeps working both at the root and in a sub-folder.

## Accessibility

The target is WCAG 2.2 level AAA. The choices that carry it:

- **Contrast.** Text is at least 7 to 1 against its background in both themes. Control borders and
  focus rings are at least 3 to 1.
- **Motion.** Every demo has a pause button and runs only while it is on screen. With "reduce
  motion" set in the system, demos start paused on a still frame and pages change without a fade.
- **Keyboard.** Everything works without a pointer. Focus is always visible and never hidden under
  the top bar. Search opens with Ctrl or Command and K; there are no single-key shortcuts.
- **Targets.** Buttons, links in navigation and form controls are at least 44 by 44 CSS pixels.
- **Reading.** Body text is capped at 68 characters per line with 1.6 line height. Copy aims for
  plain words. Terms and abbreviations are explained in the glossary.
- **Finding your way.** Every page has a skip link, breadcrumbs, a consistent sidebar, a search and
  an "all concepts" page.
- **Scroll bars.** They are drawn in the guide's colours but keep a normal width, and the thumb is
  at least 3 to 1 against the page. In forced-colours mode the system draws its own.
- **Canvas content.** Each demo has a caption that says what it shows, and its numbers are repeated
  as text in the readout row. Results never rely on colour alone.

`src/pages/accessibility.astro` is the public statement. Automated checks (axe-core, with the AAA
rules on) catch regressions, but AAA also needs a human review of the copy.
