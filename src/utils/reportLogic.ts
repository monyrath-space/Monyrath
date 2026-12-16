import type {
  AlbumFilterState,
  AlbumFormInput,
  AlbumPhoto,
  AnnualSummaryStats,
  EventAlbum,
  NgoPage,
  NgoProject,
  ProjectFormInput,
  ProjectStatus,
} from '../types';

export const PROGRAM_OPTIONS = [
  'Clean Water',
  'Community Health',
  'Rural Literacy',
  'Agroforestry',
  'Emergency Relief',
  'Youth & Women',
] as const;

export function getProjectNamesList(projects: NgoProject[], albums: EventAlbum[]): string[] {
  const names = new Set<string>();
  for (const p of projects) {
    if (p.name.trim()) names.add(p.name.trim());
  }
  for (const a of albums) {
    if (a.program.trim()) names.add(a.program.trim());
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

export function filterAndSortAlbums(
  albums: EventAlbum[],
  filters: AlbumFilterState
): EventAlbum[] {
  const q = filters.query.trim().toLowerCase();

  return albums
    .filter((album) => {
      if (filters.year !== 'all' && !album.eventDate.startsWith(filters.year)) {
        return false;
      }
      if (filters.program !== 'all' && album.program !== filters.program) {
        return false;
      }
      if (q.length > 0) {
        const hay = `${album.title} ${album.description} ${album.place} ${album.program}`.toLowerCase();
        if (!hay.includes(q)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
}

export function computeAnnualSummaryStats(
  albums: EventAlbum[],
  photos: AlbumPhoto[],
  year: string,
  program: string = 'all'
): AnnualSummaryStats {
  const filteredAlbums = filterAndSortAlbums(albums, {
    year,
    program,
    query: '',
  });
  const albumIds = new Set(filteredAlbums.map((a) => a.id));
  const filteredPhotos = photos.filter((p) => albumIds.has(p.albumId));

  const placeSet = new Set<string>();
  const programMap = new Map<
    string,
    { program: string; events: number; photos: number; beneficiaries: number }
  >();

  let totalBeneficiaries = 0;

  for (const album of filteredAlbums) {
    const cleanPlace = album.place.trim();
    if (cleanPlace) {
      placeSet.add(cleanPlace);
    }
    const ben = Number.isFinite(album.beneficiariesCount)
      ? Math.max(0, Math.round(album.beneficiariesCount))
      : 0;
    totalBeneficiaries += ben;

    const existing = programMap.get(album.program) ?? {
      program: album.program,
      events: 0,
      photos: 0,
      beneficiaries: 0,
    };
    existing.events += 1;
    existing.beneficiaries += ben;
    programMap.set(album.program, existing);
  }

  const albumProgramLookup = new Map<string, string>();
  for (const album of filteredAlbums) {
    albumProgramLookup.set(album.id, album.program);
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

  return {
    totalEvents: filteredAlbums.length,
    totalPhotos: filteredPhotos.length,
    uniquePlacesCount: placeSet.size,
    totalBeneficiaries,
    places: Array.from(placeSet).sort((a, b) => a.localeCompare(b)),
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
    return 'People reached must be zero or a positive number.';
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
  if (input.description.trim().length > 1000) {
    return 'Project description must be 1,000 characters or fewer.';
  }
  return null;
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

export function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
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
    'People Reached',
    'Photo Count',
    'Description',
    'Google Drive Folder ID',
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  for (const album of albums) {
    const albumPhotoCount = photos.filter((p) => p.albumId === album.id).length;
    rows.push(
      [
        orgName,
        year === 'all' ? 'All Years' : year,
        album.eventDate,
        album.title,
        album.program,
        album.place,
        album.beneficiariesCount,
        albumPhotoCount,
        album.description,
        album.driveFolderId || 'Local Archive',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }

  return rows.join('\n');
}

export function buildShareUrl(origin: string, pathname: string, shareId: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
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
  ],
  Events: [
    'id',
    'title',
    'eventDate',
    'place',
    'project',
    'beneficiariesCount',
    'description',
    'driveFolderId',
    'photoCount',
    'coverPhotoUrl',
    'submittedBy',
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
} as const;

export function pageToRows(page: NgoPage): string[][] {
  return [
    [...SHEET_HEADERS.Page_Info],
    [
      page.id,
      page.name,
      page.tagline,
      page.mission,
      page.headquarters,
      page.coverImageUrl,
      page.driveRootFolderId,
      page.shareId,
      String(page.isPublicShared),
      page.logoUrl ?? '',
    ],
  ];
}

export function projectsToRows(projects: NgoProject[]): string[][] {
  return [
    [...SHEET_HEADERS.Projects],
    ...projects.map((p) => [
      p.id,
      p.name,
      p.code,
      p.lead,
      p.location,
      p.status,
      String(p.targetBeneficiaries ?? 0),
      p.description,
    ]),
  ];
}

export function albumsToRows(albums: EventAlbum[]): string[][] {
  return [
    [...SHEET_HEADERS.Events],
    ...albums.map((a) => [
      a.id,
      a.title,
      a.eventDate,
      a.place,
      a.program,
      String(a.beneficiariesCount ?? 0),
      a.description,
      a.driveFolderId,
      String(a.photoCount ?? 0),
      a.coverPhotoUrl,
      a.submittedBy ?? '',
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
      p.imageUrl,
      p.driveFileId,
      p.driveWebViewLink,
      p.mimeType,
      String(p.isSharedPublic),
      p.submittedBy ?? '',
    ]),
  ];
}

export function rowsToProjects(rows: string[][], ownerId: string): NgoProject[] {
  if (rows.length <= 1) return [];
  const validStatuses = new Set<ProjectStatus>(['Active', 'Completed', 'Planned']);
  const out: NgoProject[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const name = String(r[1] ?? '').trim();
    if (!name) continue;
    const rawId = String(r[0] ?? '').trim();
    const id = /^[a-zA-Z0-9_-]+$/.test(rawId) ? rawId : generateSafeId('prj');
    const rawStatus = String(r[5] ?? 'Active').trim() as ProjectStatus;
    const status: ProjectStatus = validStatuses.has(rawStatus) ? rawStatus : 'Active';
    out.push({
      id,
      ownerId,
      name: name.slice(0, 120),
      code: String(r[2] ?? '').trim().slice(0, 32),
      lead: String(r[3] ?? '').trim().slice(0, 120),
      location: String(r[4] ?? '').trim().slice(0, 180),
      status,
      targetBeneficiaries: Math.max(0, Number(r[6] ?? 0) || 0),
      description: String(r[7] ?? '').trim().slice(0, 1000),
    });
  }
  return out;
}

export function rowsToAlbums(rows: string[][], ownerId: string): EventAlbum[] {
  if (rows.length <= 1) return [];
  const out: EventAlbum[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const title = String(r[1] ?? '').trim();
    if (!title) continue;
    const rawId = String(r[0] ?? '').trim();
    const id = /^[a-zA-Z0-9_-]+$/.test(rawId) ? rawId : generateSafeId('alb');
    const rawDate = String(r[2] ?? '').trim();
    const eventDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);
    out.push({
      id,
      ownerId,
      title: title.slice(0, 160),
      eventDate,
      place: String(r[3] ?? 'Field Site').trim().slice(0, 180) || 'Field Site',
      program: String(r[4] ?? 'Clean Water').trim().slice(0, 120) || 'Clean Water',
      beneficiariesCount: Math.max(0, Number(r[5] ?? 0) || 0),
      description: String(r[6] ?? 'Field event report').trim().slice(0, 2500) || 'Field event report',
      driveFolderId: String(r[7] ?? '').trim().slice(0, 200),
      photoCount: Math.max(0, Number(r[8] ?? 0) || 0),
      coverPhotoUrl: String(r[9] ?? '').trim().slice(0, 1000),
      submittedBy: String(r[10] ?? '').trim().toLowerCase().slice(0, 320),
    });
  }
  return out;
}

export function rowsToPhotos(rows: string[][], ownerId: string): AlbumPhoto[] {
  if (rows.length <= 1) return [];
  const out: AlbumPhoto[] = [];
  for (let i = 1; i < rows.length; i += 1) {
    const r = rows[i];
    const albumId = String(r[1] ?? '').trim();
    const imageUrl = String(r[6] ?? '').trim();
    if (!albumId || !imageUrl) continue;
    const rawId = String(r[0] ?? '').trim();
    const id = /^[a-zA-Z0-9_-]+$/.test(rawId) ? rawId : generateSafeId('pho');
    const rawDate = String(r[4] ?? '').trim();
    const takenDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
      ? rawDate
      : new Date().toISOString().slice(0, 10);
    out.push({
      id,
      ownerId,
      albumId,
      fileName: String(r[2] ?? 'photo.jpg').trim().slice(0, 240) || 'photo.jpg',
      caption: String(r[3] ?? '').trim().slice(0, 500),
      takenDate,
      place: String(r[5] ?? '').trim().slice(0, 180),
      imageUrl: imageUrl.slice(0, 1500),
      driveFileId: String(r[7] ?? '').trim().slice(0, 200),
      driveWebViewLink: String(r[8] ?? '').trim().slice(0, 1000),
      mimeType: String(r[9] ?? 'image/jpeg').trim().slice(0, 100),
      isSharedPublic: String(r[10] ?? 'false').toLowerCase() === 'true',
      submittedBy: String(r[11] ?? '').trim().toLowerCase().slice(0, 320),
    });
  }
  return out;
}
