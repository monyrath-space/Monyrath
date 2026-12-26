import { useEffect, useMemo, useState } from 'react';
import { CircleHelp, Download, Eye, FolderOpen, LogOut, Pencil, Printer, RefreshCw, Search, Share2, Upload, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppTab, NgoPage } from '../types';
import { getPageCoverImageUrls } from '../utils/reportLogic';
import { usePWAInstall } from '../utils/usePWAInstall';
import type { ThemeMode } from '../utils/theme';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ResilientPhoto } from './ResilientPhoto';
import { ThemeToggleButton } from './ThemeToggleButton';

interface PageProfileHeaderProps {
  page: NgoPage;
  albumCount: number;
  photoCount: number;
  activeTab: AppTab;
  isViewOnly: boolean;
  canViewActivity?: boolean;
  isPreviewingShare: boolean;
  user: User | null;
  hasDriveToken: boolean;
  accessToken: string | null;
  isSigningIn: boolean;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onSelectTab: (tab: AppTab) => void;
  onOpenUpload: () => void;
  onOpenShare: () => void;
  onOpenGuide: () => void;
  onOpenSearch: () => void;
  onOpenEditPage: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onExitPreview: () => void;
  onOpenSummaryPrint: () => void;
  onRefreshShared?: () => void;
  isRefreshingShared?: boolean;
}

