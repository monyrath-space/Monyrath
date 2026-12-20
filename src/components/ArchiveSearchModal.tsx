import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Calendar, FolderKanban, Image, MapPin, Search, Target, Users, X } from 'lucide-react';
import type { AlbumPhoto, EventAlbum, NgoProject } from '../types';

interface ArchiveSearchModalProps {
  isOpen: boolean;
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  projects: NgoProject[];
  onClose: () => void;
  onOpenAlbum: (album: EventAlbum) => void;
  onOpenPhoto: (photo: AlbumPhoto) => void;
  onOpenProject: (project: NgoProject) => void;
  onOpenPersonProject: (project: NgoProject) => void;
}

function includesQuery(query: string, values: Array<string | undefined>): boolean {
  const haystack = values.filter(Boolean).join(' ').toLocaleLowerCase();
  return haystack.includes(query);
}

export function ArchiveSearchModal({
  isOpen,
  albums,
  photos,
  projects,
  onClose,
  onOpenAlbum,
  onOpenPhoto,
  onOpenProject,
  onOpenPersonProject,
}: ArchiveSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cleanQuery = query.trim().toLocaleLowerCase();

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    if (cleanQuery.length < 2) {
      return { albums: [] as EventAlbum[], photos: [] as AlbumPhoto[], projects: [] as NgoProject[], people: [] as Array<{ name: string; role: string; detail: string; project: NgoProject }> };
    }

    const albumById = new Map(albums.map((album) => [album.id, album]));
    const matchingAlbums = albums.filter((album) =>
      includesQuery(cleanQuery, [
        album.title,
        album.description,
        album.place,
        album.program,
        album.eventDate,
      ])
    ).slice(0, 8);
    const matchingPhotos = photos.filter((photo) => {
      const album = albumById.get(photo.albumId);
      return includesQuery(cleanQuery, [
        photo.caption,
        photo.fileName,
        photo.place,
        photo.takenDate,
        album?.title,
        album?.description,
        album?.program,
      ]);
    }).slice(0, 8);
    const matchingProjects = projects.filter((project) =>
      includesQuery(cleanQuery, [
        project.name,
        project.code,
        project.description,
        project.location,
        project.lead,
        project.coordinatorRole,
        project.coordinatorNote,
        project.focalRaisingApproach,
        project.status,
      ])
    ).slice(0, 8);
    const people = projects.flatMap((project) => [
      project.lead ? {
        name: project.lead,
        role: project.coordinatorRole || 'Project Coordinator',
        detail: project.name,
        project,
      } : null,
      ...(project.teamMembers ?? []).map((member) => ({
        name: member.name,
        role: member.role || 'Team Member',
        detail: [member.area, project.name].filter(Boolean).join(' · '),
        project,
      })),
      ...(project.communityFocalPeople ?? []).map((person) => ({
        name: person.name,
        role: person.role || 'Community Focal Person',
        detail: [person.community, person.status, project.name].filter(Boolean).join(' · '),
        project,
      })),
    ]).filter((person): person is { name: string; role: string; detail: string; project: NgoProject } => Boolean(person && person.name));
    const matchingPeople = people.filter((person) =>
      includesQuery(cleanQuery, [person.name, person.role, person.detail, person.project.name])
    ).slice(0, 10);

    return { albums: matchingAlbums, photos: matchingPhotos, projects: matchingProjects, people: matchingPeople };
  }, [albums, cleanQuery, photos, projects]);

  const totalResults = results.albums.length + results.photos.length + results.projects.length + results.people.length;

  if (!isOpen) return null;

  return (
    <div className="no-print fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-[var(--color-slate-navy-deep)]/60 p-4 pt-[max(1rem,8vh)] backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="archive-search-title">
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-[var(--color-forest-border)] bg-white shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--color-ivory-border)] px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted-crimson)]">Archive search</p>
            <h2 id="archive-search-title" className="mt-1 font-serif text-xl font-semibold text-[var(--color-slate-navy)]">Find anything in this archive</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close search" className="rounded-lg p-2 text-[var(--color-slate-navy-muted)] hover:bg-[var(--color-forest-soft)] hover:text-[var(--color-slate-navy)]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-5 sm:p-6">
          <label htmlFor="archive-global-search" className="sr-only">Search events, photos, projects, places, or people</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--color-slate-navy-muted)]" aria-hidden="true" />
            <input
              ref={inputRef}
              id="archive-global-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search events, photos, projects, places, or people..."
              className="w-full rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-ivory-soft)] py-3 pl-12 pr-4 text-sm text-[var(--color-slate-navy-ink)] outline-none transition focus:border-[var(--color-slate-navy)] focus:bg-white focus:ring-2 focus:ring-[var(--color-forest-soft)]"
            />
          </div>
          <p className="mt-2 text-xs text-[var(--color-slate-navy-muted)]">Searches titles, descriptions, locations, project details, photo captions, and team/focal people.</p>

          {cleanQuery.length < 2 ? (
            <div className="py-12 text-center text-sm text-[var(--color-slate-navy-muted)]">
              Type at least 2 letters to search the full archive.
            </div>
          ) : totalResults === 0 ? (
            <div className="py-12 text-center text-sm text-[var(--color-slate-navy-muted)]">
              No matches for <span className="font-semibold text-[var(--color-slate-navy)]">“{query.trim()}”</span>. Try a different name, place, project, or keyword.
            </div>
          ) : (
            <div className="mt-5 max-h-[58vh] space-y-5 overflow-y-auto pr-1">
              <ResultSection title="Events" icon={<Calendar className="h-4 w-4" aria-hidden="true" />} count={results.albums.length}>
                {results.albums.map((album) => (
                  <ResultButton key={album.id} title={album.title} detail={[album.eventDate, album.place, album.program].filter(Boolean).join(' · ')} onClick={() => { onClose(); onOpenAlbum(album); }} />
                ))}
              </ResultSection>
              <ResultSection title="Photos" icon={<Image className="h-4 w-4" aria-hidden="true" />} count={results.photos.length}>
                {results.photos.map((photo) => {
                  const album = albums.find((item) => item.id === photo.albumId);
                  return <ResultButton key={photo.id} title={photo.caption || photo.fileName || 'Untitled photo'} detail={[album?.title, photo.place || album?.place, photo.takenDate].filter(Boolean).join(' · ')} onClick={() => { onClose(); onOpenPhoto(photo); }} />;
                })}
              </ResultSection>
              <ResultSection title="Projects" icon={<Target className="h-4 w-4" aria-hidden="true" />} count={results.projects.length}>
                {results.projects.map((project) => (
                  <ResultButton key={project.id} title={project.name} detail={[project.code, project.status, project.location, project.lead].filter(Boolean).join(' · ')} onClick={() => { onClose(); onOpenProject(project); }} />
                ))}
              </ResultSection>
              <ResultSection title="Team & community focal people" icon={<Users className="h-4 w-4" aria-hidden="true" />} count={results.people.length}>
                {results.people.map((person, index) => (
                  <ResultButton key={`${person.project.id}_${person.name}_${index}`} title={person.name} detail={[person.role, person.detail].filter(Boolean).join(' · ')} onClick={() => { onClose(); onOpenPersonProject(person.project); }} />
                ))}
              </ResultSection>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultSection({ title, icon, count, children }: { title: string; icon: ReactNode; count: number; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--color-slate-navy)]">{icon}{title} <span className="font-medium text-[var(--color-slate-navy-muted)]">({count})</span></h3>
      <div className="overflow-hidden rounded-xl border border-[var(--color-ivory-border)] bg-white">{children}</div>
    </section>
  );
}

function ResultButton({ title, detail, onClick }: { title: string; detail: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 border-b border-[var(--color-ivory-border)] px-4 py-3 text-left last:border-b-0 hover:bg-[var(--color-ivory-soft)]">
      <FolderKanban className="h-4 w-4 shrink-0 text-[var(--color-muted-crimson)]" aria-hidden="true" />
      <span className="min-w-0"><span className="block truncate text-sm font-semibold text-[var(--color-slate-navy)]">{title}</span>{detail && <span className="mt-0.5 block truncate text-xs text-[var(--color-slate-navy-muted)]">{detail}</span>}</span>
    </button>
  );
}
