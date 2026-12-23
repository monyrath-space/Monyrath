import { useMemo } from 'react';
import {
  ArrowUpRight,
  Calendar,
  FolderKanban,
  Image,
  MapPin,
  Target,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AlbumPhoto, EventAlbum, NgoPage, NgoProject } from '../types';
import {
  computeProjectImpactProgress,
  type ArchiveOverviewSummary,
} from '../utils/reportLogic';
import { ProfileAvatar } from './ProfileAvatar';
import { ResilientPhoto } from './ResilientPhoto';

interface AboutArchivePageProps {
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  archiveOverview: ArchiveOverviewSummary;
  availableYears: string[];
  accessToken?: string | null;
  onOpenProjectEvents: (projectName: string) => void;
  onOpenTeams: () => void;
}

type PersonCard = {
  key: string;
  name: string;
  role: string;
  detail: string;
  photoUrl?: string;
};

function uniquePeople(people: PersonCard[]): PersonCard[] {
  const seen = new Set<string>();
  return people.filter((person) => {
    const key = `${person.name.trim().toLowerCase()}\u0001${person.role.trim().toLowerCase()}`;
    if (!person.name.trim() || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function AboutArchivePage({
  page,
  projects,
  albums,
  photos,
  archiveOverview,
  availableYears,
  accessToken = null,
  onOpenProjectEvents,
  onOpenTeams,
}: AboutArchivePageProps) {
  const projectProgress = useMemo(
    () =>
      computeProjectImpactProgress(projects, albums, photos)
        .filter((project) => Boolean(project.projectId))
        .sort((a, b) => a.projectName.localeCompare(b.projectName)),
    [projects, albums, photos]
  );

  const people = useMemo(() => {
    const coordinators = uniquePeople(
      projects.map((project) => ({
        key: `coordinator_${project.id}`,
        name: project.lead,
        role: project.coordinatorRole?.trim() || 'Project Coordinator',
        detail: project.name,
        photoUrl: project.coordinatorPhotoUrl,
      }))
    );
    const teamMembers = uniquePeople(
      projects.flatMap((project) =>
        (project.teamMembers ?? []).map((member) => ({
          key: `team_${project.id}_${member.id}`,
          name: member.name,
          role: member.role || 'Team Member',
          detail: [member.area, project.name].filter(Boolean).join(' · '),
          photoUrl: member.photoUrl,
        }))
      )
    );
    const focalPeople = uniquePeople(
      projects.flatMap((project) =>
        (project.communityFocalPeople ?? []).map((person) => ({
          key: `focal_${project.id}_${person.id}`,
          name: person.name,
          role: person.role || 'Community Focal Person',
          detail: [person.community, person.status].filter(Boolean).join(' · '),
          photoUrl: person.photoUrl,
        }))
      )
    );
    return { coordinators, teamMembers, focalPeople };
  }, [projects]);

  const hasPeople =
    people.coordinators.length > 0 || people.teamMembers.length > 0 || people.focalPeople.length > 0;
  const yearsLabel = availableYears.length ? availableYears.join(', ') : 'Current archive';
  const reportingNote = page.reportingNote?.trim() || archiveOverview.defaultReportingNote;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-4 animate-enter">
      <section className="glass-card-strong overflow-hidden rounded-3xl">
        <div className="relative overflow-hidden border-b border-white/20 bg-gradient-to-br from-[#1c3043]/95 via-[#1f5d52]/92 to-[#1b7a8c]/92 px-6 py-7 sm:px-8 sm:py-9 text-white">
          <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[#d99130]/35 blur-3xl" aria-hidden="true" />
          <div className="relative z-10">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#f6d27a]">About the archive</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">
              {page.name}
            </h1>
            {page.tagline && <p className="mt-3 max-w-3xl text-base leading-relaxed text-white/88 sm:text-lg">{page.tagline}</p>}
          </div>
        </div>
        <div className="grid gap-7 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.75fr)]">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">Our work</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[var(--color-slate-navy-muted)] sm:text-base">
              {page.mission || 'This archive shares field work, project progress, and community impact.'}
            </p>
            {reportingNote && (
              <p className="mt-5 border-l-4 border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)] px-4 py-3 text-xs leading-relaxed text-[var(--color-muted-crimson-dark)]">
                {reportingNote}
              </p>
            )}
          </div>
          <div className="space-y-3 rounded-xl border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] p-5 text-sm text-[var(--color-slate-navy-muted)]">
            {page.headquarters && (
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <div><p className="font-semibold text-[var(--color-slate-navy)]">Field office</p><p className="mt-0.5">{page.headquarters}</p></div>
              </div>
            )}
            <div className="flex items-start gap-3">
              <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-muted-crimson)]" aria-hidden="true" />
              <div><p className="font-semibold text-[var(--color-slate-navy)]">Archive years</p><p className="mt-0.5">{yearsLabel}</p></div>
            </div>
            <div className="flex items-start gap-3">
              <FolderKanban className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-muted-crimson)]" aria-hidden="true" />
              <div><p className="font-semibold text-[var(--color-slate-navy)]">Coverage</p><p className="mt-0.5">{archiveOverview.placesCount} {archiveOverview.placesCount === 1 ? 'location' : 'locations'} documented</p></div>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-impact-title">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted-crimson)]">Live archive impact</p>
            <h2 id="about-impact-title" className="mt-1 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">Impact at a glance</h2>
          </div>
          {archiveOverview.latestMonthLabel && <p className="text-xs text-[var(--color-slate-navy-muted)]">Updated through {archiveOverview.latestMonthLabel}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] p-4">
            <Users className="h-4 w-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
            <p className="mt-3 text-2xl font-bold tabular-nums text-[var(--color-slate-navy)]">{archiveOverview.totalUniqueReached.toLocaleString()}</p>
            <p className="mt-1 text-xs font-medium text-[var(--color-slate-navy-muted)]">Unique people reached</p>
          </div>
          <div className="rounded-xl border border-[var(--color-ivory-border)] bg-white p-4">
            <FolderKanban className="h-4 w-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
            <p className="mt-3 text-2xl font-bold tabular-nums text-[var(--color-slate-navy)]">{archiveOverview.eventsCount.toLocaleString()}</p>
            <p className="mt-1 text-xs font-medium text-[var(--color-slate-navy-muted)]">Field events</p>
          </div>
          <div className="rounded-xl border border-[var(--color-ivory-border)] bg-white p-4">
            <Image className="h-4 w-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
            <p className="mt-3 text-2xl font-bold tabular-nums text-[var(--color-slate-navy)]">{archiveOverview.photosCount.toLocaleString()}</p>
            <p className="mt-1 text-xs font-medium text-[var(--color-slate-navy-muted)]">Photos archived</p>
          </div>
          <div className="rounded-xl border border-[var(--color-ivory-border)] bg-white p-4">
            <Target className="h-4 w-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
            <p className="mt-3 text-2xl font-bold tabular-nums text-[var(--color-slate-navy)]">{archiveOverview.definedProjectsCount.toLocaleString()}</p>
            <p className="mt-1 text-xs font-medium text-[var(--color-slate-navy-muted)]">NGO projects</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-projects-title">
        <div className="mb-4">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted-crimson)]">Programmes</p>
          <h2 id="about-projects-title" className="mt-1 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">Projects</h2>
          <p className="mt-1 text-sm text-[var(--color-slate-navy-muted)]">Current projects and their live, event-reported progress.</p>
        </div>
        {projectProgress.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projectProgress.map((project) => {
              const lead = projects.find((item) => item.id === project.projectId)?.lead?.trim();
              const highlight = project.highlightPhotos[0]?.photo;
              return (
                <article key={project.projectId} className="overflow-hidden rounded-xl border border-[var(--color-ivory-border)] bg-white shadow-sm">
                  {highlight && (
                    <ResilientPhoto
                      src={highlight.imageUrl}
                      alt={highlight.caption || `${project.projectName} field activity`}
                      accessToken={accessToken}
                      className="h-40 w-full object-cover"
                    />
                  )}
                  <div className="space-y-3 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-muted-crimson)]">{project.code || project.status}</p>
                        <h3 className="mt-1 font-serif text-lg font-semibold leading-snug text-[var(--color-slate-navy)]">{project.projectName}</h3>
                      </div>
                      <span className="shrink-0 rounded-full border border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)] px-2 py-1 text-[10px] font-semibold text-[var(--color-slate-navy-muted)]">{project.status}</span>
                    </div>
                    {project.location && <p className="flex items-center gap-1.5 text-xs text-[var(--color-slate-navy-muted)]"><MapPin className="h-3.5 w-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />{project.location}</p>}
                    {lead && <p className="text-xs text-[var(--color-slate-navy-muted)]"><span className="font-semibold text-[var(--color-slate-navy)]">Lead:</span> {lead}</p>}
                    <div className="space-y-1.5 border-t border-[var(--color-ivory-border)] pt-3">
                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <span className="font-semibold text-[var(--color-slate-navy)]">
                          {project.actualBeneficiaries.toLocaleString()}
                          {project.targetBeneficiaries > 0 ? ` / ${project.targetBeneficiaries.toLocaleString()} reached` : ' unique reached'}
                        </span>
                        <span className="font-semibold text-[var(--color-muted-crimson)]">{project.progressPct !== null ? `${project.progressPct}%` : `${project.eventsCount} events`}</span>
                      </div>
                      {project.targetBeneficiaries > 0 && <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-forest-soft)]"><div className="h-full rounded-full bg-[var(--color-slate-navy)]" style={{ width: `${project.barFillPct}%` }} /></div>}
                    </div>
                    <button type="button" onClick={() => onOpenProjectEvents(project.projectName)} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted-crimson)] hover:text-[var(--color-muted-crimson-dark)] hover:underline">
                      See {project.eventsCount} {project.eventsCount === 1 ? 'event' : 'events'} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)] px-5 py-8 text-sm text-[var(--color-slate-navy-muted)]">Project information will appear here as it is added to the archive.</div>
        )}
      </section>

      <section aria-labelledby="about-people-title" className="rounded-2xl border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted-crimson)]">The people behind the work</p>
            <h2 id="about-people-title" className="mt-1 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">Team &amp; community focal people</h2>
            <p className="mt-1 text-sm text-[var(--color-slate-navy-muted)]">The people coordinating field work and supporting local communities.</p>
          </div>
          {hasPeople && <button type="button" onClick={onOpenTeams} className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted-crimson)] hover:text-[var(--color-muted-crimson-dark)] hover:underline">View team details <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /></button>}
        </div>
        {hasPeople ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <PeopleGroup title="Project coordinators" icon={<UserCheck className="h-4 w-4" aria-hidden="true" />} people={people.coordinators} accessToken={accessToken} />
            <PeopleGroup title="Team members" icon={<Users className="h-4 w-4" aria-hidden="true" />} people={people.teamMembers} accessToken={accessToken} />
            <PeopleGroup title="Community focal people" icon={<MapPin className="h-4 w-4" aria-hidden="true" />} people={people.focalPeople} accessToken={accessToken} />
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-[var(--color-forest-border)] bg-white p-4 text-sm text-[var(--color-slate-navy-muted)]">Team profiles will appear here as they are added to the archive.</p>
        )}
      </section>
    </div>
  );
}

function PeopleGroup({
  title,
  icon,
  people,
  accessToken,
}: {
  title: string;
  icon: React.ReactNode;
  people: PersonCard[];
  accessToken?: string | null;
}) {
  return (
    <div className="rounded-xl border border-[var(--color-ivory-border)] bg-white p-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--color-slate-navy)]">{icon}{title} <span className="text-xs font-medium text-[var(--color-slate-navy-muted)]">({people.length})</span></h3>
      {people.length > 0 ? (
        <ul className="mt-3 divide-y divide-[var(--color-ivory-border)]">
          {people.map((person) => (
            <li key={person.key} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <ProfileAvatar src={person.photoUrl} name={person.name} accessToken={accessToken} size="sm" tone="amber" />
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-[var(--color-slate-navy)]">{person.name}</p><p className="truncate text-xs text-[var(--color-slate-navy-muted)]">{[person.role, person.detail].filter(Boolean).join(' · ')}</p></div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-xs leading-relaxed text-[var(--color-slate-navy-muted)]">No profiles have been added yet.</p>}
    </div>
  );
}
