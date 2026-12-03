import { getCollection, type CollectionEntry } from 'astro:content';
import { topics, type TopicId } from '../data/topics';
import { withBase } from './paths';

export type Concept = CollectionEntry<'concepts'>;

/** Every concept, ordered by topic and then by its position inside the topic. */
export async function getConcepts(): Promise<Concept[]> {
  const all = await getCollection('concepts');
  const topicOrder = new Map<TopicId, number>(topics.map((topic, index) => [topic.id, index]));
  return all.sort(
    (a, b) => (topicOrder.get(a.data.topic) ?? 0) - (topicOrder.get(b.data.topic) ?? 0) || a.data.order - b.data.order,
  );
}

export function conceptsInTopic(concepts: readonly Concept[], topic: TopicId): Concept[] {
  return concepts.filter((concept) => concept.data.topic === topic);
}

export function conceptPath(concept: Concept | string): string {
  return withBase(`/concepts/${typeof concept === 'string' ? concept : concept.id}/`);
}

export function topicPath(topic: TopicId): string {
  return withBase(`/topics/${topic}/`);
}

export function glossaryPath(id?: string): string {
  return withBase(id ? `/glossary/#${id}` : '/glossary/');
}
