export type AppTab = 'albums' | 'photos' | 'map' | 'teams' | 'summary' | 'sheet' | 'activity' | 'about';

export type ProjectStatus = 'Active' | 'Completed' | 'Planned';

export type FocalPersonStatus = 'Active Mentor' | 'In Training' | 'Handover Complete';

export interface ProjectTeamMember {
  id: string;
  name: string;
  role: string;
  area: string;
  focusNote?: string;
  photoUrl?: string;
}

export interface CommunityFocalPerson {
  id: string;
  name: string;
  role: string;
  community: string;
  mentorshipFocus: string;
  status: FocalPersonStatus;
  photoUrl?: string;
}

export interface NgoPage {
  id: string;
  ownerId: string;
  name: string;
  tagline: string;
  mission: string;
  headquarters: string;
  coverImageUrl: string;
  /** Ordered slideshow covers. The first entry remains the legacy primary cover. */
  coverImageUrls?: string[];
  logoUrl?: string;
  driveRootFolderId: string;
  spreadsheetId?: string;
  spreadsheetTitle?: string;
  mapLayoutJson?: string;
  shareId: string;
  isPublicShared: boolean;
  reportingNote?: string;
  /**
   * One approved target per project and reporting year. Stored with the page
   * document so the protected website, Sheets and AppSheet have one portable
   * source of truth without changing existing project records.
   */
  annualTargets?: AnnualProjectTarget[];
}

export type AnnualTargetStatus = 'Approved' | 'Draft';

export interface AnnualProjectTarget {
  /** Stable key: <project id>-<reporting year>. */
  id: string;
  projectId: string;
  reportingYear: string;
  /** Planned new / unique people reached. Returning participants are excluded. */
  targetBeneficiaries: number;
  status: AnnualTargetStatus;
  notes?: string;
  updatedBy?: string;
  updatedAtIso?: string;
}

export interface AnnualTargetFormInput {
  projectId: string;
  reportingYear: string;
  targetBeneficiaries: number;
  status: AnnualTargetStatus;
  notes?: string;
}

export interface NgoProject {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  lead: string;
  coordinatorRole?: string;
  coordinatorNote?: string;
  coordinatorPhotoUrl?: string;
  location: string;
  status: ProjectStatus;
  targetBeneficiaries: number;
  plannedBudgetUsd?: number;
  securedFundingUsd?: number;
  donorName?: string;
  description: string;
  focalRaisingApproach?: string;
  teamMembers?: ProjectTeamMember[];
  communityFocalPeople?: CommunityFocalPerson[];
}

export type FollowUpStatus =
  | 'Activity Completed'
  | 'Early Change Seen'
  | 'Verified Outcome'
  | 'Community Sustained';

export interface EventAlbum {
  id: string;
  ownerId: string;
  // The Gmail account that submitted this record through AppSheet. It is used
  // by AppSheet security filters; the archive owner remains able to see all
  // records.
  submittedBy?: string;
  title: string;
  description: string;
  eventDate: string; // YYYY-MM-DD
  place: string;
  program: string;
  beneficiariesCount: number;
  returningParticipants?: number;
  femaleCount?: number;
  maleCount?: number;
  childrenCount?: number;
  youthCount?: number;
  pwdCount?: number;
  amountSpentUsd?: number;
  donorSource?: string;
  followUpStatus?: FollowUpStatus;
  outcomeObserved?: string;
  driveFolderId: string;
  photoCount: number;
  coverPhotoUrl: string;
  createdAtIso?: string;
}

export interface AlbumPhoto {
  id: string;
  ownerId: string;
  // The Gmail account that submitted this record through AppSheet.
  submittedBy?: string;
  albumId: string;
  caption: string;
  takenDate: string; // YYYY-MM-DD
  place: string;
  imageUrl: string;
  driveFileId: string;
  driveWebViewLink: string;
  fileName: string;
  mimeType: string;
  isSharedPublic: boolean;
  // SHA-256 of the original file bytes. This is optional for historic rows
  // and lets the archive safely identify an exact re-upload even if renamed.
  contentHash?: string;
  localPreviewUrl?: string;
}

export interface AlbumFilterState {
  year: string;
  /** Two-digit event month (01–12), or all. Optional for existing callers. */
  month?: string;
  program: string;
  query: string;
  provenOnly?: boolean;
  followUpStatus?: 'all' | 'proven' | FollowUpStatus;
}

export interface OutcomeBreakdownStats {
  activityOnlyCount: number;
  earlyChangeCount: number;
  verifiedOutcomeCount: number;
  communitySustainedCount: number;
  provenResultsCount: number;
  followUpTrackedCount: number;
  documentedOutcomeNotesCount: number;
  activityOnlyBeneficiaries: number;
  earlyChangeBeneficiaries: number;
  provenResultsBeneficiaries: number;
  provenResultsRatePct: number;
}

export interface ParsedPlaceHierarchy {
  rawPlace: string;
  point?: string;
  village?: string;
  commune?: string;
  district?: string;
  province?: string;
}

