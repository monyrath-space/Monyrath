import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FolderPlus,
  ImagePlus,
  Loader2,
  Minimize2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AlbumPhoto, BatchUploadProgressState, EventAlbum, FollowUpStatus } from '../types';
import {
  FOLLOW_UP_STATUS_GUIDE,
  FOLLOW_UP_STATUS_OPTIONS,
  isSafeUploadImageFile,
  PROGRAM_OPTIONS,
  sanitizeDriveFolderName,
  validateAlbumInput,
} from '../utils/reportLogic';
import { hashImageFile, normalizeContentHash } from '../utils/photoDuplicateLogic';

export interface StagedPhotoFile {
  id: string;
  file: File;
  previewUrl: string;
  caption: string;
  takenDate: string;
  place: string;
  contentHash: string;
  duplicateOf?: {
    fileName: string;
    albumTitle?: string;
    source: 'archive' | 'selection';
  };
  duplicateAction?: 'skip' | 'upload';
}

export interface UploadPhotosResult {
  completedCount: number;
  failedCount: number;
}

interface UploadPhotosModalProps {
  isOpen: boolean;
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  projectNames: string[];
  initialAlbumId: string | null;
  hasDriveToken: boolean;
  onClose: () => void;
  onQuickAddProject?: (name: string) => Promise<void>;
  onUploadComplete: (params: {
    targetAlbumId: string;
    newEventInput?: {
      title: string;
      description: string;
      eventDate: string;
      place: string;
      program: string;
      beneficiariesCount: number;
      returningParticipants?: number;
      followUpStatus?: FollowUpStatus;
      outcomeObserved?: string;
    };
    stagedPhotos: StagedPhotoFile[];
    onProgress?: (progress: BatchUploadProgressState) => void;
  }) => Promise<UploadPhotosResult | void>;
}

