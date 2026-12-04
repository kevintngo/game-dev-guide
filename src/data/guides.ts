import { withBase } from '../lib/paths';

/**
 * Guides: one game, made from start to finish, told step by step with the art, the prompts and the
 * models that made it. Each guide is a page in src/pages/guides/ with the same id as its entry here.
 */
export interface Guide {
  id: string;
  title: string;
  /** One or two sentences, shown on the overview, the guides page and in search. */
  summary: string;
  /** The picture on its cards, from public/. */
  cover: { src: string; alt: string; width: number; height: number };
  /** The fal models it used, by the names people know them by. */
  models: readonly string[];
  /** Extra words for search. */
  keywords: string;
}

export const guides: readonly Guide[] = [
  {
    id: 'the-last-lantern',
    title: 'How I made The Last Lantern',
    summary:
      'A tower defense game that looks like a ’90s cartoon. Models on fal made the art, sound and music, and an AI coding agent wrote the code.',
    cover: {
      src: '/guides/the-last-lantern/hero.webp',
      alt: 'The Last Lantern in play: a moonlit mountain road winds from a cave to a keep with a great lantern, with towers on stone pads and monsters on the road.',
      width: 1600,
      height: 900,
    },
    models: ['GPT Image 2.6', 'SAM 3', 'ElevenLabs Music', 'ElevenLabs Sound Effects'],
    keywords:
      'case study tower defense fal sprite sheet walk cycle animation map painting concept art colour grade shader audio music sound effects pipeline',
  },
];

export function guidePath(id?: string): string {
  return withBase(id ? `/guides/${id}/` : '/guides/');
}
