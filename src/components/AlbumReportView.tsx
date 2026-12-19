import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Download,
  ExternalLink,
  FolderOpen,
  ImagePlus,
  LayoutGrid,
  MapPin,
  Pencil,
  Printer,
  Rows2,
  Users,
} from 'lucide-react';
import type { ActivityAction, ActivityTargetType, AlbumPhoto, EventAlbum, NgoPage } from '../types';
import {
  computeSingleAlbumReportSummary,
  formatEventReachLabel,
  formatReadableDate,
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
  onTrackActivity,
}: AlbumReportViewProps) {
  const [layoutMode, setLayoutMode] = useState<AlbumReportLayoutMode>('editorial');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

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
      <div className="no-print bg-white border border-[#DCE4EC] rounded-xl p-4 sm:px-5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Albums</span>
          </button>

          <div
            role="group"
            aria-label="Report photo layout"
            className="inline-flex items-center gap-1 p-1 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg"
          >
            <button
              type="button"
              onClick={() => setLayoutMode('editorial')}
              aria-pressed={layoutMode === 'editorial'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layoutMode === 'editorial'
                  ? 'bg-[#163A59] text-white shadow-xs'
                  : 'text-[#163A59] hover:bg-white/70'
              }`}
            >
              <Rows2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Editorial</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('grid-3')}
              aria-pressed={layoutMode === 'grid-3'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layoutMode === 'grid-3'
                  ? 'bg-[#163A59] text-white shadow-xs'
                  : 'text-[#163A59] hover:bg-white/70'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>3-Column</span>
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('grid-4')}
              aria-pressed={layoutMode === 'grid-4'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                layoutMode === 'grid-4'
                  ? 'bg-[#163A59] text-white shadow-xs'
                  : 'text-[#163A59] hover:bg-white/70'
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
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors whitespace-nowrap shrink-0"
              >
                <ImagePlus className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                <span>Add Photos</span>
              </button>
              <button
                type="button"
                onClick={() => onEditAlbum(album)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
                <span>Edit Event</span>
              </button>
            </>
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#964206] transition-colors whitespace-nowrap shrink-0"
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
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#163A59] rounded-lg hover:bg-[#0F2B44] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
        </div>
      </div>

      {/* Institutional Event Report Document Sheet */}
      <article
        id="album-report-sheet"
        className="bg-white border border-[#DCE4EC] rounded-xl p-6 sm:p-10 lg:p-12 print:border-none print:p-0 print:rounded-none"
      >
        {/* Document Masthead */}
        <header className="border-b-2 border-[#163A59] pb-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-widest uppercase text-[#B45309]">
                {page.name} · Event Field Report · {album.program}
              </p>
              <h1 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#122334] leading-tight text-balance">
                {album.title}
              </h1>
            </div>

            {page.logoUrl && (
              <div className="w-14 h-14 rounded-lg overflow-hidden border border-[#C9D8E6] bg-[#F2F6FA] shrink-0 hidden sm:block">
                <ResilientPhoto
                  src={page.logoUrl}
                  alt={`${page.name} logo`}
                  accessToken={accessToken}
                  fallbackTitle={page.name}
                  className="w-full h-full object-cover object-center"
                />
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm text-[#4B5E71]">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Calendar className="w-3.5 h-3.5 text-[#163A59] shrink-0" aria-hidden="true" />
              {summary.dateRangeLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#163A59] shrink-0" aria-hidden="true" />
              {album.place}
            </span>
            {(album.beneficiariesCount > 0 || (album.returningParticipants ?? 0) > 0) && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 tabular-nums font-medium text-[#163A59]">
                  <Users className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
                  {formatEventReachLabel(album)}
                </span>
              </>
            )}
            {album.driveFolderId && !isViewOnly && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href={`https://drive.google.com/drive/folders/${album.driveFolderId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-print inline-flex items-center gap-1 font-semibold text-[#163A59] hover:underline"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                  <span>Open Drive Folder</span>
                </a>
              </>
            )}
          </div>
        </header>

        {/* 4-Column Event Snapshot Metrics */}
        <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4">
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg">
            <p className="text-xs font-semibold text-[#163A59]">Event Date</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[#122334] tabular-nums">
              {formatReadableDate(album.eventDate)}
            </p>
          </div>
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg">
            <p className="text-xs font-semibold text-[#163A59]">Project Program</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[#122334] truncate">
              {album.program}
            </p>
          </div>
          <div className="p-4 bg-[#FEF4E6] border border-[#F4CFA3] rounded-lg">
            <p className="text-xs font-semibold text-[#8E3D05]">New / Unique Reached</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[#122334] tabular-nums">
              {album.beneficiariesCount.toLocaleString()}
            </p>
            {(album.returningParticipants ?? 0) > 0 && (
              <p className="mt-0.5 text-[11px] text-[#8E3D05] tabular-nums">
                +{album.returningParticipants!.toLocaleString()} returning (
                {(album.beneficiariesCount + album.returningParticipants!).toLocaleString()} total)
              </p>
            )}
          </div>
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg">
            <p className="text-xs font-semibold text-[#163A59]">Field Photographs</p>
            <p className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[#122334] tabular-nums">
              {albumPhotos.length}
            </p>
          </div>
        </div>

        {/* Full Un-truncated Field Narrative */}
        <div className="mt-7 pb-7 border-b border-[#DCE4EC]">
          <h2 className="text-xs font-bold uppercase tracking-widest text-[#163A59]">
            Field Activity Summary
          </h2>
          <p className="mt-2.5 text-[15px] sm:text-base leading-relaxed text-[#122334]/90 max-w-4xl whitespace-pre-line">
            {album.description}
          </p>
          {summary.locations.length > 1 && (
            <p className="mt-3 text-xs text-[#4B5E71]">
              <span className="font-semibold text-[#163A59]">Sites documented:</span>{' '}
              {summary.locations.join(' · ')}
            </p>
          )}
        </div>

        {/* Photographic Documentation Plates */}
        <div className="mt-8">
          <div className="flex items-center justify-between gap-4 mb-5 print-keep-with-next">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-semibold text-[#163A59]">
                Photographic Documentation
              </h2>
              <p className="text-xs text-[#4B5E71] mt-0.5 tabular-nums">
                {albumPhotos.length} {albumPhotos.length === 1 ? 'plate' : 'plates'} · Click any
                photograph to inspect or edit details
              </p>
            </div>
          </div>

          {albumPhotos.length === 0 ? (
            <div className="p-10 bg-[#F2F6FA] border border-dashed border-[#C9D8E6] rounded-xl text-center">
              <p className="text-sm text-[#4B5E71]">
                No field photographs have been added to this event report yet.
              </p>
              {!isViewOnly && (
                <button
                  type="button"
                  onClick={() => onAddPhotos(album)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#964206]"
                >
                  <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Upload Event Photos</span>
                </button>
              )}
            </div>
          ) : layoutMode === 'editorial' && leadPhoto ? (
            <div className="space-y-7">
              {/* Featured Lead Plate (Fig. 01) — compact comfortable frame */}
              <figure className="grid grid-cols-1 md:grid-cols-[340px_minmax(0,1fr)] lg:grid-cols-[380px_minmax(0,1fr)] gap-6 items-start pb-7 border-b border-[#DCE4EC] print-avoid-break">
                <button
                  type="button"
                  onClick={() => onOpenPhoto(album, 0)}
                  aria-label={`Inspect Figure 01: ${leadPhoto.caption || leadPhoto.fileName}`}
                  className="group relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#C9D8E6] bg-[#E9F0F6] print-photo-frame text-left focus-visible:outline-2 focus-visible:outline-[#B45309]"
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
                    <p className="text-xs font-bold uppercase tracking-widest text-[#B45309] tabular-nums">
                      Fig. 01 · Lead Field Plate
                    </p>
                    <p className="mt-2 font-serif text-base sm:text-lg leading-relaxed text-[#122334]">
                      {leadPhoto.caption || 'Field activity documentation photograph.'}
                    </p>

                    <dl className="mt-4 pt-3.5 border-t border-[#DCE4EC] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-[#4B5E71] font-medium">Date Recorded</dt>
                        <dd className="text-[#163A59] font-medium tabular-nums">
                          {formatReadableDate(leadPhoto.takenDate || album.eventDate)}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-[#4B5E71] font-medium">Location</dt>
                        <dd className="text-[#163A59] font-medium text-right">
                          {leadPhoto.place || album.place}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <dt className="text-[#4B5E71] font-medium">Archive File</dt>
                        <dd className="text-[#4B5E71] font-mono truncate max-w-[220px]">
                          {leadPhoto.fileName}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="no-print mt-4 pt-3.5 border-t border-[#DCE4EC] flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(album, 0)}
                      className="px-3.5 py-1.5 text-xs font-semibold text-[#8E3D05] bg-[#FEF4E6] border border-[#F4CFA3] rounded-lg hover:bg-[#FDE9CE] transition-colors"
                    >
                      Inspect Full Photo
                    </button>
                    {leadPhoto.driveWebViewLink && (
                      <a
                        href={leadPhoto.driveWebViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#163A59] hover:underline"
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
                          className="group relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#C9D8E6] bg-[#E9F0F6] print-photo-frame block focus-visible:outline-2 focus-visible:outline-[#B45309]"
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
                          <p className="text-xs sm:text-[13px] font-serif italic text-[#122334] leading-snug">
                            <span className="not-italic font-sans font-bold text-[#B45309] tabular-nums">
                              Fig. {String(figNum).padStart(2, '0')}
                            </span>{' '}
                            — {photo.caption || `${photo.place || album.place}`}
                          </p>
                          <p className="text-[11px] text-[#4B5E71] tabular-nums">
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
                      className="group relative aspect-[4/3] w-full overflow-hidden rounded-lg border border-[#C9D8E6] bg-[#E9F0F6] print-photo-frame block focus-visible:outline-2 focus-visible:outline-[#B45309]"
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
                      <p className="text-xs font-serif italic text-[#122334] leading-snug line-clamp-2">
                        <span className="not-italic font-sans font-bold text-[#B45309] tabular-nums">
                          Fig. {String(figNum).padStart(2, '0')}
                        </span>{' '}
                        — {photo.caption || `${photo.place || album.place}`}
                      </p>
                      <p className="text-[11px] text-[#4B5E71] tabular-nums truncate">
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
