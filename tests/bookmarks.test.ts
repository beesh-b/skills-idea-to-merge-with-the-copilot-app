import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createSlug,
  filterBookmarks,
  formatBookmark,
  loadBookmarks,
  normalizeUrl,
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
