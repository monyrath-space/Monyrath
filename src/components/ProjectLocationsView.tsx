import { useState, useMemo, useRef } from 'react';
import {
  MapPin,
  ArrowRight,
  Search,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  GalleryHorizontalEnd,
  ListCollapse,
} from 'lucide-react';
import type { NgoPage, EventAlbum } from '../types';
import { formatEventReachLabel, formatReadableDate } from '../utils/reportLogic';

interface ProjectLocationsViewProps {
  page: NgoPage;
  albums: EventAlbum[];
  isViewOnly: boolean;
  yearFilter?: string;
  programFilter?: string;
  availableYears?: string[];
  projectNames?: string[];
  onChangeYear?: (year: string) => void;
  onChangeProgram?: (program: string) => void;
  onOpenAnnualReport?: () => void;
  onOpenAlbumReport: (album: EventAlbum) => void;
}

type LocationViewMode = 'expand' | 'swap';

export function ProjectLocationsView({
  page,
  albums,
  yearFilter = 'all',
  programFilter = 'all',
  availableYears = [],
  projectNames = [],
  onChangeYear,
  onChangeProgram,
  onOpenAnnualReport,
  onOpenAlbumReport,
}: ProjectLocationsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<LocationViewMode>('expand');
  const [expandedPlaces, setExpandedPlaces] = useState<Record<string, boolean>>({});
  const [swapIndex, setSwapIndex] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  // Group albums by physical location (`place`)
  const locationGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        placeName: string;
        albums: EventAlbum[];
        totalBeneficiaries: number;
        totalReturning: number;
        programs: Set<string>;
        earliestDate: string;
        latestDate: string;
      }
    >();

    for (const alb of albums) {
      const rawPlace = (alb.place || 'Unspecified Location').trim();
      const key = rawPlace.toLowerCase();

      if (!map.has(key)) {
        map.set(key, {
          key,
          placeName: rawPlace,
          albums: [],
          totalBeneficiaries: 0,
          totalReturning: 0,
          programs: new Set<string>(),
          earliestDate: alb.eventDate,
          latestDate: alb.eventDate,
        });
      }

      const group = map.get(key)!;
      group.albums.push(alb);
      group.totalBeneficiaries += alb.beneficiariesCount || 0;
      group.totalReturning += alb.returningParticipants || 0;
      if (alb.program) group.programs.add(alb.program);

      if (alb.eventDate < group.earliestDate) group.earliestDate = alb.eventDate;
      if (alb.eventDate > group.latestDate) group.latestDate = alb.eventDate;
    }

    // Sort albums inside each group newest first
    const list = Array.from(map.values()).map((g) => ({
      ...g,
      albums: g.albums.sort((a, b) => b.eventDate.localeCompare(a.eventDate)),
    }));

    // Sort location groups by total beneficiaries descending
    return list.sort((a, b) => b.totalBeneficiaries - a.totalBeneficiaries);
  }, [albums]);

  const filteredLocations = useMemo(() => {
    return locationGroups.filter((group) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesPlace = group.placeName.toLowerCase().includes(q);
        const matchesProgram = Array.from(group.programs).some((p) => p.toLowerCase().includes(q));
        const matchesAlbum = group.albums.some(
          (a) => a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q)
        );
        if (!matchesPlace && !matchesProgram && !matchesAlbum) return false;
      }
      return true;
    });
  }, [locationGroups, searchQuery]);

  const safeSwapIndex =
    filteredLocations.length === 0 ? 0 : Math.min(swapIndex, filteredLocations.length - 1);
  const currentSwapLocation = filteredLocations[safeSwapIndex] ?? null;

  const allExpanded =
    filteredLocations.length > 0 &&
    filteredLocations.every((group) => Boolean(expandedPlaces[group.key]));

  const togglePlaceExpanded = (key: string) => {
    setExpandedPlaces((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleToggleExpandAll = () => {
    if (allExpanded) {
      setExpandedPlaces({});
    } else {
      const next: Record<string, boolean> = {};
      for (const group of filteredLocations) {
        next[group.key] = true;
      }
      setExpandedPlaces(next);
    }
  };

  const handleStepSwap = (delta: number) => {
    if (filteredLocations.length <= 1) return;
    setSwapIndex((prev) => {
      const current = Math.min(prev, filteredLocations.length - 1);
      return (current + delta + filteredLocations.length) % filteredLocations.length;
    });
  };

  const totalUniqueLocations = locationGroups.length;
  const overallEvents = albums.length;
  const overallBeneficiaries = locationGroups.reduce((sum, g) => sum + g.totalBeneficiaries, 0);

  return (
    <section className="space-y-6 animate-enter" aria-label="Event Locations Directory">
      {/* Top Banner with Colorful Frosted Glass */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[var(--color-slate-navy)] via-[#1f3830] to-[var(--color-slate-navy-deep)] text-white p-6 sm:p-8 shadow-xl border border-white/10">
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-[var(--color-champagne-gold)]/15 blur-3xl pointer-events-none" />
        <div className="absolute right-1/3 -bottom-16 w-72 h-72 rounded-full bg-[var(--color-muted-crimson)]/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#f6d27a]">
              Event Locations Directory
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
              All Field Event Locations &amp; Reach
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Review all physical locations where field events and community initiatives have taken place across{' '}
              <span className="font-semibold text-white">{page.name}</span>. Switch between expandable cards and swipeable spotlight view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {onOpenAnnualReport && (
              <button
                type="button"
                onClick={onOpenAnnualReport}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-muted-crimson)] hover:bg-[var(--color-muted-crimson-dark)] text-white font-semibold text-xs sm:text-sm shadow-md transition-all cursor-pointer"
              >
                <span>Annual Report</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mt-6 pt-6 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Unique Field Locations</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
              {totalUniqueLocations} <span className="text-xs font-normal text-slate-300">sites</span>
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Events Held</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-[var(--color-champagne-gold)] mt-0.5 tabular-nums">
              {overallEvents} <span className="text-xs font-normal text-slate-300">events</span>
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Reached Across Locations</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
              {overallBeneficiaries.toLocaleString()} <span className="text-xs font-normal text-slate-300">people</span>
            </p>
          </div>
        </div>
      </div>

      {/* Filter, View Mode (Swap / Expand) and Search Bar */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4 border border-[var(--color-forest-border)] bg-white/80 backdrop-blur-md shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            {onChangeYear && (
              <div className="flex items-center gap-1.5">
                <label htmlFor="loc-year-filter" className="font-semibold text-[var(--color-slate-navy)]">
                  Year:
                </label>
                <select
                  id="loc-year-filter"
                  value={yearFilter}
                  onChange={(e) => {
                    setSwapIndex(0);
                    onChangeYear(e.target.value);
                  }}
                  className="px-3 py-1.5 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs font-semibold text-[var(--color-slate-navy)] focus:outline-none focus:border-[var(--color-slate-navy)]"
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
                <label htmlFor="loc-program-filter" className="font-semibold text-[var(--color-slate-navy)]">
                  Project:
                </label>
                <select
                  id="loc-program-filter"
                  value={programFilter}
                  onChange={(e) => {
                    setSwapIndex(0);
                    onChangeProgram(e.target.value);
                  }}
                  className="px-3 py-1.5 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs font-semibold text-[var(--color-slate-navy)] focus:outline-none focus:border-[var(--color-slate-navy)]"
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

            {(yearFilter !== 'all' || programFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSwapIndex(0);
                  onChangeYear?.('all');
                  onChangeProgram?.('all');
                }}
                className="text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* View Mode Toggle: Expand List vs Swap Card View */}
            <div
              role="group"
              aria-label="Locations view mode"
              className="inline-flex items-center p-1 rounded-xl bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)]"
            >
              <button
                type="button"
                onClick={() => setViewMode('expand')}
                aria-pressed={viewMode === 'expand'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'expand'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
                }`}
              >
                <ListCollapse className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Expand List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('swap')}
                aria-pressed={viewMode === 'swap'}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  viewMode === 'swap'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]'
                }`}
              >
                <GalleryHorizontalEnd className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Swap View</span>
              </button>
            </div>

            {viewMode === 'expand' && filteredLocations.length > 0 && (
              <button
                type="button"
                onClick={handleToggleExpandAll}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-xs font-semibold text-[var(--color-slate-navy)] transition-colors cursor-pointer"
              >
                <ChevronsUpDown className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <span>{allExpanded ? 'Collapse All' : 'Expand All'}</span>
              </button>
            )}

            <div className="w-full sm:w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSwapIndex(0);
                    setSearchQuery(e.target.value);
                  }}
                  placeholder="Search location names or events..."
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs text-[var(--color-slate-navy)] placeholder:text-slate-400 focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Empty State */}
      {filteredLocations.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center bg-white/80 backdrop-blur-md border border-[var(--color-forest-border)]">
          <MapPin className="w-12 h-12 text-[var(--color-muted-crimson)] mx-auto mb-3 opacity-75" aria-hidden="true" />
          <h3 className="font-serif text-lg font-bold text-[var(--color-slate-navy)]">
            No event locations found
          </h3>
          <p className="text-xs text-[var(--color-slate-navy-muted)] mt-1">
            Try adjusting your search terms or year filters above.
          </p>
        </div>
      ) : viewMode === 'swap' && currentSwapLocation ? (
        /* Swap / Swipe Card Mode */
        <div
          className="space-y-4 animate-fade-in"
          onTouchStart={(e) => {
            touchStartXRef.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartXRef.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
            const diff = touchStartXRef.current - endX;
            touchStartXRef.current = null;
            if (Math.abs(diff) > 40) {
              handleStepSwap(diff > 0 ? 1 : -1);
            }
          }}
        >
          {/* Swap Controls Bar */}
          <div className="glass-card rounded-2xl px-4 py-3 bg-white/85 backdrop-blur-md border border-[var(--color-forest-border)] flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={filteredLocations.length <= 1}
                onClick={() => handleStepSwap(-1)}
                aria-label="Previous location"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-xs font-semibold text-[var(--color-slate-navy)] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={filteredLocations.length <= 1}
                onClick={() => handleStepSwap(1)}
                aria-label="Next location"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[var(--color-slate-navy)] hover:bg-[var(--color-slate-navy-deep)] text-white text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-[var(--color-slate-navy)] tabular-nums">
                Location {safeSwapIndex + 1} of {filteredLocations.length}
              </span>
              <select
                aria-label="Jump directly to a location"
                value={safeSwapIndex}
                onChange={(e) => setSwapIndex(Number(e.target.value))}
                className="max-w-[220px] sm:max-w-[280px] px-2.5 py-1 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs font-semibold text-[var(--color-slate-navy)] focus:outline-none focus:border-[var(--color-slate-navy)]"
              >
                {filteredLocations.map((loc, idx) => (
                  <option key={loc.key} value={idx}>
                    {idx + 1}. {loc.placeName} ({loc.albums.length})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Spotlight Location Card */}
          <div
            key={currentSwapLocation.key}
            className="glass-card animate-enter rounded-3xl p-6 sm:p-8 bg-white/90 backdrop-blur-md border border-[var(--color-forest-border)] shadow-lg space-y-5"
          >
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[var(--color-ivory-border)]">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] border border-[var(--color-forest-border)] flex items-center justify-center shrink-0 shadow-2xs">
                  <MapPin className="w-6 h-6 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--color-slate-navy)]">
                      {currentSwapLocation.placeName}
                    </h2>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[var(--color-crimson-soft)] text-[var(--color-muted-crimson-dark)] border border-[var(--color-crimson-border)] tabular-nums">
                      {currentSwapLocation.albums.length}{' '}
                      {currentSwapLocation.albums.length === 1 ? 'Event' : 'Events'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {Array.from(currentSwapLocation.programs).map((prog) => (
                      <span
                        key={prog}
                        className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[var(--color-ivory-soft)] text-[var(--color-slate-navy-muted)] border border-[var(--color-ivory-border)]"
                      >
                        {prog}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 bg-[var(--color-ivory-soft)]/80 px-5 py-3 rounded-2xl border border-[var(--color-ivory-border)] shrink-0">
                <div>
                  <p className="text-[10px] font-semibold text-[var(--color-slate-navy-muted)] uppercase tracking-wider">
                    Beneficiaries Reached
                  </p>
                  <p className="font-serif text-xl font-bold text-[var(--color-slate-navy)] tabular-nums">
                    {currentSwapLocation.totalBeneficiaries.toLocaleString()}
                    {currentSwapLocation.totalReturning > 0 && (
                      <span className="text-xs font-normal text-slate-500 ml-1.5">
                        (+{currentSwapLocation.totalReturning.toLocaleString()} returning)
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold text-[var(--color-slate-navy)] uppercase tracking-wider">
                Events Held at this Location ({currentSwapLocation.albums.length})
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {currentSwapLocation.albums.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => onOpenAlbumReport(album)}
                    className="flex items-center justify-between p-3.5 rounded-xl bg-white hover:bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-left transition-all group/item cursor-pointer shadow-2xs"
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-sm font-semibold text-[var(--color-slate-navy)] truncate group-hover/item:text-[var(--color-muted-crimson)]">
                        {album.title}
                      </p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-2 mt-1">
                        <span>{formatReadableDate(album.eventDate)}</span>
                        <span>·</span>
                        <span className="font-semibold text-[var(--color-muted-crimson)]">
                          {formatEventReachLabel(album)}
                        </span>
                      </p>
                    </div>
                    <ArrowRight
                      className="w-4 h-4 text-slate-400 group-hover/item:text-[var(--color-muted-crimson)] shrink-0"
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredLocations.length > 1 && (
            <div className="flex flex-col items-center gap-2.5 pt-1">
              <div className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Jump to location">
                {filteredLocations.slice(0, 18).map((loc, idx) => (
                  <button
                    key={loc.key}
                    type="button"
                    aria-label={`View location ${idx + 1}: ${loc.placeName}`}
                    onClick={() => setSwapIndex(idx)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === safeSwapIndex
                        ? 'w-7 bg-[var(--color-muted-crimson)]'
                        : 'w-2 bg-[var(--color-slate-navy)]/25 hover:bg-[var(--color-slate-navy)]/50'
                    }`}
                  />
                ))}
                {filteredLocations.length > 18 && (
                  <span className="text-[11px] font-medium text-[var(--color-slate-navy-muted)] pl-1">
                    +{filteredLocations.length - 18} more
                  </span>
                )}
              </div>
              <p className="text-center text-[11px] text-[var(--color-slate-navy-muted)]">
                Tip: Swipe left or right on mobile, or use Previous / Next buttons above to swap locations.
              </p>
            </div>
          )}
        </div>
      ) : (
        /* Expand / Collapse Cards List Mode */
        <div className="grid grid-cols-1 gap-3.5">
          {filteredLocations.map((group) => {
            const programsArr = Array.from(group.programs);
            const isExpanded = Boolean(expandedPlaces[group.key]);

            return (
              <div
                key={group.key}
                className={`glass-card rounded-2xl bg-white/90 backdrop-blur-md border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'border-[var(--color-slate-navy)]/35 shadow-md'
                    : 'border-[var(--color-forest-border)] shadow-sm hover:shadow-md'
                }`}
              >
                {/* Clickable Summary Header Row */}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() => togglePlaceExpanded(group.key)}
                  className="w-full p-4 sm:p-5 text-left flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:bg-[var(--color-ivory-soft)]/45 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] border border-[var(--color-forest-border)] flex items-center justify-center shrink-0">
                      <MapPin className="w-5 h-5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base sm:text-lg font-bold text-[var(--color-slate-navy)]">
                          {group.placeName}
                        </h3>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[var(--color-crimson-soft)] text-[var(--color-muted-crimson-dark)] border border-[var(--color-crimson-border)] tabular-nums">
                          {group.albums.length} {group.albums.length === 1 ? 'Event' : 'Events'}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        {programsArr.map((prog) => (
                          <span
                            key={prog}
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[var(--color-ivory-soft)] text-[var(--color-slate-navy-muted)] border border-[var(--color-ivory-border)]"
                          >
                            {prog}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
                    <div className="bg-[var(--color-ivory-soft)]/70 px-3.5 py-2 rounded-xl border border-[var(--color-ivory-border)]">
                      <p className="text-[10px] font-medium text-[var(--color-slate-navy-muted)] uppercase">
                        Beneficiaries
                      </p>
                      <p className="font-serif text-sm sm:text-base font-bold text-[var(--color-slate-navy)] tabular-nums">
                        {group.totalBeneficiaries.toLocaleString()}
                        {group.totalReturning > 0 && (
                          <span className="text-[11px] font-normal text-slate-500 ml-1">
                            (+{group.totalReturning.toLocaleString()} returning)
                          </span>
                        )}
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white border border-[var(--color-forest-border)] text-xs font-semibold text-[var(--color-slate-navy)]">
                      <span>{isExpanded ? 'Hide' : 'Expand'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                      )}
                    </span>
                  </div>
                </button>

                {/* Expandable Events Details */}
                {isExpanded && (
                  <div className="px-4 sm:px-5 pb-5 pt-3 border-t border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]/25 space-y-2.5 animate-fade-in">
                    <p className="text-xs font-bold text-[var(--color-slate-navy)] uppercase tracking-wider">
                      Events Held at this Location ({group.albums.length})
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {group.albums.map((album) => (
                        <button
                          key={album.id}
                          type="button"
                          onClick={() => onOpenAlbumReport(album)}
                          className="flex items-center justify-between p-3 rounded-xl bg-white hover:bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-left transition-colors group/item cursor-pointer"
                        >
                          <div className="min-w-0 pr-3">
                            <p className="text-xs font-semibold text-[var(--color-slate-navy)] truncate group-hover/item:text-[var(--color-muted-crimson)]">
                              {album.title}
                            </p>
                            <p className="text-[10px] text-slate-500 flex items-center gap-2 mt-0.5">
                              <span>{formatReadableDate(album.eventDate)}</span>
                              <span>·</span>
                              <span className="font-medium text-[var(--color-muted-crimson)]">
                                {formatEventReachLabel(album)}
                              </span>
                            </p>
                          </div>
                          <ArrowRight
                            className="w-4 h-4 text-slate-400 group-hover/item:text-[var(--color-muted-crimson)] shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
