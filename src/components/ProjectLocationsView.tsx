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
  Layers,
  Landmark,
  Building2,
  Home,
  Compass,
  HelpCircle,
  X,
  Info,
  Filter,
} from 'lucide-react';
import type { NgoPage, EventAlbum, ParsedPlaceHierarchy } from '../types';
import {
  formatEventReachLabel,
  formatReadableDate,
  computeGeographicHierarchy,
  parsePlaceHierarchy,
} from '../utils/reportLogic';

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

interface LocationGroupItem {
  key: string;
  placeName: string;
  parsed: ParsedPlaceHierarchy;
  albums: EventAlbum[];
  totalBeneficiaries: number;
  totalReturning: number;
  programs: Set<string>;
  earliestDate: string;
  latestDate: string;
}

type HierarchyTierKey = 'all' | 'provinces' | 'districts' | 'communes' | 'villages' | 'points';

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

  // Geographic Hierarchy state
  const [showHierarchyModal, setShowHierarchyModal] = useState(false);
  const [modalActiveTab, setModalActiveTab] = useState<'provinces' | 'districts' | 'communes' | 'villages' | 'points'>('provinces');
  const [modalSearch, setModalSearch] = useState('');
  const [activeGeoFilter, setActiveGeoFilter] = useState<{
    tier: 'province' | 'district' | 'commune' | 'village' | 'point';
    name: string;
  } | null>(null);

  // Compute 5-level geographic hierarchy from all albums
  const geoBreakdown = useMemo(() => computeGeographicHierarchy(albums), [albums]);

  // Group albums by physical location (`place`), including parsed hierarchy
  const locationGroups: LocationGroupItem[] = useMemo(() => {
    const map = new Map<string, LocationGroupItem>();

    for (const alb of albums) {
      const rawPlace = (alb.place || 'Unspecified Location').trim();
      const key = rawPlace.toLowerCase();

      if (!map.has(key)) {
        map.set(key, {
          key,
          placeName: rawPlace,
          parsed: parsePlaceHierarchy(rawPlace),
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

  // Filter locations by search query and active geographic hierarchy entity
  const filteredLocations = useMemo(() => {
    return locationGroups.filter((group) => {
      // Geographic hierarchy drill-down filter
      if (activeGeoFilter) {
        const filterVal = activeGeoFilter.name.toLowerCase();
        let matchesTier = false;
        if (activeGeoFilter.tier === 'province') {
          matchesTier = Boolean(group.parsed.province && group.parsed.province.toLowerCase() === filterVal);
        } else if (activeGeoFilter.tier === 'district') {
          matchesTier = Boolean(group.parsed.district && group.parsed.district.toLowerCase() === filterVal);
        } else if (activeGeoFilter.tier === 'commune') {
          matchesTier = Boolean(group.parsed.commune && group.parsed.commune.toLowerCase() === filterVal);
        } else if (activeGeoFilter.tier === 'village') {
          matchesTier = Boolean(group.parsed.village && group.parsed.village.toLowerCase() === filterVal);
        } else if (activeGeoFilter.tier === 'point') {
          matchesTier = Boolean(group.parsed.point && group.parsed.point.toLowerCase() === filterVal);
        }
        if (!matchesTier) return false;
      }

      // Text search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesPlace = group.placeName.toLowerCase().includes(q);
        const matchesProgram = Array.from(group.programs).some((p) => p.toLowerCase().includes(q));
        const matchesAlbum = group.albums.some(
          (a) => a.title.toLowerCase().includes(q) || a.description.toLowerCase().includes(q)
        );
        const matchesProvince = Boolean(group.parsed.province?.toLowerCase().includes(q));
        const matchesDistrict = Boolean(group.parsed.district?.toLowerCase().includes(q));
        const matchesCommune = Boolean(group.parsed.commune?.toLowerCase().includes(q));
        const matchesVillage = Boolean(group.parsed.village?.toLowerCase().includes(q));
        const matchesPoint = Boolean(group.parsed.point?.toLowerCase().includes(q));

        if (
          !matchesPlace &&
          !matchesProgram &&
          !matchesAlbum &&
          !matchesProvince &&
          !matchesDistrict &&
          !matchesCommune &&
          !matchesVillage &&
          !matchesPoint
        ) {
          return false;
        }
      }
      return true;
    });
  }, [locationGroups, searchQuery, activeGeoFilter]);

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

  const openHierarchyTab = (tab: 'provinces' | 'districts' | 'communes' | 'villages' | 'points') => {
    setModalActiveTab(tab);
    setModalSearch('');
    setShowHierarchyModal(true);
  };

  const handleApplyGeoFilter = (tier: 'province' | 'district' | 'commune' | 'village' | 'point', name: string) => {
    setActiveGeoFilter({ tier, name });
    setShowHierarchyModal(false);
    setSwapIndex(0);
  };

  const totalUniqueLocations = locationGroups.length;
  const overallEvents = albums.length;
  const overallBeneficiaries = locationGroups.reduce((sum, g) => sum + g.totalBeneficiaries, 0);

  // Compute breakdown list for modal active tab
  const modalItems = useMemo(() => {
    let list: string[] = [];
    if (modalActiveTab === 'provinces') list = geoBreakdown.provinces;
    else if (modalActiveTab === 'districts') list = geoBreakdown.districts;
    else if (modalActiveTab === 'communes') list = geoBreakdown.communes;
    else if (modalActiveTab === 'villages') list = geoBreakdown.villages;
    else if (modalActiveTab === 'points') list = geoBreakdown.points;

    if (modalSearch.trim()) {
      const q = modalSearch.toLowerCase();
      list = list.filter((item) => item.toLowerCase().includes(q));
    }

    // Attach counts of matching albums / locations
    return list.map((item) => {
      const lower = item.toLowerCase();
      const matchingGroups = locationGroups.filter((g) => {
        if (modalActiveTab === 'provinces') return g.parsed.province?.toLowerCase() === lower;
        if (modalActiveTab === 'districts') return g.parsed.district?.toLowerCase() === lower;
        if (modalActiveTab === 'communes') return g.parsed.commune?.toLowerCase() === lower;
        if (modalActiveTab === 'villages') return g.parsed.village?.toLowerCase() === lower;
        if (modalActiveTab === 'points') return g.parsed.point?.toLowerCase() === lower;
        return false;
      });
      const eventsCount = matchingGroups.reduce((acc, g) => acc + g.albums.length, 0);
      const beneficiaries = matchingGroups.reduce((acc, g) => acc + g.totalBeneficiaries, 0);
      return {
        name: item,
        locationCount: matchingGroups.length,
        eventsCount,
        beneficiaries,
      };
    });
  }, [modalActiveTab, modalSearch, geoBreakdown, locationGroups]);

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
            <button
              type="button"
              onClick={() => setShowHierarchyModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs sm:text-sm border border-white/20 shadow-md transition-all cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[#f6d27a]" aria-hidden="true" />
              <span>Administrative Breakdown</span>
            </button>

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
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Unique Field Locations</p>
                <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
                  {totalUniqueLocations} <span className="text-xs font-normal text-slate-300">sites</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHierarchyModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[#f6d27a] hover:text-white text-[11px] font-semibold border border-white/20 transition-all cursor-pointer"
                title="View full 5-level geographic hierarchy"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Breakdown</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-300/90 mt-2 font-medium">
              Spans {geoBreakdown.provincesCount} provinces · {geoBreakdown.districtsCount} districts · {geoBreakdown.villagesCount} villages
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Events Held</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-[var(--color-champagne-gold)] mt-0.5 tabular-nums">
              {overallEvents} <span className="text-xs font-normal text-slate-300">events</span>
            </p>
            <p className="text-[11px] text-slate-300/90 mt-2 font-medium">
              Across all filtered project activities
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Reached Across Locations</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
              {overallBeneficiaries.toLocaleString()} <span className="text-xs font-normal text-slate-300">people</span>
            </p>
            <p className="text-[11px] text-slate-300/90 mt-2 font-medium">
              Community participants and trainees
            </p>
          </div>
        </div>

        {/* Dedicated 5-Tier Geographic Hierarchy Breakdown Bar */}
        <div className="mt-5 pt-5 border-t border-white/10">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#f6d27a] flex items-center gap-1.5">
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                Administrative Geographic Hierarchy
              </span>
              <span className="text-[11px] text-slate-300 hidden md:inline">
                (Click any level to inspect full lists)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowHierarchyModal(true)}
              className="text-[11px] font-semibold text-slate-300 hover:text-white underline cursor-pointer"
            >
              How hierarchy works &amp; entry tips
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {/* 1. Provinces */}
            <button
              type="button"
              onClick={() => openHierarchyTab('provinces')}
              className="flex flex-col text-left p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 hover:border-[#f6d27a]/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-slate-300 group-hover:text-white">
                <span className="text-[10px] uppercase font-bold tracking-wider">Provinces (Khaet)</span>
                <Landmark className="w-3.5 h-3.5 text-[#f6d27a]" aria-hidden="true" />
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">
                {geoBreakdown.provincesCount} <span className="text-xs font-normal text-slate-300">provinces</span>
              </p>
              <p className="text-[10px] text-slate-300 truncate mt-0.5">
                {geoBreakdown.provinces.length > 0
                  ? geoBreakdown.provinces.slice(0, 2).join(', ') + (geoBreakdown.provinces.length > 2 ? '…' : '')
                  : 'None tagged'}
              </p>
            </button>

            {/* 2. Districts */}
            <button
              type="button"
              onClick={() => openHierarchyTab('districts')}
              className="flex flex-col text-left p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 hover:border-[#f6d27a]/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-slate-300 group-hover:text-white">
                <span className="text-[10px] uppercase font-bold tracking-wider">Districts (Srok/Khan)</span>
                <Building2 className="w-3.5 h-3.5 text-[#f6d27a]" aria-hidden="true" />
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">
                {geoBreakdown.districtsCount} <span className="text-xs font-normal text-slate-300">districts</span>
              </p>
              <p className="text-[10px] text-slate-300 truncate mt-0.5">
                {geoBreakdown.districts.length > 0
                  ? geoBreakdown.districts.slice(0, 2).join(', ') + (geoBreakdown.districts.length > 2 ? '…' : '')
                  : 'None tagged'}
              </p>
            </button>

            {/* 3. Communes */}
            <button
              type="button"
              onClick={() => openHierarchyTab('communes')}
              className="flex flex-col text-left p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 hover:border-[#f6d27a]/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-slate-300 group-hover:text-white">
                <span className="text-[10px] uppercase font-bold tracking-wider">Communes (Khum/Sangkat)</span>
                <Compass className="w-3.5 h-3.5 text-[#f6d27a]" aria-hidden="true" />
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">
                {geoBreakdown.communesCount} <span className="text-xs font-normal text-slate-300">communes</span>
              </p>
              <p className="text-[10px] text-slate-300 truncate mt-0.5">
                {geoBreakdown.communes.length > 0
                  ? geoBreakdown.communes.slice(0, 2).join(', ') + (geoBreakdown.communes.length > 2 ? '…' : '')
                  : 'None tagged'}
              </p>
            </button>

            {/* 4. Villages */}
            <button
              type="button"
              onClick={() => openHierarchyTab('villages')}
              className="flex flex-col text-left p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 hover:border-[#f6d27a]/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-slate-300 group-hover:text-white">
                <span className="text-[10px] uppercase font-bold tracking-wider">Villages (Phum)</span>
                <Home className="w-3.5 h-3.5 text-[#f6d27a]" aria-hidden="true" />
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">
                {geoBreakdown.villagesCount} <span className="text-xs font-normal text-slate-300">villages</span>
              </p>
              <p className="text-[10px] text-slate-300 truncate mt-0.5">
                {geoBreakdown.villages.length > 0
                  ? geoBreakdown.villages.slice(0, 2).join(', ') + (geoBreakdown.villages.length > 2 ? '…' : '')
                  : 'None tagged'}
              </p>
            </button>

            {/* 5. Points & Facilities */}
            <button
              type="button"
              onClick={() => openHierarchyTab('points')}
              className="col-span-2 sm:col-span-1 flex flex-col text-left p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 hover:border-[#f6d27a]/60 transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between text-slate-300 group-hover:text-white">
                <span className="text-[10px] uppercase font-bold tracking-wider">Points &amp; Facilities</span>
                <MapPin className="w-3.5 h-3.5 text-[#f6d27a]" aria-hidden="true" />
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold text-white mt-1 tabular-nums">
                {geoBreakdown.pointsCount} <span className="text-xs font-normal text-slate-300">points</span>
              </p>
              <p className="text-[10px] text-slate-300 truncate mt-0.5">
                Schools, clinics, tapstands, halls
              </p>
            </button>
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

            {/* Quick Province Filter */}
            {geoBreakdown.provinces.length > 0 && (
              <div className="flex items-center gap-1.5">
                <label htmlFor="loc-province-filter" className="font-semibold text-[var(--color-slate-navy)]">
                  Province:
                </label>
                <select
                  id="loc-province-filter"
                  value={activeGeoFilter?.tier === 'province' ? activeGeoFilter.name : 'all'}
                  onChange={(e) => {
                    setSwapIndex(0);
                    if (e.target.value === 'all') {
                      setActiveGeoFilter(null);
                    } else {
                      setActiveGeoFilter({ tier: 'province', name: e.target.value });
                    }
                  }}
                  className="px-3 py-1.5 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs font-semibold text-[var(--color-slate-navy)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                >
                  <option value="all">All Provinces ({geoBreakdown.provincesCount})</option>
                  {geoBreakdown.provinces.map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {(yearFilter !== 'all' || programFilter !== 'all' || activeGeoFilter !== null) && (
              <button
                type="button"
                onClick={() => {
                  setSwapIndex(0);
                  setActiveGeoFilter(null);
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
                  placeholder="Search village, district, province..."
                  className="w-full pl-9 pr-3 py-1.5 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs text-[var(--color-slate-navy)] placeholder:text-slate-400 focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Active Geographic Drill-Down Filter Banner */}
        {activeGeoFilter && (
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 animate-fade-in">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              <span>
                Filtered by <strong className="capitalize">{activeGeoFilter.tier}</strong>:{' '}
                <strong className="underline">{activeGeoFilter.name}</strong> ({filteredLocations.length} locations matching)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveGeoFilter(null)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 font-semibold text-[11px] transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" aria-hidden="true" />
              <span>Clear Filter</span>
            </button>
          </div>
        )}
      </div>

      {/* Empty State */}
      {filteredLocations.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center bg-white/80 backdrop-blur-md border border-[var(--color-forest-border)]">
          <MapPin className="w-12 h-12 text-[var(--color-muted-crimson)] mx-auto mb-3 opacity-75" aria-hidden="true" />
          <h3 className="font-serif text-lg font-bold text-[var(--color-slate-navy)]">
            No event locations found
          </h3>
          <p className="text-xs text-[var(--color-slate-navy-muted)] mt-1">
            Try adjusting your search terms, province, or year filters above.
          </p>
          {activeGeoFilter && (
            <button
              type="button"
              onClick={() => setActiveGeoFilter(null)}
              className="mt-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-slate-navy)] text-white text-xs font-semibold cursor-pointer"
            >
              <span>Clear {activeGeoFilter.tier} filter</span>
            </button>
          )}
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
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--color-slate-navy)]">
                      {currentSwapLocation.placeName}
                    </h2>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[var(--color-crimson-soft)] text-[var(--color-muted-crimson-dark)] border border-[var(--color-crimson-border)] tabular-nums">
                      {currentSwapLocation.albums.length}{' '}
                      {currentSwapLocation.albums.length === 1 ? 'Event' : 'Events'}
                    </span>
                  </div>

                  {/* 5-Level Administrative Breadcrumb Tags */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {currentSwapLocation.parsed.province && (
                      <button
                        type="button"
                        onClick={() => handleApplyGeoFilter('province', currentSwapLocation.parsed.province!)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200/80 text-[11px] font-semibold transition-colors cursor-pointer"
                        title="Filter by this province"
                      >
                        <Landmark className="w-3 h-3 text-blue-600" aria-hidden="true" />
                        <span className="text-[10px] text-blue-600 uppercase font-bold">Province:</span>
                        <span>{currentSwapLocation.parsed.province}</span>
                      </button>
                    )}
                    {currentSwapLocation.parsed.district && (
                      <button
                        type="button"
                        onClick={() => handleApplyGeoFilter('district', currentSwapLocation.parsed.district!)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200/80 text-[11px] font-semibold transition-colors cursor-pointer"
                        title="Filter by this district"
                      >
                        <Building2 className="w-3 h-3 text-indigo-600" aria-hidden="true" />
                        <span className="text-[10px] text-indigo-600 uppercase font-bold">District:</span>
                        <span>{currentSwapLocation.parsed.district}</span>
                      </button>
                    )}
                    {currentSwapLocation.parsed.commune && (
                      <button
                        type="button"
                        onClick={() => handleApplyGeoFilter('commune', currentSwapLocation.parsed.commune!)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/80 text-[11px] font-semibold transition-colors cursor-pointer"
                        title="Filter by this commune"
                      >
                        <Compass className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                        <span className="text-[10px] text-emerald-600 uppercase font-bold">Commune:</span>
                        <span>{currentSwapLocation.parsed.commune}</span>
                      </button>
                    )}
                    {currentSwapLocation.parsed.village && (
                      <button
                        type="button"
                        onClick={() => handleApplyGeoFilter('village', currentSwapLocation.parsed.village!)}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200/80 text-[11px] font-semibold transition-colors cursor-pointer"
                        title="Filter by this village"
                      >
                        <Home className="w-3 h-3 text-amber-700" aria-hidden="true" />
                        <span className="text-[10px] text-amber-700 uppercase font-bold">Village:</span>
                        <span>{currentSwapLocation.parsed.village}</span>
                      </button>
                    )}
                    {currentSwapLocation.parsed.point && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-900 border border-rose-200/80 text-[11px] font-semibold">
                        <MapPin className="w-3 h-3 text-rose-600" aria-hidden="true" />
                        <span className="text-[10px] text-rose-600 uppercase font-bold">Point:</span>
                        <span>{currentSwapLocation.parsed.point}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-serif text-base sm:text-lg font-bold text-[var(--color-slate-navy)]">
                          {group.placeName}
                        </h3>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-[var(--color-crimson-soft)] text-[var(--color-muted-crimson-dark)] border border-[var(--color-crimson-border)] tabular-nums">
                          {group.albums.length} {group.albums.length === 1 ? 'Event' : 'Events'}
                        </span>
                      </div>

                      {/* 5-Level Administrative Breadcrumb Badges */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {group.parsed.province && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-900 border border-blue-200/80 text-[10px] font-semibold">
                            <span className="text-[9px] uppercase font-bold text-blue-600">Province:</span>
                            {group.parsed.province}
                          </span>
                        )}
                        {group.parsed.district && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-900 border border-indigo-200/80 text-[10px] font-semibold">
                            <span className="text-[9px] uppercase font-bold text-indigo-600">District:</span>
                            {group.parsed.district}
                          </span>
                        )}
                        {group.parsed.commune && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200/80 text-[10px] font-semibold">
                            <span className="text-[9px] uppercase font-bold text-emerald-600">Commune:</span>
                            {group.parsed.commune}
                          </span>
                        )}
                        {group.parsed.village && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200/80 text-[10px] font-semibold">
                            <span className="text-[9px] uppercase font-bold text-amber-700">Village:</span>
                            {group.parsed.village}
                          </span>
                        )}
                        {group.parsed.point && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-50 text-rose-900 border border-rose-200/80 text-[10px] font-semibold">
                            <span className="text-[9px] uppercase font-bold text-rose-600">Point:</span>
                            {group.parsed.point}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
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

      {/* Full Administrative Hierarchy Breakdown Modal */}
      {showHierarchyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hierarchy-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
        >
          <div className="w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-[var(--color-forest-border)] overflow-hidden flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[var(--color-slate-navy)] via-[#1f3830] to-[var(--color-slate-navy-deep)] text-white flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#f6d27a]" aria-hidden="true" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#f6d27a]">
                    Geographic Breakdown
                  </span>
                </div>
                <h2 id="hierarchy-modal-title" className="font-serif text-xl sm:text-2xl font-bold tracking-tight">
                  Administrative Hierarchy: Provinces, Districts, Communes, Villages &amp; Points
                </h2>
                <p className="text-xs sm:text-sm text-slate-200">
                  See how your {totalUniqueLocations} field location entries map across national administrative divisions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowHierarchyModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                aria-label="Close hierarchy breakdown"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Explanatory Guide Box */}
            <div className="p-4 sm:p-5 bg-amber-50/80 border-b border-amber-200/70 text-xs text-amber-950 space-y-2">
              <div className="flex items-center gap-2 font-bold text-amber-900">
                <Info className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span>How to Format Field Locations for 100% Donor &amp; Government Clarity</span>
              </div>
              <p className="text-[12px] leading-relaxed text-amber-900/90">
                Donors and government ministries regularly request specific counts of <em>villages</em>, <em>communes</em>, and <em>districts</em> reached.
                To ensure all 5 administrative levels parse automatically, enter the <strong>Location / Place</strong> in the event form as:
              </p>
              <div className="p-2.5 rounded-xl bg-white border border-amber-200 font-mono text-[11px] text-[var(--color-slate-navy)] shadow-2xs">
                <code>Point / Facility, Village (Phum), Commune (Khum/Sangkat), District (Srok/Khan), Province (Khaet)</code>
              </div>
              <p className="text-[11px] text-amber-800">
                <strong>Example:</strong> <em>Riverbank Primary School, Phum Svay, Khum Svay, Srok Kampong Siem, Kampong Cham</em>.
                Cambodian province names and keywords (e.g. <em>Phum, Khum, Sangkat, Srok, Khan, Khaet, School, Clinic, Tapstand</em>) are recognized even if some tiers are omitted.
              </p>
            </div>

            {/* Modal Tabs Bar */}
            <div className="flex flex-wrap items-center gap-2 p-4 border-b border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]/50">
              <button
                type="button"
                onClick={() => {
                  setModalActiveTab('provinces');
                  setModalSearch('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  modalActiveTab === 'provinces'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 text-[var(--color-slate-navy)] border border-[var(--color-forest-border)]'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Provinces ({geoBreakdown.provincesCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalActiveTab('districts');
                  setModalSearch('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  modalActiveTab === 'districts'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 text-[var(--color-slate-navy)] border border-[var(--color-forest-border)]'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Districts ({geoBreakdown.districtsCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalActiveTab('communes');
                  setModalSearch('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  modalActiveTab === 'communes'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 text-[var(--color-slate-navy)] border border-[var(--color-forest-border)]'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Communes ({geoBreakdown.communesCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalActiveTab('villages');
                  setModalSearch('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  modalActiveTab === 'villages'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 text-[var(--color-slate-navy)] border border-[var(--color-forest-border)]'
                }`}
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Villages ({geoBreakdown.villagesCount})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalActiveTab('points');
                  setModalSearch('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  modalActiveTab === 'points'
                    ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                    : 'bg-white hover:bg-slate-100 text-[var(--color-slate-navy)] border border-[var(--color-forest-border)]'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Points &amp; Facilities ({geoBreakdown.pointsCount})</span>
              </button>

              <div className="ml-auto w-full sm:w-56">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  <input
                    type="text"
                    value={modalSearch}
                    onChange={(e) => setModalSearch(e.target.value)}
                    placeholder={`Filter ${modalActiveTab}...`}
                    className="w-full pl-8 pr-3 py-1 bg-white border border-[var(--color-forest-border)] rounded-lg text-xs text-[var(--color-slate-navy)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                  />
                </div>
              </div>
            </div>

            {/* Modal Body / Entity Cards */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-3 flex-1 min-h-[220px]">
              {modalItems.length === 0 ? (
                <div className="text-center py-10 text-slate-500">
                  <HelpCircle className="w-8 h-8 mx-auto mb-2 text-slate-400 opacity-60" aria-hidden="true" />
                  <p className="text-sm font-semibold text-[var(--color-slate-navy)]">
                    No {modalActiveTab} recorded yet
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    When creating or editing event albums, include the {modalActiveTab.slice(0, -1)} in the Place field (e.g. <em>&quot;Phum Svay&quot;</em>, <em>&quot;Khum Svay&quot;</em>, or <em>&quot;Srok Kampong Siem&quot;</em>) to automatically populate this list.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {modalItems.map((item) => (
                    <div
                      key={item.name}
                      className="p-3.5 rounded-2xl bg-white border border-[var(--color-forest-border)] hover:border-[var(--color-slate-navy)]/40 hover:shadow-sm transition-all flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {modalActiveTab === 'provinces' && <Landmark className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />}
                          {modalActiveTab === 'districts' && <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden="true" />}
                          {modalActiveTab === 'communes' && <Compass className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />}
                          {modalActiveTab === 'villages' && <Home className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />}
                          {modalActiveTab === 'points' && <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" />}
                          <p className="text-sm font-bold text-[var(--color-slate-navy)] truncate">
                            {item.name}
                          </p>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-2">
                          <span className="font-semibold text-[var(--color-slate-navy)]">
                            {item.locationCount} {item.locationCount === 1 ? 'site' : 'sites'}
                          </span>
                          <span>·</span>
                          <span>{item.eventsCount} {item.eventsCount === 1 ? 'event' : 'events'}</span>
                          <span>·</span>
                          <span className="font-medium text-[var(--color-muted-crimson)]">
                            {item.beneficiaries.toLocaleString()} reached
                          </span>
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const tier =
                            modalActiveTab === 'provinces'
                              ? 'province'
                              : modalActiveTab === 'districts'
                              ? 'district'
                              : modalActiveTab === 'communes'
                              ? 'commune'
                              : modalActiveTab === 'villages'
                              ? 'village'
                              : 'point';
                          handleApplyGeoFilter(tier, item.name);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-forest-soft)] hover:bg-[var(--color-slate-navy)] text-[var(--color-slate-navy)] hover:text-white border border-[var(--color-forest-border)] text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        <Filter className="w-3 h-3" aria-hidden="true" />
                        <span>Filter</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 bg-[var(--color-ivory-soft)] border-t border-[var(--color-ivory-border)] flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[var(--color-slate-navy-muted)]">
                Total aggregate breakdown: <strong>{geoBreakdown.provincesCount} Provinces</strong>,{' '}
                <strong>{geoBreakdown.districtsCount} Districts</strong>,{' '}
                <strong>{geoBreakdown.communesCount} Communes</strong>,{' '}
                <strong>{geoBreakdown.villagesCount} Villages</strong>,{' '}
                <strong>{geoBreakdown.pointsCount} Points/Facilities</strong>
              </div>
              <button
                type="button"
                onClick={() => setShowHierarchyModal(false)}
                className="px-4 py-2 rounded-xl bg-[var(--color-slate-navy)] hover:bg-[var(--color-slate-navy-deep)] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Close Breakdown
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
