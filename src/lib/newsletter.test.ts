import { describe, expect, it } from 'vitest';
import { isNewPost, latestPost, latestPostDate, NEW_FOR_MS, postedLabel } from './newsletter';

const feed = `<rss><channel><pubDate>Sun, 27 Dec 2026 18:31:19 GMT</pubDate>
<item><pubDate>Mon, 07 Sep 2026 21:30:51 GMT</pubDate></item>
<item><pubDate>Sun, 01 Nov 2026 15:04:10 GMT</pubDate></item></channel></rss>`;

describe('latestPostDate', () => {
  it('takes the newest item and ignores the channel date', () => {
    expect(latestPostDate(feed)).toBe(Date.parse('2026-11-01T15:04:10Z'));
  });
  it('is null for anything that is not a feed with posts', () => {
    expect(latestPostDate('<html>Just a moment...</html>')).toBeNull();
    expect(latestPostDate('<item><pubDate>soon</pubDate></item>')).toBeNull();
  });
});

describe('isNewPost', () => {
  const at = Date.parse('2026-11-01T15:00:00Z');
  it('shows for 7 days, then hides', () => {
    expect(isNewPost(at, at)).toBe(true);
    expect(isNewPost(at, at + NEW_FOR_MS - 1)).toBe(true);
    expect(isNewPost(at, at + NEW_FOR_MS)).toBe(false);
  });
  it('shows nothing without a usable date', () => {
    expect(isNewPost(null, at)).toBe(false);
    expect(isNewPost(at + 1000, at)).toBe(false);
  });
});

describe('latestPost', () => {
  it('reads the title and link, and swaps a long dash for a colon', () => {
    const xml = `<item><title><![CDATA[Focus \u2014 and rest &amp; reset]]></title><link>https://x.test/p/a</link><pubDate>Sun, 01 Nov 2026 15:04:10 GMT</pubDate></item>`;
    expect(latestPost(xml)).toMatchObject({ title: 'Focus: and rest & reset', url: 'https://x.test/p/a' });
  });
});

describe('postedLabel', () => {
  const at = new Date(2026, 10, 1, 15).getTime();
  const later = (days: number) => new Date(2026, 10, 1 + days, 9).getTime();
  it('counts calendar days and stops after 6', () => {
    expect(postedLabel(at, at)).toBe('Posted today');
    expect(postedLabel(at, later(1))).toBe('Posted yesterday');
    expect(postedLabel(at, later(6))).toBe('Posted 6 days ago');
    expect(postedLabel(at, later(7))).toBeNull();
  });
});
