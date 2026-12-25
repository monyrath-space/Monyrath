import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Image as ImageIcon,
  Layers,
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
  const closeTimerRef = useRef<number | null>(null);
  const [index, setIndex] = useState(initialIndex);
  const [isClosing, setIsClosing] = useState(false);
  const [isMobileSheetExpanded, setIsMobileSheetExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const [placeDraft, setPlaceDraft] = useState('');
  const [takenDateDraft, setTakenDateDraft] = useState('');
  const [fileNameDraft, setFileNameDraft] = useState('');
  const [albumIdDraft, setAlbumIdDraft] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isReplacing, setIsReplacing] = useState(false);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      onClose();
      return;
    }
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 170);
  }, [isClosing, onClose]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsClosing(false);
    setIndex(initialIndex);
    setIsEditing(false);
    setIsMobileSheetExpanded(false);
  }, [initialIndex, album?.id]);

  const safeIndex = photos.length > 0 ? Math.min(Math.max(index, 0), photos.length - 1) : 0;
  const photo = photos[safeIndex] ?? null;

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
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      const isFormField =
        targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT';

      if (e.key === 'Escape') {
        requestClose();
        return;
      }
      if (isFormField) return;
      if (e.key === 'ArrowRight' && photos.length > 1) {
        setIndex((i) => (i + 1) % photos.length);
      }
      if (e.key === 'ArrowLeft' && photos.length > 1) {
        setIndex((i) => (i - 1 + photos.length) % photos.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [album, photos.length, requestClose]);

  if (!album || !photo) return null;

  const isCurrentCover = album.coverPhotoUrl === photo.imageUrl && Boolean(photo.imageUrl);
  const driveLink = sanitizeExternalUrl(photo.driveWebViewLink);
  const activityLabel = album.followUpStatus || 'Activity Completed';
  const trimmedCaption = photo.caption?.trim() || '';
  const showAlbumDescription =
    Boolean(album.description?.trim()) && album.description.trim() !== trimmedCaption;
  const hasFooterActions = Boolean(driveLink) || !isViewOnly;
  const sheetOpen = isMobileSheetExpanded || isEditing;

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
      className={`no-print fixed inset-0 z-50 lightbox-backdrop flex flex-col lg:flex-row overflow-hidden animate-fade-in ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Left / Main Stage: Centered High-Res Protected Photograph */}
      <div className="relative flex-1 min-w-0 min-h-0 flex items-center justify-center px-3 pt-16 pb-24 sm:px-6 sm:pt-16 sm:pb-24 md:px-8 md:pt-16 md:pb-6 lg:p-8">
        <button
          type="button"
          onClick={requestClose}
          aria-label="Close photo viewer"
          className="lightbox-glass-control absolute top-3.5 left-3.5 sm:top-5 sm:left-5 z-20 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        {photos.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
              aria-label="Previous photo"
              className="lightbox-glass-control absolute left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % photos.length)}
              aria-label="Next photo"
              className="lightbox-glass-control absolute right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
            </button>
          </>
        )}

        <div
          key={photo.id}
          className="animate-lightbox-photo w-full h-full flex items-center justify-center"
        >
          <div className="inline-flex max-w-full max-h-full items-center justify-center rounded-xl shadow-[0_28px_72px_-16px_rgba(0,0,0,0.88)]">
            <ResilientPhoto
              src={photo.localPreviewUrl || photo.imageUrl}
              alt={trimmedCaption || album.title}
              driveFileId={photo.driveFileId}
              accessToken={accessToken}
              fallbackTitle={photo.fileName}
              eager
              className="max-w-full max-h-[calc(100vh-11.5rem)] md:max-h-[calc(100vh-22rem)] lg:max-h-[90vh] w-auto h-auto object-contain rounded-xl ring-1 ring-white/12"
              maxPreviewWidth={1100}
            />
          </div>
        </div>
      </div>

      {/* Frosted Dark Glass Panel: Bottom Sheet on Mobile, Wide Tablet Dock on md, Floating Right Rail on lg+ */}
      <aside
        aria-label="Photo details and actions"
        className={`lightbox-glass-panel fixed inset-x-2.5 bottom-2.5 z-30 rounded-2xl flex flex-col justify-between transition-[max-height] duration-200 md:static md:w-auto md:mx-4 md:mb-4 md:mt-0 md:rounded-2xl md:max-h-[38vh] lg:w-[376px] xl:w-[404px] lg:shrink-0 lg:mx-0 lg:my-4 lg:mr-4 lg:max-h-[calc(100vh-2rem)] ${
          sheetOpen ? 'max-h-[78vh]' : 'max-h-[82px] md:max-h-[38vh] lg:max-h-[calc(100vh-2rem)]'
        }`}
      >
        {/* Mobile Expandable Grabber Header */}
        <div className="md:hidden px-4 pt-2 pb-2 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              if (!isEditing) setIsMobileSheetExpanded((prev) => !prev);
            }}
            aria-expanded={sheetOpen}
            aria-label={sheetOpen ? 'Hide photo details' : 'Show photo details'}
            className="flex-1 min-w-0 text-left py-1 flex items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 rounded-lg"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] text-slate-300/85 tabular-nums">
                <span className="font-semibold text-white">
                  Photo {safeIndex + 1} of {photos.length}
                </span>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
                <span className="truncate font-medium text-emerald-300">{album.program}</span>
              </div>
              <p className="mt-0.5 truncate font-serif text-sm font-semibold text-white">
                {trimmedCaption || album.title}
              </p>
            </div>
            <span className="lightbox-glass-button shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold">
              <span>{sheetOpen ? 'Hide' : 'Details'}</span>
              {sheetOpen ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
            </span>
          </button>
        </div>

        {/* Scrollable Content Region */}
        <div
          className={`${
            sheetOpen ? 'flex' : 'hidden md:flex'
          } flex-col justify-between overflow-y-auto px-5 pb-5 pt-2 md:p-5 lg:p-6 flex-1 min-h-0`}
        >
          <div>
            {/* Desktop / Tablet Panel Header */}
            <div className="hidden md:flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 text-xs tabular-nums">
                <span className="font-semibold text-white whitespace-nowrap">
                  Photo {safeIndex + 1} of {photos.length}
                </span>
                <span aria-hidden="true" className="text-white/30">
                  ·
                </span>
                <span className="truncate font-semibold text-emerald-300">{album.program}</span>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Dismiss preview panel"
                className="lightbox-glass-button shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-full text-slate-300 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Photo Information (Two-column balance on Tablet md, stacked column on Mobile & Desktop lg) */}
            <div className="md:mt-3 lg:mt-4 md:grid md:grid-cols-12 md:gap-5 lg:block">
              <div className="md:col-span-6 lg:col-span-12">
                <h2 className="font-serif text-lg md:text-xl leading-snug font-semibold text-white text-balance">
                  {album.title}
                </h2>

                {onOpenAlbumReport && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAlbumReport(album);
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:text-emerald-200 hover:underline transition-colors cursor-pointer"
                  >
                    <span>Open Full Album Report View</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                <dl className="mt-3.5 space-y-2 text-xs text-slate-300/90">
                  <div className="flex items-center gap-2.5">
                    <dt className="sr-only">Upload date</dt>
                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <dd>{formatReadableDate(photo.takenDate || album.eventDate)}</dd>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <dt className="sr-only">Location</dt>
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <dd className="min-w-0 break-words">{photo.place || album.place}</dd>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <dt className="sr-only">Category and activity</dt>
                    <Layers className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    <dd className="min-w-0">
                      <span>{album.program}</span>
                      <span aria-hidden="true" className="mx-1.5 text-white/35">
                        ·
                      </span>
                      <span className="text-slate-300/80">{activityLabel}</span>
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 pt-4 border-t border-white/10 md:mt-0 md:pt-0 md:border-t-0 md:col-span-6 lg:col-span-12 lg:mt-4 lg:pt-4 lg:border-t lg:border-white/10">
                {isEditing && !isViewOnly ? (
                  <form onSubmit={handleSave} className="space-y-3">
                    <div>
                      <label
                        htmlFor="edit-photo-caption"
                        className="block text-xs font-semibold text-slate-200 mb-1"
                      >
                        Caption
                      </label>
                      <textarea
                        id="edit-photo-caption"
                        rows={3}
                        value={captionDraft}
                        onChange={(e) => setCaptionDraft(e.target.value)}
                        className="lightbox-glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label
                          htmlFor="edit-photo-date"
                          className="block text-xs font-semibold text-slate-200 mb-1"
                        >
                          Date
                        </label>
                        <input
                          id="edit-photo-date"
                          type="date"
                          value={takenDateDraft}
                          onChange={(e) => setTakenDateDraft(e.target.value)}
                          className="lightbox-glass-input w-full px-2.5 py-2 text-xs rounded-xl focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="edit-photo-place"
                          className="block text-xs font-semibold text-slate-200 mb-1"
                        >
                          Place
                        </label>
                        <input
                          id="edit-photo-place"
                          type="text"
                          value={placeDraft}
                          onChange={(e) => setPlaceDraft(e.target.value)}
                          className="lightbox-glass-input w-full px-2.5 py-2 text-xs rounded-xl focus:outline-none"
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="edit-photo-filename"
                        className="block text-xs font-semibold text-slate-200 mb-1"
                      >
                        File Name
                      </label>
                      <input
                        id="edit-photo-filename"
                        type="text"
                        value={fileNameDraft}
                        onChange={(e) => setFileNameDraft(e.target.value)}
                        maxLength={240}
                        className="lightbox-glass-input w-full px-3 py-2 text-xs font-mono rounded-xl focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="move-photo-album"
                        className="block text-xs font-semibold text-slate-200 mb-1"
                      >
                        Organize under Event Album
                      </label>
                      <select
                        id="move-photo-album"
                        value={albumIdDraft}
                        onChange={(e) => setAlbumIdDraft(e.target.value)}
                        className="lightbox-glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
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
                        className="btn-gradient-primary min-h-[40px] px-4 py-2 text-xs font-semibold text-white rounded-xl disabled:opacity-50 cursor-pointer"
                      >
                        {isSaving ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsEditing(false)}
                        className="lightbox-glass-button min-h-[40px] px-4 py-2 text-xs font-medium rounded-xl cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-2.5">
                    {trimmedCaption ? (
                      <p className="text-[13px] md:text-sm leading-relaxed text-slate-100/95">
                        {trimmedCaption}
                      </p>
                    ) : (
                      <p className="text-[13px] md:text-sm leading-relaxed text-slate-400">
                        No caption added for this photograph.
                      </p>
                    )}

                    {showAlbumDescription && (
                      <p className="text-xs text-slate-300/80 leading-relaxed">{album.description}</p>
                    )}

                    {photo.fileName && (
                      <p
                        className="text-[11px] font-mono text-slate-400/80 truncate pt-0.5"
                        title={photo.fileName}
                      >
                        {photo.fileName}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Action Area (Rendered cleanly only when actions exist) */}
          {hasFooterActions && (
            <div className="pt-4 mt-5 border-t border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                {driveLink ? (
                  <a
                    href={driveLink}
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
                    className="lightbox-glass-button inline-flex items-center gap-1.5 min-h-[38px] md:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium text-slate-100"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                    <span>Open in Google Drive</span>
                  </a>
                ) : null}

                {!isViewOnly && (
                  <button
                    type="button"
                    disabled={isCurrentCover}
                    onClick={() => {
                      void onSetAlbumCover(album, photo);
                    }}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] md:min-h-[34px] px-3 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                      isCurrentCover
                        ? 'bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 cursor-default'
                        : 'lightbox-glass-button cursor-pointer'
                    }`}
                  >
                    {isCurrentCover ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Album Cover</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                        <span>Set as Cover</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {!isViewOnly && !isEditing && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="lightbox-glass-button inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-xl cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
                    <span>Edit / Move</span>
                  </button>
                  <label
                    className={`lightbox-glass-button inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-xl cursor-pointer ${
                      isReplacing ? 'opacity-50 pointer-events-none' : ''
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-300" aria-hidden="true" />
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
                    className="inline-flex items-center gap-1.5 min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-medium text-rose-200 bg-rose-500/12 border border-rose-400/25 rounded-xl hover:bg-rose-500/22 hover:border-rose-400/45 transition-colors cursor-pointer lg:ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
