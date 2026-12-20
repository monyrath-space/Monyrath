import { useEffect, useMemo, useState } from 'react';
import { Check, Target, X } from 'lucide-react';
import type {
  AnnualProjectTarget,
  AnnualTargetFormInput,
  AnnualTargetStatus,
  NgoProject,
} from '../types';
import { isValidReportingYear } from '../utils/reportLogic';

interface AnnualTargetsModalProps {
  isOpen: boolean;
  projects: NgoProject[];
  annualTargets: AnnualProjectTarget[];
  initialYear: string;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: AnnualTargetFormInput) => Promise<void>;
}

type Draft = {
  target: string;
  status: AnnualTargetStatus;
  notes: string;
};

function draftFor(
  project: NgoProject,
  target: AnnualProjectTarget | undefined
): Draft {
  return {
    target: target ? String(target.targetBeneficiaries) : '',
    status: target?.status ?? 'Approved',
    notes: target?.notes ?? '',
  };
}

export function AnnualTargetsModal({
  isOpen,
  projects,
  annualTargets,
  initialYear,
  isSaving,
  onClose,
  onSave,
}: AnnualTargetsModalProps) {
  const defaultYear = isValidReportingYear(initialYear)
    ? initialYear
    : String(new Date().getFullYear());
  const [year, setYear] = useState(defaultYear);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [error, setError] = useState<string | null>(null);
  const [savingProjectId, setSavingProjectId] = useState<string | null>(null);

  const targetByProjectId = useMemo(() => {
    const lookup = new Map<string, AnnualProjectTarget>();
    for (const target of annualTargets) {
      if (target.reportingYear === year) lookup.set(target.projectId, target);
    }
    return lookup;
  }, [annualTargets, year]);

  useEffect(() => {
    if (!isOpen) return;
    const nextYear = isValidReportingYear(initialYear)
      ? initialYear
      : String(new Date().getFullYear());
    setYear(nextYear);
    setError(null);
  }, [isOpen, initialYear]);

  useEffect(() => {
    if (!isOpen) return;
    const next: Record<string, Draft> = {};
    for (const project of projects) {
      next[project.id] = draftFor(project, targetByProjectId.get(project.id));
    }
    setDrafts(next);
  }, [isOpen, projects, targetByProjectId]);

  if (!isOpen) return null;

  const saveProject = async (project: NgoProject) => {
    setError(null);
    if (!isValidReportingYear(year)) {
      setError('Enter a valid reporting year between 2000 and 2199.');
      return;
    }
    const draft = drafts[project.id] ?? draftFor(project, targetByProjectId.get(project.id));
    const target = Number(draft.target);
    if (!Number.isFinite(target) || target < 0 || !draft.target.trim()) {
      setError(`Enter the annual unique people target for ${project.name}.`);
      return;
    }
    setSavingProjectId(project.id);
    try {
      await onSave({
        projectId: project.id,
        reportingYear: year,
        targetBeneficiaries: Math.round(target),
        status: draft.status,
        notes: draft.notes.trim(),
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save this annual target.');
    } finally {
      setSavingProjectId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-end justify-center bg-[color:rgb(28_48_67_/_0.64)] p-0 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="annual-targets-title"
    >
      <section className="max-h-[94vh] w-full max-w-4xl overflow-y-auto rounded-t-2xl border border-[var(--color-ivory-border)] bg-[var(--color-warm-ivory)] shadow-2xl sm:rounded-2xl">
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[var(--color-ivory-border)] bg-[var(--color-paper)] px-5 py-4 sm:px-7">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-[var(--color-muted-crimson)]">
              <Target className="h-4 w-4" aria-hidden="true" /> Annual planning
            </p>
            <h2 id="annual-targets-title" className="mt-1 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">
              Project annual targets
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
              Set the planned <strong>new / unique people reached</strong> for each project and year. Returning participants are never included in this target.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close annual targets"
            className="rounded-lg p-2 text-[var(--color-slate-navy-muted)] hover:bg-[var(--color-forest-soft)] hover:text-[var(--color-slate-navy)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="space-y-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] p-4">
            <div>
              <label htmlFor="annual-target-year" className="block text-xs font-semibold text-[var(--color-slate-navy)]">
                Reporting year / ឆ្នាំរបាយការណ៍
              </label>
              <input
                id="annual-target-year"
                type="number"
                min="2000"
                max="2199"
                value={year}
                onChange={(event) => setYear(event.target.value.slice(0, 4))}
                className="mt-1.5 w-36 rounded-lg border border-[var(--color-forest-border)] bg-white px-3 py-2 text-sm font-semibold tabular-nums text-[var(--color-slate-navy)] outline-none focus:border-[var(--color-forest-green)] focus:ring-2 focus:ring-[color:rgb(45_106_79_/_0.16)]"
              />
            </div>
            <p className="max-w-lg text-xs leading-relaxed text-[var(--color-slate-navy-muted)]">
              A target saved here replaces the older project default only for {year || 'this year'}. Past-year reports remain unchanged.
            </p>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)] px-4 py-3 text-sm text-[var(--color-muted-crimson-dark)]">
              {error}
            </p>
          )}

          <div className="space-y-3">
            {projects.map((project) => {
              const current = targetByProjectId.get(project.id);
              const draft = drafts[project.id] ?? draftFor(project, current);
              const isSavingThis = isSaving || savingProjectId === project.id;
              return (
                <article key={project.id} className="rounded-xl border border-[var(--color-ivory-border)] bg-white p-4 sm:p-5">
                  <div className="grid gap-4 lg:grid-cols-[minmax(180px,0.8fr)_minmax(130px,0.35fr)_minmax(160px,0.36fr)_minmax(0,1fr)_auto] lg:items-end">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--color-muted-crimson)]">{project.code || project.status}</p>
                      <h3 className="mt-1 font-serif text-lg font-semibold text-[var(--color-slate-navy)]">{project.name}</h3>
                      <p className="mt-1 text-xs text-[var(--color-slate-navy-muted)]">
                        {current ? `${year} ${current.status.toLowerCase()} target` : project.targetBeneficiaries > 0 ? `Legacy fallback: ${project.targetBeneficiaries.toLocaleString()}` : 'No target set yet'}
                      </p>
                    </div>
                    <label className="block text-xs font-semibold text-[var(--color-slate-navy)]">
                      Unique people target
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={draft.target}
                        onChange={(event) =>
                          setDrafts((currentDrafts) => ({
                            ...currentDrafts,
                            [project.id]: { ...draft, target: event.target.value },
                          }))
                        }
                        placeholder="e.g. 1200"
                        className="mt-1.5 w-full rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-paper)] px-3 py-2 text-sm tabular-nums text-[var(--color-slate-navy)] outline-none focus:border-[var(--color-forest-green)]"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-[var(--color-slate-navy)]">
                      Status
                      <select
                        value={draft.status}
                        onChange={(event) =>
                          setDrafts((currentDrafts) => ({
                            ...currentDrafts,
                            [project.id]: { ...draft, status: event.target.value as AnnualTargetStatus },
                          }))
                        }
                        className="mt-1.5 w-full rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-slate-navy)] outline-none focus:border-[var(--color-forest-green)]"
                      >
                        <option value="Approved">Approved</option>
                        <option value="Draft">Draft</option>
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-[var(--color-slate-navy)]">
                      Revision note (optional)
                      <input
                        type="text"
                        maxLength={600}
                        value={draft.notes}
                        onChange={(event) =>
                          setDrafts((currentDrafts) => ({
                            ...currentDrafts,
                            [project.id]: { ...draft, notes: event.target.value },
                          }))
                        }
                        placeholder="Why this year's target changed"
                        className="mt-1.5 w-full rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-slate-navy)] outline-none focus:border-[var(--color-forest-green)]"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={isSavingThis}
                      onClick={() => void saveProject(project)}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--color-muted-crimson)] px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-muted-crimson-dark)] disabled:cursor-wait disabled:opacity-60"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      {isSavingThis ? 'Saving…' : current ? 'Update' : 'Set target'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <p className="rounded-lg border border-dashed border-[var(--color-ivory-border)] bg-[var(--color-paper)] px-4 py-3 text-xs leading-relaxed text-[var(--color-slate-navy-muted)]">
            For safety, this screen revises a target but does not delete historical target rows. The same records synchronize to the <strong>Annual_Targets</strong> Google Sheet tab for AppSheet.
          </p>
        </div>
      </section>
    </div>
  );
}
