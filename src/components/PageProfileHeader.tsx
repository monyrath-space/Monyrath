import { useEffect, useMemo, useState } from 'react';
import { CircleHelp, Eye, FolderOpen, LogOut, Pencil, Printer, RefreshCw, Search, Share2, Upload } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppTab, NgoPage } from '../types';
import { getPageCoverImageUrls } from '../utils/reportLogic';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ResilientPhoto } from './ResilientPhoto';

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

  useEffect(() => {
    setActiveCoverIndex(0);
    if (coverImageUrls.length < 2) return;
    const timer = window.setInterval(() => {
      setActiveCoverIndex((current) => (current + 1) % coverImageUrls.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [coverImageUrls.length, coverKey]);

  const activeCoverUrl = coverImageUrls[activeCoverIndex] ?? page.coverImageUrl;

  return (
    <section className="no-print bg-white border-b border-[var(--color-ivory-border)]">
      <div className="w-full max-w-none mx-auto lg:px-10">
        {/* Facebook-Page Cover Banner */}
        <div className="relative h-48 sm:h-64 md:h-72 lg:h-80 w-full bg-[var(--color-slate-navy)]/15 overflow-hidden lg:rounded-b-xl">
          <ResilientPhoto
            key={activeCoverUrl}
            src={activeCoverUrl}
            alt={`${page.name} cover banner${coverImageUrls.length > 1 ? ` (${activeCoverIndex + 1} of ${coverImageUrls.length})` : ''}`}
            accessToken={accessToken}
            className="w-full h-full object-cover"
            fallbackTitle={page.name}
            eager
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[var(--color-slate-navy)]/55 via-[var(--color-slate-navy)]/10 to-transparent pointer-events-none"
            aria-hidden="true"
          />
          {coverImageUrls.length > 1 && (
            <div
              className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--color-slate-navy-deep)]/65 rounded-full backdrop-blur-sm pointer-events-none"
              aria-live="polite"
            >
              <span className="sr-only">Cover slideshow:</span>
              <span>{activeCoverIndex + 1} / {coverImageUrls.length}</span>
              <span className="font-normal text-white/80">changes automatically</span>
            </div>
          )}
          {!isViewOnly && (
            <button
              type="button"
              onClick={onOpenEditPage}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-white/95 hover:bg-white border border-[var(--color-forest-border)] rounded-lg shadow-sm transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
              <span>Edit Page Info</span>
            </button>
          )}
        </div>

        {/* Profile Identity & Action Strip */}
        <div className="px-4 sm:px-6 lg:px-2 pb-2">
          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 pt-3 sm:pt-4 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4 sm:gap-5 min-w-0 flex-1">
              {/* Organization Emblem Avatar (only element overlapping the cover banner) */}
              <div className="-mt-12 sm:-mt-16 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-white p-1.5 border border-[var(--color-forest-border)] shadow-sm shrink-0 relative group">
                {page.logoUrl ? (
                  <ResilientPhoto
                    src={page.logoUrl}
                    alt={`${page.name} logo`}
                    accessToken={accessToken}
                    className="w-full h-full rounded-xl object-cover"
                    fallbackTitle={page.name}
                  />
                ) : (
                  <div className="w-full h-full rounded-xl bg-[var(--color-slate-navy)] flex items-center justify-center text-[var(--color-champagne-gold)]">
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
                        fill="rgba(255,255,255,0.08)"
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
                    className="absolute -bottom-1.5 -right-1.5 p-1.5 bg-white border border-[var(--color-forest-border)] text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] rounded-lg shadow-sm transition-colors"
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
                  <span className="text-[var(--color-slate-navy)] font-semibold">
                    {page.headquarters || 'Field Operations'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {albumCount} Event {albumCount === 1 ? 'Album' : 'Albums'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {photoCount} {photoCount === 1 ? 'Photo' : 'Photos'}
                  </span>
                </div>
              </div>
            </div>

            {/* Page Action Toolbar */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 pb-1">
              <button
                type="button"
                onClick={onOpenSearch}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] transition-colors whitespace-nowrap shrink-0"
              >
                <Search className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <span>Search</span>
              </button>
              {isViewOnly ? (
                <>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-slate-navy)] whitespace-nowrap shrink-0 mr-1">
                    <Eye className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                    <span>View-Only Report</span>
                  </span>
                  {!isPreviewingShare && onRefreshShared && (
                    <button
                      type="button"
                      onClick={onRefreshShared}
                      disabled={isRefreshingShared}
                      aria-label="Refresh latest archive data"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-[var(--color-slate-navy)] ${isRefreshingShared ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isRefreshingShared ? 'Refreshing...' : 'Refresh'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSummaryPrint}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Annual Summary &amp; PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <CircleHelp className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                    <span>How to View</span>
                  </button>
                  {!isPreviewingShare && user && (
                    <div className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1.5 bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-lg text-xs text-[var(--color-slate-navy)] whitespace-nowrap shrink-0">
                      <span className="font-medium max-w-[140px] truncate" title={user.email ?? undefined}>
                        {user.email}
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        title="Switch Google account"
                        aria-label="Sign out or switch Google account"
                        className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] rounded transition-colors"
                      >
                        <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  {isPreviewingShare && (
                    <button
                      type="button"
                      onClick={onExitPreview}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] transition-colors whitespace-nowrap shrink-0"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>Upload Photos</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenShare}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Share2 className="w-4 h-4" aria-hidden="true" />
                    <span>Share View-Only</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenGuide}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] transition-colors whitespace-nowrap shrink-0"
                  >
                    <CircleHelp className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                    <span>How to Use</span>
                  </button>

                  {user && hasDriveToken ? (
                    <div className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-lg text-xs text-[var(--color-slate-navy)] whitespace-nowrap shrink-0">
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                      <span className="font-medium max-w-[140px] truncate">
                        Google: {user.email}
                      </span>
                      <button
                        type="button"
                        onClick={onSignOut}
                        aria-label="Sign out of Google account"
                        className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] rounded transition-colors"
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

          {/* Facebook-style Tab Navigation */}
          <div
            role="tablist"
            aria-label="Archive sections"
            className="mt-4 pt-1 border-t border-[var(--color-ivory-border)] flex items-center gap-1 sm:gap-2 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'albums'}
              onClick={() => onSelectTab('albums')}
              className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'albums'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
              }`}
            >
              <span className="hidden sm:inline">Event </span>Albums
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'photos'}
              onClick={() => onSelectTab('photos')}
              className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'photos'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
              }`}
            >
              <span className="hidden sm:inline">All </span>Photos
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'map'}
              onClick={() => onSelectTab('map')}
              className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'map'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
              }`}
            >
              Field Map
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'teams'}
              onClick={() => onSelectTab('teams')}
              className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'teams'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
              }`}
            >
              Teams <span className="hidden sm:inline">&amp; Focal People</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'summary'}
              onClick={() => onSelectTab('summary')}
              className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'summary'
                  ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                  : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
              }`}
            >
              <span className="hidden sm:inline">Annual </span>Summary
            </button>
            {!isViewOnly && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'sheet'}
                  onClick={() => onSelectTab('sheet')}
                  className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'sheet'
                      ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                      : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
                  }`}
                >
                  Sheet &amp; Data
                </button>
                {canViewActivity && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'activity'}
                    onClick={() => onSelectTab('activity')}
                    className={`px-2.5 sm:px-4 py-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'activity'
                        ? 'border-[var(--color-muted-crimson)] text-[var(--color-slate-navy)]'
                        : 'border-transparent text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] rounded-t-lg'
                    }`}
                  >
                    Activity
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
