import assert from 'node:assert/strict';
import test from 'node:test';
import type { AlbumPhoto } from '../types';
import { findExactPhotoDuplicate, normalizeContentHash } from './photoDuplicateLogic';

const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);

function photo(id: string, contentHash?: string): AlbumPhoto {
  return {
    id,
    ownerId: 'owner',
    albumId: 'album',
    caption: '',
    takenDate: '2026-12-19',
    place: '',
    imageUrl: `https://example.test/${id}.jpg`,
    driveFileId: '',
    driveWebViewLink: '',
    fileName: `${id}.jpg`,
    mimeType: 'image/jpeg',
    isSharedPublic: false,
    contentHash,
  };
}

test('normalizes only complete SHA-256 image hashes', () => {
  assert.equal(normalizeContentHash(` ${HASH_A.toUpperCase()} `), HASH_A);
  assert.equal(normalizeContentHash('not-a-hash'), '');
  assert.equal(normalizeContentHash(HASH_A.slice(1)), '');
});

test('finds an exact duplicate regardless of filename or album', () => {
  const original = { ...photo('original', HASH_A), fileName: 'meeting-original.jpg', albumId: 'event-1' };
  const match = findExactPhotoDuplicate(HASH_A, [original, photo('other', HASH_B)]);
  assert.equal(match?.id, 'original');
  assert.equal(match?.fileName, 'meeting-original.jpg');
});

test('does not treat edited or resized image bytes as duplicates', () => {
  assert.equal(findExactPhotoDuplicate(HASH_B, [photo('original', HASH_A)]), undefined);
});

test('does not match a photo against itself while syncing AppSheet rows', () => {
  assert.equal(findExactPhotoDuplicate(HASH_A, [photo('same-row', HASH_A)], 'same-row'), undefined);
});
