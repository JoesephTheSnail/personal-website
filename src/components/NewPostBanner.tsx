'use client';

import { useEffect, useState } from 'react';
import { postedLabel } from '@/lib/newsletter';
import { getLatestPost } from '@/lib/latestPostRequest';
import { LINKS } from '@/lib/links';
import { eyebrow } from '@/components/typeClasses';

/** On a local address only, ?publication=3 shows the latest post as if it went up 3 days ago. */
function testDays(): number | null {
  const { hostname, search } = window.location;
  if (!/^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)$/.test(hostname)) return null;
  const value = new URLSearchParams(search).get('publication');
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

const APPEAR_AFTER = 4000;
const STAY_FOR = 9000;
const SEEN = 'new-publication-seen';

/** A quiet notification for a newsletter post in its first 6 days, read from the Substack feed.
 *  It arrives a few seconds into the visit, leaves by itself, and shows once per visit. */
export default function NewPostBanner() {
  const [post, setPost] = useState<{ title: string; url: string; posted: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [held, setHeld] = useState(false);

  useEffect(() => {
    let live = true;
    let timer = 0;
    getLatestPost().then((latest) => {
      if (!live || !latest?.title || typeof latest.publishedAt !== 'number') return;
      const now = Date.now();
      const test = testDays();
      const at = test === null ? latest.publishedAt : new Date(now).setDate(new Date(now).getDate() - test);
      const posted = postedLabel(at, now);
      const url = latest.url ?? LINKS.substack;
      // The test link shows it every time.
      if (!posted || (test === null && sessionStorage.getItem(SEEN) === url)) return;
      setPost({ title: latest.title, url, posted });
      timer = window.setTimeout(() => { setOpen(true); sessionStorage.setItem(SEEN, url); }, APPEAR_AFTER);
    });
    return () => { live = false; window.clearTimeout(timer); };
  }, []);

  // Leaves on its own, but not while the pointer or keyboard focus is on it.
  useEffect(() => {
    if (!open || held) return;
    const timer = window.setTimeout(() => setOpen(false), STAY_FOR);
    return () => window.clearTimeout(timer);
  }, [open, held]);

  if (!post) return null;
  return (
    <div
      role="status"
      className="new-post"
      data-open={open || undefined}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <p className={eyebrow} style={{ color: 'var(--accent)' }}>New publication</p>
      <a href={post.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 block text-[1rem] leading-snug underline-offset-4 hover:underline" style={{ color: 'var(--fg)' }}>
        {post.title} <span aria-hidden="true">↗</span>
      </a>
      <p className="mt-1 text-[0.8125rem]" style={{ color: 'var(--fg-60)' }}>{post.posted}</p>
      {/* The wrapper places it: .tap-44 sets its own position. */}
      <span className="absolute right-3 top-2">
        <button type="button" aria-label="Dismiss" onClick={() => setOpen(false)} className="tap-44 text-[1.25rem] leading-none" style={{ color: 'var(--fg-60)' }}>
          ×
        </button>
      </span>
    </div>
  );
}
