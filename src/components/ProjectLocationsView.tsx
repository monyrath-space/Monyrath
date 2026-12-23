import { useState, useMemo } from 'react';
import {
  MapPin,
  Building2,
  Users,
  Calendar,
  Image as ImageIcon,
  FolderOpen,
  ArrowRight,
  Plus,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import type { NgoPage, NgoProject, EventAlbum, AlbumPhoto } from '../types';
import { formatEventReachLabel, formatReadableDate } from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface ProjectLocationsViewProps {
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  isViewOnly: boolean;
  yearFilter?: string;
  programFilter?: string;
  availableYears?: string[];
  projectNames?: string[];
  onChangeYear?: (year: string) => void;
  onChangeProgram?: (program: string) => void;
  onOpenAnnualReport?: () => void;
  onOpenAlbumReport: (album: EventAlbum) => void;
  onOpenProjectModal?: (project?: NgoProject) => void;
  onOpenNewEventModal?: () => void;
}

export function ProjectLocationsView({
  page,
  projects,
  albums,
  photos,
  isViewOnly,
  yearFilter = 'all',
  programFilter = 'all',
  availableYears = [],
  projectNames = [],
  onChangeYear,
  onChangeProgram,
  onOpenAnnualReport,
  onOpenAlbumReport,
  onOpenProjectModal,
  onOpenNewEventModal,
}: ProjectLocationsViewProps) {
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Compute metrics per project
  const projectSummaries = useMemo(() => {
    return projects.map((proj) => {
      const projAlbums = albums.filter(
        (a) =>
          a.program.toLowerCase().trim() === proj.name.toLowerCase().trim() ||
          a.program.toLowerCase().includes(proj.code.toLowerCase())
      );
      const projPhotos = photos.filter((p) => projAlbums.some((a) => a.id === p.albumId));
      const totalReached = projAlbums.reduce((sum, a) => sum + (a.beneficiariesCount || 0), 0);
      const returningReached = projAlbums.reduce((sum, a) => sum + (a.returningParticipants || 0), 0);
      const target = proj.targetBeneficiaries || 1;
      const progressPercent = Math.min(100, Math.round((totalReached / target) * 100));

      return {
        ...proj,
        albumsCount: projAlbums.length,
        photosCount: projPhotos.length,
        totalReached,
        returningReached,
        progressPercent,
        projAlbums,
        projPhotos: projPhotos.slice(0, 4),
      };
    });
  }, [projects, albums, photos]);

  const filteredProjects = useMemo(() => {
    return projectSummaries.filter((proj) => {
      if (selectedStatus !== 'all' && proj.status !== selectedStatus) return false;
      if (programFilter !== 'all' && proj.name !== programFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = proj.name.toLowerCase().includes(q);
        const matchesCode = proj.code.toLowerCase().includes(q);
        const matchesLoc = proj.location.toLowerCase().includes(q);
        const matchesLead = proj.lead.toLowerCase().includes(q);
        const matchesDesc = proj.description.toLowerCase().includes(q);
        if (!matchesName && !matchesCode && !matchesLoc && !matchesLead && !matchesDesc) {
          return false;
        }
      }
      return true;
    });
  }, [projectSummaries, selectedStatus, programFilter, searchQuery]);

  const totalProjectsCount = projects.length;
  const activeProjectsCount = projects.filter((p) => p.status === 'Active').length;
  const overallReached = projectSummaries.reduce((sum, p) => sum + p.totalReached, 0);
  const overallTarget = projects.reduce((sum, p) => sum + (p.targetBeneficiaries || 0), 0);

  return (
    <section className="space-y-6 animate-enter" aria-label="Project Locations and Field Reach Review">
      {/* Top Banner with Colorful Frosted Glass */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[var(--color-slate-navy)] via-[#1f3830] to-[var(--color-slate-navy-deep)] text-white p-6 sm:p-8 shadow-xl border border-white/10">
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-[var(--color-champagne-gold)]/15 blur-3xl pointer-events-none" />
        <div className="absolute right-1/3 -bottom-16 w-72 h-72 rounded-full bg-[var(--color-muted-crimson)]/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-semibold text-[var(--color-champagne-gold)]">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Project Locations &amp; Field Reach Directory</span>
            </div>
            <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight">
              Review Project Locations &amp; Reach
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Detailed breakdown of all NGO project sites, geographic reach, coordinators, focal contacts, and associated field event albums across <span className="font-semibold text-white">{page.name}</span>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {!isViewOnly && onOpenProjectModal && (
              <button
                type="button"
                onClick={() => onOpenProjectModal()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-champagne-gold)] text-[var(--color-slate-navy)] font-bold text-xs sm:text-sm shadow-md hover:bg-amber-300 transition-all transform hover:-translate-y-0.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Project Location</span>
              </button>
            )}
            {!isViewOnly && onOpenNewEventModal && (
              <button
                type="button"
                onClick={onOpenNewEventModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs sm:text-sm backdrop-blur-md border border-white/35 transition-all"
              >
                <Calendar className="w-4 h-4 text-[var(--color-champagne-gold)]" aria-hidden="true" />
                <span>New Field Event</span>
              </button>
            )}
            {onOpenAnnualReport && (
              <button
                type="button"
                onClick={onOpenAnnualReport}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--color-muted-crimson)] hover:bg-[var(--color-muted-crimson-dark)] text-white font-semibold text-xs sm:text-sm shadow-md transition-all"
              >
                <span>Annual Report</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mt-6 pt-6 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Projects</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
              {totalProjectsCount} <span className="text-xs font-normal text-slate-300">({activeProjectsCount} Active)</span>
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Unique Reached</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-[var(--color-champagne-gold)] mt-0.5 tabular-nums">
              {overallReached.toLocaleString()}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Total Target Goal</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
              {overallTarget.toLocaleString()}
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/15">
            <p className="text-[11px] font-medium text-slate-300 uppercase tracking-wider">Field Albums</p>
            <p className="font-serif text-xl sm:text-2xl font-bold text-white mt-0.5 tabular-nums">
              {albums.length} <span className="text-xs font-normal text-slate-300">({photos.length} photos)</span>
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-card rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border border-[var(--color-forest-border)] bg-white/80 backdrop-blur-md shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedStatus('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedStatus === 'all'
                ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                : 'bg-white text-[var(--color-slate-navy)] border border-[var(--color-forest-border)] hover:bg-[var(--color-forest-soft)]'
            }`}
          >
            All Locations ({projectSummaries.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedStatus('Active')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedStatus === 'Active'
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-white text-emerald-800 border border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setSelectedStatus('Completed')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              selectedStatus === 'Completed'
                ? 'bg-[var(--color-slate-navy)] text-white shadow-xs'
                : 'bg-white text-[var(--color-slate-navy)] border border-[var(--color-forest-border)] hover:bg-[var(--color-ivory-soft)]'
            }`}
          >
            Completed
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {onChangeYear && (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-semibold text-[var(--color-slate-navy)]">Year:</span>
              <select
                value={yearFilter}
                onChange={(e) => onChangeYear(e.target.value)}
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

          <div className="w-full sm:w-64">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search locations, lead, code..."
              className="w-full px-3 py-1.5 bg-white border border-[var(--color-forest-border)] rounded-xl text-xs text-[var(--color-slate-navy)] placeholder:text-slate-400 focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center bg-white/80 backdrop-blur-md border border-[var(--color-forest-border)]">
          <MapPin className="w-12 h-12 text-[var(--color-muted-crimson)] mx-auto mb-3 opacity-75" aria-hidden="true" />
          <h3 className="font-serif text-lg font-bold text-[var(--color-slate-navy)]">
            No project locations found
          </h3>
          <p className="text-xs text-[var(--color-slate-navy-muted)] mt-1">
            Try adjusting your search terms or status filters above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredProjects.map((proj) => {
            const isActive = proj.status === 'Active';
            return (
              <div
                key={proj.id}
                className="glass-card rounded-3xl p-6 bg-white/90 backdrop-blur-md border border-[var(--color-forest-border)] shadow-md hover:shadow-xl transition-all duration-300 flex flex-col justify-between group"
              >
                <div className="space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] border border-[var(--color-forest-border)]">
                          {proj.code}
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                            isActive
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              : 'bg-amber-100 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {proj.status}
                        </span>
                      </div>
                      <h3 className="font-serif text-xl font-bold text-[var(--color-slate-navy)] group-hover:text-[var(--color-muted-crimson)] transition-colors">
                        {proj.name}
                      </h3>
                    </div>

                    {!isViewOnly && onOpenProjectModal && (
                      <button
                        type="button"
                        onClick={() => onOpenProjectModal(proj)}
                        className="px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-ivory-soft)] hover:bg-[var(--color-forest-soft)] rounded-xl border border-[var(--color-forest-border)] transition-colors shrink-0"
                      >
                        Edit Project
                      </button>
                    )}
                  </div>

                  {/* Location & Lead */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[var(--color-ivory-soft)]/60 p-3.5 rounded-2xl border border-[var(--color-ivory-border)]">
                    <div className="flex items-center gap-2 text-[var(--color-slate-navy)] min-w-0">
                      <MapPin className="w-4 h-4 text-[var(--color-muted-crimson)] shrink-0" aria-hidden="true" />
                      <span className="font-medium truncate">{proj.location || 'Regional Site'}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[var(--color-slate-navy)] min-w-0">
                      <Users className="w-4 h-4 text-[var(--color-slate-navy-muted)] shrink-0" aria-hidden="true" />
                      <span className="font-medium truncate">Lead: {proj.lead || 'Coordinator'}</span>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-xs text-[var(--color-slate-navy-muted)] leading-relaxed line-clamp-3">
                    {proj.description || 'Community engagement and sustainable development initiatives.'}
                  </p>

                  {/* Beneficiary Progress */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-[var(--color-slate-navy)]">Beneficiary Reach</span>
                      <span className="text-[var(--color-muted-crimson)] tabular-nums">
                        {proj.totalReached.toLocaleString()} / {proj.targetBeneficiaries.toLocaleString()} reached ({proj.progressPercent}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-[var(--color-champagne-gold)] transition-all duration-500"
                        style={{ width: `${proj.progressPercent}%` }}
                      />
                    </div>
                    {proj.returningReached > 0 && (
                      <p className="text-[10px] text-slate-500 text-right">
                        +{proj.returningReached.toLocaleString()} returning participants
                      </p>
                    )}
                  </div>

                  {/* Associated Event Albums */}
                  <div className="space-y-2 pt-2 border-t border-[var(--color-ivory-border)]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--color-slate-navy)] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                        <span>Event Albums ({proj.projAlbums.length})</span>
                      </span>
                      <span className="text-[11px] text-[var(--color-slate-navy-muted)]">
                        {proj.photosCount} photos
                      </span>
                    </div>

                    {proj.projAlbums.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic py-1">
                        No field event albums recorded for this project yet.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                        {proj.projAlbums.map((album) => (
                          <button
                            key={album.id}
                            type="button"
                            onClick={() => onOpenAlbumReport(album)}
                            className="w-full flex items-center justify-between p-2 rounded-xl bg-white hover:bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] text-left transition-colors group/alb"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="text-xs font-semibold text-[var(--color-slate-navy)] truncate group-hover/alb:text-[var(--color-muted-crimson)]">
                                {album.title}
                              </p>
                              <p className="text-[10px] text-slate-500">
                                {formatReadableDate(album.eventDate)} · {formatEventReachLabel(album)}
                              </p>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover/alb:text-[var(--color-muted-crimson)] shrink-0" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Photo Thumbnails Preview */}
                  {proj.projPhotos.length > 0 && (
                    <div className="flex items-center gap-2 pt-2">
                      {proj.projPhotos.map((photo) => (
                        <div key={photo.id} className="w-12 h-12 rounded-xl overflow-hidden border border-[var(--color-forest-border)] bg-slate-100 shrink-0">
                          <ResilientPhoto
                            src={photo.imageUrl || photo.localPreviewUrl || ''}
                            alt={photo.caption}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                      {proj.photosCount > proj.projPhotos.length && (
                        <div className="w-12 h-12 rounded-xl bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] flex items-center justify-center text-[10px] font-bold text-[var(--color-slate-navy)] shrink-0">
                          +{proj.photosCount - proj.projPhotos.length}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Card Footer */}
                <div className="pt-4 mt-4 border-t border-[var(--color-ivory-border)] flex items-center justify-between">
                  <div className="text-[11px] text-[var(--color-slate-navy-muted)]">
                    {proj.teamMembers?.length || 0} team members · {proj.communityFocalPeople?.length || 0} focal mentors
                  </div>
                  {proj.projAlbums.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenAlbumReport(proj.projAlbums[0])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                    >
                      <span>View Latest Album</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
