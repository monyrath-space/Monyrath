import test from 'node:test';
import assert from 'node:assert/strict';
import {
  albumsToRows,
  buildCsvReport,
  buildShareUrl,
  computeAnnualSummaryStats,
  extractSpreadsheetId,
  filterAndSortAlbums,
  formatReadableDate,
  getAvailableYears,
  getProjectNamesList,
  parseShareIdFromSearch,
  pageToRows,
  photosToRows,
  projectsToRows,
  rowsToAlbums,
  rowsToPhotos,
  rowsToProjects,
  sanitizeDriveFolderName,
  validateAlbumInput,
  validateProjectInput,
} from './reportLogic';
import type { AlbumPhoto, EventAlbum, NgoPage, NgoProject } from '../types';

const samplePage: NgoPage = {
  id: 'page_1',
  ownerId: 'u1',
  name: 'Horizon NGO',
  tagline: 'Field Archive',
  mission: 'Clean water and literacy',
  headquarters: 'Phnom Penh',
  coverImageUrl: 'https://example.org/cover.jpg',
  logoUrl: 'https://example.org/logo.png',
  driveRootFolderId: 'fld_root',
  spreadsheetId: 'sheet_1',
  spreadsheetTitle: 'Horizon DB',
  shareId: 'ngo_12345678',
  isPublicShared: true,
};

const sampleProjects: NgoProject[] = [
  {
    id: 'prj_1',
    ownerId: 'u1',
    name: 'Clean Water',
    code: 'CW-2026',
    lead: 'Dara Sok',
    location: 'Kumi District',
    status: 'Active',
    targetBeneficiaries: 1200,
    description: 'Solar borehole and water filtration stations.',
  },
];

const sampleAlbums: EventAlbum[] = [
  {
    id: 'alb_1',
    ownerId: 'u1',
    title: 'Solar Borehole Commissioning',
    description: 'Installed clean drinking water station serving three hamlets.',
    eventDate: '2026-04-18',
    place: 'Kumi District, Eastern Region',
    program: 'Clean Water',
    beneficiariesCount: 420,
    driveFolderId: 'fld_1',
    photoCount: 2,
    coverPhotoUrl: '/img1.jpg',
  },
  {
    id: 'alb_2',
    ownerId: 'u1',
    title: 'Rural Reading Room Opening',
    description: 'Stocked 850 bilingual storybooks for primary students.',
    eventDate: '2025-11-09',
    place: 'Kampong Cham Province',
    program: 'Rural Literacy',
    beneficiariesCount: 185,
    driveFolderId: 'fld_2',
    photoCount: 1,
    coverPhotoUrl: '/img2.jpg',
  },
  {
    id: 'alb_3',
    ownerId: 'u1',
    title: 'Mobile Health Outreach Clinic',
    description: 'Provided maternal checkups and hypertension screening.',
    eventDate: '2026-08-03',
    place: 'Lugania Health Post',
    program: 'Community Health',
    beneficiariesCount: 310,
    driveFolderId: 'fld_3',
    photoCount: 1,
    coverPhotoUrl: '/img3.jpg',
  },
];

const samplePhotos: AlbumPhoto[] = [
  {
    id: 'p1',
    ownerId: 'u1',
    albumId: 'alb_1',
    caption: 'Tapstand opening',
    takenDate: '2026-04-18',
    place: 'Kumi District',
    imageUrl: '/img1.jpg',
    driveFileId: 'df1',
    driveWebViewLink: '',
    fileName: 'tapstand.jpg',
    mimeType: 'image/jpeg',
    isSharedPublic: true,
  },
  {
    id: 'p2',
    ownerId: 'u1',
    albumId: 'alb_1',
    caption: 'Water quality testing',
    takenDate: '2026-04-18',
    place: 'Kumi District',
    imageUrl: '/img1b.jpg',
    driveFileId: 'df2',
    driveWebViewLink: '',
    fileName: 'testing.jpg',
    mimeType: 'image/jpeg',
    isSharedPublic: true,
  },
  {
    id: 'p3',
    ownerId: 'u1',
    albumId: 'alb_2',
    caption: 'Students reading',
    takenDate: '2025-11-09',
    place: 'Kampong Cham Province',
    imageUrl: '/img2.jpg',
    driveFileId: 'df3',
    driveWebViewLink: '',
    fileName: 'library.jpg',
    mimeType: 'image/jpeg',
    isSharedPublic: true,
  },
  {
    id: 'p4',
    ownerId: 'u1',
    albumId: 'alb_3',
    caption: 'Blood pressure screening',
    takenDate: '2026-08-03',
    place: 'Lugania Health Post',
    imageUrl: '/img3.jpg',
    driveFileId: 'df4',
    driveWebViewLink: '',
    fileName: 'clinic.jpg',
    mimeType: 'image/jpeg',
    isSharedPublic: true,
  },
];

test('getAvailableYears returns descending unique years', () => {
  assert.deepEqual(getAvailableYears(sampleAlbums), ['2026', '2025']);
});

test('getProjectNamesList merges custom projects and event project names', () => {
  const names = getProjectNamesList(sampleProjects, sampleAlbums);
  assert.ok(names.includes('Clean Water'));
  assert.ok(names.includes('Rural Literacy'));
  assert.ok(names.includes('Community Health'));
});

