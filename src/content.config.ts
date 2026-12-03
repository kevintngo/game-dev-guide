import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { topicIds } from './data/topics';

const concepts = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/concepts' }),
  schema: z.object({
    title: z.string(),
    /** One line that says what the idea does. */
    summary: z.string(),
    topic: z.enum(topicIds),
    /** Position inside the topic, starting at 1. */
    order: z.number().int().positive(),
    /** Plain-language description of the demo. Shown as the caption and read by screen readers. */
    caption: z.string(),
    /** A line the reader can paste into an AI coding prompt. */
    prompt: z.string(),
    /** Ids of related concepts. */
    related: z.array(z.string()).default([]),
  }),
});

export const collections = { concepts };
