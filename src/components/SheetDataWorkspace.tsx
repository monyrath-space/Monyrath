import { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  ImagePlus,
  Link2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  TableProperties,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AlbumFormInput,
  AlbumPhoto,
  EventAlbum,
  FollowUpStatus,
  NgoPage,
  NgoProject,
  ProjectFormInput,
  ProjectStatus,
} from '../types';
import {
  computeProjectImpactProgress,
  extractSpreadsheetId,
  FOLLOW_UP_STATUS_GUIDE,
  FOLLOW_UP_STATUS_OPTIONS,
  formatCurrencyUsd,
  formatEventDemographicsLabel,
  formatEventReachLabel,
  formatReadableDate,
  isProvenOutcomeStatus,
  normalizeFollowUpStatus,
  validateAlbumInput,
  validateProjectInput,
} from '../utils/reportLogic';
import { GoogleSignInButton } from './GoogleSignInButton';

type SheetTableTab = 'projects' | 'events' | 'photos' | 'page';

interface SheetDataWorkspaceProps {
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  projectNames: string[];
  hasGoogleToken: boolean;
  isSigningIn: boolean;
  autoSyncSheet: boolean;
  isSyncingSheet: boolean;
  isCreatingDriveFolders?: boolean;
  isPreparingAppSheetPhotos?: boolean;
  onToggleAutoSyncSheet: (enabled: boolean) => void;
  onSignIn: () => void;
  onCreateDriveFolders: () => Promise<void>;
  onPrepareAppSheetMobilePhotos: () => Promise<void>;
  onCreateSpreadsheet: () => Promise<void>;
  onLinkSpreadsheet: (spreadsheetId: string, mode: 'pull' | 'push') => Promise<void>;
  onPushSpreadsheet: () => Promise<void>;
  onPullSpreadsheet: () => Promise<void>;
  onManageAnnualTargets?: () => void;
  onAddProject: () => void;
  onSaveProject: (input: ProjectFormInput, existing: NgoProject) => Promise<void>;
  onDeleteProject: (project: NgoProject) => void;
  onAddEvent: () => void;
  onSaveAlbum: (
    input: AlbumFormInput & { coverPhotoUrl?: string },
    existing: EventAlbum
  ) => Promise<void>;
  onDeleteAlbum: (album: EventAlbum) => void;
  onAddPhotos: () => void;
  onUpdatePhoto: (
    photo: AlbumPhoto,
    updates: {
      caption: string;
      albumId: string;
      place: string;
      takenDate: string;
      fileName?: string;
      imageUrl?: string;
    }
  ) => Promise<void>;
  onReplacePhotoFile: (photo: AlbumPhoto, file: File) => Promise<void>;
  onDeletePhoto: (photo: AlbumPhoto) => void;
  onSavePage: (updates: {
    name: string;
    tagline: string;
    mission: string;
    headquarters: string;
    reportingNote?: string;
    coverImageUrl: string;
    coverFile?: File;
    logoUrl: string;
    logoFile?: File;
  }) => Promise<void>;
  lastSyncedAt?: string | null;
  recentTeamUpdates?: {
    albums: EventAlbum[];
    photosAdded: number;
    syncedAt: string;
  } | null;
  unresolvedDrivePhotosCount?: number;
  trashCount?: number;
  onClearRecentUpdates?: () => void;
  onOpenAlbumFromSync?: (album: EventAlbum) => void;
  onEditAlbumFromSync?: (album: EventAlbum) => void;
  onOpenAnnualReport?: () => void;
  onOpenCoordinator?: (coordinatorName: string, project: NgoProject) => void;
  onOpenTrash?: () => void;
}

