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

export function serializeBookmarks(bookmarks: readonly Bookmark[]): string {
  return JSON.stringify(bookmarks.map(({ url, slug }) => ({ url, slug })), null, 2);
}

function findDuplicateKeys(json: string): void {
  type Frame = { kind: 'object'; seen: Set<string>; expectingKey: boolean } | { kind: 'array' };
  const frames: Frame[] = [];

  for (let index = 0; index < json.length; index += 1) {
    const char = json[index];
    if (char === '"') {
      const start = index;
      index += 1;
      while (index < json.length) {
        if (json[index] === '\\') {
          index += 2;
          continue;
        }
        if (json[index] === '"') break;
        index += 1;
      }
      if (index >= json.length) break;

      const frame = frames.at(-1);
      if (frame?.kind === 'object' && frame.expectingKey) {
        let colonIndex = index + 1;
        while (/[\s]/.test(json[colonIndex] ?? '')) colonIndex += 1;
        if (json[colonIndex] === ':') {
          let key: string;
          try {
            key = JSON.parse(json.slice(start, index + 1));
          } catch {
            throw new Error('The backup contains an invalid JSON key.');
          }
          if (frame.seen.has(key)) {
            throw new Error(`The backup contains duplicate "${key}" fields.`);
          }
          frame.seen.add(key);
          frame.expectingKey = false;
        }
      }
      continue;
    }

    if (char === '{') {
      frames.push({ kind: 'object', seen: new Set(), expectingKey: true });
    } else if (char === '[') {
      frames.push({ kind: 'array' });
    } else if (char === '}' || char === ']') {
      frames.pop();
    } else if (char === ':' ) {
      const frame = frames.at(-1);
      if (frame?.kind === 'object') frame.expectingKey = false;
    } else if (char === ',') {
      const frame = frames.at(-1);
      if (frame?.kind === 'object') frame.expectingKey = true;
    }
  }
}

export function parseBookmarkBackup(json: string): Bookmark[] {
  findDuplicateKeys(json);

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('The backup file is not valid JSON.');
  }

  if (!Array.isArray(parsed)) {
    throw new Error('The backup must contain a JSON array of bookmarks.');
  }

  return parsed.map((value, index) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error(`Bookmark ${index + 1} is invalid.`);
    }

    const candidate = value as Record<string, unknown>;
    const keys = Object.keys(candidate).sort();
    if (keys.length !== 2 || keys[0] !== 'slug' || keys[1] !== 'url') {
      throw new Error(`Bookmark ${index + 1} must contain only "url" and "slug".`);
    }
    if (typeof candidate.url !== 'string' || typeof candidate.slug !== 'string') {
      throw new Error(`Bookmark ${index + 1} must use text values for "url" and "slug".`);
    }

    let url: string;
    try {
      url = normalizeUrl(candidate.url);
    } catch (error) {
      throw new Error(
        `Bookmark ${index + 1} has an invalid URL: ${error instanceof Error ? error.message : 'Use an http or https URL.'}`,
      );
    }
    if (!slugPattern.test(candidate.slug)) {
      throw new Error(`Bookmark ${index + 1} has an invalid slug.`);
    }

    return { url, slug: candidate.slug };
  });
}

export function mergeBookmarkBackup(
  existing: readonly Bookmark[],
  imported: readonly Bookmark[],
): Bookmark[] {
  const merged: Bookmark[] = [];
  const urls = new Set<string>();
  const slugs = new Set<string>();

  for (const bookmark of existing) {
    let url: string;
    try {
      url = normalizeUrl(bookmark.url);
    } catch (error) {
      throw new Error(
        `Cannot merge bookmark: ${error instanceof Error ? error.message : 'Use an http or https URL.'}`,
      );
    }
    if (!slugPattern.test(bookmark.slug)) {
      throw new Error('Cannot merge bookmark: slug is invalid.');
    }
    if (urls.has(url)) continue;

    let slug = bookmark.slug;
    if (slugs.has(slug)) {
      slug = createSlug(merged);
      while (slugs.has(slug)) slug = createSlug(merged);
    }

    merged.push({ url, slug });
    urls.add(url);
    slugs.add(slug);
  }

  for (const bookmark of imported) {
    let url: string;
    try {
      url = normalizeUrl(bookmark.url);
    } catch (error) {
      throw new Error(
        `Cannot import bookmark: ${error instanceof Error ? error.message : 'Use an http or https URL.'}`,
      );
    }
    if (!slugPattern.test(bookmark.slug)) {
      throw new Error('Cannot import bookmark: slug is invalid.');
    }
    if (urls.has(url)) continue;

    let slug = bookmark.slug;
    if (slugs.has(slug)) {
      slug = createSlug(merged);
      while (slugs.has(slug)) slug = createSlug(merged);
    }

    merged.push({ url, slug });
    urls.add(url);
    slugs.add(slug);
  }

  return merged;
}

export function countNewImportedUrls(
  existing: readonly Bookmark[],
  imported: readonly Bookmark[],
): number {
  const knownUrls = new Set(existing.map((bookmark) => bookmark.url));
  let count = 0;

  for (const bookmark of imported) {
    if (knownUrls.has(bookmark.url)) continue;
    knownUrls.add(bookmark.url);
    count += 1;
  }

  return count;
}

export type StorageLike = {
  setItem(key: string, value: string): void;
};

export function writeBookmarks(
  storage: StorageLike,
  storageKey: string,
  bookmarks: readonly Bookmark[],
): { ok: true } | { ok: false; error: unknown } {
  try {
    storage.setItem(storageKey, serializeBookmarks(bookmarks));
    return { ok: true };
  } catch (error) {
    return { ok: false, error };
  }
}