export function PageProfileHeader({
  page,
  albumCount,
  photoCount,
  activeTab,
  isViewOnly,
  canViewActivity = false,
  isPreviewingShare,
  user,
  hasDriveToken,
  accessToken,
  isSigningIn,
  theme = 'light',
  onToggleTheme,
  onSelectTab,
  onOpenUpload,
  onOpenShare,
  onOpenGuide,
  onOpenSearch,
  onOpenEditPage,
  onSignIn,
  onSignOut,
  onExitPreview,
  onOpenSummaryPrint,
  onRefreshShared,
  isRefreshingShared = false,
}: PageProfileHeaderProps) {
  const coverImageUrls = useMemo(
    () => getPageCoverImageUrls(page),
    [page.coverImageUrl, page.coverImageUrls]
  );
  const coverKey = coverImageUrls.join('\u0001');
  const [activeCoverIndex, setActiveCoverIndex] = useState(0);
  const [showIOSInstallHelp, setShowIOSInstallHelp] = useState(false);
  const { isInstallable, isIOSInstallable, promptInstall } = usePWAInstall();

  useEffect(() => {
    setActiveCoverIndex(0);
    if (coverImageUrls.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveCoverIndex((current) => (current + 1) % coverImageUrls.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [coverImageUrls.length, coverKey]);

  const activeCoverUrl = coverImageUrls[activeCoverIndex] ?? page.coverImageUrl;

  const tabClass = (isActive: boolean) =>
    `relative px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer rounded-t-xl ${
      isActive
        ? 'text-[var(--color-slate-navy-ink)] bg-white/60 dark:bg-white/12'
        : 'text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-white/40 dark:hover:bg-white/8'
    }`;

  const activeTabBar = (
    <span
      className="pointer-events-none absolute inset-x-2 bottom-0 h-[3px] rounded-full bg-gradient-to-r from-[#2a9d74] via-[#1b7a8c] to-[#c95264] animate-fade-in"
      aria-hidden="true"
    />
  );

  return (
    <section className="no-print relative z-10 glass-surface border-b border-white/70 dark:border-white/12">
      <div className="w-full max-w-none mx-auto lg:px-10">
        {/* Cover Banner */}
        <div className="relative h-48 sm:h-64 md:h-72 lg:h-80 w-full bg-[var(--color-navy-solid)]/20 overflow-hidden lg:rounded-b-2xl shadow-lg shadow-black/15">
          <ResilientPhoto
            key={activeCoverUrl}
            src={activeCoverUrl}
            alt={`${page.name} cover banner${coverImageUrls.length > 1 ? ` (${activeCoverIndex + 1} of ${coverImageUrls.length})` : ''}`}
            accessToken={accessToken}
            className="w-full h-full object-cover animate-cover-reveal"
            fallbackTitle={page.name}
            eager
          />
          <div
            className="absolute inset-0 bg-gradient-to-tr from-[#183047]/70 via-[#1b7a8c]/20 to-[#d99130]/20 pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#16293d]/72 via-[#16293d]/24 to-transparent pointer-events-none"
            aria-hidden="true"
          />
          {coverImageUrls.length > 1 && (
            <div
              className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#16293d]/55 border border-white/25 rounded-full backdrop-blur-md pointer-events-none shadow-sm"
              aria-live="polite"
            >
              <span className="sr-only">Cover slideshow:</span>
              <span className="tabular-nums">{activeCoverIndex + 1} / {coverImageUrls.length}</span>
              <span className="font-normal text-white/85">changes automatically</span>
            </div>
          )}
          {!isViewOnly && (
            <button
              type="button"
              onClick={onOpenEditPage}
              className="btn-glass absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--color-rose-tint)]" aria-hidden="true" />
              <span>Edit Page Info</span>
            </button>
          )}
        </div>

        {/* Profile Identity & Action Strip */}
        <div className="px-4 sm:px-6 lg:px-2 pb-1">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pt-3 sm:pt-4 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 min-w-0 flex-1">
              {/* Organization Emblem Avatar (only element overlapping the cover banner) */}
              <div className="-mt-12 sm:-mt-16 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white/85 dark:bg-[#0f1d2d]/90 backdrop-blur-md p-1.5 border border-white/90 dark:border-white/20 shadow-xl shadow-black/20 shrink-0 relative group transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-[1.03]">
                {page.logoUrl ? (
                  <ResilientPhoto
                    src={page.logoUrl}
                    alt={`${page.name} logo`}
                    accessToken={accessToken}
                    className="w-full h-full rounded-xl object-cover"
                    fallbackTitle={page.name}
                    disableWatermark
                    maxPreviewWidth={320}
                  />
                ) : (
                  <div className="w-full h-full rounded-xl bg-gradient-to-br from-[#1c3043] via-[#1b7a8c] to-[#2a9d74] flex items-center justify-center text-[#f6d27a] shadow-inner">
                    <svg
                      viewBox="0 0 64 64"
                      className="w-14 h-14"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M32 10C21 10 14 19 14 30C14 43 27 52 32 54C37 52 50 43 50 30C50 19 43 10 32 10Z"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        fill="rgba(255,255,255,0.12)"
                      />
                      <path
                        d="M32 18V46M32 32C26 30 22 25 22 20M32 36C38 34 42 29 42 24"
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                )}
                {!isViewOnly && (
                  <button
                    type="button"
                    onClick={onOpenEditPage}
                    aria-label="Edit or replace organization logo and page info"
                    className="btn-glass absolute -bottom-1.5 -right-1.5 p-1.5 text-[var(--color-slate-navy)] hover:text-[var(--color-rose-tint)] rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="min-w-0 pb-1">
                <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy-ink)] tracking-tight leading-tight">
                  {page.name}
                </h1>
                {page.tagline && (
                  <p className="mt-1 text-sm text-[var(--color-slate-navy-muted)] max-w-3xl">
                    {page.tagline}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-slate-navy-muted)] font-medium tabular-nums">
                  <span className="text-[var(--color-forest-green-dark)] font-semibold">
                    {page.headquarters || 'Field Operations'}
                  </span>
                  <span aria-hidden="true" className="text-[var(--color-amber-warm)]">·</span>
                  <span>
                    {albumCount} Event {albumCount === 1 ? 'Album' : 'Albums'}
                  </span>
                  <span aria-hidden="true" className="text-[var(--color-amber-warm)]">·</span>
                  <span>
                    {photoCount} {photoCount === 1 ? 'Photo' : 'Photos'}
                  </span>
                </div>
              </div>
            </div>

            {/* Page Action Toolbar */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 pb-1">
              {onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
              )}
              {(isInstallable || isIOSInstallable) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) {
                      void promptInstall();
                    } else {
                      setShowIOSInstallHelp(true);
                    }
                  }}
                  aria-label="Install app on your device"
                  className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[var(--color-emerald-glow)]" aria-hidden="true" />
                  <span>Install App</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenSearch}
                className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Search className="w-4 h-4 text-[var(--color-teal-mist)]" aria-hidden="true" />
                <span>Search</span>
              </button>
              {isViewOnly ? (
                <>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-slate-navy)] whitespace-nowrap shrink-0 mr-1">
                    <Eye className="w-3.5 h-3.5 text-[var(--color-rose-tint)]" aria-hidden="true" />
                    <span>View-Only Report</span>
                  </span>
                  {!isPreviewingShare && onRefreshShared && (
                    <button
                      type="button"
                      onClick={onRefreshShared}
                      disabled={isRefreshingShared}
                      aria-label="Refresh latest archive data"
                      className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[var(--color-teal-mist)] ${isRefreshingShared ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isRefreshingShared ? 'Refreshing...' : 'Refresh'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSummaryPrint}
                    className="btn-gradient-navy inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Annual Summary &amp; PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CircleHelp className="w-3.5 h-3.5 text-[var(--color-amber-warm)]" aria-hidden="true" />
                    <span>How to View</span>
                  </button>
                  {!isPreviewingShare && user && (
                    <div className="glass-subcard inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 rounded-lg text-xs text-[var(--color-slate-navy)] whitespace-nowrap shrink-0">
                      <span className="font-medium max-w-[140px] truncate" title={user.email ?? undefined}>
                        {user.email}
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        title="Switch Google account"
                        aria-label="Sign out or switch Google account"
                        className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-rose-tint)] rounded transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  {isPreviewingShare && (
                    <button
                      type="button"
                      onClick={onExitPreview}
                      className="btn-gradient-navy px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Back to Owner Mode
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onOpenUpload}
                    className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Upload Photos</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenShare}
                    className="btn-gradient-navy inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>Share View-Only</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="btn-glass inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CircleHelp className="w-4 h-4 text-[var(--color-amber-warm)]" aria-hidden="true" />
                    <span>How to Use</span>
                  </button>

                  {user && hasDriveToken ? (
                    <div className="glass-subcard inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-lg text-xs text-[var(--color-slate-navy)] whitespace-nowrap shrink-0">
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--color-emerald-glow)]" aria-hidden="true" />
                      <span className="font-medium max-w-[140px] truncate">
                        Google: {user.email}
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        aria-label="Sign out of Google account"
                        className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-rose-tint)] rounded transition-colors cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <GoogleSignInButton
                      onClick={onSignIn}
                      disabled={isSigningIn}
                      label={
                        isSigningIn
                          ? 'Connecting...'
                          : user
                          ? 'Reconnect Drive & Sheets'
                          : 'Connect Drive & Sheets'
                      }
                    />
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Navigation Bar */}
      <div className="sticky top-0 z-40 glass-nav-sticky shadow-md shadow-black/8 border-b border-white/80 dark:border-white/12 px-4 sm:px-8 py-2.5 transition-all duration-300">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="font-serif text-sm sm:text-[15px] font-bold text-[var(--color-slate-navy-ink)] truncate max-w-[260px]">
              {page.name}
            </span>
            <span aria-hidden="true" className="hidden sm:inline text-[var(--color-amber-warm)]">·</span>
            <span className="hidden sm:inline text-xs font-medium text-[var(--color-slate-navy-muted)] whitespace-nowrap">
              {activeTab === 'albums'
                ? 'Event Albums'
                : activeTab === 'photos'
                  ? 'All Photos'
                  : activeTab === 'map'
                    ? 'Project Locations'
                    : activeTab === 'teams'
                      ? 'Teams & Focal People'
                      : activeTab === 'about'
                        ? 'About Archive'
                        : activeTab === 'summary'
                          ? 'Annual Summary'
                          : activeTab === 'sheet'
                            ? 'Sheet & Data'
                            : 'Activity'}
            </span>
          </div>

          {/* Tab Navigation */}
          <div
            role="tablist"
            aria-label="Archive sections"
            className="flex items-center gap-1 sm:gap-2 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'albums'}
              onClick={() => onSelectTab('albums')}
              className={tabClass(activeTab === 'albums')}
            >
              <span className="hidden sm:inline">Event </span>Albums
              {activeTab === 'albums' && activeTabBar}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'photos'}
              onClick={() => onSelectTab('photos')}
              className={tabClass(activeTab === 'photos')}
            >
              <span className="hidden sm:inline">All </span>Photos
              {activeTab === 'photos' && activeTabBar}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'map'}
              onClick={() => onSelectTab('map')}
              className={tabClass(activeTab === 'map')}
            >
              Project Locations
              {activeTab === 'map' && activeTabBar}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'teams'}
              onClick={() => onSelectTab('teams')}
              className={tabClass(activeTab === 'teams')}
            >
              Teams <span className="hidden sm:inline">&amp; Focal People</span>
              {activeTab === 'teams' && activeTabBar}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'about'}
              onClick={() => onSelectTab('about')}
              className={tabClass(activeTab === 'about')}
            >
              About
              {activeTab === 'about' && activeTabBar}
            </button>
          </div>
        </div>

        {/* Mobile Grouped Jump Section Dropdown */}
        <div className="md:hidden mt-2 pt-2 border-t border-[var(--color-ivory-border)] flex items-center gap-2">
          <label htmlFor="mobile-section-jump" className="text-xs font-bold text-[var(--color-slate-navy)] shrink-0">
            Jump:
          </label>
          <select
            id="mobile-section-jump"
            value={activeTab}
            onChange={(e) => onSelectTab(e.target.value as AppTab)}
            className="glass-input flex-1 px-3 py-1.5 text-xs font-semibold rounded-xl text-[var(--color-slate-navy)] shadow-xs focus:outline-none"
          >
            <optgroup label="Content & Sites">
              <option value="albums">Event Albums</option>
              <option value="photos">All Photos</option>
              <option value="map">Project Locations</option>
            </optgroup>
            <optgroup label="Organization">
              <option value="teams">Teams &amp; Focal People</option>
              <option value="about">About Archive</option>
            </optgroup>
            {activeTab === 'summary' && (
              <option value="summary" disabled>
                Annual Summary (Footer)
              </option>
            )}
            {!isViewOnly && activeTab === 'sheet' && (
              <option value="sheet" disabled>
                Sheet &amp; Data (Footer)
              </option>
            )}
            {!isViewOnly && canViewActivity && activeTab === 'activity' && (
              <option value="activity" disabled>
                Activity (Footer)
              </option>
            )}
          </select>
        </div>
      </div>
      {showIOSInstallHelp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          className="fixed inset-0 z-50 glass-modal-backdrop flex items-center justify-center p-4"
        >
          <div className="glass-modal-panel rounded-2xl max-w-md w-full overflow-hidden p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="ios-install-title" className="font-serif text-lg font-semibold text-[var(--color-slate-navy-ink)]">
                  Install {page.name}
                </h2>
                <p className="mt-1 text-xs text-[var(--color-slate-navy-muted)]">
                  Save this field archive to your iPhone or iPad Home Screen for quick access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSInstallHelp(false)}
                aria-label="Close install instructions"
                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <ol className="space-y-2 text-xs text-[var(--color-slate-navy-ink)] leading-relaxed list-decimal pl-4">
              <li>
                Open this page in <strong>Safari</strong>, then tap the <strong>Share</strong> icon in the toolbar.
              </li>
              <li>
                Scroll down and choose <strong>Add to Home Screen</strong>.
              </li>
              <li>
                Tap <strong>Add</strong> in the top-right corner to place the icon on your device.
              </li>
            </ol>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowIOSInstallHelp(false)}
                className="btn-gradient-navy px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
