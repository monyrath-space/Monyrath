import type { AnnualProjectTarget, AlbumPhoto, EventAlbum, NgoPage, NgoProject } from '../types';
import {
  annualTargetsToRows,
  albumsToRows,
  pageToRows,
  parseGvizTableToRows,
  photosToRows,
  projectsToRows,
  rowsToAlbums,
  rowsToAnnualTargets,
  rowsToPagePatch,
  rowsToPhotos,
  rowsToProjects,
  SHEET_HEADERS,
} from '../utils/reportLogic';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetNames: string[];
  spreadsheetUrl: string;
}

export interface PulledSpreadsheetResult {
  pagePatch: Partial<NgoPage>;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  annualTargets: AnnualProjectTarget[];
  projectHeaderRow?: string[];
  eventHeaderRow?: string[];
  hasData: boolean;
  presentTabs: {
    pageInfo: boolean;
    projects: boolean;
    events: boolean;
    photos: boolean;
    annualTargets: boolean;
  };
}

const REQUIRED_TABS = ['Page_Info', 'Projects', 'Events', 'Photos', 'Annual_Targets'] as const;

function findSheetTab(sheetNames: string[], candidates: string[]): string | null {
  const lowerLookup = new Map(sheetNames.map((n) => [n.trim().toLowerCase(), n]));
  for (const cand of candidates) {
    const match = lowerLookup.get(cand.toLowerCase());
    if (match) return match;
  }
  return null;
}

function reconcilePhotosAndAlbums(
  rawAlbums: EventAlbum[],
  rawPhotos: AlbumPhoto[]
): { albums: EventAlbum[]; photos: AlbumPhoto[] } {
  const albumIds = new Set(rawAlbums.map((a) => a.id));
  const albumIdByTitle = new Map(
    rawAlbums.map((a) => [a.title.trim().toLowerCase(), a.id])
  );

  const photos = rawPhotos.map((ph) => {
    if (albumIds.has(ph.albumId)) return ph;
    const matchedByTitle = albumIdByTitle.get(ph.albumId.trim().toLowerCase());
    return matchedByTitle ? { ...ph, albumId: matchedByTitle } : ph;
  });

  const photosByAlbum = new Map<string, AlbumPhoto[]>();
  for (const ph of photos) {
    const arr = photosByAlbum.get(ph.albumId);
    if (arr) arr.push(ph);
    else photosByAlbum.set(ph.albumId, [ph]);
  }

  const albums = rawAlbums.map((alb) => {
    const child = photosByAlbum.get(alb.id) ?? [];
    return {
      ...alb,
      photoCount: child.length,
      coverPhotoUrl: alb.coverPhotoUrl || child[0]?.imageUrl || '',
    };
  });

  return { albums, photos };
}

export async function inspectSpreadsheet(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const res = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect Google Drive & Sheets.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Could not access Google Sheet (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  };

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Linked NGO Archive Sheet',
    sheetNames: (data.sheets ?? [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
  };
}

export async function createLinkedSpreadsheet(
  accessToken: string,
  orgName: string
): Promise<SpreadsheetMetadata> {
  const title = `${orgName.trim() || 'NGO Field Work Update'} — AppSheet Database`;
  const res = await fetch(SHEETS_API, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: REQUIRED_TABS.map((tabName) => ({
        properties: {
          title: tabName,
          gridProperties: { frozenRowCount: 1 },
        },
      })),
    }),
  });

  if (res.status === 401) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect Google Drive & Sheets.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Could not create Google Sheet (${res.status}): ${text}`);
  }

  const created = (await res.json()) as {
    spreadsheetId: string;
    spreadsheetUrl?: string;
  };

  return {
    spreadsheetId: created.spreadsheetId,
    title,
    sheetNames: [...REQUIRED_TABS],
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
  };
}

export async function ensureRequiredTabs(
  accessToken: string,
  spreadsheetId: string
): Promise<SpreadsheetMetadata> {
  const meta = await inspectSpreadsheet(accessToken, spreadsheetId);
  const existing = new Set(meta.sheetNames);
  const missing = REQUIRED_TABS.filter((t) => !existing.has(t));

  if (missing.length > 0) {
    const batchRes = await fetch(
      `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: missing.map((tabName) => ({
            addSheet: {
              properties: {
                title: tabName,
                gridProperties: { frozenRowCount: 1 },
              },
            },
          })),
        }),
      }
    );
    if (batchRes.status === 401) {
      throw new SheetsAuthError('Google Sheets session expired. Please reconnect Google Drive & Sheets.');
    }
    if (!batchRes.ok) {
      const text = await batchRes.text();
      throw new Error(`Could not prepare sheet tabs (${batchRes.status}): ${text}`);
    }
    return await inspectSpreadsheet(accessToken, spreadsheetId);
  }

  return meta;
}

