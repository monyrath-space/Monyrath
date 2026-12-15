import { useEffect, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import { extractDriveFileIdFromUrl, fetchDriveImageObjectUrl } from '../services/drive';

interface ResilientPhotoProps {
  src: string;
  alt: string;
  driveFileId?: string;
  accessToken?: string | null;
  className?: string;
  fallbackTitle?: string;
  eager?: boolean;
}

function resolveImageSrc(src: string): string {
  if (src.startsWith('/src/assets/')) {
    return `${import.meta.env.BASE_URL}${src.slice(1)}`;
  }
  return src;
}

export function ResilientPhoto({
  src,
  alt,
  driveFileId,
  accessToken,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  eager = false,
}: ResilientPhotoProps) {
  const initialSrc = resolveImageSrc(src);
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
            ? 'absolute inset-0 w-full h-full bg-slate-100 flex flex-col items-center justify-center p-4 text-center'
            : 'w-full h-full min-h-[160px] bg-slate-100 flex flex-col items-center justify-center p-4 text-center border border-slate-200'
        }
      >
        <ImageIcon className="w-6 h-6 text-slate-400 mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-600 line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => {
        void handleImageError();
      }}
      className={className}
    />
  );
}