export interface GeographicHierarchyBreakdown {
  totalLocations: number;
  pointsCount: number;
  villagesCount: number;
  communesCount: number;
  districtsCount: number;
  provincesCount: number;
  points: string[];
  villages: string[];
  communes: string[];
  districts: string[];
  provinces: string[];
}

export interface DemographicsTotals {
  eventsWithBreakdown: number;
  totalEvents: number;
  femaleCount: number;
  maleCount: number;
  genderReportedTotal: number;
  childrenCount: number;
  youthCount: number;
  pwdCount: number;
  totalAttendance: number;
}

export interface ProjectBudgetBreakdownRow {
  projectId: string;
  projectName: string;
  projectCode: string;
  donorName: string;
  plannedBudgetUsd: number;
  securedFundingUsd: number;
  fundingGapUsd: number;
  spentUsd: number;
  remainingBudgetUsd: number;
  overspentUsd: number;
  utilizationPct: number | null;
  fundingCoveragePct: number | null;
  status: 'Funded' | 'Funding Gap' | 'Over Budget' | 'Unbudgeted';
}

export interface DonorAllocationRow {
  donorName: string;
  projectsCount: number;
  eventsCount: number;
  securedFundingUsd: number;
  spentUsd: number;
  remainingUsd: number;
}

export interface BudgetDonorSummary {
  totalPlannedBudgetUsd: number;
  totalSecuredFundingUsd: number;
  totalFundingGapUsd: number;
  totalSpentUsd: number;
  totalRemainingBudgetUsd: number;
  totalOverspentUsd: number;
  overallUtilizationPct: number | null;
  overallFundingCoveragePct: number | null;
  projectsWithGapCount: number;
  projectsOverBudgetCount: number;
  projectBreakdown: ProjectBudgetBreakdownRow[];
  donorBreakdown: DonorAllocationRow[];
}

export interface AnnualSummaryStats {
  totalEvents: number;
  totalPhotos: number;
  uniquePlacesCount: number;
  totalBeneficiaries: number;
  totalReturningParticipants: number;
  totalAttendance: number;
  totalSpentUsd: number;
  places: string[];
  demographics: DemographicsTotals;
  outcomeSummary: OutcomeBreakdownStats;
  programBreakdown: Array<{
    program: string;
    events: number;
    photos: number;
    beneficiaries: number;
    returningParticipants: number;
  }>;
}

export interface AlbumFormInput {
  title: string;
  description: string;
  eventDate: string;
  place: string;
  program: string;
  beneficiariesCount: number;
  returningParticipants?: number;
  femaleCount?: number;
  maleCount?: number;
  childrenCount?: number;
  youthCount?: number;
  pwdCount?: number;
  amountSpentUsd?: number;
  donorSource?: string;
  followUpStatus?: FollowUpStatus;
  outcomeObserved?: string;
}

export interface ProjectFormInput {
  name: string;
  code: string;
  lead: string;
  coordinatorRole?: string;
  coordinatorNote?: string;
  coordinatorPhotoUrl?: string;
  location: string;
  status: ProjectStatus;
  targetBeneficiaries: number;
  plannedBudgetUsd?: number;
  securedFundingUsd?: number;
  donorName?: string;
  description: string;
  focalRaisingApproach?: string;
  teamMembers?: ProjectTeamMember[];
  communityFocalPeople?: CommunityFocalPerson[];
}

export type TrashItemKind = 'album' | 'photo' | 'project';

export interface TrashItem {
  id: string;
  ownerId: string;
  kind: TrashItemKind;
  title: string;
  subtitle: string;
  deletedAt: string; // ISO timestamp
  album?: EventAlbum;
  photos?: AlbumPhoto[];
  photo?: AlbumPhoto;
  parentAlbumTitle?: string;
  project?: NgoProject;
}

export type ActivityAction = 'view' | 'download' | 'print';

export type ActivityTargetType = 'archive' | 'album' | 'photo' | 'report' | 'summary';

export type ActivitySource = 'owner' | 'shared_link';

export interface ActivityEvent {
  id: string;
  ownerId: string;
  action: ActivityAction;
  targetType: ActivityTargetType;
  targetId: string;
  targetTitle: string;
  actorId: string; // Firebase UID when signed in, otherwise ''
  actorEmail: string; // Lowercase email when available, otherwise ''
  actorName: string; // Display name when available, otherwise 'Anonymous Visitor'
  visitorKey: string; // Stable privacy-safe key ('user:<uid>' or 'anon:<random>')
  sessionId: string; // Session identifier for distinguishing returning visits
  source: ActivitySource;
  occurredAt: string; // ISO-8601 timestamp
}

export type UploadItemStatus = 'pending' | 'uploading' | 'completed' | 'failed';

export interface UploadProgressItem {
  id: string;
  fileName: string;
  status: UploadItemStatus;
  progressPct: number; // 0-100
  error?: string;
}

export interface BatchUploadProgressState {
  total: number;
  completed: number;
  failed: number;
  remaining: number;
  percent: number; // 0-100 overall
  status: 'idle' | 'uploading' | 'completed' | 'partial' | 'failed';
  currentFileName: string;
  items: UploadProgressItem[];
}
