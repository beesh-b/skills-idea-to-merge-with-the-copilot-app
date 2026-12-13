import assert from 'node:assert/strict';
import test from 'node:test';
import {
  countNewImportedUrls,
  createSlug,
  filterBookmarks,
  formatBookmark,
  loadBookmarks,
  mergeBookmarkBackup,
  normalizeUrl,
  parseBookmarkBackup,
  serializeBookmarks,
  writeBookmarks,
  type Bookmark,
} from '../src/lib/bookmarks.ts';

const bookmarks: Bookmark[] = [
  { url: 'https://private.example.com/article', slug: 'mona-7fk2' },
  { url: 'https://example.com/', slug: 'mona-alpha' },
];

test('normalizes URL inputs with and without https to the same saved value', () => {
  assert.equal(normalizeUrl('example.com/article'), normalizeUrl('https://example.com/article'));
});

test('recovers from empty, corrupted, legacy, and non-array storage values', () => {
  for (const value of [null, '', '{broken', '"https://example.com"', '{"url":"https://example.com"}', 'null']) {
    assert.deepEqual(loadBookmarks(value), []);
  }
});

test('keeps valid bookmarks and discards malformed storage entries', () => {
  const value = JSON.stringify([
    { url: 'https://example.com/', slug: 'mona-7fk2' },
    { url: 'javascript:alert(1)', slug: 'mona-abcde' },
    { url: 'https://example.com/', slug: 123 },
  ]);
  assert.deepEqual(loadBookmarks(value), [{ url: 'https://example.com/', slug: 'mona-7fk2' }]);
});

test('formats a saved bookmark with the exact separator', () => {
  assert.equal(
    formatBookmark({ url: 'https://example.com/', slug: 'mona-7fk2' }),
    'https://example.com/ :: mona-7fk2',
  );
});

test('generates a short base62 Mona slug', () => {
  assert.match(createSlug([]), /^mona-[0-9A-Za-z]{4}$/);
});

test('filters bookmarks by URL only', () => {
  assert.deepEqual(filterBookmarks(bookmarks, 'private.example'), [bookmarks[0]]);
});

test('filters bookmarks by slug only', () => {
  assert.deepEqual(filterBookmarks(bookmarks, '7fk2'), [bookmarks[0]]);
});

test('matches case-insensitively across URLs and slugs', () => {
  const results = filterBookmarks([
    { url: 'https://ALPHA.example.com/', slug: 'mona-7fk2' },
    { url: 'https://example.com/', slug: 'mona-alpha' },
  ], 'alpha');

  assert.deepEqual(results, [
    { url: 'https://ALPHA.example.com/', slug: 'mona-7fk2' },
    { url: 'https://example.com/', slug: 'mona-alpha' },
  ]);
});

test('returns no bookmarks when nothing matches without mutating the source', () => {
  const original = structuredClone(bookmarks);

  assert.deepEqual(filterBookmarks(bookmarks, 'missing'), []);
  assert.deepEqual(bookmarks, original);
});

test('returns all bookmarks for an empty or whitespace-only query', () => {
  assert.deepEqual(filterBookmarks(bookmarks, ''), bookmarks);
  assert.deepEqual(filterBookmarks(bookmarks, '  '), bookmarks);
});

test('round-trips JSON backup data using only url and slug fields', () => {
  const records: Bookmark[] = [
    { url: 'https://private.example.com/article', slug: 'mona-7fk2' },
    { url: 'https://example.com/', slug: 'mona-A1b2' },
  ];
  const backup = serializeBookmarks(records);
  assert.deepEqual(parseBookmarkBackup(backup), records);
});

test('rejects malformed backups and invalid URLs atomically', () => {
  assert.throws(() => parseBookmarkBackup('{broken'), /valid JSON/);
  assert.throws(() => parseBookmarkBackup('{}'), /JSON array/);
  assert.throws(
    () => parseBookmarkBackup('[{"url":"https://example.com/","url":"javascript:alert(1)","slug":"mona-ab12"}]'),
    /duplicate "url"/,
  );
  assert.throws(
    () => parseBookmarkBackup(JSON.stringify([
      { url: 'https://example.com/', slug: 'mona-7fk2' },
      { url: 'javascript:alert(1)', slug: 'mona-ab12' },
    ])),
    /invalid URL/,
  );
});

test('deduplicates duplicate URLs during a backup merge', () => {
  const existing = [{ url: 'https://example.com/', slug: 'mona-7fk2' }];
  const imported = [
    { url: 'https://example.com/', slug: 'mona-ab12' },
    { url: 'https://example.com/', slug: 'mona-cd34' },
  ];

  assert.deepEqual(mergeBookmarkBackup(existing, imported), existing);
});

test('counts only genuinely new unique URLs for import feedback', () => {
  const existing = [{ url: 'https://existing.example/', slug: 'mona-7fk2' }];
  const imported = [
    { url: 'https://existing.example/', slug: 'mona-ab12' },
    { url: 'https://new.example/', slug: 'mona-cd34' },
    { url: 'https://new.example/', slug: 'mona-ef56' },
  ];

  assert.equal(countNewImportedUrls(existing, imported), 1);
});

test('resolves imported slug collisions without replacing existing slugs', () => {
  const existing = [{ url: 'https://one.example/', slug: 'mona-7fk2' }];
  const imported = [
    { url: 'https://two.example/', slug: 'mona-7fk2' },
    { url: 'https://three.example/', slug: 'mona-7fk2' },
  ];
  const merged = mergeBookmarkBackup(existing, imported);

  assert.equal(merged[0].slug, 'mona-7fk2');
  assert.equal(merged.length, 3);
  assert.equal(new Set(merged.map((bookmark) => bookmark.slug)).size, 3);
});

test('merge normalizes duplicate URLs and slug collisions in existing records', () => {
  const existing = [
    { url: 'https://one.example/', slug: 'mona-7fk2' },
    { url: 'https://one.example/', slug: 'mona-ab12' },
    { url: 'https://two.example/', slug: 'mona-7fk2' },
  ];
  const merged = mergeBookmarkBackup(existing, []);

  assert.equal(merged.length, 2);
  assert.equal(new Set(merged.map((bookmark) => bookmark.url)).size, 2);
  assert.equal(new Set(merged.map((bookmark) => bookmark.slug)).size, 2);
  assert.equal(merged[0].slug, 'mona-7fk2');
});

test('backup merge leaves the existing array unchanged when a record is invalid', () => {
  const existing = [{ url: 'https://one.example/', slug: 'mona-7fk2' }];
  const snapshot = structuredClone(existing);

  assert.throws(
    () => mergeBookmarkBackup(existing, [
      { url: 'ftp://example.com/file', slug: 'mona-ab12' },
    ]),
    /http or https/,
  );
  assert.deepEqual(existing, snapshot);
});

test('storage write failure does not depend on mutating the proposed bookmark array', () => {
  const existing = [{ url: 'https://one.example/', slug: 'mona-7fk2' }];
  const proposed = [...existing, { url: 'https://two.example/', slug: 'mona-ab12' }];
  const storage = {
    setItem() {
      throw new Error('quota exceeded');
    },
  };

  const result = writeBookmarks(storage, 'mona-bookmarks', proposed);
  assert.equal(result.ok, false);
  assert.deepEqual(existing, [{ url: 'https://one.example/', slug: 'mona-7fk2' }]);
});
