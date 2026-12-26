import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Download,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  LayoutGrid,
  Link2,
  MapPin,
  Pencil,
  Printer,
  Rows2,
  Users,
} from 'lucide-react';
import type { ActivityAction, ActivityTargetType, AlbumPhoto, EventAlbum, NgoPage } from '../types';
import {
  computeSingleAlbumReportSummary,
  formatCurrencyUsd,
  formatEventDemographicsLabel,
  formatEventReachLabel,
  formatReadableDate,
  isProvenOutcomeStatus,
  normalizeFollowUpStatus,
  sanitizeExternalUrl,
} from '../utils/reportLogic';
import { exportSingleAlbumPdf } from '../utils/pdfExport';
import { ResilientPhoto } from './ResilientPhoto';

export type AlbumReportLayoutMode = 'editorial' | 'grid-3' | 'grid-4';

interface AlbumReportViewProps {
  page: NgoPage;
  album: EventAlbum;
  photos: AlbumPhoto[];
  isViewOnly: boolean;
  accessToken: string | null;
  onBack: () => void;
  onOpenPhoto: (album: EventAlbum, photoIndex: number) => void;
  onAddPhotos: (album: EventAlbum) => void;
  onEditAlbum: (album: EventAlbum) => void;
  onCopyAlbumLink?: (album: EventAlbum) => Promise<boolean>;
  onTrackActivity?: (event: {
    action: ActivityAction;
    targetType: ActivityTargetType;
    targetId: string;
    targetTitle: string;
  }) => void;
}

