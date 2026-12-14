import type { AlbumPhoto, EventAlbum, NgoPage, NgoProject } from '../types';
import {
  albumsToRows,
  pageToRows,
  photosToRows,
  projectsToRows,
  rowsToAlbums,
  rowsToPhotos,
  rowsToProjects,
  SHEET_HEADERS,
} from '../utils/reportLogic';

const SHEETS_API = 'https://sheets.googleapis.com/v4/spreadsheets';

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetNames: string[];
  spreadsheetUrl: string;
}

const REQUIRED_TABS = ['Page_Info', 'Projects', 'Events', 'Photos'] as const;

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
  const title = `${orgName.trim() || 'NGO Field Archive'} — AppSheet Database`;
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
    if (!batchRes.ok) {
      const text = await batchRes.text();
      throw new Error(`Could not prepare sheet tabs (${batchRes.status}): ${text}`);
    }
    return await inspectSpreadsheet(accessToken, spreadsheetId);
  }

  return meta;
}

async function clearAndWriteTab(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  values: string[][]
): Promise<void> {
  const clearRes = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A:Z`
    )}:clear`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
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
        values,
      }),
    }
  );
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
}): Promise<void> {
  const { accessToken, spreadsheetId, page, projects, albums, photos } = params;
  await ensureRequiredTabs(accessToken, spreadsheetId);

  await clearAndWriteTab(accessToken, spreadsheetId, 'Page_Info', pageToRows(page));
  await clearAndWriteTab(accessToken, spreadsheetId, 'Projects', projectsToRows(projects));
  await clearAndWriteTab(accessToken, spreadsheetId, 'Events', albumsToRows(albums));
  await clearAndWriteTab(accessToken, spreadsheetId, 'Photos', photosToRows(photos));
}

async function readTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<string[][]> {
  const res = await fetch(
    `${SHEETS_API}/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(
      `${tabName}!A1:Z1000`
    )}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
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
}): Promise<{
  pagePatch: Partial<NgoPage>;
  projects: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  hasData: boolean;
}> {
  const { accessToken, spreadsheetId, currentPage, ownerId } = params;
  const meta = await inspectSpreadsheet(accessToken, spreadsheetId);
  const tabs = new Set(meta.sheetNames);

  const pageRows = tabs.has('Page_Info')
    ? await readTabValues(accessToken, spreadsheetId, 'Page_Info')
    : [];
  const projectRows = tabs.has('Projects')
    ? await readTabValues(accessToken, spreadsheetId, 'Projects')
    : [];
  const eventRows = tabs.has('Events')
    ? await readTabValues(accessToken, spreadsheetId, 'Events')
    : [];
  const photoRows = tabs.has('Photos')
    ? await readTabValues(accessToken, spreadsheetId, 'Photos')
    : [];

  let pagePatch: Partial<NgoPage> = {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.title,
  };

  if (pageRows.length > 1) {
    const row = pageRows[1];
    pagePatch = {
      ...pagePatch,
      name: String(row[1] ?? currentPage.name).trim() || currentPage.name,
      tagline: String(row[2] ?? currentPage.tagline).trim(),
      mission: String(row[3] ?? currentPage.mission).trim(),
      headquarters: String(row[4] ?? currentPage.headquarters).trim(),
      coverImageUrl: String(row[5] ?? currentPage.coverImageUrl).trim() || currentPage.coverImageUrl,
      driveRootFolderId: String(row[6] ?? currentPage.driveRootFolderId).trim(),
      logoUrl: row[9] !== undefined ? String(row[9]).trim() : currentPage.logoUrl ?? '',
    };
  }

  const projects = rowsToProjects(projectRows, ownerId);
  const albums = rowsToAlbums(eventRows, ownerId);
  const photos = rowsToPhotos(photoRows, ownerId);

  // If the sheet is completely empty (no headers yet), seed headers cleanly
  const hasData =
    pageRows.length > 1 || projects.length > 0 || albums.length > 0 || photos.length > 0;

  if (!tabs.has('Projects') || !tabs.has('Events')) {
    await ensureRequiredTabs(accessToken, spreadsheetId);
    if (!hasData) {
      await clearAndWriteTab(accessToken, spreadsheetId, 'Projects', [[...SHEET_HEADERS.Projects]]);
      await clearAndWriteTab(accessToken, spreadsheetId, 'Events', [[...SHEET_HEADERS.Events]]);
      await clearAndWriteTab(accessToken, spreadsheetId, 'Photos', [[...SHEET_HEADERS.Photos]]);
    }
  }

  return { pagePatch, projects, albums, photos, hasData };
}
