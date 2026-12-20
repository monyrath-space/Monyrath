import { useEffect, useId, useState } from 'react';
import { Link2, Loader2, Trash2, Upload } from 'lucide-react';
import { extractDriveFileIdFromUrl, fetchDriveImageObjectUrl } from '../services/drive';
import {
  getInitials,
  isValidProfilePhotoUrlInput,
  sanitizeProfilePhotoUrl,
} from '../utils/reportLogic';
import { compressAvatarToDataUrl } from '../utils/avatarUtils';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';
type AvatarTone = 'navy' | 'amber' | 'slate';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-[11px]',
  md: 'w-11 h-11 text-xs',
  lg: 'w-16 h-16 text-lg',
};

const TONE_CLASSES: Record<AvatarTone, string> = {
  navy: 'bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] border-[var(--color-forest-border)]',
  amber: 'bg-[var(--color-crimson-soft)] text-[var(--color-muted-crimson-dark)] border-[var(--color-crimson-border)]',
  slate: 'bg-[var(--color-warm-ivory)] text-[var(--color-slate-navy-muted)] border-[var(--color-ivory-border)]',
};

interface ProfileAvatarProps {
  src?: string;
  name: string;
  accessToken?: string | null;
  size?: AvatarSize;
  tone?: AvatarTone;
  shape?: 'circle' | 'rounded';
  className?: string;
}

export function ProfileAvatar({
  src,
  name,
  accessToken,
  size = 'md',
  tone = 'navy',
  shape = 'circle',
  className = '',
}: ProfileAvatarProps) {
  const cleanSrc = sanitizeProfilePhotoUrl(src);
  const resolvedDriveFileId =
    cleanSrc && !cleanSrc.startsWith('data:') ? extractDriveFileIdFromUrl(cleanSrc) : '';
  const [resolvedSrc, setResolvedSrc] = useState(cleanSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setResolvedSrc(cleanSrc);
    setFailed(false);
  }, [cleanSrc]);

  const handleImageError = async () => {
    if (resolvedDriveFileId && accessToken && resolvedSrc === cleanSrc) {
      const objectUrl = await fetchDriveImageObjectUrl(accessToken, resolvedDriveFileId);
      if (objectUrl) {
        setResolvedSrc(objectUrl);
        return;
      }
    }
    setFailed(true);
  };

  const shapeClass = shape === 'circle' ? 'rounded-full' : 'rounded-xl';
  const baseClass = `${SIZE_CLASSES[size]} ${shapeClass} border overflow-hidden shrink-0 inline-flex items-center justify-center font-semibold select-none ${TONE_CLASSES[tone]} ${className}`;

  if (!resolvedSrc || failed) {
    return (
      <div className={baseClass} aria-hidden="true">
        <span>{getInitials(name)}</span>
      </div>
    );
  }

  return (
    <div className={`${SIZE_CLASSES[size]} ${shapeClass} border border-[var(--color-forest-border)] overflow-hidden shrink-0 bg-[var(--color-warm-ivory)] ${className}`}>
      <img
        src={resolvedSrc}
        alt={name ? `${name} profile photo` : 'Profile photo'}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          void handleImageError();
        }}
        className="w-full h-full object-cover object-center"
      />
    </div>
  );
}

interface ProfilePhotoPickerProps {
  value: string;
  name: string;
  label?: string;
  tone?: AvatarTone;
  accessToken?: string | null;
  disabled?: boolean;
  onChange: (nextUrl: string) => void;
  onUploadPhoto?: (file: File) => Promise<string>;
}

export function ProfilePhotoPicker({
  value,
  name,
  label = 'Profile photo',
  tone = 'navy',
  accessToken,
  disabled = false,
  onChange,
  onUploadPhoto,
}: ProfilePhotoPickerProps) {
  const inputId = useId();
  const urlInputId = useId();
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlDraft, setUrlDraft] = useState(value.startsWith('data:') ? '' : value);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setUrlDraft(value.startsWith('data:') ? '' : value);
  }, [value]);

  const handleFileChange = async (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please pick a JPG, PNG, or WebP image.');
      return;
    }
    setError(null);
    setIsUploading(true);
    try {
      const nextUrl = onUploadPhoto
        ? await onUploadPhoto(file)
        : await compressAvatarToDataUrl(file);
      onChange(nextUrl);
      setShowUrlInput(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload profile photo.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlDraft.trim();
    if (!trimmed) {
      onChange('');
      setError(null);
      setShowUrlInput(false);
      return;
    }
    if (!isValidProfilePhotoUrlInput(trimmed)) {
      setError('Please paste a valid https:// image link (or a Google Drive image link).');
      return;
    }
    setError(null);
    onChange(sanitizeProfilePhotoUrl(trimmed));
    setShowUrlInput(false);
  };

  const hasPhoto = sanitizeProfilePhotoUrl(value).length > 0;

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <ProfileAvatar
          src={value}
          name={name || 'Profile'}
          accessToken={accessToken}
          size="md"
          tone={tone}
        />

        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <label
            htmlFor={inputId}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft)] transition-colors whitespace-nowrap shrink-0 ${
              disabled || isUploading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
            }`}
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isUploading ? 'Uploading...' : hasPhoto ? 'Change Photo' : 'Upload Photo'}</span>
            <input
              id={inputId}
              type="file"
              accept="image/*"
              disabled={disabled || isUploading}
              aria-label={`Upload ${label}`}
              onChange={(e) => {
                void handleFileChange(e.target.files);
                e.currentTarget.value = '';
              }}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            disabled={disabled || isUploading}
            onClick={() => {
              setError(null);
              setShowUrlInput((prev) => !prev);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)] bg-white border border-[var(--color-ivory-border)] rounded-lg hover:text-[var(--color-slate-navy)] hover:border-[var(--color-forest-border)] transition-colors whitespace-nowrap shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Image URL</span>
          </button>

          {hasPhoto && (
            <button
              type="button"
              disabled={disabled || isUploading}
              onClick={() => {
                setError(null);
                setUrlDraft('');
                onChange('');
              }}
              aria-label={`Remove ${label}`}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Remove</span>
            </button>
          )}
        </div>
      </div>

      {showUrlInput && (
        <div className="flex items-center gap-2 max-w-md">
          <input
            id={urlInputId}
            type="text"
            value={urlDraft}
            onChange={(e) => setUrlDraft(e.target.value)}
            placeholder="https://... or Google Drive image link"
            className="flex-1 min-w-0 px-2.5 py-1.5 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] whitespace-nowrap shrink-0"
          >
            Apply
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-[11px] font-medium text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
