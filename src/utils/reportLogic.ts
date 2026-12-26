import type {
  AnnualProjectTarget,
  AnnualTargetFormInput,
  AnnualTargetStatus,
  AlbumFilterState,
  AlbumFormInput,
  AlbumPhoto,
  AnnualSummaryStats,
  BudgetDonorSummary,
  CommunityFocalPerson,
  DemographicsTotals,
  DonorAllocationRow,
  EventAlbum,
  FocalPersonStatus,
  FollowUpStatus,
  GeographicHierarchyBreakdown,
  NgoPage,
  NgoProject,
  OutcomeBreakdownStats,
  ParsedPlaceHierarchy,
  ProjectBudgetBreakdownRow,
  ProjectFormInput,
  ProjectStatus,
  ProjectTeamMember,
} from '../types';

export const PROGRAM_OPTIONS = [
  'Clean Water',
  'Community Health',
  'Rural Literacy',
  'Agroforestry',
  'Emergency Relief',
  'Youth & Women',
] as const;

export const FOLLOW_UP_STATUS_OPTIONS: readonly FollowUpStatus[] = [
  'Activity Completed',
  'Early Change Seen',
  'Verified Outcome',
  'Community Sustained',
] as const;

export interface FollowUpStatusGuideEntry {
  stageNumber: number;
  timing: string;
  shortLabel: string;
  whenToUse: string;
  whatToRecord: string;
  requiresOutcomeNote: boolean;
  exampleNote: string;
}

export const FOLLOW_UP_STATUS_GUIDE: Record<FollowUpStatus, FollowUpStatusGuideEntry> = {
  'Activity Completed': {
    stageNumber: 1,
    timing: 'Day 1 · Event Day',
    shortLabel: 'Stage 1 — Activity Delivered',
    whenToUse: 'Choose this on event day when your team completes a training, distribution, checkup, or handover.',
    whatToRecord: 'Write what your team delivered in Field Report Description. Leave Outcome / Change Observed blank until a follow-up visit.',
    requiresOutcomeNote: false,
    exampleNote: 'Optional on event day — revisit this album after your 2–8 week follow-up visit.',
  },
  'Early Change Seen': {
    stageNumber: 2,
    timing: 'Weeks 1–8 · First Check-In',
    shortLabel: 'Stage 2 — Early Change Seen',
    whenToUse: 'Choose this on a follow-up check when community members start practicing skills, adopting tools, or returning.',
    whatToRecord: 'Required: Describe the early behavior, attendance change, or initial feedback in Outcome / Change Observed.',
    requiresOutcomeNote: true,
    exampleNote: 'e.g., 3 weeks later, 28 of 35 households filter drinking water daily and attend the refresher check-in.',
  },
  'Verified Outcome': {
    stageNumber: 3,
    timing: 'Months 2–6 · Measured Result',
    shortLabel: 'Stage 3 — Verified Outcome',
    whenToUse: 'Choose this when follow-up visits, tests, or school/clinic logs prove measurable improvement.',
    whatToRecord: 'Required: Enter concrete figures, test results, or verified changes in Outcome / Change Observed.',
    requiresOutcomeNote: true,
    exampleNote: 'e.g., At 90 days, clinic logs show waterborne cases fell by 45% and all 3 water points pass safety checks.',
  },
  'Community Sustained': {
    stageNumber: 4,
    timing: 'Months 6–12+ · Locally Led',
    shortLabel: 'Stage 4 — Community Sustained',
    whenToUse: 'Choose this when local leaders, committees, or families run, fund, or maintain the work on their own.',
    whatToRecord: 'Required: Explain how local focal people or community groups sustain the result without NGO help.',
    requiresOutcomeNote: true,
    exampleNote: 'e.g., 8 months after handover, the village water committee collects monthly dues and funds repairs locally.',
  },
};

const VALID_FOLLOW_UP_STATUSES = new Set<FollowUpStatus>(FOLLOW_UP_STATUS_OPTIONS);

export function normalizeFollowUpStatus(raw: string | undefined): FollowUpStatus {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return 'Activity Completed';
  if (VALID_FOLLOW_UP_STATUSES.has(trimmed as FollowUpStatus)) {
    return trimmed as FollowUpStatus;
  }
  const lower = trimmed.toLowerCase();
  if (lower.includes('sustain')) return 'Community Sustained';
  if (lower.includes('verif') || lower === 'proven' || lower === 'outcome') {
    return 'Verified Outcome';
  }
  if (lower.includes('early') || lower.includes('emerging') || lower.includes('initial')) {
    return 'Early Change Seen';
  }
  return 'Activity Completed';
}

export function isProvenOutcomeStatus(status: FollowUpStatus | undefined): boolean {
  const normalized = normalizeFollowUpStatus(status);
  return normalized === 'Verified Outcome' || normalized === 'Community Sustained';
}

export function hasFollowUpProgress(status: FollowUpStatus | undefined): boolean {
  return normalizeFollowUpStatus(status) !== 'Activity Completed';
}

export function getAlbumFormCompletenessHints(input: {
  place: string;
  beneficiariesCount: number;
  returningParticipants?: number;
  femaleCount?: number;
  maleCount?: number;
  childrenCount?: number;
  youthCount?: number;
  pwdCount?: number;
  followUpStatus?: FollowUpStatus;
  outcomeObserved?: string;
}): string[] {
  const hints: string[] = [];
  const trimmedPlace = input.place.trim();
  const status = normalizeFollowUpStatus(input.followUpStatus);
  const outcome = (input.outcomeObserved ?? '').trim();
  const newCount = Number.isFinite(input.beneficiariesCount) ? input.beneficiariesCount : 0;
  const returningCount = Number.isFinite(input.returningParticipants ?? 0)
    ? input.returningParticipants ?? 0
    : 0;
  const totalAttendance = Math.max(0, newCount) + Math.max(0, returningCount);
  const femaleCount = Number.isFinite(input.femaleCount ?? 0) ? Math.max(0, input.femaleCount ?? 0) : 0;
  const maleCount = Number.isFinite(input.maleCount ?? 0) ? Math.max(0, input.maleCount ?? 0) : 0;

  if (trimmedPlace.length > 0 && !trimmedPlace.includes(',')) {
    hints.push(
      'Location tip: Separate levels with commas (Point, Village, District, Province, Country) so Project Locations groups cleanly.'
    );
  }
  if (newCount <= 0 && returningCount <= 0) {
    hints.push(
      'Attendance check: Both New / Unique Reached and Returning Participants are 0. Confirm no headcount was missed.'
    );
  }
  if (totalAttendance > 0 && femaleCount + maleCount > totalAttendance) {
    hints.push(
      `Disaggregation check: Female (${femaleCount.toLocaleString()}) + Male (${maleCount.toLocaleString()}) exceeds Total Attendance (${totalAttendance.toLocaleString()}).`
    );
  }
  if (status === 'Activity Completed' && outcome.length >= 5) {
    hints.push(
      'You entered an Outcome / Change Observed note while Follow-Up Status is still "Activity Completed". Update the status to "Early Change Seen", "Verified Outcome", or "Community Sustained" if this reflects a follow-up check.'
    );
  }
  return hints;
}

export const MAX_COVER_IMAGES = 12;

/**
 * Keeps page cover images safe, ordered, and backwards-compatible with the
 * original single-cover field. The first image is always the primary fallback.
 */
export function normalizeCoverImageUrls(
  rawUrls: unknown,
  fallbackUrl: string = ''
): string[] {
  const source = Array.isArray(rawUrls) ? rawUrls : [];
  const hasExplicitCover = source.some(
    (value) => typeof value === 'string' && value.trim().length > 0
  );
  const candidates = hasExplicitCover ? source : [fallbackUrl];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const value of candidates) {
    if (typeof value !== 'string') continue;
    const url = value.trim().slice(0, 1000);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    urls.push(url);
    if (urls.length >= MAX_COVER_IMAGES) break;
  }
  return urls;
}

export function getPageCoverImageUrls(page: NgoPage): string[] {
  return normalizeCoverImageUrls(page.coverImageUrls, page.coverImageUrl);
}

export function buildProjectLookup(projects: NgoProject[]): Map<string, NgoProject> {
  const lookup = new Map<string, NgoProject>();
  for (const proj of projects) {
    const nameKey = proj.name.trim().toLowerCase();
    if (nameKey && !lookup.has(nameKey)) {
      lookup.set(nameKey, proj);
    }
  }
  for (const proj of projects) {
    const codeKey = proj.code.trim().toLowerCase();
    if (codeKey && !lookup.has(codeKey)) {
      lookup.set(codeKey, proj);
    }
  }
  return lookup;
}

export function resolveCanonicalProgramName(
  program: string,
  projects: NgoProject[] = []
): string {
  const clean = program.trim();
  if (!clean) return 'General Field Work';
  if (projects.length > 0) {
    const match = buildProjectLookup(projects).get(clean.toLowerCase());
    if (match && match.name.trim()) {
      return match.name.trim();
    }
  }
  return clean;
}

export function getProjectNamesList(projects: NgoProject[], albums: EventAlbum[]): string[] {
  const names = new Set<string>();
  const lookup = buildProjectLookup(projects);
  for (const p of projects) {
    if (p.name.trim()) names.add(p.name.trim());
  }
  for (const a of albums) {
    const raw = a.program.trim();
    if (!raw) continue;
    const canonical = lookup.get(raw.toLowerCase())?.name.trim() || raw;
    names.add(canonical);
  }
  if (names.size === 0) {
    for (const def of PROGRAM_OPTIONS) names.add(def);
  }
  return Array.from(names);
}

export function getAvailableYears(albums: EventAlbum[]): string[] {
  const years = new Set<string>();
  for (const album of albums) {
    if (album.eventDate && album.eventDate.length >= 4) {
      years.add(album.eventDate.slice(0, 4));
    }
  }
  return Array.from(years).sort((a, b) => b.localeCompare(a));
}

const KNOWN_CAMBODIAN_PROVINCES = [
  'phnom penh',
  'siem reap',
  'kampong cham',
  'battambang',
  'kandal',
  'kampot',
  'takeo',
  'preah vihear',
  'pursat',
  'kampong thom',
  'kampong chhnang',
  'kampong speu',
  'prey veng',
  'svay rieng',
  'banteay meanchey',
  'koh kong',
  'kratie',
  'stung treng',
  'ratanakiri',
  'mondulkiri',
  'oddar meanchey',
  'pailin',
  'kep',
  'preah sihanouk',
  'tboung khmum',
];

export function parsePlaceHierarchy(rawPlace: string): ParsedPlaceHierarchy {
  const clean = String(rawPlace ?? '').trim();
  if (!clean) return { rawPlace: '' };

  const segments = clean
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let point: string | undefined;
  let village: string | undefined;
  let commune: string | undefined;
  let district: string | undefined;
  let province: string | undefined;

  // Single-string handling (no commas)
  if (segments.length === 1) {
    const singleLower = clean.toLowerCase();
    for (const prov of KNOWN_CAMBODIAN_PROVINCES) {
      if (singleLower.includes(prov)) {
        province = prov
          .split(' ')
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
        const remainder = clean
          .replace(new RegExp(prov, 'i'), '')
          .replace(/^[\s,·\-/]+|[\s,·\-/]+$/g, '')
          .trim();
        if (remainder) {
          point = remainder;
        }
        break;
      }
    }
    if (!province) {
      if (singleLower.includes('province') || singleLower.includes('khaet')) {
        province = clean;
      } else if (singleLower.includes('district') || singleLower.includes('srok')) {
        district = clean;
      } else {
        point = clean;
      }
    }
    return {
      rawPlace: clean,
      point,
      village,
      commune,
      district,
      province,
    };
  }

  // Multi-segment handling (comma-separated hierarchy)
  const unassigned: string[] = [];

  for (const seg of segments) {
    const lower = seg.toLowerCase();
    if (
      !province &&
      (lower.includes('province') ||
        lower.includes('khaet') ||
        lower.includes('capital') ||
        KNOWN_CAMBODIAN_PROVINCES.some((p) => lower.includes(p)) ||
        lower === 'cambodia' ||
        lower === 'uganda')
    ) {
      province = seg;
    } else if (
      !district &&
      (lower.includes('district') ||
        lower.includes('srok') ||
        lower.includes('khan') ||
        lower.includes('krong'))
    ) {
      district = seg;
    } else if (
      !commune &&
      (lower.includes('commune') ||
        lower.includes('khum') ||
        lower.includes('sangkat'))
    ) {
      commune = seg;
    } else if (
      !village &&
      (lower.includes('village') ||
        lower.includes('phum') ||
        lower.includes('sector'))
    ) {
      village = seg;
    } else if (
      !point &&
      (lower.includes('school') ||
        lower.includes('clinic') ||
        lower.includes('health') ||
        lower.includes('center') ||
        lower.includes('centre') ||
        lower.includes('hall') ||
        lower.includes('station') ||
        lower.includes('tapstand') ||
        lower.includes('plot') ||
        lower.includes('pavilion') ||
        lower.includes('hospital') ||
        lower.includes('wat') ||
        lower.includes('pagoda') ||
        lower.includes('compound') ||
        lower.includes('well') ||
        lower.includes('riverbank') ||
        lower.includes('square'))
    ) {
      point = seg;
    } else {
      unassigned.push(seg);
    }
  }

  // Fill in remaining unassigned based on positional order (smallest to largest: Point, Village, Commune, District, Province)
  if (!province && unassigned.length > 0) {
    province = unassigned.pop();
  }
  if (!district && unassigned.length > 0) {
    district = unassigned.pop();
  }
  if (!commune && unassigned.length > 0 && segments.length >= 4) {
    commune = unassigned.pop();
  }
  if (!village && unassigned.length > 0) {
    village = unassigned.pop();
  }
  if (!point && unassigned.length > 0) {
    point = unassigned.shift();
  }

  if (!point && clean) {
    point = segments[0] || clean;
  }

  return {
    rawPlace: clean,
    point,
    village,
    commune,
    district,
    province,
  };
}

export function computeGeographicHierarchy(albums: EventAlbum[]): GeographicHierarchyBreakdown {
  const pointsMap = new Map<string, string>();
  const villagesMap = new Map<string, string>();
  const communesMap = new Map<string, string>();
  const districtsMap = new Map<string, string>();
  const provincesMap = new Map<string, string>();
  const uniquePlaces = new Set<string>();

  for (const alb of albums) {
    const raw = (alb.place || '').trim();
    if (!raw) continue;
    uniquePlaces.add(raw);

    const parsed = parsePlaceHierarchy(raw);
    if (parsed.point) {
      const key = parsed.point.toLowerCase();
      if (!pointsMap.has(key)) pointsMap.set(key, parsed.point);
    }
    if (parsed.village) {
      const key = parsed.village.toLowerCase();
      if (!villagesMap.has(key)) villagesMap.set(key, parsed.village);
    }
    if (parsed.commune) {
      const key = parsed.commune.toLowerCase();
      if (!communesMap.has(key)) communesMap.set(key, parsed.commune);
    }
    if (parsed.district) {
      const key = parsed.district.toLowerCase();
      if (!districtsMap.has(key)) districtsMap.set(key, parsed.district);
    }
    if (parsed.province) {
      const key = parsed.province.toLowerCase();
      if (!provincesMap.has(key)) provincesMap.set(key, parsed.province);
    }
  }

  const points = Array.from(pointsMap.values()).sort((a, b) => a.localeCompare(b));
  const villages = Array.from(villagesMap.values()).sort((a, b) => a.localeCompare(b));
  const communes = Array.from(communesMap.values()).sort((a, b) => a.localeCompare(b));
  const districts = Array.from(districtsMap.values()).sort((a, b) => a.localeCompare(b));
  const provinces = Array.from(provincesMap.values()).sort((a, b) => a.localeCompare(b));

  return {
    totalLocations: uniquePlaces.size,
    pointsCount: points.length,
    villagesCount: villages.length,
    communesCount: communes.length,
    districtsCount: districts.length,
    provincesCount: provinces.length,
    points,
    villages,
    communes,
    districts,
    provinces,
  };
}

