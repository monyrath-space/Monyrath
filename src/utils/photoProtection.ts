export const DEFAULT_DISPLAY_PREVIEW_WIDTH = 900;

/**
 * Rewrites Google lh3 Drive preview URLs to a smaller display width so the
 * browser never fetches oversized originals merely for on-screen browsing.
 * Stored originals in Google Drive and Firestore remain completely untouched.
 */
export function toDisplayPreviewUrl(
  src: string,
  maxWidth: number = DEFAULT_DISPLAY_PREVIEW_WIDTH
): string {
  const trimmed = String(src ?? '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  const safeWidth = Math.max(240, Math.min(1600, Math.round(maxWidth || DEFAULT_DISPLAY_PREVIEW_WIDTH)));

  // Match https://lh3.googleusercontent.com/d/<fileId>[=w1600 | =s1600 | ...]
  const lh3Match = trimmed.match(/^(https:\/\/lh3\.googleusercontent\.com\/d\/[^=/?#]+)(?:=([ws])(\d+))?(.*)$/i);
  if (lh3Match) {
    const [, base, sizeFlag, sizeNumRaw, suffix] = lh3Match;
    if (sizeNumRaw) {
      const existingWidth = Number(sizeNumRaw);
      if (Number.isFinite(existingWidth) && existingWidth > 0 && existingWidth <= safeWidth) {
        return trimmed;
      }
      return `${base}=${sizeFlag || 'w'}${safeWidth}${suffix || ''}`;
    }
    if (!suffix || suffix.startsWith('?') || suffix.startsWith('#')) {
      return `${base}=w${safeWidth}${suffix || ''}`;
    }
  }

  return trimmed;
}

/**
 * Builds a clean, short watermark text from the organization name.
 */
export function buildWatermarkLabel(orgName?: string | null, isViewOnly?: boolean): string {
  const cleanName = String(orgName ?? '').trim().replace(/\s+/g, ' ').slice(0, 42);
  if (!cleanName) {
    return isViewOnly ? 'Protected · View Only' : 'Protected Archive';
  }
  return isViewOnly ? `${cleanName} · View Only` : `${cleanName} · Protected`;
}
