import { LINKS } from '@/lib/links';
import { latestPost, type Post } from '@/lib/newsletter';

// Re-read from Substack at most once an hour, so a new post shows up without a redeploy.
export const revalidate = 3600;

export async function GET() {
  let post: Post | null = null;
  try {
    const res = await fetch(new URL('feed', LINKS.substack), {
      next: { revalidate },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) post = latestPost(await res.text());
  } catch {
    // Feed unreachable: report no post, and the site shows nothing new.
  }
  return Response.json({ publishedAt: post?.publishedAt ?? null, title: post?.title ?? null, url: post?.url ?? null });
}