export function AlbumReportView({
  page,
  album,
  photos,
  isViewOnly,
  accessToken,
  onBack,
  onOpenPhoto,
  onAddPhotos,
  onEditAlbum,
  onCopyAlbumLink,
  onTrackActivity,
}: AlbumReportViewProps) {
  const [layoutMode, setLayoutMode] = useState<AlbumReportLayoutMode>('editorial');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyLink = async () => {
    if (!onCopyAlbumLink) return;
    const copied = await onCopyAlbumLink(album);
    if (!copied) return;
    setLinkCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setLinkCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  const summary = useMemo(
    () => computeSingleAlbumReportSummary(album, photos),
    [album, photos]
  );

  const albumPhotos = summary.albumPhotos;
  const leadPhoto = albumPhotos[0] ?? null;
  const secondaryPhotos = albumPhotos.slice(1);

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportSingleAlbumPdf({
        page,
        album,
        albumPhotos,
        dateRangeLabel: summary.dateRangeLabel,
        columns: layoutMode === 'grid-3' || layoutMode === 'grid-4' ? 3 : 2,
        accessToken,
      });
      onTrackActivity?.({
        action: 'download',
        targetType: 'report',
        targetId: album.id,
        targetTitle: `${album.title} (PDF)`,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <section
      aria-label={`Event Report: ${album.title}`}
      className="w-full space-y-5"
    >
      {/* Report Action & Layout Toolbar (hidden when printing) */}
      <div className="no-print glass-card animate-enter rounded-2xl p-4 sm:px-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Albums</span>
          </button>

          <div
            role="group"
            aria-label="Report photo layout"
            className="inline-flex items-center gap-1 p-1 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg"
          >
            <button
              type="button"
              onClick={() => setLayoutMode('editorial')}
              aria-pressed={layoutMode === 'editorial'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === 'editorial'
                  ? 'btn-gradient-navy shadow-xs'
                  : 'text-[var(--color-slate-navy)] hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <Rows2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Editorial</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('grid-3')}
              aria-pressed={layoutMode === 'grid-3'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === 'grid-3'
                  ? 'btn-gradient-navy shadow-xs'
                  : 'text-[var(--color-slate-navy)] hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>3-Column</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('grid-4')}
              aria-pressed={layoutMode === 'grid-4'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                layoutMode === 'grid-4'
                  ? 'btn-gradient-navy shadow-xs'
                  : 'text-[var(--color-slate-navy)] hover:bg-white/70 dark:hover:bg-white/10'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>4-Column</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isViewOnly && (
            <>
              <button
                type="button"
                onClick={() => onAddPhotos(album)}
                className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <span>Add Photos</span>
              </button>
              <button
                type="button"
                onClick={() => onEditAlbum(album)}
                className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>Edit Event</span>
              </button>
            </>
          )}
          {onCopyAlbumLink && (
            <button
              type="button"
              onClick={() => {
                void handleCopyLink();
              }}
              aria-label={`Copy direct link to ${album.title}`}
              title="Copy direct link to this album"
              className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {linkCopied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-700 dark:text-emerald-300">Link Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4 text-[var(--color-teal-mist)]" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onTrackActivity?.({
                action: 'print',
                targetType: 'report',
                targetId: album.id,
                targetTitle: album.title,
              });
              window.print();
            }}
            className="btn-gradient-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print Report</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void handleDownloadPdf();
            }}
            disabled={isExportingPdf}
            className="btn-gradient-navy inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {/* Institutional Event Report Document Sheet */}
      <article
        id="album-report-sheet"
        className="glass-card-strong animate-enter rounded-2xl p-6 sm:p-10 lg:p-12 print:bg-white print:border-none print:p-0 print:rounded-none"
      >
        {/* Document Masthead */}
        <header className="border-b-2 border-[var(--color-slate-navy)] pb-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-widest uppercase text-[var(--color-muted-crimson)]">
                {page.name} · Event Field Report · {album.program}
              </p>
              <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[var(--color-slate-navy-ink)] leading-tight text-balance">
                {album.title}
              </h1>
            </div>

            {page.logoUrl && (
              <div className="w-14 h-14 rounded-lg overflow-hidden border border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)] shrink-0 hidden sm:block">
                <ResilientPhoto
                  src={page.logoUrl}
                  alt={`${page.name} logo`}
                  accessToken={accessToken}
                  fallbackTitle={page.name}
                  className="w-full h-full object-cover object-center"
                  disableWatermark
                  maxPreviewWidth={320}
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[var(--color-slate-navy-muted)]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
              {summary.dateRangeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
              {album.place}
            </span>
            {(album.beneficiariesCount > 0 || (album.returningParticipants ?? 0) > 0) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums font-medium text-[var(--color-slate-navy)]">
                  <Users className="w-3.5 h-3.5 text-[var(--color-muted-crimson)] shrink-0" aria-hidden="true" />
                  {formatEventReachLabel(album)}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${
                isProvenOutcomeStatus(album.followUpStatus)
                  ? 'text-emerald-800 dark:text-emerald-300'
                  : normalizeFollowUpStatus(album.followUpStatus) === 'Early Change Seen'
                    ? 'text-amber-800 dark:text-amber-300'
                    : 'text-[var(--color-slate-navy)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-xs ${
                  isProvenOutcomeStatus(album.followUpStatus)
                    ? 'bg-emerald-500'
                    : normalizeFollowUpStatus(album.followUpStatus) === 'Early Change Seen'
                      ? 'bg-amber-500'
                      : 'bg-[var(--color-slate-navy-muted)]'
                }`}
                aria-hidden="true"
              />
              {normalizeFollowUpStatus(album.followUpStatus)}
            </span>
            {album.driveFolderId && !isViewOnly && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={`https://drive.google.com/drive/folders/${album.driveFolderId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print inline-flex items-center gap-1 font-semibold text-[var(--color-slate-navy)] hover:underline"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                  <span>Open Drive Folder</span>
                </a>
              </>
            )}
          </div>
        </header>

        {/* 4-Column Event Snapshot Metrics */}
        <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4">
          <div className="p-4 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
            <p className="text-xs font-semibold text-[var(--color-slate-navy)]">Event Date</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
              {formatReadableDate(album.eventDate)}
            </p>
          </div>
          <div className="p-4 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
            <p className="text-xs font-semibold text-[var(--color-slate-navy)]">Project Program</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[var(--color-slate-navy-ink)] truncate">
              {album.program}
            </p>
          </div>
          <div className="p-4 bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg">
            <p className="text-xs font-semibold text-[var(--color-muted-crimson-dark)]">New / Unique Reached</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
              {album.beneficiariesCount.toLocaleString()}
            </p>
            {(album.returningParticipants ?? 0) > 0 && (
              <p className="mt-0.5 text-[11px] text-[var(--color-muted-crimson-dark)] tabular-nums">
                +{album.returningParticipants!.toLocaleString()} returning (
                {(album.beneficiariesCount + album.returningParticipants!).toLocaleString()} total)
              </p>
            )}
          </div>
          <div className="p-4 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
            <p className="text-xs font-semibold text-[var(--color-slate-navy)]">Field Photographs</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
              {albumPhotos.length}
            </p>
          </div>
        </div>

        {(formatEventDemographicsLabel(album) ||
          (album.amountSpentUsd ?? 0) > 0 ||
          album.donorSource?.trim()) && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5 print:grid-cols-2">
            {formatEventDemographicsLabel(album) && (
              <div className="glass-subcard rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-slate-navy)]">
                  Gender, Age &amp; Inclusion Disaggregation
                </p>
                <p className="mt-1 text-xs sm:text-[13px] font-medium text-[var(--color-slate-navy-ink)] tabular-nums">
                  {formatEventDemographicsLabel(album)}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)]">
                  Children, Youth &amp; PwD counts may overlap with Female / Male totals.
                </p>
              </div>
            )}
            {((album.amountSpentUsd ?? 0) > 0 || album.donorSource?.trim()) && (
              <div className="glass-subcard rounded-xl px-4 py-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-slate-navy)]">
                  Event Expenditure &amp; Funding Source
                </p>
                <p className="mt-1 text-xs sm:text-[13px] font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                  {(album.amountSpentUsd ?? 0) > 0
                    ? `Field Spend: ${formatCurrencyUsd(album.amountSpentUsd ?? 0)}`
                    : 'Expenditure not recorded'}
                </p>
                {album.donorSource?.trim() && (
                  <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)]">
                    Grant / Donor: {album.donorSource.trim()}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Full Un-truncated Field Narrative & Outcome Observed */}
        <div className="mt-7 pb-7 border-b border-[var(--color-ivory-border)] space-y-6">
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--color-slate-navy)]">
              Field Activity Summary
            </h2>
            <p className="mt-2.5 text-[15px] sm:text-base leading-relaxed text-[var(--color-slate-navy-ink)]/90 max-w-4xl whitespace-pre-line">
              {album.description}
            </p>
            {summary.locations.length > 1 && (
              <p className="mt-3 text-xs text-[var(--color-slate-navy-muted)]">
                <span className="font-semibold text-[var(--color-slate-navy)]">Sites documented:</span>{' '}
                {summary.locations.join(' · ')}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]/75 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[var(--color-slate-navy)]">
                Outcome / Change Observed
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                  isProvenOutcomeStatus(album.followUpStatus)
                    ? 'text-emerald-800 dark:text-emerald-300'
                    : normalizeFollowUpStatus(album.followUpStatus) === 'Early Change Seen'
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-[var(--color-slate-navy-muted)]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-xs ${
                    isProvenOutcomeStatus(album.followUpStatus)
                      ? 'bg-emerald-500'
                      : normalizeFollowUpStatus(album.followUpStatus) === 'Early Change Seen'
                        ? 'bg-amber-500'
                        : 'bg-[var(--color-slate-navy-muted)]'
                  }`}
                  aria-hidden="true"
                />
                {normalizeFollowUpStatus(album.followUpStatus)}
              </span>
            </div>
            {album.outcomeObserved?.trim() ? (
              <p className="mt-2 text-sm sm:text-[15px] leading-relaxed text-[var(--color-slate-navy-ink)] whitespace-pre-line max-w-4xl">
                {album.outcomeObserved}
              </p>
            ) : (
              <p className="mt-2 text-xs sm:text-sm text-[var(--color-slate-navy-muted)]">
                Field activity completed — awaiting post-event community follow-up note to verify longer-term change.
              </p>
            )}
          </div>
        </div>

        {/* Photographic Documentation Plates */}
        <div className="mt-8">
          <div className="flex items-center justify-between gap-4 mb-5 print-keep-with-next">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy)]">
                Photographic Documentation
              </h2>
              <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5 tabular-nums">
                {albumPhotos.length} {albumPhotos.length === 1 ? 'plate' : 'plates'} · Click any
                photograph to inspect or edit details
              </p>
            </div>
          </div>

          {albumPhotos.length === 0 ? (
            <div className="p-10 bg-[var(--color-ivory-soft)] border border-dashed border-[var(--color-forest-border)] rounded-xl text-center">
              <p className="text-sm text-[var(--color-slate-navy-muted)]">
                No field photographs have been added to this event report yet.
              </p>
              {!isViewOnly && (
                <button
                  type="button"
                  onClick={() => onAddPhotos(album)}
                  className="btn-gradient-primary mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Upload Event Photos</span>
                </button>
              )}
            </div>
          ) : layoutMode === 'editorial' && leadPhoto ? (
            <div className="space-y-7">
              {/* Featured Lead Plate (Fig. 01) — compact comfortable frame */}
              <figure className="grid grid-cols-1 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)] gap-6 items-start pb-7 border-b border-[var(--color-ivory-border)] print-avoid-break">
                <button
                  type="button"
                  onClick={() => onOpenPhoto(album, 0)}
                  aria-label={`Inspect Figure 01: ${leadPhoto.caption || leadPhoto.fileName}`}
                  className="group relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] print-photo-frame text-left focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
                >
                  <ResilientPhoto
                    src={leadPhoto.localPreviewUrl || leadPhoto.imageUrl}
                    alt={leadPhoto.caption || album.title}
                    driveFileId={leadPhoto.driveFileId}
                    accessToken={accessToken}
                    fallbackTitle={leadPhoto.fileName}
                    className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.015] transition-transform duration-200"
                  />
                </button>

                <figcaption className="flex flex-col justify-between h-full py-0.5">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-muted-crimson)] tabular-nums">
                      Fig. 01 · Lead Field Plate
                    </p>
                    <p className="mt-2 font-serif text-base sm:text-lg leading-relaxed text-[var(--color-slate-navy-ink)]">
                      {leadPhoto.caption || 'Field activity documentation photograph.'}
                    </p>

                    <dl className="mt-4 pt-3.5 border-t border-[var(--color-ivory-border)] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-[var(--color-slate-navy-muted)] font-medium">Date Recorded</dt>
                        <dd className="text-[var(--color-slate-navy)] font-medium tabular-nums">
                          {formatReadableDate(leadPhoto.takenDate || album.eventDate)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-[var(--color-slate-navy-muted)] font-medium">Location</dt>
                        <dd className="text-[var(--color-slate-navy)] font-medium text-right">
                          {leadPhoto.place || album.place}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-[var(--color-slate-navy-muted)] font-medium">Archive File</dt>
                        <dd className="text-[var(--color-slate-navy-muted)] font-mono truncate max-w-[220px]">
                          {leadPhoto.fileName}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="no-print mt-4 pt-3.5 border-t border-[var(--color-ivory-border)] flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(album, 0)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors"
                    >
                      Inspect Full Photo
                    </button>
                    {sanitizeExternalUrl(leadPhoto.driveWebViewLink) && (
                      <a
                        href={sanitizeExternalUrl(leadPhoto.driveWebViewLink)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-slate-navy)] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>View in Drive</span>
                      </a>
                    )}
                  </div>
                </figcaption>
              </figure>

              {/* Secondary Numbered Plates (Fig. 02+) */}
              {secondaryPhotos.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-5 print-photo-grid">
                  {secondaryPhotos.map((photo, idx) => {
                    const figNum = idx + 2;
                    return (
                      <figure key={photo.id} className="print-avoid-break">
                        <button
                          type="button"
                          onClick={() => onOpenPhoto(album, figNum - 1)}
                          aria-label={`Inspect Figure ${String(figNum).padStart(2, '0')}: ${photo.caption || photo.fileName}`}
                          className="group relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] print-photo-frame block focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
                        >
                          <ResilientPhoto
                            src={photo.localPreviewUrl || photo.imageUrl}
                            alt={photo.caption || album.title}
                            driveFileId={photo.driveFileId}
                            accessToken={accessToken}
                            fallbackTitle={photo.fileName}
                            className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.015] transition-transform duration-200"
                          />
                        </button>
                        <figcaption className="mt-2.5 space-y-1">
                          <p className="text-xs sm:text-[13px] font-serif italic text-[var(--color-slate-navy-ink)] leading-snug">
                            <span className="not-italic font-sans font-bold text-[var(--color-muted-crimson)] tabular-nums">
                              Fig. {String(figNum).padStart(2, '0')}
                            </span>{' '}
                            — {photo.caption || `${photo.place || album.place}`}
                          </p>
                          <p className="text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                            {formatReadableDate(photo.takenDate || album.eventDate)} ·{' '}
                            {photo.place || album.place}
                          </p>
                        </figcaption>
                      </figure>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* Uniform 3-Column or 4-Column Full-Width Report Contact-Sheet Grid */
            <div
              className={`grid grid-cols-1 gap-5 print-photo-grid ${
                layoutMode === 'grid-4'
                  ? 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                  : 'sm:grid-cols-2 lg:grid-cols-3 gap-6'
              }`}
            >
              {albumPhotos.map((photo, idx) => {
                const figNum = idx + 1;
                return (
                  <figure key={photo.id} className="print-avoid-break">
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(album, idx)}
                      aria-label={`Inspect Figure ${String(figNum).padStart(2, '0')}: ${photo.caption || photo.fileName}`}
                      className="group relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] print-photo-frame block focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
                    >
                      <ResilientPhoto
                        src={photo.localPreviewUrl || photo.imageUrl}
                        alt={photo.caption || album.title}
                        driveFileId={photo.driveFileId}
                        accessToken={accessToken}
                        fallbackTitle={photo.fileName}
                        className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.015] transition-transform duration-200"
                      />
                    </button>
                    <figcaption className="mt-2 space-y-0.5">
                      <p className="text-xs font-serif italic text-[var(--color-slate-navy-ink)] leading-snug line-clamp-2">
                        <span className="not-italic font-sans font-bold text-[var(--color-muted-crimson)] tabular-nums">
                          Fig. {String(figNum).padStart(2, '0')}
                        </span>{' '}
                        — {photo.caption || `${photo.place || album.place}`}
                      </p>
                      <p className="text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums truncate">
                        {formatReadableDate(photo.takenDate || album.eventDate)} ·{' '}
                        {photo.place || album.place}
                      </p>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          )}
        </div>
      </article>
    </section>
  );
}
