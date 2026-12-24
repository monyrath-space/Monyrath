import { useMemo, useState } from 'react';
import {
  CircleAlert,
  CircleCheck,
  Cloud,
  Download,
  Eye,
  FileArchive,
  HardDrive,
  Lock,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Server,
  ShieldCheck,
  TableProperties,
  TabletSmartphone,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import type { ActivityAction, ActivityEvent } from '../types';
import {
  buildActivityCsv,
  computeActivityAnalytics,
  formatActivityDateTime,
  type ActivityTimeframe,
} from '../utils/activityLogic';
import {
  computeBackupCounts,
  createArchiveBackupEnvelope,
  decryptAndVerifyArchiveBackup,
  encryptArchiveBackup,
  isEncryptedBackupText,
  type ArchiveBackupData,
  type VerifiedBackupResult,
} from '../utils/backupCrypto';

export type SystemHealthArea = 'website' | 'database' | 'drive' | 'sheet' | 'appsheet';

export interface SystemHealthIssue {
  area: SystemHealthArea;
  message: string;
}

interface ActivityDashboardProps {
  events: ActivityEvent[];
  isLoading: boolean;
  isClearing: boolean;
  isCloudSynced: boolean;
  isBrowserOnline: boolean;
  hasDriveConnection: boolean;
  hasLinkedSheet: boolean;
  isAutoSyncEnabled: boolean;
  lastSheetSyncAt: string | null;
  lastSystemCheckAt: string | null;
  healthIssues: SystemHealthIssue[];
  isCheckingSystemHealth: boolean;
  onRefresh: () => void;
  onClearHistory: () => void;
  onRunSystemHealthCheck: () => void;
  backupData?: ArchiveBackupData;
  onRestoreBackup?: (backup: VerifiedBackupResult) => Promise<void> | void;
}

const ACTION_LABELS: Record<ActivityAction, string> = {
  view: 'Viewed',
  download: 'Downloaded',
  print: 'Printed',
};

const TARGET_LABELS: Record<ActivityEvent['targetType'], string> = {
  archive: 'Archive',
  album: 'Album',
  photo: 'Photo',
  report: 'Event Report',
  summary: 'Annual Summary',
};

export function ActivityDashboard({
  events,
  isLoading,
  isClearing,
  isCloudSynced,
  isBrowserOnline,
  hasDriveConnection,
  hasLinkedSheet,
  isAutoSyncEnabled,
  lastSheetSyncAt,
  lastSystemCheckAt,
  healthIssues,
  isCheckingSystemHealth,
  onRefresh,
  onClearHistory,
  onRunSystemHealthCheck,
  backupData,
  onRestoreBackup,
}: ActivityDashboardProps) {
  const [timeframe, setTimeframe] = useState<ActivityTimeframe>('30d');
  const [actionFilter, setActionFilter] = useState<ActivityAction | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [verifyPassphrase, setVerifyPassphrase] = useState('');
  const [selectedBackupText, setSelectedBackupText] = useState<string | null>(null);
  const [selectedBackupName, setSelectedBackupName] = useState('');
  const [selectedBackupEncrypted, setSelectedBackupEncrypted] = useState(false);
  const [verifiedBackup, setVerifiedBackup] = useState<VerifiedBackupResult | null>(null);
  const [backupStatus, setBackupStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isBackupBusy, setIsBackupBusy] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem('horizon_last_backup_at');
    } catch {
      return null;
    }
  });

  const analytics = useMemo(
    () =>
      computeActivityAnalytics(events, {
        timeframe,
        action: actionFilter,
        query: searchQuery,
      }),
    [events, timeframe, actionFilter, searchQuery]
  );

  const maxDailyTotal = useMemo(
    () => Math.max(1, ...analytics.dailyTrend.map((d) => d.total)),
    [analytics.dailyTrend]
  );

  const handleExportCsv = () => {
    const csv = buildActivityCsv(analytics.filteredEvents);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `archive-activity-${timeframe}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const liveBackupCounts = useMemo(
    () => (backupData ? computeBackupCounts(backupData) : null),
    [backupData]
  );

  const saveJsonDownload = (content: string, fileName: string) => {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    const nowIso = new Date().toISOString();
    setLastBackupAt(nowIso);
    try {
      localStorage.setItem('horizon_last_backup_at', nowIso);
    } catch {
      // Storage may be disabled in restricted browsers.
    }
  };

  const handleDownloadEncryptedBackup = async () => {
    if (!backupData) return;
    setBackupStatus(null);
    setIsBackupBusy(true);
    try {
      const encrypted = await encryptArchiveBackup(backupData, backupPassphrase);
      const stamp = new Date().toISOString().slice(0, 10);
      saveJsonDownload(JSON.stringify(encrypted, null, 2), `ngo-archive-backup-${stamp}.enc.json`);
      setBackupPassphrase('');
      setBackupStatus({
        type: 'success',
        text: `Encrypted backup saved (${encrypted.counts.projects} projects, ${encrypted.counts.albums} albums, ${encrypted.counts.photos} photos). Keep your passphrase somewhere safe offline.`,
      });
    } catch (err) {
      setBackupStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not create encrypted backup.',
      });
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handleDownloadPlainBackup = async () => {
    if (!backupData) return;
    setBackupStatus(null);
    setIsBackupBusy(true);
    try {
      const plain = await createArchiveBackupEnvelope(backupData);
      const stamp = new Date().toISOString().slice(0, 10);
      saveJsonDownload(JSON.stringify(plain, null, 2), `ngo-archive-backup-${stamp}.json`);
      setBackupStatus({
        type: 'success',
        text: `Portable JSON backup saved with integrity checksum (${plain.counts.albums} albums, ${plain.counts.photos} photos). Store offline securely.`,
      });
    } catch (err) {
      setBackupStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not export portable backup.',
      });
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handleBackupFileSelected = async (file: File | null) => {
    setVerifiedBackup(null);
    setBackupStatus(null);
    if (!file) {
      setSelectedBackupText(null);
      setSelectedBackupName('');
      setSelectedBackupEncrypted(false);
      return;
    }
    try {
      const text = await file.text();
      const encrypted = isEncryptedBackupText(text);
      setSelectedBackupText(text);
      setSelectedBackupName(file.name);
      setSelectedBackupEncrypted(encrypted);
      if (!encrypted) {
        const verified = await decryptAndVerifyArchiveBackup(text);
        setVerifiedBackup(verified);
        setBackupStatus({
          type: 'success',
          text: `Verified "${file.name}" (${verified.counts.projects} projects, ${verified.counts.albums} albums, ${verified.counts.photos} photos). SHA-256 checksum matches.`,
        });
      }
    } catch (err) {
      setSelectedBackupText(null);
      setSelectedBackupName('');
      setSelectedBackupEncrypted(false);
      setBackupStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not read or verify backup file.',
      });
    }
  };

  const handleVerifyBackup = async () => {
    if (!selectedBackupText) return;
    setBackupStatus(null);
    setVerifiedBackup(null);
    setIsBackupBusy(true);
    try {
      const verified = await decryptAndVerifyArchiveBackup(selectedBackupText, verifyPassphrase);
      setVerifiedBackup(verified);
      setBackupStatus({
        type: 'success',
        text: `Backup verified (${verified.encrypted ? 'AES-256-GCM decrypted' : 'plain JSON'}). Integrity checksum matches: ${verified.counts.projects} projects, ${verified.counts.albums} albums, ${verified.counts.photos} photos.`,
      });
    } catch (err) {
      setBackupStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Backup verification failed.',
      });
    } finally {
      setIsBackupBusy(false);
    }
  };

  const handleConfirmRestoreBackup = async () => {
    if (!verifiedBackup || !onRestoreBackup) return;
    setBackupStatus(null);
    setIsBackupBusy(true);
    try {
      await onRestoreBackup(verifiedBackup);
      setBackupStatus({
        type: 'success',
        text: `Restored ${verifiedBackup.counts.projects} projects, ${verifiedBackup.counts.albums} albums, and ${verifiedBackup.counts.photos} photos from backup.`,
      });
      setVerifiedBackup(null);
      setVerifyPassphrase('');
      setSelectedBackupText(null);
      setSelectedBackupName('');
      setSelectedBackupEncrypted(false);
    } catch (err) {
      setBackupStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not restore backup to workspace.',
      });
    } finally {
      setIsBackupBusy(false);
    }
  };

  const issueFor = (area: SystemHealthArea) =>
    healthIssues.find((issue) => issue.area === area)?.message ?? null;

  const formatCheckTime = (timestamp: string | null) => {
    if (!timestamp) return 'Not checked in this session yet';
    const parsed = new Date(timestamp);
    if (Number.isNaN(parsed.getTime())) return 'Recently checked';
    return parsed.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  };

  const healthItems = [
    {
      area: 'website' as const,
      label: 'Website session',
      Icon: Server,
      state: !isBrowserOnline || issueFor('website') ? 'attention' : 'healthy',
      detail:
        issueFor('website') ??
        (isBrowserOnline
          ? 'This browser can reach the live archive.'
          : 'This browser is offline. Visitors may be unable to load the archive.'),
    },
    {
      area: 'database' as const,
      label: 'Archive database',
      Icon: Cloud,
      state: !isCloudSynced || issueFor('database') ? 'attention' : 'healthy',
      detail:
        issueFor('database') ??
        (isCloudSynced
          ? 'Firebase archive data is connected.'
          : 'The archive database is not connected in this session.'),
    },
    {
      area: 'drive' as const,
      label: 'Google Drive',
      Icon: HardDrive,
      state: hasDriveConnection && !issueFor('drive') ? 'healthy' : 'attention',
      detail:
        issueFor('drive') ??
        (hasDriveConnection
          ? 'Owner Drive permission is active for this session.'
          : 'Reconnect Google Drive before uploading or syncing files.'),
    },
    {
      area: 'sheet' as const,
      label: 'Google Sheet',
      Icon: TableProperties,
      state: !hasLinkedSheet ? 'inactive' : issueFor('sheet') ? 'attention' : 'healthy',
      detail: !hasLinkedSheet
        ? 'No Sheet is linked to this archive.'
        : issueFor('sheet') ??
          (lastSheetSyncAt
            ? `Last data check: ${formatCheckTime(lastSheetSyncAt)}.`
            : 'Linked and ready to check.'),
    },
    {
      area: 'appsheet' as const,
      label: 'AppSheet data bridge',
      Icon: TabletSmartphone,
      state: !hasLinkedSheet
        ? 'inactive'
        : !isAutoSyncEnabled || !hasDriveConnection || issueFor('sheet')
          ? 'attention'
          : 'healthy',
      detail: !hasLinkedSheet
        ? 'Link a Google Sheet before AppSheet updates can reach the website.'
        : !isAutoSyncEnabled
          ? 'Automatic Sheet checks are paused.'
          : !hasDriveConnection
            ? 'Reconnect Google Drive to receive AppSheet changes.'
            : issueFor('sheet') ??
              'Ready: owner sessions check the linked Sheet for AppSheet updates every 30 seconds.',
    },
  ];

  return (
    <section aria-label="Activity Analytics Dashboard" className="space-y-6 animate-enter">
      {/* Header & Controls */}
      <div className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
              Activity Analytics
            </h2>
            <p className="mt-1 text-sm text-[var(--color-slate-navy-muted)]">
              Track views, downloads, prints, and visitor engagement across your archive and shared links.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isLoading ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={analytics.filteredEvents.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClearHistory}
              disabled={isClearing || events.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              <span>Clear History</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-[var(--color-ivory-border)] flex flex-col md:flex-row md:items-center gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label htmlFor="activity-timeframe" className="sr-only">
                Timeframe
              </label>
              <select
                id="activity-timeframe"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value as ActivityTimeframe)}
                className="px-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
              >
                <option value="7d">Last 7 Days</option>
                <option value="30d">Last 30 Days</option>
                <option value="all">All Recorded Time</option>
              </select>
            </div>

            <div>
              <label htmlFor="activity-action-filter" className="sr-only">
                Action Type
              </label>
              <select
                id="activity-action-filter"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as ActivityAction | 'all')}
                className="px-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
              >
                <option value="all">All Actions</option>
                <option value="view">Views Only</option>
                <option value="download">Downloads Only</option>
                <option value="print">Prints Only</option>
              </select>
            </div>
          </div>

          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[var(--color-slate-navy-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search visitor name, email, or report title..."
              className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>
        </div>
      </div>

      <section aria-label="Owner system health and synchronization" className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[var(--color-forest-green)]" aria-hidden="true" />
              <h3 className="font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                System Health &amp; Sync
              </h3>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
              Owner-only connection status. It checks automatically when you open this page, then every five minutes while it stays open. You can also run a safe read-only check at any time.
            </p>
          </div>
          <button
            type="button"
            onClick={onRunSystemHealthCheck}
            disabled={isCheckingSystemHealth}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] transition-colors hover:bg-[var(--color-forest-soft-hover)] disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${isCheckingSystemHealth ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{isCheckingSystemHealth ? 'Checking…' : 'Run health check'}</span>
          </button>
        </div>

        <p className="mt-3 text-xs text-[var(--color-slate-navy-muted)]">
          {lastSystemCheckAt ? `Last complete check: ${formatCheckTime(lastSystemCheckAt)}.` : 'No complete health check has run in this browser session yet.'}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {healthItems.map(({ area, label, Icon, state, detail }) => {
            const healthy = state === 'healthy';
            const inactive = state === 'inactive';
            return (
              <div
                key={area}
                className={`rounded-lg border p-3 ${
                  healthy
                    ? 'border-[var(--color-forest-border)] bg-[var(--color-forest-soft)]'
                    : inactive
                      ? 'border-[var(--color-ivory-border)] bg-[var(--color-paper)]'
                      : 'border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)]'
                }`}
              >
                <div className="flex items-center gap-2">
                  {healthy ? (
                    <CircleCheck className="h-4 w-4 shrink-0 text-[var(--color-forest-green)]" aria-hidden="true" />
                  ) : inactive ? (
                    <Icon className="h-4 w-4 shrink-0 text-[var(--color-slate-navy-muted)]" aria-hidden="true" />
                  ) : (
                    <CircleAlert className="h-4 w-4 shrink-0 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                  )}
                  <span className="text-xs font-bold text-[var(--color-slate-navy)]">{label}</span>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">{detail}</p>
              </div>
            );
          })}
        </div>

        {healthIssues.length > 0 && (
          <p role="alert" className="mt-4 rounded-lg border border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)] px-3 py-2 text-xs leading-relaxed text-[var(--color-muted-crimson-dark)]">
            Attention needed: {healthIssues.map((issue) => issue.message).join(' ')}
          </p>
        )}

        <p className="mt-4 text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
          This panel appears only for the archive owner. It never exposes connection details to approved viewers. A fully offline website cannot run its own check, so the separate availability monitor remains the backup for complete outages.
        </p>
      </section>

      {backupData && liveBackupCounts && (
        <section aria-label="Independent backups and data protection" className="glass-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <FileArchive className="h-5 w-5 text-[var(--color-slate-navy)]" aria-hidden="true" />
                <h3 className="font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                  Backups &amp; Data Protection (3-2-1)
                </h3>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
                Create independent encrypted snapshots directly in your browser using AES-256-GCM (free, no external service). Remember: Google Sheet sync is not a backup.
              </p>
            </div>
            <div className="text-xs text-[var(--color-slate-navy-muted)] sm:text-right shrink-0">
              <p className="font-semibold text-[var(--color-slate-navy)]">
                {liveBackupCounts.projects} projects · {liveBackupCounts.albums} albums · {liveBackupCounts.photos} photos
              </p>
              <p className="mt-0.5">
                {lastBackupAt ? `Last local backup: ${formatCheckTime(lastBackupAt)}` : 'No backup downloaded in this browser yet'}
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {/* Export Backup */}
            <div className="rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-slate-navy)]">
                <Lock className="w-4 h-4 text-[var(--color-forest-green)]" aria-hidden="true" />
                <span>Create New Backup Copy</span>
              </div>
              <label className="block">
                <span className="sr-only">Encryption passphrase (at least 8 characters)</span>
                <input
                  type="password"
                  value={backupPassphrase}
                  onChange={(e) => setBackupPassphrase(e.target.value)}
                  placeholder="Passphrase (min 8 chars) for encrypted backup"
                  className="w-full px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBackupBusy || backupPassphrase.trim().length < 8}
                  onClick={() => void handleDownloadEncryptedBackup()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-slate-navy)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-slate-navy-deep)] transition-colors disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download Encrypted (.enc.json)</span>
                </button>
                <button
                  type="button"
                  disabled={isBackupBusy}
                  onClick={() => void handleDownloadPlainBackup()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-forest-border)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] transition-colors disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Portable JSON (.json)</span>
                </button>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
                Store one copy in a separate cloud folder and one copy offline (USB drive). Write down your passphrase offline—if lost, encrypted backups cannot be recovered.
              </p>
            </div>

            {/* Verify & Restore Backup */}
            <div className="rounded-xl border border-[var(--color-ivory-border)] bg-[var(--color-paper)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[var(--color-slate-navy)]">
                <Upload className="w-4 h-4 text-[var(--color-slate-navy)]" aria-hidden="true" />
                <span>Verify Backup (Dry Run) &amp; Restore</span>
              </div>
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleBackupFileSelected(e.target.files?.[0] ?? null)}
                className="block w-full text-xs text-[var(--color-slate-navy-muted)] file:mr-3 file:rounded-lg file:border file:border-[var(--color-forest-border)] file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--color-slate-navy)] hover:file:bg-[var(--color-ivory-soft)]"
              />
              {selectedBackupEncrypted && (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="password"
                    value={verifyPassphrase}
                    onChange={(e) => setVerifyPassphrase(e.target.value)}
                    placeholder={`Passphrase for ${selectedBackupName}`}
                    className="flex-1 min-w-[180px] px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)]"
                  />
                  <button
                    type="button"
                    disabled={isBackupBusy || !verifyPassphrase}
                    onClick={() => void handleVerifyBackup()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--color-forest-border)] bg-white px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] disabled:opacity-50"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Unlock &amp; Verify</span>
                  </button>
                </div>
              )}
              {verifiedBackup && (
                <div className="rounded-lg border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] p-3 text-xs space-y-2">
                  <p className="font-semibold text-[var(--color-slate-navy-ink)]">
                    Checksum verified: {verifiedBackup.organizationName} ({formatCheckTime(verifiedBackup.createdAt)})
                  </p>
                  <p className="text-[var(--color-slate-navy-muted)]">
                    Contains {verifiedBackup.counts.projects} projects, {verifiedBackup.counts.albums} albums, {verifiedBackup.counts.photos} photos, {verifiedBackup.counts.annualTargets} annual targets.
                  </p>
                  {onRestoreBackup && (
                    <button
                      type="button"
                      disabled={isBackupBusy}
                      onClick={() => void handleConfirmRestoreBackup()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-muted-crimson)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-muted-crimson-dark)] disabled:opacity-50"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Restore Records into Workspace (Upsert)</span>
                    </button>
                  )}
                </div>
              )}
              <p className="text-[11px] leading-relaxed text-[var(--color-slate-navy-muted)]">
                Restore merges records by ID without deleting existing items. Original photo files remain in Google Drive; keep Drive backups separately.
              </p>
            </div>
          </div>

          {backupStatus && (
            <p
              role={backupStatus.type === 'error' ? 'alert' : 'status'}
              className={`rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                backupStatus.type === 'error'
                  ? 'border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)] text-[var(--color-muted-crimson-dark)]'
                  : 'border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] text-[var(--color-slate-navy-ink)]'
              }`}
            >
              {backupStatus.text}
            </p>
          )}
        </section>
      )}

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="glass-card card-lift rounded-2xl p-4 bg-gradient-to-br from-white/85 to-[#dff1f5]/75">
          <div className="flex items-center justify-between text-[var(--color-slate-navy-muted)] text-xs font-semibold">
            <span>Total Views</span>
            <Eye className="w-4 h-4 text-[var(--color-teal-mist)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-teal-mist)] tabular-nums">
            {analytics.totalViews.toLocaleString()}
          </p>
        </div>

        <div className="glass-card card-lift rounded-2xl p-4 bg-gradient-to-br from-white/85 to-[#fae8eb]/75">
          <div className="flex items-center justify-between text-[var(--color-slate-navy-muted)] text-xs font-semibold">
            <span>Total Downloads</span>
            <Download className="w-4 h-4 text-[var(--color-rose-tint)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-rose-tint)] tabular-nums">
            {analytics.totalDownloads.toLocaleString()}
          </p>
        </div>

        <div className="glass-card card-lift rounded-2xl p-4 bg-gradient-to-br from-white/85 to-[#e1f4ec]/75">
          <div className="flex items-center justify-between text-[var(--color-slate-navy-muted)] text-xs font-semibold">
            <span>Total Prints</span>
            <Printer className="w-4 h-4 text-[var(--color-emerald-glow)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-emerald-glow)] tabular-nums">
            {analytics.totalPrints.toLocaleString()}
          </p>
        </div>

        <div className="glass-card card-lift rounded-2xl p-4 bg-gradient-to-br from-white/85 to-[#fbf0df]/75">
          <p className="text-[var(--color-slate-navy-muted)] text-xs font-semibold">Total Interactions</p>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-amber-warm)] tabular-nums">
            {analytics.totalEvents.toLocaleString()}
          </p>
        </div>

        <div className="glass-card card-lift rounded-2xl p-4 bg-gradient-to-br from-white/85 to-[#e8edf5]/75">
          <div className="flex items-center justify-between text-[var(--color-slate-navy-muted)] text-xs font-semibold">
            <span>Unique Visitors</span>
            <Users className="w-4 h-4 text-[var(--color-slate-navy)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy)] tabular-nums">
            {analytics.uniqueVisitors.toLocaleString()}
          </p>
        </div>

        <div className="glass-card card-lift rounded-2xl p-4 bg-gradient-to-br from-white/85 to-[#f1e8f5]/75">
          <div className="flex items-center justify-between text-[var(--color-slate-navy-muted)] text-xs font-semibold">
            <span>Returning Visitors</span>
            <UserCheck className="w-4 h-4 text-[var(--color-plum-soft)]" aria-hidden="true" />
          </div>
          <p className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-plum-soft)] tabular-nums">
            {analytics.returningVisitors.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
            {analytics.newVisitors.toLocaleString()} first-time
          </p>
        </div>
      </div>

      {/* Daily Activity Trend */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
              Daily Activity Trend
            </h3>
            <p className="text-xs text-[var(--color-slate-navy-muted)]">
              Views, downloads, and print requests recorded per day
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--color-slate-navy-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--color-slate-navy)]" aria-hidden="true" />
              Views
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--color-muted-crimson)]" aria-hidden="true" />
              Downloads
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[var(--color-forest-green)]" aria-hidden="true" />
              Prints
            </span>
          </div>
        </div>

        {analytics.dailyTrend.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--color-slate-navy-muted)] bg-[var(--color-ivory-soft)] rounded-lg">
            No activity recorded yet for the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto pb-2">
            <div
              className="flex items-end gap-1.5 sm:gap-2 min-w-[420px] h-44 pt-4 px-2 bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-xl"
              aria-label="Daily activity chart"
            >
              {analytics.dailyTrend.map((point) => {
                const viewH = Math.round((point.views / maxDailyTotal) * 100);
                const downH = Math.round((point.downloads / maxDailyTotal) * 100);
                const printH = Math.round((point.prints / maxDailyTotal) * 100);
                return (
                  <div
                    key={point.dateKey}
                    title={`${point.dateKey}: ${point.views} views, ${point.downloads} downloads, ${point.prints} prints`}
                    className="flex-1 min-w-[14px] h-full flex flex-col items-center justify-end gap-1"
                  >
                    <div className="w-full flex-1 flex flex-col items-center justify-end">
                      {point.total > 0 && (
                        <span className="text-[10px] font-semibold text-[var(--color-slate-navy)] tabular-nums mb-0.5 leading-none">
                          {point.total}
                        </span>
                      )}
                      <div className="w-full max-w-[26px] flex flex-col justify-end rounded-t overflow-hidden bg-[var(--color-forest-soft)]/70 min-h-[3px]">
                        {point.prints > 0 && (
                          <div
                            className="w-full bg-[var(--color-forest-green)]"
                            style={{ height: `${Math.max(4, printH)}px` }}
                          />
                        )}
                        {point.downloads > 0 && (
                          <div
                            className="w-full bg-[var(--color-muted-crimson)]"
                            style={{ height: `${Math.max(4, downH)}px` }}
                          />
                        )}
                        {point.views > 0 && (
                          <div
                            className="w-full bg-[var(--color-slate-navy)]"
                            style={{ height: `${Math.max(4, viewH)}px` }}
                          />
                        )}
                      </div>
                    </div>
                    <span className="text-[10px] text-[var(--color-slate-navy-muted)] tabular-nums whitespace-nowrap">
                      {analytics.dailyTrend.length <= 14
                        ? point.label
                        : point.dateKey.slice(8, 10)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Visitor Engagement & Most-Engaged Content */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
            Visitor Engagement ({analytics.visitors.length})
          </h3>
          <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5 mb-4">
            Actions grouped by signed-in user or privacy-safe anonymous visitor ID
          </p>
          {analytics.visitors.length === 0 ? (
            <p className="text-sm text-[var(--color-slate-navy-muted)] py-6 text-center bg-[var(--color-ivory-soft)] rounded-lg">
              No visitors recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-ivory-border)] text-[var(--color-slate-navy-muted)] font-semibold">
                    <th className="py-2 pr-3">Visitor</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 px-2 text-right">Views</th>
                    <th className="py-2 px-2 text-right">Downloads</th>
                    <th className="py-2 px-2 text-right">Prints</th>
                    <th className="py-2 pl-2 text-right">Last Seen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-forest-soft)]">
                  {analytics.visitors.slice(0, 25).map((visitor) => (
                    <tr key={visitor.visitorKey}>
                      <td className="py-2.5 pr-3">
                        <p className="font-semibold text-[var(--color-slate-navy-ink)]">{visitor.displayName}</p>
                        {visitor.email && (
                          <p className="text-[11px] text-[var(--color-slate-navy-muted)]">{visitor.email}</p>
                        )}
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          className={`font-semibold ${
                            visitor.isReturning ? 'text-[var(--color-muted-crimson)]' : 'text-[var(--color-slate-navy)]'
                          }`}
                        >
                          {visitor.isReturning ? 'Returning' : 'New'}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                        {visitor.views}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                        {visitor.downloads}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                        {visitor.prints}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                        {formatActivityDateTime(visitor.lastSeenAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="glass-card rounded-2xl p-5 sm:p-6">
          <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
            Most-Engaged Content ({analytics.topContent.length})
          </h3>
          <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5 mb-4">
            Reports, photos, and summaries with the most interactions
          </p>
          {analytics.topContent.length === 0 ? (
            <p className="text-sm text-[var(--color-slate-navy-muted)] py-6 text-center bg-[var(--color-ivory-soft)] rounded-lg">
              No content interactions recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-ivory-border)] text-[var(--color-slate-navy-muted)] font-semibold">
                    <th className="py-2 pr-3">Content</th>
                    <th className="py-2 px-2">Type</th>
                    <th className="py-2 px-2 text-right">Views</th>
                    <th className="py-2 px-2 text-right">Downloads</th>
                    <th className="py-2 px-2 text-right">Prints</th>
                    <th className="py-2 pl-2 text-right">Visitors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-forest-soft)]">
                  {analytics.topContent.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 pr-3 font-medium text-[var(--color-slate-navy-ink)] max-w-[200px] truncate">
                        {row.targetTitle}
                      </td>
                      <td className="py-2.5 px-2 text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                        {TARGET_LABELS[row.targetType]}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                        {row.views}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                        {row.downloads}
                      </td>
                      <td className="py-2.5 px-2 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                        {row.prints}
                      </td>
                      <td className="py-2.5 pl-2 text-right tabular-nums font-semibold text-[var(--color-slate-navy)]">
                        {row.uniqueVisitors}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Chronological Activity History */}
      <div className="glass-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
              Activity History ({analytics.filteredEvents.length})
            </h3>
            <p className="text-xs text-[var(--color-slate-navy-muted)]">
              Exact date, time, visitor, and action for every recorded interaction
            </p>
          </div>
          {!isCloudSynced && (
            <span className="text-xs font-medium text-[var(--color-muted-crimson)]">
              Preview mode: stored in this browser until signed in
            </span>
          )}
        </div>

        {analytics.filteredEvents.length === 0 ? (
          <div className="py-10 text-center text-sm text-[var(--color-slate-navy-muted)] bg-[var(--color-ivory-soft)] rounded-lg">
            No matching activity events found. Open a report, view a photo, download a PDF, or print to see live records appear here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-ivory-border)] text-[var(--color-slate-navy-muted)] font-semibold">
                  <th className="py-2 pr-3">Date &amp; Time</th>
                  <th className="py-2 px-3">Visitor</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Content</th>
                  <th className="py-2 pl-3">Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-forest-soft)]">
                {analytics.filteredEvents.slice(0, 150).map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-3 tabular-nums text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                      {formatActivityDateTime(ev.occurredAt)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-[var(--color-slate-navy-ink)]">
                        {ev.actorName || 'Anonymous Visitor'}
                      </span>
                      {ev.actorEmail && (
                        <span className="block text-[11px] text-[var(--color-slate-navy-muted)]">{ev.actorEmail}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          ev.action === 'download'
                            ? 'text-[var(--color-muted-crimson)]'
                            : ev.action === 'print'
                            ? 'text-[var(--color-forest-green)]'
                            : 'text-[var(--color-slate-navy)]'
                        }`}
                      >
                        {ACTION_LABELS[ev.action]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[var(--color-slate-navy-ink)] font-medium">{ev.targetTitle}</span>
                      <span className="block text-[11px] text-[var(--color-slate-navy-muted)]">
                        {TARGET_LABELS[ev.targetType]}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-[var(--color-slate-navy-muted)] whitespace-nowrap">
                      {ev.source === 'shared_link' ? 'Shared Link' : 'Owner'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {analytics.filteredEvents.length > 150 && (
              <p className="mt-3 text-xs text-[var(--color-slate-navy-muted)]">
                Showing the latest 150 of {analytics.filteredEvents.length.toLocaleString()} events. Export CSV to view all rows.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Privacy Notice */}
      <div className="glass-tint-emerald rounded-2xl px-5 py-4 flex items-start gap-3 text-xs text-[var(--color-slate-navy-muted)]">
        <ShieldCheck className="w-4 h-4 text-[var(--color-slate-navy)] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="leading-relaxed">
          <span className="font-semibold text-[var(--color-slate-navy)]">Privacy &amp; Access:</span> Activity logs record only the action (view, download, or print), timestamp, content title, and signed-in account name/email when available. Anonymous visits use a random browser identifier with no IP address, device fingerprinting, or location tracking. Only the archive owner can view or clear this history. Activity data is stored separately from your Google Sheet so AppSheet and GitHub integrations remain unaffected.
        </p>
      </div>
    </section>
  );
}
