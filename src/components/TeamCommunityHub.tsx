import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  FolderKanban,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  AlbumPhoto,
  CommunityFocalPerson,
  EventAlbum,
  FocalPersonStatus,
  NgoProject,
  ProjectFormInput,
  ProjectTeamMember,
} from '../types';
import {
  buildCoordinatorProfiles,
  formatReadableDate,
  generateSafeId,
  resolveCanonicalProgramName,
} from '../utils/reportLogic';
import { ProfileAvatar, ProfilePhotoPicker } from './ProfileAvatar';

interface TeamCommunityHubProps {
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  yearFilter: string;
  programFilter: string;
  availableYears: string[];
  projectNames: string[];
  selectedCoordinatorKey: string | null;
  isViewOnly: boolean;
  accessToken?: string | null;
  onChangeYear: (year: string) => void;
  onChangeProgram: (program: string) => void;
  onSelectCoordinator: (coordinatorKey: string | null) => void;
  onSaveProject: (input: ProjectFormInput, existing: NgoProject | null) => Promise<void>;
  onBatchSaveProjects?: (
    updates: Array<{ existing: NgoProject; input: ProjectFormInput }>,
    successText?: string
  ) => Promise<void>;
  onUploadProfilePhoto?: (file: File) => Promise<string>;
  onEditProject: (project: NgoProject) => void;
  onAddProject: (prefillLead?: string) => void;
  onOpenProjectEvents: (projectName: string) => void;
  onOpenProjectMap: (projectName: string) => void;
  onOpenProjectReport: (projectName: string) => void;
  onOpenAlbum: (album: EventAlbum) => void;
}

const FOCAL_STATUS_OPTIONS: FocalPersonStatus[] = [
  'Active Mentor',
  'In Training',
  'Handover Complete',
];

function toProjectFormInput(
  project: NgoProject,
  overrides: Partial<ProjectFormInput> = {}
): ProjectFormInput {
  return {
    name: project.name,
    code: project.code,
    lead: project.lead,
    coordinatorRole: project.coordinatorRole ?? '',
    coordinatorNote: project.coordinatorNote ?? '',
    coordinatorPhotoUrl: project.coordinatorPhotoUrl ?? '',
    location: project.location,
    status: project.status,
    targetBeneficiaries: project.targetBeneficiaries,
    description: project.description,
    focalRaisingApproach: project.focalRaisingApproach ?? '',
    teamMembers: project.teamMembers ?? [],
    communityFocalPeople: project.communityFocalPeople ?? [],
    ...overrides,
  };
}