export function UploadPhotosModal({
  isOpen,
  albums,
  photos,
  projectNames,
  initialAlbumId,
  hasDriveToken,
  onClose,
  onQuickAddProject,
  onUploadComplete,
}: UploadPhotosModalProps) {
  const options = projectNames.length > 0 ? projectNames : [...PROGRAM_OPTIONS];

  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newPlace, setNewPlace] = useState('');
  const [newProgram, setNewProgram] = useState<string>(options[0]);
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [customProjectName, setCustomProjectName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newBeneficiaries, setNewBeneficiaries] = useState('0');
  const [newReturning, setNewReturning] = useState('0');
  const [newFollowUpStatus, setNewFollowUpStatus] = useState<FollowUpStatus>('Activity Completed');
  const [newOutcomeObserved, setNewOutcomeObserved] = useState('');
  const [staged, setStaged] = useState<StagedPhotoFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isCheckingDuplicates, setIsCheckingDuplicates] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<BatchUploadProgressState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (albums.length === 0) {
      setMode('new');
      setSelectedAlbumId('');
    } else if (initialAlbumId && albums.some((a) => a.id === initialAlbumId)) {
      setMode('existing');
      setSelectedAlbumId(initialAlbumId);
    } else {
      setMode('existing');
      setSelectedAlbumId(albums[0].id);
    }
    setStaged([]);
    setUploadProgress(null);
    setIsMinimized(false);
    setError(null);
    setNewTitle('');
    setNewPlace('');
    setNewProgram(projectNames[0] || PROGRAM_OPTIONS[0]);
    setIsAddingProject(false);
    setCustomProjectName('');
    setNewDescription('');
    setNewBeneficiaries('0');
    setNewReturning('0');
    setNewFollowUpStatus('Activity Completed');
    setNewOutcomeObserved('');
  }, [isOpen, albums, initialAlbumId, projectNames]);

  if (!isOpen) return null;

  const selectedAlbum = albums.find((a) => a.id === selectedAlbumId) ?? null;

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || isUploading) return;
    const defaultDate =
      mode === 'existing' && selectedAlbum
        ? selectedAlbum.eventDate
        : newDate || new Date().toISOString().slice(0, 10);
    const defaultPlace =
      mode === 'existing' && selectedAlbum ? selectedAlbum.place : newPlace;

    const selectedFiles = Array.from(fileList);
    const rejectedReasons: string[] = [];
    const imageFiles = selectedFiles.filter((file) => {
      const check = isSafeUploadImageFile(file);
      if (!check.ok) {
        if (check.reason && !rejectedReasons.includes(check.reason)) {
          rejectedReasons.push(check.reason);
        }
        return false;
      }
      return true;
    });

    if (imageFiles.length === 0) {
      setError(rejectedReasons[0] || 'Please select JPG, PNG, WebP, or HEIC image files.');
      return;
    }
    const rejectionWarning = rejectedReasons.length > 0 ? rejectedReasons[0] : null;

    setIsCheckingDuplicates(true);
    try {
      const existingByHash = new Map<string, { fileName: string; albumTitle?: string; source: 'archive' | 'selection' }>();
      for (const photo of photos) {
        const hash = normalizeContentHash(photo.contentHash);
        if (!hash || existingByHash.has(hash)) continue;
        existingByHash.set(hash, {
          fileName: photo.fileName,
          albumTitle: albums.find((album) => album.id === photo.albumId)?.title,
          source: 'archive',
        });
      }
      for (const pending of staged) {
        const hash = normalizeContentHash(pending.contentHash);
        if (!hash || existingByHash.has(hash)) continue;
        existingByHash.set(hash, {
          fileName: pending.file.name,
          source: 'selection',
        });
      }

      const added: StagedPhotoFile[] = [];
      for (const file of imageFiles) {
        const contentHash = await hashImageFile(file);
        const duplicateOf = existingByHash.get(contentHash);
        added.push({
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          file,
          previewUrl: URL.createObjectURL(file),
          caption: '',
          takenDate: defaultDate,
          place: defaultPlace,
          contentHash,
          duplicateOf,
          duplicateAction: duplicateOf ? 'skip' : undefined,
        });
        if (!duplicateOf) {
          existingByHash.set(contentHash, { fileName: file.name, source: 'selection' });
        }
      }

      setError(rejectionWarning);
      setUploadProgress(null);
      setStaged((prev) => [...prev, ...added]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not check selected photos for duplicates.');
    } finally {
      setIsCheckingDuplicates(false);
    }
  };

  const removeStaged = (id: string) => {
    if (isUploading) return;
    setStaged((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const updateStaged = (id: string, patch: Partial<StagedPhotoFile>) => {
    setStaged((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const stagedToUpload = staged.filter(
    (item) => !item.duplicateOf || item.duplicateAction === 'upload'
  );
  const skippedDuplicateCount = staged.length - stagedToUpload.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stagedToUpload.length === 0) {
      setError(
        staged.length > 0
          ? 'All selected pictures are exact duplicates and are set to skip. Choose “Upload anyway” for a picture only if you intentionally need another copy.'
          : 'Please choose at least one picture to upload.'
      );
      return;
    }
    if (isCheckingDuplicates) {
      setError('Please wait while the selected pictures are checked for exact duplicates.');
      return;
    }
    if (staged.length === 0) {
      setError('Please choose at least one picture to upload.');
      return;
    }

    if (mode === 'existing' && !selectedAlbum) {
      setError('Please select an event album.');
      return;
    }

    if (mode === 'new') {
      if (isAddingProject && !customProjectName.trim()) {
        setError('Please enter a name for the new project.');
        return;
      }
      const chosenProjectPreview = isAddingProject ? customProjectName.trim() : newProgram;
      const parsedBen = Number(newBeneficiaries || 0);
      const parsedRet = Number(newReturning || 0);
      const albumErr = validateAlbumInput({
        title: newTitle.trim(),
        description: newDescription.trim(),
        eventDate: newDate.trim(),
        place: newPlace.trim(),
        program: chosenProjectPreview,
        beneficiariesCount: Number.isNaN(parsedBen) ? -1 : parsedBen,
        returningParticipants: Number.isNaN(parsedRet) ? -1 : parsedRet,
        followUpStatus: newFollowUpStatus,
        outcomeObserved: newOutcomeObserved.trim(),
      });
      if (albumErr) {
        setError(albumErr);
        return;
      }
    }

    setError(null);
    setIsUploading(true);
    setUploadProgress({
      total: stagedToUpload.length,
      completed: 0,
      failed: 0,
      remaining: stagedToUpload.length,
      percent: 0,
      status: 'uploading',
      currentFileName: stagedToUpload[0]?.file.name ?? '',
      items: stagedToUpload.map((s) => ({
        id: s.id,
        fileName: s.file.name,
        status: 'pending',
        progressPct: 0,
      })),
    });

    try {
      let chosenProject = newProgram;
      if (mode === 'new' && isAddingProject && customProjectName.trim()) {
        chosenProject = customProjectName.trim();
        if (onQuickAddProject) {
          await onQuickAddProject(chosenProject);
        }
      }

      const result = await onUploadComplete({
        targetAlbumId: mode === 'existing' ? selectedAlbumId : '',
        newEventInput:
          mode === 'new'
            ? {
                title: newTitle.trim(),
                description: newDescription.trim(),
                eventDate: newDate,
                place: newPlace.trim(),
                program: chosenProject,
                beneficiariesCount: Math.max(0, Number(newBeneficiaries || 0)),
                returningParticipants: Math.max(0, Number(newReturning || 0)),
                followUpStatus: newFollowUpStatus,
                outcomeObserved: newOutcomeObserved.trim(),
              }
            : undefined,
        stagedPhotos: stagedToUpload,
        onProgress: (nextProgress) => setUploadProgress(nextProgress),
      });

      const failedCount = result?.failedCount ?? 0;
      if (failedCount > 0) {
        setError(
          failedCount === stagedToUpload.length
            ? 'All selected photos failed to upload. Review the details below and try again.'
            : `${result?.completedCount ?? 0} uploaded, ${failedCount} failed. Review the items below before closing.`
        );
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      setUploadProgress((prev) =>
        prev && prev.status === 'uploading'
          ? { ...prev, status: 'failed' }
          : prev
      );
    } finally {
      setIsUploading(false);
    }
  };

  const folderPreviewName =
    mode === 'existing' && selectedAlbum
      ? sanitizeDriveFolderName(selectedAlbum.eventDate, selectedAlbum.title)
      : sanitizeDriveFolderName(newDate, newTitle || 'New Event');

  const progressBarColor =
    uploadProgress?.status === 'completed'
      ? 'bg-emerald-600'
      : uploadProgress?.status === 'failed'
      ? 'bg-red-600'
      : uploadProgress?.status === 'partial'
      ? 'bg-[var(--color-muted-crimson)]'
      : 'bg-[var(--color-slate-navy)]';

  const progressStatusLabel =
    uploadProgress?.status === 'completed'
      ? 'Completed'
      : uploadProgress?.status === 'failed'
      ? 'Failed'
      : uploadProgress?.status === 'partial'
      ? 'Completed with errors'
      : 'Uploading';

  const progressStatusTextColor =
    uploadProgress?.status === 'completed'
      ? 'text-emerald-700'
      : uploadProgress?.status === 'failed'
      ? 'text-red-700'
      : uploadProgress?.status === 'partial'
      ? 'text-[var(--color-muted-crimson)]'
      : 'text-[var(--color-slate-navy)]';

  // A minimized upload deliberately stays mounted so its Promise, progress
  // callbacks, and staged image data continue while the user browses.
  if (isMinimized) {
    return (
      <button
        type="button"
        onClick={() => setIsMinimized(false)}
        aria-label="Show photo upload progress"
        className="no-print fixed bottom-5 right-5 z-50 w-[min(22rem,calc(100vw-2.5rem))] rounded-xl border border-[var(--color-forest-border)] bg-white p-4 text-left shadow-2xl transition hover:border-[var(--color-slate-navy)] focus:outline-none focus:ring-2 focus:ring-[var(--color-muted-crimson)]"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-forest-soft)]">
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[var(--color-slate-navy)]" aria-hidden="true" />
            ) : uploadProgress?.status === 'failed' || uploadProgress?.status === 'partial' ? (
              <AlertCircle className="h-5 w-5 text-red-700" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-emerald-700" aria-hidden="true" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-[var(--color-slate-navy-ink)]">
              {isUploading ? 'Uploading photos in background' : `Upload ${progressStatusLabel.toLowerCase()}`}
            </span>
            <span className="mt-0.5 block text-xs text-[var(--color-slate-navy-muted)]">
              {uploadProgress
                ? `${uploadProgress.completed} of ${uploadProgress.total} uploaded • ${uploadProgress.percent}%`
                : 'Tap to reopen upload details'}
            </span>
          </span>
          <span className="text-xs font-semibold text-[var(--color-muted-crimson)]">Show</span>
        </div>
        {uploadProgress && (
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[var(--color-ivory-border)]">
            <span
              className={`block h-full rounded-full ${progressBarColor}`}
              style={{ width: `${uploadProgress.percent}%` }}
            />
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="no-print fixed inset-0 z-50 glass-modal-backdrop flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="glass-modal-panel rounded-2xl max-w-2xl w-full overflow-hidden my-8">
        <div className="px-6 py-4 bg-gradient-to-r from-[#1c3043] via-[#1f5d52] to-[#1b7a8c] text-white border-b border-white/15 flex items-center justify-between">
          <div>
            <h2 id="upload-modal-title" className="font-serif text-xl font-semibold text-white">
              Upload &amp; Organize Event Photos
            </h2>
            <p className="text-xs text-white/80 mt-0.5">
              {hasDriveToken
                ? `Files will be uploaded to Google Drive → NGO Field Albums / ${folderPreviewName}`
                : 'Connect Google Drive from the page header to store originals directly in your Drive folder, or stage locally to preview.'}
            </p>
          </div>
          <div className="flex items-center gap-1">
            {isUploading && (
              <button
                type="button"
                onClick={() => setIsMinimized(true)}
                aria-label="Continue upload in background"
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10 hover:text-white"
              >
                <Minimize2 className="h-4 w-4" aria-hidden="true" />
                Continue in background
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              aria-label="Close upload dialog"
              className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors disabled:opacity-40"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          {/* Real-Time Batch Upload Progress Panel */}
          {uploadProgress && uploadProgress.total > 0 && (
            <div
              aria-live="polite"
              className="p-4 bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-xl space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {uploadProgress.status === 'uploading' && (
                    <Loader2 className="w-4 h-4 text-[var(--color-slate-navy)] animate-spin shrink-0" aria-hidden="true" />
                  )}
                  {uploadProgress.status === 'completed' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  )}
                  {(uploadProgress.status === 'failed' || uploadProgress.status === 'partial') && (
                    <AlertCircle
                      className={`w-4 h-4 shrink-0 ${
                        uploadProgress.status === 'failed' ? 'text-red-700' : 'text-[var(--color-muted-crimson)]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className={`text-sm font-semibold ${progressStatusTextColor}`}>
                    Status: {progressStatusLabel}
                  </span>
                </div>
                <span className="font-serif text-lg font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                  {uploadProgress.percent}%
                </span>
              </div>

              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={uploadProgress.percent}
                aria-label="Photo upload progress"
                className="w-full h-2.5 bg-[var(--color-ivory-border)] rounded-full overflow-hidden"
              >
                <div
                  className={`h-full rounded-full transition-all duration-200 ${progressBarColor}`}
                  style={{ width: `${uploadProgress.percent}%` }}
                />
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 text-xs tabular-nums">
                <div className="bg-white border border-[var(--color-ivory-border)] rounded-lg px-2.5 py-2">
                  <p className="text-[var(--color-slate-navy-muted)]">Uploaded</p>
                  <p className="font-semibold text-emerald-700 text-sm">
                    {uploadProgress.completed} / {uploadProgress.total}
                  </p>
                </div>
                <div className="bg-white border border-[var(--color-ivory-border)] rounded-lg px-2.5 py-2">
                  <p className="text-[var(--color-slate-navy-muted)]">Remaining</p>
                  <p className="font-semibold text-[var(--color-slate-navy)] text-sm">
                    {uploadProgress.remaining}
                  </p>
                </div>
                <div className="bg-white border border-[var(--color-ivory-border)] rounded-lg px-2.5 py-2">
                  <p className="text-[var(--color-slate-navy-muted)]">Failed</p>
                  <p
                    className={`font-semibold text-sm ${
                      uploadProgress.failed > 0 ? 'text-red-700' : 'text-[var(--color-slate-navy-muted)]'
                    }`}
                  >
                    {uploadProgress.failed}
                  </p>
                </div>
                <div className="hidden sm:block bg-white border border-[var(--color-ivory-border)] rounded-lg px-2.5 py-2">
                  <p className="text-[var(--color-slate-navy-muted)]">Total Photos</p>
                  <p className="font-semibold text-[var(--color-slate-navy-ink)] text-sm">{uploadProgress.total}</p>
                </div>
              </div>

              {uploadProgress.status === 'uploading' && uploadProgress.currentFileName && (
                <p className="text-xs text-[var(--color-slate-navy-muted)] truncate">
                  Current file: <span className="font-medium text-[var(--color-slate-navy-ink)]">{uploadProgress.currentFileName}</span>
                </p>
              )}

              {uploadProgress.items.length > 0 && (
                <ul className="max-h-36 overflow-y-auto divide-y divide-[var(--color-ivory-border)] border border-[var(--color-ivory-border)] rounded-lg bg-white">
                  {uploadProgress.items.map((item) => (
                    <li
                      key={item.id}
                      className="px-3 py-1.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <span className="truncate text-[var(--color-slate-navy-ink)] font-medium">{item.fileName}</span>
                      <span
                        className={`shrink-0 font-semibold tabular-nums ${
                          item.status === 'completed'
                            ? 'text-emerald-700'
                            : item.status === 'failed'
                            ? 'text-red-700'
                            : item.status === 'uploading'
                            ? 'text-[var(--color-slate-navy)]'
                            : 'text-[var(--color-slate-navy-muted)]'
                        }`}
                      >
                        {item.status === 'completed'
                          ? 'Completed (100%)'
                          : item.status === 'failed'
                          ? `Failed${item.error ? ` — ${item.error}` : ''}`
                          : item.status === 'uploading'
                          ? `Uploading (${item.progressPct}%)`
                          : 'Waiting'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Event Assignment Mode */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <button
                type="button"
                onClick={() => setMode('existing')}
                disabled={albums.length === 0}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'existing'
                    ? 'bg-[var(--color-slate-navy)] text-white'
                    : 'bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft-hover)] disabled:opacity-40'
                }`}
              >
                Add to Existing Event
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  mode === 'new'
                    ? 'bg-[var(--color-slate-navy)] text-white'
                    : 'bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft-hover)]'
                }`}
              >
                <FolderPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create New Event Album</span>
              </button>
            </div>

            {mode === 'existing' ? (
              <div>
                <label
                  htmlFor="upload-event-select"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Select Event Album
                </label>
                <select
                  id="upload-event-select"
                  value={selectedAlbumId}
                  onChange={(e) => setSelectedAlbumId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
                >
                  {albums.map((alb) => (
                    <option key={alb.id} value={alb.id}>
                      {alb.eventDate} — {alb.title} ({alb.place})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="quick-event-title"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      New Event Title *
                    </label>
                    <input
                      id="quick-event-title"
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="e.g., Watershed Planting Day"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quick-event-date"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Date *
                    </label>
                    <input
                      id="quick-event-date"
                      type="date"
                      value={newDate}
                      onChange={(e) => setNewDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label
                      htmlFor="quick-event-place"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Place *
                    </label>
                    <input
                      id="quick-event-place"
                      type="text"
                      value={newPlace}
                      onChange={(e) => setNewPlace(e.target.value)}
                      placeholder="District / Village"
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor="quick-event-program"
                        className="text-xs font-semibold text-slate-700"
                      >
                        Project
                      </label>
                      <button
                        type="button"
                        onClick={() => setIsAddingProject((v) => !v)}
                        className="text-[11px] font-semibold text-[var(--color-muted-crimson)] hover:underline"
                      >
                        {isAddingProject ? 'Existing' : '+ New'}
                      </button>
                    </div>
                    {isAddingProject ? (
                      <input
                        id="quick-event-program"
                        type="text"
                        value={customProjectName}
                        onChange={(e) => setCustomProjectName(e.target.value)}
                        placeholder="Project name..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                      />
                    ) : (
                      <select
                        id="quick-event-program"
                        value={newProgram}
                        onChange={(e) => setNewProgram(e.target.value)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                      >
                        {options.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="quick-event-ben"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      New / Unique Reached
                    </label>
                    <input
                      id="quick-event-ben"
                      type="number"
                      min={0}
                      value={newBeneficiaries}
                      onChange={(e) => setNewBeneficiaries(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="quick-event-ret"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Returning
                    </label>
                    <input
                      id="quick-event-ret"
                      type="number"
                      min={0}
                      value={newReturning}
                      onChange={(e) => setNewReturning(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="quick-event-desc"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Event Description *
                  </label>
                  <textarea
                    id="quick-event-desc"
                    rows={2}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Brief report description of this field event..."
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                  />
                </div>
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  <div className="grid grid-cols-1 sm:grid-cols-[240px_minmax(0,1fr)] gap-3">
                    <div>
                      <label
                        htmlFor="quick-event-followup"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Follow-Up Status
                      </label>
                      <select
                        id="quick-event-followup"
                        value={newFollowUpStatus}
                        onChange={(e) => setNewFollowUpStatus(e.target.value as FollowUpStatus)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                      >
                        {FOLLOW_UP_STATUS_OPTIONS.map((status) => (
                          <option key={status} value={status}>
                            {status} — {FOLLOW_UP_STATUS_GUIDE[status].timing}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="quick-event-outcome"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Outcome / Change Observed{' '}
                        {FOLLOW_UP_STATUS_GUIDE[newFollowUpStatus].requiresOutcomeNote
                          ? '(Required *)'
                          : '(Optional on Day 1)'}
                      </label>
                      <input
                        id="quick-event-outcome"
                        type="text"
                        value={newOutcomeObserved}
                        onChange={(e) => setNewOutcomeObserved(e.target.value)}
                        required={FOLLOW_UP_STATUS_GUIDE[newFollowUpStatus].requiresOutcomeNote}
                        placeholder={FOLLOW_UP_STATUS_GUIDE[newFollowUpStatus].exampleNote}
                        maxLength={1500}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    <span className="font-semibold text-[var(--color-slate-navy)]">
                      {FOLLOW_UP_STATUS_GUIDE[newFollowUpStatus].shortLabel}:
                    </span>{' '}
                    {FOLLOW_UP_STATUS_GUIDE[newFollowUpStatus].whatToRecord}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Drag-and-drop Photo Picker */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              void handleFilesSelected(e.dataTransfer.files);
            }}
            className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
              isDragging
                ? 'border-[var(--color-muted-crimson)] bg-[var(--color-crimson-soft)]'
                : 'border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)]'
            }`}
          >
            <ImagePlus className="w-8 h-8 text-slate-400 mx-auto mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-slate-700">
              Drag and drop event pictures here, or choose files from your device
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supports JPG, PNG, and WebP images. Add captions and locations below.
            </p>
            <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Select Pictures</span>
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handleFilesSelected(e.target.files)}
                className="sr-only"
              />
            </label>
          </div>

          {/* Staged Photos List */}
          {staged.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Selected Pictures ({staged.length})
              </h3>
              {isCheckingDuplicates && (
                <p className="text-xs text-[var(--color-slate-navy)]" aria-live="polite">
                  Checking selected images for exact duplicates…
                </p>
              )}
              {staged.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg"
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    className="w-full sm:w-28 h-24 object-cover rounded-md bg-slate-200 shrink-0"
                  />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {idx + 1}. {item.file.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeStaged(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="p-1 text-slate-400 hover:text-red-700 rounded transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                    {item.duplicateOf && (
                      <div className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
                        <p className="font-semibold">Exact duplicate found</p>
                        <p className="mt-0.5">
                          Same image content as “{item.duplicateOf.fileName}”
                          {item.duplicateOf.albumTitle ? ` in ${item.duplicateOf.albumTitle}` : ''}. File names do not affect this check.
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => updateStaged(item.id, { duplicateAction: 'skip' })}
                            className={`rounded px-2 py-1 font-semibold ${
                              item.duplicateAction !== 'upload'
                                ? 'bg-amber-700 text-white'
                                : 'border border-amber-400 bg-white text-amber-900'
                            }`}
                          >
                            Skip duplicate
                          </button>
                          <button
                            type="button"
                            onClick={() => updateStaged(item.id, { duplicateAction: 'upload' })}
                            className={`rounded px-2 py-1 font-semibold ${
                              item.duplicateAction === 'upload'
                                ? 'bg-amber-700 text-white'
                                : 'border border-amber-400 bg-white text-amber-900'
                            }`}
                          >
                            Upload anyway
                          </button>
                        </div>
                      </div>
                    )}
                    <input
                      type="text"
                      value={item.caption}
                      onChange={(e) => updateStaged(item.id, { caption: e.target.value })}
                      placeholder="Photo caption for report..."
                      aria-label={`Caption for ${item.file.name}`}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={item.takenDate}
                        onChange={(e) => updateStaged(item.id, { takenDate: e.target.value })}
                        aria-label={`Date taken for ${item.file.name}`}
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[var(--color-slate-navy)]"
                      />
                      <input
                        type="text"
                        value={item.place}
                        onChange={(e) => updateStaged(item.id, { place: e.target.value })}
                        placeholder="Location"
                        aria-label={`Location for ${item.file.name}`}
                        className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[var(--color-slate-navy)]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="pt-3 flex items-center justify-end gap-3 border-t border-[var(--color-ivory-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isUploading}
              className="px-4 py-2 text-sm font-medium text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUploading || isCheckingDuplicates || stagedToUpload.length === 0}
              className="px-5 py-2 text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors disabled:opacity-50"
            >
              {isUploading
                ? hasDriveToken
                  ? 'Uploading to Google Drive...'
                  : 'Saving Photos...'
                : hasDriveToken
                ? `Upload ${stagedToUpload.length || ''} to Google Drive`.trim()
                : `Add ${stagedToUpload.length || ''} Photo${stagedToUpload.length === 1 ? '' : 's'}`.trim()}
            </button>
            {skippedDuplicateCount > 0 && (
              <span className="text-xs text-amber-800">
                {skippedDuplicateCount} exact duplicate{skippedDuplicateCount === 1 ? '' : 's'} will be skipped.
              </span>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