export function SheetDataWorkspace({
  page,
  projects,
  albums,
  photos,
  projectNames,
  hasGoogleToken,
  isSigningIn,
  autoSyncSheet,
  isSyncingSheet,
  isCreatingDriveFolders = false,
  isPreparingAppSheetPhotos = false,
  onToggleAutoSyncSheet,
  onSignIn,
  onCreateDriveFolders,
  onPrepareAppSheetMobilePhotos,
  onCreateSpreadsheet,
  onLinkSpreadsheet,
  onPushSpreadsheet,
  onPullSpreadsheet,
  onManageAnnualTargets,
  onAddProject,
  onSaveProject,
  onDeleteProject,
  onAddEvent,
  onSaveAlbum,
  onDeleteAlbum,
  onAddPhotos,
  onUpdatePhoto,
  onReplacePhotoFile,
  onDeletePhoto,
  onSavePage,
  lastSyncedAt = null,
  recentTeamUpdates = null,
  unresolvedDrivePhotosCount = 0,
  trashCount = 0,
  onClearRecentUpdates,
  onOpenAlbumFromSync,
  onEditAlbumFromSync,
  onOpenAnnualReport,
  onOpenCoordinator,
  onOpenTrash,
}: SheetDataWorkspaceProps) {
  const [tableTab, setTableTab] = useState<SheetTableTab>('projects');
  const [sheetUrlInput, setSheetUrlInput] = useState(page.spreadsheetId || '');
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [rowError, setRowError] = useState<string | null>(null);

  // Inline editing state for Projects
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [projDraft, setProjDraft] = useState<ProjectFormInput | null>(null);

  // Inline editing state for Event Albums
  const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
  const [albumDraft, setAlbumDraft] = useState<
    (AlbumFormInput & { coverPhotoUrl: string }) | null
  >(null);

  // Inline editing state for Photos
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [photoDraft, setPhotoDraft] = useState<{
    caption: string;
    albumId: string;
    place: string;
    takenDate: string;
    fileName: string;
    imageUrl: string;
  } | null>(null);
  const [replacingPhotoId, setReplacingPhotoId] = useState<string | null>(null);

  // Inline Page Settings form state
  const [pageName, setPageName] = useState(page.name);
  const [pageTagline, setPageTagline] = useState(page.tagline);
  const [pageHq, setPageHq] = useState(page.headquarters);
  const [pageCover, setPageCover] = useState(page.coverImageUrl);
  const [coverFile, setCoverFile] = useState<File | undefined>(undefined);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [pageLogo, setPageLogo] = useState(page.logoUrl ?? '');
  const [logoFile, setLogoFile] = useState<File | undefined>(undefined);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [pageMission, setPageMission] = useState(page.mission);
  const [pageReportingNote, setPageReportingNote] = useState(page.reportingNote ?? '');
  const [isSavingRow, setIsSavingRow] = useState(false);

  useEffect(() => {
    setSheetUrlInput(page.spreadsheetId || '');
    setPageName(page.name);
    setPageTagline(page.tagline);
    setPageHq(page.headquarters);
    setPageCover(page.coverImageUrl);
    setPageLogo(page.logoUrl ?? '');
    setPageMission(page.mission);
    setPageReportingNote(page.reportingNote ?? '');
  }, [page]);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    };
  }, [coverPreviewUrl, logoPreviewUrl]);

  const handleLinkAction = async (mode: 'pull' | 'push') => {
    const id = extractSpreadsheetId(sheetUrlInput);
    if (!id) {
      setSheetError('Please paste a valid Google Sheets URL or Spreadsheet ID.');
      return;
    }
    setSheetError(null);
    await onLinkSpreadsheet(id, mode);
  };

  const startEditProject = (p: NgoProject) => {
    setRowError(null);
    setEditingProjectId(p.id);
    setProjDraft({
      name: p.name,
      code: p.code,
      lead: p.lead,
      coordinatorRole: p.coordinatorRole ?? '',
      coordinatorNote: p.coordinatorNote ?? '',
      coordinatorPhotoUrl: p.coordinatorPhotoUrl ?? '',
      location: p.location,
      status: p.status,
      targetBeneficiaries: p.targetBeneficiaries,
      plannedBudgetUsd: p.plannedBudgetUsd ?? 0,
      securedFundingUsd: p.securedFundingUsd ?? 0,
      donorName: p.donorName ?? '',
      description: p.description,
      focalRaisingApproach: p.focalRaisingApproach ?? '',
      teamMembers: p.teamMembers ?? [],
      communityFocalPeople: p.communityFocalPeople ?? [],
    });
  };

  const commitProjectRow = async (existing: NgoProject) => {
    if (!projDraft) return;
    const err = validateProjectInput(projDraft);
    if (err) {
      setRowError(err);
      return;
    }
    setIsSavingRow(true);
    setRowError(null);
    try {
      await onSaveProject(projDraft, existing);
      setEditingProjectId(null);
      setProjDraft(null);
    } finally {
      setIsSavingRow(false);
    }
  };

  const startEditAlbum = (a: EventAlbum) => {
    setRowError(null);
    setEditingAlbumId(a.id);
    setAlbumDraft({
      title: a.title,
      eventDate: a.eventDate,
      place: a.place,
      program: a.program,
      beneficiariesCount: a.beneficiariesCount,
      returningParticipants: a.returningParticipants ?? 0,
      femaleCount: a.femaleCount ?? 0,
      maleCount: a.maleCount ?? 0,
      childrenCount: a.childrenCount ?? 0,
      youthCount: a.youthCount ?? 0,
      pwdCount: a.pwdCount ?? 0,
      amountSpentUsd: a.amountSpentUsd ?? 0,
      donorSource: a.donorSource ?? '',
      followUpStatus: normalizeFollowUpStatus(a.followUpStatus),
      outcomeObserved: a.outcomeObserved ?? '',
      description: a.description,
      coverPhotoUrl: a.coverPhotoUrl,
    });
  };

  const commitAlbumRow = async (existing: EventAlbum) => {
    if (!albumDraft) return;
    const err = validateAlbumInput(albumDraft);
    if (err) {
      setRowError(err);
      return;
    }
    setIsSavingRow(true);
    setRowError(null);
    try {
      await onSaveAlbum(albumDraft, existing);
      setEditingAlbumId(null);
      setAlbumDraft(null);
    } finally {
      setIsSavingRow(false);
    }
  };

  const startEditPhoto = (ph: AlbumPhoto) => {
    setRowError(null);
    setEditingPhotoId(ph.id);
    setPhotoDraft({
      caption: ph.caption,
      albumId: ph.albumId,
      place: ph.place,
      takenDate: ph.takenDate,
      fileName: ph.fileName,
      imageUrl: ph.imageUrl,
    });
  };

  const commitPhotoRow = async (existing: AlbumPhoto) => {
    if (!photoDraft) return;
    if (!photoDraft.imageUrl.trim()) {
      setRowError('Image URL cannot be empty.');
      return;
    }
    setIsSavingRow(true);
    setRowError(null);
    try {
      await onUpdatePhoto(existing, {
        ...photoDraft,
        fileName: photoDraft.fileName.trim() || existing.fileName,
        imageUrl: photoDraft.imageUrl.trim(),
      });
      setEditingPhotoId(null);
      setPhotoDraft(null);
    } finally {
      setIsSavingRow(false);
    }
  };

  const handleRowFileReplace = async (photo: AlbumPhoto, files: FileList | null) => {
    const file = files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    setReplacingPhotoId(photo.id);
    try {
      await onReplacePhotoFile(photo, file);
    } finally {
      setReplacingPhotoId(null);
    }
  };

  const handleSavePageSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pageName.trim()) {
      setRowError('Organization name is required.');
      return;
    }
    setIsSavingRow(true);
    setRowError(null);
    try {
      await onSavePage({
        name: pageName.trim(),
        tagline: pageTagline.trim(),
        headquarters: pageHq.trim(),
        reportingNote: pageReportingNote.trim(),
        coverImageUrl: pageCover.trim() || page.coverImageUrl,
        coverFile,
        logoUrl: pageLogo.trim(),
        logoFile,
        mission: pageMission.trim(),
      });
      setCoverFile(undefined);
      setLogoFile(undefined);
    } finally {
      setIsSavingRow(false);
    }
  };

  const albumTitleLookup = new Map(albums.map((a) => [a.id, a.title]));
  const livePhotoCountByAlbumId = new Map<string, number>();
  let orphanedPhotosCount = 0;
  for (const ph of photos) {
    if (albumTitleLookup.has(ph.albumId)) {
      livePhotoCountByAlbumId.set(
        ph.albumId,
        (livePhotoCountByAlbumId.get(ph.albumId) ?? 0) + 1
      );
    } else {
      orphanedPhotosCount += 1;
    }
  }
  const linkedPhotosCount = photos.length - orphanedPhotosCount;
  const projectProgressLookup = new Map(
    computeProjectImpactProgress(projects, albums, photos).map((p) => [
      p.projectName.trim().toLowerCase(),
      p,
    ])
  );
  const formattedLastSynced = lastSyncedAt
    ? new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(lastSyncedAt))
    : null;

  return (
    <section className="space-y-6">
      {/* Google Sheets Link & AppSheet Sync Header */}
      <div className="glass-card animate-enter rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5">
          <div className="max-w-4xl">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--color-muted-crimson)]">
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span>Google Sheets Database Link</span>
            </div>
            <h2 className="mt-1.5 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy)]">
              {page.spreadsheetId
                ? page.spreadsheetTitle || 'Linked NGO Google Sheet'
                : 'Connect a Google Sheet as Your Live Database'}
            </h2>
            <p className="mt-1.5 text-sm text-[var(--color-slate-navy-muted)] leading-relaxed">
              Store your <span className="font-mono text-xs text-[var(--color-slate-navy)]">Page_Info</span>,{' '}
              <span className="font-mono text-xs text-[var(--color-slate-navy)]">Projects</span>,{' '}
              <span className="font-mono text-xs text-[var(--color-slate-navy)]">Events</span>, and{' '}
              <span className="font-mono text-xs text-[var(--color-slate-navy)]">Photos</span>, plus the new{' '}
              <span className="font-mono text-xs text-[var(--color-slate-navy)]">Annual_Targets</span> table inside Google Sheets so you
              can add, update, or replace any record from this workspace or directly in Google Sheets / AppSheet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {!hasGoogleToken ? (
              <GoogleSignInButton
                onClick={onSignIn}
                disabled={isSigningIn}
                label={isSigningIn ? 'Connecting...' : 'Connect / Reconnect Google Drive'}
              />
            ) : (
              <>
                {page.driveRootFolderId ? (
                  <a
                    href={`https://drive.google.com/drive/folders/${page.driveRootFolderId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-xl whitespace-nowrap"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                    <span>Open Drive Folder</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      void onCreateDriveFolders();
                    }}
                    disabled={isCreatingDriveFolders}
                    className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                    <span>{isCreatingDriveFolders ? 'Creating Folder...' : 'Create Drive Folder'}</span>
                  </button>
                )}
                {page.driveRootFolderId && albums.some((a) => !a.driveFolderId) && (
                  <button
                    type="button"
                    onClick={() => {
                      void onCreateDriveFolders();
                    }}
                    disabled={isCreatingDriveFolders}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-xl hover:bg-[var(--color-crimson-soft-hover)] transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isCreatingDriveFolders ? 'Creating...' : 'Create Event Subfolders'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    void onCreateSpreadsheet();
                  }}
                  disabled={isSyncingSheet}
                  className="btn-gradient-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{page.spreadsheetId ? 'Create Fresh Sheet' : 'Create New Google Sheet'}</span>
                </button>
                {page.spreadsheetId && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        void onPushSpreadsheet();
                      }}
                      disabled={isSyncingSheet}
                      className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isSyncingSheet ? 'Syncing...' : 'Push to Sheet'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onPullSpreadsheet();
                      }}
                      disabled={isSyncingSheet}
                      className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pull from Sheet</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void onPrepareAppSheetMobilePhotos();
                      }}
                      disabled={isSyncingSheet || isPreparingAppSheetPhotos}
                      className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-[var(--color-forest-green)]" aria-hidden="true" />
                      <span>{isPreparingAppSheetPhotos ? 'Preparing Mobile Photos...' : 'Prepare AppSheet Mobile Photos'}</span>
                    </button>
                    {onManageAnnualTargets && (
                      <button
                        type="button"
                        onClick={onManageAnnualTargets}
                        className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-xl whitespace-nowrap cursor-pointer"
                      >
                        <span>Manage Annual Targets</span>
                      </button>
                    )}
                    <a
                      href={`https://docs.google.com/spreadsheets/d/${page.spreadsheetId}/edit`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-xl hover:bg-[var(--color-crimson-soft-hover)] transition-colors whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Open Google Sheet</span>
                    </a>
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {/* Link Existing Sheet Row + Auto-Sync Toggle */}
        <div className="mt-5 pt-5 border-t border-[var(--color-ivory-border)] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 max-w-4xl">
            <label
              htmlFor="sheet-url-or-id"
              className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
            >
              Link an Existing Google Sheet (paste Spreadsheet URL or ID)
            </label>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Link2
                  className="w-4 h-4 text-[var(--color-slate-navy-muted)] absolute left-3 top-1/2 z-10 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="sheet-url-or-id"
                  type="text"
                  value={sheetUrlInput}
                  onChange={(e) => setSheetUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="glass-input w-full pl-9 pr-3 py-2 text-sm rounded-xl focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={!hasGoogleToken || isSyncingSheet}
                onClick={() => {
                  void handleLinkAction('pull');
                }}
                className="btn-glass px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                Link &amp; Pull Data
              </button>
              <button
                type="button"
                disabled={!hasGoogleToken || isSyncingSheet}
                onClick={() => {
                  void handleLinkAction('push');
                }}
                className="btn-glass px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                Link &amp; Push Current
              </button>
            </div>
            {sheetError && <p className="mt-1.5 text-xs text-red-700 dark:text-red-300">{sheetError}</p>}
          </div>

          <div className="max-w-xs pb-1">
            <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-[var(--color-slate-navy)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoSyncSheet}
                onChange={(e) => onToggleAutoSyncSheet(e.target.checked)}
                className="w-4 h-4 accent-[var(--color-muted-crimson)] rounded"
              />
              <span>Keep website and linked Sheet in sync</span>
            </label>
            {page.spreadsheetId && autoSyncSheet && (
              <p className="mt-1.5 pl-6 text-[11px] font-normal leading-relaxed text-[var(--color-slate-navy-muted)]">
                AppSheet and Sheet edits are checked every 30 seconds while this owner session stays connected to Google Drive. Approved visitors receive the update automatically.
              </p>
            )}
          </div>
        </div>

        {/* Team Sync & AppSheet Activity Status Strip */}
        {(page.spreadsheetId || recentTeamUpdates || unresolvedDrivePhotosCount > 0) && (
          <div className="mt-5 pt-5 border-t border-[var(--color-ivory-border)] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--color-slate-navy-muted)]">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--color-slate-navy)]">
                  <Clock className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                  <span>
                    {formattedLastSynced
                      ? `Last checked at ${formattedLastSynced}`
                      : 'Not synced in this session yet'}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {autoSyncSheet
                    ? hasGoogleToken
                      ? 'Auto-sync active (30s interval)'
                      : 'Reconnect Google Drive to resume auto-sync'
                    : 'Auto-sync paused'}
                </span>
              </div>

              {unresolvedDrivePhotosCount > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[var(--color-muted-crimson-dark)] font-semibold tabular-nums">
                    {unresolvedDrivePhotosCount} AppSheet{' '}
                    {unresolvedDrivePhotosCount === 1 ? 'photo' : 'photos'} waiting on Drive
                  </span>
                  {page.spreadsheetId && hasGoogleToken && (
                    <button
                      type="button"
                      disabled={isSyncingSheet}
                      onClick={() => {
                        void onPullSpreadsheet();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] disabled:opacity-50"
                    >
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      <span>{isSyncingSheet ? 'Syncing...' : 'Retry Photo Sync'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {recentTeamUpdates && (
              <div className="rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)] p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-[var(--color-slate-navy)]">
                    Recent Team Updates from Google Sheets / AppSheet{' '}
                    <span className="font-normal text-[var(--color-slate-navy-muted)] tabular-nums">
                      ({recentTeamUpdates.albums.length} new{' '}
                      {recentTeamUpdates.albums.length === 1 ? 'event' : 'events'} ·{' '}
                      {recentTeamUpdates.photosAdded} new{' '}
                      {recentTeamUpdates.photosAdded === 1 ? 'photo' : 'photos'})
                    </span>
                  </p>
                  {onClearRecentUpdates && (
                    <button
                      type="button"
                      onClick={onClearRecentUpdates}
                      className="text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                    >
                      Dismiss
                    </button>
                  )}
                </div>

                {recentTeamUpdates.albums.length > 0 && (
                  <div className="divide-y divide-[var(--color-ivory-border)]">
                    {recentTeamUpdates.albums.map((alb) => (
                      <div
                        key={alb.id}
                        className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--color-slate-navy-ink)] truncate">{alb.title}</p>
                          <p className="text-[11px] text-[var(--color-slate-navy-muted)] truncate tabular-nums">
                            {[
                              alb.program,
                              formatReadableDate(alb.eventDate),
                              alb.place,
                              formatEventReachLabel(alb),
                              alb.submittedBy ? `By ${alb.submittedBy}` : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onOpenAlbumFromSync && (
                            <button
                              type="button"
                              onClick={() => onOpenAlbumFromSync(alb)}
                              className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                            >
                              <span>Open Album</span>
                              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                            </button>
                          )}
                          {onEditAlbumFromSync && (
                            <button
                              type="button"
                              onClick={() => onEditAlbumFromSync(alb)}
                              className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* AppSheet-Style Editable Data Tables */}
      <div className="glass-card animate-enter rounded-2xl overflow-hidden">
        <div className="px-5 sm:px-6 pt-4 border-b border-[var(--color-ivory-border)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Database tables">
            <button
              type="button"
              role="tab"
              aria-selected={tableTab === 'projects'}
              onClick={() => {
                setTableTab('projects');
                setRowError(null);
              }}
              className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tableTab === 'projects'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
              }`}
            >
              Projects ({projects.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tableTab === 'events'}
              onClick={() => {
                setTableTab('events');
                setRowError(null);
              }}
              className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tableTab === 'events'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
              }`}
            >
              Events ({albums.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tableTab === 'photos'}
              onClick={() => {
                setTableTab('photos');
                setRowError(null);
              }}
              className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tableTab === 'photos'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
              }`}
            >
              Photos ({linkedPhotosCount}{orphanedPhotosCount > 0 ? ` + ${orphanedPhotosCount} unlinked` : ''})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tableTab === 'page'}
              onClick={() => {
                setTableTab('page');
                setRowError(null);
              }}
              className={`px-3.5 py-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                tableTab === 'page'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
              }`}
            >
              Page_Info
            </button>
          </div>

          <div className="pb-3 sm:pb-2 flex flex-wrap items-center gap-2">
            {onOpenTrash && (
              <button
                type="button"
                onClick={onOpenTrash}
                className="btn-glass inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl whitespace-nowrap tabular-nums cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <span>Trash{trashCount > 0 ? ` (${trashCount})` : ''}</span>
              </button>
            )}
            {onOpenAnnualReport && (
              <button
                type="button"
                onClick={onOpenAnnualReport}
                className="btn-glass inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl whitespace-nowrap cursor-pointer"
              >
                <span>Open Annual Report</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            {tableTab === 'projects' && (
              <button
                type="button"
                onClick={onAddProject}
                className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Project</span>
              </button>
            )}
            {tableTab === 'events' && (
              <button
                type="button"
                onClick={onAddEvent}
                className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Event</span>
              </button>
            )}
            {tableTab === 'photos' && (
              <button
                type="button"
                onClick={onAddPhotos}
                className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Photos</span>
              </button>
            )}
          </div>
        </div>

        {rowError && (
          <div role="alert" className="mx-5 mt-4 p-3 text-xs text-red-800 dark:text-red-200 bg-red-50/90 dark:bg-red-950/60 border border-red-200 dark:border-red-400/35 rounded-xl">
            {rowError}
          </div>
        )}

        {/* TABLE 1: PROJECTS */}
        {tableTab === 'projects' && (
          <div className="overflow-x-auto">
            {projects.length === 0 ? (
              <div className="p-10 text-center">
                <TableProperties className="w-7 h-7 text-[var(--color-slate-navy)]/50 mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm text-[var(--color-slate-navy-muted)]">No NGO projects added yet.</p>
                <button
                  type="button"
                  onClick={onAddProject}
                  className="btn-gradient-primary mt-3 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Add First Project
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[var(--color-navy-solid)] text-white text-xs font-semibold">
                  <tr>
                    <th className="py-3 px-4">Project Name</th>
                    <th className="py-3 px-3">Code</th>
                    <th className="py-3 px-3">Coordinator</th>
                    <th className="py-3 px-3">Location</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Actual / Target</th>
                    <th className="py-3 px-3 text-right">Target People</th>
                    <th className="py-3 px-3">Donor / Grant</th>
                    <th className="py-3 px-3 text-right">Planned (USD)</th>
                    <th className="py-3 px-3 text-right">Secured (USD)</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="sticky right-0 bg-[var(--color-navy-solid)] border-l border-white/15 py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-ivory-border)]">
                  {projects.map((proj) => {
                    const isEditing = editingProjectId === proj.id && projDraft;
                    const prog = projectProgressLookup.get(proj.name.trim().toLowerCase());
                    return (
                      <tr key={proj.id} className="hover:bg-[var(--color-ivory-soft)]/70 align-top transition-colors">
                        {isEditing ? (
                          <>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit project name"
                                value={projDraft.name}
                                onChange={(e) => setProjDraft({ ...projDraft, name: e.target.value })}
                                className="glass-input w-full min-w-[150px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit project code"
                                value={projDraft.code}
                                onChange={(e) => setProjDraft({ ...projDraft, code: e.target.value })}
                                className="glass-input w-24 px-2.5 py-1.5 text-xs font-mono rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit project lead"
                                value={projDraft.lead}
                                onChange={(e) => setProjDraft({ ...projDraft, lead: e.target.value })}
                                className="glass-input w-full min-w-[120px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit project location"
                                value={projDraft.location}
                                onChange={(e) => setProjDraft({ ...projDraft, location: e.target.value })}
                                className="glass-input w-full min-w-[130px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <select
                                aria-label="Edit project status"
                                value={projDraft.status}
                                onChange={(e) =>
                                  setProjDraft({ ...projDraft, status: e.target.value as ProjectStatus })
                                }
                                className="glass-input px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              >
                                <option value="Active">Active</option>
                                <option value="Planned">Planned</option>
                                <option value="Completed">Completed</option>
                              </select>
                            </td>
                            <td className="p-2.5 text-right tabular-nums text-xs text-[var(--color-slate-navy-muted)]">
                              {(prog?.actualBeneficiaries ?? 0).toLocaleString()} reached
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                aria-label="Edit project target people"
                                value={projDraft.targetBeneficiaries}
                                onChange={(e) =>
                                  setProjDraft({
                                    ...projDraft,
                                    targetBeneficiaries: Math.max(0, Number(e.target.value || 0)),
                                  })
                                }
                                className="glass-input w-24 px-2.5 py-1.5 text-xs text-right tabular-nums rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit donor name"
                                value={projDraft.donorName ?? ''}
                                onChange={(e) =>
                                  setProjDraft({ ...projDraft, donorName: e.target.value })
                                }
                                maxLength={140}
                                placeholder="Donor / Grant"
                                className="glass-input w-full min-w-[130px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                aria-label="Edit planned budget USD"
                                value={projDraft.plannedBudgetUsd ?? 0}
                                onChange={(e) =>
                                  setProjDraft({
                                    ...projDraft,
                                    plannedBudgetUsd: Math.max(0, Number(e.target.value || 0)),
                                  })
                                }
                                className="glass-input w-24 px-2.5 py-1.5 text-xs text-right tabular-nums rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                aria-label="Edit secured funding USD"
                                value={projDraft.securedFundingUsd ?? 0}
                                onChange={(e) =>
                                  setProjDraft({
                                    ...projDraft,
                                    securedFundingUsd: Math.max(0, Number(e.target.value || 0)),
                                  })
                                }
                                className="glass-input w-24 px-2.5 py-1.5 text-xs text-right tabular-nums rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit project description"
                                value={projDraft.description}
                                onChange={(e) =>
                                  setProjDraft({ ...projDraft, description: e.target.value })
                                }
                                className="glass-input w-full min-w-[180px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="sticky right-0 bg-[#faf9f6]/95 dark:bg-[#0e1c2c]/95 backdrop-blur-sm border-l border-[var(--color-ivory-border)] p-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isSavingRow}
                                onClick={() => {
                                  void commitProjectRow(proj);
                                }}
                                aria-label={`Save ${proj.name}`}
                                className="btn-gradient-primary p-1.5 rounded-lg mr-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProjectId(null);
                                  setProjDraft(null);
                                }}
                                aria-label="Cancel project edit"
                                className="btn-glass p-1.5 text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3 px-4 font-semibold text-[var(--color-slate-navy-ink)]">{proj.name}</td>
                            <td className="py-3 px-3 font-mono text-xs text-[var(--color-slate-navy-muted)]">
                              {proj.code || '—'}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">
                              {proj.lead ? (
                                <div>
                                  {onOpenCoordinator ? (
                                    <button
                                      type="button"
                                      onClick={() => onOpenCoordinator(proj.lead, proj)}
                                      className="font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] hover:underline text-left cursor-pointer"
                                    >
                                      {proj.lead}
                                    </button>
                                  ) : (
                                    <span className="font-medium text-[var(--color-slate-navy-ink)]">{proj.lead}</span>
                                  )}
                                  {((proj.teamMembers?.length ?? 0) > 0 ||
                                    (proj.communityFocalPeople?.length ?? 0) > 0) && (
                                    <p className="text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                                      {proj.teamMembers?.length ?? 0} team ·{' '}
                                      {proj.communityFocalPeople?.length ?? 0} focal
                                    </p>
                                  )}
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">{proj.location || '—'}</td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">{proj.status}</td>
                            <td className="py-3 px-3 text-right tabular-nums text-xs text-[var(--color-slate-navy-ink)] whitespace-nowrap">
                              <span className="font-semibold text-[var(--color-slate-navy)]">
                                {(prog?.actualBeneficiaries ?? 0).toLocaleString()}
                              </span>
                              {(prog?.returningParticipants ?? 0) > 0 && (
                                <span className="text-[var(--color-muted-crimson-dark)]">
                                  {' '}
                                  +{prog?.returningParticipants.toLocaleString()} ret
                                </span>
                              )}
                              {proj.targetBeneficiaries > 0 && prog?.progressPct !== null ? (
                                <span className="text-[var(--color-slate-navy-muted)]">
                                  {' '}
                                  ({prog?.progressPct}%)
                                </span>
                              ) : null}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                              {proj.targetBeneficiaries.toLocaleString()}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">
                              {proj.donorName?.trim() || '—'}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                              {(proj.plannedBudgetUsd ?? 0) > 0
                                ? formatCurrencyUsd(proj.plannedBudgetUsd ?? 0)
                                : '—'}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy)]">
                              {(proj.securedFundingUsd ?? 0) > 0
                                ? formatCurrencyUsd(proj.securedFundingUsd ?? 0)
                                : '—'}
                            </td>
                            <td className="py-3 px-4 text-[var(--color-slate-navy-muted)] max-w-xs truncate">
                              {proj.description || '—'}
                            </td>
                            <td className="sticky right-0 bg-[#faf9f6]/95 dark:bg-[#0e1c2c]/95 backdrop-blur-sm border-l border-[var(--color-ivory-border)] py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => startEditProject(proj)}
                                aria-label={`Edit row ${proj.name}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] hover:bg-[var(--color-forest-soft)] rounded mr-1 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteProject(proj)}
                                aria-label={`Delete project ${proj.name}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TABLE 2: EVENT ALBUMS */}
        {tableTab === 'events' && (
          <div className="overflow-x-auto">
            {albums.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-[var(--color-slate-navy-muted)]">No events recorded yet.</p>
                <button
                  type="button"
                  onClick={onAddEvent}
                  className="btn-gradient-primary mt-3 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Add First Event
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[var(--color-navy-solid)] text-white text-xs font-semibold">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-3">Event Title</th>
                    <th className="py-3 px-3">Project</th>
                    <th className="py-3 px-3">Place</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">New / Unique</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Returning</th>
                    <th className="py-3 px-3 whitespace-nowrap">Breakdown (F/M/C/Y/PwD)</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Spent (USD)</th>
                    <th className="py-3 px-3 whitespace-nowrap">Donor Source</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Photos</th>
                    <th className="py-3 px-3 whitespace-nowrap">Follow-Up Status</th>
                    <th className="py-3 px-3">Outcome Observed</th>
                    <th className="py-3 px-3">Description</th>
                    <th className="py-3 px-3">Cover URL</th>
                    <th className="sticky right-0 bg-[var(--color-navy-solid)] border-l border-white/15 py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-ivory-border)]">
                  {albums.map((alb) => {
                    const isEditing = editingAlbumId === alb.id && albumDraft;
                    const livePhotoCount = livePhotoCountByAlbumId.get(alb.id) ?? 0;
                    return (
                      <tr key={alb.id} className="hover:bg-[var(--color-ivory-soft)]/70 align-top transition-colors">
                        {isEditing ? (
                          <>
                            <td className="p-2.5">
                              <input
                                type="date"
                                aria-label="Edit event date"
                                value={albumDraft.eventDate}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, eventDate: e.target.value })
                                }
                                className="glass-input px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit event title"
                                value={albumDraft.title}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, title: e.target.value })
                                }
                                className="glass-input w-full min-w-[160px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <select
                                aria-label="Edit event project"
                                value={albumDraft.program}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, program: e.target.value })
                                }
                                className="glass-input px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              >
                                {Array.from(new Set([...projectNames, albumDraft.program])).map((name) => (
                                  <option key={name} value={name}>
                                    {name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit event place"
                                value={albumDraft.place}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, place: e.target.value })
                                }
                                className="glass-input w-full min-w-[130px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                aria-label="Edit new or unique people reached"
                                value={albumDraft.beneficiariesCount}
                                onChange={(e) =>
                                  setAlbumDraft({
                                    ...albumDraft,
                                    beneficiariesCount: Math.max(0, Number(e.target.value || 0)),
                                  })
                                }
                                className="glass-input w-20 px-2 py-1.5 text-xs text-right tabular-nums rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                aria-label="Edit returning participants"
                                value={albumDraft.returningParticipants ?? 0}
                                onChange={(e) =>
                                  setAlbumDraft({
                                    ...albumDraft,
                                    returningParticipants: Math.max(0, Number(e.target.value || 0)),
                                  })
                                }
                                className="glass-input w-20 px-2 py-1.5 text-xs text-right tabular-nums rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <div className="grid grid-cols-5 gap-1 min-w-[230px]">
                                <input
                                  type="number"
                                  min={0}
                                  title="Female"
                                  aria-label="Edit female count"
                                  value={albumDraft.femaleCount ?? 0}
                                  onChange={(e) =>
                                    setAlbumDraft({ ...albumDraft, femaleCount: Math.max(0, Number(e.target.value || 0)) })
                                  }
                                  className="glass-input px-1.5 py-1 text-[11px] text-right tabular-nums rounded focus:outline-none"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  title="Male"
                                  aria-label="Edit male count"
                                  value={albumDraft.maleCount ?? 0}
                                  onChange={(e) =>
                                    setAlbumDraft({ ...albumDraft, maleCount: Math.max(0, Number(e.target.value || 0)) })
                                  }
                                  className="glass-input px-1.5 py-1 text-[11px] text-right tabular-nums rounded focus:outline-none"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  title="Children"
                                  aria-label="Edit children count"
                                  value={albumDraft.childrenCount ?? 0}
                                  onChange={(e) =>
                                    setAlbumDraft({ ...albumDraft, childrenCount: Math.max(0, Number(e.target.value || 0)) })
                                  }
                                  className="glass-input px-1.5 py-1 text-[11px] text-right tabular-nums rounded focus:outline-none"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  title="Youth"
                                  aria-label="Edit youth count"
                                  value={albumDraft.youthCount ?? 0}
                                  onChange={(e) =>
                                    setAlbumDraft({ ...albumDraft, youthCount: Math.max(0, Number(e.target.value || 0)) })
                                  }
                                  className="glass-input px-1.5 py-1 text-[11px] text-right tabular-nums rounded focus:outline-none"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  title="PwD"
                                  aria-label="Edit PwD count"
                                  value={albumDraft.pwdCount ?? 0}
                                  onChange={(e) =>
                                    setAlbumDraft({ ...albumDraft, pwdCount: Math.max(0, Number(e.target.value || 0)) })
                                  }
                                  className="glass-input px-1.5 py-1 text-[11px] text-right tabular-nums rounded focus:outline-none"
                                />
                              </div>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                aria-label="Edit amount spent USD"
                                value={albumDraft.amountSpentUsd ?? 0}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, amountSpentUsd: Math.max(0, Number(e.target.value || 0)) })
                                }
                                className="glass-input w-24 px-2 py-1.5 text-xs text-right tabular-nums rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit donor source"
                                value={albumDraft.donorSource ?? ''}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, donorSource: e.target.value })
                                }
                                maxLength={140}
                                placeholder="Donor source"
                                className="glass-input w-full min-w-[120px] px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5 text-right tabular-nums text-xs text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                              {livePhotoCount}
                            </td>
                            <td className="p-2.5">
                              <select
                                aria-label="Edit follow-up status"
                                value={albumDraft.followUpStatus ?? 'Activity Completed'}
                                onChange={(e) =>
                                  setAlbumDraft({
                                    ...albumDraft,
                                    followUpStatus: e.target.value as FollowUpStatus,
                                  })
                                }
                                className="glass-input px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              >
                                {FOLLOW_UP_STATUS_OPTIONS.map((status) => (
                                  <option key={status} value={status}>
                                    {status} — {FOLLOW_UP_STATUS_GUIDE[status].timing}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit outcome observed"
                                value={albumDraft.outcomeObserved ?? ''}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, outcomeObserved: e.target.value })
                                }
                                required={
                                  FOLLOW_UP_STATUS_GUIDE[
                                    normalizeFollowUpStatus(albumDraft.followUpStatus)
                                  ].requiresOutcomeNote
                                }
                                placeholder={
                                  FOLLOW_UP_STATUS_GUIDE[
                                    normalizeFollowUpStatus(albumDraft.followUpStatus)
                                  ].requiresOutcomeNote
                                    ? 'Required: write observed result...'
                                    : 'Optional on Day 1...'
                                }
                                maxLength={1500}
                                className="glass-input w-full min-w-[170px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit event description"
                                value={albumDraft.description}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, description: e.target.value })
                                }
                                className="glass-input w-full min-w-[170px] px-2.5 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit event cover photo URL"
                                value={albumDraft.coverPhotoUrl}
                                onChange={(e) =>
                                  setAlbumDraft({ ...albumDraft, coverPhotoUrl: e.target.value })
                                }
                                className="glass-input w-full min-w-[140px] px-2.5 py-1.5 text-xs font-mono rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="sticky right-0 bg-[#faf9f6]/95 dark:bg-[#0e1c2c]/95 backdrop-blur-sm border-l border-[var(--color-ivory-border)] p-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isSavingRow}
                                onClick={() => {
                                  void commitAlbumRow(alb);
                                }}
                                aria-label={`Save ${alb.title}`}
                                className="btn-gradient-primary p-1.5 rounded-lg mr-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAlbumId(null);
                                  setAlbumDraft(null);
                                }}
                                aria-label="Cancel event edit"
                                className="btn-glass p-1.5 text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3 px-4 font-mono text-xs tabular-nums text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                              {alb.eventDate}
                            </td>
                            <td className="py-3 px-3 font-semibold text-[var(--color-slate-navy-ink)]">{alb.title}</td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)] whitespace-nowrap">{alb.program}</td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">{alb.place}</td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                              {alb.beneficiariesCount.toLocaleString()}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy-muted)]">
                              {(alb.returningParticipants ?? 0).toLocaleString()}
                            </td>
                            <td className="py-3 px-3 text-xs tabular-nums text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                              {formatEventDemographicsLabel(alb) || '—'}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy-ink)] whitespace-nowrap">
                              {(alb.amountSpentUsd ?? 0) > 0
                                ? formatCurrencyUsd(alb.amountSpentUsd ?? 0)
                                : '—'}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                              {alb.donorSource?.trim() || '—'}
                            </td>
                            <td className="py-3 px-3 text-right tabular-nums text-[var(--color-slate-navy-ink)] font-medium">
                              {livePhotoCount}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                                  isProvenOutcomeStatus(alb.followUpStatus)
                                    ? 'text-emerald-800 dark:text-emerald-300'
                                    : normalizeFollowUpStatus(alb.followUpStatus) === 'Early Change Seen'
                                      ? 'text-amber-800 dark:text-amber-300'
                                      : 'text-[var(--color-slate-navy-muted)]'
                                }`}
                              >
                                {normalizeFollowUpStatus(alb.followUpStatus)}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)] max-w-xs truncate">
                              {alb.outcomeObserved?.trim() || '—'}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-muted)] max-w-xs truncate">
                              {alb.description}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-[var(--color-slate-navy-muted)] max-w-[140px] truncate">
                              {alb.coverPhotoUrl || '—'}
                            </td>
                            <td className="sticky right-0 bg-[#faf9f6]/95 dark:bg-[#0e1c2c]/95 backdrop-blur-sm border-l border-[var(--color-ivory-border)] py-3 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => startEditAlbum(alb)}
                                aria-label={`Edit row ${alb.title}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] hover:bg-[var(--color-forest-soft)] rounded mr-1 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteAlbum(alb)}
                                aria-label={`Delete event ${alb.title}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TABLE 3: PHOTOS */}
        {tableTab === 'photos' && (
          <div className="overflow-x-auto">
            {photos.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm text-[var(--color-slate-navy-muted)]">No photos in archive yet.</p>
                <button
                  type="button"
                  onClick={onAddPhotos}
                  className="btn-gradient-primary mt-3 px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Upload First Photos
                </button>
              </div>
            ) : (
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[var(--color-navy-solid)] text-white text-xs font-semibold">
                  <tr>
                    <th className="py-3 px-4">File</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Event Album</th>
                    <th className="py-3 px-3">Place</th>
                    <th className="py-3 px-3">Caption</th>
                    <th className="py-3 px-3">Image URL</th>
                    <th className="sticky right-0 bg-[var(--color-navy-solid)] border-l border-white/15 py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-ivory-border)]">
                  {photos.map((ph) => {
                    const isEditing = editingPhotoId === ph.id && photoDraft;
                    const isReplacing = replacingPhotoId === ph.id;
                    return (
                      <tr key={ph.id} className="hover:bg-[var(--color-ivory-soft)]/70 align-top transition-colors">
                        {isEditing ? (
                          <>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit photo file name"
                                value={photoDraft.fileName}
                                onChange={(e) =>
                                  setPhotoDraft({ ...photoDraft, fileName: e.target.value })
                                }
                                className="glass-input w-full min-w-[110px] px-2 py-1.5 text-xs font-mono rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="date"
                                aria-label="Edit photo date"
                                value={photoDraft.takenDate}
                                onChange={(e) =>
                                  setPhotoDraft({ ...photoDraft, takenDate: e.target.value })
                                }
                                className="glass-input px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <select
                                aria-label="Edit photo event album"
                                value={photoDraft.albumId}
                                onChange={(e) =>
                                  setPhotoDraft({ ...photoDraft, albumId: e.target.value })
                                }
                                className="glass-input max-w-[155px] px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              >
                                {albums.map((a) => (
                                  <option key={a.id} value={a.id}>
                                    {a.title}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit photo place"
                                value={photoDraft.place}
                                onChange={(e) =>
                                  setPhotoDraft({ ...photoDraft, place: e.target.value })
                                }
                                className="glass-input w-full min-w-[105px] px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit photo caption"
                                value={photoDraft.caption}
                                onChange={(e) =>
                                  setPhotoDraft({ ...photoDraft, caption: e.target.value })
                                }
                                className="glass-input w-full min-w-[130px] px-2 py-1.5 text-xs rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                aria-label="Edit photo image URL"
                                value={photoDraft.imageUrl}
                                onChange={(e) =>
                                  setPhotoDraft({ ...photoDraft, imageUrl: e.target.value })
                                }
                                className="glass-input w-full min-w-[115px] px-2 py-1.5 text-xs font-mono rounded-lg focus:outline-none"
                              />
                            </td>
                            <td className="sticky right-0 bg-[#faf9f6]/95 dark:bg-[#0e1c2c]/95 backdrop-blur-sm border-l border-[var(--color-ivory-border)] p-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                disabled={isSavingRow}
                                onClick={() => {
                                  void commitPhotoRow(ph);
                                }}
                                aria-label={`Save ${ph.fileName}`}
                                className="btn-gradient-primary p-1.5 rounded-lg mr-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPhotoId(null);
                                  setPhotoDraft(null);
                                }}
                                aria-label="Cancel photo edit"
                                className="btn-glass p-1.5 text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3 px-4 font-mono text-xs text-[var(--color-slate-navy-ink)] whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <img
                                  src={ph.localPreviewUrl || ph.imageUrl}
                                  alt={ph.caption || ph.fileName}
                                  className="w-9 h-7 object-cover rounded border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] shrink-0"
                                />
                                <span className="truncate max-w-[130px]">{ph.fileName}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-xs tabular-nums text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                              {ph.takenDate}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">
                              {albumTitleLookup.get(ph.albumId) || ph.albumId}
                            </td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-ink)]">{ph.place || '—'}</td>
                            <td className="py-3 px-3 text-[var(--color-slate-navy-muted)] max-w-xs truncate">
                              {ph.caption || '—'}
                            </td>
                            <td className="py-3 px-3 font-mono text-[11px] text-[var(--color-slate-navy-muted)] max-w-[140px] truncate">
                              {ph.imageUrl}
                            </td>
                            <td className="sticky right-0 bg-[#faf9f6]/95 dark:bg-[#0e1c2c]/95 backdrop-blur-sm border-l border-[var(--color-ivory-border)] py-3 px-4 text-right whitespace-nowrap">
                              <label
                                title="Replace image file"
                                aria-label={`Replace file for ${ph.fileName}`}
                                className={`inline-flex p-1.5 text-[var(--color-muted-crimson)] hover:bg-[var(--color-crimson-soft)] rounded mr-1 cursor-pointer transition-colors ${
                                  isReplacing ? 'opacity-50 pointer-events-none' : ''
                                }`}
                              >
                                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => {
                                    void handleRowFileReplace(ph, e.target.files);
                                    e.target.value = '';
                                  }}
                                  className="sr-only"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => startEditPhoto(ph)}
                                aria-label={`Edit row ${ph.fileName}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] hover:bg-[var(--color-forest-soft)] rounded mr-1 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeletePhoto(ph)}
                                aria-label={`Delete photo ${ph.fileName}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 rounded transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TABLE 4: PAGE SETTINGS */}
        {tableTab === 'page' && (
          <form onSubmit={handleSavePageSettings} className="p-6 space-y-4 max-w-5xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                  Primary Cover Banner
                </span>
                <div className="relative h-24 w-full rounded-xl overflow-hidden bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] mb-2">
                  <img
                    src={coverPreviewUrl || pageCover}
                    alt="Cover preview"
                    className="w-full h-full object-cover"
                  />
                  <label className="btn-glass absolute bottom-2 right-2 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-slate-navy-ink)] rounded-lg cursor-pointer">
                    <Upload className="w-3 h-3" aria-hidden="true" />
                    <span>{coverFile ? coverFile.name : 'Replace Cover'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f || !f.type.startsWith('image/')) return;
                        setCoverFile(f);
                        if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
                        setCoverPreviewUrl(URL.createObjectURL(f));
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                <input
                  id="sheet-page-cover"
                  type="text"
                  aria-label="Cover Banner Image URL"
                  value={pageCover}
                  onChange={(e) => setPageCover(e.target.value)}
                  maxLength={1000}
                  className="glass-input w-full px-3 py-1.5 text-xs rounded-xl focus:outline-none"
                />
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
                  This changes the first cover only. Add and arrange the rotating slideshow in Edit Page Info.
                </p>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                  Organization Logo / Avatar
                </span>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-14 h-14 rounded-xl bg-[var(--color-navy-solid)] border border-[var(--color-forest-border)] overflow-hidden flex items-center justify-center shrink-0">
                    {logoPreviewUrl || pageLogo ? (
                      <img
                        src={logoPreviewUrl || pageLogo}
                        alt="Logo preview"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[11px] font-semibold text-white">Default</span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <label className="btn-glass inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl cursor-pointer">
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      <span>{logoFile ? logoFile.name : 'Replace Logo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f || !f.type.startsWith('image/')) return;
                          setLogoFile(f);
                          if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
                          setLogoPreviewUrl(URL.createObjectURL(f));
                        }}
                        className="sr-only"
                      />
                    </label>
                    {(pageLogo || logoFile) && (
                      <button
                        type="button"
                        onClick={() => {
                          setPageLogo('');
                          setLogoFile(undefined);
                          if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
                          setLogoPreviewUrl(null);
                        }}
                        className="btn-glass inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)] rounded-xl cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        <span>Reset</span>
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="sheet-page-logo"
                  type="text"
                  aria-label="Logo Image URL"
                  value={pageLogo}
                  onChange={(e) => setPageLogo(e.target.value)}
                  placeholder="Or paste logo image URL..."
                  maxLength={1000}
                  className="glass-input w-full px-3 py-1.5 text-xs rounded-xl focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sheet-page-name" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                  Organization / Page Name *
                </label>
                <input
                  id="sheet-page-name"
                  type="text"
                  value={pageName}
                  onChange={(e) => setPageName(e.target.value)}
                  maxLength={120}
                  className="glass-input w-full px-3.5 py-2 text-sm rounded-xl focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="sheet-page-hq" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                  Headquarters / Operating Region
                </label>
                <input
                  id="sheet-page-hq"
                  type="text"
                  value={pageHq}
                  onChange={(e) => setPageHq(e.target.value)}
                  maxLength={160}
                  className="glass-input w-full px-3.5 py-2 text-sm rounded-xl focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label htmlFor="sheet-page-tagline" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Tagline
              </label>
              <input
                id="sheet-page-tagline"
                type="text"
                value={pageTagline}
                onChange={(e) => setPageTagline(e.target.value)}
                maxLength={220}
                className="glass-input w-full px-3.5 py-2 text-sm rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sheet-page-mission" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Mission Statement
              </label>
              <textarea
                id="sheet-page-mission"
                rows={3}
                value={pageMission}
                onChange={(e) => setPageMission(e.target.value)}
                maxLength={1200}
                className="glass-input w-full px-3.5 py-2 text-sm rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="sheet-page-reporting-note"
                className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
              >
                Reporting Note (Optional)
              </label>
              <textarea
                id="sheet-page-reporting-note"
                rows={2}
                value={pageReportingNote}
                onChange={(e) => setPageReportingNote(e.target.value)}
                placeholder="Leave blank to automatically generate a live note from your Events."
                maxLength={600}
                className="glass-input w-full px-3.5 py-2 text-xs rounded-xl focus:outline-none"
              />
            </div>
            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingRow}
                className="btn-gradient-primary px-5 py-2 text-sm font-semibold rounded-xl disabled:opacity-50 cursor-pointer"
              >
                {isSavingRow ? 'Saving...' : 'Save Page_Info Row'}
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
