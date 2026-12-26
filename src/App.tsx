import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  FileSpreadsheet,
  FolderOpen,
  ImagePlus,
  Loader2,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  isGoogleApiAuthError,
  logout,
  viewerGoogleSignIn,
} from './firebase';
import {
  deleteDriveFile,
  ensureAppSheetPhotosFolder,
  ensureDriveImageCopy,
  ensureDriveFolder,
  extractDriveFileIdFromUrl,
  hashDriveImageContent,
  grantDriveFileReader,
  removeDriveFilePublicAccess,
  removeDriveFileReader,
  resolveAppSheetImageFile,
  trashDriveFile,
  uploadPhotoToDrive,
} from './services/drive';
import {
  createLinkedSpreadsheet,
  inspectSpreadsheet,
  pullAllFromSpreadsheet,
  pushAllToSpreadsheet,
} from './services/sheets';
import {
  checkPageAvailable,
  clearActivityEvents,
  clearTrashItemsDocs,
  deleteTrashItemDoc,
  deleteViewerAccessRequest,
  ensureViewerAccessConfig,
  getShareLinkInfo,
  hasViewerAccessRequest,
  isFirestorePermissionDeniedError,
  isFirestoreQuotaError,
  listViewerAccessRequests,
  loadActivityEvents,
  loadPageBundle,
  loadTrashItems,
  moveAlbumToTrashDocs,
  movePhotoToTrashDocs,
  moveProjectToTrashDocs,
  addViewerEmail,
  approveViewerAccessRequest,
  recordActivityEvent,
  removeViewerEmail,
  requestViewerAccess,
  restoreTrashItemDocs,
  saveAlbumDoc,
  saveNgoPageDoc,
  savePhotoDoc,
  saveProjectDoc,
  syncShareLinkDoc,
  upsertAlbumDoc,
  upsertPhotoDoc,
  upsertProjectDoc,
  type ViewerAccessRequest,
} from './services/firestoreArchive';
import { createRefreshGate } from './utils/refreshGate';
import { SEED_ALBUMS, SEED_PAGE, SEED_PHOTOS, SEED_PROJECTS } from './data/seedData';
import type {
  AnnualTargetFormInput,
  ActivityAction,
  ActivityEvent,
  ActivityTargetType,
  AlbumFormInput,
  AlbumPhoto,
  AppTab,
  BatchUploadProgressState,
  EventAlbum,
  NgoPage,
  NgoProject,
  ProjectFormInput,
  TrashItem,
  UploadProgressItem,
} from './types';
import {
  computeAnnualSummaryStats,
  computeArchiveOverview,
  computeBudgetAndDonorSummary,
  computeScopedProjectTargetBreakdown,
  appSheetImageReference,
  annualTargetId,
  buildAlbumDirectUrl,
  diffSyncedRecords,
  formatCurrencyUsd,
  hasSyncedRecordChanged,
  filterAndSortAlbums,
  formatViewerSignInError,
  generateSafeId,
  getAvailableYears,
  getPageCoverImageUrls,
  getProjectNamesList,
  isProvenOutcomeStatus,
  isUnresolvedAppSheetPhoto,
  mergePulledAlbumsWithExisting,
  mergePulledProjectsWithExisting,
  normalizeCoverImageUrls,
  normalizeFollowUpStatus,
  parseAlbumIdFromSearch,
  parseShareIdFromSearch,
  resolveCanonicalProgramName,
  sanitizeDriveFolderName,
  updateAlbumQueryParam,
  validateAnnualTargetInput,
} from './utils/reportLogic';
import { copyTextToClipboard } from './utils/clipboard';
import {
  buildAlbumTrashItem,
  buildPhotoTrashItem,
  buildProjectTrashItem,
  computeRestoreTrashState,
} from './utils/trashLogic';
import {
  ACTIVITY_ADMIN_EMAIL,
  canViewActivityDashboard,
  computeUploadBatchProgress,
} from './utils/activityLogic';
import { compressAvatarToDataUrl } from './utils/avatarUtils';
import { findExactPhotoDuplicate, normalizeContentHash } from './utils/photoDuplicateLogic';
import { runWithConcurrency } from './utils/asyncPool';
import { TopBar } from './components/TopBar';
import { PageProfileHeader } from './components/PageProfileHeader';
import { AlbumFeedCard } from './components/AlbumFeedCard';
import { AlbumReportView } from './components/AlbumReportView';
import { AllPhotosGrid } from './components/AllPhotosGrid';
import { ProjectLocationsView } from './components/ProjectLocationsView';
import { TeamCommunityHub } from './components/TeamCommunityHub';
import { AboutArchivePage } from './components/AboutArchivePage';
import { AnnualSummaryView } from './components/AnnualSummaryView';
import { SheetDataWorkspace } from './components/SheetDataWorkspace';
import { ActivityDashboard, type SystemHealthIssue } from './components/ActivityDashboard';
import { PhotoProtectionProvider } from './components/PhotoProtectionContext';
import { buildWatermarkLabel } from './utils/photoProtection';
import type { VerifiedBackupResult } from './utils/backupCrypto';
import { PhotoLightboxModal } from './components/PhotoLightboxModal';
import { EventAlbumModal } from './components/EventAlbumModal';
import { ProjectModal } from './components/ProjectModal';
import {
  UploadPhotosModal,
  type StagedPhotoFile,
  type UploadPhotosResult,
} from './components/UploadPhotosModal';
import { ShareModal } from './components/ShareModal';
import { EditPageModal } from './components/EditPageModal';
import { ArchiveSearchModal } from './components/ArchiveSearchModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { AccessGate } from './components/AccessGate';
import { ArchiveWelcomeGate } from './components/ArchiveWelcomeGate';
import { HowToUseModal } from './components/HowToUseModal';
import { TrashModal } from './components/TrashModal';
import { AnnualTargetsModal } from './components/AnnualTargetsModal';
import {
  applyThemeToDocument,
  persistThemeMode,
  resolveInitialTheme,
  toggleThemeMode,
  type ThemeMode,
} from './utils/theme';

const LOCAL_TRASH_STORAGE_KEY = 'horizon_trash_v1';
const LOCAL_ACTIVITY_STORAGE_KEY = 'horizon_activity_events_v1';
const ANON_VISITOR_KEY_STORAGE = 'horizon_visitor_key_v1';
const SESSION_ID_STORAGE = 'horizon_session_id_v1';

function isArchiveOwnerEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === ACTIVITY_ADMIN_EMAIL;
}

const MONTH_FILTER_OPTIONS = [
  { value: '01', label: 'January' },
  { value: '02', label: 'February' },
  { value: '03', label: 'March' },
  { value: '04', label: 'April' },
  { value: '05', label: 'May' },
  { value: '06', label: 'June' },
  { value: '07', label: 'July' },
  { value: '08', label: 'August' },
  { value: '09', label: 'September' },
  { value: '10', label: 'October' },
  { value: '11', label: 'November' },
  { value: '12', label: 'December' },
] as const;

function getOrCreateAnonVisitorKey(): string {
  try {
    const existing = localStorage.getItem(ANON_VISITOR_KEY_STORAGE);
    if (existing && existing.length <= 120) return existing;
    const fresh = generateSafeId('anon');
    localStorage.setItem(ANON_VISITOR_KEY_STORAGE, fresh);
    return fresh;
  } catch {
    return generateSafeId('anon');
  }
}

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_ID_STORAGE);
    if (existing && existing.length <= 80) return existing;
    const fresh = generateSafeId('ses');
    sessionStorage.setItem(SESSION_ID_STORAGE, fresh);
    return fresh;
  } catch {
    return generateSafeId('ses');
  }
}

type PendingConfirm =
  | { kind: 'delete-album'; album: EventAlbum }
  | { kind: 'delete-photo'; photo: AlbumPhoto }
  | { kind: 'delete-project'; project: NgoProject }
  | { kind: 'permanent-delete-trash'; item: TrashItem }
  | { kind: 'empty-trash' }
  | { kind: 'clear-activity' }
  | { kind: 'remove-viewer'; email: string }
  | { kind: 'push-overwrite-sheet'; spreadsheetId: string }
  | null;