export function filterAndSortAlbums(
  albums: EventAlbum[],
  filters: AlbumFilterState,
  projects: NgoProject[] = []
): EventAlbum[] {
  const q = filters.query.trim().toLowerCase();
  const targetProgramKey =
    filters.program !== 'all'
      ? resolveCanonicalProgramName(filters.program, projects).toLowerCase()
      : null;

  return albums
    .filter((album) => {
      if (filters.year !== 'all' && !album.eventDate.startsWith(filters.year)) {
        return false;
      }
      if (
        filters.month &&
        filters.month !== 'all' &&
        album.eventDate.slice(5, 7) !== filters.month
      ) {
        return false;
      }
      if (targetProgramKey !== null) {
        const albumProgramKey = resolveCanonicalProgramName(
          album.program,
          projects
        ).toLowerCase();
        if (albumProgramKey !== targetProgramKey) {
          return false;
        }
      }
      if (filters.provenOnly && !isProvenOutcomeStatus(album.followUpStatus)) {
        return false;
      }
      if (filters.followUpStatus && filters.followUpStatus !== 'all') {
        if (filters.followUpStatus === 'proven') {
          if (!isProvenOutcomeStatus(album.followUpStatus)) return false;
        } else if (normalizeFollowUpStatus(album.followUpStatus) !== filters.followUpStatus) {
          return false;
        }
      }
      if (q.length > 0) {
        const canonicalProj = resolveCanonicalProgramName(album.program, projects);
        const followUpLabel = normalizeFollowUpStatus(album.followUpStatus);
        const hay = `${album.title} ${album.description} ${album.place} ${album.program} ${canonicalProj} ${followUpLabel} ${album.outcomeObserved ?? ''}`.toLowerCase();
        if (!hay.includes(q)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
}

export function computeDemographicsTotals(albums: EventAlbum[]): DemographicsTotals {
  let eventsWithBreakdown = 0;
  let femaleCount = 0;
  let maleCount = 0;
  let childrenCount = 0;
  let youthCount = 0;
  let pwdCount = 0;
  let totalAttendance = 0;

  for (const album of albums) {
    const f = Number.isFinite(album.femaleCount) ? Math.max(0, Math.round(album.femaleCount!)) : 0;
    const m = Number.isFinite(album.maleCount) ? Math.max(0, Math.round(album.maleCount!)) : 0;
    const c = Number.isFinite(album.childrenCount) ? Math.max(0, Math.round(album.childrenCount!)) : 0;
    const y = Number.isFinite(album.youthCount) ? Math.max(0, Math.round(album.youthCount!)) : 0;
    const p = Number.isFinite(album.pwdCount) ? Math.max(0, Math.round(album.pwdCount!)) : 0;
    const ben = Number.isFinite(album.beneficiariesCount) ? Math.max(0, Math.round(album.beneficiariesCount)) : 0;
    const ret = Number.isFinite(album.returningParticipants)
      ? Math.max(0, Math.round(album.returningParticipants!))
      : 0;

    if (f > 0 || m > 0 || c > 0 || y > 0 || p > 0) {
      eventsWithBreakdown += 1;
    }
    femaleCount += f;
    maleCount += m;
    childrenCount += c;
    youthCount += y;
    pwdCount += p;
    totalAttendance += ben + ret;
  }

  return {
    eventsWithBreakdown,
    totalEvents: albums.length,
    femaleCount,
    maleCount,
    genderReportedTotal: femaleCount + maleCount,
    childrenCount,
    youthCount,
    pwdCount,
    totalAttendance,
  };
}

function sanitizeUsdAmount(raw: unknown): number {
  const num = Number(raw ?? 0);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.round(num * 100) / 100;
}

export function formatCurrencyUsd(amount: number | undefined): string {
  const clean = Number.isFinite(amount) ? Math.round((amount ?? 0) * 100) / 100 : 0;
  const hasCents = Math.abs(clean % 1) > 0.001;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(clean);
}

export function computeBudgetAndDonorSummary(
  projects: NgoProject[],
  albums: EventAlbum[],
  year: string = 'all',
  program: string = 'all',
  month: string = 'all'
): BudgetDonorSummary {
  const filteredAlbums = filterAndSortAlbums(
    albums,
    { year, month, program, query: '' },
    projects
  );
  const projectByKey = buildProjectLookup(projects);
  const targetProgramKey =
    program !== 'all'
      ? resolveCanonicalProgramName(program, projects).toLowerCase()
      : null;
  const scopedProjects =
    targetProgramKey === null
      ? projects
      : projects.filter((p) => p.name.trim().toLowerCase() === targetProgramKey);

  const spentByProjectKey = new Map<string, { displayName: string; spentUsd: number }>();
  for (const alb of filteredAlbums) {
    const spent = sanitizeUsdAmount(alb.amountSpentUsd);
    const rawProgram = alb.program.trim() || 'General Field Work';
    const matched = projectByKey.get(rawProgram.toLowerCase()) ?? null;
    const key = matched ? matched.name.trim().toLowerCase() : rawProgram.toLowerCase();
    const prev = spentByProjectKey.get(key) ?? {
      displayName: matched?.name.trim() || rawProgram,
      spentUsd: 0,
    };
    prev.spentUsd = Math.round((prev.spentUsd + spent) * 100) / 100;
    spentByProjectKey.set(key, prev);
  }

  const projectBreakdown: ProjectBudgetBreakdownRow[] = [];
  const coveredProjectKeys = new Set<string>();

  for (const proj of scopedProjects) {
    const key = proj.name.trim().toLowerCase();
    if (!key) continue;
    coveredProjectKeys.add(key);
    const plannedBudgetUsd = sanitizeUsdAmount(proj.plannedBudgetUsd);
    const securedFundingUsd = sanitizeUsdAmount(proj.securedFundingUsd);
    const fundingGapUsd = Math.round(Math.max(0, plannedBudgetUsd - securedFundingUsd) * 100) / 100;
    const spentUsd = spentByProjectKey.get(key)?.spentUsd ?? 0;
    const budgetBasis = plannedBudgetUsd > 0 ? plannedBudgetUsd : securedFundingUsd;
    const remainingBudgetUsd =
      budgetBasis > 0 ? Math.round(Math.max(0, budgetBasis - spentUsd) * 100) / 100 : 0;
    const overspentUsd =
      budgetBasis > 0 ? Math.round(Math.max(0, spentUsd - budgetBasis) * 100) / 100 : 0;
    const utilizationPct = budgetBasis > 0 ? Math.round((spentUsd / budgetBasis) * 100) : null;
    const fundingCoveragePct =
      plannedBudgetUsd > 0 ? Math.round((securedFundingUsd / plannedBudgetUsd) * 100) : null;

    let status: ProjectBudgetBreakdownRow['status'] = 'Unbudgeted';
    if (overspentUsd > 0) status = 'Over Budget';
    else if (fundingGapUsd > 0) status = 'Funding Gap';
    else if (plannedBudgetUsd > 0 || securedFundingUsd > 0 || spentUsd > 0) status = 'Funded';

    projectBreakdown.push({
      projectId: proj.id,
      projectName: proj.name.trim(),
      projectCode: proj.code.trim(),
      donorName: (proj.donorName ?? '').trim(),
      plannedBudgetUsd,
      securedFundingUsd,
      fundingGapUsd,
      spentUsd,
      remainingBudgetUsd,
      overspentUsd,
      utilizationPct,
      fundingCoveragePct,
      status,
    });
  }

  for (const [key, entry] of spentByProjectKey.entries()) {
    if (coveredProjectKeys.has(key) || entry.spentUsd <= 0) continue;
    projectBreakdown.push({
      projectId: '',
      projectName: entry.displayName,
      projectCode: '',
      donorName: '',
      plannedBudgetUsd: 0,
      securedFundingUsd: 0,
      fundingGapUsd: 0,
      spentUsd: entry.spentUsd,
      remainingBudgetUsd: 0,
      overspentUsd: 0,
      utilizationPct: null,
      fundingCoveragePct: null,
      status: 'Funded',
    });
  }

  projectBreakdown.sort(
    (a, b) =>
      b.fundingGapUsd - a.fundingGapUsd ||
      b.plannedBudgetUsd - a.plannedBudgetUsd ||
      b.spentUsd - a.spentUsd ||
      a.projectName.localeCompare(b.projectName)
  );

  const donorBuckets = new Map<
    string,
    {
      donorName: string;
      projectsCount: number;
      eventsCount: number;
      securedFundingUsd: number;
      spentUsd: number;
    }
  >();

  for (const proj of scopedProjects) {
    const donorLabel = (proj.donorName ?? '').trim();
    const secured = sanitizeUsdAmount(proj.securedFundingUsd);
    if (!donorLabel && secured <= 0) continue;
    const key = (donorLabel || 'Unassigned / General Fund').toLowerCase();
    const bucket = donorBuckets.get(key) ?? {
      donorName: donorLabel || 'Unassigned / General Fund',
      projectsCount: 0,
      eventsCount: 0,
      securedFundingUsd: 0,
      spentUsd: 0,
    };
    bucket.projectsCount += 1;
    bucket.securedFundingUsd = Math.round((bucket.securedFundingUsd + secured) * 100) / 100;
    donorBuckets.set(key, bucket);
  }

  for (const alb of filteredAlbums) {
    const spent = sanitizeUsdAmount(alb.amountSpentUsd);
    const matchedProj = projectByKey.get((alb.program ?? '').trim().toLowerCase()) ?? null;
    const donorLabel =
      (alb.donorSource ?? '').trim() ||
      (matchedProj?.donorName ?? '').trim() ||
      '';
    if (!donorLabel && spent <= 0) continue;
    const displayDonor = donorLabel || 'Unassigned / General Fund';
    const key = displayDonor.toLowerCase();
    const bucket = donorBuckets.get(key) ?? {
      donorName: displayDonor,
      projectsCount: 0,
      eventsCount: 0,
      securedFundingUsd: 0,
      spentUsd: 0,
    };
    bucket.eventsCount += 1;
    bucket.spentUsd = Math.round((bucket.spentUsd + spent) * 100) / 100;
    donorBuckets.set(key, bucket);
  }

  const donorBreakdown: DonorAllocationRow[] = Array.from(donorBuckets.values())
    .map((entry) => ({
      donorName: entry.donorName,
      projectsCount: entry.projectsCount,
      eventsCount: entry.eventsCount,
      securedFundingUsd: entry.securedFundingUsd,
      spentUsd: entry.spentUsd,
      remainingUsd: Math.round((entry.securedFundingUsd - entry.spentUsd) * 100) / 100,
    }))
    .sort(
      (a, b) =>
        Math.max(b.securedFundingUsd, b.spentUsd) - Math.max(a.securedFundingUsd, a.spentUsd) ||
        a.donorName.localeCompare(b.donorName)
    );

  const totalPlannedBudgetUsd = Math.round(
    projectBreakdown.reduce((acc, row) => acc + row.plannedBudgetUsd, 0) * 100
  ) / 100;
  const totalSecuredFundingUsd = Math.round(
    projectBreakdown.reduce((acc, row) => acc + row.securedFundingUsd, 0) * 100
  ) / 100;
  const totalFundingGapUsd = Math.round(
    projectBreakdown.reduce((acc, row) => acc + row.fundingGapUsd, 0) * 100
  ) / 100;
  const totalSpentUsd = Math.round(
    projectBreakdown.reduce((acc, row) => acc + row.spentUsd, 0) * 100
  ) / 100;
  const totalBudgetBasis =
    totalPlannedBudgetUsd > 0 ? totalPlannedBudgetUsd : totalSecuredFundingUsd;
  const totalRemainingBudgetUsd =
    totalBudgetBasis > 0
      ? Math.round(Math.max(0, totalBudgetBasis - totalSpentUsd) * 100) / 100
      : 0;
  const totalOverspentUsd =
    totalBudgetBasis > 0
      ? Math.round(Math.max(0, totalSpentUsd - totalBudgetBasis) * 100) / 100
      : 0;

  return {
    totalPlannedBudgetUsd,
    totalSecuredFundingUsd,
    totalFundingGapUsd,
    totalSpentUsd,
    totalRemainingBudgetUsd,
    totalOverspentUsd,
    overallUtilizationPct:
      totalBudgetBasis > 0 ? Math.round((totalSpentUsd / totalBudgetBasis) * 100) : null,
    overallFundingCoveragePct:
      totalPlannedBudgetUsd > 0
        ? Math.round((totalSecuredFundingUsd / totalPlannedBudgetUsd) * 100)
        : null,
    projectsWithGapCount: projectBreakdown.filter((r) => r.fundingGapUsd > 0).length,
    projectsOverBudgetCount: projectBreakdown.filter((r) => r.overspentUsd > 0).length,
    projectBreakdown,
    donorBreakdown,
  };
}

export function computeAnnualSummaryStats(
  albums: EventAlbum[],
  photos: AlbumPhoto[],
  year: string,
  program: string = 'all',
  projects: NgoProject[] = [],
  month: string = 'all'
): AnnualSummaryStats {
  const filteredAlbums = filterAndSortAlbums(
    albums,
    {
      year,
      month,
      program,
      query: '',
    },
    projects
  );
  const albumIds = new Set(filteredAlbums.map((a) => a.id));
  const filteredPhotos = photos.filter((p) => albumIds.has(p.albumId));

  const placeSet = new Set<string>();
  const programMap = new Map<
    string,
    {
      program: string;
      events: number;
      photos: number;
      beneficiaries: number;
      returningParticipants: number;
    }
  >();

  let totalBeneficiaries = 0;
  let totalReturningParticipants = 0;
  let totalSpentUsd = 0;
  let activityOnlyCount = 0;
  let earlyChangeCount = 0;
  let verifiedOutcomeCount = 0;
  let communitySustainedCount = 0;
  let documentedOutcomeNotesCount = 0;
  let activityOnlyBeneficiaries = 0;
  let earlyChangeBeneficiaries = 0;
  let provenResultsBeneficiaries = 0;

  for (const album of filteredAlbums) {
    const cleanPlace = album.place.trim();
    if (cleanPlace) {
      placeSet.add(cleanPlace);
    }
    const ben = Number.isFinite(album.beneficiariesCount)
      ? Math.max(0, Math.round(album.beneficiariesCount))
      : 0;
    const ret = Number.isFinite(album.returningParticipants)
      ? Math.max(0, Math.round(album.returningParticipants!))
      : 0;
    totalBeneficiaries += ben;
    totalReturningParticipants += ret;
    totalSpentUsd = Math.round((totalSpentUsd + sanitizeUsdAmount(album.amountSpentUsd)) * 100) / 100;

    const status = normalizeFollowUpStatus(album.followUpStatus);
    if (status === 'Community Sustained') {
      communitySustainedCount += 1;
      provenResultsBeneficiaries += ben;
    } else if (status === 'Verified Outcome') {
      verifiedOutcomeCount += 1;
      provenResultsBeneficiaries += ben;
    } else if (status === 'Early Change Seen') {
      earlyChangeCount += 1;
      earlyChangeBeneficiaries += ben;
    } else {
      activityOnlyCount += 1;
      activityOnlyBeneficiaries += ben;
    }
    if ((album.outcomeObserved ?? '').trim().length > 0) {
      documentedOutcomeNotesCount += 1;
    }

    const canonicalProgram = resolveCanonicalProgramName(album.program, projects);
    const existing = programMap.get(canonicalProgram) ?? {
      program: canonicalProgram,
      events: 0,
      photos: 0,
      beneficiaries: 0,
      returningParticipants: 0,
    };
    existing.events += 1;
    existing.beneficiaries += ben;
    existing.returningParticipants += ret;
    programMap.set(canonicalProgram, existing);
  }

  const albumProgramLookup = new Map<string, string>();
  for (const album of filteredAlbums) {
    albumProgramLookup.set(
      album.id,
      resolveCanonicalProgramName(album.program, projects)
    );
  }

  for (const photo of filteredPhotos) {
    const prog = albumProgramLookup.get(photo.albumId);
    if (prog) {
      const entry = programMap.get(prog);
      if (entry) {
        entry.photos += 1;
      }
    }
  }

  const programBreakdown = Array.from(programMap.values()).sort(
    (a, b) => b.events - a.events || a.program.localeCompare(b.program)
  );

  const provenResultsCount = verifiedOutcomeCount + communitySustainedCount;
  const followUpTrackedCount = earlyChangeCount + provenResultsCount;
  const provenResultsRatePct =
    filteredAlbums.length > 0
      ? Math.round((provenResultsCount / filteredAlbums.length) * 100)
      : 0;

  const outcomeSummary: OutcomeBreakdownStats = {
    activityOnlyCount,
    earlyChangeCount,
    verifiedOutcomeCount,
    communitySustainedCount,
    provenResultsCount,
    followUpTrackedCount,
    documentedOutcomeNotesCount,
    activityOnlyBeneficiaries,
    earlyChangeBeneficiaries,
    provenResultsBeneficiaries,
    provenResultsRatePct,
  };

  return {
    totalEvents: filteredAlbums.length,
    totalPhotos: filteredPhotos.length,
    uniquePlacesCount: placeSet.size,
    totalBeneficiaries,
    totalReturningParticipants,
    totalAttendance: totalBeneficiaries + totalReturningParticipants,
    totalSpentUsd,
    places: Array.from(placeSet).sort((a, b) => a.localeCompare(b)),
    demographics: computeDemographicsTotals(filteredAlbums),
    outcomeSummary,
    programBreakdown,
  };
}

export interface SingleAlbumReportSummary {
  albumPhotos: AlbumPhoto[];
  photoCount: number;
  locations: string[];
  dateRangeLabel: string;
}

export function computeSingleAlbumReportSummary(
  album: EventAlbum,
  photos: AlbumPhoto[]
): SingleAlbumReportSummary {
  const albumPhotos = photos.filter((p) => p.albumId === album.id);
  const locationSet = new Set<string>();
  const eventPlace = album.place.trim();
  if (eventPlace) {
    locationSet.add(eventPlace);
  }
  const dateSet = new Set<string>();
  if (album.eventDate) {
    dateSet.add(album.eventDate);
  }

  for (const photo of albumPhotos) {
    const pPlace = photo.place.trim();
    if (pPlace) {
      locationSet.add(pPlace);
    }
    if (photo.takenDate && /^\d{4}-\d{2}-\d{2}$/.test(photo.takenDate)) {
      dateSet.add(photo.takenDate);
    }
  }

  const sortedDates = Array.from(dateSet).sort((a, b) => a.localeCompare(b));
  const dateRangeLabel =
    sortedDates.length > 1
      ? `${formatReadableDate(sortedDates[0])} – ${formatReadableDate(sortedDates[sortedDates.length - 1])}`
      : formatReadableDate(album.eventDate);

  return {
    albumPhotos,
    photoCount: albumPhotos.length,
    locations: Array.from(locationSet),
    dateRangeLabel,
  };
}

export function validateAlbumInput(input: AlbumFormInput): string | null {
  const title = input.title.trim();
  const description = input.description.trim();
  const place = input.place.trim();
  const program = input.program.trim();

  if (title.length < 1 || title.length > 160) {
    return 'Event title must be between 1 and 160 characters.';
  }
  if (description.length < 1 || description.length > 2500) {
    return 'Event description must be between 1 and 2,500 characters.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.eventDate)) {
    return 'Please select a valid event date (YYYY-MM-DD).';
  }
  if (place.length < 1 || place.length > 180) {
    return 'Event place/location must be between 1 and 180 characters.';
  }
  if (program.length < 1 || program.length > 120) {
    return 'Project name is required (max 120 characters).';
  }
  if (!Number.isFinite(input.beneficiariesCount) || input.beneficiariesCount < 0) {
    return 'New / unique people reached must be zero or a positive number.';
  }
  if (
    input.returningParticipants !== undefined &&
    (!Number.isFinite(input.returningParticipants) || input.returningParticipants < 0)
  ) {
    return 'Returning participants must be zero or a positive number.';
  }
  const optionalNonNegCounts: Array<[number | undefined, string]> = [
    [input.femaleCount, 'Female participants'],
    [input.maleCount, 'Male participants'],
    [input.childrenCount, 'Children'],
    [input.youthCount, 'Youth'],
    [input.pwdCount, 'Persons with disabilities (PwD)'],
    [input.amountSpentUsd, 'Amount spent (USD)'],
  ];
  for (const [val, label] of optionalNonNegCounts) {
    if (val !== undefined && (!Number.isFinite(val) || val < 0)) {
      return `${label} must be zero or a positive number.`;
    }
  }
  if ((input.donorSource ?? '').trim().length > 160) {
    return 'Donor / grant source must be 160 characters or fewer.';
  }
  if (
    input.followUpStatus !== undefined &&
    !VALID_FOLLOW_UP_STATUSES.has(input.followUpStatus)
  ) {
    return 'Follow-up status must be Activity Completed, Early Change Seen, Verified Outcome, or Community Sustained.';
  }
  const normalizedStatus =
    input.followUpStatus !== undefined
      ? normalizeFollowUpStatus(input.followUpStatus)
      : 'Activity Completed';
  const outcomeObserved = (input.outcomeObserved ?? '').trim();
  if (outcomeObserved.length > 1500) {
    return 'Outcome / change observed must be 1,500 characters or fewer.';
  }
  if (normalizedStatus !== 'Activity Completed' && outcomeObserved.length < 5) {
    return `Please describe what you observed in Outcome / Change Observed when selecting "${normalizedStatus}" (at least 5 characters), so follow-up evidence is not missed.`;
  }
  return null;
}

export function validateProjectInput(input: ProjectFormInput): string | null {
  const name = input.name.trim();
  if (name.length < 1 || name.length > 120) {
    return 'Project name must be between 1 and 120 characters.';
  }
  if (input.code.trim().length > 32) {
    return 'Project code must be 32 characters or fewer.';
  }
  if (input.lead.trim().length > 120) {
    return 'Project lead must be 120 characters or fewer.';
  }
  if (input.location.trim().length > 180) {
    return 'Project location must be 180 characters or fewer.';
  }
  if (!['Active', 'Completed', 'Planned'].includes(input.status)) {
    return 'Project status must be Active, Completed, or Planned.';
  }
  if (!Number.isFinite(input.targetBeneficiaries) || input.targetBeneficiaries < 0) {
    return 'Target people must be zero or a positive number.';
  }
  if (
    input.plannedBudgetUsd !== undefined &&
    (!Number.isFinite(input.plannedBudgetUsd) || input.plannedBudgetUsd < 0)
  ) {
    return 'Planned budget (USD) must be zero or a positive number.';
  }
  if (
    input.securedFundingUsd !== undefined &&
    (!Number.isFinite(input.securedFundingUsd) || input.securedFundingUsd < 0)
  ) {
    return 'Secured funding (USD) must be zero or a positive number.';
  }
  if ((input.donorName ?? '').trim().length > 240) {
    return 'Donor / grant partner name must be 240 characters or fewer.';
  }
  if (input.description.trim().length > 1000) {
    return 'Project description must be 1,000 characters or fewer.';
  }
  if ((input.coordinatorRole ?? '').trim().length > 120) {
    return 'Coordinator role must be 120 characters or fewer.';
  }
  if ((input.coordinatorNote ?? '').trim().length > 500) {
    return 'Coordinator note must be 500 characters or fewer.';
  }
  if (!isValidProfilePhotoUrlInput(input.coordinatorPhotoUrl ?? '')) {
    return 'Coordinator profile photo must be a valid https:// image URL or uploaded photo.';
  }
  if ((input.focalRaisingApproach ?? '').trim().length > 1500) {
    return 'Community focal approach must be 1,500 characters or fewer.';
  }
  if (Array.isArray(input.teamMembers)) {
    for (const m of input.teamMembers) {
      if (!isValidProfilePhotoUrlInput(m.photoUrl ?? '')) {
        return `Team member "${m.name || 'Member'}" photo must be a valid https:// image URL or uploaded photo.`;
      }
    }
  }
  if (Array.isArray(input.communityFocalPeople)) {
    for (const f of input.communityFocalPeople) {
      if (!isValidProfilePhotoUrlInput(f.photoUrl ?? '')) {
        return `Community focal person "${f.name || 'Leader'}" photo must be a valid https:// image URL or uploaded photo.`;
      }
    }
  }
  return null;
}

export const MAX_PROFILE_PHOTO_URL_LENGTH = 1500;
export const MAX_PROFILE_PHOTO_DATA_URL_LENGTH = 120000;
const MAX_SHEET_CELL_PHOTO_LENGTH = 45000;

export function sanitizeProfilePhotoUrl(raw: string | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= MAX_PROFILE_PHOTO_DATA_URL_LENGTH ? trimmed : '';
  }
  if (trimmed.startsWith('/')) {
    return trimmed.length <= MAX_PROFILE_PHOTO_URL_LENGTH && !trimmed.startsWith('//')
      ? trimmed
      : '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    const normalized = normalizeDriveImageUrl(trimmed);
    return normalized.length <= MAX_PROFILE_PHOTO_URL_LENGTH ? normalized : '';
  }
  return '';
}

export function isValidProfilePhotoUrlInput(raw: string): boolean {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return true;
  return sanitizeProfilePhotoUrl(trimmed).length > 0;
}

export function getInitials(name: string): string {
  const cleaned = String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ');
  if (!cleaned) return '?';
  const honorifics = new Set(['mr', 'mr.', 'mrs', 'mrs.', 'ms', 'ms.', 'miss', 'dr', 'dr.', 'rev', 'rev.']);
  const tokens = cleaned.split(' ').filter(Boolean);
  const meaningful =
    tokens.length > 1 && honorifics.has(tokens[0].toLowerCase()) ? tokens.slice(1) : tokens;
  if (meaningful.length === 1) {
    return meaningful[0].slice(0, 2).toUpperCase();
  }
  return `${meaningful[0][0] ?? ''}${meaningful[meaningful.length - 1][0] ?? ''}`.toUpperCase();
}

export function sanitizeDriveFolderName(eventDate: string, title: string): string {
  const cleanTitle = title
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(eventDate) ? eventDate : 'undated';
  return `${cleanDate} - ${cleanTitle || 'Field Event'}`;
}

export function formatReadableDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatMonthYear(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return '';
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(dt);
}

export interface ArchiveOverviewSummary {
  totalUniqueReached: number;
  totalReturning: number;
  totalAttendance: number;
  eventsCount: number;
  photosCount: number;
  placesCount: number;
  projectsCount: number;
  definedProjectsCount: number;
  latestEventDate: string;
  latestMonthLabel: string;
  defaultReportingNote: string;
}

export function computeArchiveOverview(
  albums: EventAlbum[],
  projects: NgoProject[],
  photos: AlbumPhoto[] = []
): ArchiveOverviewSummary {
  let totalUniqueReached = 0;
  let totalReturning = 0;
  let latestEventDate = '';
  const activeProjectKeys = new Set<string>();
  const placeSet = new Set<string>();
  const albumIds = new Set<string>();
  const lookup = buildProjectLookup(projects);

  for (const album of albums) {
    albumIds.add(album.id);
    const unique = Number.isFinite(album.beneficiariesCount)
      ? Math.max(0, Math.round(album.beneficiariesCount))
      : 0;
    const returning = Number.isFinite(album.returningParticipants)
      ? Math.max(0, Math.round(album.returningParticipants!))
      : 0;
    totalUniqueReached += unique;
    totalReturning += returning;
    if (/^\d{4}-\d{2}-\d{2}$/.test(album.eventDate) && album.eventDate > latestEventDate) {
      latestEventDate = album.eventDate;
    }
    const cleanPlace = album.place.trim();
    if (cleanPlace) placeSet.add(cleanPlace);
    const rawProg = album.program.trim();
    if (rawProg) {
      const canonical = lookup.get(rawProg.toLowerCase())?.name.trim() || rawProg;
      activeProjectKeys.add(canonical.toLowerCase());
    }
  }

  const photosCount = photos.filter((p) => albumIds.has(p.albumId)).length;
  const projectsCount = activeProjectKeys.size || projects.length;
  const latestMonthLabel = latestEventDate ? formatMonthYear(latestEventDate) : '';
  const eventsCount = albums.length;
  const eventNoun = eventsCount === 1 ? 'event' : 'events';

  let defaultReportingNote: string;
  if (eventsCount === 0) {
    defaultReportingNote =
      'Reporting note: Reach figures are compiled automatically as field events and photos are added.';
  } else {
    const throughClause = latestMonthLabel ? ` through ${latestMonthLabel}` : '';
    const returningClause =
      totalReturning > 0
        ? ` ${totalUniqueReached.toLocaleString()} unique people reached are tracked separately from ${totalReturning.toLocaleString()} returning participant visits.`
        : ' Figures represent event-reported reach rather than verified individual IDs.';
    defaultReportingNote = `Reporting note: Compiled automatically from ${eventsCount} archived field ${eventNoun}${throughClause}.${returningClause}`;
  }

  return {
    totalUniqueReached,
    totalReturning,
    totalAttendance: totalUniqueReached + totalReturning,
    eventsCount,
    photosCount,
    placesCount: placeSet.size,
    projectsCount,
    definedProjectsCount: projects.length,
    latestEventDate,
    latestMonthLabel,
    defaultReportingNote,
  };
}

const CSV_FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

export function escapeHtml(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeExternalUrl(raw: string | undefined): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const SAFE_UPLOAD_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/heic',
  'image/heif',
  'image/avif',
]);

const SAFE_UPLOAD_IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;

export const MAX_UPLOAD_PHOTO_BYTES = 25 * 1024 * 1024; // 25 MB per photo

export function isSafeUploadImageFile(
  file: Pick<File, 'type' | 'name' | 'size'>,
  maxBytes: number = MAX_UPLOAD_PHOTO_BYTES
): { ok: boolean; reason?: string } {
  const mime = String(file.type ?? '').trim().toLowerCase();
  if (mime === 'image/svg+xml' || /\.svgz?$/i.test(file.name)) {
    return {
      ok: false,
      reason: 'SVG files are not allowed for security reasons. Please upload JPG, PNG, WebP, or HEIC images.',
    };
  }
  const hasAllowedMime = mime.length > 0 ? SAFE_UPLOAD_IMAGE_MIME_TYPES.has(mime) : false;
  const hasAllowedExt = mime.length === 0 && SAFE_UPLOAD_IMAGE_EXT_REGEX.test(file.name);
  if (!hasAllowedMime && !hasAllowedExt) {
    return {
      ok: false,
      reason: 'Please select JPG, PNG, WebP, GIF, AVIF, or HEIC image files.',
    };
  }
  if (Number.isFinite(file.size) && file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    return {
      ok: false,
      reason: `"${file.name}" exceeds the ${maxMb} MB file size limit.`,
    };
  }
  return { ok: true };
}

export function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (typeof value === 'string' && CSV_FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatEventReachLabel(
  album: Pick<EventAlbum, 'beneficiariesCount' | 'returningParticipants'>
): string {
  const unique = Number.isFinite(album.beneficiariesCount)
    ? Math.max(0, Math.round(album.beneficiariesCount))
    : 0;
  const returning = Number.isFinite(album.returningParticipants)
    ? Math.max(0, Math.round(album.returningParticipants!))
    : 0;
  if (unique === 0 && returning === 0) return '';
  if (returning === 0) return `${unique.toLocaleString()} reached`;
  return `${unique.toLocaleString()} new · ${returning.toLocaleString()} returning`;
}

export function formatEventDemographicsLabel(
  album: Pick<EventAlbum, 'femaleCount' | 'maleCount' | 'childrenCount' | 'youthCount' | 'pwdCount'>
): string {
  const parts: string[] = [];
  const female = Number.isFinite(album.femaleCount) ? Math.max(0, Math.round(album.femaleCount!)) : 0;
  const male = Number.isFinite(album.maleCount) ? Math.max(0, Math.round(album.maleCount!)) : 0;
  const children = Number.isFinite(album.childrenCount)
    ? Math.max(0, Math.round(album.childrenCount!))
    : 0;
  const youth = Number.isFinite(album.youthCount) ? Math.max(0, Math.round(album.youthCount!)) : 0;
  const pwd = Number.isFinite(album.pwdCount) ? Math.max(0, Math.round(album.pwdCount!)) : 0;

  if (female > 0) parts.push(`${female.toLocaleString()} Female`);
  if (male > 0) parts.push(`${male.toLocaleString()} Male`);
  if (children > 0) parts.push(`${children.toLocaleString()} Children`);
  if (youth > 0) parts.push(`${youth.toLocaleString()} Youth`);
  if (pwd > 0) parts.push(`${pwd.toLocaleString()} PwD`);
  return parts.join(' · ');
}

export function buildCsvReport(
  albums: EventAlbum[],
  photos: AlbumPhoto[],
  orgName: string,
  year: string
): string {
  const headers = [
    'Organization',
    'Report Period',
    'Event Date',
    'Event Title',
    'Project',
    'Place',
    'New / Unique People Reached',
    'Returning Participants',
    'Total Attendance',
    'Photo Count',
    'Follow-Up Status',
    'Outcome / Change Observed',
    'Description',
    'Google Drive Folder ID',
    'Female',
    'Male',
    'Children',
    'Youth',
    'PwD',
    'Amount Spent (USD)',
    'Donor / Grant Source',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const album of albums) {
    const albumPhotoCount = photos.filter((p) => p.albumId === album.id).length;
    const uniqueReached = Math.max(0, Math.round(album.beneficiariesCount || 0));
    const returningCount = Math.max(0, Math.round(album.returningParticipants || 0));
    rows.push(
      [
        orgName,
        year === 'all' ? 'All Years' : year,
        album.eventDate,
        album.title,
        album.program,
        album.place,
        uniqueReached,
        returningCount,
        uniqueReached + returningCount,
        albumPhotoCount,
        normalizeFollowUpStatus(album.followUpStatus),
        album.outcomeObserved?.trim() ?? '',
        album.description,
        album.driveFolderId || 'Local Archive',
        Math.max(0, Math.round(album.femaleCount || 0)),
        Math.max(0, Math.round(album.maleCount || 0)),
        Math.max(0, Math.round(album.childrenCount || 0)),
        Math.max(0, Math.round(album.youthCount || 0)),
        Math.max(0, Math.round(album.pwdCount || 0)),
        sanitizeUsdAmount(album.amountSpentUsd),
        album.donorSource?.trim() ?? '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

export function resolvePublicShareOrigin(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return cleanOrigin.replace(/^https:\/\/ais-dev-/i, 'https://ais-pre-');
}

export function buildShareUrl(origin: string, pathname: string, shareId: string): string {
  const cleanOrigin = resolvePublicShareOrigin(origin);
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${cleanOrigin}${cleanPath}?share=${encodeURIComponent(shareId)}`;
}

export function parseShareIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get('share');
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^[a-zA-Z0-9_-]{8,64}$/.test(trimmed) ? trimmed : null;
}

export function parseAlbumIdFromSearch(search: string): string | null {
  const params = new URLSearchParams(search);
  const raw = params.get('album');
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^[a-zA-Z0-9_-]{2,128}$/.test(trimmed) ? trimmed : null;
}

export interface BuildAlbumDirectUrlOptions {
  shareId?: string;
  includeShare?: boolean;
  preview?: boolean;
}

export function buildAlbumDirectUrl(
  origin: string,
  pathname: string,
  albumId: string,
  options?: BuildAlbumDirectUrlOptions
): string {
  const cleanOrigin = resolvePublicShareOrigin(origin);
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const params = new URLSearchParams();
  const safeShareId = options?.shareId?.trim() ?? '';
  if (options?.includeShare && /^[a-zA-Z0-9_-]{8,64}$/.test(safeShareId)) {
    params.set('share', safeShareId);
  } else if (options?.preview) {
    params.set('preview', '1');
  }
  const safeAlbumId = albumId.trim();
  if (/^[a-zA-Z0-9_-]{2,128}$/.test(safeAlbumId)) {
    params.set('album', safeAlbumId);
  }
  const qs = params.toString();
  return qs ? `${cleanOrigin}${cleanPath}?${qs}` : `${cleanOrigin}${cleanPath}`;
}

export function updateAlbumQueryParam(search: string, albumId: string | null): string {
  const params = new URLSearchParams(search);
  const trimmed = albumId ? albumId.trim() : '';
  if (trimmed && /^[a-zA-Z0-9_-]{2,128}$/.test(trimmed)) {
    params.set('album', trimmed);
  } else {
    params.delete('album');
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function isRestrictedInAppBrowser(userAgent: string): boolean {
  if (!userAgent) return false;
  return /\b(FBAN|FBAV|FB_IAB|Messenger|Instagram|Line|MicroMessenger|Telegram|TikTok|BytedanceWebview|GSA\/)\b|; wv\)/i.test(
    userAgent
  );
}

export function formatViewerSignInError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  if (/missing initial state|sessionstorage|web-storage-unsupported/i.test(raw)) {
    return 'This browser blocked temporary sign-in storage. Copy this link and open it in Chrome or Safari (not inside Facebook, Messenger, or another app browser), then sign in again.';
  }
  if (/popup-blocked/i.test(raw)) {
    return 'Your browser blocked the Google sign-in pop-up. Allow pop-ups for this site or open this link in Chrome or Safari, then try again.';
  }
  if (/popup-closed-by-user|cancelled-popup-request/i.test(raw)) {
    return 'Sign-in was closed before finishing. Tap Sign in with Google to try again.';
  }
  if (/unauthorized-domain/i.test(raw)) {
    return 'Sign-in is not enabled on this preview domain. Please open the shared app link provided by the archive owner.';
  }
  if (/network-request-failed/i.test(raw)) {
    return 'Network error during Google sign-in. Check your connection and try again.';
  }
  return raw || 'Google sign-in could not be completed. Please try opening this link in Chrome or Safari.';
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`;
}

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (urlMatch?.[1]) return urlMatch[1];
  if (/^[a-zA-Z0-9_-]{15,120}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function extractDriveFileIdFromUrl(url: string | undefined): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];
  const lh3Match = trimmed.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/);
  if (lh3Match?.[1]) return lh3Match[1];
  const genericDMatch = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (genericDMatch?.[1] && /google\.com|googleusercontent\.com/i.test(trimmed)) {
    return genericDMatch[1];
  }
  const queryMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (queryMatch?.[1] && /google\.com/i.test(trimmed)) {
    return queryMatch[1];
  }
  return '';
}

export function normalizeDriveImageUrl(url: string | undefined): string {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return '';
  const driveId = extractDriveFileIdFromUrl(trimmed);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}=w1600`;
  }
  return trimmed;
}

export function normalizeFirestoreId(rawId: string, prefix: string, seedSource: string): string {
  const cleaned = String(rawId ?? '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .slice(0, 128);
  if (cleaned.length > 0 && /^[a-zA-Z0-9_-]+$/.test(cleaned)) {
    return cleaned;
  }
  let hash = 2166136261;
  const seed = seedSource || `${prefix}_seed`;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(36);
  return `${prefix}_${hex}`;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatYmd(year: number, month: number, day: number): string | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 1900 ||
    year > 2100 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function normalizeSheetDate(raw: string | undefined): string {
  const fallback = new Date().toISOString().slice(0, 10);
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;

  // ISO date or ISO datetime: 2026-08-22 or 2026-08-22T10:00:00Z
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const parsed = formatYmd(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
    if (parsed) return parsed;
  }

  // Google Visualization Date(YYYY,M_zero_based,D)
  const gvizDateMatch = trimmed.match(/^Date\(\s*(\d{4})\s*,\s*(\d{1,2})\s*,\s*(\d{1,2})/i);
  if (gvizDateMatch) {
    const parsed = formatYmd(
      Number(gvizDateMatch[1]),
      Number(gvizDateMatch[2]) + 1,
      Number(gvizDateMatch[3])
    );
    if (parsed) return parsed;
  }

  // Slash or dash numeric dates: MM/DD/YYYY or DD/MM/YYYY (with optional time)
  const slashMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s.*)?$/);
  if (slashMatch) {
    const first = Number(slashMatch[1]);
    const second = Number(slashMatch[2]);
    const year = Number(slashMatch[3]);
    // If first > 12, it must be DD/MM/YYYY; otherwise default to MM/DD/YYYY (AppSheet US default)
    const parsed =
      first > 12
        ? formatYmd(year, second, first)
        : formatYmd(year, first, second) ?? formatYmd(year, second, first);
    if (parsed) return parsed;
  }

  // Month name formats e.g. "June 15, 2026" or "15 June 2026"
  const utcParsed = Date.parse(`${trimmed} UTC`);
  if (!Number.isNaN(utcParsed)) {
    const dt = new Date(utcParsed);
    const parsed = formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    if (parsed) return parsed;
  }

  return fallback;
}

export function parseGvizTableToRows(gvizText: string): string[][] {
  const startIdx = gvizText.indexOf('setResponse(');
  if (startIdx === -1) return [];
  const jsonStart = gvizText.indexOf('{', startIdx);
  const jsonEnd = gvizText.lastIndexOf('}');
  if (jsonStart === -1 || jsonEnd <= jsonStart) return [];

  try {
    const payload = JSON.parse(gvizText.slice(jsonStart, jsonEnd + 1)) as {
      table?: {
        cols?: Array<{ label?: string; id?: string }>;
        rows?: Array<{ c?: Array<{ v?: unknown; f?: string } | null> }>;
      };
    };
    const cols = payload.table?.cols ?? [];
    const rows = payload.table?.rows ?? [];
    if (cols.length === 0) return [];

    const headerRow = cols.map((col, idx) => (col.label || col.id || `col_${idx}`).trim());
    const dataRows = rows.map((row) => {
      const cells = row.c ?? [];
      return cols.map((_, idx) => {
        const cell = cells[idx];
        if (!cell) return '';
        if (typeof cell.v === 'string' && /^Date\(/i.test(cell.v)) {
          return cell.v;
        }
        if (cell.v !== undefined && cell.v !== null) {
          return String(cell.v);
        }
        return cell.f !== undefined && cell.f !== null ? String(cell.f) : '';
      });
    });

    return [headerRow, ...dataRows];
  } catch {
    return [];
  }
}

export interface OutcomeHighlightItem {
  albumId: string;
  title: string;
  eventDate: string;
  place: string;
  program: string;
  followUpStatus: FollowUpStatus;
  outcomeObserved: string;
  beneficiariesCount: number;
}

export interface AnnualNarrativeSummary {
  narrativeParagraph: string;
  dateSpanLabel: string;
  avgBeneficiariesPerEvent: number;
  topProgram: {
    program: string;
    events: number;
    photos: number;
    beneficiaries: number;
    sharePct: number;
  } | null;
  featuredAlbum: EventAlbum | null;
  programBars: Array<{
    program: string;
    events: number;
    photos: number;
    beneficiaries: number;
    sharePct: number;
  }>;
  monthlyActivity: Array<{
    month: string;
    events: number;
    beneficiaries: number;
  }>;
  topPlaces: Array<{
    place: string;
    events: number;
    beneficiaries: number;
  }>;
  outcomeHighlights: OutcomeHighlightItem[];
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function computeAnnualNarrativeSummary(
  filteredAlbums: EventAlbum[],
  stats: AnnualSummaryStats,
  periodLabel: string
): AnnualNarrativeSummary {
  const totalEvents = filteredAlbums.length;
  const totalBeneficiaries = stats.totalBeneficiaries;
  const avgBeneficiariesPerEvent =
    totalEvents > 0 ? Math.round(totalBeneficiaries / totalEvents) : 0;

  const programBars = stats.programBreakdown
    .map((entry) => {
      const sharePct =
        totalBeneficiaries > 0
          ? Math.round((entry.beneficiaries / totalBeneficiaries) * 100)
          : totalEvents > 0
            ? Math.round((entry.events / totalEvents) * 100)
            : 0;
      return {
        ...entry,
        sharePct,
      };
    })
    .sort(
      (a, b) =>
        b.beneficiaries - a.beneficiaries ||
        b.events - a.events ||
        a.program.localeCompare(b.program)
    );

  const topProgram = programBars[0] ?? null;

  const featuredAlbum =
    filteredAlbums.length > 0
      ? [...filteredAlbums].sort(
          (a, b) =>
            (b.beneficiariesCount ?? 0) - (a.beneficiariesCount ?? 0) ||
            b.eventDate.localeCompare(a.eventDate)
        )[0]
      : null;

  const monthlyActivity = MONTH_NAMES.map((month) => ({
    month,
    events: 0,
    beneficiaries: 0,
  }));

  const placeAgg = new Map<string, { place: string; events: number; beneficiaries: number }>();
  const validDates: string[] = [];

  for (const album of filteredAlbums) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(album.eventDate)) {
      validDates.push(album.eventDate);
      const monthIdx = Number(album.eventDate.slice(5, 7)) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        monthlyActivity[monthIdx].events += 1;
        monthlyActivity[monthIdx].beneficiaries += Math.max(0, album.beneficiariesCount || 0);
      }
    }
    const cleanPlace = album.place.trim();
    if (cleanPlace) {
      const prev = placeAgg.get(cleanPlace) ?? {
        place: cleanPlace,
        events: 0,
        beneficiaries: 0,
      };
      prev.events += 1;
      prev.beneficiaries += Math.max(0, album.beneficiariesCount || 0);
      placeAgg.set(cleanPlace, prev);
    }
  }

  validDates.sort((a, b) => a.localeCompare(b));
  const dateSpanLabel =
    validDates.length === 0
      ? periodLabel
      : validDates.length === 1
        ? formatReadableDate(validDates[0])
        : `${formatReadableDate(validDates[0])} – ${formatReadableDate(
            validDates[validDates.length - 1]
          )}`;

  const topPlaces = Array.from(placeAgg.values())
    .sort(
      (a, b) =>
        b.beneficiaries - a.beneficiaries ||
        b.events - a.events ||
        a.place.localeCompare(b.place)
    )
    .slice(0, 5);

  const statusRank: Record<FollowUpStatus, number> = {
    'Community Sustained': 4,
    'Verified Outcome': 3,
    'Early Change Seen': 2,
    'Activity Completed': 1,
  };

  const outcomeHighlights: OutcomeHighlightItem[] = filteredAlbums
    .map((album) => ({
      albumId: album.id,
      title: album.title,
      eventDate: album.eventDate,
      place: album.place,
      program: album.program,
      followUpStatus: normalizeFollowUpStatus(album.followUpStatus),
      outcomeObserved: (album.outcomeObserved ?? '').trim(),
      beneficiariesCount: Math.max(0, Math.round(album.beneficiariesCount || 0)),
    }))
    .filter((item) => item.outcomeObserved.length > 0 || item.followUpStatus !== 'Activity Completed')
    .sort(
      (a, b) =>
        statusRank[b.followUpStatus] - statusRank[a.followUpStatus] ||
        b.eventDate.localeCompare(a.eventDate)
    );

  let narrativeParagraph: string;
  if (totalEvents === 0) {
    narrativeParagraph = `No field events were documented for ${periodLabel} under the current filter. Select another year or program focus above to inspect field impact chronicles.`;
  } else {
    const periodPhrase =
      periodLabel === 'Cumulative' || periodLabel === 'All Years'
        ? 'Across all archived periods'
        : `During ${periodLabel}`;
    const eventNoun = totalEvents === 1 ? 'field event' : 'field events';
    const siteNoun = stats.uniquePlacesCount === 1 ? 'community site' : 'community sites';
    const programNoun = programBars.length === 1 ? 'program area' : 'program areas';
    const leadDetail = topProgram
      ? ` ${topProgram.program} led outreach efforts with ${topProgram.beneficiaries.toLocaleString()} people reached (${topProgram.sharePct}% of total impact).`
      : '';
    const peakDetail = featuredAlbum
      ? ` The largest gathering took place at ${featuredAlbum.place} during "${featuredAlbum.title}" (${featuredAlbum.beneficiariesCount.toLocaleString()} reached).`
      : '';
    const returningDetail =
      stats.totalReturningParticipants > 0
        ? ` (plus ${stats.totalReturningParticipants.toLocaleString()} returning participant visits)`
        : '';
    const { provenResultsCount, earlyChangeCount, provenResultsBeneficiaries } = stats.outcomeSummary;
    let outcomeDetail = '';
    if (provenResultsCount > 0) {
      const earlyClause =
        earlyChangeCount > 0
          ? `, and ${earlyChangeCount} additional ${earlyChangeCount === 1 ? 'event shows' : 'events show'} early change observed`
          : '';
      outcomeDetail = ` Separating activities completed from proven results, ${provenResultsCount} of ${totalEvents} ${eventNoun} already show verified or sustained community outcomes (${provenResultsBeneficiaries.toLocaleString()} reached)${earlyClause}.`;
    } else if (earlyChangeCount > 0) {
      outcomeDetail = ` Separating activities completed from longer-term results, ${earlyChangeCount} ${earlyChangeCount === 1 ? 'event documents' : 'events document'} early community change while remaining activities await follow-up verification.`;
    }
    narrativeParagraph = `${periodPhrase}, field teams delivered ${totalEvents} ${eventNoun} across ${stats.uniquePlacesCount} ${siteNoun}, reaching ${totalBeneficiaries.toLocaleString()} people${returningDetail} through ${programBars.length} active ${programNoun}.${leadDetail}${peakDetail}${outcomeDetail}`;
  }

  return {
    narrativeParagraph,
    dateSpanLabel,
    avgBeneficiariesPerEvent,
    topProgram,
    featuredAlbum,
    programBars,
    monthlyActivity,
    topPlaces,
    outcomeHighlights,
  };
}

// Sheet Serialization / Deserialization Helpers (AppSheet-style Schema)
export const SHEET_HEADERS = {
  Page_Info: [
    'pageId',
    'name',
    'tagline',
    'mission',
    'headquarters',
    'coverImageUrl',
    'driveRootFolderId',
    'shareId',
    'isPublicShared',
    'logoUrl',
    'reportingNote',
    // Appended to preserve existing Page_Info column positions.
    'coverImageUrlsJson',
  ],
  Projects: [
    'id',
    'name',
    'code',
    'lead',
    'location',
    'status',
    'targetBeneficiaries',
    'description',
    'coordinatorRole',
    'coordinatorNote',
    'focalRaisingApproach',
    'teamMembersJson',
    'communityFocalPeopleJson',
    'coordinatorPhotoUrl',
    // Appended to preserve existing Projects column positions [0..13].
    'plannedBudgetUsd',
    'securedFundingUsd',
    'donorName',
  ],
  Events: [
    'id',
    'title',
    'eventDate',
    'place',
    'project',
    'beneficiariesCount',
    // Keep this immediately after the unique-reach count. AppSheet maps the
    // source table by column position as well as header names, so appending it
    // at the end would shift Description and Drive folder values in mobile
    // views after a website-to-Sheet update.
    'returningParticipants',
    'description',
    'driveFolderId',
    'photoCount',
    'coverPhotoUrl',
    'submittedBy',
    // Appended at the end so existing 12-column AppSheet views stay aligned.
    'followUpStatus',
    'outcomeObserved',
    // Appended at the end for disaggregation and expenditure tracking [14..20].
    'femaleCount',
    'maleCount',
    'childrenCount',
    'youthCount',
    'pwdCount',
    'amountSpentUsd',
    'donorSource',
  ],
  Photos: [
    'id',
    'albumId',
    'fileName',
    'caption',
    'takenDate',
    'place',
    'imageUrl',
    'driveFileId',
    'driveWebViewLink',
    'mimeType',
    'isSharedPublic',
    'submittedBy',
  ],
  Annual_Targets: [
    'id',
    'projectId',
    'reportingYear',
    'annualUniquePeopleTarget',
    'status',
    'notes',
    'updatedBy',
    'updatedAtIso',
  ],
} as const;

function normalizeHeaderKey(header: string): string {
  return String(header ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buildHeaderIndexMap(headerRow: string[]): Map<string, number> {
  const map = new Map<string, number>();
  headerRow.forEach((cell, idx) => {
    const norm = normalizeHeaderKey(cell);
    if (norm && !map.has(norm)) {
      map.set(norm, idx);
    }
  });
  return map;
}

function readMappedCell(
  row: string[],
  headerMap: Map<string, number>,
  aliases: string[],
  fallbackIndex?: number
): string {
  for (const alias of aliases) {
    const idx = headerMap.get(alias);
    if (idx !== undefined) {
      return String(row[idx] ?? '');
    }
  }
  if (fallbackIndex !== undefined && headerMap.size === 0) {
    return String(row[fallbackIndex] ?? '');
  }
  return '';
}

export function pageToRows(page: NgoPage): string[][] {
  const coverImageUrls = getPageCoverImageUrls(page);
  return [
    [...SHEET_HEADERS.Page_Info],
    [
      page.id,
      page.name,
      page.tagline,
      page.mission,
      page.headquarters,
      coverImageUrls[0] ?? page.coverImageUrl,
      page.driveRootFolderId,
      page.shareId,
      String(page.isPublicShared),
      page.logoUrl ?? '',
      page.reportingNote ?? '',
      JSON.stringify(coverImageUrls),
    ],
  ];
}

export function projectsToRows(projects: NgoProject[]): string[][] {
  const toSheetPhoto = (raw: string | undefined): string => {
    const clean = sanitizeProfilePhotoUrl(raw);
    return clean.length <= MAX_SHEET_CELL_PHOTO_LENGTH ? clean : '';
  };
  return [
    [...SHEET_HEADERS.Projects],
    ...projects.map((p) => {
      const sheetTeam = (p.teamMembers ?? []).map((m) => {
        const photoUrl = toSheetPhoto(m.photoUrl);
        return photoUrl ? { ...m, photoUrl } : { id: m.id, name: m.name, role: m.role, area: m.area, focusNote: m.focusNote ?? '' };
      });
      const sheetFocal = (p.communityFocalPeople ?? []).map((f) => {
        const photoUrl = toSheetPhoto(f.photoUrl);
        return photoUrl
          ? { ...f, photoUrl }
          : {
              id: f.id,
              name: f.name,
              role: f.role,
              community: f.community,
              mentorshipFocus: f.mentorshipFocus,
              status: f.status,
            };
      });
      const teamJson = sheetTeam.length > 0 ? JSON.stringify(sheetTeam) : '';
      const focalJson = sheetFocal.length > 0 ? JSON.stringify(sheetFocal) : '';
      return [
        p.id,
        p.name,
        p.code,
        p.lead,
        p.location,
        p.status,
        String(p.targetBeneficiaries ?? 0),
        p.description,
        p.coordinatorRole ?? '',
        p.coordinatorNote ?? '',
        p.focalRaisingApproach ?? '',
        teamJson.length <= MAX_SHEET_CELL_PHOTO_LENGTH
          ? teamJson
          : JSON.stringify(
              sheetTeam.map((m) => ({
                id: m.id,
                name: m.name,
                role: m.role,
                area: m.area,
                focusNote: m.focusNote ?? '',
              }))
            ),
        focalJson.length <= MAX_SHEET_CELL_PHOTO_LENGTH
          ? focalJson
          : JSON.stringify(
              sheetFocal.map((f) => ({
                id: f.id,
                name: f.name,
                role: f.role,
                community: f.community,
                mentorshipFocus: f.mentorshipFocus,
                status: f.status,
              }))
            ),
        toSheetPhoto(p.coordinatorPhotoUrl),
        String(sanitizeUsdAmount(p.plannedBudgetUsd)),
        String(sanitizeUsdAmount(p.securedFundingUsd)),
        (p.donorName ?? '').trim().slice(0, 240),
      ];
    }),
  ];
}

/**
 * Annual targets intentionally live in their own Sheet tab. This keeps one
 * stable project record while preserving the target that applied to each year.
 */
export function annualTargetsToRows(targets: AnnualProjectTarget[]): string[][] {
  return [
    [...SHEET_HEADERS.Annual_Targets],
    ...targets.map((target) => [
      target.id,
      target.projectId,
      target.reportingYear,
      String(Math.max(0, Math.round(target.targetBeneficiaries || 0))),
      target.status,
      (target.notes ?? '').slice(0, 600),
      (target.updatedBy ?? '').trim().toLowerCase().slice(0, 320),
      (target.updatedAtIso ?? '').slice(0, 64),
    ]),
  ];
}

export function albumsToRows(
  albums: EventAlbum[],
  photos?: AlbumPhoto[]
): string[][] {
  let photosPerAlbum: Map<string, number> | null = null;
  if (photos) {
    photosPerAlbum = new Map<string, number>();
    for (const p of photos) {
      photosPerAlbum.set(p.albumId, (photosPerAlbum.get(p.albumId) ?? 0) + 1);
    }
  }
  return [
    [...SHEET_HEADERS.Events],
    ...albums.map((a) => [
      a.id,
      a.title,
      a.eventDate,
      a.place,
      a.program,
      String(a.beneficiariesCount ?? 0),
      String(a.returningParticipants ?? 0),
      a.description,
      a.driveFolderId,
      String(photosPerAlbum ? (photosPerAlbum.get(a.id) ?? 0) : (a.photoCount ?? 0)),
      a.coverPhotoUrl,
      a.submittedBy ?? '',
      normalizeFollowUpStatus(a.followUpStatus),
      (a.outcomeObserved ?? '').trim().slice(0, 1500),
      String(Math.max(0, Math.round(a.femaleCount ?? 0))),
      String(Math.max(0, Math.round(a.maleCount ?? 0))),
      String(Math.max(0, Math.round(a.childrenCount ?? 0))),
      String(Math.max(0, Math.round(a.youthCount ?? 0))),
      String(Math.max(0, Math.round(a.pwdCount ?? 0))),
      String(sanitizeUsdAmount(a.amountSpentUsd)),
      (a.donorSource ?? '').trim().slice(0, 160),
    ]),
  ];
}

export function photosToRows(photos: AlbumPhoto[]): string[][] {
  return [
    [...SHEET_HEADERS.Photos],
    ...photos.map((p) => [
      p.id,
      p.albumId,
      p.fileName,
      p.caption,
      p.takenDate,
      p.place,
      appSheetImageReference(p),
      p.driveFileId,
      p.driveWebViewLink,
      p.mimeType,
      String(p.isSharedPublic),
      p.submittedBy ?? '',
    ]),
  ];
}

/**
 * AppSheet's native iOS and Android apps need an Image column to contain a
 * filename relative to the Sheet's storage folder. The website retains the
 * durable Drive ID separately, so it can display the original private image
 * without depending on AppSheet's mobile-only attachment URL.
 */
export function appSheetImageReference(photo: AlbumPhoto): string {
  const current = (photo.imageUrl ?? '').trim();
  if (!photo.driveFileId) return current;

  const sourceName = (photo.fileName || '').trim();
  const extensionMatch = sourceName.match(/\.([a-zA-Z0-9]{1,8})$/);
  const extension = extensionMatch?.[1]?.toLowerCase() || 'jpg';
  const safeId = normalizeFirestoreId(photo.id, 'photo', `${photo.albumId}_${sourceName}`);
  return `Photos_Images/${safeId}.${extension}`;
}

export function rowsToPagePatch(rows: string[][], currentPage: NgoPage): Partial<NgoPage> {
  if (rows.length <= 1) return {};
  const headerMap = buildHeaderIndexMap(rows[0]);
  const r = rows[1] ?? [];
  const hasKnownHeaders =
    headerMap.has('name') ||
    headerMap.has('pagename') ||
    headerMap.has('pageid') ||
    headerMap.has('coverimageurl') ||
    headerMap.has('tagline');
  const activeMap = hasKnownHeaders ? headerMap : new Map<string, number>();

  const name = readMappedCell(r, activeMap, ['name', 'pagename', 'organization', 'title'], 1).trim();
  const tagline = readMappedCell(r, activeMap, ['tagline', 'subtitle'], 2).trim();
  const mission = readMappedCell(r, activeMap, ['mission', 'about', 'description'], 3).trim();
  const headquarters = readMappedCell(r, activeMap, ['headquarters', 'location', 'office'], 4).trim();
  const rawCover = readMappedCell(
    r,
    activeMap,
    ['coverimageurl', 'coverphoto', 'coverurl', 'cover', 'bannerurl'],
    5
  ).trim();
  const driveRootFolderId = readMappedCell(r, activeMap, ['driverootfolderid', 'rootfolderid'], 6).trim();
  const rawShareId = readMappedCell(r, activeMap, ['shareid'], 7).trim();
  const rawPublic = readMappedCell(r, activeMap, ['ispublicshared', 'publicshared'], 8).trim().toLowerCase();
  const rawLogo = readMappedCell(r, activeMap, ['logourl', 'logo', 'avatarurl'], 9).trim();
  const rawReportingNote = readMappedCell(
    r,
    activeMap,
    ['reportingnote', 'methodologynote', 'note'],
    10
  ).trim();
  const rawCoverImageUrls = readMappedCell(
    r,
    activeMap,
    ['coverimageurlsjson', 'coverimageurls', 'covercarousel', 'coverimages']
  ).trim();

  const patch: Partial<NgoPage> = {};
  if (name) patch.name = name.slice(0, 120);
  if (tagline) patch.tagline = tagline.slice(0, 200);
  if (mission) patch.mission = mission.slice(0, 1500);
  if (headquarters) patch.headquarters = headquarters.slice(0, 180);
  let parsedCoverImageUrls: unknown = [];
  if (rawCoverImageUrls) {
    try {
      parsedCoverImageUrls = JSON.parse(rawCoverImageUrls) as unknown;
    } catch {
      parsedCoverImageUrls = rawCoverImageUrls.split(/\r?\n|\s*\|\s*/);
    }
  }
  const normalizedCoverUrls = normalizeCoverImageUrls(
    Array.isArray(parsedCoverImageUrls)
      ? parsedCoverImageUrls.map((url) => normalizeDriveImageUrl(String(url)))
      : [],
    rawCover ? normalizeDriveImageUrl(rawCover) : ''
  );
  if (normalizedCoverUrls.length > 0) {
    // Old spreadsheets only carry the primary cover. Preserve the other
    // carousel images until the next website-to-Sheet sync adds the JSON column.
    const covers = rawCoverImageUrls
      ? normalizedCoverUrls
      : normalizeCoverImageUrls(
          [
            normalizedCoverUrls[0],
            ...getPageCoverImageUrls(currentPage).filter(
              (url) => url !== normalizedCoverUrls[0]
            ),
          ],
          ''
        );
    patch.coverImageUrls = covers;
    patch.coverImageUrl = covers[0];
  }
  if (rawLogo) patch.logoUrl = normalizeDriveImageUrl(rawLogo).slice(0, 1500);
  const hasReportingNoteCol =
    activeMap.has('reportingnote') || activeMap.has('methodologynote') || activeMap.has('note');
  if (hasReportingNoteCol || rawReportingNote) {
    patch.reportingNote = rawReportingNote.slice(0, 600);
  }
  if (driveRootFolderId) patch.driveRootFolderId = driveRootFolderId.slice(0, 200);
  if (rawShareId && /^[a-zA-Z0-9_-]{8,64}$/.test(rawShareId)) {
    patch.shareId = rawShareId;
  }
  if (rawPublic === 'true' || rawPublic === 'false') {
    patch.isPublicShared = rawPublic === 'true';
  }
  if (!patch.name && currentPage.name) patch.name = currentPage.name;
  return patch;
}

const VALID_FOCAL_STATUSES = new Set<FocalPersonStatus>([
  'Active Mentor',
  'In Training',
  'Handover Complete',
]);

function parseTeamMembersCell(raw: string, projectId: string): ProjectTeamMember[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, idx): ProjectTeamMember => ({
            id: String(item.id || `${projectId}_tm_${idx}`),
            name: String(item.name ?? '').trim().slice(0, 120),
            role: String(item.role ?? '').trim().slice(0, 120),
            area: String(item.area ?? '').trim().slice(0, 160),
            focusNote: String(item.focusNote ?? '').trim().slice(0, 240),
            photoUrl: sanitizeProfilePhotoUrl(item.photoUrl as string | undefined),
          }))
          .filter((item) => item.name.length > 0);
      }
    } catch {
      // Fallback to plain text parsing below
    }
  }
  return trimmed
    .split(/[;\n]+/)
    .map((part, idx): ProjectTeamMember | null => {
      const entry = part.trim();
      if (!entry) return null;
      const parenMatch = entry.match(/^(.+?)\((.+?)\)$/);
      const name = (parenMatch ? parenMatch[1] : entry).trim().slice(0, 120);
      const role = (parenMatch ? parenMatch[2] : 'Field Team Member').trim().slice(0, 120);
      return {
        id: `${projectId}_tm_${idx}`,
        name,
        role,
        area: '',
        focusNote: '',
      };
    })
    .filter((item): item is ProjectTeamMember => Boolean(item && item.name));
}

function parseCommunityFocalPeopleCell(raw: string, projectId: string): CommunityFocalPerson[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
          .map((item, idx): CommunityFocalPerson => {
            const st = String(item.status ?? 'Active Mentor') as FocalPersonStatus;
            return {
              id: String(item.id || `${projectId}_fp_${idx}`),
              name: String(item.name ?? '').trim().slice(0, 120),
              role: String(item.role ?? '').trim().slice(0, 120),
              community: String(item.community ?? '').trim().slice(0, 180),
              mentorshipFocus: String(item.mentorshipFocus ?? '').trim().slice(0, 240),
              status: VALID_FOCAL_STATUSES.has(st) ? st : 'Active Mentor',
              photoUrl: sanitizeProfilePhotoUrl(item.photoUrl as string | undefined),
            };
          })
          .filter((item) => item.name.length > 0);
      }
    } catch {
      // Fallback to plain text parsing below
    }
  }
  return trimmed
    .split(/[;\n]+/)
    .map((part, idx) => {
      const entry = part.trim();
      if (!entry) return null;
      const parenMatch = entry.match(/^(.+?)\((.+?)\)$/);
      const name = (parenMatch ? parenMatch[1] : entry).trim().slice(0, 120);
      let role = 'Community Focal Leader';
      let community = '';
      if (parenMatch) {
        const inner = parenMatch[2].trim();
        const dashSplit = inner.split(/\s+[-–]\s+/);
        if (dashSplit.length >= 2) {
          role = dashSplit[0].trim().slice(0, 120) || 'Community Focal Leader';
          community = dashSplit.slice(1).join(' - ').trim().slice(0, 180);
        } else {
          role = inner.slice(0, 120) || 'Community Focal Leader';
        }
      }
      return {
        id: `${projectId}_fp_${idx}`,
        name,
        role,
        community,
        mentorshipFocus: '',
        status: 'Active Mentor' as FocalPersonStatus,
      };
    })
    .filter((item): item is CommunityFocalPerson => Boolean(item && item.name));
}

export function rowsToProjects(rows: string[][], ownerId: string): NgoProject[] {
  if (rows.length <= 1) return [];
  const headerMap = buildHeaderIndexMap(rows[0]);
  const hasKnownHeaders =
    headerMap.has('name') || headerMap.has('projectname') || headerMap.has('project');
  const activeMap = hasKnownHeaders ? headerMap : new Map<string, number>();

  const validStatuses = new Set<ProjectStatus>(['Active', 'Completed', 'Planned']);
  const out: NgoProject[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const name = readMappedCell(r, activeMap, ['name', 'projectname', 'project', 'title'], 1).trim();
    if (!name) continue;
    const rawId = readMappedCell(r, activeMap, ['id', 'projectid'], 0).trim();
    const id = normalizeFirestoreId(rawId, 'prj', `${name}_${i}`);
    const rawStatus = readMappedCell(r, activeMap, ['status'], 5).trim() as ProjectStatus;
    const status: ProjectStatus = validStatuses.has(rawStatus) ? rawStatus : 'Active';
    const rawTarget = readMappedCell(
      r,
      activeMap,
      ['targetbeneficiaries', 'target', 'targetpeople'],
      6
    );
    const rawTeam = readMappedCell(
      r,
      activeMap,
      ['teammembersjson', 'teammembers', 'team'],
      11
    );
    const rawFocal = readMappedCell(
      r,
      activeMap,
      ['communityfocalpeoplejson', 'communityfocalpeople', 'focalpeople', 'communityleaders'],
      12
    );

    const rawPlannedBudget = readMappedCell(
      r,
      activeMap,
      ['plannedbudgetusd', 'plannedbudget', 'budgetusd', 'budget', 'totalbudget'],
      14
    );
    const rawSecuredFunding = readMappedCell(
      r,
      activeMap,
      ['securedfundingusd', 'securedfunding', 'fundingusd', 'funding', 'grantamount'],
      15
    );
    const rawDonorName = readMappedCell(
      r,
      activeMap,
      ['donorname', 'donor', 'grantpartner', 'funder', 'donorpartner'],
      16
    );

    out.push({
      id,
      ownerId,
      name: name.slice(0, 120),
      code: readMappedCell(r, activeMap, ['code', 'projectcode'], 2).trim().slice(0, 32),
      lead: readMappedCell(r, activeMap, ['lead', 'projectlead', 'coordinator'], 3).trim().slice(0, 120),
      coordinatorRole: readMappedCell(
        r,
        activeMap,
        ['coordinatorrole', 'leadrole', 'coordinatortitle'],
        8
      )
        .trim()
        .slice(0, 120),
      coordinatorNote: readMappedCell(
        r,
        activeMap,
        ['coordinatornote', 'leadbio', 'coordinatorbio'],
        9
      )
        .trim()
        .slice(0, 500),
      coordinatorPhotoUrl: sanitizeProfilePhotoUrl(
        readMappedCell(
          r,
          activeMap,
          ['coordinatorphotourl', 'leadphotourl', 'coordinatoravatar', 'coordinatorphoto'],
          13
        )
      ),
      location: readMappedCell(r, activeMap, ['location', 'place', 'region'], 4).trim().slice(0, 180),
      status,
      targetBeneficiaries: Math.max(0, Number(rawTarget || 0) || 0),
      plannedBudgetUsd: sanitizeUsdAmount(rawPlannedBudget),
      securedFundingUsd: sanitizeUsdAmount(rawSecuredFunding),
      donorName: rawDonorName.trim().slice(0, 240),
      description: readMappedCell(r, activeMap, ['description', 'notes', 'summary'], 7).trim().slice(0, 1000),
      focalRaisingApproach: readMappedCell(
        r,
        activeMap,
        ['focalraisingapproach', 'focalapproach', 'communityapproach', 'capacitybuilding'],
        10
      )
        .trim()
        .slice(0, 1500),
      teamMembers: parseTeamMembersCell(rawTeam, id),
      communityFocalPeople: parseCommunityFocalPeopleCell(rawFocal, id),
    });
  }
  return out;
}

export function mergePulledProjectsWithExisting(
  existingProjects: NgoProject[],
  pulledProjects: NgoProject[],
  headerRow: string[] = []
): NgoProject[] {
  const existingById = new Map(existingProjects.map((p) => [p.id, p]));
  const headerMap = buildHeaderIndexMap(headerRow);
  const hasPlannedCol =
    headerMap.has('plannedbudgetusd') ||
    headerMap.has('plannedbudget') ||
    headerMap.has('budgetusd') ||
    headerMap.has('budget') ||
    headerMap.has('totalbudget');
  const hasSecuredCol =
    headerMap.has('securedfundingusd') ||
    headerMap.has('securedfunding') ||
    headerMap.has('fundingusd') ||
    headerMap.has('funding') ||
    headerMap.has('grantamount');
  const hasDonorCol =
    headerMap.has('donorname') ||
    headerMap.has('donor') ||
    headerMap.has('grantpartner') ||
    headerMap.has('funder') ||
    headerMap.has('donorpartner');

  return pulledProjects.map((pulled) => {
    const prev = existingById.get(pulled.id);
    if (!prev) return pulled;
    return {
      ...pulled,
      plannedBudgetUsd:
        hasPlannedCol || (pulled.plannedBudgetUsd ?? 0) > 0
          ? sanitizeUsdAmount(pulled.plannedBudgetUsd)
          : sanitizeUsdAmount(prev.plannedBudgetUsd),
      securedFundingUsd:
        hasSecuredCol || (pulled.securedFundingUsd ?? 0) > 0
          ? sanitizeUsdAmount(pulled.securedFundingUsd)
          : sanitizeUsdAmount(prev.securedFundingUsd),
      donorName:
        hasDonorCol || Boolean(pulled.donorName?.trim())
          ? (pulled.donorName ?? '')
          : (prev.donorName ?? ''),
    };
  });
}

const VALID_ANNUAL_TARGET_STATUSES = new Set<AnnualTargetStatus>(['Approved', 'Draft']);

export function annualTargetId(projectId: string, reportingYear: string): string {
  return `${normalizeFirestoreId(projectId, 'prj', 'project')}-${reportingYear}`.slice(0, 128);
}

export function isValidReportingYear(value: string): boolean {
  return /^(20\d{2}|21\d{2})$/.test(String(value).trim());
}

export function validateAnnualTargetInput(input: AnnualTargetFormInput): string | null {
  if (!input.projectId.trim()) return 'Select a project for this annual target.';
  if (!isValidReportingYear(input.reportingYear)) {
    return 'Reporting year must be between 2000 and 2199.';
  }
  if (!Number.isFinite(input.targetBeneficiaries) || input.targetBeneficiaries < 0) {
    return 'Annual unique people target must be zero or a positive number.';
  }
  if (!VALID_ANNUAL_TARGET_STATUSES.has(input.status)) {
    return 'Annual target status must be Draft or Approved.';
  }
  if ((input.notes ?? '').trim().length > 600) {
    return 'Annual target notes must be 600 characters or fewer.';
  }
  return null;
}

/** Read the optional Annual_Targets sheet without changing legacy project rows. */
export function rowsToAnnualTargets(rows: string[][]): AnnualProjectTarget[] {
  if (rows.length <= 1) return [];
  const headerMap = buildHeaderIndexMap(rows[0]);
  const hasKnownHeaders =
    headerMap.has('projectid') ||
    headerMap.has('reportingyear') ||
    headerMap.has('annualuniquepeopletarget');
  const activeMap = hasKnownHeaders ? headerMap : new Map<string, number>();
  const byProjectYear = new Map<string, AnnualProjectTarget>();

  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index];
    const projectId = readMappedCell(row, activeMap, ['projectid', 'project', 'projectkey'], 1)
      .trim()
      .slice(0, 128);
    const reportingYear = readMappedCell(row, activeMap, ['reportingyear', 'year'], 2).trim();
    if (!projectId || !isValidReportingYear(reportingYear)) continue;

    const rawId = readMappedCell(row, activeMap, ['id', 'annualtargetid', 'projectyearid'], 0).trim();
    const rawStatus = readMappedCell(row, activeMap, ['status'], 4).trim() as AnnualTargetStatus;
    const target = Math.max(
      0,
      Math.round(
        Number(
          readMappedCell(
            row,
            activeMap,
            ['annualuniquepeopletarget', 'targetbeneficiaries', 'target', 'annualtarget'],
            3
          ) || 0
        ) || 0
      )
    );
    const item: AnnualProjectTarget = {
      id: normalizeFirestoreId(rawId, 'target', annualTargetId(projectId, reportingYear)),
      projectId,
      reportingYear,
      targetBeneficiaries: target,
      status: VALID_ANNUAL_TARGET_STATUSES.has(rawStatus) ? rawStatus : 'Approved',
      notes: readMappedCell(row, activeMap, ['notes', 'note', 'rationale', 'reason'], 5)
        .trim()
        .slice(0, 600),
      updatedBy: readMappedCell(row, activeMap, ['updatedby', 'changedby', 'owneremail'], 6)
        .trim()
        .toLowerCase()
        .slice(0, 320),
      updatedAtIso: readMappedCell(row, activeMap, ['updatedatiso', 'updatedat', 'changedat'], 7)
        .trim()
        .slice(0, 64),
    };
    // A duplicate row never creates duplicate targets. The last row wins so an
    // AppSheet owner update is reflected even if a prior draft is still present.
    byProjectYear.set(`${projectId}\u0001${reportingYear}`, item);
  }

  return Array.from(byProjectYear.values()).sort(
    (a, b) =>
      b.reportingYear.localeCompare(a.reportingYear) || a.projectId.localeCompare(b.projectId)
  );
}

export function rowsToAlbums(rows: string[][], ownerId: string): EventAlbum[] {
  if (rows.length <= 1) return [];
  const headerMap = buildHeaderIndexMap(rows[0]);
  const hasKnownHeaders =
    headerMap.has('title') ||
    headerMap.has('eventtitle') ||
    headerMap.has('eventname') ||
    headerMap.has('eventdate') ||
    headerMap.has('date');
  const activeMap = hasKnownHeaders ? headerMap : new Map<string, number>();

  const out: EventAlbum[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const title = readMappedCell(r, activeMap, ['title', 'eventtitle', 'eventname', 'name'], 1).trim();
    if (!title) continue;
    const rawId = readMappedCell(r, activeMap, ['id', 'eventid', 'albumid'], 0).trim();
    const rawDate = readMappedCell(r, activeMap, ['eventdate', 'date'], 2).trim();
    const eventDate = normalizeSheetDate(rawDate);
    const id = normalizeFirestoreId(rawId, 'alb', `${title}_${eventDate}_${i}`);
    const rawBeneficiaries = readMappedCell(
      r,
      activeMap,
      [
        'beneficiariescount',
        'newpeoplereached',
        'uniquepeoplereached',
        'peoplereached',
        'beneficiaries',
        'reached',
        'participants',
      ],
      5
    );
    const rawReturning = readMappedCell(
      r,
      activeMap,
      [
        'returningparticipants',
        'returning',
        'repeatparticipants',
        'repeat',
        'existingparticipants',
      ],
      11
    );
    const rawPhotoCount = readMappedCell(r, activeMap, ['photocount', 'photos'], 8);
    const rawCoverUrl = readMappedCell(
      r,
      activeMap,
      ['coverphotourl', 'coverurl', 'coverimageurl', 'coverphoto', 'cover', 'image'],
      9
    );

    const rawFollowUpStatus = readMappedCell(
      r,
      activeMap,
      ['followupstatus', 'outcomestatus', 'status', 'progressstatus'],
      12
    );
    const rawOutcomeObserved = readMappedCell(
      r,
      activeMap,
      ['outcomeobserved', 'outcome', 'changeobserved', 'communityoutcome', 'impact', 'result'],
      13
    );
    const rawFemale = readMappedCell(r, activeMap, ['femalecount', 'female', 'women'], 14);
    const rawMale = readMappedCell(r, activeMap, ['malecount', 'male', 'men'], 15);
    const rawChildren = readMappedCell(r, activeMap, ['childrencount', 'children'], 16);
    const rawYouth = readMappedCell(r, activeMap, ['youthcount', 'youth'], 17);
    const rawPwd = readMappedCell(
      r,
      activeMap,
      ['pwdcount', 'pwd', 'disabilities', 'personswithdisabilities'],
      18
    );
    const rawAmountSpent = readMappedCell(
      r,
      activeMap,
      ['amountspentusd', 'amountspent', 'spentusd', 'expenditure', 'costusd', 'cost'],
      19
    );
    const rawDonorSource = readMappedCell(
      r,
      activeMap,
      ['donorsource', 'donor', 'grant', 'fundingsource'],
      20
    );

    out.push({
      id,
      ownerId,
      title: title.slice(0, 160),
      eventDate,
      place:
        readMappedCell(r, activeMap, ['place', 'location', 'site', 'venue'], 3).trim().slice(0, 180) ||
        'Field Site',
      program:
        readMappedCell(r, activeMap, ['program', 'project', 'category', 'focusarea'], 4)
          .trim()
          .slice(0, 120) || 'Clean Water',
      beneficiariesCount: Math.max(0, Number(rawBeneficiaries || 0) || 0),
      returningParticipants: Math.max(0, Number(rawReturning || 0) || 0),
      femaleCount: Math.max(0, Math.round(Number(rawFemale || 0) || 0)),
      maleCount: Math.max(0, Math.round(Number(rawMale || 0) || 0)),
      childrenCount: Math.max(0, Math.round(Number(rawChildren || 0) || 0)),
      youthCount: Math.max(0, Math.round(Number(rawYouth || 0) || 0)),
      pwdCount: Math.max(0, Math.round(Number(rawPwd || 0) || 0)),
      amountSpentUsd: sanitizeUsdAmount(rawAmountSpent),
      donorSource: rawDonorSource.trim().slice(0, 160),
      followUpStatus: normalizeFollowUpStatus(rawFollowUpStatus),
      outcomeObserved: rawOutcomeObserved.trim().slice(0, 1500),
      description:
        readMappedCell(r, activeMap, ['description', 'notes', 'summary', 'details'], 6)
          .trim()
          .slice(0, 2500) || 'Field event report',
      driveFolderId: readMappedCell(r, activeMap, ['drivefolderid', 'folderid'], 7).trim().slice(0, 200),
      photoCount: Math.max(0, Number(rawPhotoCount || 0) || 0),
      coverPhotoUrl: normalizeDriveImageUrl(rawCoverUrl).slice(0, 1000),
      submittedBy: readMappedCell(r, activeMap, ['submittedby', 'author', 'createdby', 'owneremail'], 10)
        .trim()
        .toLowerCase()
        .slice(0, 320),
    });
  }
  return out;
}

/**
 * When pulling from an older AppSheet Google Sheet that has not yet
 * received the appended followUpStatus / outcomeObserved / disaggregation / spend columns,
 * keep values already saved in the website/Firestore instead of resetting them.
 */
export function mergePulledAlbumsWithExisting(
  existingAlbums: EventAlbum[],
  pulledAlbums: EventAlbum[],
  headerRow: string[] = []
): EventAlbum[] {
  const existingById = new Map(existingAlbums.map((a) => [a.id, a]));
  const headerMap = buildHeaderIndexMap(headerRow);
  const hasStatusCol =
    headerMap.has('followupstatus') ||
    headerMap.has('outcomestatus') ||
    headerMap.has('progressstatus') ||
    headerMap.has('status');
  const hasOutcomeCol =
    headerMap.has('outcomeobserved') ||
    headerMap.has('outcome') ||
    headerMap.has('changeobserved') ||
    headerMap.has('communityoutcome') ||
    headerMap.has('impact') ||
    headerMap.has('result');
  const hasFemaleCol = headerMap.has('femalecount') || headerMap.has('female') || headerMap.has('women');
  const hasMaleCol = headerMap.has('malecount') || headerMap.has('male') || headerMap.has('men');
  const hasChildrenCol = headerMap.has('childrencount') || headerMap.has('children');
  const hasYouthCol = headerMap.has('youthcount') || headerMap.has('youth');
  const hasPwdCol = headerMap.has('pwdcount') || headerMap.has('pwd') || headerMap.has('disabilities');
  const hasSpentCol =
    headerMap.has('amountspentusd') ||
    headerMap.has('amountspent') ||
    headerMap.has('spentusd') ||
    headerMap.has('expenditure');
  const hasDonorCol =
    headerMap.has('donorsource') ||
    headerMap.has('donor') ||
    headerMap.has('grant') ||
    headerMap.has('fundingsource');

  return pulledAlbums.map((pulled) => {
    const prev = existingById.get(pulled.id);
    if (!prev) return pulled;
    return {
      ...pulled,
      followUpStatus:
        hasStatusCol || (pulled.followUpStatus && pulled.followUpStatus !== 'Activity Completed')
          ? normalizeFollowUpStatus(pulled.followUpStatus)
          : normalizeFollowUpStatus(prev.followUpStatus),
      outcomeObserved:
        hasOutcomeCol || Boolean(pulled.outcomeObserved?.trim())
          ? (pulled.outcomeObserved ?? '')
          : (prev.outcomeObserved ?? ''),
      femaleCount: hasFemaleCol || (pulled.femaleCount ?? 0) > 0 ? (pulled.femaleCount ?? 0) : (prev.femaleCount ?? 0),
      maleCount: hasMaleCol || (pulled.maleCount ?? 0) > 0 ? (pulled.maleCount ?? 0) : (prev.maleCount ?? 0),
      childrenCount:
        hasChildrenCol || (pulled.childrenCount ?? 0) > 0 ? (pulled.childrenCount ?? 0) : (prev.childrenCount ?? 0),
      youthCount: hasYouthCol || (pulled.youthCount ?? 0) > 0 ? (pulled.youthCount ?? 0) : (prev.youthCount ?? 0),
      pwdCount: hasPwdCol || (pulled.pwdCount ?? 0) > 0 ? (pulled.pwdCount ?? 0) : (prev.pwdCount ?? 0),
      amountSpentUsd:
        hasSpentCol || (pulled.amountSpentUsd ?? 0) > 0
          ? sanitizeUsdAmount(pulled.amountSpentUsd)
          : sanitizeUsdAmount(prev.amountSpentUsd),
      donorSource:
        hasDonorCol || Boolean(pulled.donorSource?.trim())
          ? (pulled.donorSource ?? '')
          : (prev.donorSource ?? ''),
    };
  });
}

export function rowsToPhotos(rows: string[][], ownerId: string): AlbumPhoto[] {
  if (rows.length <= 1) return [];
  const headerMap = buildHeaderIndexMap(rows[0]);
  const hasKnownHeaders =
    headerMap.has('albumid') ||
    headerMap.has('imageurl') ||
    headerMap.has('image') ||
    headerMap.has('photo') ||
    headerMap.has('filename');
  const activeMap = hasKnownHeaders ? headerMap : new Map<string, number>();

  const out: AlbumPhoto[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const albumId = readMappedCell(r, activeMap, ['albumid', 'eventid', 'event', 'album'], 1).trim();
    const rawImageUrl = readMappedCell(
      r,
      activeMap,
      ['imageurl', 'image', 'photo', 'photourl', 'url'],
      6
    ).trim();
    const rawDriveFileId = readMappedCell(r, activeMap, ['drivefileid', 'fileid'], 7).trim();
    const driveWebViewLink = readMappedCell(
      r,
      activeMap,
      ['drivewebviewlink', 'webviewlink', 'drivelink'],
      8
    ).trim();
    const driveFileId =
      rawDriveFileId ||
      extractDriveFileIdFromUrl(rawImageUrl) ||
      extractDriveFileIdFromUrl(driveWebViewLink);
    // AppSheet Image fields can store a relative attachment name such as
    // "Photos_Images/abc.imageUrl.123456.jpg". That path only works inside
    // AppSheet; for the website and shared viewers, use the row's verified
    // Drive file ID whenever it is present. This also makes the same record
    // portable across phone, tablet, browser, and the published website.
    const imageUrl = driveFileId
      ? `https://lh3.googleusercontent.com/d/${driveFileId}=w1600`
      : normalizeDriveImageUrl(rawImageUrl);

    if (!albumId || !imageUrl) continue;

    const rawId = readMappedCell(r, activeMap, ['id', 'photoid'], 0).trim();
    const fileName =
      readMappedCell(r, activeMap, ['filename', 'file', 'name'], 2).trim().slice(0, 240) || 'photo.jpg';
    const rawDate = readMappedCell(r, activeMap, ['takendate', 'date'], 4).trim();
    const takenDate = normalizeSheetDate(rawDate);
    const id = normalizeFirestoreId(rawId, 'pho', `${albumId}_${fileName}_${takenDate}_${i}`);
    const rawShared = readMappedCell(r, activeMap, ['issharedpublic', 'sharedpublic'], 10).trim();

    out.push({
      id,
      ownerId,
      albumId,
      fileName,
      caption: readMappedCell(r, activeMap, ['caption', 'notes', 'description'], 3).trim().slice(0, 500),
      takenDate,
      place: readMappedCell(r, activeMap, ['place', 'location'], 5).trim().slice(0, 180),
      imageUrl: imageUrl.slice(0, 1500),
      driveFileId: driveFileId.slice(0, 200),
      driveWebViewLink: driveWebViewLink.slice(0, 1000),
      mimeType: readMappedCell(r, activeMap, ['mimetype', 'mime'], 9).trim().slice(0, 100) || 'image/jpeg',
      isSharedPublic: rawShared.toLowerCase() === 'true',
      submittedBy: readMappedCell(r, activeMap, ['submittedby', 'author', 'createdby', 'owneremail'], 11)
        .trim()
        .toLowerCase()
        .slice(0, 320),
      contentHash: readMappedCell(r, activeMap, ['contenthash', 'imagehash', 'filehash'])
        .trim()
        .toLowerCase()
        .slice(0, 64),
    });
  }
  return out;
}

export interface ProjectHighlightPhoto {
  photo: AlbumPhoto;
  album: EventAlbum;
}

export interface ProjectImpactProgress {
  projectId: string;
  projectName: string;
  code: string;
  lead: string;
  location: string;
  status: ProjectStatus;
  actualBeneficiaries: number;
  returningParticipants: number;
  totalAttendance: number;
  targetBeneficiaries: number;
  /** Whether this number was set specifically for the selected reporting year. */
  targetSource: 'annual' | 'legacy' | 'none';
  targetReportingYear: string | null;
  targetStatus: AnnualTargetStatus | null;
  targetNotes: string;
  progressPct: number | null;
  barFillPct: number;
  remainingBeneficiaries: number;
  isGoalReached: boolean;
  eventsCount: number;
  photosCount: number;
  highlightPhotos: ProjectHighlightPhoto[];
}

export interface ResolvedProjectTarget {
  targetBeneficiaries: number;
  source: 'annual' | 'legacy' | 'none';
  reportingYear: string | null;
  status: AnnualTargetStatus | null;
  notes: string;
}

/**
 * Select the target that applied to the reporting year. The old project target
 * remains a read-only fallback for existing archives until the owner creates
 * a year-specific target; this prevents a safe schema upgrade from changing
 * any historical progress figures unexpectedly.
 */
export function resolveProjectAnnualTarget(
  project: NgoProject | null | undefined,
  reportingYear: string,
  annualTargets: AnnualProjectTarget[] = []
): ResolvedProjectTarget {
  if (!project) {
    return {
      targetBeneficiaries: 0,
      source: 'none',
      reportingYear: null,
      status: null,
      notes: '',
    };
  }

  if (isValidReportingYear(reportingYear)) {
    const exact = annualTargets.find(
      (target) =>
        target.projectId === project.id && target.reportingYear === reportingYear
    );
    if (exact) {
      return {
        targetBeneficiaries: Math.max(0, Math.round(exact.targetBeneficiaries || 0)),
        source: 'annual',
        reportingYear,
        status: exact.status,
        notes: exact.notes?.trim() ?? '',
      };
    }
  }

  const legacyTarget = Number.isFinite(project.targetBeneficiaries)
    ? Math.max(0, Math.round(project.targetBeneficiaries || 0))
    : 0;
  return legacyTarget > 0
    ? {
        targetBeneficiaries: legacyTarget,
        source: 'legacy',
        reportingYear: isValidReportingYear(reportingYear) ? reportingYear : null,
        status: null,
        notes: '',
      }
    : {
        targetBeneficiaries: 0,
        source: 'none',
        reportingYear: isValidReportingYear(reportingYear) ? reportingYear : null,
        status: null,
        notes: '',
      };
}

export interface OverallTargetSummary {
  totalTargetedProjects: number;
  targetedActualBeneficiaries: number;
  totalTargetBeneficiaries: number;
  overallProgressPct: number | null;
}

export function isUnresolvedAppSheetPhoto(photo: AlbumPhoto): boolean {
  const url = (photo.imageUrl || '').trim();
  if (!url) return false;
  if (photo.driveFileId) return false;
  return !/^(https?:|data:|blob:|\/)/i.test(url);
}

export function computeProjectImpactProgress(
  projects: NgoProject[],
  albums: EventAlbum[],
  photos: AlbumPhoto[],
  options: { annualTargets?: AnnualProjectTarget[]; reportingYear?: string } = {}
): ProjectImpactProgress[] {
  const projectByKey = buildProjectLookup(projects);

  const photosByAlbum = new Map<string, AlbumPhoto[]>();
  for (const photo of photos) {
    const list = photosByAlbum.get(photo.albumId);
    if (list) list.push(photo);
    else photosByAlbum.set(photo.albumId, [photo]);
  }

  interface Bucket {
    project: NgoProject | null;
    displayName: string;
    albums: EventAlbum[];
    actualBeneficiaries: number;
    returningParticipants: number;
    photosCount: number;
  }

  const buckets = new Map<string, Bucket>();

  // Seed buckets from defined NGO projects first so projects with 0 filtered events
  // can still be surfaced when needed or queried for the sidebar.
  for (const proj of projects) {
    const key = proj.name.trim().toLowerCase();
    if (!key) continue;
    if (!buckets.has(key)) {
      buckets.set(key, {
        project: proj,
        displayName: proj.name.trim(),
        albums: [],
        actualBeneficiaries: 0,
        returningParticipants: 0,
        photosCount: 0,
      });
    }
  }

  for (const album of albums) {
    const rawProgram = album.program.trim() || 'General Field Work';
    const matchedProject = projectByKey.get(rawProgram.toLowerCase()) ?? null;
    const key = matchedProject
      ? matchedProject.name.trim().toLowerCase()
      : rawProgram.toLowerCase();
    const bucket = buckets.get(key) ?? {
      project: matchedProject,
      displayName: matchedProject?.name.trim() || rawProgram,
      albums: [],
      actualBeneficiaries: 0,
      returningParticipants: 0,
      photosCount: 0,
    };

    const reached = Number.isFinite(album.beneficiariesCount)
      ? Math.max(0, Math.round(album.beneficiariesCount))
      : 0;
    const returning = Number.isFinite(album.returningParticipants)
      ? Math.max(0, Math.round(album.returningParticipants!))
      : 0;
    bucket.albums.push(album);
    bucket.actualBeneficiaries += reached;
    bucket.returningParticipants += returning;
    bucket.photosCount += (photosByAlbum.get(album.id) ?? []).length;
    buckets.set(key, bucket);
  }

  const results: ProjectImpactProgress[] = [];

  for (const bucket of buckets.values()) {
    const proj = bucket.project;
    const target = resolveProjectAnnualTarget(
      proj,
      options.reportingYear ?? 'all',
      options.annualTargets ?? []
    );
    const targetBeneficiaries = target.targetBeneficiaries;
    const actualBeneficiaries = bucket.actualBeneficiaries;
    const returningParticipants = bucket.returningParticipants;
    const progressPct =
      targetBeneficiaries > 0
        ? Math.round((actualBeneficiaries / targetBeneficiaries) * 100)
        : null;
    const barFillPct =
      progressPct === null ? 0 : Math.min(100, Math.max(0, progressPct));
    const remainingBeneficiaries =
      targetBeneficiaries > 0
        ? Math.max(0, targetBeneficiaries - actualBeneficiaries)
        : 0;

    // Pick up to 3 highlight photos across matching events (newest events first,
    // prioritizing one photo per event before taking additional photos from the same event).
    const sortedAlbums = [...bucket.albums].sort((a, b) =>
      b.eventDate.localeCompare(a.eventDate)
    );
    const highlightPhotos: ProjectHighlightPhoto[] = [];
    const seenPhotoIds = new Set<string>();

    for (const alb of sortedAlbums) {
      if (highlightPhotos.length >= 3) break;
      const albPhotos = photosByAlbum.get(alb.id) ?? [];
      if (albPhotos.length > 0) {
        highlightPhotos.push({ photo: albPhotos[0], album: alb });
        seenPhotoIds.add(albPhotos[0].id);
      }
    }

    if (highlightPhotos.length < 3) {
      for (const alb of sortedAlbums) {
        const albPhotos = photosByAlbum.get(alb.id) ?? [];
        for (const ph of albPhotos) {
          if (highlightPhotos.length >= 3) break;
          if (seenPhotoIds.has(ph.id)) continue;
          highlightPhotos.push({ photo: ph, album: alb });
          seenPhotoIds.add(ph.id);
        }
        if (highlightPhotos.length >= 3) break;
      }
    }

    results.push({
      projectId: proj?.id ?? '',
      projectName: bucket.displayName,
      code: proj?.code ?? '',
      lead: proj?.lead ?? '',
      location: proj?.location ?? '',
      status: proj?.status ?? 'Active',
      actualBeneficiaries,
      returningParticipants,
      totalAttendance: actualBeneficiaries + returningParticipants,
      targetBeneficiaries,
      targetSource: target.source,
      targetReportingYear: target.reportingYear,
      targetStatus: target.status,
      targetNotes: target.notes,
      progressPct,
      barFillPct,
      remainingBeneficiaries,
      isGoalReached: targetBeneficiaries > 0 && actualBeneficiaries >= targetBeneficiaries,
      eventsCount: bucket.albums.length,
      photosCount: bucket.photosCount,
      highlightPhotos,
    });
  }

  return results.sort(
    (a, b) =>
      b.actualBeneficiaries - a.actualBeneficiaries ||
      b.eventsCount - a.eventsCount ||
      a.projectName.localeCompare(b.projectName)
  );
}

export function computeOverallTargetSummary(
  projectProgress: ProjectImpactProgress[]
): OverallTargetSummary {
  let totalTargetedProjects = 0;
  let targetedActualBeneficiaries = 0;
  let totalTargetBeneficiaries = 0;

  for (const row of projectProgress) {
    if (row.targetBeneficiaries > 0) {
      totalTargetedProjects += 1;
      targetedActualBeneficiaries += row.actualBeneficiaries;
      totalTargetBeneficiaries += row.targetBeneficiaries;
    }
  }

  const overallProgressPct =
    totalTargetBeneficiaries > 0
      ? Math.round((targetedActualBeneficiaries / totalTargetBeneficiaries) * 100)
      : null;

  return {
    totalTargetedProjects,
    targetedActualBeneficiaries,
    totalTargetBeneficiaries,
    overallProgressPct,
  };
}

export function computeScopedProjectTargetBreakdown(
  projects: NgoProject[],
  albums: EventAlbum[],
  photos: AlbumPhoto[],
  year: string,
  program: string = 'all',
  month: string = 'all',
  annualTargets: AnnualProjectTarget[] = []
): {
  rows: ProjectImpactProgress[];
  overall: OverallTargetSummary;
} {
  // Event counts honour the optional month filter. Target progress does not:
  // a December screen still compares the year-to-date unique reach with the
  // full annual target, rather than accidentally treating an annual goal as a
  // December-only goal.
  const periodAlbums = filterAndSortAlbums(
    albums,
    { year, month, program, query: '' },
    projects
  );
  const annualAlbums = filterAndSortAlbums(
    albums,
    { year, month: 'all', program, query: '' },
    projects
  );
  const targetProgramKey =
    program !== 'all'
      ? resolveCanonicalProgramName(program, projects).toLowerCase()
      : null;
  const scopedProjects =
    targetProgramKey === null
      ? projects
      : projects.filter((p) => p.name.trim().toLowerCase() === targetProgramKey);

  const annualRows = computeProjectImpactProgress(
    scopedProjects,
    annualAlbums,
    photos,
    { annualTargets, reportingYear: year }
  );
  const periodRows = computeProjectImpactProgress(
    scopedProjects,
    periodAlbums,
    photos,
    { annualTargets, reportingYear: year }
  );
  const periodByProjectKey = new Map(
    periodRows.map((row) => [row.projectId || row.projectName.trim().toLowerCase(), row])
  );

  const rows = annualRows
    .map((row) => {
      const periodRow = periodByProjectKey.get(row.projectId || row.projectName.trim().toLowerCase());
      return periodRow
        ? { ...row, eventsCount: periodRow.eventsCount, photosCount: periodRow.photosCount }
        : row;
    })
    .filter((row) => row.eventsCount > 0 || row.targetBeneficiaries > 0 || year === 'all');

  return {
    rows,
    overall: computeOverallTargetSummary(rows),
  };
}

function stableSyncRecordSignature(record: Record<string, unknown>): string {
  const { createdAtIso: _createdAtIso, localPreviewUrl: _localPreviewUrl, ...persisted } = record;
  const normalize = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>)
          .filter(([, child]) => child !== undefined)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, child]) => [key, normalize(child)])
      );
    }
    return value;
  };
  return JSON.stringify(normalize(persisted));
}

