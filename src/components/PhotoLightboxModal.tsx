import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { ActivityAction, ActivityTargetType, AlbumPhoto, EventAlbum } from '../types';
import { formatReadableDate, sanitizeExternalUrl } from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface PhotoLightboxModalProps {
  album: EventAlbum | null;
  photos: AlbumPhoto[];
  allAlbums: EventAlbum[];
  initialIndex: number;
  isViewOnly: boolean;
  accessToken: string | null;
  onClose: () => void;
  onOpenAlbumReport?: (album: EventAlbum) => void;
  onUpdatePhoto: (
    photo: AlbumPhoto,
    updates: {
      caption: string;
      albumId: string;
      place: string;
      takenDate: string;
      fileName?: string;
    }
  ) => Promise<void>;
  onReplacePhotoFile: (photo: AlbumPhoto, file: File) => Promise<void>;
  onSetAlbumCover: (album: EventAlbum, photo: AlbumPhoto) => Promise<void>;
  onRequestDeletePhoto: (photo: AlbumPhoto) => void;
  onTrackActivity?: (event: {
    action: ActivityAction;
    targetType: ActivityTargetType;
    targetId: string;
    targetTitle: string;
  }) => void;
}

export function PhotoLightboxModal({
  album,
  photos,
  allAlbums,
  initialIndex,
  isViewOnly,
  accessToken,
  onClose,
  onOpenAlbumReport,
  onUpdatePhoto,
  onReplacePhotoFile,
  onSetAlbumCover,
  onRequestDeletePhoto,
  onTrackActivity,
}: PhotoLightboxModalProps) {
  const lastTrackedPhotoIdRef = useRef<string | null>(null);
  const [index, setIndex] = useState(initialIndex);
  const [isEditing, setIsEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [placeDraft, setPlaceDraft] = useState('');
  const [takenDateDraft, setTakenDateDraft] = useState('');
  const [fileNameDraft, setFileNameDraft] = useState('');
  const [albumIdDraft, setAlbumIdDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);

  useEffect(() => {
    setIndex(initialIndex);
    setIsEditing(false);
  }, [initialIndex, album?.id]);

  const photo = photos[index] ?? null;

  useEffect(() => {
    if (!photo) return;
    setCaptionDraft(photo.caption);
    setPlaceDraft(photo.place || album?.place || '');
    setTakenDateDraft(photo.takenDate || album?.eventDate || '');
    setFileNameDraft(photo.fileName);
    setAlbumIdDraft(photo.albumId);
  }, [photo, album?.place, album?.eventDate]);

  useEffect(() => {
    if (!album || !photo || !onTrackActivity) {
      if (!album) lastTrackedPhotoIdRef.current = null;
      return;
    }
    if (lastTrackedPhotoIdRef.current === photo.id) return;
    lastTrackedPhotoIdRef.current = photo.id;
    onTrackActivity({
      action: 'view',
      targetType: 'photo',
      targetId: photo.id,
      targetTitle: photo.caption?.trim() || photo.fileName || album.title,
    });
  }, [album, photo, onTrackActivity]);

  useEffect(() => {
    if (!album || photos.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') setIndex((i) => (i + 1) % photos.length);
      if (e.key === 'ArrowLeft') setIndex((i) => (i - 1 + photos.length) % photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [album, photos.length, onClose]);

  if (!album || !photo) return null;

  const isCurrentCover = album.coverPhotoUrl === photo.imageUrl && Boolean(photo.imageUrl);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onUpdatePhoto(photo, {
        caption: captionDraft.trim(),
        place: placeDraft.trim(),
        takenDate: takenDateDraft.trim() || album.eventDate,
        fileName: fileNameDraft.trim() || photo.fileName,
        albumId: albumIdDraft,
      });
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReplaceFileInput = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setIsReplacing(true);
    try {
      await onReplacePhotoFile(photo, file);
    } finally {
      setIsReplacing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Photo viewer for ${album.title}`}
      className="no-print fixed inset-0 z-50 bg-[var(--color-slate-navy-deep)]/95 flex flex-col lg:flex-row"
    >
      {/* Left: Media Canvas */}
      <div className="relative flex-1 flex items-center justify-center p-4 sm:p-8 min-h-[50vh]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo viewer"
          className="absolute top-4 left-4 z-10 p-2.5 text-white/90 hover:text-white bg-black/50 hover:bg-black/75 rounded-full transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
              aria-label="Previous photo"
              className="absolute left-4 top-1/2 -translate-y-1/2 z-10 p-2.5 text-white/90 hover:text-white bg-black/50 hover:bg-black/75 rounded-full transition-colors"
            >
              <ChevronLeft className="w-6 h-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % photos.length)}
              aria-label="Next photo"
              className="absolute right-4 top-1/2 -translate-y-1/2 z-10 p-2.5 text-white/90 hover:text-white bg-black/50 hover:bg-black/75 rounded-full transition-colors"
            >
              <ChevronRight className="w-6 h-6" aria-hidden="true" />
            </button>
          </>
        )}

        <div className="max-w-6xl max-h-[88vh] w-full h-full flex items-center justify-center">
          <ResilientPhoto
            src={photo.localPreviewUrl || photo.imageUrl}
            alt={photo.caption || album.title}
            driveFileId={photo.driveFileId}
            accessToken={accessToken}
            fallbackTitle={photo.fileName}
            className="max-w-full max-h-[85vh] object-contain rounded-lg"
            maxPreviewWidth={1100}
          />
        </div>
      </div>

      {/* Right: Album & Photo Metadata Rail */}
      <aside className="w-full lg:w-[390px] bg-white border-t lg:border-t-0 lg:border-l border-[var(--color-forest-border)] p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="flex items-center justify-between text-xs text-[var(--color-slate-navy-muted)] font-medium tabular-nums">
            <span className="font-semibold text-[var(--color-slate-navy)]">
              Photo {index + 1} of {photos.length}
            </span>
            <span className="font-bold uppercase tracking-wider text-[var(--color-muted-crimson)]">{album.program}</span>
          </div>

          <h2 className="mt-2 font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
            {album.title}
          </h2>
          {onOpenAlbumReport && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAlbumReport(album);
              }}
              className="mt-2 text-xs font-bold text-[var(--color-muted-crimson)] hover:underline"
            >
              Open Full Album Report View →
            </button>
          )}

          <div className="mt-3 space-y-1.5 text-xs text-[var(--color-slate-navy-muted)]">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
              <span>{formatReadableDate(photo.takenDate || album.eventDate)}</span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
              <span>{photo.place || album.place}</span>
            </div>
          </div>

          <hr className="my-4 border-[var(--color-ivory-border)]" />

          {isEditing && !isViewOnly ? (
            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label htmlFor="edit-photo-caption" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Caption
                </label>
                <textarea
                  id="edit-photo-caption"
                  rows={3}
                  value={captionDraft}
                  onChange={(e) => setCaptionDraft(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="edit-photo-date" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                    Date
                  </label>
                  <input
                    id="edit-photo-date"
                    type="date"
                    value={takenDateDraft}
                    onChange={(e) => setTakenDateDraft(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                  />
                </div>
                <div>
                  <label htmlFor="edit-photo-place" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                    Place
                  </label>
                  <input
                    id="edit-photo-place"
                    type="text"
                    value={placeDraft}
                    onChange={(e) => setPlaceDraft(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-photo-filename" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  File Name
                </label>
                <input
                  id="edit-photo-filename"
                  type="text"
                  value={fileNameDraft}
                  onChange={(e) => setFileNameDraft(e.target.value)}
                  maxLength={240}
                  className="w-full px-3 py-2 text-xs font-mono border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              </div>
              <div>
                <label htmlFor="move-photo-album" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Organize under Event Album
                </label>
                <select
                  id="move-photo-album"
                  value={albumIdDraft}
                  onChange={(e) => setAlbumIdDraft(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[var(--color-forest-border)] rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
                >
                  {allAlbums.map((alb) => (
                    <option key={alb.id} value={alb.id}>
                      {alb.eventDate} — {alb.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)]"
                >
                  {isSaving ? 'Saving...' : 'Save'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-2 text-xs font-medium text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div>
              <p className="text-sm leading-relaxed text-[var(--color-slate-navy-ink)]">
                {photo.caption || 'No caption added for this photograph.'}
              </p>
              <p className="mt-3 text-xs text-[var(--color-slate-navy-muted)] leading-relaxed">
                {album.description}
              </p>
            </div>
          )}
        </div>

        <div className="pt-5 mt-6 border-t border-[var(--color-ivory-border)] space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            {sanitizeExternalUrl(photo.driveWebViewLink) ? (
              <a
                href={sanitizeExternalUrl(photo.driveWebViewLink)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  onTrackActivity?.({
                    action: 'download',
                    targetType: 'photo',
                    targetId: photo.id,
                    targetTitle: photo.caption?.trim() || photo.fileName || album.title,
                  });
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-slate-navy)] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <span>Open in Google Drive</span>
              </a>
            ) : (
              <span className="text-[var(--color-slate-navy-muted)] font-mono truncate">{photo.fileName}</span>
            )}

            {!isViewOnly && (
              <button
                type="button"
                disabled={isCurrentCover}
                onClick={() => {
                  void onSetAlbumCover(album, photo);
                }}
                className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                  isCurrentCover
                    ? 'text-[var(--color-muted-crimson)]'
                    : 'text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)]'
                }`}
              >
                {isCurrentCover ? (
                  <>
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Album Cover</span>
                  </>
                ) : (
                  <>
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Set as Cover</span>
                  </>
                )}
              </button>
            )}
          </div>

          {!isViewOnly && !isEditing && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)]"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit / Move</span>
              </button>
              <label
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] cursor-pointer ${
                  isReplacing ? 'opacity-50 pointer-events-none' : ''
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isReplacing ? 'Replacing...' : 'Replace File'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    void handleReplaceFileInput(e.target.files);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
              <button
                type="button"
                onClick={() => onRequestDeletePhoto(photo)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-lg hover:bg-red-100"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
