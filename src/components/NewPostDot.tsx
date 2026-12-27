'use client';

import { useEffect, useState } from 'react';
import { isNewPost } from '@/lib/newsletter';
import { getLatestPost } from '@/lib/latestPostRequest';

/** A small dot beside the Newsletter link for 7 days after a post. Renders nothing otherwise. */
export default function NewPostDot() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let live = true;
    getLatestPost().then((post) => live && setShow(isNewPost(post?.publishedAt, Date.now())));
    return () => { live = false; };
  }, []);

  if (!show) return null;
  return (
    <span className="self-center">
      <span aria-hidden="true" className="block h-[7px] w-[7px] rounded-full" style={{ background: 'var(--accent)' }} />
      <span className="sr-only">(new post)</span>
    </span>
  );
}