function sanitizeSheetCellValue(value: string): string {
  const str = String(value ?? '');
  if (!str) return '';
  if (/^[=+@\t\r]/.test(str)) {
    return `'${str}`;
  }
  if (str.startsWith('-') && !/^-?\d+(\.\d+)?$/.test(str)) {
    return `'${str}`;
  }
  return str;
}

async function clearAndWriteTab(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  values: string[][]
): Promise<void> {
  const safeValues = values.map((row) => row.map(sanitizeSheetCellValue));
  const clearRes = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A:Z`
    )}:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (clearRes.status === 401) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect Google Drive & Sheets.');
  }
  if (!clearRes.ok) {
    const text = await clearRes.text();
    throw new Error(`Could not clear "${tabName}" (${clearRes.status}): ${text}`);
  }

  const writeRes = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A1`
    )}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: `${tabName}!A1`,
        majorDimension: 'ROWS',
        values: safeValues,
      }),
    }
  );
  if (writeRes.status === 401) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect Google Drive & Sheets.');
  }
  if (!writeRes.ok) {
    const text = await writeRes.text();
    throw new Error(`Could not write "${tabName}" (${writeRes.status}): ${text}`);
  }
}

export async function pushAllToSpreadsheet(params: {
  accessToken: string;
  spreadsheetId: string;
  page: NgoPage;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  annualTargets?: AnnualProjectTarget[];
}): Promise<void> {
  const { accessToken, spreadsheetId, page, projects, albums, photos, annualTargets = [] } = params;
  await ensureRequiredTabs(accessToken, spreadsheetId);

  await clearAndWriteTab(accessToken, spreadsheetId, 'Page_Info', pageToRows(page));
  await clearAndWriteTab(accessToken, spreadsheetId, 'Projects', projectsToRows(projects));
  await clearAndWriteTab(accessToken, spreadsheetId, 'Events', albumsToRows(albums, photos));
  await clearAndWriteTab(accessToken, spreadsheetId, 'Photos', photosToRows(photos));
  await clearAndWriteTab(
    accessToken,
    spreadsheetId,
    'Annual_Targets',
    annualTargetsToRows(annualTargets)
  );
}

