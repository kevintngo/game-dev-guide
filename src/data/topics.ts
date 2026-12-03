export const topicIds = [
  'scenes-and-space',
  'light-and-surfaces',
  'motion-and-feel',
  'controls-and-combat',
  'game-systems',
  'performance',
  'pitfalls-and-fixes',
] as const;

export type TopicId = (typeof topicIds)[number];

export interface Topic {
  id: TopicId;
  title: string;
  /** One sentence, shown under the title. */
  summary: string;
  /** Brand colour for the square marker next to the topic in the menu. */
  marker: string;
  /** Name of the decoration tile in public/decorations. */
  tile: string;
  /** Label for the link from a concept on the topic page to its full page. */
  more: string;
}

const MORE = 'How it works and what to watch for';

export const topics: readonly Topic[] = [
  {
    id: 'scenes-and-space',
    title: 'Scenes and space',
    summary: 'Where things are, which way they face and what the camera can see.',
    marker: 'var(--brand-purple)',
    tile: 'scenes-and-space',
    more: MORE,
  },
  {
    id: 'light-and-surfaces',
    title: 'Light and surfaces',
    summary: 'How a surface catches light, and how a flat image wraps around a shape.',
    marker: 'var(--brand-blue)',
    tile: 'light-and-surfaces',
    more: MORE,
  },
  {
    id: 'motion-and-feel',
    title: 'Motion and feel',
    summary: 'The timing rules that make movement and the camera feel right.',
    marker: 'var(--brand-red)',
    tile: 'motion-and-feel',
    more: MORE,
  },
  {
    id: 'controls-and-combat',
    title: 'Controls and combat',
    summary: 'The small rules that make a character answer the player fairly.',
    marker: 'var(--brand-lilac)',
    tile: 'controls-and-combat',
    more: MORE,
  },
  {
    id: 'game-systems',
    title: 'Game systems',
    summary: 'The machinery under a game: the physics clock, particles, crowds, paths and generated worlds.',
    marker: 'var(--brand-sky)',
    tile: 'systems-and-simulation',
    more: MORE,
  },
  {
    id: 'performance',
    title: 'Performance',
    summary: 'Where the time in a frame goes, and the standard ways to spend less of it.',
    marker: 'var(--brand-neon)',
    tile: 'performance',
    more: MORE,
  },
  {
    id: 'pitfalls-and-fixes',
    title: 'Pitfalls and fixes',
    summary: 'Glitches that have a name, a cause and a known fix.',
    marker: 'var(--brand-yellow)',
    tile: 'pitfalls-and-fixes',
    more: 'Why it happens and how to fix it',
  },
];

export function getTopic(id: TopicId): Topic {
  const topic = topics.find((entry) => entry.id === id);
  if (!topic) throw new Error(`Unknown topic: ${id}`);
  return topic;
}
