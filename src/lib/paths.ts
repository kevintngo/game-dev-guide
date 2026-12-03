/**
 * The site can be served from the root of a domain or from a sub-folder of one. Every internal
 * link, and every file in public/, goes through `withBase`, so both work.
 */
const base = import.meta.env.BASE_URL.replace(/\/$/, '');

/** `path` is written as if the site were at the root, so it starts with a slash. */
export function withBase(path: string): string {
  return `${base}${path}`;
}
