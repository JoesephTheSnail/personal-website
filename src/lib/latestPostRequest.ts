export interface LatestPost {
  publishedAt: number | null;
  title: string | null;
  url: string | null;
}

// One request per visit, shared by the menu dot and the banner.
let request: Promise<LatestPost | null> | null = null;
export const getLatestPost = () =>
  (request ??= fetch('/api/newsletter')
    .then((res) => (res.ok ? (res.json() as Promise<LatestPost>) : null))
    .catch(() => null));