async function readTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<string[][]> {
  const res = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A1:Z2000`
    )}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) {
    throw new SheetsAuthError('Google Sheets session expired. Please reconnect Google Drive & Sheets.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Could not read "${tabName}" (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { values?: string[][] };
  return data.values ?? [];
}

export async function pullAllFromSpreadsheet(params: {
  accessToken: string;
  spreadsheetId: string;
  currentPage: NgoPage;
  ownerId: string;
}): Promise<PulledSpreadsheetResult> {
  const { accessToken, spreadsheetId, currentPage, ownerId } = params;
  const meta = await inspectSpreadsheet(accessToken, spreadsheetId);

  const pageTab = findSheetTab(meta.sheetNames, ['Page_Info', 'PageInfo', 'Page']);
  const projectsTab = findSheetTab(meta.sheetNames, ['Projects', 'Project', 'Programs']);
  const eventsTab = findSheetTab(meta.sheetNames, ['Events', 'Event', 'Albums', 'Sheet1']);
  const photosTab = findSheetTab(meta.sheetNames, ['Photos', 'Photo', 'Images']);
  const annualTargetsTab = findSheetTab(meta.sheetNames, [
    'Annual_Targets',
    'Annual Targets',
    'Project Annual Targets',
  ]);

  const pageRows = pageTab ? await readTabValues(accessToken, spreadsheetId, pageTab) : [];
  const projectRows = projectsTab ? await readTabValues(accessToken, spreadsheetId, projectsTab) : [];
  const eventRows = eventsTab ? await readTabValues(accessToken, spreadsheetId, eventsTab) : [];
  const photoRows = photosTab ? await readTabValues(accessToken, spreadsheetId, photosTab) : [];
  const annualTargetRows = annualTargetsTab
    ? await readTabValues(accessToken, spreadsheetId, annualTargetsTab)
    : [];

  const pagePatch: Partial<NgoPage> = {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.title,
    ...rowsToPagePatch(pageRows, currentPage),
    ...(annualTargetsTab ? { annualTargets: rowsToAnnualTargets(annualTargetRows) } : {}),
  };

  const projects = rowsToProjects(projectRows, ownerId);
  const rawAlbums = rowsToAlbums(eventRows, ownerId);
  const rawPhotos = rowsToPhotos(photoRows, ownerId);
  const { albums, photos } = reconcilePhotosAndAlbums(rawAlbums, rawPhotos);
  const annualTargets = rowsToAnnualTargets(annualTargetRows);

  const hasData =
    pageRows.length > 1 ||
    projects.length > 0 ||
    albums.length > 0 ||
    photos.length > 0 ||
    annualTargets.length > 0;

  if (!projectsTab || !eventsTab) {
    await ensureRequiredTabs(accessToken, spreadsheetId);
    if (!hasData) {
      await clearAndWriteTab(accessToken, spreadsheetId, 'Projects', [[...SHEET_HEADERS.Projects]]);
      await clearAndWriteTab(accessToken, spreadsheetId, 'Events', [[...SHEET_HEADERS.Events]]);
      await clearAndWriteTab(accessToken, spreadsheetId, 'Photos', [[...SHEET_HEADERS.Photos]]);
      await clearAndWriteTab(
        accessToken,
        spreadsheetId,
        'Annual_Targets',
        [[...SHEET_HEADERS.Annual_Targets]]
      );
    }
  }

  return {
    pagePatch,
    projects,
    albums,
    photos,
    annualTargets,
    projectHeaderRow: projectRows[0] ?? [],
    eventHeaderRow: eventRows[0] ?? [],
    hasData,
    presentTabs: {
      pageInfo: Boolean(pageTab),
      projects: Boolean(projectsTab),
      events: Boolean(eventsTab),
      photos: Boolean(photosTab),
      annualTargets: Boolean(annualTargetsTab),
    },
  };
}

async function fetchPublicGvizTab(
  spreadsheetId: string,
  tabName: string
): Promise<string[][] | null> {
  try {
    const res = await fetch(
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(
        spreadsheetId
      )}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(tabName)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const text = await res.text();
    if (!text.includes('setResponse(')) return null;
    return parseGvizTableToRows(text);
  } catch {
    return null;
  }
}

export async function pullPublicSpreadsheetFallback(params: {
  spreadsheetId: string;
  currentPage: NgoPage;
  ownerId: string;
}): Promise<PulledSpreadsheetResult | null> {
  const { spreadsheetId, currentPage, ownerId } = params;
  const [pageRows, projectRows, eventRows, photoRows, annualTargetRows] = await Promise.all([
    fetchPublicGvizTab(spreadsheetId, 'Page_Info'),
    fetchPublicGvizTab(spreadsheetId, 'Projects'),
    fetchPublicGvizTab(spreadsheetId, 'Events'),
    fetchPublicGvizTab(spreadsheetId, 'Photos'),
    fetchPublicGvizTab(spreadsheetId, 'Annual_Targets'),
  ]);

  if (!pageRows && !projectRows && !eventRows && !photoRows && !annualTargetRows) {
    return null;
  }

  const pagePatch: Partial<NgoPage> = {
    spreadsheetId,
    ...(pageRows ? rowsToPagePatch(pageRows, currentPage) : {}),
    ...(annualTargetRows ? { annualTargets: rowsToAnnualTargets(annualTargetRows) } : {}),
  };

  const projects = projectRows ? rowsToProjects(projectRows, ownerId) : [];
  const rawAlbums = eventRows ? rowsToAlbums(eventRows, ownerId) : [];
  const rawPhotos = photoRows ? rowsToPhotos(photoRows, ownerId) : [];
  const { albums, photos } = reconcilePhotosAndAlbums(rawAlbums, rawPhotos);
  const annualTargets = annualTargetRows ? rowsToAnnualTargets(annualTargetRows) : [];

  const hasData =
    Boolean(pageRows && pageRows.length > 1) ||
    projects.length > 0 ||
    albums.length > 0 ||
    photos.length > 0 ||
    annualTargets.length > 0;

  return {
    pagePatch,
    projects,
    albums,
    photos,
    annualTargets,
    projectHeaderRow: projectRows?.[0] ?? [],
    eventHeaderRow: eventRows?.[0] ?? [],
    hasData,
    presentTabs: {
      pageInfo: Boolean(pageRows),
      projects: Boolean(projectRows),
      events: Boolean(eventRows),
      photos: Boolean(photoRows),
      annualTargets: Boolean(annualTargetRows),
    },
  };
}
