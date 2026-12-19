import { useEffect, useState } from 'react';
import { ArrowUpRight, Plus, Trash2, Users, X } from 'lucide-react';
import type {
  CommunityFocalPerson,
  FocalPersonStatus,
  NgoProject,
  ProjectFormInput,
  ProjectStatus,
  ProjectTeamMember,
} from '../types';
import { generateSafeId, validateProjectInput } from '../utils/reportLogic';

interface ProjectModalProps {
  isOpen: boolean;
  editingProject: NgoProject | null;
  prefillLead?: string;
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: ProjectFormInput, existingProject: NgoProject | null) => Promise<void>;
  onDelete?: (project: NgoProject) => void;
  onOpenCoordinatorHub?: (coordinatorName: string, project?: NgoProject | null) => void;
}

const STATUS_OPTIONS: ProjectStatus[] = ['Active', 'Planned', 'Completed'];
const FOCAL_STATUS_OPTIONS: FocalPersonStatus[] = [
  'Active Mentor',
  'In Training',
  'Handover Complete',
];

export function ProjectModal({
  isOpen,
  editingProject,
  prefillLead,
  isSaving,
  onClose,
  onSave,
  onDelete,
  onOpenCoordinatorHub,
}: ProjectModalProps) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [lead, setLead] = useState('');
  const [coordinatorRole, setCoordinatorRole] = useState('');
  const [coordinatorNote, setCoordinatorNote] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Active');
  const [targetBeneficiaries, setTargetBeneficiaries] = useState('0');
  const [description, setDescription] = useState('');
  const [focalRaisingApproach, setFocalRaisingApproach] = useState('');
  const [teamMembers, setTeamMembers] = useState<ProjectTeamMember[]>([]);
  const [communityFocalPeople, setCommunityFocalPeople] = useState<CommunityFocalPerson[]>([]);
  const [showTeamSection, setShowTeamSection] = useState(false);

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberArea, setNewMemberArea] = useState('');

  const [newFocalName, setNewFocalName] = useState('');
  const [newFocalRole, setNewFocalRole] = useState('');
  const [newFocalCommunity, setNewFocalCommunity] = useState('');
  const [newFocalFocus, setNewFocalFocus] = useState('');
  const [newFocalStatus, setNewFocalStatus] = useState<FocalPersonStatus>('Active Mentor');

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setName(editingProject.name);
      setCode(editingProject.code);
      setLead(editingProject.lead);
      setCoordinatorRole(editingProject.coordinatorRole ?? '');
      setCoordinatorNote(editingProject.coordinatorNote ?? '');
      setLocation(editingProject.location);
      setStatus(editingProject.status);
      setTargetBeneficiaries(String(editingProject.targetBeneficiaries ?? 0));
      setDescription(editingProject.description);
      setFocalRaisingApproach(editingProject.focalRaisingApproach ?? '');
      setTeamMembers(editingProject.teamMembers ?? []);
      setCommunityFocalPeople(editingProject.communityFocalPeople ?? []);
      setShowTeamSection(
        Boolean(
          (editingProject.teamMembers && editingProject.teamMembers.length > 0) ||
            (editingProject.communityFocalPeople &&
              editingProject.communityFocalPeople.length > 0) ||
            editingProject.focalRaisingApproach
        )
      );
    } else {
      setName('');
      setCode('');
      setLead(prefillLead ?? '');
      setCoordinatorRole('');
      setCoordinatorNote('');
      setLocation('');
      setStatus('Active');
      setTargetBeneficiaries('0');
      setDescription('');
      setFocalRaisingApproach('');
      setTeamMembers([]);
      setCommunityFocalPeople([]);
      setShowTeamSection(false);
    }
    setNewMemberName('');
    setNewMemberRole('');
    setNewMemberArea('');
    setNewFocalName('');
    setNewFocalRole('');
    setNewFocalCommunity('');
    setNewFocalFocus('');
    setNewFocalStatus('Active Mentor');
    setError(null);
  }, [isOpen, editingProject, prefillLead]);

  if (!isOpen) return null;

  const buildInputPayload = (): ProjectFormInput => {
    const parsedTarget = Number(targetBeneficiaries || 0);
    return {
      name: name.trim(),
      code: code.trim(),
      lead: lead.trim(),
      coordinatorRole: coordinatorRole.trim(),
      coordinatorNote: coordinatorNote.trim(),
      location: location.trim(),
      status,
      targetBeneficiaries: Number.isNaN(parsedTarget) ? -1 : parsedTarget,
      description: description.trim(),
      focalRaisingApproach: focalRaisingApproach.trim(),
      teamMembers: teamMembers.filter((m) => m.name.trim().length > 0),
      communityFocalPeople: communityFocalPeople.filter((f) => f.name.trim().length > 0),
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = buildInputPayload();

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

  const handleOpenHubClick = async () => {
    if (!onOpenCoordinatorHub) return;
    const coordName = lead.trim() || editingProject?.lead.trim() || '';
    if (editingProject && name.trim()) {
      const input = buildInputPayload();
      if (!validateProjectInput(input)) {
        try {
          await onSave(input, editingProject);
        } catch {
          // Proceed to hub even if offline
        }
      }
    }
    onClose();
    onOpenCoordinatorHub(coordName, editingProject);
  };

  const handleAddTeamMember = () => {
    if (!newMemberName.trim()) return;
    setTeamMembers((prev) => [
      ...prev,
      {
        id: generateSafeId('tm'),
        name: newMemberName.trim().slice(0, 120),
        role: newMemberRole.trim().slice(0, 120) || 'Field Team Member',
        area: newMemberArea.trim().slice(0, 160),
        focusNote: '',
      },
    ]);
    setNewMemberName('');
    setNewMemberRole('');
    setNewMemberArea('');
  };

  const handleAddFocalPerson = () => {
    if (!newFocalName.trim()) return;
    setCommunityFocalPeople((prev) => [
      ...prev,
      {
        id: generateSafeId('fp'),
        name: newFocalName.trim().slice(0, 120),
        role: newFocalRole.trim().slice(0, 120) || 'Community Focal Leader',
        community: newFocalCommunity.trim().slice(0, 180) || location.trim(),
        mentorshipFocus: newFocalFocus.trim().slice(0, 240),
        status: newFocalStatus,
      },
    ]);
    setNewFocalName('');
    setNewFocalRole('');
    setNewFocalCommunity('');
    setNewFocalFocus('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      className="no-print fixed inset-0 z-50 bg-[#0F2B44]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#C9D8E6] rounded-xl max-w-2xl w-full shadow-xl overflow-hidden my-8">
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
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
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="project-lead" className="block text-xs font-semibold text-slate-700">
                  Project Coordinator
                </label>
                {onOpenCoordinatorHub && (lead.trim() || editingProject) && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      void handleOpenHubClick();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] hover:text-[#964206] hover:underline whitespace-nowrap"
                  >
                    <span>Team &amp; Focal Hub</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
              <input
                id="project-lead"
                type="text"
                value={lead}
                onChange={(e) => setLead(e.target.value)}
                placeholder="e.g., Mr. Monyrath"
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
                placeholder="e.g., Rural communities, Cambodia"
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
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, donor partner notes, and expected outcomes..."
              maxLength={1000}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
            />
          </div>

          {/* Coordinator Team Members & Community Focal People Section */}
          <div className="border border-[#C9D8E6] rounded-xl bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowTeamSection((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#163A59] hover:text-[#B45309] transition-colors"
              >
                <Users className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
                <span>
                  Team Members ({teamMembers.length}) &amp; Community Focal People ({communityFocalPeople.length})
                </span>
                <span className="text-[11px] font-normal text-[#4B5E71]">
                  {showTeamSection ? '· Hide' : '· Expand'}
                </span>
              </button>

              {onOpenCoordinatorHub && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    void handleOpenHubClick();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#163A59] bg-white border border-[#C9D8E6] rounded-lg hover:bg-[#E9F0F6] transition-colors whitespace-nowrap"
                >
                  <span>Open Full Team Hub</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {showTeamSection && (
              <div className="space-y-4 pt-2 border-t border-[#DCE4EC]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="coord-role"
                      className="block text-[11px] font-semibold text-[#163A59] mb-1"
                    >
                      Coordinator Role / Title
                    </label>
                    <input
                      id="coord-role"
                      type="text"
                      value={coordinatorRole}
                      onChange={(e) => setCoordinatorRole(e.target.value)}
                      placeholder="e.g., Senior WASH Coordinator"
                      maxLength={120}
                      className="w-full px-3 py-2 text-xs border border-[#C9D8E6] rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="coord-note"
                      className="block text-[11px] font-semibold text-[#163A59] mb-1"
                    >
                      Coordinator Focus Note
                    </label>
                    <input
                      id="coord-note"
                      type="text"
                      value={coordinatorNote}
                      onChange={(e) => setCoordinatorNote(e.target.value)}
                      placeholder="How they lead partner outreach & teams"
                      maxLength={500}
                      className="w-full px-3 py-2 text-xs border border-[#C9D8E6] rounded-lg bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="focal-raising-approach"
                    className="block text-[11px] font-semibold text-[#163A59] mb-1"
                  >
                    How They Work to Raise Community Focal People
                  </label>
                  <textarea
                    id="focal-raising-approach"
                    rows={2}
                    value={focalRaisingApproach}
                    onChange={(e) => setFocalRaisingApproach(e.target.value)}
                    maxLength={1500}
                    placeholder="Describe how the coordinator & team select, train, and mentor local focal people in the community..."
                    className="w-full px-3 py-2 text-xs border border-[#C9D8E6] rounded-lg bg-white"
                  />
                </div>

                {/* Team Members Quick Editor */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#163A59]">Team Members</p>
                  {teamMembers.length > 0 && (
                    <div className="space-y-1.5">
                      {teamMembers.map((m) => (
                        <div
                          key={m.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-[#DCE4EC] rounded-lg text-xs"
                        >
                          <span className="truncate">
                            <strong className="text-[#122334]">{m.name}</strong>
                            {m.role ? ` · ${m.role}` : ''}
                            {m.area ? ` (${m.area})` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setTeamMembers((prev) => prev.filter((item) => item.id !== m.id))
                            }
                            aria-label={`Remove team member ${m.name}`}
                            className="p-1 text-[#4B5E71] hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-2">
                    <input
                      type="text"
                      value={newMemberName}
                      onChange={(e) => setNewMemberName(e.target.value)}
                      placeholder="Member name"
                      className="px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                    />
                    <input
                      type="text"
                      value={newMemberRole}
                      onChange={(e) => setNewMemberRole(e.target.value)}
                      placeholder="Role"
                      className="px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                    />
                    <input
                      type="text"
                      value={newMemberArea}
                      onChange={(e) => setNewMemberArea(e.target.value)}
                      placeholder="Area / District"
                      className="px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddTeamMember}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#163A59] bg-[#E9F0F6] rounded hover:bg-[#DCE7F2]"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add</span>
                    </button>
                  </div>
                </div>

                {/* Community Focal People Quick Editor */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[#8E3D05]">
                    Community Focal People Raised
                  </p>
                  {communityFocalPeople.length > 0 && (
                    <div className="space-y-1.5">
                      {communityFocalPeople.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-white border border-[#DCE4EC] rounded-lg text-xs"
                        >
                          <span className="truncate">
                            <strong className="text-[#122334]">{f.name}</strong>
                            {f.role ? ` · ${f.role}` : ''}
                            {f.community ? ` · ${f.community}` : ''} — {f.status}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCommunityFocalPeople((prev) =>
                                prev.filter((item) => item.id !== f.id)
                              )
                            }
                            aria-label={`Remove community focal leader ${f.name}`}
                            className="p-1 text-[#4B5E71] hover:text-red-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newFocalName}
                      onChange={(e) => setNewFocalName(e.target.value)}
                      placeholder="Focal person name"
                      className="px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                    />
                    <input
                      type="text"
                      value={newFocalRole}
                      onChange={(e) => setNewFocalRole(e.target.value)}
                      placeholder="Community role (e.g. Water Committee Chair)"
                      className="px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                    />
                    <input
                      type="text"
                      value={newFocalCommunity}
                      onChange={(e) => setNewFocalCommunity(e.target.value)}
                      placeholder="Village / Community site"
                      className="px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                    />
                    <div className="flex items-center gap-1.5">
                      <select
                        aria-label="Focal status"
                        value={newFocalStatus}
                        onChange={(e) => setNewFocalStatus(e.target.value as FocalPersonStatus)}
                        className="flex-1 px-2 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                      >
                        {FOCAL_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={handleAddFocalPerson}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#8E3D05] bg-[#FEF4E6] border border-[#F4CFA3] rounded hover:bg-[#FDE9CE]"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={newFocalFocus}
                    onChange={(e) => setNewFocalFocus(e.target.value)}
                    placeholder="Mentorship focus (optional — e.g. solar pump maintenance & hygiene outreach)"
                    className="w-full px-2.5 py-1.5 text-xs border border-[#C9D8E6] rounded bg-white"
                  />
                </div>
              </div>
            )}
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
