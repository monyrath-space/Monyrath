import type { AlbumPhoto } from '../types';

/** A SHA-256 fingerprint of the original image bytes (lowercase hexadecimal). */
export async function hashImageFile(file: Blob): Promise<string> {
  if (!globalThis.crypto?.subtle) {
    throw new Error('This browser cannot check duplicate images. Please use a current browser and try again.');
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function normalizeContentHash(value: string | undefined | null): string {
  const normalized = (value ?? '').trim().toLowerCase();
  return /^[a-f0-9]{64}$/.test(normalized) ? normalized : '';
}

/**
 * Finds an exact duplicate by image bytes. Filenames, captions, and album do
 * not affect this check. A changed, resized, or recompressed image remains a
 * separate record, avoiding false-positive removal of meaningful variants.
 */
export function findExactPhotoDuplicate(
  contentHash: string | undefined | null,
  photos: AlbumPhoto[],
  excludePhotoId?: string
): AlbumPhoto | undefined {
  const normalized = normalizeContentHash(contentHash);
  if (!normalized) return undefined;
  return photos.find(
    (photo) => photo.id !== excludePhotoId && normalizeContentHash(photo.contentHash) === normalized
  );
}