export function hasSyncedRecordChanged<T extends { id: string }>(
  previous: T | undefined,
  next: T
): boolean {
  if (!previous) return true;
  return (
    stableSyncRecordSignature(previous as T & Record<string, unknown>) !==
    stableSyncRecordSignature(next as T & Record<string, unknown>)
  );
}

function changedSyncedRecords<T extends { id: string }>(previous: T[], next: T[]): T[] {
  const previousById = new Map(previous.map((record) => [record.id, record]));
  return next.filter((record) => hasSyncedRecordChanged(previousById.get(record.id), record));
}

export function diffSyncedRecords(
  prevAlbums: EventAlbum[],
  nextAlbums: EventAlbum[],
  prevPhotos: AlbumPhoto[],
  nextPhotos: AlbumPhoto[],
  prevProjects: NgoProject[] = [],
  nextProjects: NgoProject[] = []
): {
  addedAlbums: EventAlbum[];
  addedPhotosCount: number;
  changedProjects: NgoProject[];
  changedAlbums: EventAlbum[];
  changedPhotos: AlbumPhoto[];
} {
  const prevAlbumIds = new Set(prevAlbums.map((a) => a.id));
  const prevPhotoIds = new Set(prevPhotos.map((p) => p.id));

  const addedAlbums = nextAlbums.filter((a) => !prevAlbumIds.has(a.id));
  const addedPhotosCount = nextPhotos.filter((p) => !prevPhotoIds.has(p.id)).length;

  return {
    addedAlbums,
    addedPhotosCount,
    changedProjects: changedSyncedRecords(prevProjects, nextProjects),
    changedAlbums: changedSyncedRecords(prevAlbums, nextAlbums),
    changedPhotos: changedSyncedRecords(prevPhotos, nextPhotos),
  };
}

