export type Bookmark = {
  url: string;
  slug: string;
};

const slugPattern = /^mona-[0-9A-Za-z]{4}$/;
const base62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export function normalizeUrl(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) throw new Error('Enter a URL to save.');

  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error('Enter a valid web URL.');
  }

  if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
    throw new Error('Use an http or https URL.');
  }

  return parsed.toString();
}

function isBookmark(value: unknown): value is Bookmark {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;

  const candidate = value as Record<string, unknown>;
  if (typeof candidate.url !== 'string' || typeof candidate.slug !== 'string') return false;
  if (!slugPattern.test(candidate.slug)) return false;

  try {
    return normalizeUrl(candidate.url) === candidate.url;
  } catch {
    return false;
  }
}

export function loadBookmarks(storedValue: string | null): Bookmark[] {
  if (!storedValue) return [];

  try {
    const parsed: unknown = JSON.parse(storedValue);
    return Array.isArray(parsed) ? parsed.filter(isBookmark) : [];
  } catch {
    return [];
  }
}

export function filterBookmarks(bookmarks: readonly Bookmark[], query: string): Bookmark[] {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [...bookmarks];

  return bookmarks.filter((bookmark) =>
    bookmark.url.toLowerCase().includes(normalizedQuery) ||
    bookmark.slug.toLowerCase().includes(normalizedQuery),
  );
}

export function createSlug(bookmarks: Bookmark[]): string {
  let slug: string;
  do {
    let value = Math.floor(Math.random() * 62 ** 4);
    let suffix = '';
    for (let index = 0; index < 4; index += 1) {
      suffix = base62[value % 62] + suffix;
      value = Math.floor(value / 62);
    }
    slug = `mona-${suffix}`;
  } while (bookmarks.some((bookmark) => bookmark.slug === slug));

  return slug;
}

export function formatBookmark(bookmark: Bookmark): string {
  return `${bookmark.url} :: ${bookmark.slug}`;
}
