import { Plus, Printer } from 'lucide-react';
import type { AppTab } from '../types';

interface TopBarProps {
  orgName: string;
  activeTab: AppTab;
  isViewOnly: boolean;
  canViewActivity?: boolean;
  onSelectTab: (tab: AppTab) => void;
  onNewEvent: () => void;
  onPrintReport: () => void;
}

export function TopBar({
  orgName,
  activeTab,
  isViewOnly,
  canViewActivity = false,
  onSelectTab,
  onNewEvent,
  onPrintReport,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 bg-[var(--color-slate-navy)] text-white border-b border-[var(--color-slate-navy-deep)] shadow-xs">
      <div className="w-full max-w-none mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('albums');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-white hover:text-[var(--color-champagne-gold)] transition-colors whitespace-nowrap shrink-0 truncate max-w-[300px]"
        >
          {orgName}
        </a>

        {/* Zone 2: Concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-white/80"
        >
          <button
            type="button"
            onClick={() => onSelectTab('albums')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'albums'
                ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                : 'border-transparent hover:text-white hover:border-white/35'
            }`}
          >
            Albums
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('photos')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'photos'
                ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                : 'border-transparent hover:text-white hover:border-white/35'
            }`}
          >
            Photos
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('map')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'map'
                ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                : 'border-transparent hover:text-white hover:border-white/35'
            }`}
          >
            Field Map
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('teams')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'teams'
                ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                : 'border-transparent hover:text-white hover:border-white/35'
            }`}
          >
            Teams &amp; Focal
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('summary')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'summary'
                ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                : 'border-transparent hover:text-white hover:border-white/35'
            }`}
          >
            Annual Summary
          </button>
          {!isViewOnly && (
            <>
              <button
                type="button"
                onClick={() => onSelectTab('sheet')}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === 'sheet'
                    ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                    : 'border-transparent hover:text-white hover:border-white/35'
                }`}
              >
                Sheet &amp; Data
              </button>
              {canViewActivity && (
                <button
                  type="button"
                  onClick={() => onSelectTab('activity')}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === 'activity'
                      ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                      : 'border-transparent hover:text-white hover:border-white/35'
                  }`}
                >
                  Activity
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => onSelectTab('about')}
            className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'about'
                ? 'border-[var(--color-champagne-gold)] text-white font-semibold'
                : 'border-transparent hover:text-white hover:border-white/35'
            }`}
          >
            About
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {isViewOnly ? (
            <button
              type="button"
              onClick={onPrintReport}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print Report</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewEvent}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Event</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
