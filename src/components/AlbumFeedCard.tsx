import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, FolderOpen, ImagePlus, Link2, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { AlbumFormInput, AlbumPhoto, EventAlbum, FollowUpStatus } from '../types';
import {
  extractDriveFileIdFromUrl,
  FOLLOW_UP_STATUS_GUIDE,
  FOLLOW_UP_STATUS_OPTIONS,
  formatCurrencyUsd,
  formatEventDemographicsLabel,
  formatEventReachLabel,
  formatReadableDate,
  getAlbumFormCompletenessHints,
  isProvenOutcomeStatus,
  normalizeFollowUpStatus,
  validateAlbumInput,
} from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface AlbumFeedCardProps {
  album: EventAlbum;
  photos: AlbumPhoto[];
  projectNames: string[];
  isViewOnly: boolean;
  accessToken: string | null;
  compact?: boolean;
  onOpenPhoto: (album: EventAlbum, photoIndex: number) => void;
  onOpenAlbumReport: (album: EventAlbum) => void;
  onAddPhotosToAlbum: (album: EventAlbum) => void;
  onQuickSaveAlbum: (input: AlbumFormInput, existingAlbum: EventAlbum) => Promise<void>;
  onQuickAddProject?: (projectName: string) => Promise<void>;
  onRequestDeleteAlbum: (album: EventAlbum) => void;
  onCopyAlbumLink?: (album: EventAlbum) => Promise<boolean>;
}

