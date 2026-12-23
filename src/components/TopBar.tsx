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
  const navBtnClass = (isActive: boolean) =>
    `relative py-1.5 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
      isActive
        ? 'text-white font-semibold'
        : 'text-white/80 hover:text-white'
    }`;

  const activeIndicator = (
    <span
      className="pointer-events-none absolute inset-x-0 -bottom-0.5 h-[2.5px] rounded-full bg-gradient-to-r from-[#5ee0b1] via-[#f6c453] to-[#f27d8b] animate-fade-in"
      aria-hidden="true"
    />
  );

  return (
    <header className="no-print sticky top-0 z-30 glass-header text-white border-b border-white/15">
      <div className="w-full max-w-none mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('albums');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-white hover:text-[#f6d27a] transition-colors duration-200 whitespace-nowrap shrink-0 truncate max-w-[300px]"
        >
          {orgName}
        </a>

        {/* Zone 2: Concise single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectTab('albums')}
            className={navBtnClass(activeTab === 'albums')}
          >
            Albums
            {activeTab === 'albums' && activeIndicator}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('photos')}
            className={navBtnClass(activeTab === 'photos')}
          >
            Photos
            {activeTab === 'photos' && activeIndicator}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('map')}
            className={navBtnClass(activeTab === 'map')}
          >
            Project Locations
            {activeTab === 'map' && activeIndicator}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('teams')}
            className={navBtnClass(activeTab === 'teams')}
          >
            Teams &amp; Focal
            {activeTab === 'teams' && activeIndicator}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('summary')}
            className={navBtnClass(activeTab === 'summary')}
          >
            Annual Summary
            {activeTab === 'summary' && activeIndicator}
          </button>
          {!isViewOnly && (
            <>
              <button
                type="button"
                onClick={() => onSelectTab('sheet')}
                className={navBtnClass(activeTab === 'sheet')}
              >
                Sheet &amp; Data
                {activeTab === 'sheet' && activeIndicator}
              </button>
              {canViewActivity && (
                <button
                  type="button"
                  onClick={() => onSelectTab('activity')}
                  className={navBtnClass(activeTab === 'activity')}
                >
                  Activity
                  {activeTab === 'activity' && activeIndicator}
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => onSelectTab('about')}
            className={navBtnClass(activeTab === 'about')}
          >
            About
            {activeTab === 'about' && activeIndicator}
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          {isViewOnly ? (
            <button
              type="button"
              onClick={onPrintReport}
              className="btn-gradient-primary inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print Report</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewEvent}
              className="btn-gradient-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Event</span>
            </button>
          )}
        </div>
      </div>
      <div className="glass-header-bar h-[2px] w-full opacity-90" aria-hidden="true" />
    </header>
  );
}
