import { useMemo, useState } from 'react';
import { Calendar, FolderKanban, Image as ImageIcon, RotateCcw, Trash2, X } from 'lucide-react';
import type { TrashItem, TrashItemKind } from '../types';
import { formatReadableDate } from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface TrashModalProps {
  isOpen: boolean;
  items: TrashItem[];
  accessToken: string | null;
  busyTrashId: string | null;
  isBulkBusy: boolean;
  onClose: () => void;
  onRestore: (item: TrashItem) => void;
  onRestoreAll: () => void;
  onPermanentDelete: (item: TrashItem) => void;
  onEmptyTrash: () => void;
}

type TrashFilter = 'all' | TrashItemKind;

function formatDeletedTimestamp(iso: string): string {
  if (!iso) return 'Recently deleted';
  const datePart = iso.slice(0, 10);
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return formatReadableDate(datePart);
  return parsed.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function getKindLabel(kind: TrashItemKind): string {
  if (kind === 'album') return 'Event Album';
  if (kind === 'photo') return 'Photo';
  return 'NGO Project';
}

export function TrashModal({
  isOpen,
  items,
  accessToken,
  busyTrashId,
  isBulkBusy,
  onClose,
  onRestore,
  onRestoreAll,
  onPermanentDelete,
  onEmptyTrash,
}: TrashModalProps) {
  const [filter, setFilter] = useState<TrashFilter>('all');

  const counts = useMemo(() => {
    let albums = 0;
    let photos = 0;
    let projects = 0;
    for (const item of items) {
      if (item.kind === 'album') albums += 1;
      else if (item.kind === 'photo') photos += 1;
      else projects += 1;
    }
    return { all: items.length, album: albums, photo: photos, project: projects };
  }, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((item) => item.kind === filter);
  }, [items, filter]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trash-modal-title"
      className="no-print fixed inset-0 z-50 bg-[var(--color-slate-navy-deep)]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[var(--color-forest-border)] rounded-xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-[var(--color-slate-navy)] text-white px-6 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2
              id="trash-modal-title"
              className="font-serif text-xl font-semibold text-white tracking-tight"
            >
              Recently Deleted (Trash)
            </h2>
            <p className="mt-0.5 text-xs text-white/80">
              Deleted event albums, photos, and projects are held here so you can restore them anytime.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Trash"
            className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Filter & Bulk Action Strip */}
        <div className="px-6 py-3.5 bg-[var(--color-ivory-soft)] border-b border-[var(--color-ivory-border)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[var(--color-forest-soft)] rounded-lg">
            {(
              [
                { key: 'all', label: `All (${counts.all})` },
                { key: 'album', label: `Albums (${counts.album})` },
                { key: 'photo', label: `Photos (${counts.photo})` },
                { key: 'project', label: `Projects (${counts.project})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  filter === tab.key
                    ? 'bg-white text-[var(--color-slate-navy)] shadow-xs'
                    : 'text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {items.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isBulkBusy || busyTrashId !== null}
                onClick={onRestoreAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isBulkBusy ? 'Working...' : 'Restore All'}</span>
              </button>
              <button
                type="button"
                disabled={isBulkBusy || busyTrashId !== null}
                onClick={onEmptyTrash}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Empty Trash</span>
              </button>
            </div>
          )}
        </div>

        {/* Content List */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
          {filteredItems.length === 0 ? (
            <div className="py-10 px-6 text-center border border-[var(--color-ivory-border)] rounded-xl bg-[var(--color-ivory-soft)]">
              <Trash2 className="w-7 h-7 text-[var(--color-slate-navy-muted)] mx-auto mb-2.5" aria-hidden="true" />
              <p className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                {items.length === 0
                  ? 'Trash is empty'
                  : 'No deleted items in this category'}
              </p>
              <p className="mt-1.5 text-sm text-[var(--color-slate-navy-muted)] max-w-xl mx-auto leading-relaxed">
                Any event album, photo, or NGO project you delete from now on appears here first—with linked Google Drive files moved to Google Drive Trash rather than erased permanently.
              </p>
              <div className="mt-5 pt-4 border-t border-[var(--color-ivory-border)] text-xs text-[var(--color-slate-navy-muted)] max-w-xl mx-auto leading-relaxed text-left">
                <p className="font-semibold text-[var(--color-slate-navy)]">
                  Need to recover an item deleted earlier?
                </p>
                <p className="mt-1">
                  If your archive was linked to Google Sheets, open your spreadsheet and choose{' '}
                  <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                    File → Version history → See version history
                  </span>{' '}
                  to restore an earlier snapshot, then click{' '}
                  <span className="font-semibold text-[var(--color-slate-navy-ink)]">Pull from Sheet</span> in{' '}
                  <span className="font-semibold text-[var(--color-slate-navy-ink)]">Sheet &amp; Data</span>. For starter sample data, use{' '}
                  <span className="font-semibold text-[var(--color-slate-navy-ink)]">Import Sample Albums</span>.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-ivory-border)] border border-[var(--color-ivory-border)] rounded-xl overflow-hidden bg-white">
              {filteredItems.map((item) => {
                const isBusy = busyTrashId === item.id || isBulkBusy;
                const thumbUrl =
                  item.kind === 'photo'
                    ? item.photo?.imageUrl
                    : item.kind === 'album'
                    ? item.album?.coverPhotoUrl || item.photos?.[0]?.imageUrl
                    : '';
                const childCount = item.kind === 'album' ? item.photos?.length ?? 0 : 0;

                return (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--color-ivory-soft)] transition-colors"
                  >
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                      <div className="w-16 h-12 rounded-lg bg-[var(--color-forest-soft)] border border-[var(--color-ivory-border)] overflow-hidden flex items-center justify-center shrink-0">
                        {thumbUrl ? (
                          <ResilientPhoto
                            src={thumbUrl}
                            alt={item.title}
                            accessToken={accessToken}
                            className="w-full h-full object-cover"
                            fallbackTitle={item.title}
                          />
                        ) : item.kind === 'album' ? (
                          <Calendar className="w-5 h-5 text-[var(--color-slate-navy)]" aria-hidden="true" />
                        ) : item.kind === 'photo' ? (
                          <ImageIcon className="w-5 h-5 text-[var(--color-slate-navy)]" aria-hidden="true" />
                        ) : (
                          <FolderKanban className="w-5 h-5 text-[var(--color-slate-navy)]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--color-slate-navy-muted)] tabular-nums">
                          <span className="font-semibold text-[var(--color-muted-crimson)]">
                            {getKindLabel(item.kind)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Deleted {formatDeletedTimestamp(item.deletedAt)}</span>
                          {item.kind === 'album' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {childCount} {childCount === 1 ? 'photo' : 'photos'} included
                              </span>
                            </>
                          )}
                        </div>
                        <p className="mt-0.5 text-sm font-semibold text-[var(--color-slate-navy-ink)] truncate">
                          {item.title}
                        </p>
                        {item.subtitle && (
                          <p className="text-xs text-[var(--color-slate-navy-muted)] truncate">{item.subtitle}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 sm:ml-4">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onRestore(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{busyTrashId === item.id ? 'Restoring...' : 'Restore'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onPermanentDelete(item)}
                        aria-label={`Permanently delete ${item.title}`}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span className="hidden md:inline">Delete Forever</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[var(--color-ivory-soft)] border-t border-[var(--color-ivory-border)] flex items-center justify-between gap-4 text-xs text-[var(--color-slate-navy-muted)] shrink-0">
          <span className="tabular-nums">
            {items.length} {items.length === 1 ? 'item' : 'items'} in Trash
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft)] transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
