import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import type { AlbumFormInput, EventAlbum, FollowUpStatus } from '../types';
import {
  FOLLOW_UP_STATUS_OPTIONS,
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
  const [followUpStatus, setFollowUpStatus] = useState<FollowUpStatus>('Activity Completed');
  const [outcomeObserved, setOutcomeObserved] = useState('');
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
      setFollowUpStatus('Activity Completed');
      setOutcomeObserved('');
    }
    setIsAddingProject(false);
    setNewProjectName('');
    setError(null);
  }, [isOpen, editingAlbum, projectNames]);

  if (!isOpen) return null;

  const availableOptions = Array.from(new Set([...options, program].filter(Boolean)));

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
    const input: AlbumFormInput = {
      title: title.trim(),
      description: description.trim(),
      eventDate: eventDate.trim(),
      place: place.trim(),
      program: finalProject,
      beneficiariesCount: Number.isNaN(parsedBeneficiaries) ? -1 : parsedBeneficiaries,
      returningParticipants: Number.isNaN(parsedReturning) ? -1 : parsedReturning,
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
      <div className="glass-modal-panel rounded-2xl max-w-xl w-full overflow-hidden my-8">
        <div className="px-6 py-4 bg-gradient-to-r from-[#1c3043] via-[#1f5d52] to-[#1b7a8c] text-white border-b border-white/15 flex items-center justify-between">
          <h2 id="event-modal-title" className="font-serif text-xl font-semibold text-white">
            {editingAlbum ? 'Edit Event Album' : 'Create New Event Album'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close event dialog"
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="event-title" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Event Title *
            </label>
            <input
              id="event-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Community Solar Water Tapstand Handover"
              maxLength={160}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="event-date" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Event Date *
              </label>
              <input
                id="event-date"
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="event-program" className="text-xs font-semibold text-slate-700">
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
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              ) : (
                <select
                  id="event-program"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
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
            <label htmlFor="event-place" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Place / Location * (Point, Village, District, Province, Country)
            </label>
            <input
              id="event-place"
              type="text"
              value={place}
              onChange={(e) => setPlace(e.target.value)}
              placeholder="e.g., Community Hall, Village 4, Kumi District, Eastern Province, Uganda"
              maxLength={180}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Enter details in order: Specific Point / Village / District / Province / Country.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="event-beneficiaries"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                New / Unique People Reached
              </label>
              <input
                id="event-beneficiaries"
                type="number"
                min={0}
                value={beneficiariesCount}
                onChange={(e) => setBeneficiariesCount(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:border-[var(--color-slate-navy)]"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Counts toward the project&apos;s target goal.
              </p>
            </div>

            <div>
              <label
                htmlFor="event-returning"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Returning Participants
              </label>
              <input
                id="event-returning"
                type="number"
                min={0}
                value={returningParticipants}
                onChange={(e) => setReturningParticipants(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:border-[var(--color-slate-navy)]"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Repeat attendees (recorded without inflating unique target).
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="event-description"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Field Report Description *
            </label>
            <textarea
              id="event-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize what the team delivered on site (trainings, installations, checkups, supplies)..."
              maxLength={2500}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>

          <div className="pt-2 border-t border-[var(--color-ivory-border)] space-y-3">
            <div>
              <label
                htmlFor="event-followup-status"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Follow-Up Status
              </label>
              <select
                id="event-followup-status"
                value={followUpStatus}
                onChange={(e) => setFollowUpStatus(e.target.value as FollowUpStatus)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
              >
                {FOLLOW_UP_STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Separates initial activity delivery from verified or sustained community results in Annual Summary reports.
              </p>
            </div>

            <div>
              <label
                htmlFor="event-outcome-observed"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Outcome / Change Observed (Optional — Update after follow-up)
              </label>
              <textarea
                id="event-outcome-observed"
                rows={3}
                value={outcomeObserved}
                onChange={(e) => setOutcomeObserved(e.target.value)}
                placeholder="e.g., 6 months later, 95% of households still use the water station daily and local technicians handle maintenance..."
                maxLength={1500}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[var(--color-ivory-border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="px-4 py-2 text-sm font-medium text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : editingAlbum ? 'Save Changes' : 'Create Event Album'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