export interface CoordinatorProjectLink {
  project: NgoProject;
  eventsCount: number;
  photosCount: number;
  actualBeneficiaries: number;
  returningParticipants: number;
  targetBeneficiaries: number;
  progressPct: number | null;
  places: string[];
  teamMembers: ProjectTeamMember[];
  communityFocalPeople: CommunityFocalPerson[];
  focalRaisingApproach: string;
}

export interface CoordinatorProfile {
  coordinatorKey: string;
  coordinatorName: string;
  coordinatorRole: string;
  coordinatorNote: string;
  coordinatorPhotoUrl: string;
  isUnassigned: boolean;
  projects: CoordinatorProjectLink[];
  teamMembers: Array<ProjectTeamMember & { projectId: string; projectName: string }>;
  communityFocalPeople: Array<CommunityFocalPerson & { projectId: string; projectName: string }>;
  uniqueTeamCount: number;
  uniqueFocalCount: number;
  totalEvents: number;
  totalPhotos: number;
  totalUniqueReached: number;
  totalReturning: number;
  places: string[];
}

export function buildCoordinatorProfiles(
  projects: NgoProject[],
  albums: EventAlbum[],
  photos: AlbumPhoto[],
  year: string = 'all'
): CoordinatorProfile[] {
  const periodAlbums = filterAndSortAlbums(
    albums,
    { year, program: 'all', query: '' },
    projects
  );
  const progressRows = computeProjectImpactProgress(projects, periodAlbums, photos);
  const progressByProjectId = new Map<string, ProjectImpactProgress>();
  for (const row of progressRows) {
    if (row.projectId) {
      progressByProjectId.set(row.projectId, row);
    }
  }

  const lookup = buildProjectLookup(projects);
  const placesByProjectId = new Map<string, Set<string>>();
  for (const alb of periodAlbums) {
    const matched = lookup.get(alb.program.trim().toLowerCase());
    if (!matched) continue;
    const place = alb.place.trim();
    if (!place) continue;
    const set = placesByProjectId.get(matched.id) ?? new Set<string>();
    set.add(place);
    placesByProjectId.set(matched.id, set);
  }

  interface Acc {
    coordinatorKey: string;
    coordinatorName: string;
    coordinatorRole: string;
    coordinatorNote: string;
    coordinatorPhotoUrl: string;
    isUnassigned: boolean;
    projects: CoordinatorProjectLink[];
    teamMembers: Array<ProjectTeamMember & { projectId: string; projectName: string }>;
    communityFocalPeople: Array<CommunityFocalPerson & { projectId: string; projectName: string }>;
    teamKeys: Set<string>;
    focalKeys: Set<string>;
    totalEvents: number;
    totalPhotos: number;
    totalUniqueReached: number;
    totalReturning: number;
    placesSet: Set<string>;
  }

  const byCoordinator = new Map<string, Acc>();

  for (const project of projects) {
    const rawLead = project.lead.trim();
    const isUnassigned = rawLead.length === 0;
    const coordinatorKey = isUnassigned ? '__unassigned__' : rawLead.toLowerCase();
    const coordinatorName = isUnassigned ? 'Unassigned Coordinator' : rawLead;

    const existing = byCoordinator.get(coordinatorKey) ?? {
      coordinatorKey,
      coordinatorName,
      coordinatorRole: project.coordinatorRole?.trim() || '',
      coordinatorNote: project.coordinatorNote?.trim() || '',
      coordinatorPhotoUrl: sanitizeProfilePhotoUrl(project.coordinatorPhotoUrl),
      isUnassigned,
      projects: [],
      teamMembers: [],
      communityFocalPeople: [],
      teamKeys: new Set<string>(),
      focalKeys: new Set<string>(),
      totalEvents: 0,
      totalPhotos: 0,
      totalUniqueReached: 0,
      totalReturning: 0,
      placesSet: new Set<string>(),
    };

    if (!existing.coordinatorRole && project.coordinatorRole?.trim()) {
      existing.coordinatorRole = project.coordinatorRole.trim();
    }
    if (!existing.coordinatorNote && project.coordinatorNote?.trim()) {
      existing.coordinatorNote = project.coordinatorNote.trim();
    }
    if (!existing.coordinatorPhotoUrl && project.coordinatorPhotoUrl?.trim()) {
      existing.coordinatorPhotoUrl = sanitizeProfilePhotoUrl(project.coordinatorPhotoUrl);
    }

    const prog = progressByProjectId.get(project.id);
    const projectPlaces = Array.from(placesByProjectId.get(project.id) ?? []).sort((a, b) =>
      a.localeCompare(b)
    );
    for (const pl of projectPlaces) {
      existing.placesSet.add(pl);
    }

    const team = project.teamMembers ?? [];
    const focal = project.communityFocalPeople ?? [];

    existing.projects.push({
      project,
      eventsCount: prog?.eventsCount ?? 0,
      photosCount: prog?.photosCount ?? 0,
      actualBeneficiaries: prog?.actualBeneficiaries ?? 0,
      returningParticipants: prog?.returningParticipants ?? 0,
      targetBeneficiaries: Math.max(0, Math.round(project.targetBeneficiaries || 0)),
      progressPct: prog?.progressPct ?? null,
      places: projectPlaces,
      teamMembers: team,
      communityFocalPeople: focal,
      focalRaisingApproach: project.focalRaisingApproach?.trim() || '',
    });

    for (const member of team) {
      const mName = (member.name ?? '').trim();
      const mRole = (member.role ?? '').trim();
      const mKey = `${mName.toLowerCase()}|${mRole.toLowerCase()}`;
      if (mName) existing.teamKeys.add(mKey);
      existing.teamMembers.push({
        ...member,
        projectId: project.id,
        projectName: project.name,
      });
    }

    for (const fp of focal) {
      const fName = (fp.name ?? '').trim();
      const fCommunity = (fp.community ?? '').trim();
      const fKey = `${fName.toLowerCase()}|${fCommunity.toLowerCase()}`;
      if (fName) existing.focalKeys.add(fKey);
      existing.communityFocalPeople.push({
        ...fp,
        projectId: project.id,
        projectName: project.name,
      });
    }

    existing.totalEvents += prog?.eventsCount ?? 0;
    existing.totalPhotos += prog?.photosCount ?? 0;
    existing.totalUniqueReached += prog?.actualBeneficiaries ?? 0;
    existing.totalReturning += prog?.returningParticipants ?? 0;

    byCoordinator.set(coordinatorKey, existing);
  }

  return Array.from(byCoordinator.values())
    .map((acc) => ({
      coordinatorKey: acc.coordinatorKey,
      coordinatorName: acc.coordinatorName,
      coordinatorRole: acc.coordinatorRole,
      coordinatorNote: acc.coordinatorNote,
      coordinatorPhotoUrl: acc.coordinatorPhotoUrl,
      isUnassigned: acc.isUnassigned,
      projects: acc.projects,
      teamMembers: acc.teamMembers,
      communityFocalPeople: acc.communityFocalPeople,
      uniqueTeamCount: acc.teamKeys.size,
      uniqueFocalCount: acc.focalKeys.size,
      totalEvents: acc.totalEvents,
      totalPhotos: acc.totalPhotos,
      totalUniqueReached: acc.totalUniqueReached,
      totalReturning: acc.totalReturning,
      places: Array.from(acc.placesSet).sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => {
      if (a.isUnassigned !== b.isUnassigned) return a.isUnassigned ? 1 : -1;
      return (
        b.projects.length - a.projects.length ||
        b.totalUniqueReached - a.totalUniqueReached ||
        a.coordinatorName.localeCompare(b.coordinatorName)
      );
    });
}

