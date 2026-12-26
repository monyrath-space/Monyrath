import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowUpRight, CheckCircle2, Pencil, Plus, Trash2, Users, X } from 'lucide-react';
import type {
  CommunityFocalPerson,
  FocalPersonStatus,
  NgoProject,
  ProjectFormInput,
  ProjectStatus,
  ProjectTeamMember,
} from '../types';
import { formatCurrencyUsd, generateSafeId, validateProjectInput } from '../utils/reportLogic';
import { ProfileAvatar, ProfilePhotoPicker } from './ProfileAvatar';

interface ProjectModalProps {
  isOpen: boolean;
  editingProject: NgoProject | null;
  prefillLead?: string;
  isSaving: boolean;
  accessToken?: string | null;
  onUploadProfilePhoto?: (file: File) => Promise<string>;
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
  accessToken = null,
  onUploadProfilePhoto,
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
  const [coordinatorPhotoUrl, setCoordinatorPhotoUrl] = useState('');
  const [location, setLocation] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('Active');
  const [targetBeneficiaries, setTargetBeneficiaries] = useState('0');
  const [plannedBudgetUsd, setPlannedBudgetUsd] = useState('0');
  const [securedFundingUsd, setSecuredFundingUsd] = useState('0');
  const [donorName, setDonorName] = useState('');
  const [description, setDescription] = useState('');
  const [focalRaisingApproach, setFocalRaisingApproach] = useState('');
  const [teamMembers, setTeamMembers] = useState<ProjectTeamMember[]>([]);
  const [communityFocalPeople, setCommunityFocalPeople] = useState<CommunityFocalPerson[]>([]);
  const [showTeamSection, setShowTeamSection] = useState(false);

