import { useEffect, useState } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import type { AlbumFormInput, EventAlbum, FollowUpStatus } from '../types';
import {
  FOLLOW_UP_STATUS_GUIDE,
  FOLLOW_UP_STATUS_OPTIONS,
  getAlbumFormCompletenessHints,
  normalizeFollowUpStatus,
  PROGRAM_OPTIONS,
  validateAlbumInput,
} from '../utils/reportLogic';

interface EventAlbumModalProps {
  isOpen: boolean;
  editingAlbum: EventAlbum | null;
  projectNames: string[];
  isSaving: boolean;
  onClose: () => void;
  onQuickAddProject?: (name: string) => Promise<void>;
  onSave: (input: AlbumFormInput, existingAlbum: EventAlbum | null) => Promise<void>;
}

export function EventAlbumModal({
  isOpen,
  editingAlbum,
  projectNames,
  isSaving,
  onClose,
  onQuickAddProject,
  onSave,
}: EventAlbumModalProps) {
  const options = projectNames.length > 0 ? projectNames : [...PROGRAM_OPTIONS];

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('2026-10-01');
  const [place, setPlace] = useState('');
  const [program, setProgram] = useState<string>(options[0]);
  const [isAddingProject, setIsAddingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [beneficiariesCount, setBeneficiariesCount] = useState('0');
  const [returningParticipants, setReturningParticipants] = useState('0');
  const [femaleCount, setFemaleCount] = useState('0');
  const [maleCount, setMaleCount] = useState('0');
  const [childrenCount, setChildrenCount] = useState('0');
  const [youthCount, setYouthCount] = useState('0');
  const [pwdCount, setPwdCount] = useState('0');
  const [amountSpentUsd, setAmountSpentUsd] = useState('0');
  const [donorSource, setDonorSource] = useState('');
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>('Activity Completed');
  const [outcomeObserved, setOutcomeObserved] = useState('');
  const [showAllStages, setShowAllStages] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const defaultProj = projectNames[0] || PROGRAM_OPTIONS[0];
    if (editingAlbum) {
      setTitle(editingAlbum.title);
      setDescription(editingAlbum.description);
      setEventDate(editingAlbum.eventDate);
      setPlace(editingAlbum.place);
      setProgram(editingAlbum.program);
      setBeneficiariesCount(String(editingAlbum.beneficiariesCount ?? 0));
      setReturningParticipants(String(editingAlbum.returningParticipants ?? 0));
      setFemaleCount(String(editingAlbum.femaleCount ?? 0));
      setMaleCount(String(editingAlbum.maleCount ?? 0));
      setChildrenCount(String(editingAlbum.childrenCount ?? 0));
      setYouthCount(String(editingAlbum.youthCount ?? 0));
      setPwdCount(String(editingAlbum.pwdCount ?? 0));
      setAmountSpentUsd(String(editingAlbum.amountSpentUsd ?? 0));
      setDonorSource(editingAlbum.donorSource ?? '');
      setFollowUpStatus(normalizeFollowUpStatus(editingAlbum.followUpStatus));
      setOutcomeObserved(editingAlbum.outcomeObserved ?? '');
    } else {
      setTitle('');
      setDescription('');
      setEventDate(new Date().toISOString().slice(0, 10));
      setPlace('');
      setProgram(defaultProj);
      setBeneficiariesCount('0');
      setReturningParticipants('0');
      setFemaleCount('0');
      setMaleCount('0');
      setChildrenCount('0');
      setYouthCount('0');
      setPwdCount('0');
      setAmountSpentUsd('0');
      setDonorSource('');
      setFollowUpStatus('Activity Completed');
      setOutcomeObserved('');
    }
    setIsAddingProject(false);
    setNewProjectName('');
    setShowAllStages(false);
    setError(null);
  }, [isOpen, editingAlbum, projectNames]);

  if (!isOpen) return null;

  const availableOptions = Array.from(new Set([...options, program].filter(Boolean)));
  const stageGuide = FOLLOW_UP_STATUS_GUIDE[followUpStatus];
  const numericNew = Math.max(0, Number(beneficiariesCount || 0) || 0);
  const numericReturning = Math.max(0, Number(returningParticipants || 0) || 0);
  const numericFemale = Math.max(0, Number(femaleCount || 0) || 0);
  const numericMale = Math.max(0, Number(maleCount || 0) || 0);
  const totalAttendance = numericNew + numericReturning;
  const completenessHints = getAlbumFormCompletenessHints({
    place,
    beneficiariesCount: numericNew,
    returningParticipants: numericReturning,
    femaleCount: numericFemale,
    maleCount: numericMale,
    followUpStatus,
    outcomeObserved,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalProject = program.trim();
    if (isAddingProject) {
      if (!newProjectName.trim()) {
        setError('Please enter a name for the new project.');
        return;
      }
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

    const validationError = validateAlbumInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    try {
      await onSave(input, editingAlbum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event album.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
      className="no-print fixed inset-0 z-50 glass-modal-backdrop flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="glass-modal-panel rounded-2xl max-w-2xl w-full overflow-hidden my-6 flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-gradient-to-r from-[#1c3043] via-[#1f5d52] to-[#1b7a8c] text-white border-b border-white/15 flex items-center justify-between shrink-0">
          <div>
            <h2 id="event-modal-title" className="font-serif text-xl font-semibold text-white">
              {editingAlbum ? 'Edit Event Album' : 'Create New Event Album'}
            </h2>
            <p className="mt-0.5 text-xs text-white/80">
              Follow Steps 1–3 on event day, then update Step 4 after your follow-up visit.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto">
          {error && (
            <div
              role="alert"
              className="p-3 text-sm text-red-800 dark:text-red-200 bg-red-50/90 dark:bg-red-950/50 border border-red-200 dark:border-red-400/30 rounded-xl"
            >
              {error}
            </div>
          )}

          {/* Step 1: Event Basics & Location */}
          <section className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                01. Event Basics &amp; Location
              </h3>
              <span className="text-xs text-[var(--color-slate-navy-muted)]">Required on event day</span>
            </div>

            <div>
              <label htmlFor="event-title" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Event Title *
              </label>
              <input
                id="event-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Community Solar Water Tapstand Handover"
                maxLength={160}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="event-date" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                  Event Date *
                </label>
                <input
                  id="event-date"
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="event-program" className="text-xs font-semibold text-[var(--color-slate-navy)]">
                    Project *
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAddingProject((v) => !v)}
                    className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>{isAddingProject ? 'Choose Existing' : 'New Project'}</span>
                  </button>
                </div>
                {isAddingProject ? (
                  <input
                    id="event-program"
                    type="text"
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                    placeholder="Enter new project name..."
                    maxLength={120}
                    className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
                  />
                ) : (
                  <select
                    id="event-program"
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
                  >
                    {availableOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="event-place" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Place / Location * (Point, Village, District, Province, Country)
              </label>
              <input
                id="event-place"
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                aria-describedby="event-place-hint"
                placeholder="e.g., Community Hall, Village 4, Bakong District, Siem Reap, Cambodia"
                maxLength={180}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
              <p id="event-place-hint" className="mt-1 text-xs text-[var(--color-slate-navy-muted)]">
                Separate from smallest to largest with commas: Site / Village / District / Province / Country.
              </p>
            </div>
          </section>

          {/* Step 2: Attendance & Reach */}
          <section className="pt-5 border-t border-[var(--color-ivory-border)] space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                02. Attendance &amp; Reach
              </h3>
              <span className="text-xs font-medium text-[var(--color-slate-navy)] tabular-nums">
                Total attendance: {totalAttendance.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="event-beneficiaries"
                  className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
                >
                  New / Unique People Reached
                </label>
                <input
                  id="event-beneficiaries"
                  type="number"
                  min={0}
                  value={beneficiariesCount}
                  onChange={(e) => setBeneficiariesCount(e.target.value)}
                  aria-describedby="event-beneficiaries-hint"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl tabular-nums focus:outline-none"
                />
                <p id="event-beneficiaries-hint" className="mt-1 text-xs text-[var(--color-slate-navy-muted)]">
                  First-time participants reached by this project (counts toward annual target).
                </p>
              </div>

              <div>
                <label
                  htmlFor="event-returning"
                  className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
                >
                  Returning Participants
                </label>
                <input
                  id="event-returning"
                  type="number"
                  min={0}
                  value={returningParticipants}
                  onChange={(e) => setReturningParticipants(e.target.value)}
                  aria-describedby="event-returning-hint"
                  className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl tabular-nums focus:outline-none"
                />
                <p id="event-returning-hint" className="mt-1 text-xs text-[var(--color-slate-navy-muted)]">
                  People joining again from earlier events (set New = 0 for a follow-up visit with no new attendees).
                </p>
              </div>
            </div>

            <div className="glass-subcard rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--color-slate-navy)]">
                  Gender, Age &amp; Inclusion Breakdown (Optional)
                </span>
                <span className="text-[11px] text-[var(--color-slate-navy-muted)]">
                  Children, Youth &amp; PwD can overlap with Female / Male
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div>
                  <label htmlFor="event-female" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Female
                  </label>
                  <input
                    id="event-female"
                    type="number"
                    min={0}
                    value={femaleCount}
                    onChange={(e) => setFemaleCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-2 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="event-male" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Male
                  </label>
                  <input
                    id="event-male"
                    type="number"
                    min={0}
                    value={maleCount}
                    onChange={(e) => setMaleCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-2 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="event-children" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Children (&lt;15)
                  </label>
                  <input
                    id="event-children"
                    type="number"
                    min={0}
                    value={childrenCount}
                    onChange={(e) => setChildrenCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-2 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="event-youth" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    Youth (15–24)
                  </label>
                  <input
                    id="event-youth"
                    type="number"
                    min={0}
                    value={youthCount}
                    onChange={(e) => setYouthCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-2 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label htmlFor="event-pwd" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                    PwD
                  </label>
                  <input
                    id="event-pwd"
                    type="number"
                    min={0}
                    value={pwdCount}
                    onChange={(e) => setPwdCount(e.target.value)}
                    className="glass-input w-full px-2.5 py-2 text-xs rounded-lg tabular-nums focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="event-spent" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Amount Spent (USD, Optional)
                </label>
                <input
                  id="event-spent"
                  type="number"
                  min={0}
                  step="any"
                  value={amountSpentUsd}
                  onChange={(e) => setAmountSpentUsd(e.target.value)}
                  className="glass-input w-full px-3.5 py-2 text-sm rounded-xl tabular-nums focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="event-donor" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                  Donor / Grant Source (Optional)
                </label>
                <input
                  id="event-donor"
                  type="text"
                  value={donorSource}
                  onChange={(e) => setDonorSource(e.target.value)}
                  placeholder="Defaults to project donor if blank"
                  maxLength={140}
                  className="glass-input w-full px-3.5 py-2 text-sm rounded-xl focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Step 3: Event-Day Activity Summary */}
          <section className="pt-5 border-t border-[var(--color-ivory-border)] space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                03. Event-Day Activity Summary
              </h3>
              <span className="text-xs text-[var(--color-slate-navy-muted)]">What happened on site</span>
            </div>

            <div>
              <label
                htmlFor="event-description"
                className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
              >
                Field Report Description *
              </label>
              <textarea
                id="event-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                aria-describedby="event-description-hint"
                placeholder="Summarize what your team delivered today (trainings, installations, checkups, supplies)..."
                maxLength={2500}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
              <p id="event-description-hint" className="mt-1 text-xs text-[var(--color-slate-navy-muted)]">
                Record the activity delivered on event day—even if long-term impact will be checked later.
              </p>
            </div>
          </section>

          {/* Step 4: Follow-Up Stage & Impact Result */}
          <section className="pt-5 border-t border-[var(--color-ivory-border)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                04. Follow-Up Stage &amp; Impact Result
              </h3>
              <button
                type="button"
                aria-expanded={showAllStages}
                onClick={() => setShowAllStages((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] transition-colors"
              >
                <span>{showAllStages ? 'Hide 4-stage guide' : 'Compare all 4 stages'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${showAllStages ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {showAllStages && (
              <div className="glass-subcard rounded-xl p-3.5 space-y-2.5 text-xs">
                <p className="font-semibold text-[var(--color-slate-navy-ink)]">
                  How each stage separates work completed from proven results:
                </p>
                <ol className="space-y-2">
                  {FOLLOW_UP_STATUS_OPTIONS.map((status) => {
                    const guide = FOLLOW_UP_STATUS_GUIDE[status];
                    const isCurrent = status === followUpStatus;
                    return (
                      <li
                        key={status}
                        className={`flex flex-col gap-0.5 rounded-xl px-3 py-2 border transition-colors ${
                          isCurrent
                            ? 'glass-tint-emerald border-[var(--color-forest-border)] text-[var(--color-slate-navy-ink)]'
                            : 'bg-white/55 dark:bg-white/5 border-[var(--color-ivory-border)] text-[var(--color-slate-navy-muted)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                            {guide.stageNumber}. {status}
                          </span>
                          <span className="text-[11px] text-[var(--color-slate-navy-muted)]">{guide.timing}</span>
                        </div>
                        <p className="leading-relaxed">{guide.whenToUse}</p>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            <div>
              <label
                htmlFor="event-followup-status"
                className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5"
              >
                Follow-Up Status
              </label>
              <select
                id="event-followup-status"
                value={followUpStatus}
                onChange={(e) => setFollowUpStatus(e.target.value as FollowUpStatus)}
                aria-describedby="event-followup-guide"
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              >
                {FOLLOW_UP_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status} — {FOLLOW_UP_STATUS_GUIDE[status].timing}
                  </option>
                ))}
              </select>

              <div
                id="event-followup-guide"
                className="mt-2 glass-subcard rounded-xl px-3.5 py-2.5 text-xs space-y-1"
              >
                <p className="font-semibold text-[var(--color-slate-navy-ink)]">
                  {stageGuide.shortLabel} ({stageGuide.timing})
                </p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">{stageGuide.whenToUse}</p>
                <p className="text-[var(--color-slate-navy)] font-medium leading-relaxed">
                  {stageGuide.whatToRecord}
                </p>
              </div>
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                <label
                  htmlFor="event-outcome-observed"
                  className="block text-xs font-semibold text-[var(--color-slate-navy)]"
                >
                  Outcome / Change Observed{' '}
                  {stageGuide.requiresOutcomeNote
                    ? '(Required for this follow-up stage *)'
                    : '(Optional on event day)'}
                </label>
                <span className="text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                  {outcomeObserved.trim().length} / 1,500
                </span>
              </div>
              <textarea
                id="event-outcome-observed"
                rows={3}
                value={outcomeObserved}
                onChange={(e) => setOutcomeObserved(e.target.value)}
                required={stageGuide.requiresOutcomeNote}
                placeholder={stageGuide.exampleNote}
                maxLength={1500}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
            </div>

            {completenessHints.length > 0 && (
              <div
                role="status"
                className="rounded-xl border border-amber-200 dark:border-amber-400/30 bg-amber-50/85 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-1"
              >
                <p className="font-semibold">Before saving, double-check:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  {completenessHints.map((hint) => (
                    <li key={hint}>{hint}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-[var(--color-ivory-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="btn-glass px-4 py-2 text-sm font-medium text-[var(--color-slate-navy)] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="btn-gradient-primary px-5 py-2 text-sm font-semibold text-white rounded-xl disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : editingAlbum ? 'Save Changes' : 'Create Event Album'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

