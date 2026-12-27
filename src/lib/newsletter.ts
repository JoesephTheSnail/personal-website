// "New post" indicator: how the Substack feed is read, and how long a post counts as new.

export const NEW_FOR_MS = 7 * 24 * 60 * 60 * 1000;

export interface Post {
  publishedAt: number;
  title: string;
  url: string | null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

/** Text of the first <tag> in an RSS item, with CDATA and entities undone. */
function field(item: string, tag: string): string {
  const raw = item.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))?.[1] ?? '';
  return raw
    .replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, '$1')
    .replace(/&#(x?)([0-9a-f]+);/gi, (_, hex, n) => String.fromCodePoint(parseInt(n, hex ? 16 : 10)))
    .replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => ENTITIES[name])
    .trim();
}

/** The newest post in an RSS feed, or null if there is none to read. */
export function latestPost(xml: string): Post | null {
  let latest: Post | null = null;
  // Only <pubDate> inside an <item>: the channel carries its own build date, which changes on every request.
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const publishedAt = Date.parse(field(item, 'pubDate'));
    if (Number.isNaN(publishedAt) || (latest && publishedAt <= latest.publishedAt)) continue;
    const link = field(item, 'link');
    // The site's copy has no long dashes, so a title that uses one gets a colon instead.
    const title = field(item, 'title').replace(/\s*\u2014\s*/g, ': ');
    latest = { publishedAt, title, url: link.startsWith('https://') ? link : null };
  }
  return latest;
}

export const latestPostDate = (xml: string): number | null => latestPost(xml)?.publishedAt ?? null;

/** Whole calendar days between a post and now, by the visitor's own clock. */
export function daysSince(publishedAt: number, now: number): number {
  const midnight = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
  return Math.round((midnight(now) - midnight(publishedAt)) / (24 * 60 * 60 * 1000));
}

/** "Posted today", "Posted yesterday", "Posted 3 days ago". Null once it is more than 6 days old. */
export function postedLabel(publishedAt: number, now: number): string | null {
  const days = daysSince(publishedAt, now);
  if (publishedAt > now || days > 6) return null;
  return days === 0 ? 'Posted today' : days === 1 ? 'Posted yesterday' : `Posted ${days} days ago`;
}

export function isNewPost(publishedAt: number | null | undefined, now: number): boolean {
  if (typeof publishedAt !== 'number') return false;
  const age = now - publishedAt;
  return age >= 0 && age < NEW_FOR_MS;
}