  const [newMemberName, setNewMemberName] = useState('');
  const [newMemberRole, setNewMemberRole] = useState('');
  const [newMemberArea, setNewMemberArea] = useState('');
  const [newMemberFocus, setNewMemberFocus] = useState('');
  const [newMemberPhotoUrl, setNewMemberPhotoUrl] = useState('');

  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);
  const [editMemberDraft, setEditMemberDraft] = useState<ProjectTeamMember | null>(null);

  const [newFocalName, setNewFocalName] = useState('');
  const [newFocalRole, setNewFocalRole] = useState('');
  const [newFocalCommunity, setNewFocalCommunity] = useState('');
  const [newFocalFocus, setNewFocalFocus] = useState('');
  const [newFocalStatus, setNewFocalStatus] = useState<FocalPersonStatus>('Active Mentor');
  const [newFocalPhotoUrl, setNewFocalPhotoUrl] = useState('');

  const [editingFocalId, setEditingFocalId] = useState<string | null>(null);
  const [editFocalDraft, setEditFocalDraft] = useState<CommunityFocalPerson | null>(null);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingProject) {
      setName(editingProject.name);
      setCode(editingProject.code);
      setLead(editingProject.lead);
      setCoordinatorRole(editingProject.coordinatorRole ?? '');
      setCoordinatorNote(editingProject.coordinatorNote ?? '');
      setCoordinatorPhotoUrl(editingProject.coordinatorPhotoUrl ?? '');
      setLocation(editingProject.location);
      setStatus(editingProject.status);
      setTargetBeneficiaries(String(editingProject.targetBeneficiaries ?? 0));
      setPlannedBudgetUsd(String(editingProject.plannedBudgetUsd ?? 0));
      setSecuredFundingUsd(String(editingProject.securedFundingUsd ?? 0));
      setDonorName(editingProject.donorName ?? '');
      setDescription(editingProject.description);
      setFocalRaisingApproach(editingProject.focalRaisingApproach ?? '');
      setTeamMembers(editingProject.teamMembers ?? []);
      setCommunityFocalPeople(editingProject.communityFocalPeople ?? []);
      setShowTeamSection(
        Boolean(
          editingProject.coordinatorPhotoUrl ||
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
      setCoordinatorPhotoUrl('');
      setLocation('');
      setStatus('Active');
      setTargetBeneficiaries('0');
      setPlannedBudgetUsd('0');
      setSecuredFundingUsd('0');
      setDonorName('');
      setDescription('');
      setFocalRaisingApproach('');
      setTeamMembers([]);
      setCommunityFocalPeople([]);
      setShowTeamSection(false);
    }
    setNewMemberName('');
    setNewMemberRole('');
    setNewMemberArea('');
    setNewMemberFocus('');
    setNewMemberPhotoUrl('');
    setEditingMemberId(null);
    setEditMemberDraft(null);
    setNewFocalName('');
    setNewFocalRole('');
    setNewFocalCommunity('');
    setNewFocalFocus('');
    setNewFocalStatus('Active Mentor');
    setNewFocalPhotoUrl('');
    setEditingFocalId(null);
    setEditFocalDraft(null);
    setError(null);
  }, [isOpen, editingProject, prefillLead]);

  if (!isOpen) return null;

  const buildInputPayload = (): ProjectFormInput => {
    const parsedTarget = Number(targetBeneficiaries || 0);
    const parsedPlanned = Number(plannedBudgetUsd || 0);
    const parsedSecured = Number(securedFundingUsd || 0);
    return {
      name: name.trim(),
      code: code.trim(),
      lead: lead.trim(),
      coordinatorRole: coordinatorRole.trim(),
      coordinatorNote: coordinatorNote.trim(),
      coordinatorPhotoUrl: coordinatorPhotoUrl.trim(),
      location: location.trim(),
      status,
      targetBeneficiaries: Number.isNaN(parsedTarget) ? -1 : parsedTarget,
      plannedBudgetUsd: Number.isNaN(parsedPlanned) ? -1 : parsedPlanned,
      securedFundingUsd: Number.isNaN(parsedSecured) ? -1 : parsedSecured,
      donorName: donorName.trim(),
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
        focusNote: newMemberFocus.trim().slice(0, 240),
        photoUrl: newMemberPhotoUrl.trim(),
      },
    ]);
    setNewMemberName('');
    setNewMemberRole('');
    setNewMemberArea('');
    setNewMemberFocus('');
    setNewMemberPhotoUrl('');
  };

  const handleSaveEditedMember = () => {
    if (!editingMemberId || !editMemberDraft || !editMemberDraft.name.trim()) return;
    setTeamMembers((prev) =>
      prev.map((m) =>
        m.id === editingMemberId
          ? {
              ...editMemberDraft,
              name: editMemberDraft.name.trim().slice(0, 120),
              role: editMemberDraft.role.trim().slice(0, 120) || 'Field Team Member',
              area: editMemberDraft.area.trim().slice(0, 160),
              focusNote: (editMemberDraft.focusNote ?? '').trim().slice(0, 240),
              photoUrl: (editMemberDraft.photoUrl ?? '').trim(),
            }
          : m
      )
    );
    setEditingMemberId(null);
    setEditMemberDraft(null);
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
        photoUrl: newFocalPhotoUrl.trim(),
      },
    ]);
    setNewFocalName('');
    setNewFocalRole('');
    setNewFocalCommunity('');
    setNewFocalFocus('');
    setNewFocalPhotoUrl('');
  };

  const handleSaveEditedFocal = () => {
    if (!editingFocalId || !editFocalDraft || !editFocalDraft.name.trim()) return;
    setCommunityFocalPeople((prev) =>
      prev.map((f) =>
        f.id === editingFocalId
          ? {
              ...editFocalDraft,
              name: editFocalDraft.name.trim().slice(0, 120),
              role: editFocalDraft.role.trim().slice(0, 120) || 'Community Focal Leader',
              community: editFocalDraft.community.trim().slice(0, 180) || location.trim(),
              mentorshipFocus: editFocalDraft.mentorshipFocus.trim().slice(0, 240),
              photoUrl: (editFocalDraft.photoUrl ?? '').trim(),
            }
          : f
      )
    );
    setEditingFocalId(null);
    setEditFocalDraft(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      className="no-print fixed inset-0 z-50 glass-modal-backdrop flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="glass-modal-panel rounded-2xl max-w-2xl w-full overflow-hidden my-8">
        <div className="px-6 py-4 bg-gradient-to-r from-[#1c3043] via-[#1f5d52] to-[#1b7a8c] text-white border-b border-white/15 flex items-center justify-between">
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
              className="p-3 text-sm text-red-800 dark:text-red-200 bg-red-50/90 dark:bg-red-950/50 border border-red-200 dark:border-red-400/30 rounded-xl"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="project-name" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Project Name *
              </label>
              <input
                id="project-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Solar Micro-Grid Phase II"
                maxLength={120}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="project-code" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Project Code
              </label>
              <input
                id="project-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g., SMG-26"
                maxLength={32}
                className="glass-input w-full px-3.5 py-2.5 text-sm font-mono rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="project-lead" className="block text-xs font-semibold text-[var(--color-slate-navy)]">
                  Project Coordinator
                </label>
                {onOpenCoordinatorHub && (lead.trim() || editingProject) && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => {
                      void handleOpenHubClick();
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-muted-crimson)] hover:text-[var(--color-muted-crimson-dark)] hover:underline whitespace-nowrap"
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
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="project-location" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Target Location / Region
              </label>
              <input
                id="project-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Rural communities, Cambodia"
                maxLength={180}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="project-status" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Status
              </label>
              <select
                id="project-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="project-target" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                Target People Reached
              </label>
              <input
                id="project-target"
                type="number"
                min={0}
                value={targetBeneficiaries}
                onChange={(e) => setTargetBeneficiaries(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="project-description" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
              Project Summary
            </label>
            <textarea
              id="project-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Scope, donor partner notes, and expected outcomes..."
              maxLength={1000}
              className="glass-input w-full px-3.5 py-2.5 text-sm rounded-xl focus:outline-none"
            />
          </div>

          {/* Budget & Donor Allocation */}
          {(() => {
            const numericPlanned = Math.max(0, Number(plannedBudgetUsd || 0) || 0);
            const numericSecured = Math.max(0, Number(securedFundingUsd || 0) || 0);
            const gapUsd = Math.max(0, numericPlanned - numericSecured);
            const coveragePct =
              numericPlanned > 0 ? Math.min(100, Math.round((numericSecured / numericPlanned) * 100)) : null;

            return (
              <div className="glass-subcard rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-slate-navy)]">
                    Budget &amp; Donor Allocation (Optional)
                  </span>
                  {numericPlanned > 0 && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                        gapUsd > 0
                          ? 'text-amber-800 dark:text-amber-300'
                          : 'text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {gapUsd > 0 ? (
                        <>
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Funding Gap: {formatCurrencyUsd(gapUsd)} ({coveragePct}% secured)</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Fully Funded ({coveragePct}% secured)</span>
                        </>
                      )}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="project-donor" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                      Donor / Grant Partner
                    </label>
                    <input
                      id="project-donor"
                      type="text"
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder="e.g., Bluewell Rotary Grant"
                      maxLength={140}
                      className="glass-input w-full px-3 py-2 text-xs rounded-xl focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="project-planned-budget" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                      Planned Budget (USD)
                    </label>
                    <input
                      id="project-planned-budget"
                      type="number"
                      min={0}
                      step="any"
                      value={plannedBudgetUsd}
                      onChange={(e) => setPlannedBudgetUsd(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs rounded-xl tabular-nums focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="project-secured-funding" className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1">
                      Secured Funding (USD)
                    </label>
                    <input
                      id="project-secured-funding"
                      type="number"
                      min={0}
                      step="any"
                      value={securedFundingUsd}
                      onChange={(e) => setSecuredFundingUsd(e.target.value)}
                      className="glass-input w-full px-3 py-2 text-xs rounded-xl tabular-nums focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Coordinator Team Members & Community Focal People Section */}
          <div className="glass-subcard rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowTeamSection((prev) => !prev)}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] transition-colors"
              >
                <Users className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                <span>
                  Team Members ({teamMembers.length}) &amp; Community Focal People ({communityFocalPeople.length})
                </span>
                <span className="text-[11px] font-normal text-[var(--color-slate-navy-muted)]">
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
                  className="btn-glass inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl whitespace-nowrap"
                >
                  <span>Open Full Team Hub</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {showTeamSection && (
              <div className="space-y-4 pt-2 border-t border-[var(--color-ivory-border)]">
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">
                    Coordinator Profile Photo
                  </p>
                  <ProfilePhotoPicker
                    value={coordinatorPhotoUrl}
                    name={lead || 'Coordinator'}
                    label="coordinator profile photo"
                    tone="navy"
                    accessToken={accessToken}
                    disabled={isSaving}
                    onChange={setCoordinatorPhotoUrl}
                    onUploadPhoto={onUploadProfilePhoto}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="coord-role"
                      className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1"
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
                      className="glass-input w-full px-3 py-2 text-xs rounded-xl"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="coord-note"
                      className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1"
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
                      className="glass-input w-full px-3 py-2 text-xs rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="focal-raising-approach"
                    className="block text-[11px] font-semibold text-[var(--color-slate-navy)] mb-1"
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
                    className="glass-input w-full px-3 py-2 text-xs rounded-xl"
                  />
                </div>

                {/* Team Members Quick Editor */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Team Members</p>
                  {teamMembers.length > 0 && (
                    <div className="space-y-1.5">
                      {teamMembers.map((m) =>
                        editingMemberId === m.id && editMemberDraft ? (
                          <div
                            key={m.id}
                            className="glass-subcard p-3 rounded-xl space-y-2"
                          >
                            <ProfilePhotoPicker
                              value={editMemberDraft.photoUrl ?? ''}
                              name={editMemberDraft.name || m.name}
                              label={`photo for ${m.name}`}
                              tone="navy"
                              accessToken={accessToken}
                              disabled={isSaving}
                              onChange={(nextUrl) =>
                                setEditMemberDraft((prev) =>
                                  prev ? { ...prev, photoUrl: nextUrl } : prev
                                )
                              }
                              onUploadPhoto={onUploadProfilePhoto}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <input
                                type="text"
                                value={editMemberDraft.name}
                                onChange={(e) =>
                                  setEditMemberDraft((prev) =>
                                    prev ? { ...prev, name: e.target.value } : prev
                                  )
                                }
                                placeholder="Member name"
                                className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <input
                                type="text"
                                value={editMemberDraft.role}
                                onChange={(e) =>
                                  setEditMemberDraft((prev) =>
                                    prev ? { ...prev, role: e.target.value } : prev
                                  )
                                }
                                placeholder="Role"
                                className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <input
                                type="text"
                                value={editMemberDraft.area}
                                onChange={(e) =>
                                  setEditMemberDraft((prev) =>
                                    prev ? { ...prev, area: e.target.value } : prev
                                  )
                                }
                                placeholder="Area / District"
                                className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editMemberDraft.focusNote ?? ''}
                                onChange={(e) =>
                                  setEditMemberDraft((prev) =>
                                    prev ? { ...prev, focusNote: e.target.value } : prev
                                  )
                                }
                                placeholder="Focus note (optional)"
                                className="glass-input flex-1 px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(null);
                                  setEditMemberDraft(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveEditedMember}
                                className="btn-gradient-navy px-2.5 py-1.5 text-xs font-semibold text-white rounded-lg"
                              >
                                Update
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            key={m.id}
                            className="glass-subcard flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <ProfileAvatar
                                src={m.photoUrl}
                                name={m.name}
                                accessToken={accessToken}
                                size="sm"
                                tone="navy"
                              />
                              <span className="truncate text-[var(--color-slate-navy-muted)]">
                                <strong className="text-[var(--color-slate-navy-ink)]">{m.name}</strong>
                                {m.role ? ` · ${m.role}` : ''}
                                {m.area ? ` (${m.area})` : ''}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(m.id);
                                  setEditMemberDraft({ ...m });
                                }}
                                aria-label={`Edit team member ${m.name}`}
                                className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setTeamMembers((prev) => prev.filter((item) => item.id !== m.id))
                                }
                                aria-label={`Remove team member ${m.name}`}
                                className="p-1 text-[var(--color-slate-navy-muted)] hover:text-red-700 dark:hover:text-red-300"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  )}
                  <div className="glass-subcard p-3 border-dashed border-[var(--color-forest-border)] rounded-xl space-y-2">
                    <ProfilePhotoPicker
                      value={newMemberPhotoUrl}
                      name={newMemberName || 'Member'}
                      label="new team member photo"
                      tone="navy"
                      accessToken={accessToken}
                      disabled={isSaving}
                      onChange={setNewMemberPhotoUrl}
                      onUploadPhoto={onUploadProfilePhoto}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        placeholder="Member name"
                        className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                      />
                      <input
                        type="text"
                        value={newMemberRole}
                        onChange={(e) => setNewMemberRole(e.target.value)}
                        placeholder="Role"
                        className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                      />
                      <input
                        type="text"
                        value={newMemberArea}
                        onChange={(e) => setNewMemberArea(e.target.value)}
                        placeholder="Area / District"
                        className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newMemberFocus}
                        onChange={(e) => setNewMemberFocus(e.target.value)}
                        placeholder="Focus note (optional)"
                        className="glass-input flex-1 px-2.5 py-1.5 text-xs rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={handleAddTeamMember}
                        className="btn-glass inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] rounded-lg whitespace-nowrap"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Community Focal People Quick Editor */}
                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-[var(--color-muted-crimson-dark)]">
                    Community Focal People Raised
                  </p>
                  {communityFocalPeople.length > 0 && (
                    <div className="space-y-1.5">
                      {communityFocalPeople.map((f) =>
                        editingFocalId === f.id && editFocalDraft ? (
                          <div
                            key={f.id}
                            className="p-3 bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-xl space-y-2"
                          >
                            <ProfilePhotoPicker
                              value={editFocalDraft.photoUrl ?? ''}
                              name={editFocalDraft.name || f.name}
                              label={`photo for ${f.name}`}
                              tone="amber"
                              accessToken={accessToken}
                              disabled={isSaving}
                              onChange={(nextUrl) =>
                                setEditFocalDraft((prev) =>
                                  prev ? { ...prev, photoUrl: nextUrl } : prev
                                )
                              }
                              onUploadPhoto={onUploadProfilePhoto}
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={editFocalDraft.name}
                                onChange={(e) =>
                                  setEditFocalDraft((prev) =>
                                    prev ? { ...prev, name: e.target.value } : prev
                                  )
                                }
                                placeholder="Focal person name"
                                className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <input
                                type="text"
                                value={editFocalDraft.role}
                                onChange={(e) =>
                                  setEditFocalDraft((prev) =>
                                    prev ? { ...prev, role: e.target.value } : prev
                                  )
                                }
                                placeholder="Community role"
                                className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <input
                                type="text"
                                value={editFocalDraft.community}
                                onChange={(e) =>
                                  setEditFocalDraft((prev) =>
                                    prev ? { ...prev, community: e.target.value } : prev
                                  )
                                }
                                placeholder="Village / Community site"
                                className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <select
                                aria-label="Edit focal status"
                                value={editFocalDraft.status}
                                onChange={(e) =>
                                  setEditFocalDraft((prev) =>
                                    prev
                                      ? { ...prev, status: e.target.value as FocalPersonStatus }
                                      : prev
                                  )
                                }
                                className="glass-input px-2 py-1.5 text-xs rounded-lg"
                              >
                                {FOCAL_STATUS_OPTIONS.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editFocalDraft.mentorshipFocus}
                                onChange={(e) =>
                                  setEditFocalDraft((prev) =>
                                    prev ? { ...prev, mentorshipFocus: e.target.value } : prev
                                  )
                                }
                                placeholder="Mentorship focus"
                                className="glass-input flex-1 px-2.5 py-1.5 text-xs rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFocalId(null);
                                  setEditFocalDraft(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveEditedFocal}
                                className="btn-gradient-primary px-2.5 py-1.5 text-xs font-semibold text-white rounded-lg"
                              >
                                Update
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            key={f.id}
                            className="glass-subcard flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <ProfileAvatar
                                src={f.photoUrl}
                                name={f.name}
                                accessToken={accessToken}
                                size="sm"
                                tone="amber"
                              />
                              <span className="truncate text-[var(--color-slate-navy-muted)]">
                                <strong className="text-[var(--color-slate-navy-ink)]">{f.name}</strong>
                                {f.role ? ` · ${f.role}` : ''}
                                {f.community ? ` · ${f.community}` : ''} — {f.status}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingFocalId(f.id);
                                  setEditFocalDraft({ ...f });
                                }}
                                aria-label={`Edit community focal leader ${f.name}`}
                                className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)]"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCommunityFocalPeople((prev) =>
                                    prev.filter((item) => item.id !== f.id)
                                  )
                                }
                                aria-label={`Remove community focal leader ${f.name}`}
                                className="p-1 text-[var(--color-slate-navy-muted)] hover:text-red-700 dark:hover:text-red-300"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  )}
                  <div className="glass-subcard p-3 border-dashed border-[var(--color-crimson-border)] rounded-xl space-y-2">
                    <ProfilePhotoPicker
                      value={newFocalPhotoUrl}
                      name={newFocalName || 'Focal Leader'}
                      label="new community focal person photo"
                      tone="amber"
                      accessToken={accessToken}
                      disabled={isSaving}
                      onChange={setNewFocalPhotoUrl}
                      onUploadPhoto={onUploadProfilePhoto}
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newFocalName}
                        onChange={(e) => setNewFocalName(e.target.value)}
                        placeholder="Focal person name"
                        className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                      />
                      <input
                        type="text"
                        value={newFocalRole}
                        onChange={(e) => setNewFocalRole(e.target.value)}
                        placeholder="Community role (e.g. Water Committee Chair)"
                        className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                      />
                      <input
                        type="text"
                        value={newFocalCommunity}
                        onChange={(e) => setNewFocalCommunity(e.target.value)}
                        placeholder="Village / Community site"
                        className="glass-input px-2.5 py-1.5 text-xs rounded-lg"
                      />
                      <div className="flex items-center gap-1.5">
                        <select
                          aria-label="Focal status"
                          value={newFocalStatus}
                          onChange={(e) => setNewFocalStatus(e.target.value as FocalPersonStatus)}
                          className="glass-input flex-1 px-2 py-1.5 text-xs rounded-lg"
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
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] whitespace-nowrap"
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
                      className="glass-input w-full px-2.5 py-1.5 text-xs rounded-lg"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center justify-between gap-3 border-t border-[var(--color-ivory-border)]">
            <div>
              {editingProject && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDelete(editingProject);
                  }}
                  className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-700 dark:text-red-300 border-red-200 dark:border-red-400/30 rounded-xl hover:bg-red-50/90 dark:hover:bg-red-950/50"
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
                className="btn-glass px-4 py-2 text-sm font-medium text-[var(--color-slate-navy)] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn-gradient-primary px-5 py-2 text-sm font-semibold text-white rounded-xl disabled:opacity-50"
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
