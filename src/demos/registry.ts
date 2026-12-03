import type { DemoDefinition } from './kit/types.ts';

/**
 * Every file in ./scenes is a demo, and its file name is its id. A concept page
 * loads the scene with the same name as its markdown file, so adding a concept
 * takes one markdown file and one scene file.
 */
const scenes = import.meta.glob<{ default: DemoDefinition }>('./scenes/*.ts');

export function hasDemo(id: string): boolean {
  return `./scenes/${id}.ts` in scenes;
}

export async function loadDemo(id: string): Promise<DemoDefinition> {
  const load = scenes[`./scenes/${id}.ts`];
  if (!load) throw new Error(`No demo named "${id}"`);
  return (await load()).default;
}
