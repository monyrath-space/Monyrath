import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, ImagePlus, MapPin, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import type { AlbumPhoto, EventAlbum } from '../types';
import { formatReadableDate } from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface AllPhotosGridProps {
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  isViewOnly: boolean;
  accessToken: string | null;
  yearFilter?: string;
  programFilter?: string;
  availableYears?: string[];
  projectNames?: string[];
  onChangeYear?: (year: string) => void;
  onChangeProgram?: (program: string) => void;
  onOpenAnnualReport?: () => void;
  onOpenPhoto: (album: EventAlbum, photoIndexInAlbum: number) => void;
  onOpenUpload: (albumId?: string | null) => void;
  onReplacePhotoFile: (photo: AlbumPhoto, file: File) => Promise<void>;
  onRequestDeletePhoto: (photo: AlbumPhoto) => void;
}

export function AllPhotosGrid({
  albums,
  photos,
  isViewOnly,
  accessToken,
  yearFilter = 'all',
  programFilter = 'all',
  availableYears = [],
  projectNames = [],
  onChangeYear,
  onChangeProgram,
  onOpenAnnualReport,
  onOpenPhoto,
  onOpenUpload,
  onReplacePhotoFile,
  onRequestDeletePhoto,
}: AllPhotosGridProps) {
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('all');
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState<number>(40);

  useEffect(() => {
    setVisibleLimit(40);
  }, [selectedAlbumId, albums.length]);

  useEffect(() => {
    if (selectedAlbumId !== 'all' && !albums.some((a) => a.id === selectedAlbumId)) {
      setSelectedAlbumId('all');
    }
  }, [albums, selectedAlbumId]);

  const albumMap = useMemo(() => new Map(albums.map((a) => [a.id, a])), [albums]);

  const photosByAlbumId = useMemo(() => {
    const map = new Map<string, AlbumPhoto[]>();
    for (const p of photos) {
      const list = map.get(p.albumId);
      if (list) list.push(p);
      else map.set(p.albumId, [p]);
    }
    return map;
  }, [photos]);

  const visiblePhotos = useMemo(
    () =>
      photos.filter((p) => {
        if (!albumMap.has(p.albumId)) return false;
        if (selectedAlbumId !== 'all' && p.albumId !== selectedAlbumId) return false;
        return true;
      }),
    [photos, albumMap, selectedAlbumId]
  );

  const displayedPhotos = visiblePhotos.slice(0, visibleLimit);

  const handleReplace = async (photo: AlbumPhoto, files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setReplacingPhotoId(photo.id);
    try {
      await onReplacePhotoFile(photo, file);
    } finally {
      setReplacingPhotoId(null);
    }
  };

  return (
    <section className="space-y-5">
      <div className="glass-card animate-enter rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[var(--color-slate-navy)]">
              Field Photography Archive
            </h2>
            <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5 tabular-nums">
              Showing {visiblePhotos.length} {visiblePhotos.length === 1 ? 'photograph' : 'photographs'} across{' '}
              {selectedAlbumId === 'all' ? `${albums.length} event ${albums.length === 1 ? 'album' : 'albums'}` : '1 selected event'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2">
              <label htmlFor="photos-album-filter" className="text-xs font-semibold text-[var(--color-slate-navy)] shrink-0">
                Event:
              </label>
              <select
                id="photos-album-filter"
                value={selectedAlbumId}
                onChange={(e) => setSelectedAlbumId(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)] max-w-[240px]"
              >
                <option value="all">All Event Albums ({albums.length})</option>
                {albums.map((alb) => (
                  <option key={alb.id} value={alb.id}>
                    {alb.eventDate} — {alb.title}
                  </option>
                ))}
              </select>
            </div>

            {onOpenAnnualReport && (
              <button
                type="button"
                onClick={onOpenAnnualReport}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap"
              >
                <span>Annual Report</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            {!isViewOnly && (
              <button
                type="button"
                onClick={() => onOpenUpload(selectedAlbumId === 'all' ? albums[0]?.id ?? null : selectedAlbumId)}
                className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
                <span>Add Photos</span>
              </button>
            )}
          </div>
        </div>

        {(onChangeYear || onChangeProgram) && (
          <div className="pt-2.5 border-t border-[var(--color-ivory-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2.5">
              {onChangeYear && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="photos-year-filter" className="font-semibold text-[var(--color-slate-navy)]">
                    Year:
                  </label>
                  <select
                    id="photos-year-filter"
                    value={yearFilter}
                    onChange={(e) => onChangeYear(e.target.value)}
                    className="px-2.5 py-1 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                  >
                    <option value="all">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {onChangeProgram && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="photos-program-filter" className="font-semibold text-[var(--color-slate-navy)]">
                    Project:
                  </label>
                  <select
                    id="photos-program-filter"
                    value={programFilter}
                    onChange={(e) => onChangeProgram(e.target.value)}
                    className="px-2.5 py-1 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                  >
                    <option value="all">All Projects</option>
                    {projectNames.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(yearFilter !== 'all' || programFilter !== 'all' || selectedAlbumId !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeYear?.('all');
                    onChangeProgram?.('all');
                    setSelectedAlbumId('all');
                  }}
                  className="text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                >
                  Reset Filters
                </button>
              )}
            </div>

            <span className="text-[11px] text-[var(--color-slate-navy-muted)]">
              Matches active Event Albums &amp; Annual Summary scope
            </span>
          </div>
        )}
      </div>

      {visiblePhotos.length === 0 ? (
        <div className="glass-card animate-enter rounded-2xl p-12 text-center">
          <p className="text-sm text-[var(--color-slate-navy-muted)]">
            No photographs match the selected event filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4 sm:gap-5 items-stretch">
          {displayedPhotos.map((photo) => {
            const album = albumMap.get(photo.albumId)!;
            const albumPhotos = photosByAlbumId.get(album.id) ?? [];
            const idxInAlbum = Math.max(
              0,
              albumPhotos.findIndex((p) => p.id === photo.id)
            );
            const isBusy = replacingPhotoId === photo.id;

            return (
              <div
                key={photo.id}
                className="glass-card card-lift animate-enter rounded-2xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenPhoto(album, idxInAlbum)}
                  className="group text-left flex-1 focus-visible:outline-2 focus-visible:outline-[var(--color-teal-mist)] cursor-pointer"
                >
                  <div className="relative aspect-[4/3] w-full bg-[var(--color-forest-soft)] overflow-hidden">
                    <ResilientPhoto
                      src={photo.localPreviewUrl || photo.imageUrl}
                      alt={photo.caption || album.title}
                      driveFileId={photo.driveFileId}
                      accessToken={accessToken}
                      fallbackTitle={photo.fileName}
                      className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.045] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#16293d]/55 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="p-3.5">
                    <p className="text-sm font-medium text-[var(--color-slate-navy-ink)] line-clamp-2 group-hover:text-[var(--color-slate-navy)]">
                      {photo.caption || album.title}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--color-slate-navy-muted)]">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3 h-3 text-[var(--color-teal-mist)]" aria-hidden="true" />
                        {formatReadableDate(photo.takenDate || album.eventDate)}
                      </span>
                      <span aria-hidden="true" className="text-[var(--color-amber-warm)]">·</span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                        <MapPin className="w-3 h-3 text-[var(--color-rose-tint)] shrink-0" aria-hidden="true" />
                        {photo.place || album.place}
                      </span>
                    </div>
                  </div>
                </button>

                {!isViewOnly && (
                  <div className="px-3.5 py-2.5 bg-white/55 backdrop-blur-md border-t border-white/75 flex items-center justify-between gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => onOpenPhoto(album, idxInAlbum)}
                      className="inline-flex items-center gap-1 font-semibold text-[var(--color-slate-navy)] hover:underline"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Edit Caption</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <label
                        className={`inline-flex items-center gap-1 font-semibold text-[var(--color-muted-crimson)] hover:underline cursor-pointer ${
                          isBusy ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{isBusy ? 'Replacing...' : 'Replace'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => {
                            void handleReplace(photo, e.target.files);
                            e.target.value = '';
                          }}
                          className="sr-only"
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => onRequestDeletePhoto(photo)}
                        aria-label={`Delete ${photo.fileName}`}
                        className="p-1 text-[var(--color-slate-navy-muted)] hover:text-red-700 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {visiblePhotos.length > visibleLimit && (
        <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-[var(--color-slate-navy-muted)] tabular-nums">
            Showing {displayedPhotos.length} of {visiblePhotos.length} photos
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVisibleLimit((prev) => prev + 40)}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] transition-colors"
            >
              Load More Photos ({Math.min(40, visiblePhotos.length - visibleLimit)})
            </button>
            <button
              type="button"
              onClick={() => setVisibleLimit(visiblePhotos.length)}
              className="px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors"
            >
              Show All
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