test('filterAndSortAlbums filters by year, program, and search query sorted newest first', () => {
  const only2026 = filterAndSortAlbums(sampleAlbums, {
    year: '2026',
    program: 'all',
    query: '',
  });
  assert.equal(only2026.length, 2);
  assert.equal(only2026[0].id, 'alb_3');
  assert.equal(only2026[1].id, 'alb_1');

  const searchKumi = filterAndSortAlbums(sampleAlbums, {
    year: 'all',
    program: 'all',
    query: 'kumi',
  });
  assert.equal(searchKumi.length, 1);
  assert.equal(searchKumi[0].id, 'alb_1');
});

test('computeAnnualSummaryStats aggregates events, photos, places, and beneficiaries', () => {
  const stats2026 = computeAnnualSummaryStats(sampleAlbums, samplePhotos, '2026');
  assert.equal(stats2026.totalEvents, 2);
  assert.equal(stats2026.totalPhotos, 3);
  assert.equal(stats2026.uniquePlacesCount, 2);
  assert.equal(stats2026.totalBeneficiaries, 730);
  assert.equal(stats2026.programBreakdown.length, 2);
});

test('validateAlbumInput and validateProjectInput validate required fields', () => {
  const invalid = validateAlbumInput({
    title: '   ',
    description: 'Valid description',
    eventDate: '2026-04-18',
    place: 'Kumi',
    program: 'Clean Water',
    beneficiariesCount: 50,
  });
  assert.ok(invalid !== null);

  const valid = validateAlbumInput({
    title: 'Test Event',
    description: 'Valid description',
    eventDate: '2026-04-18',
    place: 'Kumi',
    program: 'Clean Water',
    beneficiariesCount: 50,
  });
  assert.equal(valid, null);

  assert.ok(
    validateProjectInput({
      name: '',
      code: 'P1',
      lead: 'Alex',
      location: 'Zone 1',
      status: 'Active',
      targetBeneficiaries: 100,
      description: '',
    }) !== null
  );
  assert.equal(
    validateProjectInput({
      name: 'Clean Water Expansion',
      code: 'CW-02',
      lead: 'Alex',
      location: 'Zone 1',
      status: 'Active',
      targetBeneficiaries: 100,
      description: 'Phase two boreholes',
    }),
    null
  );
});

test('extractSpreadsheetId parses full Google Sheets URLs and raw IDs', () => {
  assert.equal(
    extractSpreadsheetId('https://docs.google.com/spreadsheets/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms/edit#gid=0'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(
    extractSpreadsheetId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'),
    '1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms'
  );
  assert.equal(extractSpreadsheetId('not-a-valid'), null);
});

test('Google Sheets row serialization round-trips page info, projects, albums, and photos', () => {
  const pageRows = pageToRows(samplePage);
  assert.equal(pageRows.length, 2);
  assert.equal(pageRows[0][9], 'logoUrl');
  assert.equal(pageRows[1][9], 'https://example.org/logo.png');

  const projectRows = projectsToRows(sampleProjects);
  const parsedProjects = rowsToProjects(projectRows, 'u1');
  assert.equal(parsedProjects.length, 1);
  assert.equal(parsedProjects[0].name, 'Clean Water');
  assert.equal(parsedProjects[0].status, 'Active');

  const albumRows = albumsToRows(sampleAlbums);
  const parsedAlbums = rowsToAlbums(albumRows, 'u1');
  assert.equal(parsedAlbums.length, 3);
  assert.equal(parsedAlbums[0].title, 'Solar Borehole Commissioning');

  const photoRows = photosToRows(samplePhotos);
  const parsedPhotos = rowsToPhotos(photoRows, 'u1');
  assert.equal(parsedPhotos.length, 4);
  assert.equal(parsedPhotos[0].isSharedPublic, true);
});

test('sanitizeDriveFolderName, buildCsvReport, share URLs, and dates work', () => {
  assert.equal(
    sanitizeDriveFolderName('2026-04-18', 'Clean Water: Phase 1 / Sector 4?'),
    '2026-04-18 - Clean Water Phase 1 Sector 4'
  );
  const csv = buildCsvReport(sampleAlbums.slice(0, 1), samplePhotos, 'Horizon Field Archive', '2026');
  assert.match(csv, /"Kumi District, Eastern Region"/);
  const url = buildShareUrl('https://example.org/', '/', 'shr_abc12345');
  assert.equal(url, 'https://example.org/?share=shr_abc12345');
  assert.equal(parseShareIdFromSearch('?share=shr_abc12345'), 'shr_abc12345');
  assert.equal(formatReadableDate('2026-04-18'), 'April 18, 2026');
});

test('computeSingleAlbumReportSummary extracts album photos, locations, and multi-day span', async () => {
  const { computeSingleAlbumReportSummary } = await import('./reportLogic');
  const multiDayPhotos: AlbumPhoto[] = [
    ...samplePhotos,
    {
      id: 'p_extra',
      ownerId: 'u1',
      albumId: 'alb_1',
      caption: 'Handover ceremony',
      takenDate: '2026-04-20',
      place: 'Kumi Village Well #2',
      imageUrl: '/img1c.jpg',
      driveFileId: 'df5',
      driveWebViewLink: '',
      fileName: 'handover.jpg',
      mimeType: 'image/jpeg',
      isSharedPublic: true,
    },
  ];
  const summary = computeSingleAlbumReportSummary(sampleAlbums[0], multiDayPhotos);
  assert.equal(summary.photoCount, 3);
  assert.ok(summary.locations.includes('Kumi District, Eastern Region'));
  assert.ok(summary.locations.includes('Kumi Village Well #2'));
  assert.equal(summary.dateRangeLabel, 'April 18, 2026 – April 20, 2026');
});