export default function App() {
  const aboutRef = useRef<HTMLDivElement | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);
  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = toggleThemeMode(prev);
      persistThemeMode(next);
      return next;
    });
  }, []);

  // Auth & Workspace State
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isCloudSynced, setIsCloudSynced] = useState(false);
  const [isLoadingPage, setIsLoadingPage] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
    actionLabel?: string;
    onAction?: () => void;
    secondaryLabel?: string;
    onSecondary?: () => void;
  } | null>(null);
  const [isBrowserOnline, setIsBrowserOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [lastSystemCheckAt, setLastSystemCheckAt] = useState<string | null>(null);
  const [systemHealthIssues, setSystemHealthIssues] = useState<SystemHealthIssue[]>([]);
  const [isCheckingSystemHealth, setIsCheckingSystemHealth] = useState(false);

  // Share / View-Only State
  const [shareSlugFromUrl] = useState<string | null>(() =>
    parseShareIdFromSearch(window.location.search)
  );
  const [isPreviewingShare, setIsPreviewingShare] = useState<boolean>(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return (
        sp.has('preview') ||
        sp.get('demo') === 'true' ||
        localStorage.getItem('horizon_preview_mode') === 'true'
      );
    } catch {
      return false;
    }
  });
  const [shareNotFound, setShareNotFound] = useState(false);
  const [shareNotFoundReason, setShareNotFoundReason] = useState<string | null>(null);
  const [shareRetryCount, setShareRetryCount] = useState(0);
  const [sharePageId, setSharePageId] = useState<string | null>(null);
  const [hasShareAccess, setHasShareAccess] = useState(false);
  const [shareRequestSent, setShareRequestSent] = useState(false);
  const [shareAccessMessage, setShareAccessMessage] = useState<string | null>(null);
  const [allowedViewerEmails, setAllowedViewerEmails] = useState<string[]>([]);
  const [pendingAccessRequests, setPendingAccessRequests] = useState<ViewerAccessRequest[]>([]);
  const [isViewerAccessLoading, setIsViewerAccessLoading] = useState(false);
  const [isRefreshingShared, setIsRefreshingShared] = useState(false);
  const [rootAccessMessage, setRootAccessMessage] = useState<string | null>(null);

  // Core NGO Archive State
  const [page, setPage] = useState<NgoPage>(() => {
    try {
      const savedMapJson = localStorage.getItem('horizon_field_map_layout_v1');
      return savedMapJson ? { ...SEED_PAGE, mapLayoutJson: savedMapJson } : SEED_PAGE;
    } catch {
      return SEED_PAGE;
    }
  });
  const [projects, setProjects] = useState<NgoProject[]>(SEED_PROJECTS);
  const [albums, setAlbums] = useState<EventAlbum[]>(SEED_ALBUMS);
  const [photos, setPhotos] = useState<AlbumPhoto[]>(SEED_PHOTOS);
  const [trashItems, setTrashItems] = useState<TrashItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_TRASH_STORAGE_KEY);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as unknown;
      return Array.isArray(parsed) ? (parsed as TrashItem[]) : [];
    } catch {
      return [];
    }
  });
  const [trashModalOpen, setTrashModalOpen] = useState(false);
  const [busyTrashId, setBusyTrashId] = useState<string | null>(null);
  const [isTrashBulkBusy, setIsTrashBulkBusy] = useState(false);
  const [confirmProgress, setConfirmProgress] = useState<{
    label: string;
    completed?: number;
    total?: number;
  } | null>(null);

  // Activity Analytics & Tracking State (loaded strictly from Firestore for the archive admin)
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);
  const [isLoadingActivity, setIsLoadingActivity] = useState(false);
  const [isClearingActivity, setIsClearingActivity] = useState(false);
  const sessionIdRef = useRef<string>(getOrCreateSessionId());
  const anonVisitorKeyRef = useRef<string>(getOrCreateAnonVisitorKey());
  const lastTrackedArchiveKeyRef = useRef<string | null>(null);
  const lastTrackedReportIdRef = useRef<string | null>(null);

  // Sheet polling intentionally works from the owner's signed-in browser. Keep
  // the latest workspace values in refs so a scheduled pull never overwrites a
  // newer page state captured by an older render.
  const pageRef = useRef(page);
  const userRef = useRef<User | null>(user);
  const cloudSyncedRef = useRef(isCloudSynced);
  const projectsRef = useRef(projects);
  const albumsRef = useRef(albums);
  const photosRef = useRef(photos);
  const sheetPullInProgressRef = useRef(false);
  const sharedRefreshGateRef = useRef(createRefreshGate());
  // AppSheet rows remain in Sheets for review. This set prevents a known exact
  // duplicate from being repeatedly downloaded and announced on every poll.
  const ignoredAppSheetDuplicateIdsRef = useRef(new Set<string>());
  pageRef.current = page;
  userRef.current = user;
  cloudSyncedRef.current = isCloudSynced;
  projectsRef.current = projects;
  albumsRef.current = albums;
  photosRef.current = photos;

  // Google Sheets & Drive Sync State
  const [autoSyncSheet, setAutoSyncSheet] = useState(true);
  const [isSyncingSheet, setIsSyncingSheet] = useState(false);
  const [isCreatingDriveFolders, setIsCreatingDriveFolders] = useState(false);
  const [isPreparingAppSheetPhotos, setIsPreparingAppSheetPhotos] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [recentTeamUpdates, setRecentTeamUpdates] = useState<{
    albums: EventAlbum[];
    photosAdded: number;
    syncedAt: string;
  } | null>(null);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState<AppTab>('albums');
  const [reportAlbumId, setReportAlbumId] = useState<string | null>(null);
  const [pendingAlbumIdFromUrl, setPendingAlbumIdFromUrl] = useState<string | null>(() =>
    parseAlbumIdFromSearch(window.location.search)
  );
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [programFilter, setProgramFilter] = useState<string>('all');
  const [provenOnlyFilter, setProvenOnlyFilter] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [archiveSearchOpen, setArchiveSearchOpen] = useState(false);
  const [visibleAlbumLimit, setVisibleAlbumLimit] = useState<number>(18);
  const [showSidebar, setShowSidebar] = useState<boolean>(true);
  const [sidebarPanels, setSidebarPanels] = useState({
    about: false,
    projects: false,
    totals: false,
  });

  useEffect(() => {
    setVisibleAlbumLimit(18);
  }, [yearFilter, monthFilter, programFilter, searchQuery, provenOnlyFilter]);

  // Month is intentionally an Event Albums filter. Other sections retain their
  // existing year/project scope so their own reports never look incomplete.
  useEffect(() => {
    if (activeTab !== 'albums' && monthFilter !== 'all') {
      setMonthFilter('all');
    }
  }, [activeTab, monthFilter]);

  const toggleSidebarPanel = (panel: keyof typeof sidebarPanels) => {
    setSidebarPanels((current) => ({ ...current, [panel]: !current[panel] }));
  };

  const openSidebarWithSection = (section?: keyof typeof sidebarPanels | 'filters') => {
    setShowSidebar(true);
    if (section && section !== 'filters') {
      setSidebarPanels((current) => ({ ...current, [section]: true }));
    }
  };

  // Modals
  const [lightboxState, setLightboxState] = useState<{
    albumId: string;
    index: number;
  } | null>(null);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [editingAlbum, setEditingAlbum] = useState<EventAlbum | null>(null);
  const [isSavingAlbum, setIsSavingAlbum] = useState(false);

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<NgoProject | null>(null);
  const [prefillProjectLead, setPrefillProjectLead] = useState<string | undefined>(undefined);
  const [selectedCoordinatorKey, setSelectedCoordinatorKey] = useState<string | null>(null);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [annualTargetsModalOpen, setAnnualTargetsModalOpen] = useState(false);
  const [isSavingAnnualTarget, setIsSavingAnnualTarget] = useState(false);

  const openCoordinatorHub = (coordinatorName?: string) => {
    const clean = (coordinatorName ?? '').trim();
    setSelectedCoordinatorKey(clean ? clean.toLowerCase() : null);
    setProgramFilter('all');
    setReportAlbumId(null);
    setActiveTab('teams');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadTargetAlbumId, setUploadTargetAlbumId] = useState<string | null>(null);

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [isUpdatingShare, setIsUpdatingShare] = useState(false);

  const [editPageModalOpen, setEditPageModalOpen] = useState(false);
  const [isSavingPage, setIsSavingPage] = useState(false);
  const [howToUseOpen, setHowToUseOpen] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);
  const [isConfirmMinimized, setIsConfirmMinimized] = useState(false);

  const isViewOnly = Boolean(shareSlugFromUrl) || isPreviewingShare;
  const canViewActivity = canViewActivityDashboard({
    isViewOnly,
    isCloudSynced,
    userUid: user?.uid,
    userEmail: user?.email,
    pageOwnerId: page.ownerId,
  });

  useEffect(() => {
    const updateNetworkStatus = () => setIsBrowserOnline(navigator.onLine);
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    return () => {
      window.removeEventListener('online', updateNetworkStatus);
      window.removeEventListener('offline', updateNetworkStatus);
    };
  }, []);

  useEffect(() => {
    if (isCloudSynced || isViewOnly) return;
    try {
      localStorage.setItem(LOCAL_TRASH_STORAGE_KEY, JSON.stringify(trashItems));
    } catch {
      // Ignore storage quota errors in local preview
    }
  }, [trashItems, isCloudSynced, isViewOnly]);

  useEffect(() => {
    if (!canViewActivity) {
      setActivityEvents((prev) => (prev.length > 0 ? [] : prev));
    }
  }, [canViewActivity]);

  useEffect(() => {
    if (!isConfirmBusy) setIsConfirmMinimized(false);
  }, [isConfirmBusy]);

  useEffect(() => {
    if (isViewOnly && activeTab === 'sheet') {
      setActiveTab('albums');
    } else if (activeTab === 'activity' && !canViewActivity) {
      setActiveTab('albums');
    }
  }, [isViewOnly, activeTab, canViewActivity]);

  const refreshActivityEvents = useCallback(
    async (overridePageId?: string) => {
      const activeUser = userRef.current;
      const targetPageId = overridePageId ?? activeUser?.uid;
      if (!targetPageId || !activeUser || (!cloudSyncedRef.current && !overridePageId)) return;
      if (
        activeUser.uid !== targetPageId ||
        (activeUser.email ?? '').trim().toLowerCase() !== ACTIVITY_ADMIN_EMAIL
      ) {
        setActivityEvents([]);
        return;
      }
      setIsLoadingActivity(true);
      try {
        const items = await loadActivityEvents(targetPageId, 1000);
        setActivityEvents(items);
      } catch {
        // Non-blocking: leave current activity list visible
      } finally {
        setIsLoadingActivity(false);
      }
    },
    []
  );

  const trackActivity = useCallback(
    (input: {
      action: ActivityAction;
      targetType: ActivityTargetType;
      targetId: string;
      targetTitle: string;
    }) => {
      const activeUser = userRef.current;
      const isSharedViewerSession = Boolean(shareSlugFromUrl && hasShareAccess && sharePageId);
      const source = shareSlugFromUrl && !isPreviewingShare ? 'shared_link' : 'owner';
      const actorEmail = (activeUser?.email ?? '').trim().toLowerCase();
      const actorName =
        (activeUser?.displayName ?? '').trim() ||
        (actorEmail ? actorEmail.split('@')[0] : 'Anonymous Visitor');
      const visitorKey = activeUser?.uid ? `user:${activeUser.uid}` : anonVisitorKeyRef.current;

      const event: ActivityEvent = {
        id: generateSafeId('act'),
        ownerId: isSharedViewerSession && sharePageId ? sharePageId : activeUser?.uid ?? pageRef.current.ownerId,
        action: input.action,
        targetType: input.targetType,
        targetId: (input.targetId || 'archive').slice(0, 128),
        targetTitle: (input.targetTitle || pageRef.current.name || 'Archive').slice(0, 240),
        actorId: activeUser?.uid ?? '',
        actorEmail,
        actorName: actorName.slice(0, 120),
        visitorKey: visitorKey.slice(0, 160),
        sessionId: sessionIdRef.current.slice(0, 80),
        source,
        occurredAt: new Date().toISOString(),
      };

      if (activeUser && (cloudSyncedRef.current || isSharedViewerSession)) {
        const targetPageId = isSharedViewerSession && sharePageId ? sharePageId : activeUser.uid;
        const isAdminOwner =
          !isSharedViewerSession &&
          activeUser.uid === pageRef.current.ownerId &&
          actorEmail === ACTIVITY_ADMIN_EMAIL;
        if (isAdminOwner) {
          setActivityEvents((prev) => [event, ...prev].slice(0, 1000));
        }
        void recordActivityEvent(targetPageId, event).catch(() => {
          // Never interrupt user actions if telemetry fails
        });
      }
    },
    [hasShareAccess, isPreviewingShare, sharePageId, shareSlugFromUrl]
  );

  // Track archive view once per page + session when loaded.
  useEffect(() => {
    if (!authReady || isLoadingPage) return;
    if (shareSlugFromUrl && !hasShareAccess) return;
    const targetId = shareSlugFromUrl && sharePageId ? sharePageId : page.id || 'archive';
    const trackKey = `${targetId}:${sessionIdRef.current}:${shareSlugFromUrl ? 'shared' : 'owner'}`;
    if (lastTrackedArchiveKeyRef.current === trackKey) return;
    lastTrackedArchiveKeyRef.current = trackKey;
    trackActivity({
      action: 'view',
      targetType: 'archive',
      targetId,
      targetTitle: page.name || 'NGO Field Work Archive',
    });
  }, [authReady, isLoadingPage, shareSlugFromUrl, hasShareAccess, sharePageId, page.id, page.name, trackActivity]);

  // Track album report view when opened.
  useEffect(() => {
    if (!reportAlbumId) {
      lastTrackedReportIdRef.current = null;
      return;
    }
    if (lastTrackedReportIdRef.current === reportAlbumId) return;
    const alb = albums.find((a) => a.id === reportAlbumId);
    if (!alb) return;
    lastTrackedReportIdRef.current = reportAlbumId;
    trackActivity({
      action: 'view',
      targetType: 'report',
      targetId: alb.id,
      targetTitle: alb.title,
    });
  }, [reportAlbumId, albums, trackActivity]);

  // Load fresh activity history whenever the owner opens the Activity tab.
  useEffect(() => {
    if (activeTab === 'activity' && canViewActivity && user) {
      void refreshActivityEvents(user.uid);
    }
  }, [activeTab, canViewActivity, user, refreshActivityEvents]);

  const handleGoogleApiAuthFailure = useCallback((error: unknown): boolean => {
    if (!isGoogleApiAuthError(error)) return false;
    clearAccessToken();
    setAccessToken(null);
    setStatusBanner({
      type: 'error',
      text:
        'Your Google connection expired. Select “Connect / Reconnect Google Drive” in Sheet & Data, then try again. Your archive, protected share link, and approved viewers are unchanged.',
    });
    return true;
  }, []);

  // Helper to auto-push edits to linked Google Sheet
  const syncSheetIfLinked = useCallback(
    async (
      nextPage: NgoPage,
      nextProjects: NgoProject[],
      nextAlbums: EventAlbum[],
      nextPhotos: AlbumPhoto[]
    ) => {
      const token = getAccessToken();
      if (!autoSyncSheet || !nextPage.spreadsheetId || !token) return;
      try {
        await pushAllToSpreadsheet({
          accessToken: token,
          spreadsheetId: nextPage.spreadsheetId,
          page: nextPage,
          projects: nextProjects,
          albums: nextAlbums,
          photos: nextPhotos,
          annualTargets: nextPage.annualTargets ?? [],
        });
      } catch (err) {
        if (handleGoogleApiAuthFailure(err)) return;
        setStatusBanner({
          type: 'error',
          text:
            err instanceof Error
              ? `Saved locally, but Google Sheet auto-sync failed: ${err.message}`
              : 'Saved locally, but Google Sheet auto-sync failed.',
        });
      }
    },
    [autoSyncSheet, handleGoogleApiAuthFailure]
  );

  const refreshViewerManagement = useCallback(async (pageId: string) => {
    setIsViewerAccessLoading(true);
    try {
      const [config, requests] = await Promise.all([
        ensureViewerAccessConfig(pageId),
        listViewerAccessRequests(pageId),
      ]);
      setAllowedViewerEmails(config.allowedEmails.sort((a, b) => a.localeCompare(b)));
      setPendingAccessRequests(requests);
    } finally {
      setIsViewerAccessLoading(false);
    }
  }, []);

  // A protected share link first asks the visitor to sign in. The page bundle is
  // fetched only after Firestore confirms that Gmail account is on the owner list.
  useEffect(() => {
    if (!shareSlugFromUrl || !authReady) return;
    let cancelled = false;
    setHasShareAccess(false);
    setShareNotFound(false);
    setShareNotFoundReason(null);
    setShareRequestSent(false);
    setShareAccessMessage(null);

    if (!user) {
      setIsLoadingPage(false);
      return () => {
        cancelled = true;
      };
    }

    setIsLoadingPage(true);
    const run = async () => {
      try {
        const shareInfo = await getShareLinkInfo(shareSlugFromUrl, { preferServer: true });
        if (!shareInfo) {
          if (!cancelled) {
            setShareNotFoundReason(
              'This share link was not found in the archive. The owner may not have enabled sharing yet or may have replaced the link.'
            );
            setShareNotFound(true);
          }
          return;
        }
        if (!shareInfo.active) {
          if (!cancelled) {
            setShareNotFoundReason(
              'This share link was turned off or replaced by the owner. Ask the owner to copy the latest link from Share View-Only.'
            );
            setShareNotFound(true);
          }
          return;
        }
        if (cancelled) return;
        setSharePageId(shareInfo.pageId);

        try {
          const bundle = await loadPageBundle(shareInfo.pageId, { preferServer: true });
          if (!bundle || !bundle.page.isPublicShared) {
            if (!cancelled) {
              setShareNotFoundReason(
                'Sharing is currently turned off for this archive. Ask the owner to click Enable Link in Share View-Only.'
              );
              setShareNotFound(true);
            }
            return;
          }
          if (cancelled) return;
          setPage(bundle.page);
          setProjects(bundle.projects);
          setAlbums(bundle.albums);
          setPhotos(bundle.photos);
          sharedRefreshGateRef.current.noteLoaded();
          setTrashItems([]);
          setShareNotFound(false);
          setShareNotFoundReason(null);
          setHasShareAccess(true);
        } catch (bundleErr) {
          if (!isFirestorePermissionDeniedError(bundleErr)) {
            if (cancelled) return;
            setShareRequestSent(false);
            setShareAccessMessage(
              bundleErr instanceof Error
                ? `Could not load the latest archive right now. Please try again. (${bundleErr.message.slice(0, 120)})`
                : 'Could not load the latest archive right now. Please try again.'
            );
            setShareNotFound(false);
            return;
          }
          try {
            const requested = await hasViewerAccessRequest(shareInfo.pageId, user.uid);
            if (cancelled) return;
            setShareRequestSent(requested);
            setShareAccessMessage(
              requested
                ? 'Your request is waiting for the archive owner.'
                : 'Your Google account has not been approved yet.'
            );
          } catch {
            if (cancelled) return;
            setShareRequestSent(false);
            setShareAccessMessage(
              'Your Google account has not been approved yet. Tap Request view access below or try again.'
            );
          }
          setShareNotFound(false);
        }
      } catch (lookupErr) {
        if (!cancelled) {
          const isDenied = isFirestorePermissionDeniedError(lookupErr);
          const unverifiedNote = !user.emailVerified ? ' Your Google email is not marked verified.' : '';
          setShareNotFoundReason(
            isDenied
              ? `Could not verify this share link with ${user.email || 'this Google account'} (permission denied).${unverifiedNote}`
              : 'Could not reach the archive right now to verify this share link. Check your internet connection and tap Retry.'
          );
          setShareNotFound(true);
        }
      } finally {
        if (!cancelled) setIsLoadingPage(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [authReady, shareRetryCount, shareSlugFromUrl, user]);

  // A visitor with access to the protected link receives the latest archive
  // without needing a new link. Fetch straight from Firestore servers on manual
  // refresh, tab focus/visibility, and a periodic interval.
  const refreshSharedArchive = useCallback(
    async (options?: { manual?: boolean }) => {
      if (!shareSlugFromUrl || !hasShareAccess || !sharePageId) return;
      const gate = sharedRefreshGateRef.current;
      if (!gate.start(Boolean(options?.manual), document.visibilityState === 'visible')) return;
      if (options?.manual) setIsRefreshingShared(true);
      let quotaExceeded = false;
      try {
        const bundle = await loadPageBundle(sharePageId, { preferServer: true });
        if (!bundle) return;
        setPage(bundle.page);
        setProjects(bundle.projects);
        setAlbums(bundle.albums);
        setPhotos(bundle.photos);
        if (options?.manual) {
          setStatusBanner({
            type: 'success',
            text: `Refreshed latest archive: ${bundle.projects.length} project(s), ${bundle.albums.length} event(s), and ${bundle.photos.length} photo(s).`,
          });
        }
      } catch (err) {
        quotaExceeded = isFirestoreQuotaError(err);
        if (options?.manual) {
          setStatusBanner({
            type: 'error',
            text: isFirestorePermissionDeniedError(err)
              ? 'Your access to this shared archive is no longer active.'
              : quotaExceeded
                ? 'The database is temporarily at its usage limit. Your current view remains available; try again after the quota resets.'
                : 'Could not refresh the latest archive right now. Please try again.',
          });
        }
      } finally {
        gate.finish(quotaExceeded);
        if (options?.manual) setIsRefreshingShared(false);
      }
    },
    [hasShareAccess, sharePageId, shareSlugFromUrl]
  );

  useEffect(() => {
    if (!shareSlugFromUrl || !authReady || !user || !hasShareAccess || !sharePageId) return;

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshSharedArchive();
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void refreshSharedArchive();
    }, 120_000);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [authReady, hasShareAccess, refreshSharedArchive, sharePageId, shareSlugFromUrl, user]);

  const loadOrCreateUserWorkspace = useCallback(
    async (signedInUser: User, oauthToken?: string | null) => {
      setIsLoadingPage(true);
      try {
        const existing = await loadPageBundle(signedInUser.uid);
        if (existing) {
          let nextPage = existing.page;
          let nextAlbums = existing.albums;

          if (oauthToken) {
            try {
              let rootId = nextPage.driveRootFolderId;
              if (!rootId) {
                rootId = await ensureDriveFolder(oauthToken, 'NGO Field Albums');
                nextPage = { ...nextPage, driveRootFolderId: rootId };
                await saveNgoPageDoc(nextPage, false);
              }
              const albumsMissingFolder = nextAlbums.filter((a) => !a.driveFolderId);
              if (rootId && albumsMissingFolder.length > 0) {
                const updatedList: EventAlbum[] = [];
                for (const alb of nextAlbums) {
                  if (alb.driveFolderId) {
                    updatedList.push(alb);
                    continue;
                  }
                  const folderId = await ensureDriveFolder(
                    oauthToken,
                    sanitizeDriveFolderName(alb.eventDate, alb.title),
                    rootId
                  );
                  const updatedAlb = { ...alb, driveFolderId: folderId };
                  await saveAlbumDoc(signedInUser.uid, updatedAlb, false);
                  updatedList.push(updatedAlb);
                }
                nextAlbums = updatedList;
              }
            } catch {
              // Drive folder creation can also be triggered later from Sheet & Data or upload
            }
          }

          setPage(nextPage);
          setProjects(existing.projects);
          setAlbums(nextAlbums);
          setPhotos(existing.photos);
          try {
            const loadedTrash = await loadTrashItems(signedInUser.uid);
            setTrashItems(loadedTrash);
          } catch {
            setTrashItems([]);
          }
          setIsCloudSynced(true);
          // Self-heal missing/inactive shareLinks record whenever the owner's page is shared.
          if (nextPage.isPublicShared && nextPage.shareId) {
            void syncShareLinkDoc(signedInUser.uid, nextPage.id, nextPage.shareId, true).catch(() => {
              // Non-blocking: owner can still toggle sharing from Share View-Only.
            });
          }
          if (
            signedInUser.uid === nextPage.ownerId &&
            (signedInUser.email ?? '').trim().toLowerCase() === ACTIVITY_ADMIN_EMAIL
          ) {
            void refreshActivityEvents(nextPage.id);
          } else {
            setActivityEvents([]);
          }
          await refreshViewerManagement(nextPage.id);
          return;
        }

        let rootFolderId = '';
        if (oauthToken) {
          try {
            rootFolderId = await ensureDriveFolder(oauthToken, 'NGO Field Albums');
          } catch {
            rootFolderId = '';
          }
        }

        const displayOrg = signedInUser.displayName
          ? `${signedInUser.displayName}'s NGO Field Work Update`
          : 'NGO Field Work Update';
        const freshPage: NgoPage = {
          id: signedInUser.uid,
          ownerId: signedInUser.uid,
          name: displayOrg.slice(0, 120),
          tagline: 'Event photo archive & annual field report',
          mission:
            'Documenting community initiatives, field events, dates, and locations for transparent annual reporting.',
          headquarters: 'Regional Field Office',
          coverImageUrl: SEED_PAGE.coverImageUrl,
          driveRootFolderId: rootFolderId,
          spreadsheetId: '',
          spreadsheetTitle: '',
          shareId: generateSafeId('ngo'),
          isPublicShared: false,
        };
        await saveNgoPageDoc(freshPage, true);
        setPage(freshPage);
        setProjects([]);
        setAlbums([]);
        setPhotos([]);
        setTrashItems([]);
        setIsCloudSynced(true);
        setActivityEvents([]);
        await refreshViewerManagement(freshPage.id);
        setStatusBanner({
          type: 'success',
          text: rootFolderId
            ? 'Connected! Your "NGO Field Albums" folder in Google Drive is ready.'
            : 'Connected to your personal cloud archive.',
        });
      } catch (err) {
        setStatusBanner({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Signed in, but could not load your cloud archive.',
        });
      } finally {
        setIsLoadingPage(false);
      }
    },
    [refreshViewerManagement, refreshActivityEvents]
  );

  // Keep Firebase authentication active for both owner mode and protected share links.
  useEffect(() => {
    const unsubscribe = initAuth(({ user: authUser, accessToken: token, ready }) => {
      setUser(authUser);
      setAccessToken(token);
      // The plain published URL is a private welcome screen. Only the archive
      // owner can load a management workspace there; invited viewers must use
      // their protected ?share= link so we never create an empty workspace for
      // an unapproved visitor or expose seed content before access is checked.
      if (authUser && !shareSlugFromUrl && isArchiveOwnerEmail(authUser.email)) {
        setIsLoadingPage(true);
        setAuthReady(ready);
        void loadOrCreateUserWorkspace(authUser, token);
      } else {
        setIsCloudSynced(false);
        setAuthReady(ready);
      }
    });
    return unsubscribe;
  }, [shareSlugFromUrl, loadOrCreateUserWorkspace]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setStatusBanner(null);
    setRootAccessMessage(null);
    if (shareSlugFromUrl) {
      setShareAccessMessage(null);
    }
    try {
      if (shareSlugFromUrl) {
        const { user: signedInUser } = await viewerGoogleSignIn();
        setUser(signedInUser);
        setAccessToken(null);
      } else {
        const { user: signedInUser, accessToken: token } = await googleSignIn();
        setUser(signedInUser);
        setAccessToken(token);
        await loadOrCreateUserWorkspace(signedInUser, token);
      }
    } catch (err) {
      if (shareSlugFromUrl) {
        setShareAccessMessage(formatViewerSignInError(err));
      } else {
        setRootAccessMessage(
          err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.'
        );
        setStatusBanner({
          type: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Google sign-in was cancelled or failed.',
        });
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  // Uses identity-only Google sign-in for visitors at the plain website URL.
  // This avoids asking an invited viewer for the archive owner's Drive scope.
  const handleVisitorSignIn = async () => {
    setIsSigningIn(true);
    setRootAccessMessage(null);
    try {
      const { user: signedInUser } = await viewerGoogleSignIn();
      setUser(signedInUser);
      setAccessToken(null);
    } catch (err) {
      setRootAccessMessage(
        err instanceof Error ? formatViewerSignInError(err) : 'Google sign-in was cancelled or failed.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    setIsCloudSynced(false);
    setHasShareAccess(false);
    setSharePageId(null);
    setShareRequestSent(false);
    setShareAccessMessage(null);
    setShareNotFound(false);
    setShareNotFoundReason(null);
    setRootAccessMessage(null);
    setPage(SEED_PAGE);
    setProjects(SEED_PROJECTS);
    setAlbums(SEED_ALBUMS);
    setPhotos(SEED_PHOTOS);
    if (shareSlugFromUrl) {
      setTrashItems([]);
      setStatusBanner(null);
      return;
    }
    try {
      const savedTrash = localStorage.getItem(LOCAL_TRASH_STORAGE_KEY);
      setTrashItems(savedTrash ? (JSON.parse(savedTrash) as TrashItem[]) : []);
    } catch {
      setTrashItems([]);
    }
    setStatusBanner({
      type: 'info',
      text: 'Signed out. Switched back to local sample preview.',
    });
  };

  const getSharedDriveFileIds = useCallback(
    (targetPage: NgoPage = page, targetPhotos: AlbumPhoto[] = photos): string[] => {
      const ids = new Set<string>();
      for (const photo of targetPhotos) {
        const id = photo.driveFileId || extractDriveFileIdFromUrl(photo.imageUrl);
        if (id) ids.add(id);
      }
      for (const imageUrl of [...getPageCoverImageUrls(targetPage), targetPage.logoUrl ?? '']) {
        const id = extractDriveFileIdFromUrl(imageUrl);
        if (id) ids.add(id);
      }
      return Array.from(ids);
    },
    [page, photos]
  );

  const grantViewerDriveAccess = useCallback(
    async (email: string) => {
      const ids = getSharedDriveFileIds();
      if (ids.length === 0) return;
      const token = getAccessToken();
      if (!token) {
        throw new Error('Reconnect Google Drive before approving viewers with uploaded photos.');
      }
      for (const fileId of ids) {
        await grantDriveFileReader(token, fileId, email);
      }
    },
    [getSharedDriveFileIds]
  );

  const removeViewerDriveAccess = useCallback(
    async (email: string) => {
      const ids = getSharedDriveFileIds();
      if (ids.length === 0) return;
      const token = getAccessToken();
      if (!token) {
        throw new Error('Reconnect Google Drive before removing viewer access to uploaded photos.');
      }
      for (const fileId of ids) {
        await removeDriveFileReader(token, fileId, email);
      }
    },
    [getSharedDriveFileIds]
  );

  const grantNewDriveFileToApprovedViewers = useCallback(
    async (token: string, driveFileId: string, shareIsActive: boolean) => {
      if (!shareIsActive) return;
      for (const email of allowedViewerEmails) {
        await grantDriveFileReader(token, driveFileId, email);
      }
    },
    [allowedViewerEmails]
  );

  const handleAddViewer = async (email: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!user || !isCloudSynced || !/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setStatusBanner({ type: 'error', text: 'Enter a valid Gmail or Google-account email address.' });
      return;
    }
    if (normalizedEmail === user.email?.toLowerCase()) {
      setStatusBanner({ type: 'info', text: 'Your owner account already has access.' });
      return;
    }
    setIsViewerAccessLoading(true);
    try {
      await grantViewerDriveAccess(normalizedEmail);
      await addViewerEmail(page.id, normalizedEmail);
      await refreshViewerManagement(page.id);
      setStatusBanner({ type: 'success', text: `Approved ${normalizedEmail} as a viewer.` });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not add the viewer.',
      });
    } finally {
      setIsViewerAccessLoading(false);
    }
  };

  const handleApproveViewerRequest = async (request: ViewerAccessRequest) => {
    if (!user || !isCloudSynced) return;
    setIsViewerAccessLoading(true);
    try {
      await grantViewerDriveAccess(request.email);
      await approveViewerAccessRequest(page.id, request);
      await refreshViewerManagement(page.id);
      setStatusBanner({ type: 'success', text: `Approved ${request.email} as a viewer.` });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not approve the access request.',
      });
    } finally {
      setIsViewerAccessLoading(false);
    }
  };

  const handleDeclineViewerRequest = async (request: ViewerAccessRequest) => {
    if (!user || !isCloudSynced) return;
    setIsViewerAccessLoading(true);
    try {
      await deleteViewerAccessRequest(page.id, request.userId);
      await refreshViewerManagement(page.id);
      setStatusBanner({ type: 'info', text: `Declined ${request.email}'s access request.` });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not decline the access request.',
      });
    } finally {
      setIsViewerAccessLoading(false);
    }
  };

  const handleRemoveViewer = async (email: string) => {
    if (!user || !isCloudSynced) return;
    setIsViewerAccessLoading(true);
    try {
      await removeViewerDriveAccess(email);
      await removeViewerEmail(page.id, email);
      await refreshViewerManagement(page.id);
      setStatusBanner({ type: 'success', text: `Removed ${email} from the viewer list.` });
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove the viewer.',
      });
    } finally {
      setIsViewerAccessLoading(false);
    }
  };

  const handleRequestViewerAccess = async () => {
    if (!user || !user.email || !sharePageId) return;
    setIsLoadingPage(true);
    try {
      await requestViewerAccess({
        pageId: sharePageId,
        userId: user.uid,
        email: user.email,
        displayName: user.displayName ?? '',
      });
      setShareRequestSent(true);
      setShareAccessMessage('Your request is waiting for the archive owner.');
    } catch (err) {
      setShareAccessMessage(
        err instanceof Error ? err.message : 'Unable to send the access request.'
      );
    } finally {
      setIsLoadingPage(false);
    }
  };

  const handleImportSampleAlbums = async () => {
    if (!user || !isCloudSynced) return;
    setIsLoadingPage(true);
    try {
      const existingNames = new Set(projects.map((p) => p.name.toLowerCase()));
      const createdProjects: NgoProject[] = [];
      for (const seedProj of SEED_PROJECTS) {
        if (existingNames.has(seedProj.name.toLowerCase())) continue;
        const nextProj: NgoProject = {
          ...seedProj,
          id: generateSafeId('prj'),
          ownerId: user.uid,
        };
        await saveProjectDoc(user.uid, nextProj, true);
        createdProjects.push(nextProj);
      }

      const createdAlbums: EventAlbum[] = [];
      const createdPhotos: AlbumPhoto[] = [];

      for (const seedAlb of SEED_ALBUMS) {
        const newAlbumId = generateSafeId('alb');
        const nextAlb: EventAlbum = {
          ...seedAlb,
          id: newAlbumId,
          ownerId: user.uid,
          driveFolderId: '',
        };
        await saveAlbumDoc(user.uid, nextAlb, true);
        createdAlbums.push(nextAlb);

        const seedChildPhotos = SEED_PHOTOS.filter((p) => p.albumId === seedAlb.id);
        for (const sp of seedChildPhotos) {
          const nextPhoto: AlbumPhoto = {
            ...sp,
            id: generateSafeId('pho'),
            ownerId: user.uid,
            albumId: newAlbumId,
            isSharedPublic: false,
          };
          await savePhotoDoc(user.uid, nextPhoto, true);
          createdPhotos.push(nextPhoto);
        }
      }

      const nextProjects = [...projects, ...createdProjects];
      const nextAlbums = [...createdAlbums, ...albums];
      const nextPhotos = [...createdPhotos, ...photos];

      setProjects(nextProjects);
      setAlbums(nextAlbums);
      setPhotos(nextPhotos);
      await syncSheetIfLinked(page, nextProjects, nextAlbums, nextPhotos);
      setStatusBanner({
        type: 'success',
        text: 'Imported sample projects and 4 event albums into your archive.',
      });
    } finally {
      setIsLoadingPage(false);
    }
  };

  // Filtered Projects, Albums & Stats
  const projectNames = useMemo(
    () => getProjectNamesList(projects, albums),
    [projects, albums]
  );
  const availableYears = useMemo(() => getAvailableYears(albums), [albums]);
  const scopedAlbumsNoSearch = useMemo(
    () =>
      filterAndSortAlbums(
        albums,
        {
          year: yearFilter,
          month: monthFilter,
          program: programFilter,
          query: '',
          provenOnly: provenOnlyFilter,
        },
        projects
      ),
    [albums, projects, yearFilter, monthFilter, programFilter, provenOnlyFilter]
  );

  const filteredAlbums = useMemo(
    () =>
      filterAndSortAlbums(
        albums,
        {
          year: yearFilter,
          month: monthFilter,
          program: programFilter,
          query: searchQuery,
          provenOnly: provenOnlyFilter,
        },
        projects
      ),
    [albums, projects, yearFilter, monthFilter, programFilter, searchQuery, provenOnlyFilter]
  );

  const provenCountTotal = useMemo(
    () => albums.filter((a) => isProvenOutcomeStatus(a.followUpStatus)).length,
    [albums]
  );

  const photosByAlbumId = useMemo(() => {
    const map = new Map<string, AlbumPhoto[]>();
    for (const p of photos) {
      const list = map.get(p.albumId);
      if (list) list.push(p);
      else map.set(p.albumId, [p]);
    }
    return map;
  }, [photos]);

  const linkedPhotosCount = useMemo(() => {
    const albumIds = new Set(albums.map((a) => a.id));
    return photos.filter((p) => albumIds.has(p.albumId)).length;
  }, [albums, photos]);

  const displayedAlbums = useMemo(
    () => filteredAlbums.slice(0, visibleAlbumLimit),
    [filteredAlbums, visibleAlbumLimit]
  );

  const summaryStats = useMemo(
    () => computeAnnualSummaryStats(albums, photos, yearFilter, programFilter, projects, monthFilter),
    [albums, photos, yearFilter, monthFilter, programFilter, projects]
  );

  const periodAlbumsForSidebar = useMemo(
    () =>
      filterAndSortAlbums(
        albums,
        {
          year: yearFilter,
          month: monthFilter,
          program: 'all',
          query: '',
        },
        projects
      ),
    [albums, projects, yearFilter, monthFilter]
  );

  const sidebarTargetBreakdown = useMemo(
    () =>
      computeScopedProjectTargetBreakdown(
        projects,
        albums,
        photos,
        yearFilter,
        'all',
        monthFilter,
        page.annualTargets ?? []
      ),
    [projects, albums, photos, yearFilter, monthFilter, page.annualTargets]
  );

  const sidebarProjectRows = sidebarTargetBreakdown.rows;

  const archiveOverview = useMemo(
    () => computeArchiveOverview(albums, projects, photos),
    [albums, projects, photos]
  );

  const projectProgressByName = useMemo(() => {
    const map = new Map<string, (typeof sidebarProjectRows)[number]>();
    for (const row of sidebarProjectRows) {
      map.set(row.projectName.trim().toLowerCase(), row);
    }
    return map;
  }, [sidebarProjectRows]);

  const unmappedSidebarProjectRows = useMemo(
    () => sidebarProjectRows.filter((row) => !row.projectId && row.eventsCount > 0),
    [sidebarProjectRows]
  );

  const sidebarTargetSummary = useMemo(
    () =>
      computeScopedProjectTargetBreakdown(
        projects,
        albums,
        photos,
        yearFilter,
        programFilter,
        monthFilter,
        page.annualTargets ?? []
      ).overall,
    [projects, albums, photos, yearFilter, monthFilter, programFilter, page.annualTargets]
  );

  const sidebarBudgetSummary = useMemo(
    () => computeBudgetAndDonorSummary(projects, periodAlbumsForSidebar, programFilter),
    [projects, periodAlbumsForSidebar, programFilter]
  );

  const selectedMonthLabel = useMemo(
    () => MONTH_FILTER_OPTIONS.find((month) => month.value === monthFilter)?.label ?? null,
    [monthFilter]
  );

  const unresolvedDrivePhotosCount = useMemo(
    () => photos.filter((ph) => isUnresolvedAppSheetPhoto(ph)).length,
    [photos]
  );

  // Project CRUD
  const handleSaveProject = async (
    input: ProjectFormInput,
    existing: NgoProject | null
  ) => {
    setIsSavingProject(true);
    try {
      let nextProjects: NgoProject[];
      let nextAlbums = albums;

      if (existing) {
        const updated: NgoProject = { ...existing, ...input };
        if (user && isCloudSynced) {
          await saveProjectDoc(user.uid, updated, false);
        }
        nextProjects = projects.map((p) => (p.id === updated.id ? updated : p));

        // Propagate renamed project title to linked event albums (matching old name or code)
        if (existing.name !== updated.name) {
          const existingNameLower = existing.name.trim().toLowerCase();
          const existingCodeLower = existing.code.trim().toLowerCase();
          const renamedAlbums: EventAlbum[] = [];
          nextAlbums = albums.map((a) => {
            const progLower = a.program.trim().toLowerCase();
            if (
              progLower === existingNameLower ||
              (existingCodeLower && progLower === existingCodeLower)
            ) {
              const patched = { ...a, program: updated.name };
              renamedAlbums.push(patched);
              return patched;
            }
            return a;
          });
          if (user && isCloudSynced) {
            for (const ra of renamedAlbums) {
              await saveAlbumDoc(user.uid, ra, false);
            }
          }
          setAlbums(nextAlbums);
          const activeFilterLower = programFilter.trim().toLowerCase();
          if (
            activeFilterLower === existingNameLower ||
            (existingCodeLower && activeFilterLower === existingCodeLower)
          ) {
            setProgramFilter(updated.name);
          }
        }

        setProjects(nextProjects);
        setStatusBanner({ type: 'success', text: `Updated project "${updated.name}".` });
      } else {
        const created: NgoProject = {
          id: generateSafeId('prj'),
          ownerId: user?.uid ?? page.ownerId,
          ...input,
        };
        if (user && isCloudSynced) {
          await saveProjectDoc(user.uid, created, true);
        }
        nextProjects = [...projects, created];
        setProjects(nextProjects);
        setStatusBanner({ type: 'success', text: `Added project "${created.name}".` });
      }

      setProjectModalOpen(false);
      setEditingProject(null);
      setPrefillProjectLead(undefined);
      await syncSheetIfLinked(page, nextProjects, nextAlbums, photos);
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleBatchSaveProjects = async (
    updates: Array<{ existing: NgoProject; input: ProjectFormInput }>,
    successText?: string
  ) => {
    if (updates.length === 0) return;
    setIsSavingProject(true);
    try {
      const updatedById = new Map<string, NgoProject>();
      for (const { existing, input } of updates) {
        const updated: NgoProject = { ...existing, ...input };
        updatedById.set(updated.id, updated);
        if (user && isCloudSynced) {
          await saveProjectDoc(user.uid, updated, false);
        }
      }
      const nextProjects = projects.map((p) => updatedById.get(p.id) ?? p);
      setProjects(nextProjects);
      setStatusBanner({
        type: 'success',
        text:
          successText ||
          `Updated ${updates.length} linked ${updates.length === 1 ? 'project' : 'projects'}.`,
      });
      await syncSheetIfLinked(page, nextProjects, albums, photos);
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleSaveAnnualTarget = async (input: AnnualTargetFormInput): Promise<void> => {
    const validationError = validateAnnualTargetInput(input);
    if (validationError) throw new Error(validationError);

    setIsSavingAnnualTarget(true);
    try {
      const targetId = annualTargetId(input.projectId, input.reportingYear);
      const updatedAtIso = new Date().toISOString();
      const updatedBy = (user?.email ?? '').trim().toLowerCase();
      const nextTarget = {
        id: targetId,
        projectId: input.projectId,
        reportingYear: input.reportingYear,
        targetBeneficiaries: Math.max(0, Math.round(input.targetBeneficiaries)),
        status: input.status,
        notes: input.notes?.trim() ?? '',
        updatedBy,
        updatedAtIso,
      } as const;
      const previousTargets = page.annualTargets ?? [];
      const nextTargets = [
        ...previousTargets.filter(
          (target) =>
            !(target.projectId === input.projectId && target.reportingYear === input.reportingYear)
        ),
        nextTarget,
      ].sort(
        (a, b) =>
          b.reportingYear.localeCompare(a.reportingYear) || a.projectId.localeCompare(b.projectId)
      );
      const nextPage: NgoPage = { ...page, annualTargets: nextTargets };

      if (user && isCloudSynced) {
        await saveNgoPageDoc(nextPage, false);
      }
      setPage(nextPage);
      await syncSheetIfLinked(nextPage, projects, albums, photos);

      const projectName = projects.find((project) => project.id === input.projectId)?.name ?? 'Project';
      setStatusBanner({
        type: 'success',
        text: `Saved ${input.reportingYear} annual unique-reach target for ${projectName}.`,
      });
    } catch (error) {
      setStatusBanner({
        type: 'error',
        text: error instanceof Error ? error.message : 'Unable to save the annual target.',
      });
      throw error;
    } finally {
      setIsSavingAnnualTarget(false);
    }
  };

  const handleUploadProfilePhoto = useCallback(
    async (file: File): Promise<string> => {
      if (!file.type.startsWith('image/')) {
        throw new Error('Please choose a JPG, PNG, or WebP image file.');
      }
      const token = getAccessToken();
      if (token) {
        try {
          let rootFolderId = page.driveRootFolderId;
          if (!rootFolderId) {
            rootFolderId = await ensureDriveFolder(token, 'NGO Field Albums');
            const nextPage: NgoPage = { ...page, driveRootFolderId: rootFolderId };
            setPage(nextPage);
            if (user && isCloudSynced) {
              await saveNgoPageDoc(nextPage, false);
            }
          }
          const uploaded = await uploadPhotoToDrive(token, file, rootFolderId);
          await grantNewDriveFileToApprovedViewers(
            token,
            uploaded.driveFileId,
            page.isPublicShared
          );
          return uploaded.imageUrl;
        } catch {
          // Fall back gracefully to a compact embedded avatar if Drive upload fails (e.g. expired token)
        }
      }
      return compressAvatarToDataUrl(file);
    },
    [grantNewDriveFileToApprovedViewers, isCloudSynced, page, user]
  );

  const handleQuickAddProject = async (projectName: string) => {
    const clean = projectName.trim().slice(0, 120);
    if (!clean) return;
    if (projects.some((p) => p.name.toLowerCase() === clean.toLowerCase())) return;
    const created: NgoProject = {
      id: generateSafeId('prj'),
      ownerId: user?.uid ?? page.ownerId,
      name: clean,
      code: '',
      lead: '',
      location: '',
      status: 'Active',
      targetBeneficiaries: 0,
      description: '',
    };
    if (user && isCloudSynced) {
      await saveProjectDoc(user.uid, created, true);
    }
    const nextProjects = [...projects, created];
    setProjects(nextProjects);
    await syncSheetIfLinked(page, nextProjects, albums, photos);
  };

  // Create or Update Event Album (Modal, Inline Quick Edit, or Sheet Table)
  const handleSaveAlbum = async (
    input: AlbumFormInput & { coverPhotoUrl?: string },
    existing: EventAlbum | null
  ) => {
    setIsSavingAlbum(true);
    try {
      const token = getAccessToken();
      let nextPage = page;
      let driveFolderId = existing?.driveFolderId ?? '';

      if (token && user && isCloudSynced && !driveFolderId) {
        let rootId = page.driveRootFolderId;
        if (!rootId) {
          rootId = await ensureDriveFolder(token, 'NGO Field Albums');
          nextPage = { ...page, driveRootFolderId: rootId };
          setPage(nextPage);
          await saveNgoPageDoc(nextPage, false);
        }
        driveFolderId = await ensureDriveFolder(
          token,
          sanitizeDriveFolderName(input.eventDate, input.title),
          rootId
        );
      }

      // Ensure project record exists if user typed a new project name
      let nextProjects = projects;
      if (!projects.some((p) => p.name.toLowerCase() === input.program.trim().toLowerCase())) {
        const autoProject: NgoProject = {
          id: generateSafeId('prj'),
          ownerId: user?.uid ?? page.ownerId,
          name: input.program.trim(),
          code: '',
          lead: '',
          location: input.place,
          status: 'Active',
          targetBeneficiaries: input.beneficiariesCount,
          description: '',
        };
        if (user && isCloudSynced) {
          await saveProjectDoc(user.uid, autoProject, true);
        }
        nextProjects = [...projects, autoProject];
        setProjects(nextProjects);
      }

      let nextAlbums: EventAlbum[];
      const sanitizedFollowUpStatus = normalizeFollowUpStatus(input.followUpStatus);
      const sanitizedOutcomeObserved = (input.outcomeObserved ?? '').trim().slice(0, 1500);
      if (existing) {
        const updated: EventAlbum = {
          ...existing,
          ...input,
          followUpStatus: sanitizedFollowUpStatus,
          outcomeObserved: sanitizedOutcomeObserved,
          coverPhotoUrl:
            input.coverPhotoUrl !== undefined ? input.coverPhotoUrl : existing.coverPhotoUrl,
          driveFolderId,
        };
        if (user && isCloudSynced) {
          await saveAlbumDoc(user.uid, updated, false);
        }
        nextAlbums = albums.map((a) => (a.id === updated.id ? updated : a));
        setAlbums(nextAlbums);
        setStatusBanner({ type: 'success', text: `Updated "${updated.title}".` });
      } else {
        const created: EventAlbum = {
          id: generateSafeId('alb'),
          ownerId: user?.uid ?? page.ownerId,
          ...input,
          followUpStatus: sanitizedFollowUpStatus,
          outcomeObserved: sanitizedOutcomeObserved,
          driveFolderId,
          photoCount: 0,
          coverPhotoUrl: input.coverPhotoUrl ?? '',
        };
        if (user && isCloudSynced) {
          await saveAlbumDoc(user.uid, created, true);
        }
        nextAlbums = [created, ...albums];
        setAlbums(nextAlbums);
        setStatusBanner({ type: 'success', text: `Created event album "${created.title}".` });
      }

      setEventModalOpen(false);
      setEditingAlbum(null);
      await syncSheetIfLinked(nextPage, nextProjects, nextAlbums, photos);
    } finally {
      setIsSavingAlbum(false);
    }
  };

  // Upload & Organize Photos into Event Album (with real-time progress + Google Drive sync when connected)
  const handleUploadPhotos = async (params: {
    targetAlbumId: string;
    newEventInput?: AlbumFormInput;
    stagedPhotos: StagedPhotoFile[];
    onProgress?: (progress: BatchUploadProgressState) => void;
  }): Promise<UploadPhotosResult> => {
    const token = getAccessToken();
    let targetAlbum = albums.find((a) => a.id === params.targetAlbumId) ?? null;
    let nextPage = page;
    let updatedRootId = page.driveRootFolderId;
    let nextAlbums = [...albums];

    // Initialize live per-photo progress list
    const progressItems: UploadProgressItem[] = params.stagedPhotos.map((staged) => ({
      id: staged.id,
      fileName: staged.file.name,
      status: 'pending',
      progressPct: 0,
    }));
    const emitProgress = (index: number, patch: Partial<UploadProgressItem>) => {
      progressItems[index] = { ...progressItems[index], ...patch };
      params.onProgress?.(computeUploadBatchProgress(progressItems.map((item) => ({ ...item }))));
    };
    params.onProgress?.(computeUploadBatchProgress(progressItems.map((item) => ({ ...item }))));

    // 1. Ensure Google Drive root folder if Drive token is active
    if (token && user && isCloudSynced && !updatedRootId) {
      updatedRootId = await ensureDriveFolder(token, 'NGO Field Albums');
      nextPage = { ...page, driveRootFolderId: updatedRootId };
      setPage(nextPage);
      await saveNgoPageDoc(nextPage, false);
    }

    // 2. Create new event album inline if requested
    if (!targetAlbum && params.newEventInput) {
      let eventFolderId = '';
      if (token && updatedRootId) {
        eventFolderId = await ensureDriveFolder(
          token,
          sanitizeDriveFolderName(params.newEventInput.eventDate, params.newEventInput.title),
          updatedRootId
        );
      }
      targetAlbum = {
        id: generateSafeId('alb'),
        ownerId: user?.uid ?? page.ownerId,
        ...params.newEventInput,
        followUpStatus: normalizeFollowUpStatus(params.newEventInput.followUpStatus),
        outcomeObserved: (params.newEventInput.outcomeObserved ?? '').trim().slice(0, 1500),
        driveFolderId: eventFolderId,
        photoCount: 0,
        coverPhotoUrl: '',
      };
      if (user && isCloudSynced) {
        await saveAlbumDoc(user.uid, targetAlbum, true);
      }
      nextAlbums = [targetAlbum, ...nextAlbums];
      setAlbums(nextAlbums);
    }

    if (!targetAlbum) {
      throw new Error('Target event album could not be resolved.');
    }

    // 3. Ensure event folder in Drive if missing
    let eventFolderId = targetAlbum.driveFolderId;
    if (token && updatedRootId && !eventFolderId) {
      eventFolderId = await ensureDriveFolder(
        token,
        sanitizeDriveFolderName(targetAlbum.eventDate, targetAlbum.title),
        updatedRootId
      );
    }

    // 4. Upload each photo independently so a single failure doesn't block remaining photos
    const uploadedPhotos: AlbumPhoto[] = [];
    let failedCount = 0;

    for (let i = 0; i < params.stagedPhotos.length; i += 1) {
      const staged = params.stagedPhotos[i];
      emitProgress(i, { status: 'uploading', progressPct: 5, error: undefined });

      try {
        let imageUrl = staged.previewUrl;
        let driveFileId = '';
        let driveWebViewLink = '';
        let fileName = staged.file.name;
        let mimeType = staged.file.type || 'image/jpeg';

        if (token && eventFolderId) {
          const driveRes = await uploadPhotoToDrive(
            token,
            staged.file,
            eventFolderId,
            (fraction) => {
              emitProgress(i, {
                status: 'uploading',
                progressPct: Math.max(5, Math.min(85, Math.round(fraction * 85))),
              });
            }
          );
          imageUrl = driveRes.imageUrl;
          driveFileId = driveRes.driveFileId;
          driveWebViewLink = driveRes.driveWebViewLink;
          fileName = driveRes.fileName;
          mimeType = driveRes.mimeType;
          await grantNewDriveFileToApprovedViewers(
            token,
            driveFileId,
            nextPage.isPublicShared
          );
        } else {
          emitProgress(i, { status: 'uploading', progressPct: 60 });
        }

        const photoRecord: AlbumPhoto = {
          id: generateSafeId('pho'),
          ownerId: user?.uid ?? nextPage.ownerId,
          albumId: targetAlbum.id,
          caption: staged.caption.trim(),
          takenDate: staged.takenDate || targetAlbum.eventDate,
          place: staged.place.trim() || targetAlbum.place,
          imageUrl,
          driveFileId,
          driveWebViewLink,
          fileName,
          mimeType,
          isSharedPublic: false,
          contentHash: staged.contentHash,
          localPreviewUrl: staged.previewUrl,
        };

        // Keep an AppSheet-native copy beside the linked Sheet. iOS and Android
        // require this relative Image attachment, while the website continues
        // to use the original Drive ID above for approved viewers.
        if (token && driveFileId && nextPage.spreadsheetId) {
          emitProgress(i, { status: 'uploading', progressPct: 88 });
          const appSheetFolderId = await ensureAppSheetPhotosFolder(token, nextPage.spreadsheetId);
          const appSheetReference = appSheetImageReference(photoRecord);
          await ensureDriveImageCopy(
            token,
            driveFileId,
            appSheetFolderId,
            appSheetReference.split('/').pop() || photoRecord.id
          );
        }

        if (user && isCloudSynced) {
          emitProgress(i, { status: 'uploading', progressPct: 94 });
          await savePhotoDoc(user.uid, { ...photoRecord, localPreviewUrl: undefined }, true);
        }
        uploadedPhotos.push(photoRecord);
        emitProgress(i, { status: 'completed', progressPct: 100 });
      } catch (err) {
        failedCount += 1;
        emitProgress(i, {
          status: 'failed',
          progressPct: 100,
          error: err instanceof Error ? err.message : 'Upload failed',
        });
      }
    }

    if (uploadedPhotos.length > 0) {
      const updatedTargetAlbum: EventAlbum = {
        ...targetAlbum,
        driveFolderId: eventFolderId,
        photoCount: targetAlbum.photoCount + uploadedPhotos.length,
        coverPhotoUrl: targetAlbum.coverPhotoUrl || uploadedPhotos[0]?.imageUrl || '',
      };

      if (user && isCloudSynced) {
        await saveAlbumDoc(user.uid, updatedTargetAlbum, false);
      }

      nextAlbums = nextAlbums.map((a) => (a.id === updatedTargetAlbum.id ? updatedTargetAlbum : a));
      const nextPhotos = [...photos, ...uploadedPhotos];

      setAlbums(nextAlbums);
      setPhotos(nextPhotos);
      setStatusBanner({
        type: failedCount > 0 ? 'error' : 'success',
        text:
          failedCount > 0
            ? `Uploaded ${uploadedPhotos.length} photo(s), ${failedCount} failed for "${updatedTargetAlbum.title}".`
            : token
            ? `Uploaded ${uploadedPhotos.length} photo(s) to Google Drive under "${updatedTargetAlbum.title}".`
            : `Added ${uploadedPhotos.length} photo(s) to "${updatedTargetAlbum.title}".`,
      });

      await syncSheetIfLinked(nextPage, projects, nextAlbums, nextPhotos);
    } else if (failedCount > 0) {
      setStatusBanner({
        type: 'error',
        text: `Failed to upload ${failedCount} photo(s). Please check your connection and try again.`,
      });
    }

    return {
      completedCount: uploadedPhotos.length,
      failedCount,
    };
  };

  // Update Photo Caption / Date / Place / File Name / Image URL / Move Event Album
  const handleUpdatePhoto = async (
    photo: AlbumPhoto,
    updates: {
      caption: string;
      albumId: string;
      place: string;
      takenDate: string;
      fileName?: string;
      imageUrl?: string;
    }
  ) => {
    const nextImageUrl =
      updates.imageUrl !== undefined ? updates.imageUrl.trim() : photo.imageUrl;
    const updated: AlbumPhoto = {
      ...photo,
      caption: updates.caption,
      albumId: updates.albumId,
      place: updates.place,
      takenDate: updates.takenDate || photo.takenDate,
      fileName: updates.fileName?.trim() || photo.fileName,
      imageUrl: nextImageUrl,
    };
    if (user && isCloudSynced) {
      await savePhotoDoc(user.uid, { ...updated, localPreviewUrl: undefined }, false);
    }
    const nextPhotos = photos.map((p) => (p.id === updated.id ? updated : p));
    setPhotos(nextPhotos);

    let nextAlbums = albums;
    const touchedCoverOrMoved =
      updates.albumId !== photo.albumId || nextImageUrl !== photo.imageUrl;
    if (touchedCoverOrMoved) {
      const updatedAlbumList: EventAlbum[] = [];
      nextAlbums = albums.map((a) => {
        const nextCount = nextPhotos.filter((p) => p.albumId === a.id).length;
        const shouldSyncCover =
          a.id === updated.albumId && a.coverPhotoUrl === photo.imageUrl && nextImageUrl !== photo.imageUrl;
        if (nextCount !== a.photoCount || shouldSyncCover) {
          const patchedAlbum: EventAlbum = {
            ...a,
            photoCount: nextCount,
            coverPhotoUrl: shouldSyncCover ? nextImageUrl : a.coverPhotoUrl,
          };
          updatedAlbumList.push(patchedAlbum);
          return patchedAlbum;
        }
        return a;
      });
      if (updatedAlbumList.length > 0) {
        if (user && isCloudSynced) {
          for (const ua of updatedAlbumList) {
            await saveAlbumDoc(user.uid, ua, false);
          }
        }
        setAlbums(nextAlbums);
      }
    }

    if (updates.albumId !== photo.albumId) {
      setLightboxState((curr) => (curr ? { albumId: updates.albumId, index: 0 } : null));
    }
    setStatusBanner({ type: 'success', text: `Updated photo "${updated.fileName}".` });
    await syncSheetIfLinked(page, projects, nextAlbums, nextPhotos);
  };

  // Replace an existing photo's actual image file (Google Drive or local preview)
  const handleReplacePhotoFile = async (photo: AlbumPhoto, file: File) => {
    const token = getAccessToken();
    const previewUrl = URL.createObjectURL(file);
    let nextPage = page;
    let nextAlbums = albums;

    let imageUrl = previewUrl;
    let driveFileId = photo.driveFileId;
    let driveWebViewLink = photo.driveWebViewLink;
    let fileName = file.name;
    let mimeType = file.type || photo.mimeType || 'image/jpeg';

    if (token) {
      let rootId = page.driveRootFolderId;
      if (!rootId) {
        rootId = await ensureDriveFolder(token, 'NGO Field Albums');
        nextPage = { ...page, driveRootFolderId: rootId };
        if (user && isCloudSynced) {
          await saveNgoPageDoc(nextPage, false);
        }
        setPage(nextPage);
      }

      const targetAlbum = albums.find((a) => a.id === photo.albumId) ?? null;
      let folderId = targetAlbum?.driveFolderId || rootId;
      if (targetAlbum && !targetAlbum.driveFolderId) {
        folderId = await ensureDriveFolder(
          token,
          sanitizeDriveFolderName(targetAlbum.eventDate, targetAlbum.title),
          rootId
        );
        const patchedAlbum = { ...targetAlbum, driveFolderId: folderId };
        if (user && isCloudSynced) {
          await saveAlbumDoc(user.uid, patchedAlbum, false);
        }
        nextAlbums = nextAlbums.map((a) => (a.id === patchedAlbum.id ? patchedAlbum : a));
        setAlbums(nextAlbums);
      }

      const driveRes = await uploadPhotoToDrive(token, file, folderId);
      imageUrl = driveRes.imageUrl;
      driveFileId = driveRes.driveFileId;
      driveWebViewLink = driveRes.driveWebViewLink;
      fileName = driveRes.fileName;
      mimeType = driveRes.mimeType;
      await grantNewDriveFileToApprovedViewers(
        token,
        driveFileId,
        nextPage.isPublicShared
      );

    }

    const updatedPhoto: AlbumPhoto = {
      ...photo,
      imageUrl,
      driveFileId,
      driveWebViewLink,
      fileName,
      mimeType,
      isSharedPublic: false,
      localPreviewUrl: previewUrl,
    };

    if (user && isCloudSynced) {
      await savePhotoDoc(user.uid, { ...updatedPhoto, localPreviewUrl: undefined }, false);
    }

    const nextPhotos = photos.map((p) => (p.id === updatedPhoto.id ? updatedPhoto : p));
    setPhotos(nextPhotos);

    const parentAlbum = nextAlbums.find((a) => a.id === updatedPhoto.albumId);
    if (
      parentAlbum &&
      (!parentAlbum.coverPhotoUrl || parentAlbum.coverPhotoUrl === photo.imageUrl)
    ) {
      const updatedParent: EventAlbum = {
        ...parentAlbum,
        coverPhotoUrl: imageUrl,
      };
      if (user && isCloudSynced) {
        await saveAlbumDoc(user.uid, updatedParent, false);
      }
      nextAlbums = nextAlbums.map((a) => (a.id === updatedParent.id ? updatedParent : a));
      setAlbums(nextAlbums);
    }

    setStatusBanner({
      type: 'success',
      text: token
        ? `Replaced photo with "${fileName}" in Google Drive.`
        : `Replaced photo preview with "${fileName}".`,
    });
    await syncSheetIfLinked(nextPage, projects, nextAlbums, nextPhotos);
  };

  // Set any photo in an event album as the album cover image
  const handleSetAlbumCover = async (album: EventAlbum, photo: AlbumPhoto) => {
    const nextCoverUrl = photo.imageUrl || photo.localPreviewUrl || '';
    if (!nextCoverUrl) return;
    const updatedAlbum: EventAlbum = {
      ...album,
      coverPhotoUrl: nextCoverUrl,
    };
    if (user && isCloudSynced) {
      await saveAlbumDoc(user.uid, updatedAlbum, false);
    }
    const nextAlbums = albums.map((a) => (a.id === updatedAlbum.id ? updatedAlbum : a));
    setAlbums(nextAlbums);
    setStatusBanner({
      type: 'success',
      text: `Updated cover image for "${album.title}".`,
    });
    await syncSheetIfLinked(page, projects, nextAlbums, photos);
  };

  // Google Drive Folder Initialization
  const handleCreateDriveFolders = async () => {
    const token = getAccessToken();
    if (!token) {
      // `getAccessToken` also clears an expired token from session storage.
      // Keep the React state in step so the workspace immediately replaces
      // stale Drive controls with the explicit reconnect button.
      setAccessToken(null);
      setStatusBanner({
        type: 'error',
        text: 'Connect / reconnect Google Drive first. Your protected share link is unchanged.',
      });
      return;
    }
    setIsCreatingDriveFolders(true);
    try {
      let rootId = page.driveRootFolderId;
      let nextPage = page;
      if (!rootId) {
        rootId = await ensureDriveFolder(token, 'NGO Field Albums');
        nextPage = { ...page, driveRootFolderId: rootId };
        if (user && isCloudSynced) {
          await saveNgoPageDoc(nextPage, false);
        }
        setPage(nextPage);
      }

      let createdSubfolders = 0;
      const updatedAlbums: EventAlbum[] = [];
      for (const alb of albums) {
        if (alb.driveFolderId) {
          updatedAlbums.push(alb);
          continue;
        }
        const folderId = await ensureDriveFolder(
          token,
          sanitizeDriveFolderName(alb.eventDate, alb.title),
          rootId
        );
        const updatedAlb = { ...alb, driveFolderId: folderId };
        if (user && isCloudSynced) {
          await saveAlbumDoc(user.uid, updatedAlb, false);
        }
        updatedAlbums.push(updatedAlb);
        createdSubfolders += 1;
      }
      if (createdSubfolders > 0) {
        setAlbums(updatedAlbums);
      }

      setStatusBanner({
        type: 'success',
        text:
          createdSubfolders > 0
            ? `Google Drive folder "NGO Field Albums" and ${createdSubfolders} event subfolder(s) are ready.`
            : 'Google Drive folder "NGO Field Albums" is ready and linked.',
      });
    } catch (err) {
      if (handleGoogleApiAuthFailure(err)) return;
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create Google Drive folder.',
      });
    } finally {
      setIsCreatingDriveFolders(false);
    }
  };

  const handlePrepareAppSheetMobilePhotos = async () => {
    const token = getAccessToken();
    if (!token || !page.spreadsheetId) {
      setStatusBanner({
        type: 'error',
        text: 'Connect Google Drive and link the Google Sheet before preparing AppSheet mobile photos.',
      });
      return;
    }
    setIsPreparingAppSheetPhotos(true);
    try {
      const appSheetFolderId = await ensureAppSheetPhotosFolder(token, page.spreadsheetId);
      let copied = 0;
      for (const photo of photos) {
        if (!photo.driveFileId) continue;
        const reference = appSheetImageReference(photo);
        await ensureDriveImageCopy(
          token,
          photo.driveFileId,
          appSheetFolderId,
          reference.split('/').pop() || photo.id
        );
        copied += 1;
      }
      await syncSheetIfLinked(page, projects, albums, photos);
      setStatusBanner({
        type: 'success',
        text: `Prepared ${copied} secure AppSheet mobile image${copied === 1 ? '' : 's'} and updated the linked Sheet.`,
      });
    } catch (err) {
      if (handleGoogleApiAuthFailure(err)) return;
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to prepare AppSheet mobile images.',
      });
    } finally {
      setIsPreparingAppSheetPhotos(false);
    }
  };

  // Google Sheets Actions
  const handleCreateSpreadsheet = async () => {
    const token = getAccessToken();
    if (!token) {
      setStatusBanner({
        type: 'error',
        text: 'Connect / reconnect Google Drive first. Your protected share link is unchanged.',
      });
      return;
    }
    setIsSyncingSheet(true);
    try {
      const meta = await createLinkedSpreadsheet(token, page.name);
      const nextPage: NgoPage = {
        ...page,
        spreadsheetId: meta.spreadsheetId,
        spreadsheetTitle: meta.title,
      };
      if (user && isCloudSynced) {
        await saveNgoPageDoc(nextPage, false);
      }
      setPage(nextPage);

      await pushAllToSpreadsheet({
        accessToken: token,
        spreadsheetId: meta.spreadsheetId,
        page: nextPage,
        projects,
        albums,
        photos,
        annualTargets: nextPage.annualTargets ?? [],
      });

      setStatusBanner({
        type: 'success',
        text: `Created linked Google Sheet "${meta.title}" and synced all tabs.`,
      });
    } catch (err) {
      if (handleGoogleApiAuthFailure(err)) return;
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create Google Sheet.',
      });
    } finally {
      setIsSyncingSheet(false);
    }
  };

  const pullFromSheetById = useCallback(async (
    targetSpreadsheetId: string,
    options: { silent?: boolean } = {}
  ) => {
    const token = getAccessToken();
    if (!token) {
      if (!options.silent) {
        setStatusBanner({
          type: 'error',
          text: 'Connect / reconnect Google Drive first. Your protected share link is unchanged.',
        });
      }
      return;
    }

    if (sheetPullInProgressRef.current) return;
    sheetPullInProgressRef.current = true;

    const currentPage = pageRef.current;
    const currentUser = userRef.current;
    const isCurrentWorkspaceCloudSynced = cloudSyncedRef.current;
    setIsSyncingSheet(true);
    try {
      const result = await pullAllFromSpreadsheet({
        accessToken: token,
        spreadsheetId: targetSpreadsheetId,
        currentPage,
        ownerId: currentUser?.uid ?? currentPage.ownerId,
      });

      // An AppSheet Image field writes a relative filename (rather than a web
      // URL) to the sheet. Look it up in Drive, then retain the Drive metadata
      // required by the protected website photo gallery.
      const knownPhotosById = new Map(photosRef.current.map((photo) => [photo.id, photo]));
      const resolvedPhotoResults = await Promise.all(
        result.photos.map(async (photo) => {
          if (ignoredAppSheetDuplicateIdsRef.current.has(photo.id)) {
            return null;
          }
          const knownHash = normalizeContentHash(knownPhotosById.get(photo.id)?.contentHash);
          let resolvedPhoto = knownHash ? { ...photo, contentHash: knownHash } : photo;

          if (!resolvedPhoto.driveFileId && !/^(https?:|data:|blob:)/i.test(resolvedPhoto.imageUrl)) {
            try {
              const driveImage = await resolveAppSheetImageFile(token, resolvedPhoto.imageUrl);
              if (!driveImage) return resolvedPhoto;
              await grantNewDriveFileToApprovedViewers(
                token,
                driveImage.driveFileId,
                currentPage.isPublicShared
              );
              resolvedPhoto = {
                ...resolvedPhoto,
                imageUrl: driveImage.imageUrl,
                driveFileId: driveImage.driveFileId,
                driveWebViewLink: driveImage.driveWebViewLink,
                fileName: driveImage.fileName,
                mimeType: driveImage.mimeType,
              };
            } catch (err) {
              // Drive can take a moment to expose a newly-uploaded AppSheet
              // image. Keep the row for the next automatic sync instead of
              // failing the contributor's whole sheet submission.
              console.warn('Could not resolve AppSheet image yet.', err);
              return resolvedPhoto;
            }
          }

          // AppSheet supplies a new Drive file even when a contributor picks
          // the same original image. Hash that file once, then Firestore keeps
          // the fingerprint for all future website/AppSheet checks.
          if (resolvedPhoto.driveFileId && !normalizeContentHash(resolvedPhoto.contentHash)) {
            try {
              resolvedPhoto = {
                ...resolvedPhoto,
                contentHash: await hashDriveImageContent(token, resolvedPhoto.driveFileId),
              };
            } catch (err) {
              // Do not block a contributor's entry when Google Drive is still
              // preparing its attachment. It will be checked on the next sync.
              console.warn('Could not hash AppSheet image yet.', err);
            }
          }
          return resolvedPhoto;
        })
      );
      const resolvedPhotos = resolvedPhotoResults.filter(
        (photo): photo is AlbumPhoto => photo !== null
      );

      const sheetDuplicates: AlbumPhoto[] = [];
      const acceptedPhotos: AlbumPhoto[] = [];
      for (const photo of resolvedPhotos) {
        const existedBeforeThisPull = knownPhotosById.has(photo.id);
        const duplicate = findExactPhotoDuplicate(
          photo.contentHash,
          [...photosRef.current, ...acceptedPhotos],
          photo.id
        );
        if (!existedBeforeThisPull && duplicate) {
          ignoredAppSheetDuplicateIdsRef.current.add(photo.id);
          sheetDuplicates.push(photo);
          continue;
        }
        acceptedPhotos.push(photo);
      }

      const nextPage: NgoPage = {
        ...currentPage,
        ...result.pagePatch,
        spreadsheetId: targetSpreadsheetId,
      };

      if (
        currentUser &&
        isCurrentWorkspaceCloudSynced &&
        hasSyncedRecordChanged(currentPage, nextPage)
      ) {
        await saveNgoPageDoc(nextPage, false);
      }
      if (hasSyncedRecordChanged(currentPage, nextPage)) setPage(nextPage);

      const syncTimestamp = new Date().toISOString();
      setLastSyncedAt(syncTimestamp);

      if (result.hasData) {
        const pulledProjects = mergePulledProjectsWithExisting(
          projectsRef.current,
          result.projects,
          result.projectHeaderRow ?? []
        );
        const pulledAlbums = mergePulledAlbumsWithExisting(
          albumsRef.current,
          result.albums,
          result.eventHeaderRow ?? []
        );
        const diff = diffSyncedRecords(
          albumsRef.current,
          pulledAlbums,
          photosRef.current,
          acceptedPhotos,
          projectsRef.current,
          pulledProjects
        );

        if (currentUser && isCurrentWorkspaceCloudSynced) {
          for (const prj of diff.changedProjects) {
            await upsertProjectDoc(currentUser.uid, prj);
          }
          for (const alb of diff.changedAlbums) {
            await upsertAlbumDoc(currentUser.uid, alb);
          }
          for (const ph of diff.changedPhotos) {
            await upsertPhotoDoc(currentUser.uid, ph);
          }
        }
        if (diff.changedProjects.length > 0) setProjects(pulledProjects);
        if (diff.changedAlbums.length > 0) setAlbums(pulledAlbums);
        if (diff.changedPhotos.length > 0) setPhotos(acceptedPhotos);

        if (diff.addedAlbums.length > 0 || diff.addedPhotosCount > 0) {
          setRecentTeamUpdates((prev) => {
            const combinedMap = new Map<string, EventAlbum>();
            for (const alb of prev?.albums ?? []) combinedMap.set(alb.id, alb);
            for (const alb of diff.addedAlbums) combinedMap.set(alb.id, alb);
            return {
              albums: Array.from(combinedMap.values()).slice(0, 8),
              photosAdded: (prev?.photosAdded ?? 0) + diff.addedPhotosCount,
              syncedAt: syncTimestamp,
            };
          });

          if (options.silent) {
            setStatusBanner({
              type: 'success',
              text: `Synced ${diff.addedAlbums.length} new event(s) and ${diff.addedPhotosCount} new photo(s) from Google Sheets / AppSheet.`,
            });
          }
        }

        if (!options.silent) {
          setStatusBanner({
            type: 'success',
            text: `Linked & loaded ${pulledProjects.length} project(s), ${pulledAlbums.length} event(s), ${acceptedPhotos.length} photo(s), and ${result.annualTargets.length} annual target(s) from Google Sheets.${sheetDuplicates.length > 0 ? ` ${sheetDuplicates.length} exact duplicate photo(s) were kept in the Sheet but not added to the website.` : ''}`,
          });
        } else if (sheetDuplicates.length > 0) {
          setStatusBanner({
            type: 'info',
            text: `${sheetDuplicates.length} exact duplicate AppSheet photo(s) were kept safely in Google Sheets but not added again to the website.`,
          });
        }
      } else {
        if (!options.silent) {
          setStatusBanner({
            type: 'info',
            text: `Linked empty Google Sheet "${nextPage.spreadsheetTitle}". Click "Push to Sheet" to write your archive tables.`,
          });
        }
      }
    } catch (err) {
      if (handleGoogleApiAuthFailure(err)) return;
      if (!options.silent) {
        setStatusBanner({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to read Google Sheet.',
        });
      }
    } finally {
      sheetPullInProgressRef.current = false;
      setIsSyncingSheet(false);
    }
  }, [grantNewDriveFileToApprovedViewers, handleGoogleApiAuthFailure]);

  // AppSheet writes to the linked Google Sheet. While the archive owner keeps
  // this website open and connected to Google Drive, pull those edits every 30
  // seconds and publish them to the protected share link via Firestore.
  useEffect(() => {
    if (
      isViewOnly ||
      !autoSyncSheet ||
      !isCloudSynced ||
      !user ||
      !accessToken ||
      !page.spreadsheetId
    ) {
      return;
    }
    const linkedSpreadsheetId = page.spreadsheetId;

    const intervalId = window.setInterval(() => {
      if (isSyncingSheet || document.visibilityState !== 'visible') return;
      void pullFromSheetById(linkedSpreadsheetId, { silent: true });
    }, 30_000);

    return () => window.clearInterval(intervalId);
  }, [
    accessToken,
    autoSyncSheet,
    isCloudSynced,
    isSyncingSheet,
    isViewOnly,
    page.spreadsheetId,
    pullFromSheetById,
    user,
  ]);

  const handleRunSystemHealthCheck = useCallback(async (notify = true) => {
    if (!canViewActivity || !user) return;

    setIsCheckingSystemHealth(true);
    const issues: SystemHealthIssue[] = [];
    const addIssue = (area: SystemHealthIssue['area'], message: string) => {
      if (!issues.some((issue) => issue.area === area)) issues.push({ area, message });
    };

    try {
      if (!navigator.onLine) {
        addIssue('website', 'This browser is offline, so the live archive cannot be verified.');
      } else {
        try {
          const healthUrl = new URL(window.location.href);
          healthUrl.search = '';
          healthUrl.hash = '';
          const response = await fetch(healthUrl.toString(), { cache: 'no-store' });
          if (!response.ok) {
            addIssue('website', `The public archive returned HTTP ${response.status}.`);
          }
        } catch {
          addIssue('website', 'The public archive could not be reached from this browser.');
        }
      }

      if (!isCloudSynced) {
        addIssue('database', 'The archive database is not connected in this session.');
      } else {
        try {
          const available = await checkPageAvailable(user.uid);
          if (!available) {
            addIssue('database', 'The archive database did not return this owner workspace.');
          }
        } catch {
          addIssue('database', 'The archive database could not be reached for a fresh check.');
        }
      }

      if (page.spreadsheetId) {
        const token = getAccessToken();
        if (!token) {
          addIssue('drive', 'Google Drive permission has expired. Reconnect Google Drive.');
          addIssue('sheet', 'The linked Google Sheet cannot be checked until Google Drive is reconnected.');
        } else {
          try {
            await inspectSpreadsheet(token, page.spreadsheetId);
          } catch {
            addIssue('sheet', 'The linked Google Sheet could not be read during this check.');
          }
        }
      }

      const checkedAt = new Date().toISOString();
      setLastSystemCheckAt(checkedAt);
      setSystemHealthIssues(issues);
      if (notify) {
        setStatusBanner(
          issues.length === 0
            ? {
                type: 'success',
                text: 'System health check complete: website, archive database, and connected services are ready.',
              }
            : {
                type: 'error',
                text: `System health check found ${issues.length} item${issues.length === 1 ? '' : 's'} that need attention. Open Activity for details.`,
              }
        );
      }
    } finally {
      setIsCheckingSystemHealth(false);
    }
  }, [canViewActivity, isCloudSynced, page, user]);

  // Check when the owner opens Activity, then refresh while it remains open.
  // This is read-only; the explicit button also surfaces a page-level alert.
  useEffect(() => {
    if (activeTab !== 'activity' || !canViewActivity || !user) return;

    void handleRunSystemHealthCheck(false);
    const intervalId = window.setInterval(() => {
      void handleRunSystemHealthCheck(false);
    }, 5 * 60_000);

    return () => window.clearInterval(intervalId);
  }, [activeTab, canViewActivity, handleRunSystemHealthCheck, user]);

  const executePushToSpreadsheet = async (targetSpreadsheetId: string) => {
    const token = getAccessToken();
    if (!token) {
      // An expired session-storage token is removed by `getAccessToken`.
      // Reflect that in React immediately, so the owner gets the reconnect
      // control rather than stale Drive actions after a failed sync attempt.
      setAccessToken(null);
      setStatusBanner({
        type: 'error',
        text: 'Connect / reconnect Google Drive first. Your protected share link is unchanged.',
      });
      return;
    }
    setIsSyncingSheet(true);
    try {
      const nextPage: NgoPage = {
        ...page,
        spreadsheetId: targetSpreadsheetId,
        spreadsheetTitle: page.spreadsheetTitle || `${page.name} — AppSheet Database`,
      };
      await pushAllToSpreadsheet({
        accessToken: token,
        spreadsheetId: targetSpreadsheetId,
        page: nextPage,
        projects,
        albums,
        photos,
        annualTargets: nextPage.annualTargets ?? [],
      });
      if (user && isCloudSynced) {
        await saveNgoPageDoc(nextPage, false);
      }
      setPage(nextPage);
      setStatusBanner({
        type: 'success',
        text: 'Pushed Page_Info, Projects, Events, Photos, and Annual_Targets to Google Sheets.',
      });
    } catch (err) {
      if (handleGoogleApiAuthFailure(err)) return;
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to push to Google Sheet.',
      });
    } finally {
      setIsSyncingSheet(false);
    }
  };

  const restoreTrashItem = async (
    item: TrashItem,
    options?: { silentBanner?: boolean }
  ) => {
    setBusyTrashId(item.id);
    try {
      const token = getAccessToken();
      let driveRestoreWarning = '';

      const restoreDriveIds = async (fileIds: string[]) => {
        if (!token || fileIds.length === 0) return;
        for (const fid of fileIds) {
          try {
            await trashDriveFile(token, fid, false);
          } catch (err) {
            if (!driveRestoreWarning) {
              driveRestoreWarning = isGoogleApiAuthError(err)
                ? ' Reconnect Google Drive if any Drive-backed image previews appear missing.'
                : ' Some Drive files could not be moved out of Google Drive Trash automatically.';
            }
          }
        }
      };

      const driveIdsToRestore =
        item.kind === 'album'
          ? (item.photos ?? []).map((p) => p.driveFileId).filter(Boolean)
          : item.kind === 'photo' && item.photo?.driveFileId
          ? [item.photo.driveFileId]
          : [];
      await restoreDriveIds(driveIdsToRestore);

      const restored = computeRestoreTrashState({
        item,
        projects,
        albums,
        photos,
        trashItems,
        ownerId: user?.uid || 'local',
        fallbackLocation: page.headquarters,
      });

      if (user && isCloudSynced) {
        await restoreTrashItemDocs(user.uid, item, {
          patchedParentAlbum: restored.patchedParentAlbum,
          restoredParentAlbum: restored.restoredParentAlbum,
          alsoDeleteTrashIds: restored.alsoDeleteTrashIds,
        });
      }

      setProjects(restored.nextProjects);
      setAlbums(restored.nextAlbums);
      setPhotos(restored.nextPhotos);
      setTrashItems(restored.nextTrash);

      if (!options?.silentBanner) {
        setStatusBanner({
          type: 'success',
          text: `Restored "${item.title}" back to your archive.${driveRestoreWarning}`,
        });
      }
      await syncSheetIfLinked(
        page,
        restored.nextProjects,
        restored.nextAlbums,
        restored.nextPhotos
      );
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : `Could not restore "${item.title}".`,
      });
    } finally {
      setBusyTrashId(null);
    }
  };

  const restoreAllTrashItems = async () => {
    if (trashItems.length === 0) return;
    setIsTrashBulkBusy(true);
    try {
      const snapshot = [...trashItems];
      let nextProjects = [...projects];
      let nextAlbums = [...albums];
      let nextPhotos = [...photos];
      let workingTrash = [...trashItems];
      const token = getAccessToken();

      // Restore albums and projects first, then individual photos
      const orderedSnapshot = [
        ...snapshot.filter((i) => i.kind !== 'photo'),
        ...snapshot.filter((i) => i.kind === 'photo'),
      ];

      for (const item of orderedSnapshot) {
        if (!workingTrash.some((t) => t.id === item.id)) continue;
        const driveIds =
          item.kind === 'album'
            ? (item.photos ?? []).map((p) => p.driveFileId).filter(Boolean)
            : item.kind === 'photo' && item.photo?.driveFileId
            ? [item.photo.driveFileId]
            : [];
        if (token) {
          for (const fid of driveIds) {
            try {
              await trashDriveFile(token, fid, false);
            } catch {
              // Best-effort Drive untrash
            }
          }
        }
        const restored = computeRestoreTrashState({
          item,
          projects: nextProjects,
          albums: nextAlbums,
          photos: nextPhotos,
          trashItems: workingTrash,
          ownerId: user?.uid || 'local',
          fallbackLocation: page.headquarters,
        });
        if (user && isCloudSynced) {
          await restoreTrashItemDocs(user.uid, item, {
            patchedParentAlbum: restored.patchedParentAlbum,
            restoredParentAlbum: restored.restoredParentAlbum,
            alsoDeleteTrashIds: restored.alsoDeleteTrashIds,
          });
        }
        nextProjects = restored.nextProjects;
        nextAlbums = restored.nextAlbums;
        nextPhotos = restored.nextPhotos;
        workingTrash = restored.nextTrash;
      }

      setProjects(nextProjects);
      setAlbums(nextAlbums);
      setPhotos(nextPhotos);
      setTrashItems(workingTrash);
      setTrashModalOpen(false);
      setStatusBanner({
        type: 'success',
        text: `Restored all ${snapshot.length} item(s) from Trash.`,
      });
      await syncSheetIfLinked(page, nextProjects, nextAlbums, nextPhotos);
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not restore all Trash items.',
      });
    } finally {
      setIsTrashBulkBusy(false);
    }
  };

  // Confirmable Destructive & Workspace-Mutating Actions
  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setIsConfirmBusy(true);
    setConfirmProgress(null);
    try {
      const token = getAccessToken();
      const runDriveWork = async (
        fileIds: string[],
        label: string,
        work: (fileId: string) => Promise<void>,
        onFailure?: (error: unknown) => void
      ) => {
        if (!token) return;
        const uniqueIds = Array.from(new Set(fileIds.filter(Boolean)));
        if (uniqueIds.length === 0) return;
        setConfirmProgress({ label, completed: 0, total: uniqueIds.length });
        await runWithConcurrency(
          uniqueIds,
          3,
          async (fileId) => {
            try {
              await work(fileId);
            } catch (error) {
              onFailure?.(error);
            }
          },
          (completed, total) => setConfirmProgress({ label, completed, total })
        );
      };

      if (pendingConfirm.kind === 'delete-album') {
        const target = pendingConfirm.album;
        const { trashItem: trashEntry, childPhotos } = buildAlbumTrashItem(
          target,
          photos,
          user?.uid || target.ownerId || 'local'
        );
        let driveWarning = '';

        await runDriveWork(
          childPhotos.map((photo) => photo.driveFileId),
          'Moving photos to Google Drive Trash…',
          (fileId) => trashDriveFile(token!, fileId, true),
          (err) => {
            if (!driveWarning) {
              driveWarning = isGoogleApiAuthError(err)
                ? ' Reconnect Google Drive if you also want Drive copies trashed.'
                : ' Note: some Drive files are owned by another teammate so their Drive copies stayed in place.';
            }
          }
        );

        setConfirmProgress({ label: 'Saving a recoverable copy in the secure archive…' });
        if (user && isCloudSynced) {
          await moveAlbumToTrashDocs(
            user.uid,
            trashEntry,
            target.id,
            childPhotos.map((p) => p.id)
          );
        }

        const nextPhotos = photos.filter((p) => p.albumId !== target.id);
        const nextAlbums = albums.filter((a) => a.id !== target.id);
        setPhotos(nextPhotos);
        setAlbums(nextAlbums);
        setTrashItems((prev) => [trashEntry, ...prev]);
        if (reportAlbumId === target.id) {
          setReportAlbumId(null);
        }
        setStatusBanner({
          type: 'info',
          text: `Moved "${target.title}" (${childPhotos.length} photo(s)) to Trash.${driveWarning}`,
          actionLabel: 'Undo',
          onAction: () => {
            void restoreTrashItem(trashEntry);
          },
          secondaryLabel: 'Open Trash',
          onSecondary: () => setTrashModalOpen(true),
        });
        setConfirmProgress({ label: 'Syncing the Google Sheet and AppSheet data…' });
        await syncSheetIfLinked(page, projects, nextAlbums, nextPhotos);
      } else if (pendingConfirm.kind === 'delete-photo') {
        const target = pendingConfirm.photo;
        let driveWarning = '';
        await runDriveWork(
          target.driveFileId ? [target.driveFileId] : [],
          'Moving photo to Google Drive Trash…',
          (fileId) => trashDriveFile(token!, fileId, true),
          (err) => {
            if (!driveWarning) {
              driveWarning = isGoogleApiAuthError(err)
                ? ' Reconnect Google Drive if you also want the Drive copy trashed.'
                : ' Note: the Google Drive copy stayed in Drive due to file permissions.';
            }
          }
        );

        const {
          trashItem: trashEntry,
          nextAlbums,
          nextPhotos,
          patchedParentAlbum,
        } = buildPhotoTrashItem(
          target,
          albums,
          photos,
          user?.uid || target.ownerId || 'local'
        );

        setConfirmProgress({ label: 'Saving a recoverable copy in the secure archive…' });
        if (user && isCloudSynced) {
          await movePhotoToTrashDocs(
            user.uid,
            trashEntry,
            target.id,
            patchedParentAlbum
          );
        }

        setAlbums(nextAlbums);
        setPhotos(nextPhotos);
        setTrashItems((prev) => [trashEntry, ...prev]);
        setLightboxState(null);
        setStatusBanner({
          type: 'info',
          text: `Moved "${target.fileName}" to Trash.${driveWarning}`,
          actionLabel: 'Undo',
          onAction: () => {
            void restoreTrashItem(trashEntry);
          },
          secondaryLabel: 'Open Trash',
          onSecondary: () => setTrashModalOpen(true),
        });
        setConfirmProgress({ label: 'Syncing the Google Sheet and AppSheet data…' });
        await syncSheetIfLinked(page, projects, nextAlbums, nextPhotos);
      } else if (pendingConfirm.kind === 'delete-project') {
        const target = pendingConfirm.project;
        const trashEntry = buildProjectTrashItem(
          target,
          user?.uid || target.ownerId || 'local'
        );

        if (user && isCloudSynced) {
          await moveProjectToTrashDocs(user.uid, trashEntry, target.id);
        }
        const nextProjects = projects.filter((p) => p.id !== target.id);
        setProjects(nextProjects);
        setTrashItems((prev) => [trashEntry, ...prev]);
        if (programFilter === target.name) {
          setProgramFilter('all');
        }
        setStatusBanner({
          type: 'info',
          text: `Moved project "${target.name}" to Trash.`,
          actionLabel: 'Undo',
          onAction: () => {
            void restoreTrashItem(trashEntry);
          },
          secondaryLabel: 'Open Trash',
          onSecondary: () => setTrashModalOpen(true),
        });
        setConfirmProgress({ label: 'Syncing the Google Sheet and AppSheet data…' });
        await syncSheetIfLinked(page, nextProjects, albums, photos);
      } else if (pendingConfirm.kind === 'permanent-delete-trash') {
        const target = pendingConfirm.item;
        const driveIds =
          target.kind === 'album'
            ? (target.photos ?? []).map((p) => p.driveFileId).filter(Boolean)
            : target.kind === 'photo' && target.photo?.driveFileId
            ? [target.photo.driveFileId]
            : [];
        await runDriveWork(
          driveIds,
          'Removing Drive files permanently…',
          (fileId) => deleteDriveFile(token!, fileId)
        );
        setConfirmProgress({ label: 'Removing the permanent Trash record…' });
        if (user && isCloudSynced) {
          await deleteTrashItemDoc(user.uid, target.id);
        }
        setTrashItems((prev) => prev.filter((t) => t.id !== target.id));
        setStatusBanner({
          type: 'info',
          text: `Permanently deleted "${target.title}".`,
        });
      } else if (pendingConfirm.kind === 'empty-trash') {
        const allItems = [...trashItems];
        const driveIds = allItems.flatMap((entry) =>
          entry.kind === 'album'
            ? (entry.photos ?? []).map((photo) => photo.driveFileId).filter(Boolean)
            : entry.kind === 'photo' && entry.photo?.driveFileId
            ? [entry.photo.driveFileId]
            : []
        );
        await runDriveWork(
          driveIds,
          'Removing Drive files permanently…',
          (fileId) => deleteDriveFile(token!, fileId)
        );
        setConfirmProgress({ label: 'Clearing the permanent Trash records…' });
        if (user && isCloudSynced) {
          await clearTrashItemsDocs(
            user.uid,
            allItems.map((t) => t.id)
          );
        }
        setTrashItems([]);
        setTrashModalOpen(false);
        setStatusBanner({
          type: 'info',
          text: `Emptied ${allItems.length} item(s) permanently from Trash.`,
        });
      } else if (pendingConfirm.kind === 'clear-activity') {
        if (!canViewActivity) return;
        setIsClearingActivity(true);
        try {
          const ids = activityEvents.map((ev) => ev.id);
          if (user && isCloudSynced && ids.length > 0) {
            await clearActivityEvents(user.uid, ids);
          }
          setActivityEvents([]);
          try {
            localStorage.removeItem(LOCAL_ACTIVITY_STORAGE_KEY);
          } catch {
            // ignore
          }
          setStatusBanner({
            type: 'info',
            text: `Cleared ${ids.length} activity record(s).`,
          });
        } finally {
          setIsClearingActivity(false);
        }
      } else if (pendingConfirm.kind === 'remove-viewer') {
        await handleRemoveViewer(pendingConfirm.email);
      } else if (pendingConfirm.kind === 'push-overwrite-sheet') {
        await executePushToSpreadsheet(pendingConfirm.spreadsheetId);
      }
    } catch (err) {
      setStatusBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Action failed.',
      });
    } finally {
      setIsConfirmBusy(false);
      setConfirmProgress(null);
      setPendingConfirm(null);
    }
  };

  const applySharingToggle = async (nextEnabled: boolean) => {
    setIsUpdatingShare(true);
    try {
      const driveFileIds = getSharedDriveFileIds();
      const token = getAccessToken();
      if (driveFileIds.length > 0 && !token) {
        throw new Error('Reconnect Google Drive before changing protected sharing for uploaded photos.');
      }

      if (nextEnabled && token) {
        // Older versions could make uploaded files public. Remove that permission
        // before activating the protected link.
        for (const fileId of driveFileIds) {
          await removeDriveFilePublicAccess(token, fileId);
        }
      }

      if (!nextEnabled && token) {
        // Disabling the link also removes prior public sharing and revokes its
        // Drive-file readers.
        for (const fileId of driveFileIds) {
          await removeDriveFilePublicAccess(token, fileId);
        }
        for (const email of allowedViewerEmails) {
          for (const fileId of driveFileIds) {
            await removeDriveFileReader(token, fileId, email);
          }
        }
      }

      const nextPage: NgoPage = { ...page, isPublicShared: nextEnabled };
      if (user && isCloudSynced) {
        if (nextEnabled) {
          await ensureViewerAccessConfig(nextPage.id);
        }
        await saveNgoPageDoc(nextPage, false);
        await syncShareLinkDoc(user.uid, nextPage.id, nextPage.shareId, nextEnabled);
      }
      setPage(nextPage);
      setStatusBanner({
        type: 'success',
        text: nextEnabled
          ? 'Protected share link is active. Approve viewers below before they can open it.'
          : 'Protected share link disabled and approved Drive viewers were removed.',
      });
      await syncSheetIfLinked(nextPage, projects, albums, photos);
    } finally {
      setIsUpdatingShare(false);
    }
  };

  const handleRegenerateShareLink = async () => {
    setIsUpdatingShare(true);
    try {
      const previousShareId = page.shareId;
      const nextShareId = generateSafeId('ngo');
      const nextPage: NgoPage = { ...page, shareId: nextShareId };

      if (user && isCloudSynced) {
        await saveNgoPageDoc(nextPage, false);
        if (previousShareId) {
          await syncShareLinkDoc(user.uid, page.id, previousShareId, false);
        }
        await syncShareLinkDoc(user.uid, nextPage.id, nextShareId, nextPage.isPublicShared);
      }

      setPage(nextPage);
      setStatusBanner({
        type: 'success',
        text: 'Generated a new view-only share link and deactivated the previous link.',
      });
      await syncSheetIfLinked(nextPage, projects, albums, photos);
    } finally {
      setIsUpdatingShare(false);
    }
  };

  const handleSavePageInfo = async (updates: {
    name: string;
    tagline: string;
    mission: string;
    headquarters: string;
    reportingNote?: string;
    coverImageUrl?: string;
    coverFile?: File;
    coverImageUrls?: string[];
    coverFiles?: File[];
    logoUrl?: string;
    logoFile?: File;
  }) => {
    setIsSavingPage(true);
    try {
      const existingCoverUrls = getPageCoverImageUrls(page);
      const requestedCoverUrls =
        updates.coverImageUrls !== undefined
          ? updates.coverImageUrls
          : updates.coverImageUrl !== undefined
            ? [
                updates.coverImageUrl,
                ...existingCoverUrls.filter((url) => url !== updates.coverImageUrl),
              ]
            : existingCoverUrls;
      let resolvedCoverUrls = normalizeCoverImageUrls(requestedCoverUrls, '');
      let resolvedLogoUrl =
        updates.logoUrl !== undefined ? updates.logoUrl : page.logoUrl ?? '';
      let rootFolderId = page.driveRootFolderId;
      const token = getAccessToken();

      const slideshowFiles = updates.coverFiles ?? [];
      const legacyReplacementFile = slideshowFiles.length === 0 ? updates.coverFile : undefined;
      const uploadedCoverUrls: string[] = [];
      for (const coverFile of [...slideshowFiles, ...(legacyReplacementFile ? [legacyReplacementFile] : [])]) {
        if (token) {
          if (!rootFolderId) {
            rootFolderId = await ensureDriveFolder(token, 'NGO Field Albums');
          }
          const uploadedCover = await uploadPhotoToDrive(token, coverFile, rootFolderId);
          uploadedCoverUrls.push(uploadedCover.imageUrl);
          await grantNewDriveFileToApprovedViewers(
            token,
            uploadedCover.driveFileId,
            page.isPublicShared
          );
        } else {
          uploadedCoverUrls.push(URL.createObjectURL(coverFile));
        }
      }
      if (legacyReplacementFile && uploadedCoverUrls[0]) {
        resolvedCoverUrls = normalizeCoverImageUrls(
          [uploadedCoverUrls[0], ...resolvedCoverUrls.filter((url) => url !== uploadedCoverUrls[0])],
          ''
        );
      } else if (uploadedCoverUrls.length > 0) {
        resolvedCoverUrls = normalizeCoverImageUrls([...resolvedCoverUrls, ...uploadedCoverUrls], '');
      }
      if (resolvedCoverUrls.length === 0) {
        resolvedCoverUrls = existingCoverUrls;
      }

      if (updates.logoFile) {
        if (token) {
          if (!rootFolderId) {
            rootFolderId = await ensureDriveFolder(token, 'NGO Field Albums');
          }
          const uploadedLogo = await uploadPhotoToDrive(token, updates.logoFile, rootFolderId);
          resolvedLogoUrl = uploadedLogo.imageUrl;
          await grantNewDriveFileToApprovedViewers(
            token,
            uploadedLogo.driveFileId,
            page.isPublicShared
          );
        } else {
          resolvedLogoUrl = URL.createObjectURL(updates.logoFile);
        }
      }

      const nextPage: NgoPage = {
        ...page,
        name: updates.name,
        tagline: updates.tagline,
        mission: updates.mission,
        headquarters: updates.headquarters,
        reportingNote:
          updates.reportingNote !== undefined
            ? updates.reportingNote
            : page.reportingNote ?? '',
        coverImageUrl: resolvedCoverUrls[0] ?? page.coverImageUrl,
        coverImageUrls: resolvedCoverUrls,
        logoUrl: resolvedLogoUrl,
        driveRootFolderId: rootFolderId,
      };
      if (user && isCloudSynced) {
        await saveNgoPageDoc(nextPage, false);
      }
      setPage(nextPage);
      setStatusBanner({
        type: 'success',
        text: `NGO page branding updated with ${resolvedCoverUrls.length} cover ${resolvedCoverUrls.length === 1 ? 'photo' : 'photos'}.`,
      });
      await syncSheetIfLinked(nextPage, projects, albums, photos);
    } finally {
      setIsSavingPage(false);
    }
  };

  const handleSaveMapConfig = async (nextMapJson: string) => {
    const nextPage: NgoPage = { ...page, mapLayoutJson: nextMapJson };
    setPage(nextPage);
    if (user && isCloudSynced) {
      await saveNgoPageDoc(nextPage, false);
    } else {
      try {
        localStorage.setItem('horizon_field_map_layout_v1', nextMapJson);
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const lightboxAlbum = lightboxState
    ? albums.find((a) => a.id === lightboxState.albumId) ?? null
    : null;
  const lightboxPhotos = lightboxAlbum
    ? photos.filter((p) => p.albumId === lightboxAlbum.id)
    : [];

  const activeReportAlbum = reportAlbumId
    ? albums.find((a) => a.id === reportAlbumId) ?? null
    : null;

  const isArchiveReadyForDeepLink =
    authReady &&
    !isLoadingPage &&
    (shareSlugFromUrl
      ? hasShareAccess
      : isPreviewingShare || (Boolean(user) && isArchiveOwnerEmail(user?.email) && isCloudSynced));

  useEffect(() => {
    if (!pendingAlbumIdFromUrl || !isArchiveReadyForDeepLink) return;
    const match = albums.find((a) => a.id === pendingAlbumIdFromUrl);
    setPendingAlbumIdFromUrl(null);
    if (match) {
      setActiveTab('albums');
      setReportAlbumId(match.id);
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      setStatusBanner({
        type: 'error',
        text: 'The linked event album could not be found. It may have been moved or removed.',
      });
    }
  }, [pendingAlbumIdFromUrl, isArchiveReadyForDeepLink, albums]);

  useEffect(() => {
    if (pendingAlbumIdFromUrl || !isArchiveReadyForDeepLink) return;
    const nextSearch = updateAlbumQueryParam(
      window.location.search,
      activeTab === 'albums' ? reportAlbumId : null
    );
    if (nextSearch !== window.location.search) {
      const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
      window.history.replaceState(null, '', nextUrl);
    }
  }, [pendingAlbumIdFromUrl, isArchiveReadyForDeepLink, activeTab, reportAlbumId]);

  const handleCopyAlbumLink = useCallback(
    async (album: EventAlbum): Promise<boolean> => {
      const isStarterPreview = !shareSlugFromUrl && isPreviewingShare;
      const effectiveShareId = shareSlugFromUrl || (page.isPublicShared ? page.shareId : '');
      const includeShare = !isStarterPreview && Boolean(effectiveShareId);
      const url = buildAlbumDirectUrl(window.location.origin, window.location.pathname, album.id, {
        shareId: effectiveShareId,
        includeShare,
        preview: isStarterPreview,
      });
      const copied = await copyTextToClipboard(url);
      if (copied) {
        setStatusBanner({
          type: 'success',
          text: isStarterPreview
            ? `Direct preview link copied for "${album.title}".`
            : includeShare
              ? `Direct link copied for "${album.title}". Approved team members can open it after signing in with Google.`
              : `Direct link copied for "${album.title}" (owner-only until Protected Sharing is enabled).`,
        });
      } else {
        setStatusBanner({
          type: 'info',
          text: `Copy this direct album link: ${url}`,
        });
      }
      return copied;
    },
    [isPreviewingShare, page.isPublicShared, page.shareId, shareSlugFromUrl]
  );

  const handleSelectTab = (tab: AppTab) => {
    if (tab === 'activity' && !canViewActivity) return;
    setActiveTab(tab);
    setReportAlbumId(null);
  };

  if (shareNotFound) {
    return (
      <div className="relative min-h-screen overflow-hidden flex items-center justify-center p-6">
        <div className="ambient-backdrop no-print" aria-hidden="true">
          <div className="ambient-orb ambient-orb-emerald" />
          <div className="ambient-orb ambient-orb-gold" />
          <div className="ambient-orb ambient-orb-rose" />
          <div className="ambient-orb ambient-orb-teal" />
        </div>
        <div className="relative z-10 glass-card-strong animate-enter max-w-md w-full overflow-hidden rounded-3xl text-center">
          <div className="accent-stripe-top w-full" aria-hidden="true" />
          <div className="p-8">
            <h1 className="font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
              Report Link Unavailable
            </h1>
            <p className="mt-3 text-sm text-[var(--color-slate-navy-muted)] leading-relaxed">
              {shareNotFoundReason ||
                'This view-only NGO report link is either private or no longer active. Please contact the organization owner for an updated link.'}
            </p>
            {shareSlugFromUrl && (
              <p className="mt-3 text-xs font-mono text-[var(--color-slate-navy-muted)] glass-subcard rounded-lg px-3 py-2 break-all">
                Link ID: {shareSlugFromUrl}
              </p>
            )}
            {user && (
              <p className="mt-3 text-xs text-[var(--color-slate-navy-muted)]">
                Signed in as <span className="font-semibold text-[var(--color-slate-navy)]">{user.email}</span>
              </p>
            )}
            <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setShareRetryCount((prev) => prev + 1)}
                className="btn-gradient-navy w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                <span>Retry</span>
              </button>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    void handleSignOut();
                  }}
                  className="btn-glass w-full sm:w-auto px-4 py-2 text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                >
                  Switch Account
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (shareSlugFromUrl && !hasShareAccess) {
    return (
      <AccessGate
        authReady={authReady}
        user={user}
        isSigningIn={isSigningIn}
        isLoading={isLoadingPage}
        requestSent={shareRequestSent}
        message={shareAccessMessage}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSignIn={() => {
          void handleSignIn();
        }}
        onSignOut={() => {
          void handleSignOut();
        }}
        onRequestAccess={() => {
          void handleRequestViewerAccess();
        }}
      />
    );
  }

  // Never render the local starter archive at the plain GitHub Pages address.
  // The owner signs in here; approved viewers continue through their individual
  // protected link, which can safely identify the correct Firestore page.
  if (!shareSlugFromUrl && !isPreviewingShare && (!authReady || !user || !isArchiveOwnerEmail(user.email))) {
    return (
      <ArchiveWelcomeGate
        authReady={authReady}
        user={user}
        isSigningIn={isSigningIn}
        message={rootAccessMessage}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onViewerSignIn={() => {
          void handleVisitorSignIn();
        }}
        onOwnerSignIn={() => {
          void handleSignIn();
        }}
        onSignOut={() => {
          void handleSignOut();
        }}
        onExplorePreview={() => {
          try {
            localStorage.setItem('horizon_preview_mode', 'true');
          } catch {
            // ignore
          }
          setIsPreviewingShare(true);
        }}
      />
    );
  }

  if (!authReady || isLoadingPage) {
    return (
      <div className="relative min-h-screen overflow-hidden text-[var(--color-slate-navy-ink)] flex flex-col">
        <div className="ambient-backdrop no-print" aria-hidden="true">
          <div className="ambient-orb ambient-orb-emerald" />
          <div className="ambient-orb ambient-orb-gold" />
          <div className="ambient-orb ambient-orb-rose" />
          <div className="ambient-orb ambient-orb-teal" />
        </div>
        <header className="relative z-10 glass-header border-b border-white/15 h-16 px-4 sm:px-6 lg:px-10 flex items-center">
          <div className="h-4 w-44 rounded bg-white/25 animate-pulse" />
        </header>
        <div className="relative z-10 glass-surface border-b border-white/70 dark:border-white/12">
          <div className="w-full max-w-none mx-auto lg:px-10">
            <div className="h-48 sm:h-64 md:h-72 lg:h-80 w-full bg-gradient-to-tr from-[#2a9d74]/20 via-[#1b7a8c]/15 to-[#d99130]/20 lg:rounded-b-2xl animate-pulse" />
            <div className="px-4 sm:px-6 lg:px-2 py-5 flex items-center gap-4">
              <div className="w-20 h-20 sm:w-24 sm:h-24 -mt-12 rounded-2xl bg-white/85 dark:bg-[#0f1d2d]/90 border border-white dark:border-white/20 p-1.5 shrink-0 shadow-lg">
                <div className="w-full h-full rounded-xl bg-[var(--color-forest-soft)] animate-pulse" />
              </div>
              <div className="space-y-2 flex-1">
                <div className="h-6 w-56 rounded bg-white/75 dark:bg-white/15 animate-pulse" />
                <div className="h-3.5 w-80 max-w-full rounded bg-white/55 dark:bg-white/10 animate-pulse" />
              </div>
            </div>
          </div>
        </div>
        <main className="relative z-10 flex-1 w-full max-w-none mx-auto px-4 sm:px-6 lg:px-10 py-6">
          <div className="glass-card rounded-2xl p-12 text-center animate-enter">
            <p className="text-sm font-medium text-[var(--color-slate-navy-muted)]">Loading your archive...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <PhotoProtectionProvider
      watermarkLabel={buildWatermarkLabel(page.name, isViewOnly)}
      maxPreviewWidth={900}
      enableWatermark
    >
    <div id="top" className="relative min-h-screen overflow-x-clip text-[var(--color-slate-navy-ink)] flex flex-col">
      <div className="ambient-backdrop no-print" aria-hidden="true">
        <div className="ambient-orb ambient-orb-emerald" />
        <div className="ambient-orb ambient-orb-gold" />
        <div className="ambient-orb ambient-orb-rose" />
        <div className="ambient-orb ambient-orb-teal" />
      </div>


      <PageProfileHeader
        page={page}
        albumCount={albums.length}
        photoCount={linkedPhotosCount}
        activeTab={activeTab}
        isViewOnly={isViewOnly}
        canViewActivity={canViewActivity}
        isPreviewingShare={isPreviewingShare}
        user={user}
        hasDriveToken={Boolean(accessToken)}
        accessToken={accessToken}
        isSigningIn={isSigningIn}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onSelectTab={handleSelectTab}
        onOpenUpload={() => {
          setUploadTargetAlbumId(activeReportAlbum?.id ?? albums[0]?.id ?? null);
          setUploadModalOpen(true);
        }}
        onOpenShare={() => setShareModalOpen(true)}
        onOpenGuide={() => setHowToUseOpen(true)}
        onOpenSearch={() => setArchiveSearchOpen(true)}
        onOpenEditPage={() => setEditPageModalOpen(true)}
        onSignIn={() => {
          void handleSignIn();
        }}
        onSignOut={() => {
          void handleSignOut();
        }}
        onExitPreview={() => {
          try {
            localStorage.removeItem('horizon_preview_mode');
          } catch {
            // ignore
          }
          setIsPreviewingShare(false);
        }}
        onOpenSummaryPrint={() => {
          setActiveTab('summary');
          setReportAlbumId(null);
        }}
        onRefreshShared={
          shareSlugFromUrl && hasShareAccess
            ? () => {
                void refreshSharedArchive({ manual: true });
              }
            : undefined
        }
        isRefreshingShared={isRefreshingShared}
      />

      <main className="relative z-10 flex-1 w-full max-w-none mx-auto px-4 sm:px-6 lg:px-10 py-6">
        {statusBanner && (
          <div
            role="status"
            className={`no-print animate-enter mb-5 px-4 py-3 rounded-2xl backdrop-blur-md border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm ${
              statusBanner.type === 'error'
                ? 'bg-red-50/88 dark:bg-red-950/70 border-red-200/90 dark:border-red-500/40 text-red-800 dark:text-red-200'
                : statusBanner.type === 'success'
                ? 'glass-tint-emerald text-[var(--color-slate-navy)]'
                : 'glass-card text-[var(--color-slate-navy-muted)]'
            }`}
          >
            <span className="font-medium">{statusBanner.text}</span>
            <div className="flex items-center gap-3 shrink-0">
              {statusBanner.actionLabel && statusBanner.onAction && (
                <button
                  type="button"
                  onClick={statusBanner.onAction}
                  className="btn-gradient-navy inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>{statusBanner.actionLabel}</span>
                </button>
              )}
              {statusBanner.secondaryLabel && statusBanner.onSecondary && (
                <button
                  type="button"
                  onClick={statusBanner.onSecondary}
                  className="text-xs font-semibold text-[var(--color-slate-navy)] hover:underline whitespace-nowrap"
                >
                  {statusBanner.secondaryLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => setStatusBanner(null)}
                className="text-xs font-bold text-[var(--color-muted-crimson)] hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {isLoadingPage && authReady ? (
          <div className="glass-card rounded-2xl p-12 text-center">
            <p className="text-sm text-[var(--color-slate-navy-muted)]">Loading event albums...</p>
          </div>
        ) : activeTab === 'albums' && activeReportAlbum ? (
          <AlbumReportView
            page={page}
            album={activeReportAlbum}
            photos={photos}
            isViewOnly={isViewOnly}
            accessToken={accessToken}
            onBack={() => setReportAlbumId(null)}
            onOpenPhoto={(alb, idx) =>
              setLightboxState({ albumId: alb.id, index: idx })
            }
            onAddPhotos={(alb) => {
              setUploadTargetAlbumId(alb.id);
              setUploadModalOpen(true);
            }}
            onEditAlbum={(alb) => {
              setEditingAlbum(alb);
              setEventModalOpen(true);
            }}
            onCopyAlbumLink={handleCopyAlbumLink}
            onTrackActivity={trackActivity}
          />
        ) : activeTab === 'albums' ? (
          <div
            className={`grid grid-cols-1 gap-6 items-start ${
              showSidebar
                ? 'lg:grid-cols-[270px_minmax(0,1fr)] xl:grid-cols-[290px_minmax(0,1fr)]'
                : ''
            }`}
          >
            {/* Left Sidebar Rail */}
            {showSidebar && (
            <aside className="no-print space-y-5 lg:sticky lg:top-20 animate-fade-in">
              <div className="glass-card rounded-2xl px-4 py-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--color-slate-navy)]">
                  Archive Controls
                </span>
                <button
                  type="button"
                  onClick={() => setShowSidebar(false)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] hover:bg-[var(--color-crimson-soft-hover)] transition-colors cursor-pointer"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hide</span>
                </button>
              </div>
              {/* About Box */}
              <div
                ref={aboutRef}
                className="glass-card card-lift rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSidebarPanel('about')}
                    aria-expanded={sidebarPanels.about}
                    aria-controls="archive-about-content"
                    className="flex min-w-0 flex-1 items-start justify-between gap-2 text-left group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <span className="font-serif text-lg font-semibold text-[var(--color-slate-navy)] block">
                        About This Archive
                      </span>
                      {!sidebarPanels.about && (
                        <span className="mt-0.5 block text-[11px] text-[var(--color-slate-navy-muted)] truncate">
                          {page.headquarters || 'Field mission & notes'}
                        </span>
                      )}
                    </div>
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-teal-mist)] group-hover:text-[var(--color-slate-navy)] shrink-0">
                      {sidebarPanels.about ? 'Hide' : 'Show'}
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${sidebarPanels.about ? '' : '-rotate-90'}`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                  {!isViewOnly && (
                    <button
                      type="button"
                      onClick={() => setEditPageModalOpen(true)}
                      aria-label="Edit organization info"
                      className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)] rounded-lg transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {sidebarPanels.about && (
                  <div id="archive-about-content">
                <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-slate-navy-muted)] whitespace-pre-line">
                  {page.mission}
                </p>

                <div className="mt-3.5 pt-3.5 border-t border-[var(--color-ivory-border)] space-y-2">
                  {archiveOverview.eventsCount > 0 && (
                    <p className="text-xs leading-relaxed text-[var(--color-slate-navy)] tabular-nums">
                      <span className="font-semibold">
                        Live Reach
                        {archiveOverview.latestMonthLabel
                          ? ` (Through ${archiveOverview.latestMonthLabel})`
                          : ''}
                        :
                      </span>{' '}
                      <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                        {archiveOverview.totalUniqueReached.toLocaleString()} unique people reached
                      </span>
                      {archiveOverview.totalReturning > 0 && (
                        <span className="text-[var(--color-muted-crimson-dark)] font-medium">
                          {' '}
                          · +{archiveOverview.totalReturning.toLocaleString()} returning
                        </span>
                      )}{' '}
                      across {archiveOverview.eventsCount.toLocaleString()}{' '}
                      {archiveOverview.eventsCount === 1 ? 'event' : 'events'} ·{' '}
                      {archiveOverview.photosCount.toLocaleString()}{' '}
                      {archiveOverview.photosCount === 1 ? 'photo' : 'photos'} ·{' '}
                      {archiveOverview.projectsCount}{' '}
                      {archiveOverview.projectsCount === 1 ? 'project' : 'projects'}.
                    </p>
                  )}
                  <p className="text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)] tabular-nums">
                    {page.reportingNote?.trim() || archiveOverview.defaultReportingNote}
                  </p>
                </div>

                <div className="mt-3.5 pt-3.5 border-t border-[var(--color-ivory-border)] space-y-2 text-xs text-[var(--color-slate-navy-muted)]">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
                    <span>{page.headquarters}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
                    <span>
                      Archive Years: {availableYears.length ? availableYears.join(', ') : '2026'}
                    </span>
                  </div>
                  {!isViewOnly && (page.driveRootFolderId || accessToken) && (
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-crimson)] shrink-0" aria-hidden="true" />
                      {page.driveRootFolderId ? (
                        <a
                          href={`https://drive.google.com/drive/folders/${page.driveRootFolderId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--color-slate-navy)] hover:underline"
                        >
                          Open NGO Folder in Google Drive
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled={isCreatingDriveFolders}
                          onClick={() => {
                            void handleCreateDriveFolders();
                          }}
                          className="font-semibold text-[var(--color-muted-crimson)] hover:underline text-left disabled:opacity-50"
                        >
                          {isCreatingDriveFolders
                            ? 'Creating Drive Folder...'
                            : 'Create NGO Folder in Google Drive →'}
                        </button>
                      )}
                    </div>
                  )}
                  {!isViewOnly && (
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--color-muted-crimson)] shrink-0" aria-hidden="true" />
                      {page.spreadsheetId ? (
                        <a
                          href={`https://docs.google.com/spreadsheets/d/${page.spreadsheetId}/edit`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--color-slate-navy)] hover:underline"
                        >
                          Open Linked Google Sheet
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab('sheet')}
                          className="font-semibold text-[var(--color-muted-crimson)] hover:underline text-left"
                        >
                          Link Google Sheet Database →
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {!isViewOnly && isCloudSynced && albums.length === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleImportSampleAlbums();
                    }}
                    className="mt-4 w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Import Sample NGO Data</span>
                  </button>
                )}
                  </div>
                )}
              </div>

              {/* Dynamic Projects Manager Card */}
              <div className="glass-card card-lift rounded-2xl p-5">
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSidebarPanel('projects')}
                    aria-expanded={sidebarPanels.projects}
                    aria-controls="archive-projects-content"
                    className="min-w-0 w-full text-left group"
                  >
                    <h2 className="font-serif text-[17px] leading-tight font-semibold text-[var(--color-slate-navy)]">
                      NGO Projects ({projects.length})
                    </h2>
                    <p className="inline-flex items-center gap-1 text-[11px] text-[var(--color-slate-navy-muted)] group-hover:text-[var(--color-slate-navy)]">
                      Scope: {selectedMonthLabel ? `${selectedMonthLabel} · ` : ''}
                      {yearFilter === 'all' ? 'All Years' : yearFilter}
                      <span className="ml-1 inline-flex items-center gap-0.5 font-semibold">
                        {sidebarPanels.projects ? 'Hide' : 'Show'}
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform ${sidebarPanels.projects ? '' : '-rotate-90'}`}
                          aria-hidden="true"
                        />
                      </span>
                    </p>
                  </button>
                  {!isViewOnly && (
                    <div className="grid grid-cols-1 gap-1.5 min-[480px]:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setAnnualTargetsModalOpen(true)}
                        className="inline-flex w-full min-w-0 items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap"
                      >
                        <Target className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Annual Targets</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProject(null);
                          setPrefillProjectLead(undefined);
                          setProjectModalOpen(true);
                        }}
                        className="inline-flex w-full min-w-0 items-center justify-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Add Project</span>
                      </button>
                    </div>
                  )}
                </div>

                {sidebarPanels.projects && (
                  <div id="archive-projects-content" className="mt-3 space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setProgramFilter('all')}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-200 cursor-pointer ${
                      programFilter === 'all'
                        ? 'btn-gradient-navy'
                        : 'text-[var(--color-slate-navy-ink)] hover:bg-white/65 dark:hover:bg-white/10'
                    }`}
                  >
                    <span>All Projects</span>
                    <span
                      className={`tabular-nums ${
                        programFilter === 'all' ? 'text-[var(--color-champagne-gold)]' : 'text-[var(--color-slate-navy-muted)]'
                      }`}
                    >
                      {periodAlbumsForSidebar.length}{' '}
                      {periodAlbumsForSidebar.length === 1 ? 'event' : 'events'}
                    </span>
                  </button>

                  {projects.map((proj) => {
                    const progStats = projectProgressByName.get(proj.name.trim().toLowerCase());
                    const projEventCount = progStats?.eventsCount ?? 0;
                    const actualReached = progStats?.actualBeneficiaries ?? 0;
                    const returningCount = progStats?.returningParticipants ?? 0;
                    const targetReached = Math.max(0, Math.round(progStats?.targetBeneficiaries || 0));
                    const targetSource = progStats?.targetSource ?? 'none';
                    const targetYear = progStats?.targetReportingYear;
                    const progressPct =
                      targetReached > 0
                        ? Math.round((actualReached / targetReached) * 100)
                        : null;
                    const barWidthPct =
                      progressPct === null ? 0 : Math.min(100, Math.max(0, progressPct));
                    const isSelected =
                      programFilter !== 'all' &&
                      resolveCanonicalProgramName(programFilter, projects).toLowerCase() ===
                        proj.name.trim().toLowerCase();
                    const teamCount = proj.teamMembers?.length ?? 0;
                    const focalCount = proj.communityFocalPeople?.length ?? 0;
                    return (
                      <div
                        key={proj.id}
                        className={`rounded-xl transition-all duration-200 ${
                          isSelected ? 'btn-gradient-navy' : 'hover:bg-[var(--color-forest-soft)]/70'
                        }`}
                      >
                        <div className="flex items-start gap-1">
                          <button
                            type="button"
                            onClick={() => setProgramFilter(proj.name)}
                            className="flex-1 text-left px-3 py-2 min-w-0"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                              <span className="truncate">{proj.name}</span>
                              <span
                                className={`tabular-nums shrink-0 ${
                                  isSelected ? 'text-[var(--color-champagne-gold)]' : 'text-[var(--color-muted-crimson)]'
                                }`}
                              >
                                {projEventCount} {projEventCount === 1 ? 'event' : 'events'}
                              </span>
                            </div>
                            <p
                              className={`text-[11px] truncate mt-0.5 ${
                                isSelected ? 'text-white/75' : 'text-[var(--color-slate-navy-muted)]'
                              }`}
                            >
                              {[proj.code, proj.status].filter(Boolean).join(' · ') || 'Active'}
                            </p>
                            <div className="mt-1.5 space-y-1">
                              <div
                                className={`flex items-center justify-between gap-2 text-[11px] tabular-nums ${
                                  isSelected ? 'text-white/90' : 'text-[var(--color-slate-navy-muted)]'
                                }`}
                              >
                                {targetReached > 0 ? (
                                  <>
                                    <span className="truncate">
                                      {actualReached.toLocaleString()} / {targetReached.toLocaleString()} reached
                                      {returningCount > 0 ? ` (+${returningCount.toLocaleString()} ret)` : ''}
                                    </span>
                                    <span
                                      className={`font-semibold shrink-0 ${
                                        isSelected
                                          ? 'text-[var(--color-champagne-gold)]'
                                          : progressPct !== null && progressPct >= 100
                                            ? 'text-[var(--color-muted-crimson)]'
                                            : 'text-[var(--color-slate-navy)]'
                                      }`}
                                    >
                                      {progressPct}%
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span className="truncate">
                                      {actualReached.toLocaleString()} reached
                                      {returningCount > 0 ? ` (+${returningCount.toLocaleString()} ret)` : ''}
                                    </span>
                                    <span
                                      className={`shrink-0 ${
                                        isSelected ? 'text-white/65' : 'text-[var(--color-slate-navy-muted)]/80'
                                      }`}
                                    >
                                      No target
                                    </span>
                                  </>
                                )}
                              </div>
                              {targetReached > 0 && (
                                <div
                                  className={`h-1.5 w-full rounded-full overflow-hidden ${
                                    isSelected ? 'bg-white/20' : 'bg-[var(--color-forest-soft)]'
                                  }`}
                                >
                                  <div
                                    className={`h-full rounded-full animate-bar-grow transition-all duration-300 ${
                                      isSelected
                                        ? 'bg-gradient-to-r from-[#f6d27a] via-[#d99130] to-[#5ee0b1]'
                                        : progressPct !== null && progressPct >= 100
                                          ? 'progress-gradient-warm'
                                          : 'progress-gradient-brand'
                                    }`}
                                    style={{ width: `${barWidthPct}%` }}
                                  />
                                </div>
                              )}
                              {yearFilter !== 'all' && (
                                <p
                                  className={`text-[10px] leading-snug ${
                                    isSelected ? 'text-white/65' : 'text-[var(--color-slate-navy-muted)]/80'
                                  }`}
                                >
                                  {targetSource === 'annual'
                                    ? `${targetYear} annual unique-reach target`
                                    : targetSource === 'legacy'
                                      ? `Using legacy target for ${targetYear} — set annual target`
                                      : `No annual target set for ${yearFilter}`}
                                </p>
                              )}
                              {((proj.plannedBudgetUsd ?? 0) > 0 || (proj.securedFundingUsd ?? 0) > 0) && (() => {
                                const planned = Math.max(0, proj.plannedBudgetUsd ?? 0);
                                const secured = Math.max(0, proj.securedFundingUsd ?? 0);
                                const gap = Math.max(0, planned - secured);
                                return (
                                  <p
                                    className={`text-[10px] leading-snug flex items-center gap-1 tabular-nums ${
                                      isSelected
                                        ? gap > 0
                                          ? 'text-amber-200 font-semibold'
                                          : 'text-emerald-200'
                                        : gap > 0
                                          ? 'text-amber-800 dark:text-amber-300 font-semibold'
                                          : 'text-[var(--color-slate-navy-muted)]'
                                    }`}
                                  >
                                    {gap > 0 && <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />}
                                    <span className="truncate">
                                      {gap > 0
                                        ? `Gap: ${formatCurrencyUsd(gap)}`
                                        : `Funded ${formatCurrencyUsd(secured)}`}
                                      {proj.donorName?.trim() ? ` · ${proj.donorName.trim()}` : ''}
                                    </span>
                                  </p>
                                );
                              })()}
                            </div>
                          </button>
                          {!isViewOnly && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProject(proj);
                                setPrefillProjectLead(undefined);
                                setProjectModalOpen(true);
                              }}
                              aria-label={`Edit project or target for ${proj.name}`}
                              className={`p-2 mt-1 mr-1 rounded-md shrink-0 ${
                                isSelected
                                  ? 'text-white/90 hover:text-white hover:bg-white/10'
                                  : 'text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)]'
                              }`}
                            >
                              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                        {proj.lead.trim() && (
                          <div className="px-3 pb-2 -mt-0.5 flex items-center justify-between gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => openCoordinatorHub(proj.lead)}
                              className={`truncate hover:underline font-medium text-left ${
                                isSelected ? 'text-[var(--color-champagne-gold)]' : 'text-[var(--color-slate-navy)]'
                              }`}
                            >
                              Lead: {proj.lead}
                              {teamCount > 0 || focalCount > 0
                                ? ` · ${teamCount} team · ${focalCount} focal`
                                : ' · Team & Focal →'}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {unmappedSidebarProjectRows.map((row) => {
                    const isSelected =
                      programFilter !== 'all' &&
                      resolveCanonicalProgramName(programFilter, projects).toLowerCase() ===
                        row.projectName.trim().toLowerCase();
                    return (
                      <button
                        key={`unmapped_${row.projectName}`}
                        type="button"
                        onClick={() => setProgramFilter(row.projectName)}
                        className={`w-full text-left px-3 py-2 rounded-xl transition-all duration-200 cursor-pointer ${
                          isSelected ? 'btn-gradient-navy' : 'hover:bg-[var(--color-forest-soft)]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                          <span className="truncate">{row.projectName}</span>
                          <span
                            className={`tabular-nums shrink-0 ${
                              isSelected ? 'text-[var(--color-champagne-gold)]' : 'text-[var(--color-muted-crimson)]'
                            }`}
                          >
                            {row.eventsCount} {row.eventsCount === 1 ? 'event' : 'events'}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] truncate mt-0.5 tabular-nums ${
                            isSelected ? 'text-white/80' : 'text-[var(--color-slate-navy-muted)]'
                          }`}
                        >
                          {row.actualBeneficiaries.toLocaleString()} reached
                          {row.returningParticipants > 0
                            ? ` (+${row.returningParticipants.toLocaleString()} ret)`
                            : ''}{' '}
                          · From events
                        </p>
                      </button>
                    );
                  })}
                  </div>
                )}
              </div>

              {/* Filters Box */}
              <div className="glass-card card-lift rounded-2xl p-5 space-y-4">
                <h2 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                  Filter Events
                </h2>

                <div>
                  <label htmlFor="album-search" className="sr-only">
                    Search albums by title, description, or place
                  </label>
                  <div className="relative">
                    <Search
                      className="w-4 h-4 text-[var(--color-slate-navy-muted)] absolute left-3 top-1/2 z-10 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="album-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search place, title, or report..."
                      className="glass-input w-full pl-9 pr-3 py-2 text-sm rounded-xl focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-2">
                    Year
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setYearFilter('all')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                        yearFilter === 'all'
                          ? 'btn-gradient-navy'
                          : 'bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft-hover)]'
                      }`}
                    >
                      All
                    </button>
                    {availableYears.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setYearFilter(yr)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg tabular-nums transition-all cursor-pointer ${
                          yearFilter === yr
                            ? 'btn-gradient-navy'
                            : 'bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft-hover)]'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="month-filter-select"
                    className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
                  >
                    Month
                  </label>
                  <select
                    id="month-filter-select"
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                  >
                    <option value="all">All Months</option>
                    {MONTH_FILTER_OPTIONS.map((month) => (
                      <option key={month.value} value={month.value}>
                        {month.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
                    Filters by the event date. Select a year first for one calendar month.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="program-filter-select"
                    className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
                  >
                    Project
                  </label>
                  <select
                    id="program-filter-select"
                    value={
                      programFilter === 'all'
                        ? 'all'
                        : resolveCanonicalProgramName(programFilter, projects)
                    }
                    onChange={(e) => setProgramFilter(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                  >
                    <option value="all">All Projects</option>
                    {projectNames.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                    Impact &amp; Follow-Up
                  </span>
                  <button
                    type="button"
                    onClick={() => setProvenOnlyFilter((prev) => !prev)}
                    aria-pressed={provenOnlyFilter}
                    className={`w-full inline-flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl border transition-all cursor-pointer ${
                      provenOnlyFilter
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-500/45 text-emerald-950 dark:text-emerald-200 shadow-xs ring-1 ring-emerald-400/40'
                        : 'glass-subcard text-[var(--color-slate-navy)] hover:border-[var(--color-emerald-glow)]/50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-xs ${
                          provenOnlyFilter ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>Proven Results Only</span>
                    </span>
                    <span
                      className={`tabular-nums text-[11px] font-bold ${
                        provenOnlyFilter ? 'text-emerald-800 dark:text-emerald-300' : 'text-[var(--color-slate-navy-muted)]'
                      }`}
                    >
                      {provenCountTotal}
                    </span>
                  </button>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
                    Filters to events with verified or sustained community outcomes for donor review.
                  </p>
                </div>

                {(yearFilter !== 'all' ||
                  monthFilter !== 'all' ||
                  programFilter !== 'all' ||
                  provenOnlyFilter ||
                  searchQuery.trim()) && (
                  <button
                    type="button"
                    onClick={() => {
                      setYearFilter('all');
                      setMonthFilter('all');
                      setProgramFilter('all');
                      setProvenOnlyFilter(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-center text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                  >
                    Clear Event Filters
                  </button>
                )}
              </div>

              {/* Impact Metrics Box */}
              <div className="glass-tint-emerald card-lift rounded-2xl p-5">
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => toggleSidebarPanel('totals')}
                    aria-expanded={sidebarPanels.totals}
                    aria-controls="archive-totals-content"
                    className="min-w-0 flex-1 text-left group cursor-pointer"
                  >
                    <h2 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                      {selectedMonthLabel
                        ? `${selectedMonthLabel} ${yearFilter === 'all' ? 'Summary' : `${yearFilter} Summary`}`
                        : yearFilter === 'all'
                          ? 'Archive Totals'
                          : `${yearFilter} Summary`}
                    </h2>
                    {programFilter !== 'all' && (
                      <p className="text-[11px] text-[var(--color-slate-navy-muted)] mt-0.5 truncate max-w-[160px]">
                        {resolveCanonicalProgramName(programFilter, projects)}
                      </p>
                    )}
                    {!sidebarPanels.totals && (
                      <p className="mt-0.5 text-[11px] font-medium text-[var(--color-slate-navy-muted)] tabular-nums truncate">
                        {summaryStats.totalEvents} events · {summaryStats.totalBeneficiaries.toLocaleString()} reached
                      </p>
                    )}
                    <span className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--color-teal-mist)] group-hover:text-[var(--color-slate-navy)]">
                      {sidebarPanels.totals ? 'Hide totals' : 'Show totals'}
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${sidebarPanels.totals ? '' : '-rotate-90'}`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('summary');
                      setReportAlbumId(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="text-xs font-bold text-[var(--color-muted-crimson)] hover:underline shrink-0"
                  >
                    Full Report →
                  </button>
                </div>
                {sidebarPanels.totals && (
                  <div id="archive-totals-content">
                <div className="mt-4 grid grid-cols-2 gap-3 tabular-nums">
                  <div className="p-3 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
                    <p className="text-xs font-medium text-[var(--color-slate-navy)]">Events</p>
                    <p className="mt-0.5 font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                      {summaryStats.totalEvents}
                    </p>
                  </div>
                  <div className="p-3 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
                    <p className="text-xs font-medium text-[var(--color-slate-navy)]">Photos</p>
                    <p className="mt-0.5 font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                      {summaryStats.totalPhotos}
                    </p>
                  </div>
                  <div className="p-3 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
                    <p className="text-xs font-medium text-[var(--color-slate-navy)]">Locations</p>
                    <p className="mt-0.5 font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                      {summaryStats.uniquePlacesCount}
                    </p>
                  </div>
                  <div className="p-3 bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg">
                    <p className="text-xs font-semibold text-[var(--color-muted-crimson-dark)]">Unique Reached</p>
                    <p className="mt-0.5 font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                      {summaryStats.totalBeneficiaries.toLocaleString()}
                    </p>
                    {summaryStats.totalReturningParticipants > 0 && (
                      <p className="mt-0.5 text-[11px] text-[var(--color-muted-crimson-dark)]">
                        +{summaryStats.totalReturningParticipants.toLocaleString()} returning
                      </p>
                    )}
                  </div>
                </div>
                {sidebarTargetSummary.totalTargetBeneficiaries > 0 && (
                  <div className="mt-3.5 pt-3 border-t border-[var(--color-ivory-border)] space-y-1.5 tabular-nums">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--color-slate-navy)]">Target Goal Progress</span>
                      <span className="font-semibold text-[var(--color-muted-crimson)]">
                        {sidebarTargetSummary.overallProgressPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[var(--color-forest-soft)] rounded-full overflow-hidden">
                      <div
                        className="h-full progress-gradient-warm animate-bar-grow rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(0, sidebarTargetSummary.overallProgressPct ?? 0))}%`,
                        }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--color-slate-navy-muted)]">
                      {sidebarTargetSummary.targetedActualBeneficiaries.toLocaleString()} of{' '}
                      {sidebarTargetSummary.totalTargetBeneficiaries.toLocaleString()} planned target across{' '}
                      {sidebarTargetSummary.totalTargetedProjects}{' '}
                      {sidebarTargetSummary.totalTargetedProjects === 1 ? 'project' : 'projects'}
                    </p>
                  </div>
                )}
                {(sidebarBudgetSummary.totalPlannedBudgetUsd > 0 ||
                  sidebarBudgetSummary.totalSecuredFundingUsd > 0 ||
                  sidebarBudgetSummary.totalSpentUsd > 0) && (
                  <div className="mt-3.5 pt-3 border-t border-[var(--color-ivory-border)] space-y-1 tabular-nums text-xs">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-semibold text-[var(--color-slate-navy)]">Budget &amp; Spend</span>
                      <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                        {formatCurrencyUsd(sidebarBudgetSummary.totalSpentUsd)} spent
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--color-slate-navy-muted)]">
                      {formatCurrencyUsd(sidebarBudgetSummary.totalSecuredFundingUsd)} secured of{' '}
                      {formatCurrencyUsd(sidebarBudgetSummary.totalPlannedBudgetUsd)} planned
                    </p>
                    {sidebarBudgetSummary.totalFundingGapUsd > 0 && (
                      <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Funding Gap: {formatCurrencyUsd(sidebarBudgetSummary.totalFundingGapUsd)}</span>
                      </p>
                    )}
                  </div>
                )}
                  </div>
                )}
              </div>
            </aside>
            )}

            {/* Right Column: Facebook-Style Event Album Feed */}
            <div className="min-w-0 space-y-5">
              {/* Sidebar Toggle & Full-Width Preview Bar */}
              <div className="no-print glass-card rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSidebar((prev) => !prev)}
                    aria-expanded={showSidebar}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      showSidebar
                        ? 'btn-glass text-[var(--color-slate-navy)]'
                        : 'btn-gradient-navy'
                    }`}
                  >
                    {showSidebar ? (
                      <>
                        <PanelLeftClose className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                        <span>Hide Sidebar</span>
                      </>
                    ) : (
                      <>
                        <PanelLeftOpen className="w-3.5 h-3.5 text-[var(--color-champagne-gold)]" aria-hidden="true" />
                        <span>Show Sidebar</span>
                      </>
                    )}
                  </button>

                  {!showSidebar && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openSidebarWithSection('about')}
                        className="btn-glass px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--color-slate-navy)] cursor-pointer"
                      >
                        About
                      </button>
                      <button
                        type="button"
                        onClick={() => openSidebarWithSection('projects')}
                        className="btn-glass px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--color-slate-navy)] cursor-pointer"
                      >
                        Projects ({projects.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => openSidebarWithSection('filters')}
                        className="btn-glass px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--color-slate-navy)] cursor-pointer"
                      >
                        Filters
                      </button>
                      <button
                        type="button"
                        onClick={() => openSidebarWithSection('totals')}
                        className="btn-glass px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[var(--color-slate-navy)] cursor-pointer"
                      >
                        Impact
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {provenOnlyFilter && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-emerald-50/90 dark:bg-emerald-950/65 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-500/40">
                      <span className="w-1.5 h-1.5 rounded-xs bg-emerald-500" aria-hidden="true" />
                      <span>Proven Results</span>
                      <button
                        type="button"
                        onClick={() => setProvenOnlyFilter(false)}
                        aria-label="Remove proven results filter"
                        className="ml-0.5 text-emerald-700 dark:text-emerald-300 hover:text-emerald-950 dark:hover:text-white font-bold cursor-pointer"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {(yearFilter !== 'all' ||
                    monthFilter !== 'all' ||
                    programFilter !== 'all' ||
                    provenOnlyFilter ||
                    searchQuery.trim() !== '') && (
                    <button
                      type="button"
                      onClick={() => {
                        setYearFilter('all');
                        setMonthFilter('all');
                        setProgramFilter('all');
                        setProvenOnlyFilter(false);
                        setSearchQuery('');
                      }}
                      className="text-[11px] font-semibold text-[var(--color-muted-crimson)] hover:underline cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                  <span className="text-[11px] font-semibold text-[var(--color-slate-navy-muted)] tabular-nums">
                    Previewing {displayedAlbums.length} of {filteredAlbums.length}{' '}
                    {filteredAlbums.length === 1 ? 'event' : 'events'}
                  </span>
                </div>
              </div>
              {/* AppSheet Team Updates & Pending Drive Photos Notice (Owner Mode) */}
              {!isViewOnly &&
                (recentTeamUpdates || unresolvedDrivePhotosCount > 0) && (
                  <div className="glass-card rounded-2xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-0.5 text-xs text-[var(--color-slate-navy-ink)]">
                      {recentTeamUpdates && (
                        <p className="font-semibold text-[var(--color-slate-navy)]">
                          Team AppSheet updates synced:{' '}
                          <span className="font-normal text-[var(--color-slate-navy-muted)]">
                            {recentTeamUpdates.albums.length} new{' '}
                            {recentTeamUpdates.albums.length === 1 ? 'event' : 'events'} ·{' '}
                            {recentTeamUpdates.photosAdded}{' '}
                            {recentTeamUpdates.photosAdded === 1 ? 'photo' : 'photos'}
                          </span>
                        </p>
                      )}
                      {unresolvedDrivePhotosCount > 0 && (
                        <p className="text-[var(--color-muted-crimson-dark)] font-medium">
                          {unresolvedDrivePhotosCount} AppSheet{' '}
                          {unresolvedDrivePhotosCount === 1 ? 'photo is' : 'photos are'} still waiting on Google Drive file resolution.
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {unresolvedDrivePhotosCount > 0 && page.spreadsheetId && (
                        <button
                          type="button"
                          disabled={isSyncingSheet}
                          onClick={() => {
                            if (page.spreadsheetId) {
                              void pullFromSheetById(page.spreadsheetId);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] disabled:opacity-50 whitespace-nowrap"
                        >
                          <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isSyncingSheet ? 'Syncing...' : 'Retry Photo Sync'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('sheet')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] whitespace-nowrap"
                      >
                        <span>Review in Sheet &amp; Data</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}

              {/* Quick Event & Photo Composer Bar (Owner Mode only) */}
              {!isViewOnly && (
                <div className="glass-tint-emerald animate-enter rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                      Document a new field event or upload pictures
                    </p>
                    <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                      {accessToken
                        ? page.spreadsheetId
                          ? 'Photos upload to Google Drive and data syncs to your Google Sheet.'
                          : 'Photos upload to Google Drive. Link a Google Sheet in Sheet & Data.'
                        : 'Edit any album card directly or connect Google Drive & Sheets above.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {trashItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTrashModalOpen(true)}
                        className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap tabular-nums cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4 text-[var(--color-rose-tint)]" aria-hidden="true" />
                        <span>Trash ({trashItems.length})</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUploadTargetAlbumId(albums[0]?.id ?? null);
                        setUploadModalOpen(true);
                      }}
                      className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <ImagePlus className="w-4 h-4 text-[var(--color-teal-mist)]" aria-hidden="true" />
                      <span>Upload Pictures</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAlbum(null);
                        setEventModalOpen(true);
                      }}
                      className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>New Event</span>
                    </button>
                  </div>
                </div>
              )}

              {filteredAlbums.length === 0 ? (
                <div className="glass-card animate-enter rounded-2xl p-12 text-center">
                  <h2 className="font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                    No event albums found
                  </h2>
                  <p className="mt-2 text-sm text-[var(--color-slate-navy-muted)] max-w-md mx-auto">
                    {albums.length === 0
                      ? 'Create your first NGO event album, upload photos, or restore deleted items from Trash.'
                      : 'No albums match your current year, project, or search filter.'}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                    {albums.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setYearFilter('all');
                          setMonthFilter('all');
                          setProgramFilter('all');
                          setProvenOnlyFilter(false);
                          setSearchQuery('');
                        }}
                        className="px-4 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)]"
                      >
                        Reset Filters
                      </button>
                    ) : !isViewOnly ? (
                      <>
                        {trashItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setTrashModalOpen(true)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] tabular-nums"
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                            <span>Restore from Trash ({trashItems.length})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAlbum(null);
                            setEventModalOpen(true);
                          }}
                          className="btn-gradient-primary px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Create First Event Album
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={
                      provenOnlyFilter
                        ? 'grid grid-cols-1 min-[460px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 items-stretch'
                        : 'grid gap-5 items-stretch'
                    }
                    style={
                      provenOnlyFilter
                        ? undefined
                        : {
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))',
                          }
                    }
                  >
                    {displayedAlbums.map((album) => {
                      const albumPhotos = photosByAlbumId.get(album.id) ?? [];
                      return (
                        <AlbumFeedCard
                          key={album.id}
                          album={album}
                          photos={albumPhotos}
                          projectNames={projectNames}
                          isViewOnly={isViewOnly}
                          accessToken={accessToken}
                          compact={provenOnlyFilter}
                          onOpenPhoto={(alb, idx) =>
                            setLightboxState({ albumId: alb.id, index: idx })
                          }
                          onOpenAlbumReport={(alb) => {
                            setReportAlbumId(alb.id);
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          onAddPhotosToAlbum={(alb) => {
                            setUploadTargetAlbumId(alb.id);
                            setUploadModalOpen(true);
                          }}
                          onQuickSaveAlbum={handleSaveAlbum}
                          onQuickAddProject={handleQuickAddProject}
                          onRequestDeleteAlbum={(alb) =>
                            setPendingConfirm({ kind: 'delete-album', album: alb })
                          }
                          onCopyAlbumLink={handleCopyAlbumLink}
                        />
                      );
                    })}
                  </div>

                  {filteredAlbums.length > visibleAlbumLimit && (
                    <div className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <p className="text-xs text-[var(--color-slate-navy-muted)] tabular-nums">
                        Showing {displayedAlbums.length} of {filteredAlbums.length} event albums
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setVisibleAlbumLimit((prev) => prev + 18)}
                          className="btn-gradient-navy px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer"
                        >
                          Show More Events ({Math.min(18, filteredAlbums.length - visibleAlbumLimit)})
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisibleAlbumLimit(filteredAlbums.length)}
                          className="btn-glass px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
                        >
                          Show All
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ) : activeTab === 'photos' ? (
          <AllPhotosGrid
            albums={filteredAlbums}
            photos={photos}
            yearFilter={yearFilter}
            programFilter={programFilter}
            availableYears={availableYears}
            projectNames={projectNames}
            isViewOnly={isViewOnly}
            accessToken={accessToken}
            onChangeYear={setYearFilter}
            onChangeProgram={setProgramFilter}
            onOpenAnnualReport={() => {
              setActiveTab('summary');
              setReportAlbumId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenPhoto={(alb, idx) =>
              setLightboxState({ albumId: alb.id, index: idx })
            }
            onOpenUpload={(albId) => {
              setUploadTargetAlbumId(albId ?? albums[0]?.id ?? null);
              setUploadModalOpen(true);
            }}
            onReplacePhotoFile={handleReplacePhotoFile}
            onRequestDeletePhoto={(photo) =>
              setPendingConfirm({ kind: 'delete-photo', photo })
            }
          />
        ) : activeTab === 'about' ? (
          <AboutArchivePage
            page={page}
            projects={projects}
            albums={albums}
            photos={photos}
            archiveOverview={archiveOverview}
            availableYears={availableYears}
            accessToken={accessToken}
            onOpenProjectEvents={(projectName) => {
              setProgramFilter(projectName);
              setReportAlbumId(null);
              setActiveTab('albums');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenTeams={() => {
              setActiveTab('teams');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : activeTab === 'map' ? (
          <ProjectLocationsView
            page={page}
            albums={scopedAlbumsNoSearch}
            isViewOnly={isViewOnly}
            yearFilter={yearFilter}
            programFilter={programFilter}
            availableYears={availableYears}
            projectNames={projectNames}
            onChangeYear={setYearFilter}
            onChangeProgram={setProgramFilter}
            onOpenAnnualReport={() => {
              setActiveTab('summary');
              setReportAlbumId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAlbumReport={(alb) => {
              setActiveTab('albums');
              setReportAlbumId(alb.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : activeTab === 'teams' ? (
          <TeamCommunityHub
            projects={projects}
            albums={albums}
            photos={photos}
            yearFilter={yearFilter}
            programFilter={programFilter}
            availableYears={availableYears}
            projectNames={projectNames}
            selectedCoordinatorKey={selectedCoordinatorKey}
            isViewOnly={isViewOnly}
            accessToken={accessToken}
            onChangeYear={setYearFilter}
            onChangeProgram={setProgramFilter}
            onSelectCoordinator={setSelectedCoordinatorKey}
            onSaveProject={handleSaveProject}
            onBatchSaveProjects={handleBatchSaveProjects}
            onUploadProfilePhoto={handleUploadProfilePhoto}
            onEditProject={(proj) => {
              setEditingProject(proj);
              setPrefillProjectLead(undefined);
              setProjectModalOpen(true);
            }}
            onAddProject={(leadName) => {
              setEditingProject(null);
              setPrefillProjectLead(leadName);
              setProjectModalOpen(true);
            }}
            onOpenProjectEvents={(progName) => {
              setProgramFilter(progName);
              setReportAlbumId(null);
              setActiveTab('albums');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenProjectMap={(progName) => {
              setProgramFilter(progName);
              setActiveTab('map');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenProjectReport={(progName) => {
              setProgramFilter(progName);
              setReportAlbumId(null);
              setActiveTab('summary');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenAlbum={(alb) => {
              setActiveTab('albums');
              setReportAlbumId(alb.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : activeTab === 'sheet' && !isViewOnly ? (
          <SheetDataWorkspace
            page={page}
            projects={projects}
            albums={albums}
            photos={photos}
            projectNames={projectNames}
            hasGoogleToken={Boolean(accessToken)}
            isSigningIn={isSigningIn}
            autoSyncSheet={autoSyncSheet}
            isSyncingSheet={isSyncingSheet}
            isCreatingDriveFolders={isCreatingDriveFolders}
            isPreparingAppSheetPhotos={isPreparingAppSheetPhotos}
            onToggleAutoSyncSheet={setAutoSyncSheet}
            onSignIn={() => {
              void handleSignIn();
            }}
            onCreateDriveFolders={handleCreateDriveFolders}
            onPrepareAppSheetMobilePhotos={handlePrepareAppSheetMobilePhotos}
            onCreateSpreadsheet={handleCreateSpreadsheet}
            onLinkSpreadsheet={async (spreadsheetId, mode) => {
              if (mode === 'pull') {
                await pullFromSheetById(spreadsheetId);
              } else {
                setPendingConfirm({ kind: 'push-overwrite-sheet', spreadsheetId });
              }
            }}
            onPushSpreadsheet={async () => {
              if (!page.spreadsheetId) return;
              setPendingConfirm({
                kind: 'push-overwrite-sheet',
                spreadsheetId: page.spreadsheetId,
              });
            }}
            onPullSpreadsheet={async () => {
              if (!page.spreadsheetId) return;
              await pullFromSheetById(page.spreadsheetId);
            }}
            onManageAnnualTargets={() => setAnnualTargetsModalOpen(true)}
            onAddProject={() => {
              setEditingProject(null);
              setPrefillProjectLead(undefined);
              setProjectModalOpen(true);
            }}
            onSaveProject={handleSaveProject}
            onDeleteProject={(proj) =>
              setPendingConfirm({ kind: 'delete-project', project: proj })
            }
            onAddEvent={() => {
              setEditingAlbum(null);
              setEventModalOpen(true);
            }}
            onSaveAlbum={handleSaveAlbum}
            onDeleteAlbum={(alb) =>
              setPendingConfirm({ kind: 'delete-album', album: alb })
            }
            onAddPhotos={() => {
              setUploadTargetAlbumId(albums[0]?.id ?? null);
              setUploadModalOpen(true);
            }}
            onUpdatePhoto={handleUpdatePhoto}
            onReplacePhotoFile={handleReplacePhotoFile}
            onDeletePhoto={(ph) =>
              setPendingConfirm({ kind: 'delete-photo', photo: ph })
            }
            onSavePage={handleSavePageInfo}
            lastSyncedAt={lastSyncedAt}
            recentTeamUpdates={recentTeamUpdates}
            unresolvedDrivePhotosCount={unresolvedDrivePhotosCount}
            trashCount={trashItems.length}
            onClearRecentUpdates={() => setRecentTeamUpdates(null)}
            onOpenAlbumFromSync={(alb) => {
              setActiveTab('albums');
              setReportAlbumId(alb.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onEditAlbumFromSync={(alb) => {
              setEditingAlbum(alb);
              setEventModalOpen(true);
            }}
            onOpenAnnualReport={() => {
              setActiveTab('summary');
              setReportAlbumId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCoordinator={(leadName) => openCoordinatorHub(leadName)}
            onOpenTrash={() => setTrashModalOpen(true)}
          />
        ) : activeTab === 'activity' && canViewActivity ? (
          <ActivityDashboard
            events={activityEvents}
            isLoading={isLoadingActivity}
            isClearing={isClearingActivity}
            isCloudSynced={isCloudSynced}
            isBrowserOnline={isBrowserOnline}
            hasDriveConnection={Boolean(accessToken)}
            hasLinkedSheet={Boolean(page.spreadsheetId)}
            isAutoSyncEnabled={autoSyncSheet}
            lastSheetSyncAt={lastSyncedAt}
            lastSystemCheckAt={lastSystemCheckAt}
            healthIssues={systemHealthIssues}
            isCheckingSystemHealth={isCheckingSystemHealth}
            onRefresh={() => {
              if (user && isCloudSynced) {
                void refreshActivityEvents(user.uid);
              }
            }}
            onClearHistory={() => setPendingConfirm({ kind: 'clear-activity' })}
            onRunSystemHealthCheck={() => {
              void handleRunSystemHealthCheck();
            }}
            backupData={{ page, projects, albums, photos, trashItems }}
            onRestoreBackup={async (verified: VerifiedBackupResult) => {
              const ownerId = user?.uid || page.ownerId;
              const restoredPage: NgoPage = {
                ...verified.data.page,
                id: page.id,
                ownerId,
                shareId: page.shareId,
                isPublicShared: page.isPublicShared,
              };
              const restoredProjects = verified.data.projects.map((p) => ({ ...p, ownerId }));
              const restoredAlbums = verified.data.albums.map((a) => ({ ...a, ownerId }));
              const restoredPhotos = verified.data.photos.map((ph) => ({ ...ph, ownerId }));

              const mergeById = <T extends { id: string }>(current: T[], incoming: T[]): T[] => {
                const map = new Map(current.map((item) => [item.id, item]));
                for (const item of incoming) {
                  map.set(item.id, item);
                }
                return Array.from(map.values());
              };

              setPage(restoredPage);
              setProjects((prev) => mergeById(prev, restoredProjects));
              setAlbums((prev) => mergeById(prev, restoredAlbums));
              setPhotos((prev) => mergeById(prev, restoredPhotos));

              if (isCloudSynced && user && !isViewOnly) {
                await saveNgoPageDoc(restoredPage, false);
                for (const proj of restoredProjects) {
                  await upsertProjectDoc(user.uid, proj);
                }
                for (const alb of restoredAlbums) {
                  await upsertAlbumDoc(user.uid, alb);
                }
                for (const ph of restoredPhotos) {
                  await upsertPhotoDoc(user.uid, ph);
                }
              }
            }}
          />
        ) : (
          <AnnualSummaryView
            page={page}
            projects={projects}
            albums={albums}
            photos={photos}
            projectNames={projectNames}
            selectedYear={yearFilter}
            selectedProgram={programFilter}
            onChangeYear={setYearFilter}
            onChangeProgram={setProgramFilter}
            isViewOnly={isViewOnly}
            accessToken={accessToken}
            onEditAlbum={(alb) => {
              setEditingAlbum(alb);
              setEventModalOpen(true);
            }}
            onOpenAlbum={(alb) => {
              setReportAlbumId(alb.id);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenCoordinator={(leadName) => openCoordinatorHub(leadName)}
            onTrackActivity={trackActivity}
          />
        )}
      </main>

      <footer className="no-print relative z-10 glass-footer border-t border-white/15 text-white/85 mt-12">
        <div className="glass-header-bar h-[2px] w-full opacity-85" aria-hidden="true" />
        <div className="w-full max-w-none mx-auto px-4 sm:px-6 lg:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <span className="font-medium text-white text-center sm:text-left">
            {page.name} · NGO Event Photo Archive &amp; Annual Summary
          </span>
          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-4 gap-y-2">
            <a
              href={`${window.location.pathname}?legal=privacy`}
              className="hover:text-[var(--color-champagne-gold)] transition-colors"
            >
              Privacy
            </a>
            <a
              href={`${window.location.pathname}?legal=terms`}
              className="hover:text-[var(--color-champagne-gold)] transition-colors"
            >
              Terms
            </a>
            <button
              type="button"
              onClick={() => {
                handleSelectTab('map');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[var(--color-champagne-gold)] transition-colors cursor-pointer ${
                activeTab === 'map' ? 'text-[var(--color-champagne-gold)] font-semibold' : ''
              }`}
            >
              Project Locations
            </button>
            <button
              type="button"
              onClick={() => {
                handleSelectTab('summary');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`hover:text-[var(--color-champagne-gold)] transition-colors cursor-pointer ${
                activeTab === 'summary' ? 'text-[var(--color-champagne-gold)] font-semibold' : ''
              }`}
            >
              Annual Summary &amp; Print
            </button>
            {!isViewOnly && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectTab('sheet');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`hover:text-[var(--color-champagne-gold)] transition-colors cursor-pointer ${
                    activeTab === 'sheet' ? 'text-[var(--color-champagne-gold)] font-semibold' : ''
                  }`}
                >
                  Sheet &amp; Data
                </button>
                {canViewActivity && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectTab('activity');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`hover:text-[var(--color-champagne-gold)] transition-colors cursor-pointer ${
                      activeTab === 'activity' ? 'text-[var(--color-champagne-gold)] font-semibold' : ''
                    }`}
                  >
                    Activity
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="hover:text-[var(--color-champagne-gold)] transition-colors cursor-pointer"
                >
                  View-Only Sharing
                </button>
                <button
                  type="button"
                  onClick={() => setHowToUseOpen(true)}
                  className="hover:text-[var(--color-champagne-gold)] transition-colors cursor-pointer"
                >
                  How to Use
                </button>
              </>
            )}
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ArchiveSearchModal
        isOpen={archiveSearchOpen}
        albums={albums}
        photos={photos}
        projects={projects}
        onClose={() => setArchiveSearchOpen(false)}
        onOpenAlbum={(album) => {
          setActiveTab('albums');
          setReportAlbumId(album.id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenPhoto={(photo) => {
          const albumPhotos = photos.filter((item) => item.albumId === photo.albumId);
          const index = Math.max(0, albumPhotos.findIndex((item) => item.id === photo.id));
          setLightboxState({ albumId: photo.albumId, index });
        }}
        onOpenProject={(project) => {
          setProgramFilter(project.name);
          setReportAlbumId(null);
          setActiveTab('albums');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenPersonProject={(project) => {
          setProgramFilter(project.name);
          setReportAlbumId(null);
          setActiveTab('teams');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <PhotoLightboxModal
        album={lightboxAlbum}
        photos={lightboxPhotos}
        allAlbums={albums}
        initialIndex={lightboxState?.index ?? 0}
        isViewOnly={isViewOnly}
        accessToken={accessToken}
        onClose={() => setLightboxState(null)}
        onOpenAlbumReport={(alb) => {
          setActiveTab('albums');
          setReportAlbumId(alb.id);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onUpdatePhoto={handleUpdatePhoto}
        onReplacePhotoFile={handleReplacePhotoFile}
        onSetAlbumCover={handleSetAlbumCover}
        onRequestDeletePhoto={(photo) =>
          setPendingConfirm({ kind: 'delete-photo', photo })
        }
        onTrackActivity={trackActivity}
      />

      <EventAlbumModal
        isOpen={eventModalOpen}
        editingAlbum={editingAlbum}
        projectNames={projectNames}
        isSaving={isSavingAlbum}
        onClose={() => {
          setEventModalOpen(false);
          setEditingAlbum(null);
        }}
        onQuickAddProject={handleQuickAddProject}
        onSave={handleSaveAlbum}
      />

      <ProjectModal
        isOpen={projectModalOpen}
        editingProject={editingProject}
        prefillLead={prefillProjectLead}
        isSaving={isSavingProject}
        accessToken={accessToken}
        onUploadProfilePhoto={handleUploadProfilePhoto}
        onClose={() => {
          setProjectModalOpen(false);
          setEditingProject(null);
          setPrefillProjectLead(undefined);
        }}
        onSave={handleSaveProject}
        onDelete={(proj) => {
          setProjectModalOpen(false);
          setEditingProject(null);
          setPrefillProjectLead(undefined);
          setPendingConfirm({ kind: 'delete-project', project: proj });
        }}
        onOpenCoordinatorHub={(coordName) => openCoordinatorHub(coordName)}
      />

      <AnnualTargetsModal
        isOpen={annualTargetsModalOpen}
        projects={projects}
        annualTargets={page.annualTargets ?? []}
        initialYear={yearFilter}
        isSaving={isSavingAnnualTarget}
        onClose={() => setAnnualTargetsModalOpen(false)}
        onSave={handleSaveAnnualTarget}
      />

      <UploadPhotosModal
        isOpen={uploadModalOpen}
        albums={albums}
        photos={photos}
        projectNames={projectNames}
        initialAlbumId={uploadTargetAlbumId}
        hasDriveToken={Boolean(accessToken)}
        onClose={() => setUploadModalOpen(false)}
        onQuickAddProject={handleQuickAddProject}
        onUploadComplete={handleUploadPhotos}
      />

      <ShareModal
        isOpen={shareModalOpen}
        page={page}
        isSignedIn={Boolean(user && isCloudSynced)}
        hasDrivePhotos={photos.some((p) => Boolean(p.driveFileId))}
        isUpdating={isUpdatingShare || isViewerAccessLoading}
        allowedViewerEmails={allowedViewerEmails}
        pendingAccessRequests={pendingAccessRequests}
        onClose={() => setShareModalOpen(false)}
        onToggleSharing={(nextEnabled) => {
          void applySharingToggle(nextEnabled);
        }}
        onRegenerateShareLink={handleRegenerateShareLink}
        onPreviewViewOnly={() => setIsPreviewingShare(true)}
        onAddViewer={handleAddViewer}
        onApproveRequest={handleApproveViewerRequest}
        onDeclineRequest={handleDeclineViewerRequest}
        onRemoveViewer={(email) => setPendingConfirm({ kind: 'remove-viewer', email })}
      />

      <EditPageModal
        isOpen={editPageModalOpen}
        page={page}
        isSaving={isSavingPage}
        hasDriveToken={Boolean(accessToken)}
        onClose={() => setEditPageModalOpen(false)}
        onSave={handleSavePageInfo}
      />

      <HowToUseModal
        isOpen={howToUseOpen}
        isViewOnly={isViewOnly}
        onClose={() => setHowToUseOpen(false)}
        onOpenSheetData={() => setActiveTab('sheet')}
      />

      <TrashModal
        isOpen={trashModalOpen}
        items={trashItems}
        accessToken={accessToken}
        busyTrashId={busyTrashId}
        isBulkBusy={isTrashBulkBusy}
        onClose={() => setTrashModalOpen(false)}
        onRestore={(item) => {
          void restoreTrashItem(item);
        }}
        onRestoreAll={() => {
          void restoreAllTrashItems();
        }}
        onPermanentDelete={(item) =>
          setPendingConfirm({ kind: 'permanent-delete-trash', item })
        }
        onEmptyTrash={() => setPendingConfirm({ kind: 'empty-trash' })}
      />

      {isConfirmBusy && isConfirmMinimized && (
        <button
          type="button"
          onClick={() => setIsConfirmMinimized(false)}
          aria-label="Show background action progress"
          className="no-print glass-card-strong animate-modal-pop fixed bottom-5 right-5 z-[60] w-[min(23rem,calc(100vw-2.5rem))] rounded-2xl p-4 text-left shadow-2xl transition hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[var(--color-teal-mist)] cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-forest-soft)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--color-slate-navy)]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                {confirmProgress?.label ?? 'Finishing your secure update…'}
              </span>
              <span className="mt-0.5 block text-xs text-[var(--color-slate-navy-muted)]">
                {typeof confirmProgress?.completed === 'number' && typeof confirmProgress?.total === 'number'
                  ? `${confirmProgress.completed} of ${confirmProgress.total} photos complete`
                  : 'You can browse while this completes.'}
              </span>
            </span>
            <span className="text-xs font-semibold text-[var(--color-muted-crimson)]">Show</span>
          </div>
          {typeof confirmProgress?.completed === 'number' &&
            typeof confirmProgress?.total === 'number' &&
            confirmProgress.total > 0 && (
              <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-[var(--color-ivory-border)]">
                <span
                  className="block h-full rounded-full bg-[var(--color-crimson-solid)] transition-all duration-200"
                  style={{
                    width: `${Math.round((confirmProgress.completed / confirmProgress.total) * 100)}%`,
                  }}
                />
              </span>
            )}
          <span className="mt-3 block border-t border-[var(--color-ivory-border)] pt-2.5 text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
            Browsing is safe. Please wait to add, edit, upload, or start another sync until this card finishes.
          </span>
        </button>
      )}

      <ConfirmDialog
        isOpen={pendingConfirm !== null}
        title={
          pendingConfirm?.kind === 'delete-album'
            ? `Move "${pendingConfirm.album.title}" to Trash?`
            : pendingConfirm?.kind === 'delete-photo'
            ? `Move "${pendingConfirm.photo.fileName}" to Trash?`
            : pendingConfirm?.kind === 'delete-project'
            ? `Move Project "${pendingConfirm.project.name}" to Trash?`
            : pendingConfirm?.kind === 'permanent-delete-trash'
            ? `Permanently Delete "${pendingConfirm.item.title}"?`
            : pendingConfirm?.kind === 'empty-trash'
            ? `Empty All ${trashItems.length} Trash Items?`
            : pendingConfirm?.kind === 'clear-activity'
            ? `Clear All ${activityEvents.length} Activity Records?`
            : pendingConfirm?.kind === 'remove-viewer'
            ? `Remove ${pendingConfirm.email}?`
            : pendingConfirm?.kind === 'push-overwrite-sheet'
            ? 'Sync & Overwrite Google Sheet Tabs?'
            : 'Confirm action'
        }
        message={
          pendingConfirm?.kind === 'delete-album'
            ? `This moves "${pendingConfirm.album.title}" and ${
                photos.filter((p) => p.albumId === pendingConfirm.album.id).length
              } photo(s) to Trash where you can restore them anytime${
                accessToken ? ' (synced files move to Google Drive Trash)' : ''
              }.`
            : pendingConfirm?.kind === 'delete-photo'
            ? `This moves "${pendingConfirm.photo.fileName}" to Trash where you can restore it anytime${
                pendingConfirm.photo.driveFileId && accessToken
                  ? ' (and moves the file to Google Drive Trash)'
                  : ''
              }.`
            : pendingConfirm?.kind === 'delete-project'
            ? `This moves "${pendingConfirm.project.name}" (including its team members and community focal leaders) to Trash so you can restore it anytime. Existing event albums under this project stay intact.`
            : pendingConfirm?.kind === 'permanent-delete-trash'
            ? `This permanently deletes "${pendingConfirm.item.title}" from Trash${
                accessToken ? ' and permanently deletes any synced Google Drive files' : ''
              }. This cannot be undone.`
            : pendingConfirm?.kind === 'empty-trash'
            ? `This permanently deletes all ${trashItems.length} item(s) in Trash${
                accessToken ? ' and their Google Drive files' : ''
              }. This cannot be undone.`
            : pendingConfirm?.kind === 'clear-activity'
            ? `This permanently removes all ${activityEvents.length} recorded view, download, and print activity logs from your dashboard. Your archive events, photos, Google Sheet, and shared links will not be affected.`
            : pendingConfirm?.kind === 'remove-viewer'
            ? `This person will no longer be able to open the protected archive. If photos are stored in Google Drive, their direct reader access to those files will also be removed.`
            : pendingConfirm?.kind === 'push-overwrite-sheet'
            ? `This will write your current Page_Info, Projects (${projects.length}), Events (${albums.length}), and Photos (${photos.length}) tables to Google Sheet "${pendingConfirm.spreadsheetId}", replacing existing rows in those tabs.`
            : 'Please confirm this action.'
        }
        confirmLabel={
          pendingConfirm?.kind === 'push-overwrite-sheet'
            ? 'Push to Google Sheet'
            : pendingConfirm?.kind === 'remove-viewer'
            ? 'Remove Viewer'
            : pendingConfirm?.kind === 'clear-activity'
            ? 'Clear History'
            : pendingConfirm?.kind === 'permanent-delete-trash' ||
              pendingConfirm?.kind === 'empty-trash'
            ? 'Delete Forever'
            : 'Move to Trash'
        }
        tone={
          pendingConfirm?.kind === 'push-overwrite-sheet'
            ? 'primary'
            : 'danger'
        }
        isBusy={isConfirmBusy}
        progress={confirmProgress}
        isMinimized={isConfirmMinimized}
        onMinimize={() => setIsConfirmMinimized(true)}
        onConfirm={() => {
          void executeConfirmedAction();
        }}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
    </PhotoProtectionProvider>
  );
}