export function TeamCommunityHub({
  projects,
  albums,
  photos,
  yearFilter,
  programFilter,
  availableYears,
  projectNames,
  selectedCoordinatorKey,
  isViewOnly,
  accessToken = null,
  onChangeYear,
  onChangeProgram,
  onSelectCoordinator,
  onSaveProject,
  onBatchSaveProjects,
  onUploadProfilePhoto,
  onEditProject,
  onAddProject,
  onOpenProjectEvents,
  onOpenProjectMap,
  onOpenProjectReport,
  onOpenAlbum,
}: TeamCommunityHubProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Coordinator inline edit state
  const [editingCoordKey, setEditingCoordKey] = useState<string | null>(null);
  const [coordNameDraft, setCoordNameDraft] = useState('');
  const [coordRoleDraft, setCoordRoleDraft] = useState('');
  const [coordNoteDraft, setCoordNoteDraft] = useState('');
  const [coordPhotoDraft, setCoordPhotoDraft] = useState('');

  // Add team member state
  const [addingTeamForKey, setAddingTeamForKey] = useState<string | null>(null);
  const [teamProjectId, setTeamProjectId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamRole, setTeamRole] = useState('');
  const [teamArea, setTeamArea] = useState('');
  const [teamFocusNote, setTeamFocusNote] = useState('');
  const [teamPhotoUrl, setTeamPhotoUrl] = useState('');

  // Edit team member state
  const [editingTeamTarget, setEditingTeamTarget] = useState<{
    projectId: string;
    memberId: string;
  } | null>(null);
  const [editTeamProjectId, setEditTeamProjectId] = useState('');
  const [editTeamName, setEditTeamName] = useState('');
  const [editTeamRole, setEditTeamRole] = useState('');
  const [editTeamArea, setEditTeamArea] = useState('');
  const [editTeamFocusNote, setEditTeamFocusNote] = useState('');
  const [editTeamPhotoUrl, setEditTeamPhotoUrl] = useState('');

  // Add focal person state
  const [addingFocalForKey, setAddingFocalForKey] = useState<string | null>(null);
  const [focalProjectId, setFocalProjectId] = useState('');
  const [focalName, setFocalName] = useState('');
  const [focalRole, setFocalRole] = useState('');
  const [focalCommunity, setFocalCommunity] = useState('');
  const [focalMentorship, setFocalMentorship] = useState('');
  const [focalStatus, setFocalStatus] = useState<FocalPersonStatus>('Active Mentor');
  const [focalPhotoUrl, setFocalPhotoUrl] = useState('');

  // Edit focal person state
  const [editingFocalTarget, setEditingFocalTarget] = useState<{
    projectId: string;
    focalId: string;
  } | null>(null);
  const [editFocalProjectId, setEditFocalProjectId] = useState('');
  const [editFocalName, setEditFocalName] = useState('');
  const [editFocalRole, setEditFocalRole] = useState('');
  const [editFocalCommunity, setEditFocalCommunity] = useState('');
  const [editFocalMentorship, setEditFocalMentorship] = useState('');
  const [editFocalStatus, setEditFocalStatus] = useState<FocalPersonStatus>('Active Mentor');
  const [editFocalPhotoUrl, setEditFocalPhotoUrl] = useState('');

  const [editingApproachProjectId, setEditingApproachProjectId] = useState<string | null>(null);
  const [approachDraft, setApproachDraft] = useState('');
  const [isMutating, setIsMutating] = useState(false);

  const canonicalProgram =
    programFilter === 'all' ? 'all' : resolveCanonicalProgramName(programFilter, projects);

  const allProfiles = useMemo(
    () => buildCoordinatorProfiles(projects, albums, photos, yearFilter),
    [projects, albums, photos, yearFilter]
  );

  const scopedProfiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProfiles.filter((profile) => {
      const matchesProgram =
        canonicalProgram === 'all' ||
        profile.projects.some(
          (link) => link.project.name.trim().toLowerCase() === canonicalProgram.toLowerCase()
        );
      if (!matchesProgram) return false;
      if (!q) return true;
      return (
        profile.coordinatorName.toLowerCase().includes(q) ||
        profile.coordinatorRole.toLowerCase().includes(q) ||
        profile.coordinatorNote.toLowerCase().includes(q) ||
        profile.projects.some(
          (l) =>
            l.project.name.toLowerCase().includes(q) ||
            l.project.code.toLowerCase().includes(q) ||
            l.focalRaisingApproach.toLowerCase().includes(q)
        ) ||
        profile.teamMembers.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.role.toLowerCase().includes(q) ||
            m.area.toLowerCase().includes(q)
        ) ||
        profile.communityFocalPeople.some(
          (f) =>
            f.name.toLowerCase().includes(q) ||
            f.role.toLowerCase().includes(q) ||
            f.community.toLowerCase().includes(q) ||
            f.mentorshipFocus.toLowerCase().includes(q)
        )
      );
    });
  }, [allProfiles, canonicalProgram, searchQuery]);

  const displayedProfiles = useMemo(() => {
    if (!selectedCoordinatorKey) return scopedProfiles;
    const focused = scopedProfiles.filter(
      (p) => p.coordinatorKey === selectedCoordinatorKey.toLowerCase() || p.coordinatorKey === selectedCoordinatorKey
    );
    return focused.length > 0 ? focused : scopedProfiles;
  }, [scopedProfiles, selectedCoordinatorKey]);

  const overviewTotals = useMemo(() => {
    const activeCoordinators = scopedProfiles.filter((p) => !p.isUnassigned).length;
    const teamCount = scopedProfiles.reduce((sum, p) => sum + p.uniqueTeamCount, 0);
    const focalCount = scopedProfiles.reduce((sum, p) => sum + p.uniqueFocalCount, 0);
    const projectCount = scopedProfiles.reduce((sum, p) => sum + p.projects.length, 0);
    const totalReached = scopedProfiles.reduce((sum, p) => sum + p.totalUniqueReached, 0);
    return { activeCoordinators, teamCount, focalCount, projectCount, totalReached };
  }, [scopedProfiles]);

  const hasActiveFilter =
    yearFilter !== 'all' ||
    canonicalProgram !== 'all' ||
    Boolean(searchQuery.trim()) ||
    Boolean(selectedCoordinatorKey);

  const applyProjectUpdates = async (
    updates: Array<{ existing: NgoProject; input: ProjectFormInput }>,
    successText?: string
  ) => {
    if (updates.length === 0) return;
    if (onBatchSaveProjects) {
      await onBatchSaveProjects(updates, successText);
      return;
    }
    for (const u of updates) {
      await onSaveProject(u.input, u.existing);
    }
  };

  const openEditCoordinator = (profile: (typeof allProfiles)[number]) => {
    setEditingCoordKey(profile.coordinatorKey);
    setCoordNameDraft(profile.isUnassigned ? '' : profile.coordinatorName);
    setCoordRoleDraft(profile.coordinatorRole);
    setCoordNoteDraft(profile.coordinatorNote);
    setCoordPhotoDraft(profile.coordinatorPhotoUrl);
  };

  const submitEditCoordinator = async (
    e: React.FormEvent,
    profile: (typeof allProfiles)[number]
  ) => {
    e.preventDefault();
    const nextLead = coordNameDraft.trim().slice(0, 120);
    const nextRole = coordRoleDraft.trim().slice(0, 120);
    const nextNote = coordNoteDraft.trim().slice(0, 500);
    const nextPhoto = coordPhotoDraft.trim();
    setIsMutating(true);
    try {
      const updates = profile.projects.map((link) => ({
        existing: link.project,
        input: toProjectFormInput(link.project, {
          lead: nextLead,
          coordinatorRole: nextRole,
          coordinatorNote: nextNote,
          coordinatorPhotoUrl: nextPhoto,
        }),
      }));
      await applyProjectUpdates(
        updates,
        `Updated coordinator profile "${nextLead || 'Unassigned Coordinator'}".`
      );
      setEditingCoordKey(null);
      if (selectedCoordinatorKey && selectedCoordinatorKey.toLowerCase() === profile.coordinatorKey) {
        onSelectCoordinator(nextLead ? nextLead.toLowerCase() : '__unassigned__');
      }
    } finally {
      setIsMutating(false);
    }
  };

  const openAddTeam = (coordinatorKey: string, firstProjectId: string) => {
    setAddingTeamForKey(coordinatorKey);
    setEditingTeamTarget(null);
    setTeamProjectId(firstProjectId);
    setTeamName('');
    setTeamRole('');
    setTeamArea('');
    setTeamFocusNote('');
    setTeamPhotoUrl('');
  };

  const submitAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = projects.find((p) => p.id === teamProjectId);
    if (!targetProject || !teamName.trim()) return;
    setIsMutating(true);
    try {
      const nextMember: ProjectTeamMember = {
        id: generateSafeId('tm'),
        name: teamName.trim().slice(0, 120),
        role: teamRole.trim().slice(0, 120) || 'Field Team Member',
        area: teamArea.trim().slice(0, 160),
        focusNote: teamFocusNote.trim().slice(0, 240),
        photoUrl: teamPhotoUrl.trim(),
      };
      const nextMembers = [...(targetProject.teamMembers ?? []), nextMember];
      await onSaveProject(
        toProjectFormInput(targetProject, { teamMembers: nextMembers }),
        targetProject
      );
      setAddingTeamForKey(null);
      setTeamName('');
      setTeamRole('');
      setTeamArea('');
      setTeamFocusNote('');
      setTeamPhotoUrl('');
    } finally {
      setIsMutating(false);
    }
  };

  const openEditTeamMember = (
    member: ProjectTeamMember & { projectId: string; projectName: string }
  ) => {
    setAddingTeamForKey(null);
    setEditingTeamTarget({ projectId: member.projectId, memberId: member.id });
    setEditTeamProjectId(member.projectId);
    setEditTeamName(member.name);
    setEditTeamRole(member.role);
    setEditTeamArea(member.area);
    setEditTeamFocusNote(member.focusNote ?? '');
    setEditTeamPhotoUrl(member.photoUrl ?? '');
  };

  const submitEditTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTeamTarget || !editTeamName.trim()) return;
    const sourceProject = projects.find((p) => p.id === editingTeamTarget.projectId);
    const targetProject = projects.find((p) => p.id === editTeamProjectId) ?? sourceProject;
    if (!sourceProject || !targetProject) return;

    const updatedMember: ProjectTeamMember = {
      id: editingTeamTarget.memberId,
      name: editTeamName.trim().slice(0, 120),
      role: editTeamRole.trim().slice(0, 120) || 'Field Team Member',
      area: editTeamArea.trim().slice(0, 160),
      focusNote: editTeamFocusNote.trim().slice(0, 240),
      photoUrl: editTeamPhotoUrl.trim(),
    };

    setIsMutating(true);
    try {
      if (sourceProject.id === targetProject.id) {
        const nextMembers = (sourceProject.teamMembers ?? []).map((m) =>
          m.id === editingTeamTarget.memberId ? updatedMember : m
        );
        await onSaveProject(
          toProjectFormInput(sourceProject, { teamMembers: nextMembers }),
          sourceProject
        );
      } else {
        const sourceMembers = (sourceProject.teamMembers ?? []).filter(
          (m) => m.id !== editingTeamTarget.memberId
        );
        const targetMembers = [...(targetProject.teamMembers ?? []), updatedMember];
        await applyProjectUpdates(
          [
            {
              existing: sourceProject,
              input: toProjectFormInput(sourceProject, { teamMembers: sourceMembers }),
            },
            {
              existing: targetProject,
              input: toProjectFormInput(targetProject, { teamMembers: targetMembers }),
            },
          ],
          `Updated team member "${updatedMember.name}".`
        );
      }
      setEditingTeamTarget(null);
    } finally {
      setIsMutating(false);
    }
  };

  const removeTeamMember = async (projectId: string, memberId: string) => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;
    setIsMutating(true);
    try {
      const nextMembers = (targetProject.teamMembers ?? []).filter((m) => m.id !== memberId);
      await onSaveProject(
        toProjectFormInput(targetProject, { teamMembers: nextMembers }),
        targetProject
      );
      if (editingTeamTarget?.projectId === projectId && editingTeamTarget.memberId === memberId) {
        setEditingTeamTarget(null);
      }
    } finally {
      setIsMutating(false);
    }
  };

  const openAddFocal = (coordinatorKey: string, firstProjectId: string) => {
    setAddingFocalForKey(coordinatorKey);
    setEditingFocalTarget(null);
    setFocalProjectId(firstProjectId);
    setFocalName('');
    setFocalRole('');
    setFocalCommunity('');
    setFocalMentorship('');
    setFocalStatus('Active Mentor');
    setFocalPhotoUrl('');
  };

  const submitAddFocal = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetProject = projects.find((p) => p.id === focalProjectId);
    if (!targetProject || !focalName.trim()) return;
    setIsMutating(true);
    try {
      const nextFocal: CommunityFocalPerson = {
        id: generateSafeId('fp'),
        name: focalName.trim().slice(0, 120),
        role: focalRole.trim().slice(0, 120) || 'Community Focal Leader',
        community: focalCommunity.trim().slice(0, 180) || targetProject.location,
        mentorshipFocus: focalMentorship.trim().slice(0, 240),
        status: focalStatus,
        photoUrl: focalPhotoUrl.trim(),
      };
      const nextList = [...(targetProject.communityFocalPeople ?? []), nextFocal];
      await onSaveProject(
        toProjectFormInput(targetProject, { communityFocalPeople: nextList }),
        targetProject
      );
      setAddingFocalForKey(null);
      setFocalName('');
      setFocalRole('');
      setFocalCommunity('');
      setFocalMentorship('');
      setFocalPhotoUrl('');
    } finally {
      setIsMutating(false);
    }
  };

  const openEditFocalPerson = (
    fp: CommunityFocalPerson & { projectId: string; projectName: string }
  ) => {
    setAddingFocalForKey(null);
    setEditingFocalTarget({ projectId: fp.projectId, focalId: fp.id });
    setEditFocalProjectId(fp.projectId);
    setEditFocalName(fp.name);
    setEditFocalRole(fp.role);
    setEditFocalCommunity(fp.community);
    setEditFocalMentorship(fp.mentorshipFocus);
    setEditFocalStatus(fp.status);
    setEditFocalPhotoUrl(fp.photoUrl ?? '');
  };

  const submitEditFocalPerson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFocalTarget || !editFocalName.trim()) return;
    const sourceProject = projects.find((p) => p.id === editingFocalTarget.projectId);
    const targetProject = projects.find((p) => p.id === editFocalProjectId) ?? sourceProject;
    if (!sourceProject || !targetProject) return;

    const updatedFocal: CommunityFocalPerson = {
      id: editingFocalTarget.focalId,
      name: editFocalName.trim().slice(0, 120),
      role: editFocalRole.trim().slice(0, 120) || 'Community Focal Leader',
      community: editFocalCommunity.trim().slice(0, 180) || targetProject.location,
      mentorshipFocus: editFocalMentorship.trim().slice(0, 240),
      status: editFocalStatus,
      photoUrl: editFocalPhotoUrl.trim(),
    };

    setIsMutating(true);
    try {
      if (sourceProject.id === targetProject.id) {
        const nextList = (sourceProject.communityFocalPeople ?? []).map((fp) =>
          fp.id === editingFocalTarget.focalId ? updatedFocal : fp
        );
        await onSaveProject(
          toProjectFormInput(sourceProject, { communityFocalPeople: nextList }),
          sourceProject
        );
      } else {
        const sourceList = (sourceProject.communityFocalPeople ?? []).filter(
          (fp) => fp.id !== editingFocalTarget.focalId
        );
        const targetList = [...(targetProject.communityFocalPeople ?? []), updatedFocal];
        await applyProjectUpdates(
          [
            {
              existing: sourceProject,
              input: toProjectFormInput(sourceProject, { communityFocalPeople: sourceList }),
            },
            {
              existing: targetProject,
              input: toProjectFormInput(targetProject, { communityFocalPeople: targetList }),
            },
          ],
          `Updated community focal person "${updatedFocal.name}".`
        );
      }
      setEditingFocalTarget(null);
    } finally {
      setIsMutating(false);
    }
  };

  const updateFocalStatus = async (
    projectId: string,
    focalId: string,
    nextStatus: FocalPersonStatus
  ) => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;
    setIsMutating(true);
    try {
      const nextList = (targetProject.communityFocalPeople ?? []).map((fp) =>
        fp.id === focalId ? { ...fp, status: nextStatus } : fp
      );
      await onSaveProject(
        toProjectFormInput(targetProject, { communityFocalPeople: nextList }),
        targetProject
      );
    } finally {
      setIsMutating(false);
    }
  };

  const removeFocalPerson = async (projectId: string, focalId: string) => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;
    setIsMutating(true);
    try {
      const nextList = (targetProject.communityFocalPeople ?? []).filter((fp) => fp.id !== focalId);
      await onSaveProject(
        toProjectFormInput(targetProject, { communityFocalPeople: nextList }),
        targetProject
      );
      if (editingFocalTarget?.projectId === projectId && editingFocalTarget.focalId === focalId) {
        setEditingFocalTarget(null);
      }
    } finally {
      setIsMutating(false);
    }
  };

  const saveApproachInline = async (project: NgoProject) => {
    setIsMutating(true);
    try {
      await onSaveProject(
        toProjectFormInput(project, {
          focalRaisingApproach: approachDraft.trim().slice(0, 1500),
        }),
        project
      );
      setEditingApproachProjectId(null);
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Live Filter Bar */}
      <section className="bg-white border border-[var(--color-ivory-border)] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted-crimson)]">
              Field Leadership &amp; Community Ownership
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy)] leading-tight">
              Coordinators, Field Teams &amp; Community Focal People
            </h2>
            <p className="text-sm text-[var(--color-slate-navy-muted)] leading-relaxed">
              See how each project coordinator works alongside field staff to mentor and raise local focal leaders across partner communities—linked directly to live projects, events, and impact totals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-[var(--color-slate-navy-muted)] absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search coordinators, team members, or community focal people"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search coordinator, team, focal leader..."
                className="pl-8 pr-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)] w-56 sm:w-64"
              />
            </div>

            <select
              aria-label="Filter team impact by year"
              value={yearFilter}
              onChange={(e) => onChangeYear(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
            >
              <option value="all">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter team directory by project"
              value={canonicalProgram}
              onChange={(e) => onChangeProgram(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
            >
              <option value="all">All Projects</option>
              {projectNames.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  onChangeYear('all');
                  onChangeProgram('all');
                  onSelectCoordinator(null);
                  setSearchQuery('');
                }}
                className="px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap"
              >
                Show All
              </button>
            )}

            {!isViewOnly && (
              <button
                type="button"
                onClick={() => onAddProject()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Project</span>
              </button>
            )}
          </div>
        </div>

        {/* 4 Live Tabular KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
          <div className="px-4 py-3 bg-[var(--color-ivory-soft)] rounded-lg">
            <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Project Coordinators</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">
              {overviewTotals.activeCoordinators}
            </p>
            <p className="text-[11px] text-[var(--color-slate-navy-muted)]">leading {overviewTotals.projectCount} projects</p>
          </div>
          <div className="px-4 py-3 bg-[var(--color-ivory-soft)] rounded-lg">
            <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Field Team Members</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">
              {overviewTotals.teamCount}
            </p>
            <p className="text-[11px] text-[var(--color-slate-navy-muted)]">supporting field delivery</p>
          </div>
          <div className="px-4 py-3 bg-[var(--color-crimson-soft)] rounded-lg">
            <p className="text-xs font-medium text-[var(--color-muted-crimson-dark)]">Community Focal People</p>
            <p className="mt-0.5 font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
              {overviewTotals.focalCount}
            </p>
            <p className="text-[11px] text-[var(--color-muted-crimson-dark)]">local champions mentored</p>
          </div>
          <div className="px-4 py-3 bg-[var(--color-ivory-soft)] rounded-lg">
            <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">
              Unique Reached ({yearFilter === 'all' ? 'All Years' : yearFilter})
            </p>
            <p className="mt-0.5 font-serif text-2xl font-semibold text-[var(--color-slate-navy)]">
              {overviewTotals.totalReached.toLocaleString()}
            </p>
            <p className="text-[11px] text-[var(--color-slate-navy-muted)]">across linked project events</p>
          </div>
        </div>
      </section>

      {scopedProfiles.length === 0 ? (
        <div className="bg-white border border-[var(--color-ivory-border)] rounded-xl p-12 text-center">
          <Users className="w-8 h-8 text-[var(--color-slate-navy)]/50 mx-auto mb-3" aria-hidden="true" />
          <h3 className="font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
            No matching coordinators or team records
          </h3>
          <p className="mt-1.5 text-sm text-[var(--color-slate-navy-muted)] max-w-md mx-auto">
            {projects.length === 0
              ? 'Add an NGO project with a coordinator name to start linking field team members and community focal leaders.'
              : 'No coordinators, team members, or community focal people match the active project or search filter.'}
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {projects.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onChangeYear('all');
                  onChangeProgram('all');
                  onSelectCoordinator(null);
                  setSearchQuery('');
                }}
                className="px-4 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)]"
              >
                Reset Filters
              </button>
            ) : !isViewOnly ? (
              <button
                type="button"
                onClick={() => onAddProject()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)]"
              >
                Add First Project
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
          {/* Coordinator Selector Rail */}
          <aside className="bg-white border border-[var(--color-ivory-border)] rounded-xl p-4 lg:sticky lg:top-20 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--color-ivory-border)]">
              <h3 className="font-serif text-base font-semibold text-[var(--color-slate-navy)]">
                Coordinators ({scopedProfiles.length})
              </h3>
              {selectedCoordinatorKey && (
                <button
                  type="button"
                  onClick={() => onSelectCoordinator(null)}
                  className="text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                >
                  View All
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectCoordinator(null)}
              className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-between transition-colors ${
                !selectedCoordinatorKey
                  ? 'bg-[var(--color-slate-navy)] text-white'
                  : 'text-[var(--color-slate-navy-ink)] hover:bg-[var(--color-forest-soft)]'
              }`}
            >
              <span>All Coordinators</span>
              <span
                className={`tabular-nums ${
                  !selectedCoordinatorKey ? 'text-[var(--color-champagne-gold)]' : 'text-[var(--color-slate-navy-muted)]'
                }`}
              >
                {overviewTotals.projectCount} projects
              </span>
            </button>

            <div className="space-y-1.5 pt-1">
              {scopedProfiles.map((profile) => {
                const isSelected =
                  selectedCoordinatorKey !== null &&
                  (selectedCoordinatorKey.toLowerCase() === profile.coordinatorKey ||
                    selectedCoordinatorKey.toLowerCase() ===
                      profile.coordinatorName.trim().toLowerCase());
                return (
                  <button
                    key={profile.coordinatorKey}
                    type="button"
                    onClick={() => onSelectCoordinator(profile.coordinatorKey)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors flex items-start gap-2.5 ${
                      isSelected
                        ? 'bg-[var(--color-slate-navy)] text-white'
                        : 'hover:bg-[var(--color-forest-soft)]/80 text-[var(--color-slate-navy-ink)]'
                    }`}
                  >
                    <ProfileAvatar
                      src={profile.coordinatorPhotoUrl}
                      name={profile.coordinatorName}
                      accessToken={accessToken}
                      size="sm"
                      tone={isSelected ? 'amber' : 'navy'}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="truncate">{profile.coordinatorName}</span>
                        <span
                          className={`tabular-nums shrink-0 ${
                            isSelected ? 'text-[var(--color-champagne-gold)]' : 'text-[var(--color-muted-crimson)]'
                          }`}
                        >
                          {profile.uniqueFocalCount} focal
                        </span>
                      </div>
                      <p
                        className={`text-[11px] truncate mt-0.5 ${
                          isSelected ? 'text-white/75' : 'text-[var(--color-slate-navy-muted)]'
                        }`}
                      >
                        {profile.coordinatorRole || 'Project Coordinator'}
                      </p>
                      <p
                        className={`text-[11px] truncate mt-1 tabular-nums ${
                          isSelected ? 'text-white/85' : 'text-[var(--color-slate-navy-muted)]'
                        }`}
                      >
                        {profile.projects.length}{' '}
                        {profile.projects.length === 1 ? 'project' : 'projects'} ·{' '}
                        {profile.uniqueTeamCount} team ·{' '}
                        {profile.totalUniqueReached.toLocaleString()} reached
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Coordinator Profiles Stack */}
          <div className="space-y-6 min-w-0">
            {displayedProfiles.map((profile) => {
              const firstProjectId = profile.projects[0]?.project.id ?? '';
              const relatedAlbums = albums
                .filter((alb) =>
                  profile.projects.some(
                    (l) =>
                      resolveCanonicalProgramName(alb.program, projects).toLowerCase() ===
                      l.project.name.trim().toLowerCase()
                  )
                )
                .filter((alb) => yearFilter === 'all' || alb.eventDate.startsWith(yearFilter))
                .sort((a, b) => b.eventDate.localeCompare(a.eventDate))
                .slice(0, 4);

              return (
                <article
                  key={profile.coordinatorKey}
                  className="bg-white border border-[var(--color-ivory-border)] rounded-xl p-5 sm:p-6 space-y-6"
                >
                  {/* 1. Coordinator Identity & Action Header */}
                  <header className="pb-5 border-b border-[var(--color-ivory-border)] space-y-4">
                    <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
                      <div className="flex items-start gap-4 max-w-2xl min-w-0">
                        <ProfileAvatar
                          src={profile.coordinatorPhotoUrl}
                          name={profile.coordinatorName}
                          accessToken={accessToken}
                          size="lg"
                          tone="navy"
                        />
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted-crimson)] font-semibold">
                            <span>{profile.coordinatorRole || 'Project Coordinator'}</span>
                            <span aria-hidden="true" className="text-[var(--color-ivory-border)]">
                              /
                            </span>
                            <span className="text-[var(--color-slate-navy-muted)] font-medium tabular-nums">
                              {profile.projects.length}{' '}
                              {profile.projects.length === 1 ? 'linked project' : 'linked projects'} ·{' '}
                              {profile.places.length}{' '}
                              {profile.places.length === 1 ? 'community site' : 'community sites'}
                            </span>
                          </div>
                          <h3 className="font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
                            {profile.coordinatorName}
                          </h3>
                          <p className="text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
                            {profile.coordinatorNote ||
                              `Coordinates field team operations and community focal point mentorship across ${profile.projects
                                .map((l) => l.project.name)
                                .join(', ')}.`}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="grid grid-cols-3 gap-2 text-center tabular-nums mr-1">
                          <div className="px-3 py-1.5 bg-[var(--color-ivory-soft)] rounded-lg">
                            <p className="text-[11px] text-[var(--color-slate-navy-muted)]">Team</p>
                            <p className="font-serif text-base font-semibold text-[var(--color-slate-navy)]">
                              {profile.uniqueTeamCount}
                            </p>
                          </div>
                          <div className="px-3 py-1.5 bg-[var(--color-crimson-soft)] rounded-lg">
                            <p className="text-[11px] text-[var(--color-muted-crimson-dark)]">Focal Raised</p>
                            <p className="font-serif text-base font-semibold text-[var(--color-slate-navy-ink)]">
                              {profile.uniqueFocalCount}
                            </p>
                          </div>
                          <div className="px-3 py-1.5 bg-[var(--color-ivory-soft)] rounded-lg">
                            <p className="text-[11px] text-[var(--color-slate-navy-muted)]">Reached</p>
                            <p className="font-serif text-base font-semibold text-[var(--color-slate-navy)]">
                              {profile.totalUniqueReached.toLocaleString()}
                            </p>
                          </div>
                        </div>

                        {!isViewOnly && (
                          <button
                            type="button"
                            onClick={() =>
                              editingCoordKey === profile.coordinatorKey
                                ? setEditingCoordKey(null)
                                : openEditCoordinator(profile)
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft)] transition-colors whitespace-nowrap"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>
                              {editingCoordKey === profile.coordinatorKey
                                ? 'Close Editor'
                                : 'Edit Profile'}
                            </span>
                          </button>
                        )}

                        {!isViewOnly && !profile.isUnassigned && (
                          <button
                            type="button"
                            onClick={() => onAddProject(profile.coordinatorName)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Link Project</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {!isViewOnly && editingCoordKey === profile.coordinatorKey && (
                      <form
                        onSubmit={(e) => {
                          void submitEditCoordinator(e, profile);
                        }}
                        className="p-4 bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-xl space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-semibold text-[var(--color-slate-navy)]">
                            Update Coordinator Profile (applies to {profile.projects.length}{' '}
                            {profile.projects.length === 1 ? 'linked project' : 'linked projects'})
                          </p>
                        </div>

                        <ProfilePhotoPicker
                          value={coordPhotoDraft}
                          name={coordNameDraft || profile.coordinatorName}
                          label="coordinator profile photo"
                          tone="navy"
                          accessToken={accessToken}
                          disabled={isMutating}
                          onChange={setCoordPhotoDraft}
                          onUploadPhoto={onUploadProfilePhoto}
                        />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={coordNameDraft}
                            onChange={(e) => setCoordNameDraft(e.target.value)}
                            maxLength={120}
                            placeholder="Coordinator name"
                            aria-label="Coordinator name"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
                          />
                          <input
                            type="text"
                            value={coordRoleDraft}
                            onChange={(e) => setCoordRoleDraft(e.target.value)}
                            maxLength={120}
                            placeholder="Coordinator role / title"
                            aria-label="Coordinator role"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
                          />
                        </div>

                        <textarea
                          rows={2}
                          value={coordNoteDraft}
                          onChange={(e) => setCoordNoteDraft(e.target.value)}
                          maxLength={500}
                          placeholder="Short bio or how this coordinator leads partner outreach & field teams..."
                          aria-label="Coordinator focus note"
                          className="w-full px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
                        />

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingCoordKey(null)}
                            className="px-3 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={isMutating}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] disabled:opacity-50"
                          >
                            Save Coordinator Profile
                          </button>
                        </div>
                      </form>
                    )}
                  </header>

                  {/* 2. Linked Projects from This Coordinator */}
                  <section className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                        Linked Projects ({profile.projects.length})
                      </h4>
                      <span className="text-xs text-[var(--color-slate-navy-muted)] tabular-nums">
                        {profile.totalEvents} events · {profile.totalPhotos} photos
                        {profile.totalReturning > 0
                          ? ` · +${profile.totalReturning.toLocaleString()} returning`
                          : ''}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {profile.projects.map((link) => {
                        const { project } = link;
                        const fillPct =
                          link.progressPct !== null
                            ? Math.min(100, Math.max(4, link.progressPct))
                            : 0;
                        return (
                          <div
                            key={project.id}
                            className="border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] rounded-xl p-4 space-y-3"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <h5 className="font-serif text-base font-semibold text-[var(--color-slate-navy-ink)] truncate">
                                  {project.name}
                                </h5>
                                <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5 truncate">
                                  {[project.code, project.status, project.location]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </p>
                              </div>
                              {!isViewOnly && (
                                <button
                                  type="button"
                                  onClick={() => onEditProject(project)}
                                  aria-label={`Edit ${project.name}`}
                                  className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-white rounded-lg transition-colors shrink-0"
                                >
                                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              )}
                            </div>

                            {project.description && (
                              <p className="text-xs text-[var(--color-slate-navy-muted)] leading-relaxed line-clamp-2">
                                {project.description}
                              </p>
                            )}

                            <div className="space-y-1 tabular-nums">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                                  {link.actualBeneficiaries.toLocaleString()}
                                  {link.targetBeneficiaries > 0
                                    ? ` / ${link.targetBeneficiaries.toLocaleString()} reached`
                                    : ' unique reached'}
                                  {link.returningParticipants > 0
                                    ? ` (+${link.returningParticipants.toLocaleString()} ret)`
                                    : ''}
                                </span>
                                <span className="font-semibold text-[var(--color-muted-crimson)]">
                                  {link.progressPct !== null ? `${link.progressPct}%` : `${link.eventsCount} events`}
                                </span>
                              </div>
                              {link.targetBeneficiaries > 0 && (
                                <div className="h-1.5 w-full bg-[var(--color-forest-soft)] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[var(--color-slate-navy)] rounded-full"
                                    style={{ width: `${fillPct}%` }}
                                  />
                                </div>
                              )}
                            </div>

                            <div className="pt-2 border-t border-[var(--color-ivory-border)] flex flex-wrap items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => onOpenProjectEvents(project.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft)] transition-colors whitespace-nowrap"
                              >
                                <FolderKanban className="w-3 h-3 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                                <span>Events ({link.eventsCount})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenProjectMap(project.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft)] transition-colors whitespace-nowrap"
                              >
                                <MapPin className="w-3 h-3 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                                <span>Field Map</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenProjectReport(project.name)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors whitespace-nowrap"
                              >
                                <span>Report</span>
                                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* 3. Their Team Members */}
                  <section className="pt-5 border-t border-[var(--color-ivory-border)] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                          Field Team Members ({profile.teamMembers.length})
                        </h4>
                        <p className="text-xs text-[var(--color-slate-navy-muted)]">
                          Staff &amp; field officers working directly with {profile.coordinatorName}
                        </p>
                      </div>
                      {!isViewOnly && firstProjectId && (
                        <button
                          type="button"
                          onClick={() => openAddTeam(profile.coordinatorKey, firstProjectId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add Team Member</span>
                        </button>
                      )}
                    </div>

                    {addingTeamForKey === profile.coordinatorKey && (
                      <form
                        onSubmit={submitAddTeam}
                        className="p-4 bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-xl space-y-3"
                      >
                        <ProfilePhotoPicker
                          value={teamPhotoUrl}
                          name={teamName || 'New Team Member'}
                          label="team member photo"
                          tone="navy"
                          accessToken={accessToken}
                          disabled={isMutating}
                          onChange={setTeamPhotoUrl}
                          onUploadPhoto={onUploadProfilePhoto}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {profile.projects.length > 1 && (
                            <select
                              aria-label="Select linked project for team member"
                              value={teamProjectId}
                              onChange={(e) => setTeamProjectId(e.target.value)}
                              className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                            >
                              {profile.projects.map((l) => (
                                <option key={l.project.id} value={l.project.id}>
                                  {l.project.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            required
                            value={teamName}
                            onChange={(e) => setTeamName(e.target.value)}
                            placeholder="Team member name *"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                          <input
                            type="text"
                            value={teamRole}
                            onChange={(e) => setTeamRole(e.target.value)}
                            placeholder="Role (e.g. WASH Field Officer)"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                          <input
                            type="text"
                            value={teamArea}
                            onChange={(e) => setTeamArea(e.target.value)}
                            placeholder="Assigned area / province"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="text"
                            value={teamFocusNote}
                            onChange={(e) => setTeamFocusNote(e.target.value)}
                            placeholder="What they work on (e.g. household mobilization & water committee coaching)"
                            className="flex-1 px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAddingTeamForKey(null)}
                              className="px-3 py-2 text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isMutating}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] disabled:opacity-50"
                            >
                              Save Member
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {profile.teamMembers.length === 0 ? (
                      <p className="text-xs text-[var(--color-slate-navy-muted)] py-2">
                        No team members listed yet. Add field officers or community mobilizers who work with this coordinator.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {profile.teamMembers.map((member) => {
                          const isEditingMember =
                            editingTeamTarget?.projectId === member.projectId &&
                            editingTeamTarget?.memberId === member.id;

                          if (!isViewOnly && isEditingMember) {
                            return (
                              <form
                                key={`${member.projectId}_${member.id}`}
                                onSubmit={submitEditTeamMember}
                                className="md:col-span-2 lg:col-span-3 border border-[var(--color-slate-navy)]/30 rounded-xl p-4 bg-[var(--color-ivory-soft)] space-y-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <p className="text-xs font-semibold text-[var(--color-slate-navy)]">
                                    Edit Team Member · {member.name}
                                  </p>
                                </div>
                                <ProfilePhotoPicker
                                  value={editTeamPhotoUrl}
                                  name={editTeamName || member.name}
                                  label={`photo for ${member.name}`}
                                  tone="navy"
                                  accessToken={accessToken}
                                  disabled={isMutating}
                                  onChange={setEditTeamPhotoUrl}
                                  onUploadPhoto={onUploadProfilePhoto}
                                />
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                  {profile.projects.length > 1 && (
                                    <select
                                      aria-label="Reassign team member project"
                                      value={editTeamProjectId}
                                      onChange={(e) => setEditTeamProjectId(e.target.value)}
                                      className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                    >
                                      {profile.projects.map((l) => (
                                        <option key={l.project.id} value={l.project.id}>
                                          {l.project.name}
                                        </option>
                                      ))}
                                    </select>
                                  )}
                                  <input
                                    type="text"
                                    required
                                    value={editTeamName}
                                    onChange={(e) => setEditTeamName(e.target.value)}
                                    maxLength={120}
                                    placeholder="Team member name *"
                                    aria-label="Edit team member name"
                                    className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={editTeamRole}
                                    onChange={(e) => setEditTeamRole(e.target.value)}
                                    maxLength={120}
                                    placeholder="Role"
                                    aria-label="Edit team member role"
                                    className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={editTeamArea}
                                    onChange={(e) => setEditTeamArea(e.target.value)}
                                    maxLength={160}
                                    placeholder="Assigned area / province"
                                    aria-label="Edit team member area"
                                    className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                  />
                                </div>
                                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                  <input
                                    type="text"
                                    value={editTeamFocusNote}
                                    onChange={(e) => setEditTeamFocusNote(e.target.value)}
                                    maxLength={240}
                                    placeholder="Focus note / key responsibilities"
                                    aria-label="Edit team member focus note"
                                    className="flex-1 px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                  />
                                  <div className="flex items-center gap-2 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setEditingTeamTarget(null)}
                                      className="px-3 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={isMutating}
                                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] disabled:opacity-50"
                                    >
                                      Save Changes
                                    </button>
                                  </div>
                                </div>
                              </form>
                            );
                          }

                          return (
                            <div
                              key={`${member.projectId}_${member.id}`}
                              className="border border-[var(--color-ivory-border)] rounded-lg p-3.5 bg-white flex items-start justify-between gap-2.5"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <ProfileAvatar
                                  src={member.photoUrl}
                                  name={member.name}
                                  accessToken={accessToken}
                                  size="md"
                                  tone="navy"
                                />
                                <div className="min-w-0 space-y-0.5">
                                  <p className="text-sm font-semibold text-[var(--color-slate-navy-ink)] truncate">
                                    {member.name}
                                  </p>
                                  <p className="text-xs text-[var(--color-slate-navy)] font-medium truncate">
                                    {member.role || 'Field Team Member'}
                                  </p>
                                  <p className="text-[11px] text-[var(--color-slate-navy-muted)] truncate">
                                    {[member.projectName, member.area].filter(Boolean).join(' · ')}
                                  </p>
                                  {member.focusNote && (
                                    <p className="text-[11px] text-[var(--color-slate-navy-muted)] leading-relaxed pt-0.5">
                                      {member.focusNote}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {!isViewOnly && (
                                <div className="flex items-center gap-0.5 shrink-0">
                                  <button
                                    type="button"
                                    disabled={isMutating}
                                    onClick={() => openEditTeamMember(member)}
                                    aria-label={`Edit team member ${member.name}`}
                                    className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)] rounded transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isMutating}
                                    onClick={() => {
                                      void removeTeamMember(member.projectId, member.id);
                                    }}
                                    aria-label={`Remove team member ${member.name}`}
                                    className="p-1 text-[var(--color-slate-navy-muted)] hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>

                  {/* 4. How They Work to Raise Community Focal People + Community Focal People Raised */}
                  <section className="pt-5 border-t border-[var(--color-ivory-border)] space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                          Raising Community Focal People ({profile.communityFocalPeople.length})
                        </h4>
                        <p className="text-xs text-[var(--color-slate-navy-muted)]">
                          How {profile.coordinatorName} and team mentor local champions to sustain project outcomes
                        </p>
                      </div>
                      {!isViewOnly && firstProjectId && (
                        <button
                          type="button"
                          onClick={() => openAddFocal(profile.coordinatorKey, firstProjectId)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add Community Focal Person</span>
                        </button>
                      )}
                    </div>

                    {/* Approach Narrative per Linked Project */}
                    <div className="space-y-3">
                      {profile.projects.map((link) => {
                        const isEditingThis = editingApproachProjectId === link.project.id;
                        return (
                          <div
                            key={`approach_${link.project.id}`}
                            className="bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-xl p-4 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[var(--color-slate-navy)]">
                                Mentorship &amp; Handover Model · {link.project.name}
                              </p>
                              {!isViewOnly && !isEditingThis && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingApproachProjectId(link.project.id);
                                    setApproachDraft(link.focalRaisingApproach);
                                  }}
                                  className="text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                                >
                                  {link.focalRaisingApproach ? 'Edit Approach' : '+ Describe Approach'}
                                </button>
                              )}
                            </div>

                            {isEditingThis ? (
                              <div className="space-y-2">
                                <textarea
                                  rows={3}
                                  value={approachDraft}
                                  onChange={(e) => setApproachDraft(e.target.value)}
                                  maxLength={1500}
                                  placeholder="Explain how the coordinator and team select, train, coach, and hand ownership over to community focal leaders..."
                                  className="w-full px-3 py-2 text-xs sm:text-sm border border-[var(--color-forest-border)] rounded-lg bg-white focus:outline-none focus:border-[var(--color-slate-navy)]"
                                />
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingApproachProjectId(null)}
                                    className="px-3 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isMutating}
                                    onClick={() => {
                                      void saveApproachInline(link.project);
                                    }}
                                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] disabled:opacity-50"
                                  >
                                    Save Approach
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-xs sm:text-sm text-[var(--color-slate-navy-muted)] leading-relaxed max-w-3xl">
                                {link.focalRaisingApproach ||
                                  'No mentorship methodology recorded yet. Click "+ Describe Approach" to document how this team builds community leadership.'}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {addingFocalForKey === profile.coordinatorKey && (
                      <form
                        onSubmit={submitAddFocal}
                        className="p-4 bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-xl space-y-3"
                      >
                        <ProfilePhotoPicker
                          value={focalPhotoUrl}
                          name={focalName || 'New Focal Leader'}
                          label="community focal person photo"
                          tone="amber"
                          accessToken={accessToken}
                          disabled={isMutating}
                          onChange={setFocalPhotoUrl}
                          onUploadPhoto={onUploadProfilePhoto}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                          {profile.projects.length > 1 && (
                            <select
                              aria-label="Select project for community focal person"
                              value={focalProjectId}
                              onChange={(e) => setFocalProjectId(e.target.value)}
                              className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                            >
                              {profile.projects.map((l) => (
                                <option key={l.project.id} value={l.project.id}>
                                  {l.project.name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="text"
                            required
                            value={focalName}
                            onChange={(e) => setFocalName(e.target.value)}
                            placeholder="Community focal person name *"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                          <input
                            type="text"
                            value={focalRole}
                            onChange={(e) => setFocalRole(e.target.value)}
                            placeholder="Community role (e.g. Water Committee Chair)"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                          <input
                            type="text"
                            value={focalCommunity}
                            onChange={(e) => setFocalCommunity(e.target.value)}
                            placeholder="Village / Commune / Site"
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="text"
                            value={focalMentorship}
                            onChange={(e) => setFocalMentorship(e.target.value)}
                            placeholder="What they were trained/raised to lead in the community..."
                            className="flex-1 px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          />
                          <select
                            aria-label="Focal leader readiness status"
                            value={focalStatus}
                            onChange={(e) => setFocalStatus(e.target.value as FocalPersonStatus)}
                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                          >
                            {FOCAL_STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAddingFocalForKey(null)}
                              className="px-3 py-2 text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="submit"
                              disabled={isMutating}
                              className="px-3.5 py-2 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] disabled:opacity-50"
                            >
                              Save Focal Leader
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Community Focal People Table */}
                    {profile.communityFocalPeople.length === 0 ? (
                      <p className="text-xs text-[var(--color-slate-navy-muted)] py-1">
                        No community focal leaders added yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto border border-[var(--color-ivory-border)] rounded-xl">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)] font-semibold">
                            <tr>
                              <th className="py-2.5 px-3.5">Community Focal Person</th>
                              <th className="py-2.5 px-3">Community Role</th>
                              <th className="py-2.5 px-3">Village / Community Site</th>
                              <th className="py-2.5 px-3">Mentorship Focus</th>
                              <th className="py-2.5 px-3">Linked Project</th>
                              <th className="py-2.5 px-3">Readiness Stage</th>
                              {!isViewOnly && <th className="py-2.5 px-3 text-right">Actions</th>}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--color-ivory-border)]">
                            {profile.communityFocalPeople.map((fp) => {
                              const isEditingFocal =
                                editingFocalTarget?.projectId === fp.projectId &&
                                editingFocalTarget?.focalId === fp.id;

                              if (!isViewOnly && isEditingFocal) {
                                return (
                                  <tr key={`${fp.projectId}_${fp.id}`} className="bg-[var(--color-crimson-soft)]">
                                    <td colSpan={7} className="p-4">
                                      <form onSubmit={submitEditFocalPerson} className="space-y-3">
                                        <p className="text-xs font-semibold text-[var(--color-muted-crimson-dark)]">
                                          Edit Community Focal Person · {fp.name}
                                        </p>
                                        <ProfilePhotoPicker
                                          value={editFocalPhotoUrl}
                                          name={editFocalName || fp.name}
                                          label={`photo for ${fp.name}`}
                                          tone="amber"
                                          accessToken={accessToken}
                                          disabled={isMutating}
                                          onChange={setEditFocalPhotoUrl}
                                          onUploadPhoto={onUploadProfilePhoto}
                                        />
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                          {profile.projects.length > 1 && (
                                            <select
                                              aria-label="Reassign focal person project"
                                              value={editFocalProjectId}
                                              onChange={(e) => setEditFocalProjectId(e.target.value)}
                                              className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                            >
                                              {profile.projects.map((l) => (
                                                <option key={l.project.id} value={l.project.id}>
                                                  {l.project.name}
                                                </option>
                                              ))}
                                            </select>
                                          )}
                                          <input
                                            type="text"
                                            required
                                            value={editFocalName}
                                            onChange={(e) => setEditFocalName(e.target.value)}
                                            maxLength={120}
                                            placeholder="Focal person name *"
                                            aria-label="Edit focal person name"
                                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                          />
                                          <input
                                            type="text"
                                            value={editFocalRole}
                                            onChange={(e) => setEditFocalRole(e.target.value)}
                                            maxLength={120}
                                            placeholder="Community role"
                                            aria-label="Edit focal person role"
                                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                          />
                                          <input
                                            type="text"
                                            value={editFocalCommunity}
                                            onChange={(e) => setEditFocalCommunity(e.target.value)}
                                            maxLength={180}
                                            placeholder="Village / Community site"
                                            aria-label="Edit focal person community"
                                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                          />
                                        </div>
                                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                          <input
                                            type="text"
                                            value={editFocalMentorship}
                                            onChange={(e) => setEditFocalMentorship(e.target.value)}
                                            maxLength={240}
                                            placeholder="Mentorship focus"
                                            aria-label="Edit focal person mentorship focus"
                                            className="flex-1 px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                          />
                                          <select
                                            aria-label="Edit focal leader readiness status"
                                            value={editFocalStatus}
                                            onChange={(e) =>
                                              setEditFocalStatus(e.target.value as FocalPersonStatus)
                                            }
                                            className="px-3 py-2 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white"
                                          >
                                            {FOCAL_STATUS_OPTIONS.map((opt) => (
                                              <option key={opt} value={opt}>
                                                {opt}
                                              </option>
                                            ))}
                                          </select>
                                          <div className="flex items-center gap-2 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => setEditingFocalTarget(null)}
                                              className="px-3 py-1.5 text-xs font-medium text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)]"
                                            >
                                              Cancel
                                            </button>
                                            <button
                                              type="submit"
                                              disabled={isMutating}
                                              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] disabled:opacity-50"
                                            >
                                              Save Changes
                                            </button>
                                          </div>
                                        </div>
                                      </form>
                                    </td>
                                  </tr>
                                );
                              }

                              return (
                                <tr key={`${fp.projectId}_${fp.id}`} className="hover:bg-[var(--color-ivory-soft)]">
                                  <td className="py-2.5 px-3.5 font-semibold text-[var(--color-slate-navy-ink)] whitespace-nowrap">
                                    <div className="flex items-center gap-2.5">
                                      <ProfileAvatar
                                        src={fp.photoUrl}
                                        name={fp.name}
                                        accessToken={accessToken}
                                        size="sm"
                                        tone="amber"
                                      />
                                      <span>{fp.name}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 text-[var(--color-slate-navy-muted)]">
                                    {fp.role || 'Community Focal Leader'}
                                  </td>
                                  <td className="py-2.5 px-3 text-[var(--color-slate-navy-muted)]">
                                    {fp.community || 'Partner Community'}
                                  </td>
                                  <td className="py-2.5 px-3 text-[var(--color-slate-navy-muted)] max-w-xs">
                                    {fp.mentorshipFocus || '—'}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <button
                                      type="button"
                                      onClick={() => onOpenProjectEvents(fp.projectName)}
                                      className="font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] hover:underline whitespace-nowrap"
                                    >
                                      {fp.projectName}
                                    </button>
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    {!isViewOnly ? (
                                      <select
                                        aria-label={`Readiness stage for ${fp.name}`}
                                        value={fp.status}
                                        disabled={isMutating}
                                        onChange={(e) => {
                                          void updateFocalStatus(
                                            fp.projectId,
                                            fp.id,
                                            e.target.value as FocalPersonStatus
                                          );
                                        }}
                                        className="px-2 py-1 text-xs border border-[var(--color-forest-border)] rounded bg-white text-[var(--color-slate-navy)] font-medium"
                                      >
                                        {FOCAL_STATUS_OPTIONS.map((opt) => (
                                          <option key={opt} value={opt}>
                                            {opt}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <span
                                        className={`font-semibold ${
                                          fp.status === 'Handover Complete'
                                            ? 'text-[var(--color-muted-crimson)]'
                                            : 'text-[var(--color-slate-navy)]'
                                        }`}
                                      >
                                        {fp.status}
                                      </span>
                                    )}
                                  </td>
                                  {!isViewOnly && (
                                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                      <div className="inline-flex items-center gap-0.5">
                                        <button
                                          type="button"
                                          disabled={isMutating}
                                          onClick={() => openEditFocalPerson(fp)}
                                          aria-label={`Edit focal person ${fp.name}`}
                                          className="p-1 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)] rounded transition-colors"
                                        >
                                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={isMutating}
                                          onClick={() => {
                                            void removeFocalPerson(fp.projectId, fp.id);
                                          }}
                                          aria-label={`Remove focal person ${fp.name}`}
                                          className="p-1 text-[var(--color-slate-navy-muted)] hover:text-red-700 hover:bg-red-50 rounded transition-colors"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                        </button>
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>

                  {/* 5. Recent Field Events Conducted by This Coordinator's Projects */}
                  {relatedAlbums.length > 0 && (
                    <section className="pt-4 border-t border-[var(--color-ivory-border)] space-y-2.5">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-slate-navy-muted)]">
                        Recent Field Events Under {profile.coordinatorName}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {relatedAlbums.map((alb) => (
                          <button
                            key={alb.id}
                            type="button"
                            onClick={() => onOpenAlbum(alb)}
                            className="text-left p-3 rounded-lg border border-[var(--color-ivory-border)] hover:border-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)] transition-colors"
                          >
                            <p className="text-xs font-semibold text-[var(--color-slate-navy-ink)] truncate">
                              {alb.title}
                            </p>
                            <p className="text-[11px] text-[var(--color-slate-navy-muted)] truncate mt-0.5 tabular-nums">
                              {alb.program} · {formatReadableDate(alb.eventDate)} · {alb.place}
                            </p>
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