export function AlbumFeedCard({
  album,
  photos,
  projectNames,
  isViewOnly,
  accessToken,
  compact = false,
  onOpenPhoto,
  onOpenAlbumReport,
  onAddPhotosToAlbum,
  onQuickSaveAlbum,
  onQuickAddProject,
  onRequestDeleteAlbum,
  onCopyAlbumLink,
}: AlbumFeedCardProps) {
  const [isEditingInline, setIsEditingInline] = useState(false);
  const [title, setTitle] = useState(album.title);
  const [eventDate, setEventDate] = useState(album.eventDate);
  const [place, setPlace] = useState(album.place);
  const [program, setProgram] = useState(album.program);
  const [beneficiariesCount, setBeneficiariesCount] = useState(String(album.beneficiariesCount ?? 0));
  const [returningParticipants, setReturningParticipants] = useState(
    String(album.returningParticipants ?? 0)
  );
  const [femaleCount, setFemaleCount] = useState(String(album.femaleCount ?? 0));
  const [maleCount, setMaleCount] = useState(String(album.maleCount ?? 0));
  const [childrenCount, setChildrenCount] = useState(String(album.childrenCount ?? 0));
  const [youthCount, setYouthCount] = useState(String(album.youthCount ?? 0));
  const [pwdCount, setPwdCount] = useState(String(album.pwdCount ?? 0));
  const [amountSpentUsd, setAmountSpentUsd] = useState(String(album.amountSpentUsd ?? 0));
  const [donorSource, setDonorSource] = useState(album.donorSource ?? '');
  const [description, setDescription] = useState(album.description);
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>(
    normalizeFollowUpStatus(album.followUpStatus)
  );
  const [outcomeObserved, setOutcomeObserved] = useState(album.outcomeObserved ?? '');
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyLink = async () => {
    if (!onCopyAlbumLink) return;
    const copied = await onCopyAlbumLink(album);
    if (!copied) return;
    setLinkCopied(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setLinkCopied(false);
      copyTimerRef.current = null;
    }, 2000);
  };

  useEffect(() => {
    setTitle(album.title);
    setEventDate(album.eventDate);
    setPlace(album.place);
    setProgram(album.program);
    setBeneficiariesCount(String(album.beneficiariesCount ?? 0));
    setReturningParticipants(String(album.returningParticipants ?? 0));
    setFemaleCount(String(album.femaleCount ?? 0));
    setMaleCount(String(album.maleCount ?? 0));
    setChildrenCount(String(album.childrenCount ?? 0));
    setYouthCount(String(album.youthCount ?? 0));
    setPwdCount(String(album.pwdCount ?? 0));
    setAmountSpentUsd(String(album.amountSpentUsd ?? 0));
    setDonorSource(album.donorSource ?? '');
    setDescription(album.description);
    setFollowUpStatus(normalizeFollowUpStatus(album.followUpStatus));
    setOutcomeObserved(album.outcomeObserved ?? '');
  }, [album]);

  const coverDriveId = album.coverPhotoUrl ? extractDriveFileIdFromUrl(album.coverPhotoUrl) : '';
  const orderedPhotos = album.coverPhotoUrl
    ? [...photos].sort((a, b) => {
        const aIsCover =
          a.imageUrl === album.coverPhotoUrl ||
          (coverDriveId && a.driveFileId === coverDriveId);
        const bIsCover =
          b.imageUrl === album.coverPhotoUrl ||
          (coverDriveId && b.driveFileId === coverDriveId);
        return Number(Boolean(bIsCover)) - Number(Boolean(aIsCover));
      })
    : photos;
  const displayPhotos = orderedPhotos.slice(0, 4);
  const extraCount = Math.max(0, orderedPhotos.length - 4);
  const availableProjects = Array.from(new Set([...projectNames, program].filter(Boolean)));
  const stageGuide = FOLLOW_UP_STATUS_GUIDE[followUpStatus];
  const numericNew = Math.max(0, Number(beneficiariesCount || 0) || 0);
  const numericReturning = Math.max(0, Number(returningParticipants || 0) || 0);
  const numericFemale = Math.max(0, Number(femaleCount || 0) || 0);
  const numericMale = Math.max(0, Number(maleCount || 0) || 0);
  const completenessHints = getAlbumFormCompletenessHints({
    place,
    beneficiariesCount: numericNew,
    returningParticipants: numericReturning,
    femaleCount: numericFemale,
    maleCount: numericMale,
    followUpStatus,
    outcomeObserved,
  });

  const demographicsSummary = formatEventDemographicsLabel(album);
  const eventSpend = Math.max(0, Number(album.amountSpentUsd ?? 0) || 0);

  const handleSaveInline = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalProject = program.trim();

    if (isAddingProject && newProjectName.trim()) {
      finalProject = newProjectName.trim();
      if (onQuickAddProject) {
        await onQuickAddProject(finalProject);
      }
    }

    const parsedBeneficiaries = Number(beneficiariesCount || 0);
    const parsedReturning = Number(returningParticipants || 0);
    const parsedFemale = Number(femaleCount || 0);
    const parsedMale = Number(maleCount || 0);
    const parsedChildren = Number(childrenCount || 0);
    const parsedYouth = Number(youthCount || 0);
    const parsedPwd = Number(pwdCount || 0);
    const parsedSpent = Number(amountSpentUsd || 0);
    const input: AlbumFormInput = {
      title: title.trim(),
      description: description.trim(),
      eventDate: eventDate.trim(),
      place: place.trim(),
      program: finalProject,
      beneficiariesCount: Number.isNaN(parsedBeneficiaries) ? -1 : parsedBeneficiaries,
      returningParticipants: Number.isNaN(parsedReturning) ? -1 : parsedReturning,
      femaleCount: Number.isNaN(parsedFemale) ? -1 : parsedFemale,
      maleCount: Number.isNaN(parsedMale) ? -1 : parsedMale,
      childrenCount: Number.isNaN(parsedChildren) ? -1 : parsedChildren,
      youthCount: Number.isNaN(parsedYouth) ? -1 : parsedYouth,
      pwdCount: Number.isNaN(parsedPwd) ? -1 : parsedPwd,
      amountSpentUsd: Number.isNaN(parsedSpent) ? -1 : parsedSpent,
      donorSource: donorSource.trim(),
      followUpStatus,
      outcomeObserved: outcomeObserved.trim(),
    };

    const validationErr = validateAlbumInput(input);
    if (validationErr) {
      setEditError(validationErr);
      return;
    }

    setEditError(null);
    setIsSaving(true);
    try {
      await onQuickSaveAlbum(input, album);
      setIsEditingInline(false);
      setIsAddingProject(false);
      setNewProjectName('');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to save changes.');
    } finally {
      setIsSaving(false);
    }
  };

  if (compact) {
    const leadPhoto = orderedPhotos[0];
    const leadSrc = leadPhoto?.localPreviewUrl || leadPhoto?.imageUrl || album.coverPhotoUrl || '';
    const leadAlt = leadPhoto?.caption || album.title;
    const statusLabel = normalizeFollowUpStatus(album.followUpStatus);
    const isProven = isProvenOutcomeStatus(album.followUpStatus);

    return (
      <article className="group/card glass-card card-lift rounded-xl overflow-hidden flex flex-col h-full animate-enter">
        <div
          className="accent-stripe-top w-full opacity-55 group-hover/card:opacity-100 transition-opacity duration-300"
          aria-hidden="true"
        />

        {/* Compact Single Thumbnail */}
        <button
          type="button"
          onClick={() => onOpenAlbumReport(album)}
          aria-label={`Open event album for ${album.title}`}
          className="relative block aspect-[16/10] w-full overflow-hidden bg-[var(--color-forest-soft)]/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
        >
          {leadSrc ? (
            <ResilientPhoto
              src={leadSrc}
              alt={leadAlt}
              driveFileId={leadPhoto?.driveFileId}
              accessToken={accessToken}
              fallbackTitle={leadPhoto?.fileName || album.title}
              className="absolute inset-0 w-full h-full object-cover object-center group-hover/card:scale-[1.04] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-3 text-center">
              <span className="text-[11px] text-[var(--color-slate-navy-muted)]">No photos yet</span>
            </div>
          )}
        </button>

        {/* Compact Details */}
        <div className="p-3 flex flex-col flex-1 gap-1.5">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#b83b4c] via-[#d99130] to-[#1b7a8c] dark:from-[#f48c94] dark:via-[#f0af4d] dark:to-[#45d0e6] bg-clip-text text-transparent truncate">
              {album.program}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold shrink-0 ${
                isProven ? 'text-emerald-800 dark:text-emerald-300' : 'text-amber-800 dark:text-amber-300'
              }`}
              title={statusLabel}
            >
              <span
                className={`w-1.5 h-1.5 rounded-xs ${isProven ? 'bg-emerald-500' : 'bg-amber-500'}`}
                aria-hidden="true"
              />
              <span>
                {statusLabel === 'Community Sustained'
                  ? 'Sustained'
                  : statusLabel === 'Verified Outcome'
                    ? 'Verified'
                    : statusLabel}
              </span>
            </span>
          </div>

          <h2 className="font-serif text-sm font-semibold text-[var(--color-slate-navy-ink)] leading-snug line-clamp-2">
            <button
              type="button"
              onClick={() => onOpenAlbumReport(album)}
              className="text-left hover:text-[var(--color-slate-navy)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)] rounded-xs"
            >
              {album.title}
            </button>
          </h2>

          <div className="text-[11px] text-[var(--color-slate-navy-muted)] space-y-0.5">
            <div className="flex items-center gap-1.5 tabular-nums truncate">
              <Calendar className="w-3 h-3 shrink-0 text-[var(--color-slate-navy)]/60" aria-hidden="true" />
              <span className="truncate">{formatReadableDate(album.eventDate)}</span>
              {(album.beneficiariesCount > 0 || (album.returningParticipants ?? 0) > 0) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[var(--color-slate-navy)] shrink-0">
                    {formatEventReachLabel(album)}
                  </span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3 h-3 shrink-0 text-[var(--color-slate-navy)]/60" aria-hidden="true" />
              <span className="truncate">{album.place}</span>
            </div>
            {(demographicsSummary || eventSpend > 0) && (
              <p className="text-[10px] text-[var(--color-slate-navy-muted)] truncate tabular-nums">
                {[demographicsSummary, eventSpend > 0 ? `Spent ${formatCurrencyUsd(eventSpend)}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}
          </div>

          {album.outcomeObserved?.trim() && (
            <p className="mt-0.5 pt-1.5 border-t border-[var(--color-ivory-border)] text-[11px] leading-snug text-[var(--color-slate-navy-ink)] line-clamp-2">
              {album.outcomeObserved}
            </p>
          )}
        </div>

        {/* Compact Footer */}
        <div className="mt-auto px-3 py-2 bg-white/55 dark:bg-[#0c1a2a]/60 backdrop-blur-md border-t border-white/75 dark:border-white/12 flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[var(--color-slate-navy-muted)] font-medium tabular-nums truncate">
            {orderedPhotos.length} {orderedPhotos.length === 1 ? 'photo' : 'photos'}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {onCopyAlbumLink && (
              <button
                type="button"
                onClick={() => {
                  void handleCopyLink();
                }}
                aria-label={`Copy direct link to ${album.title}`}
                title="Copy direct link to this album"
                className="inline-flex items-center gap-1 font-semibold text-[var(--color-teal-mist)] hover:text-[var(--color-slate-navy)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {linkCopied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span className="text-emerald-700 dark:text-emerald-300">Copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="w-3 h-3" aria-hidden="true" />
                    <span>Link</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenAlbumReport(album)}
              className="font-bold text-[var(--color-rose-tint)] hover:text-[var(--color-muted-crimson-dark)] hover:translate-x-0.5 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Album →
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group/card glass-card rounded-2xl overflow-hidden flex flex-col h-full animate-enter ${
        isEditingInline && !isViewOnly
          ? 'md:col-span-2 ring-2 ring-[var(--color-teal-mist)]/30 shadow-xl'
          : 'card-lift'
      }`}
    >
      <div
        className="accent-stripe-top w-full opacity-40 group-hover/card:opacity-100 transition-opacity duration-300"
        aria-hidden="true"
      />
      {/* Card Header (Read Mode or Inline Quick Edit Mode) */}
      <div className="p-4 sm:p-5 pb-3">
        {isEditingInline && !isViewOnly ? (
          <form onSubmit={handleSaveInline} className="glass-subcard space-y-3 rounded-xl p-4 shadow-sm animate-fade-in">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-rose-tint)]">
                Editing Event Album
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsEditingInline(false);
                  setEditError(null);
                  setIsAddingProject(false);
                }}
                aria-label={`Cancel editing ${album.title}`}
                className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] rounded cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {editError && (
              <div role="alert" className="p-2.5 text-xs text-red-800 dark:text-red-200 bg-red-50/90 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 rounded-lg">
                {editError}
              </div>
            )}

            <div>
              <label htmlFor={`inline-title-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                Event Title
              </label>
              <input
                id={`inline-title-${album.id}`}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={`inline-date-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Date
                </label>
                <input
                  id={`inline-date-${album.id}`}
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor={`inline-project-${album.id}`} className="text-xs font-semibold text-[var(--color-slate-navy)]">
                    Project
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAddingProject((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--color-muted-crimson)] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{isAddingProject ? 'Choose Existing' : 'New Project'}</span>
                  </button>
                </div>
                {isAddingProject ? (
                  <input
                    id={`inline-project-${album.id}`}
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Enter new project name..."
                    maxLength={120}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                  />
                ) : (
                  <select
                    id={`inline-project-${album.id}`}
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                  >
                    {availableProjects.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div>
              <label htmlFor={`inline-place-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                Place / Location (Point, Village, District, Province, Country)
              </label>
              <input
                id={`inline-place-${album.id}`}
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="e.g., Community Hall, Village 4, Bakong District, Siem Reap, Cambodia"
                maxLength={180}
                className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
              />
              <p className="mt-1 text-[10px] text-[var(--color-slate-navy-muted)]">
                Point / Village / District / Province / Country
              </p>
            </div>

            <div className="space-y-3 pt-2 border-t border-[var(--color-ivory-border)]">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={`inline-people-${album.id}`} className="text-xs font-semibold text-[var(--color-slate-navy)]">
                  Attendance &amp; Reach
                </label>
                <span className="text-[11px] font-medium text-[var(--color-slate-navy-muted)] tabular-nums">
                  Total: {(numericNew + numericReturning).toLocaleString()}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`inline-people-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                    New / Unique Reached
                  </label>
                  <input
                    id={`inline-people-${album.id}`}
                    type="number"
                    min={0}
                    value={beneficiariesCount}
                    onChange={(e) => setBeneficiariesCount(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl tabular-nums focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[var(--color-slate-navy-muted)]">First-time people (counts to target).</p>
                </div>
                <div>
                  <label htmlFor={`inline-returning-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                    Returning Participants
                  </label>
                  <input
                    id={`inline-returning-${album.id}`}
                    type="number"
                    min={0}
                    value={returningParticipants}
                    onChange={(e) => setReturningParticipants(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-sm rounded-xl tabular-nums focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[var(--color-slate-navy-muted)]">Repeat attendees (no double count).</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label htmlFor={`inline-female-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Female
                  </label>
                  <input
                    id={`inline-female-${album.id}`}
                    type="number"
                    min={0}
                    value={femaleCount}
                    onChange={(e) => setFemaleCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-1.5 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={`inline-male-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Male
                  </label>
                  <input
                    id={`inline-male-${album.id}`}
                    type="number"
                    min={0}
                    value={maleCount}
                    onChange={(e) => setMaleCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-1.5 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={`inline-children-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Children
                  </label>
                  <input
                    id={`inline-children-${album.id}`}
                    type="number"
                    min={0}
                    value={childrenCount}
                    onChange={(e) => setChildrenCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-1.5 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={`inline-youth-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Youth
                  </label>
                  <input
                    id={`inline-youth-${album.id}`}
                    type="number"
                    min={0}
                    value={youthCount}
                    onChange={(e) => setYouthCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-1.5 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor={`inline-pwd-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    PwD
                  </label>
                  <input
                    id={`inline-pwd-${album.id}`}
                    type="number"
                    min={0}
                    value={pwdCount}
                    onChange={(e) => setPwdCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-1.5 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`inline-spent-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Amount Spent (USD)
                  </label>
                  <input
                    id={`inline-spent-${album.id}`}
                    type="number"
                    min={0}
                    step="any"
                    value={amountSpentUsd}
                    onChange={(e) => setAmountSpentUsd(e.target.value)}
                    className="glass-input w-full px-3 py-1.5 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor={`inline-donor-${album.id}`} className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Donor / Grant Source
                  </label>
                  <input
                    id={`inline-donor-${album.id}`}
                    type="text"
                    value={donorSource}
                    onChange={(e) => setDonorSource(e.target.value)}
                    placeholder="Defaults to project donor"
                    maxLength={140}
                    className="glass-input w-full px-3 py-1.5 text-xs rounded-lg focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--color-ivory-border)]">
              <label htmlFor={`inline-desc-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                Field Report Description * (Event-Day Activity)
              </label>
              <textarea
                id={`inline-desc-${album.id}`}
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What your team delivered on event day..."
                maxLength={2500}
                className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2 border-t border-[var(--color-ivory-border)]">
              <div>
                <label htmlFor={`inline-followup-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Follow-Up Status
                </label>
                <select
                  id={`inline-followup-${album.id}`}
                  value={followUpStatus}
                  onChange={(e) => setFollowUpStatus(e.target.value as FollowUpStatus)}
                  className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                >
                  {FOLLOW_UP_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status} — {FOLLOW_UP_STATUS_GUIDE[status].timing}
                    </option>
                  ))}
                </select>
                <div className="mt-1.5 rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] px-3 py-2 text-[11px] space-y-0.5">
                  <p className="font-semibold text-[var(--color-slate-navy)]">{stageGuide.shortLabel}</p>
                  <p className="text-[var(--color-slate-navy-muted)]">{stageGuide.whenToUse}</p>
                  <p className="text-[var(--color-slate-navy)] font-medium">{stageGuide.whatToRecord}</p>
                </div>
              </div>
              <div>
                <label htmlFor={`inline-outcome-${album.id}`} className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Outcome / Change Observed{' '}
                  {stageGuide.requiresOutcomeNote
                    ? '(Required for this follow-up stage *)'
                    : '(Optional on event day)'}
                </label>
                <textarea
                  id={`inline-outcome-${album.id}`}
                  rows={2}
                  value={outcomeObserved}
                  onChange={(e) => setOutcomeObserved(e.target.value)}
                  required={stageGuide.requiresOutcomeNote}
                  placeholder={stageGuide.exampleNote}
                  maxLength={1500}
                  className="glass-input w-full px-3 py-2 text-sm rounded-xl focus:outline-none"
                />
              </div>

              {completenessHints.length > 0 && (
                <div
                  role="status"
                  className="rounded-lg border border-amber-200 dark:border-amber-500/40 bg-amber-50/85 dark:bg-amber-950/50 px-3 py-2 text-[11px] text-amber-900 dark:text-amber-200 space-y-0.5"
                >
                  <p className="font-semibold">Before saving, double-check:</p>
                  <ul className="list-disc pl-4 space-y-0.5">
                    {completenessHints.map((hint) => (
                      <li key={hint}>{hint}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setIsEditingInline(false);
                  setEditError(null);
                  setIsAddingProject(false);
                }}
                disabled={isSaving}
                className="btn-glass px-3.5 py-1.5 text-xs font-medium text-[var(--color-slate-navy)] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-gradient-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#b83b4c] via-[#d99130] to-[#1b7a8c] dark:from-[#f48c94] dark:via-[#f0af4d] dark:to-[#45d0e6] bg-clip-text text-transparent truncate">
                {album.program}
              </span>

              {!isViewOnly && (
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddPhotosToAlbum(album)}
                    aria-label={`Add photos to ${album.title}`}
                    className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-muted-crimson)] hover:bg-[var(--color-crimson-soft)] rounded-lg transition-colors cursor-pointer"
                  >
                    <ImagePlus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingInline(true)}
                    aria-label={`Edit ${album.title}`}
                    className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)] rounded-lg transition-colors cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteAlbum(album)}
                    aria-label={`Delete ${album.title}`}
                    className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <h2 className="mt-1.5 font-serif text-[17px] sm:text-lg font-semibold text-[var(--color-slate-navy-ink)] leading-snug">
              <button
                type="button"
                onClick={() => onOpenAlbumReport(album)}
                className="text-left hover:text-[var(--color-slate-navy)] transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)] rounded-xs cursor-pointer"
              >
                {album.title}
              </button>
            </h2>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-slate-navy-muted)] font-medium">
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-[var(--color-slate-navy)]/70 shrink-0" aria-hidden="true" />
                {formatReadableDate(album.eventDate)}
              </span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[var(--color-slate-navy)]/70 shrink-0" aria-hidden="true" />
                {album.place}
              </span>
              {(album.beneficiariesCount > 0 || (album.returningParticipants ?? 0) > 0) && (
                <span className="tabular-nums text-[var(--color-slate-navy)] font-semibold">
                  {formatEventReachLabel(album)}
                </span>
              )}
            </div>

            {(demographicsSummary || eventSpend > 0 || album.donorSource?.trim()) && (
              <p className="mt-1.5 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                {[
                  demographicsSummary ? `Disaggregation: ${demographicsSummary}` : '',
                  eventSpend > 0
                    ? `Spent ${formatCurrencyUsd(eventSpend)}${album.donorSource?.trim() ? ` (${album.donorSource.trim()})` : ''}`
                    : album.donorSource?.trim()
                      ? `Donor: ${album.donorSource.trim()}`
                      : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}

            <p className="mt-2.5 text-[13px] leading-relaxed text-[var(--color-slate-navy-muted)] line-clamp-3">
              {album.description}
            </p>

            {(album.outcomeObserved?.trim() ||
              normalizeFollowUpStatus(album.followUpStatus) !== 'Activity Completed') && (
              <div className="mt-2.5 rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-slate-navy)]">
                    Outcome / Change Observed
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${
                      isProvenOutcomeStatus(album.followUpStatus)
                        ? 'text-emerald-800 dark:text-emerald-300'
                        : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-xs ${
                        isProvenOutcomeStatus(album.followUpStatus)
                          ? 'bg-emerald-500'
                          : 'bg-amber-500'
                      }`}
                      aria-hidden="true"
                    />
                    {normalizeFollowUpStatus(album.followUpStatus)}
                  </span>
                </div>
                {album.outcomeObserved?.trim() && (
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-slate-navy-ink)] line-clamp-2">
                    {album.outcomeObserved}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Facebook-style Multi-Photo Album Grid (uniform 4:3 frame across 1..4+ photos) */}
      <div className="px-4 sm:px-5 pb-3">
        {photos.length === 0 && album.coverPhotoUrl ? (
          <button
            type="button"
            onClick={() => onOpenAlbumReport(album)}
            aria-label={`Open event report for ${album.title}`}
            className="group block w-full overflow-hidden rounded-lg bg-[var(--color-forest-soft)] focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
          >
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <ResilientPhoto
                src={album.coverPhotoUrl}
                alt={album.title}
                accessToken={accessToken}
                fallbackTitle={album.title}
                className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.04] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
              />
            </div>
          </button>
        ) : photos.length === 0 ? (
          <div className="glass-subcard aspect-[4/3] p-6 border border-dashed border-[var(--color-forest-border)] rounded-xl flex flex-col items-center justify-center text-center">
            <p className="text-xs sm:text-sm text-[var(--color-slate-navy-muted)]">No photos added to this event album yet.</p>
            {!isViewOnly && (
              <button
                type="button"
                onClick={() => onAddPhotosToAlbum(album)}
                className="btn-gradient-primary mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload Event Photos</span>
              </button>
            )}
          </div>
        ) : displayPhotos.length === 1 ? (
          <>
            <button
              type="button"
              onClick={() => onOpenPhoto(album, 0)}
              aria-label={`Open photo from ${album.title}: ${displayPhotos[0].caption || displayPhotos[0].fileName}`}
              className="group block w-full overflow-hidden rounded-xl bg-[var(--color-forest-soft)]/60 focus-visible:outline-2 focus-visible:outline-[var(--color-teal-mist)] cursor-pointer shadow-xs"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden">
                <ResilientPhoto
                  src={displayPhotos[0].localPreviewUrl || displayPhotos[0].imageUrl}
                  alt={displayPhotos[0].caption || album.title}
                  driveFileId={displayPhotos[0].driveFileId}
                  accessToken={accessToken}
                  fallbackTitle={displayPhotos[0].fileName}
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.045] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                />
              </div>
            </button>
            {displayPhotos[0].caption && (
              <p className="mt-2 text-xs font-serif italic text-[var(--color-slate-navy-muted)] line-clamp-1">
                {displayPhotos[0].caption}
              </p>
            )}
          </>
        ) : displayPhotos.length === 2 ? (
          <div className="aspect-[4/3] grid grid-cols-2 gap-1.5">
            {displayPhotos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => onOpenPhoto(album, idx)}
                aria-label={`Open photo ${idx + 1} of ${photos.length} in ${album.title}`}
                className="group relative h-full w-full overflow-hidden rounded-lg bg-[var(--color-forest-soft)] focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
              >
                <ResilientPhoto
                  src={photo.localPreviewUrl || photo.imageUrl}
                  alt={photo.caption || `${album.title} photo ${idx + 1}`}
                  driveFileId={photo.driveFileId}
                  accessToken={accessToken}
                  fallbackTitle={photo.fileName}
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-200"
                />
              </button>
            ))}
          </div>
        ) : displayPhotos.length === 3 ? (
          <div className="aspect-[4/3] grid grid-cols-2 grid-rows-2 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenPhoto(album, 0)}
              aria-label={`Open photo 1 of ${photos.length} in ${album.title}`}
              className="group relative col-span-2 h-full w-full overflow-hidden rounded-lg bg-[var(--color-forest-soft)] focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
            >
              <ResilientPhoto
                src={displayPhotos[0].localPreviewUrl || displayPhotos[0].imageUrl}
                alt={displayPhotos[0].caption || `${album.title} lead photo`}
                driveFileId={displayPhotos[0].driveFileId}
                accessToken={accessToken}
                fallbackTitle={displayPhotos[0].fileName}
                className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.015] transition-transform duration-200"
              />
            </button>
            {displayPhotos.slice(1).map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => onOpenPhoto(album, idx + 1)}
                aria-label={`Open photo ${idx + 2} of ${photos.length} in ${album.title}`}
                className="group relative h-full w-full overflow-hidden rounded-lg bg-[var(--color-forest-soft)] focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
              >
                <ResilientPhoto
                  src={photo.localPreviewUrl || photo.imageUrl}
                  alt={photo.caption || `${album.title} photo ${idx + 2}`}
                  driveFileId={photo.driveFileId}
                  accessToken={accessToken}
                  fallbackTitle={photo.fileName}
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-200"
                />
              </button>
            ))}
          </div>
        ) : (
          <div className="aspect-[4/3] grid grid-cols-2 grid-rows-2 gap-1.5">
            {displayPhotos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() =>
                  idx === 3 && extraCount > 0
                    ? onOpenAlbumReport(album)
                    : onOpenPhoto(album, idx)
                }
                aria-label={
                  idx === 3 && extraCount > 0
                    ? `Open full report for ${album.title} (${photos.length} photos)`
                    : `Open photo ${idx + 1} of ${photos.length} in ${album.title}`
                }
                className="group relative h-full w-full overflow-hidden rounded-lg bg-[var(--color-forest-soft)] focus-visible:outline-2 focus-visible:outline-[var(--color-muted-crimson)]"
              >
                <ResilientPhoto
                  src={photo.localPreviewUrl || photo.imageUrl}
                  alt={photo.caption || `${album.title} photo ${idx + 1}`}
                  driveFileId={photo.driveFileId}
                  accessToken={accessToken}
                  fallbackTitle={photo.fileName}
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-[1.02] transition-transform duration-200"
                />
                {idx === 3 && extraCount > 0 && (
                  <div className="absolute inset-0 bg-[var(--color-navy-solid)]/75 backdrop-blur-xs flex items-center justify-center">
                    <span className="text-xl font-semibold text-white tabular-nums">
                      +{extraCount} more
                    </span>
                  </div>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="mt-auto px-4 sm:px-5 py-3 bg-white/55 dark:bg-[#0c1a2a]/60 backdrop-blur-md border-t border-white/75 dark:border-white/12 flex items-center justify-between gap-3 text-xs text-[var(--color-slate-navy-muted)]">
        <div className="flex items-center gap-2.5 tabular-nums min-w-0">
          <span className="font-medium text-[var(--color-slate-navy)] truncate">
            {photos.length} {photos.length === 1 ? 'photo' : 'photos'} in album
          </span>
          {album.driveFolderId && (
            <>
              <span aria-hidden="true" className="text-[var(--color-amber-warm)]">·</span>
              <a
                href={`https://drive.google.com/drive/folders/${album.driveFolderId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--color-teal-mist)] hover:text-[var(--color-slate-navy)] hover:underline font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Drive Folder</span>
              </a>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onCopyAlbumLink && (
            <button
              type="button"
              onClick={() => {
                void handleCopyLink();
              }}
              aria-label={`Copy direct link to ${album.title}`}
              title="Copy direct link to this album"
              className="inline-flex items-center gap-1 font-semibold text-[var(--color-teal-mist)] hover:text-[var(--color-slate-navy)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {linkCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-700 dark:text-emerald-300">Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenAlbumReport(album)}
            className="font-bold text-[var(--color-rose-tint)] hover:text-[var(--color-muted-crimson-dark)] hover:translate-x-0.5 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Album →
          </button>
        </div>
      </div>
    </article>
  );
}
