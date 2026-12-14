import { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type { NgoProject, ProjectFormInput, ProjectStatus } from '../types';
import { validateProjectInput } from '../utils/reportLogic';

interface ProjectModalProps {
  isOpen: boolean;
  editingProject: NgoProject | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: ProjectFormInput, existingProject: NgoProject | null) => Promise<void>;
  onDelete?: (project: NgoProject) => void;
}

const STATUS_OPTIONS: ProjectStatus[] = ['Active', 'Planned', 'Completed'];

export function ProjectModal({
  isOpen,
  editingProject,
  isSaving,
  onClose,
  onSave,
  onDelete,
}: ProjectModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [lead, setLead] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Active');
  const [targetBeneficiaries, setTargetBeneficiaries] = useState('0');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setName(editingProject.name);
      setCode(editingProject.code);
      setLead(editingProject.lead);
      setLocation(editingProject.location);
      setStatus(editingProject.status);
      setTargetBeneficiaries(String(editingProject.targetBeneficiaries ?? 0));
      setDescription(editingProject.description);
    } else {
      setName('');
      setCode('');
      setLead('');
      setLocation('');
      setStatus('Active');
      setTargetBeneficiaries('0');
      setDescription('');
    }
    setError(null);
  }, [isOpen, editingProject]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = Number(targetBeneficiaries || 0);
    const input: ProjectFormInput = {
      name: name.trim(),
      code: code.trim(),
      lead: lead.trim(),
      location: location.trim(),
      status,
      targetBeneficiaries: Number.isNaN(parsedTarget) ? -1 : parsedTarget,
      description: description.trim(),
    };

    const validationError = validateProjectInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    try {
      await onSave(input, editingProject);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save project.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      className="no-print fixed inset-0 z-50 bg-[#0F2B44]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#C9D8E6] rounded-xl max-w-lg w-full shadow-xl overflow-hidden my-8">
        <div className="px-6 py-4 bg-[#163A59] text-white border-b border-[#0F2B44] flex items-center justify-between">
          <h2 id="project-modal-title" className="font-serif text-xl font-semibold text-white">
            {editingProject ? 'Edit Project' : 'Add New NGO Project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close project dialog"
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="project-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Name *
              </label>
              <input
                id="project-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Solar Micro-Grid Phase II"
                maxLength={120}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
              />
            </div>
            <div>
              <label htmlFor="project-code" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Code
              </label>
              <input
                id="project-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., SMG-26"
                maxLength={32}
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-lead" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Project Coordinator
              </label>
              <input
                id="project-lead"
                type="text"
                value={lead}
                onChange={(e) => setLead(e.target.value)}
                placeholder="e.g., Dara Sok"
                maxLength={120}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
              />
            </div>
            <div>
              <label htmlFor="project-location" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target Location / Region
              </label>
              <input
                id="project-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., East Basin Districts"
                maxLength={180}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-status" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Status
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-[#163A59]"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="project-target" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Target People Reached
              </label>
              <input
                id="project-target"
                type="number"
                min={0}
                value={targetBeneficiaries}
                onChange={(e) => setTargetBeneficiaries(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:border-[#163A59]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="project-description" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Project Summary
            </label>
            <textarea
              id="project-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, donor partner notes, and expected outcomes..."
              maxLength={1000}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
            />
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
            <div>
              {editingProject && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(editingProject);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 bg-red-50 rounded-lg hover:bg-red-100 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Delete Project</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-[#163A59] bg-[#E9F0F6] rounded-lg hover:bg-[#DCE7F2] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#964206] transition-colors disabled:opacity-50"
              >
                {isSaving ? 'Saving...' : editingProject ? 'Save Project' : 'Add Project'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
