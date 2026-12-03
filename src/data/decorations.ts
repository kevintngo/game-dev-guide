/**
 * Decoration tiles.
 *
 * Each tile has two sources. `prompt` is the text GPT Image 2.6 was given to make
 * public/decorations/<name>.webp. If that file is missing, the site draws `fallback`,
 * a small dithered mosaic, in its place.
 *
 * The art direction uses dithered pixel tiles, point clouds, scribbled lines
 * and clusters of flat squares, narrowed to one house style: a strict pixel grid, two or three flat colours and one
 * simple subject per tile.
 */

export type MosaicPattern = 'globe' | 'ridges' | 'ribbon' | 'islands' | 'swirl' | 'static';

export interface Decoration {
  name: string;
  prompt: string;
  fallback: {
    seed: number;
    pattern: MosaicPattern;
    background: string;
    inks: readonly string[];
  };
}

const houseStyle = [
  'Square generative art tile for the decoration of a developer documentation website.',
  'Style: ordered-dither pixel art on a strict square grid, about 64 by 64 large chunky pixels,',
  'perfectly flat colours, hard pixel edges, no gradients, no blur, no anti-aliasing, no soft shading,',
  'no outlines, no drop shadows. The subject fills the frame edge to edge with no border and no margin.',
  'Absolutely no text, letters, numbers, logos, watermarks or user interface elements.',
].join(' ');

function prompt(subject: string, palette: string): string {
  return `${houseStyle} Palette, use exactly these flat colours and no others: ${palette}. Subject: ${subject}`;
}

export const decorations: readonly Decoration[] = [
  {
    name: 'hero-swirl',
    prompt: prompt(
      'a slow spiral storm seen from above, like a weather system or a galaxy, built only from dithered pixels that thin out toward the edges.',
      'deep violet #5718c0 background, lilac #ab77ff mid-tone pixels, white #ffffff highlight pixels',
    ),
    fallback: {
      seed: 7,
      pattern: 'swirl',
      background: '#5718c0',
      inks: ['#ab77ff', '#ffffff'],
    },
  },
  {
    name: 'hero-scribble',
    prompt: prompt(
      'a tangled ball of one continuous thin line, like a scribbled wireframe sphere, drawn as a single-pixel dotted line that loops over itself many times.',
      'very dark green #004012 background, neon lime #adff00 line pixels, pale cyan #99edff accent pixels where lines cross',
    ),
    fallback: {
      seed: 21,
      pattern: 'ribbon',
      background: '#004012',
      inks: ['#adff00', '#99edff'],
    },
  },
  {
    name: 'scenes-and-space',
    prompt: prompt(
      'a globe made of evenly spaced dots along lines of latitude and longitude, a point-cloud wireframe sphere, with three short dotted axis lines crossing at its centre.',
      'dark bronze #403700 background, pale cyan #99edff dots, white #ffffff dots on the side facing the viewer',
    ),
    fallback: {
      seed: 3,
      pattern: 'globe',
      background: '#403700',
      inks: ['#99edff', '#ffffff'],
    },
  },
  {
    name: 'light-and-surfaces',
    prompt: prompt(
      'a single sphere lit from the upper left, its shading made only by ordered dithering from dense to sparse pixels, with a crisp crescent of shadow and a small bright highlight.',
      'strong blue #115ef3 background, pale blue #c5e9ff mid-tone pixels, white #ffffff highlight pixels',
    ),
    fallback: {
      seed: 11,
      pattern: 'globe',
      background: '#115ef3',
      inks: ['#c5e9ff', '#ffffff'],
    },
  },
  {
    name: 'motion-and-feel',
    prompt: prompt(
      'three overlapping ribbon loops like the path of a bouncing ball traced in the air, wide flat bands that cross over each other, with a dithered overlap where they meet.',
      'soft pink #ffc4d8 background, vivid red #ec0648 ribbons, white #ffffff pixels where ribbons overlap',
    ),
    fallback: {
      seed: 5,
      pattern: 'ribbon',
      background: '#ffc4d8',
      inks: ['#ec0648', '#ffffff'],
    },
  },
  {
    name: 'controls-and-combat',
    prompt: prompt(
      'a side view of a platform game level: three stepped blocks of different heights, with a trail of small squares tracing a jump arc from each block to the next.',
      'lilac #ab77ff background, deep violet #5718c0 blocks, white #ffffff trail squares',
    ),
    fallback: {
      seed: 27,
      pattern: 'ridges',
      background: '#ab77ff',
      inks: ['#5718c0', '#ffffff'],
    },
  },
  {
    name: 'systems-and-simulation',
    prompt: prompt(
      'a square grid of cells seen from above with a swarm of small squares streaming through it and bending around two solid blocks, like a flow of traffic.',
      'pale cyan #99edff background, strong blue #115ef3 swarm squares, near black #0b0b0d solid blocks and thin grid dots',
    ),
    fallback: {
      seed: 33,
      pattern: 'islands',
      background: '#99edff',
      inks: ['#115ef3', '#0b0b0d'],
    },
  },
  {
    name: 'performance',
    prompt: prompt(
      'a bar chart built from stacked blocks, most bars short and even, three tall spikes rising through a dotted horizontal line near the top.',
      'pale sage grey #e5ece7 background, deep violet #5718c0 bars, near black #0b0b0d dotted line and spike tops',
    ),
    fallback: {
      seed: 69,
      pattern: 'ridges',
      background: '#e5ece7',
      inks: ['#5718c0', '#0b0b0d'],
    },
  },
  {
    name: 'pitfalls-and-fixes',
    prompt: prompt(
      'two large overlapping squares whose shared area breaks into alternating horizontal stripes and checker noise, as if the two surfaces were flickering against each other.',
      'vivid yellow #fff000 background, near black #0b0b0d square, white #ffffff square, the overlap striped in black and white',
    ),
    fallback: {
      seed: 41,
      pattern: 'static',
      background: '#fff000',
      inks: ['#0b0b0d', '#ffffff'],
    },
  },
  {
    name: 'not-found',
    prompt: prompt(
      'television static slowly resolving into a faint grid of dots, random scattered pixels that become ordered toward the lower right corner.',
      'pale sage grey #e5ece7 background, near black #0b0b0d pixels, deep violet #5718c0 accent pixels',
    ),
    fallback: {
      seed: 9,
      pattern: 'static',
      background: '#e5ece7',
      inks: ['#0b0b0d', '#5718c0'],
    },
  },
];

export function getDecoration(name: string): Decoration {
  const decoration = decorations.find((entry) => entry.name === name);
  if (!decoration) throw new Error(`Unknown decoration: ${name}`);
  return decoration;
}
