import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { extractDriveFileIdFromUrl, fetchDriveImageObjectUrl } from '../services/drive';
import { toDisplayPreviewUrl } from '../utils/photoProtection';
import { usePhotoProtection } from './PhotoProtectionContext';

interface ResilientPhotoProps {
  src: string;
  alt: string;
  driveFileId?: string;
  accessToken?: string | null;
  className?: string;
  fallbackTitle?: string;
  eager?: boolean;
  disableWatermark?: boolean;
  maxPreviewWidth?: number;
}

function resolveImageSrc(src: string, maxPreviewWidth: number): string {
  if (src.startsWith('/src/assets/')) {
    return `${import.meta.env.BASE_URL}${src.slice(1)}`;
  }
  return toDisplayPreviewUrl(src, maxPreviewWidth);
}

function preventImageAction(e: React.SyntheticEvent) {
  e.preventDefault();
}

export function ResilientPhoto({
  src,
  alt,
  driveFileId,
  accessToken,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  eager = false,
  disableWatermark = false,
  maxPreviewWidth,
}: ResilientPhotoProps) {
  const protection = usePhotoProtection();
  const effectiveMaxWidth = maxPreviewWidth ?? protection.maxPreviewWidth;
  const showWatermark = protection.enableWatermark && !disableWatermark;

  const initialSrc = resolveImageSrc(src, effectiveMaxWidth);
  const resolvedDriveFileId = driveFileId || extractDriveFileIdFromUrl(src);
  const [resolvedSrc, setResolvedSrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const resolveDriveImage = async () => {
      setResolvedSrc(initialSrc);
      setFailed(false);

      // Older photo records may have a Drive file ID but no browser-ready image URL.
      // When the owner is signed in, fetch that private Drive file directly.
      if (!initialSrc && resolvedDriveFileId && accessToken) {
        const objectUrl = await fetchDriveImageObjectUrl(accessToken, resolvedDriveFileId);
        if (cancelled) return;

        if (objectUrl) {
          setResolvedSrc(objectUrl);
        } else {
          setFailed(true);
        }
      }
    };

    void resolveDriveImage();
    return () => {
      cancelled = true;
    };
  }, [initialSrc, resolvedDriveFileId, accessToken]);

  const handleImageError = async () => {
    if (resolvedDriveFileId && accessToken && resolvedSrc === initialSrc) {
      const objectUrl = await fetchDriveImageObjectUrl(accessToken, resolvedDriveFileId);
      if (objectUrl) {
        setResolvedSrc(objectUrl);
        return;
      }
    }
    setFailed(true);
  };

  if (failed || !resolvedSrc) {
    return (
      <div
        className={
          className.includes('absolute')
            ? 'absolute inset-0 w-full h-full bg-[var(--color-ivory-soft)] flex flex-col items-center justify-center p-4 text-center'
            : 'w-full h-full min-h-[160px] bg-[var(--color-ivory-soft)] flex flex-col items-center justify-center p-4 text-center border border-[var(--color-ivory-border)]'
        }
      >
        <ImageIcon className="w-6 h-6 text-[var(--color-slate-navy-muted)] opacity-70 mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-[var(--color-slate-navy-muted)] line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  const tokens = className.trim().split(/\s+/);
  const isFillLayout = tokens.includes('w-full') && tokens.includes('h-full');
  const isAbsoluteLayout = tokens.includes('absolute');
  const roundedClass = tokens.includes('rounded-xl') ? ' rounded-xl' : '';
  const wrapperClassName = isAbsoluteLayout
    ? `absolute inset-0 isolate w-full h-full overflow-hidden photo-protect-wrap${roundedClass}`
    : isFillLayout
      ? `relative isolate w-full h-full overflow-hidden photo-protect-wrap${roundedClass}`
      : `relative isolate inline-flex max-w-full max-h-full items-center justify-center overflow-hidden photo-protect-wrap${roundedClass}`;

  return (
    <div
      className={wrapperClassName}
      onContextMenu={preventImageAction}
      onDragStart={preventImageAction}
    >
      <img
        src={resolvedSrc}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding={eager ? 'sync' : 'async'}
        draggable={false}
        referrerPolicy="no-referrer"
        onContextMenu={preventImageAction}
        onDragStart={preventImageAction}
        onError={() => {
          void handleImageError();
        }}
        className={`${className} photo-protect-img`}
      />

      {/* Transparent overlay intercepts long-press & drag attempts while letting normal clicks bubble */}
      <div
        aria-hidden="true"
        onContextMenu={preventImageAction}
        onDragStart={preventImageAction}
        className="absolute inset-0 z-[1] photo-protect-shield"
      />

      {showWatermark && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] overflow-hidden select-none"
        >
          <div className="absolute -inset-8 flex flex-wrap items-center justify-center gap-x-10 gap-y-8 -rotate-24 opacity-[0.18]">
            {Array.from({ length: 6 }).map((_, idx) => (
              <span
                key={idx}
                className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.16em] text-white drop-shadow-[0_1px_2px_rgba(15,23,42,0.85)] whitespace-nowrap"
              >
                {protection.watermarkLabel}
              </span>
            ))}
          </div>
          <span className="absolute bottom-1.5 right-1.5 rounded bg-slate-900/45 px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-white/90 backdrop-blur-[2px] whitespace-nowrap max-w-[90%] truncate">
            {protection.watermarkLabel}
          </span>
        </div>
      )}
    </div>
  );
}
