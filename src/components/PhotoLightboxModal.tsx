import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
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
  const [isZoomed, setIsZoomed] = useState(false);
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
    setIsZoomed(false);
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
    setIsZoomed(false);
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
      if (e.key === 'z' || e.key === 'Z') {
        setIsZoomed((z) => !z);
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
  const photoHeading = trimmedCaption || album.title;
  const hasOutcome = Boolean(album.outcomeObserved?.trim());
  const hasFooterActions = Boolean(driveLink) || !isViewOnly;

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
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          requestClose();
        }
      }}
      className={`no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 md:p-8 backdrop-blur-md bg-black/65 transition-opacity duration-200 ${
        isClosing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Floating Centered Pop-up Modal Card (Matching Reference Layout) */}
      <div
        className="relative w-full max-w-5xl xl:max-w-6xl h-auto max-h-[92vh] md:h-[680px] lg:h-[720px] rounded-2xl md:rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row bg-white dark:bg-[#0c1827] border border-[var(--color-ivory-border)] dark:border-white/10 animate-modal-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Stage: Dark Framed Photography Canvas */}
        <div className="relative flex-1 min-h-[300px] sm:min-h-[360px] md:min-h-0 bg-[#09121d] flex items-center justify-center p-3 sm:p-6 overflow-hidden select-none">
          {/* Top-Left Pill Tag */}
          <span className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-900/80 text-slate-200 border border-white/15 backdrop-blur-md shadow-sm">
            <span>{album.program}</span>
          </span>

          {/* Navigation Controls (< and > arrows floating on left and right) */}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setIndex((i) => (i - 1 + photos.length) % photos.length)}
                aria-label="Previous photo"
                className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-900/65 hover:bg-slate-900/90 text-white flex items-center justify-center border border-white/20 backdrop-blur-md transition-all shadow-md cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIndex((i) => (i + 1) % photos.length)}
                aria-label="Next photo"
                className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-10 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-900/65 hover:bg-slate-900/90 text-white flex items-center justify-center border border-white/20 backdrop-blur-md transition-all shadow-md cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
              </button>
            </>
          )}

          {/* Centered Image with Aspect Ratio & Watermark / Protection Shield Intact */}
          <div
            key={photo.id}
            className={`w-full h-full flex items-center justify-center transition-transform duration-300 ease-out ${
              isZoomed ? 'scale-125 cursor-zoom-out' : 'cursor-zoom-in'
            }`}
            onClick={() => setIsZoomed((z) => !z)}
            title={isZoomed ? 'Click to zoom out' : 'Click to zoom in'}
          >
            <div className="inline-flex max-w-full max-h-full items-center justify-center rounded-xl shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]">
              <ResilientPhoto
                src={photo.localPreviewUrl || photo.imageUrl}
                alt={trimmedCaption || album.title}
                driveFileId={photo.driveFileId}
                accessToken={accessToken}
                fallbackTitle={photo.fileName}
                eager
                className="max-w-full max-h-[calc(100vh-14rem)] md:max-h-[580px] lg:max-h-[620px] w-auto h-auto object-contain rounded-xl ring-1 ring-white/10"
                maxPreviewWidth={1100}
              />
            </div>
          </div>

          {/* Floating Zoom Button (Bottom-Right, matching reference screenshot) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsZoomed((z) => !z);
            }}
            aria-label={isZoomed ? 'Zoom out' : 'Zoom in'}
            className="absolute bottom-3.5 right-3.5 sm:bottom-4 sm:right-4 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900/80 hover:bg-slate-900/95 text-white border border-white/20 backdrop-blur-md transition-all shadow-md cursor-pointer hover:scale-105 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            {isZoomed ? (
              <>
                <ZoomOut className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                <span>Zoom out</span>
              </>
            ) : (
              <>
                <ZoomIn className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                <span>Zoom in</span>
              </>
            )}
          </button>
        </div>

        {/* Right Stage: Clean Structured Information & Action Sidebar */}
        <aside
          aria-label="Photo information and actions"
          className="w-full md:w-[380px] lg:w-[420px] shrink-0 flex flex-col justify-between overflow-y-auto p-5 sm:p-6 bg-white dark:bg-[#0c1827] text-[var(--color-slate-navy)] border-t md:border-t-0 md:border-l border-[var(--color-ivory-border)] dark:border-white/10"
        >
          <div>
            {/* Header: Photo Counter / Program Kicker and Close Button */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--color-slate-navy-muted)] dark:text-slate-400 tabular-nums">
                <span className="font-semibold text-[var(--color-slate-navy)] dark:text-white uppercase tracking-wider text-[11px]">
                  Photo {safeIndex + 1} of {photos.length}
                </span>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="truncate">{album.program}</span>
              </div>
              <button
                type="button"
                onClick={requestClose}
                aria-label="Close photo viewer"
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)] dark:hover:bg-white/10 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Title in Serif Font (Preserving typography and color) */}
            <div className="mt-2.5">
              <h2 className="font-serif text-xl sm:text-[22px] font-bold text-[var(--color-slate-navy)] dark:text-white leading-snug">
                {photoHeading}
              </h2>

              {photoHeading !== album.title && (
                <p className="mt-1 text-xs font-medium text-[var(--color-slate-navy-muted)] dark:text-slate-400 truncate">
                  {album.title}
                </p>
              )}

              {onOpenAlbumReport && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAlbumReport(album);
                  }}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-forest-green)] dark:text-emerald-400 hover:underline transition-colors cursor-pointer"
                >
                  <span>Open Full Album Report View</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <hr className="my-4 border-[var(--color-ivory-border)] dark:border-white/10" />

            {/* Editing Form (when user clicks Edit / Move) */}
            {isEditing && !isViewOnly ? (
              <form onSubmit={handleSave} className="space-y-3">
                <div>
                  <label
                    htmlFor="edit-photo-caption"
                    className="block text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 mb-1"
                  >
                    Caption
                  </label>
                  <textarea
                    id="edit-photo-caption"
                    rows={3}
                    value={captionDraft}
                    onChange={(e) => setCaptionDraft(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor="edit-photo-date"
                      className="block text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 mb-1"
                    >
                      Date
                    </label>
                    <input
                      id="edit-photo-date"
                      type="date"
                      value={takenDateDraft}
                      onChange={(e) => setTakenDateDraft(e.target.value)}
                      className="glass-input w-full px-2.5 py-2 text-xs rounded-xl focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="edit-photo-place"
                      className="block text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 mb-1"
                    >
                      Place
                    </label>
                    <input
                      id="edit-photo-place"
                      type="text"
                      value={placeDraft}
                      onChange={(e) => setPlaceDraft(e.target.value)}
                      className="glass-input w-full px-2.5 py-2 text-xs rounded-xl focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="edit-photo-filename"
                    className="block text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 mb-1"
                  >
                    File Name
                  </label>
                  <input
                    id="edit-photo-filename"
                    type="text"
                    value={fileNameDraft}
                    onChange={(e) => setFileNameDraft(e.target.value)}
                    maxLength={240}
                    className="glass-input w-full px-3 py-2 text-xs font-mono rounded-xl focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="move-photo-album"
                    className="block text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 mb-1"
                  >
                    Organize under Event Album
                  </label>
                  <select
                    id="move-photo-album"
                    value={albumIdDraft}
                    onChange={(e) => setAlbumIdDraft(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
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
                    className="btn-gradient-primary min-h-[38px] px-4 py-2 text-xs font-semibold text-white rounded-xl disabled:opacity-50 cursor-pointer"
                  >
                    {isSaving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="btn-glass min-h-[38px] px-4 py-2 text-xs font-medium rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              /* Information Sections (Matching the exact structure of the reference screenshot) */
              <div className="space-y-4">
                {/* Section 1: What was documented */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-forest-green)] dark:text-emerald-400">
                    What was documented
                  </h3>
                  <p className="mt-1 text-xs sm:text-[13px] text-[var(--color-slate-navy)] dark:text-slate-200 leading-relaxed">
                    {trimmedCaption || album.description || 'No caption added for this photograph.'}
                  </p>
                </div>

                {/* Section 2: Why it matters / Community Outcome */}
                {hasOutcome ? (
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-slate-navy-muted)] dark:text-slate-400">
                      Why it matters
                    </h3>
                    <p className="mt-1 text-xs sm:text-[13px] text-[var(--color-slate-navy)] dark:text-slate-300 leading-relaxed">
                      {album.outcomeObserved}
                    </p>
                  </div>
                ) : album.description && album.description !== trimmedCaption ? (
                  <div>
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-slate-navy-muted)] dark:text-slate-400">
                      Context &amp; Background
                    </h3>
                    <p className="mt-1 text-xs sm:text-[13px] text-[var(--color-slate-navy)] dark:text-slate-300 leading-relaxed">
                      {album.description}
                    </p>
                  </div>
                ) : null}

                {/* Section 3: Two-column grid (Date Taken & Location) */}
                <div className="grid grid-cols-2 gap-3 py-3 border-y border-[var(--color-ivory-border)] dark:border-white/10 text-xs">
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-slate-navy-muted)] dark:text-slate-400 flex items-center gap-1.5">
                      <Calendar className="w-3 h-3 text-[var(--color-forest-green)] dark:text-emerald-400" aria-hidden="true" />
                      <span>Date Taken</span>
                    </p>
                    <p className="mt-1 font-semibold text-[var(--color-slate-navy)] dark:text-slate-200">
                      {formatReadableDate(photo.takenDate || album.eventDate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-slate-navy-muted)] dark:text-slate-400 flex items-center gap-1.5">
                      <MapPin className="w-3 h-3 text-[var(--color-muted-crimson)] dark:text-rose-400" aria-hidden="true" />
                      <span>Location</span>
                    </p>
                    <p className="mt-1 font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 truncate" title={photo.place || album.place}>
                      {photo.place || album.place}
                    </p>
                  </div>
                </div>

                {/* Section 4: Project & Outcome Status */}
                <div>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-slate-navy-muted)] dark:text-slate-400">
                    Project &amp; Outcome Stage
                  </h3>
                  <div className="mt-1.5 flex items-center gap-2 text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                    <span>{album.program}</span>
                    <span aria-hidden="true" className="text-[var(--color-slate-navy-muted)] dark:text-slate-500">·</span>
                    <span className="text-[var(--color-forest-green)] dark:text-emerald-400">{activityLabel}</span>
                  </div>
                  {photo.fileName && (
                    <p className="mt-1.5 text-[11px] font-mono text-[var(--color-slate-navy-muted)] dark:text-slate-400 truncate" title={photo.fileName}>
                      {photo.fileName}
                    </p>
                  )}
                </div>

                {/* Section 5: Consent & Safeguarding Notice Box (Matching the amber callout in screenshot) */}
                <div className="rounded-xl p-3 bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold">
                    <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Consent &amp; Safeguarding</span>
                  </div>
                  <p className="text-[11.5px] leading-relaxed text-amber-950/85 dark:text-amber-300/85">
                    Verified archive photograph documented with community consent; watermarked for field protection and donor reporting.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Action Area at bottom (Matching action buttons row in screenshot) */}
          {hasFooterActions && !isEditing && (
            <div className="pt-4 mt-4 border-t border-[var(--color-ivory-border)] dark:border-white/10 space-y-2">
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
                    className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[var(--color-muted-crimson)] dark:text-rose-400" aria-hidden="true" />
                    <span>Open in Drive</span>
                  </a>
                ) : null}

                {!isViewOnly && (
                  <button
                    type="button"
                    disabled={isCurrentCover}
                    onClick={() => {
                      void onSetAlbumCover(album, photo);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold text-xs transition-colors cursor-pointer ${
                      isCurrentCover
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                        : 'btn-glass text-[var(--color-slate-navy)] dark:text-slate-200'
                    }`}
                  >
                    {isCurrentCover ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        <span>Album Cover</span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-3.5 h-3.5 text-[var(--color-forest-green)] dark:text-emerald-400" aria-hidden="true" />
                        <span>Set as Cover</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {!isViewOnly && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="btn-glass inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] dark:text-slate-200 rounded-xl cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[var(--color-forest-green)] dark:text-emerald-400" aria-hidden="true" />
                    <span>Edit / Move</span>
                  </button>
                  <label
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-xl hover:bg-[var(--color-crimson-soft-hover)] cursor-pointer transition-colors ${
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
                    className="btn-glass inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-400/30 rounded-xl hover:bg-rose-50/90 dark:hover:bg-rose-950/50 cursor-pointer ml-auto"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
