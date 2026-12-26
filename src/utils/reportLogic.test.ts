import test from 'node:test';
import assert from 'node:assert/strict';
import {
  albumsToRows,
  buildAlbumDirectUrl,
  buildCsvReport,
  buildShareUrl,
  computeAnnualSummaryStats,
  extractSpreadsheetId,
  filterAndSortAlbums,
  formatReadableDate,
  formatViewerSignInError,
  getAvailableYears,
  getProjectNamesList,
  isRestrictedInAppBrowser,
  parseAlbumIdFromSearch,
  parseShareIdFromSearch,
  pageToRows,
  photosToRows,
  projectsToRows,
  resolvePublicShareOrigin,
  rowsToAlbums,
  rowsToPhotos,
  rowsToProjects,
  sanitizeDriveFolderName,
  updateAlbumQueryParam,
  validateAlbumInput,
  validateProjectInput,
} from './reportLogic';
import type { AlbumPhoto, EventAlbum, NgoPage, NgoProject } from '../types';

const samplePage: NgoPage = {
  id: 'page_1',
  ownerId: 'u1',
  name: 'Horizon NGO',
  tagline: 'Field Work Update',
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

  const onlyAugust = filterAndSortAlbums(sampleAlbums, {
    year: 'all',
    month: '08',
    program: 'all',
    query: '',
  });
  assert.equal(onlyAugust.length, 1);
  assert.equal(onlyAugust[0].id, 'alb_3');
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

test('annual targets round-trip independently and annual progress ignores the month filter', async () => {
  const {
    annualTargetsToRows,
    computeScopedProjectTargetBreakdown,
    resolveProjectAnnualTarget,
    rowsToAnnualTargets,
  } = await import('./reportLogic');

  const targets = [
    {
      id: 'prj_1-2027',
      projectId: 'prj_1',
      reportingYear: '2027',
      targetBeneficiaries: 800,
      status: 'Approved' as const,
      notes: 'Expanded village outreach.',
      updatedBy: 'owner@example.org',
      updatedAtIso: '2027-01-02T10:00:00.000Z',
    },
  ];
  const rows = annualTargetsToRows(targets);
  assert.equal(rows[0][3], 'annualUniquePeopleTarget');
  assert.deepEqual(rowsToAnnualTargets(rows), targets);

  const resolved = resolveProjectAnnualTarget(sampleProjects[0], '2027', targets);
  assert.equal(resolved.targetBeneficiaries, 800);
  assert.equal(resolved.source, 'annual');
  assert.equal(resolveProjectAnnualTarget(sampleProjects[0], '2028', targets).source, 'legacy');

  const yearlyAlbums: EventAlbum[] = [
    {
      ...sampleAlbums[0],
      id: 'alb_2027_march',
      eventDate: '2027-03-12',
      beneficiariesCount: 140,
    },
    {
      ...sampleAlbums[0],
      id: 'alb_2027_december',
      eventDate: '2027-12-18',
      beneficiariesCount: 60,
    },
  ];
  const breakdown = computeScopedProjectTargetBreakdown(
    sampleProjects,
    yearlyAlbums,
    [],
    '2027',
    'all',
    '12',
    targets
  );
  assert.equal(breakdown.rows[0].eventsCount, 1); // December list/scope
  assert.equal(breakdown.rows[0].actualBeneficiaries, 200); // full 2027 progress
  assert.equal(breakdown.rows[0].targetBeneficiaries, 800);
  assert.equal(breakdown.rows[0].progressPct, 25);
});

test('cover slideshow URLs preserve order through Sheets and keep legacy primary fallback', async () => {
  const { getPageCoverImageUrls, normalizeCoverImageUrls, rowsToPagePatch } = await import('./reportLogic');
  const pageWithCovers: NgoPage = {
    ...samplePage,
    coverImageUrls: [
      'https://example.org/cover-a.jpg',
      'https://example.org/cover-b.jpg',
      'https://example.org/cover-c.jpg',
    ],
  };
  const pageRows = pageToRows(pageWithCovers);
  assert.equal(pageRows[0].at(-1), 'coverImageUrlsJson');
  assert.equal(pageRows[1].at(-1), JSON.stringify(pageWithCovers.coverImageUrls));
  assert.equal(pageRows[1][5], 'https://example.org/cover-a.jpg');

  const patch = rowsToPagePatch(pageRows, samplePage);
  assert.deepEqual(patch.coverImageUrls, pageWithCovers.coverImageUrls);
  assert.equal(patch.coverImageUrl, 'https://example.org/cover-a.jpg');
  assert.deepEqual(getPageCoverImageUrls({ ...samplePage, ...patch }), pageWithCovers.coverImageUrls);
  assert.deepEqual(
    normalizeCoverImageUrls([' https://example.org/a.jpg ', 'https://example.org/a.jpg'], 'https://example.org/b.jpg'),
    ['https://example.org/a.jpg']
  );
  assert.deepEqual(normalizeCoverImageUrls([], 'https://example.org/b.jpg'), ['https://example.org/b.jpg']);
});

test('sanitizeDriveFolderName, buildCsvReport, share URLs, and dates work', () => {
  assert.equal(
    sanitizeDriveFolderName('2026-04-18', 'Clean Water: Phase 1 / Sector 4?'),
    '2026-04-18 - Clean Water Phase 1 Sector 4'
  );
  const csv = buildCsvReport(sampleAlbums.slice(0, 1), samplePhotos, 'NGO Field Work Update', '2026');
  assert.match(csv, /"Kumi District, Eastern Region"/);
  const url = buildShareUrl('https://example.org/', '/', 'shr_abc12345');
  assert.equal(url, 'https://example.org/?share=shr_abc12345');
  assert.equal(parseShareIdFromSearch('?share=shr_abc12345'), 'shr_abc12345');
  assert.equal(parseShareIdFromSearch('?utm_source=email&share=ngo_m1abc_12345678&tab=albums'), 'ngo_m1abc_12345678');
  assert.equal(parseShareIdFromSearch('?share=  ngo_m1abc_12345678  '), 'ngo_m1abc_12345678');
  assert.equal(parseShareIdFromSearch(''), null);
  assert.equal(
    resolvePublicShareOrigin('https://ais-dev-uoqv2k6wklfkirq45bqqbh-1036139395957.asia-east1.run.app/'),
    'https://ais-pre-uoqv2k6wklfkirq45bqqbh-1036139395957.asia-east1.run.app'
  );
  assert.equal(
    buildShareUrl('https://ais-dev-demo.asia-east1.run.app', '/', 'ngo_mxm0suzf_zgz4a0jh'),
    'https://ais-pre-demo.asia-east1.run.app/?share=ngo_mxm0suzf_zgz4a0jh'
  );
  assert.equal(
    isRestrictedInAppBrowser('Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 [FBAN/FBIOS;FBAV/440]'),
    true
  );
  assert.equal(
    isRestrictedInAppBrowser('Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36'),
    false
  );
  assert.match(
    formatViewerSignInError(new Error('Unable to process request due to missing initial state.')),
    /Chrome or Safari/i
  );
  assert.match(formatViewerSignInError(new Error('Firebase: Error (auth/popup-blocked).')), /pop-up/i);
  assert.equal(formatReadableDate('2026-04-18'), 'April 18, 2026');
});

test('direct album link helpers build, parse, validate, and preserve share/preview params', () => {
  assert.equal(
    buildAlbumDirectUrl('https://ais-dev-demo.asia-east1.run.app/', '/', 'alb_clean_water_2026', {
      shareId: 'ngo_mxm0suzf_zgz4a0jh',
      includeShare: true,
    }),
    'https://ais-pre-demo.asia-east1.run.app/?share=ngo_mxm0suzf_zgz4a0jh&album=alb_clean_water_2026'
  );
  assert.equal(
    buildAlbumDirectUrl('http://localhost:3000', '/', 'alb_clean_water_2026', {
      shareId: 'horizon_2026_field',
      includeShare: false,
      preview: true,
    }),
    'http://localhost:3000/?preview=1&album=alb_clean_water_2026'
  );
  assert.equal(
    buildAlbumDirectUrl('https://example.org', '/archive/', 'alb_mobile_clinic_2026'),
    'https://example.org/archive/?album=alb_mobile_clinic_2026'
  );
  assert.equal(parseAlbumIdFromSearch('?album=alb_clean_water_2026'), 'alb_clean_water_2026');
  assert.equal(
    parseAlbumIdFromSearch('?share=ngo_m1abc_12345678&album=%20alb_clean_water_2026%20'),
    'alb_clean_water_2026'
  );
  assert.equal(parseAlbumIdFromSearch('?album=a'), null);
  assert.equal(parseAlbumIdFromSearch('?album=bad<script>'), null);
  assert.equal(parseAlbumIdFromSearch(''), null);
  assert.equal(
    buildAlbumDirectUrl('https://example.org', '/', 'bad id with spaces!'),
    'https://example.org/'
  );
  assert.equal(
    updateAlbumQueryParam('?share=ngo_m1abc_12345678', 'alb_clean_water_2026'),
    '?share=ngo_m1abc_12345678&album=alb_clean_water_2026'
  );
  assert.equal(
    updateAlbumQueryParam('?share=ngo_m1abc_12345678&album=alb_clean_water_2026', null),
    '?share=ngo_m1abc_12345678'
  );
  assert.equal(
    updateAlbumQueryParam('?preview=1&album=alb_clean_water_2026', 'alb_agroforestry_2026'),
    '?preview=1&album=alb_agroforestry_2026'
  );
  assert.equal(updateAlbumQueryParam('?album=alb_clean_water_2026', null), '');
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

test('AppSheet row parsing normalizes MM/DD/YYYY dates and extracts Drive file IDs', async () => {
  const { normalizeSheetDate, extractDriveFileIdFromUrl, appSheetImageReference } = await import('./reportLogic');
  assert.equal(normalizeSheetDate('4/5/2026'), '2026-04-05');
  assert.equal(normalizeSheetDate('12/16/2026 09:30:00'), '2026-12-16');
  assert.equal(normalizeSheetDate('2026-08-22'), '2026-08-22');
  assert.equal(normalizeSheetDate('Date(2026,11,16)'), '2026-12-16');
  assert.equal(
    extractDriveFileIdFromUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing'),
    '1AbCdEfGhIjKlMnOp'
  );

  const parsedAlbum = rowsToAlbums(
    [
      ['id', 'title', 'event_date', 'place', 'program', 'beneficiaries_count', 'description', 'drive_folder_id', 'photo_count', 'cover_photo_url'],
      ['a1b2c3d4', 'Stung Treng Water Filter Day', '12/16/2026', 'Stung Treng Town', 'Water Access', '120', 'Team field visit', '', '0', 'https://drive.google.com/file/d/1DriveCover99/view'],
    ],
    'u1'
  );
  assert.equal(parsedAlbum[0].eventDate, '2026-12-16');
  assert.equal(parsedAlbum[0].coverPhotoUrl, 'https://lh3.googleusercontent.com/d/1DriveCover99=w1600');

  const parsedPhoto = rowsToPhotos(
    [
      ['id', 'album_id', 'file_name', 'caption', 'taken_date', 'place', 'image_url', 'drive_file_id', 'drive_web_view_link', 'mime_type', 'is_shared_public'],
      ['p9x8y7', 'a1b2c3d4', 'well.jpg', 'Community well test', '12/16/2026', 'Stung Treng Town', 'https://drive.google.com/file/d/1DrivePhoto77/view', '', '', 'image/jpeg', 'true'],
    ],
    'u1'
  );
  assert.equal(parsedPhoto[0].takenDate, '2026-12-16');
  assert.equal(parsedPhoto[0].driveFileId, '1DrivePhoto77');
  assert.equal(parsedPhoto[0].imageUrl, 'https://lh3.googleusercontent.com/d/1DrivePhoto77=w1600');

  // AppSheet stores uploaded images as a relative attachment filename, but
  // this archive also stores the durable Drive ID. Prefer that ID so mobile,
  // tablet, and public website previews all use one real image URL.
  const appSheetPhoto = rowsToPhotos(
    [
      ['id', 'album_id', 'file_name', 'caption', 'taken_date', 'place', 'image_url', 'drive_file_id'],
      ['p-relative', 'a1b2c3d4', 'photo.jpg', 'AppSheet upload', '12/16/2026', 'Stung Treng Town', 'Photos_Images/p-relative.imageUrl.123456.jpg', '1DurableDrivePhoto88'],
    ],
    'u1'
  );
  assert.equal(appSheetPhoto[0].driveFileId, '1DurableDrivePhoto88');
  assert.equal(appSheetPhoto[0].imageUrl, 'https://lh3.googleusercontent.com/d/1DurableDrivePhoto88=w1600');
  assert.equal(appSheetImageReference(appSheetPhoto[0]), 'Photos_Images/p-relative.jpg');
});

test('AppSheet shifted/renamed columns and public gviz JSON table parse accurately', async () => {
  const { parseGvizTableToRows } = await import('./reportLogic');
  const shiftedAlbums = rowsToAlbums(
    [
      ['_RowNumber', 'Event Title', 'Date', 'Location', 'Project', 'People Reached', 'id', 'Notes'],
      ['2', 'Siem Reap Clinic Day', '12/16/2026', 'Siem Reap', 'Community Health', '280', 'evt_sr_1', 'Mobile checkup'],
    ],
    'u1'
  );
  assert.equal(shiftedAlbums.length, 1);
  assert.equal(shiftedAlbums[0].id, 'evt_sr_1');
  assert.equal(shiftedAlbums[0].title, 'Siem Reap Clinic Day');
  assert.equal(shiftedAlbums[0].eventDate, '2026-12-16');
  assert.equal(shiftedAlbums[0].place, 'Siem Reap');
  assert.equal(shiftedAlbums[0].program, 'Community Health');
  assert.equal(shiftedAlbums[0].beneficiariesCount, 280);
  assert.equal(shiftedAlbums[0].description, 'Mobile checkup');

  const gvizPayload = `/*O_o*/\ngoogle.visualization.Query.setResponse({"status":"ok","table":{"cols":[{"label":"id"},{"label":"title"},{"label":"eventDate"},{"label":"place"}],"rows":[{"c":[{"v":"alb_gz_1"},{"v":"Kandal Literacy Fair"},{"v":"Date(2026,11,16)","f":"12/16/2026"},{"v":"Kandal Province"}]}]}});`;
  const gvizRows = parseGvizTableToRows(gvizPayload);
  const gvizAlbums = rowsToAlbums(gvizRows, 'u1');
  assert.equal(gvizAlbums.length, 1);
  assert.equal(gvizAlbums[0].id, 'alb_gz_1');
  assert.equal(gvizAlbums[0].title, 'Kandal Literacy Fair');
  assert.equal(gvizAlbums[0].eventDate, '2026-12-16');
  assert.equal(gvizAlbums[0].place, 'Kandal Province');
});

test('AppSheet ID sanitization and date fallback enforce Firestore constraints deterministically', async () => {
  const { normalizeFirestoreId, normalizeSheetDate } = await import('./reportLogic');
  assert.equal(normalizeFirestoreId('bad id.with spaces!', 'alb', 'seed'), 'bad_id_with_spaces');
  const d1 = normalizeFirestoreId('', 'alb', 'Water Day_2026-06-15_1');
  const d2 = normalizeFirestoreId('', 'alb', 'Water Day_2026-06-15_1');
  assert.equal(d1, d2);
  assert.match(d1, /^[a-zA-Z0-9_-]{1,128}$/);
  assert.equal(normalizeSheetDate('25/12/2026'), '2026-12-25');
  assert.equal(normalizeSheetDate('June 15, 2026'), '2026-06-15');
});

test('computeAnnualNarrativeSummary synthesizes narrative, program shares, and monthly cadence', async () => {
  const { computeAnnualNarrativeSummary } = await import('./reportLogic');
  const filtered2026 = filterAndSortAlbums(sampleAlbums, { year: '2026', program: 'all', query: '' });
  const stats2026 = computeAnnualSummaryStats(sampleAlbums, samplePhotos, '2026');
  const narrative = computeAnnualNarrativeSummary(filtered2026, stats2026, '2026');

  assert.match(narrative.narrativeParagraph, /During 2026, field teams delivered 2 field events/);
  assert.match(narrative.narrativeParagraph, /730 people/);
  assert.equal(narrative.topProgram?.program, 'Clean Water');
  assert.equal(narrative.topProgram?.sharePct, 58);
  assert.equal(narrative.featuredAlbum?.id, 'alb_1');
  assert.equal(narrative.monthlyActivity[3].events, 1); // April (alb_1)
  assert.equal(narrative.monthlyActivity[7].events, 1); // August (alb_3)
  assert.equal(narrative.topPlaces[0].place, 'Kumi District, Eastern Region');
});

test('computeProjectImpactProgress calculates target percentages and pairs up to 3 highlight photos', async () => {
  const { computeOverallTargetSummary, computeProjectImpactProgress } = await import('./reportLogic');
  const mixedProjects: NgoProject[] = [
    ...sampleProjects,
    {
      id: 'prj_2',
      ownerId: 'u1',
      name: 'Community Health',
      code: 'CH-2026',
      lead: 'Dr. Grace',
      location: 'Lugania',
      status: 'Active',
      targetBeneficiaries: 250,
      description: 'Outreach clinics',
    },
    {
      id: 'prj_3',
      ownerId: 'u1',
      name: 'Rural Literacy',
      code: 'RL-2025',
      lead: 'Sreymom',
      location: 'Kampong Cham',
      status: 'Completed',
      targetBeneficiaries: 0,
      description: 'Reading rooms',
    },
  ];

  const progress = computeProjectImpactProgress(mixedProjects, sampleAlbums, samplePhotos);
  const cleanWater = progress.find((p) => p.projectName === 'Clean Water');
  assert.ok(cleanWater);
  assert.equal(cleanWater.actualBeneficiaries, 420);
  assert.equal(cleanWater.targetBeneficiaries, 1200);
  assert.equal(cleanWater.progressPct, 35);
  assert.equal(cleanWater.isGoalReached, false);
  assert.equal(cleanWater.highlightPhotos.length, 2);

  const health = progress.find((p) => p.projectName === 'Community Health');
  assert.ok(health);
  assert.equal(health.actualBeneficiaries, 310);
  assert.equal(health.progressPct, 124);
  assert.equal(health.barFillPct, 100);
  assert.equal(health.isGoalReached, true);

  const literacy = progress.find((p) => p.projectName === 'Rural Literacy');
  assert.ok(literacy);
  assert.equal(literacy.progressPct, null);

  const overall = computeOverallTargetSummary(progress);
  assert.equal(overall.totalTargetedProjects, 2);
  assert.equal(overall.targetedActualBeneficiaries, 730);
  assert.equal(overall.totalTargetBeneficiaries, 1450);
  assert.equal(overall.overallProgressPct, 50);
});

test('isUnresolvedAppSheetPhoto and diffSyncedRecords detect pending Drive paths and new team entries', async () => {
  const { diffSyncedRecords, hasSyncedRecordChanged, isUnresolvedAppSheetPhoto } = await import('./reportLogic');
  assert.equal(
    isUnresolvedAppSheetPhoto({
      ...samplePhotos[0],
      driveFileId: '',
      imageUrl: 'Photos_Images/abc123.jpg',
    }),
    true
  );
  assert.equal(
    isUnresolvedAppSheetPhoto({
      ...samplePhotos[0],
      driveFileId: '',
      imageUrl: '/src/assets/images/demo.jpg',
    }),
    false
  );
  assert.equal(isUnresolvedAppSheetPhoto(samplePhotos[0]), false);

  const diff = diffSyncedRecords(
    sampleAlbums.slice(0, 2),
    sampleAlbums,
    samplePhotos.slice(0, 3),
    samplePhotos
  );
  assert.equal(diff.addedAlbums.length, 1);
  assert.equal(diff.addedAlbums[0].id, 'alb_3');
  assert.equal(diff.addedPhotosCount, 1);
  assert.equal(diff.changedAlbums.length, 1);
  assert.equal(diff.changedPhotos.length, 1);
  assert.equal(hasSyncedRecordChanged(sampleAlbums[0], { ...sampleAlbums[0] }), false);
  assert.equal(
    hasSyncedRecordChanged(
      { ...sampleAlbums[0], createdAtIso: '2026-01-01T00:00:00.000Z' },
      { ...sampleAlbums[0], createdAtIso: '2026-12-31T00:00:00.000Z' }
    ),
    false
  );
  assert.equal(
    hasSyncedRecordChanged(
      { ...samplePhotos[0], localPreviewUrl: 'blob:temporary-preview' },
      { ...samplePhotos[0] }
    ),
    false
  );
  assert.equal(
    hasSyncedRecordChanged(sampleAlbums[0], {
      ...sampleAlbums[0],
      description: 'Updated safely from AppSheet.',
    }),
    true
  );
});

test('returning participants track repeat trainings without inflating project target progress', async () => {
  const {
    computeProjectImpactProgress,
    formatEventReachLabel,
    SHEET_HEADERS,
  } = await import('./reportLogic');

  const followUpAlbums: EventAlbum[] = [
    ...sampleAlbums,
    {
      id: 'alb_followup',
      ownerId: 'u1',
      title: 'Clean Water Maintenance Refresher Training',
      description: 'Refresher session with existing village committee members.',
      eventDate: '2026-09-12',
      place: 'Kumi District, Eastern Region',
      program: 'Clean Water',
      beneficiariesCount: 0,
      returningParticipants: 45,
      driveFolderId: 'fld_4',
      photoCount: 0,
      coverPhotoUrl: '',
    },
  ];

  const stats2026 = computeAnnualSummaryStats(followUpAlbums, samplePhotos, '2026');
  assert.equal(stats2026.totalBeneficiaries, 730);
  assert.equal(stats2026.totalReturningParticipants, 45);
  assert.equal(stats2026.totalAttendance, 775);

  const progress = computeProjectImpactProgress(sampleProjects, followUpAlbums, samplePhotos);
  const cleanWater = progress.find((p) => p.projectName === 'Clean Water');
  assert.ok(cleanWater);
  assert.equal(cleanWater.actualBeneficiaries, 420);
  assert.equal(cleanWater.returningParticipants, 45);
  assert.equal(cleanWater.totalAttendance, 465);
  assert.equal(cleanWater.progressPct, 35);

  assert.equal(
    formatEventReachLabel({ beneficiariesCount: 15, returningParticipants: 30 }),
    '15 new · 30 returning'
  );
  assert.equal(
    formatEventReachLabel({ beneficiariesCount: 120, returningParticipants: 0 }),
    '120 reached'
  );
  assert.equal(
    formatEventReachLabel({ beneficiariesCount: 0, returningParticipants: 45 }),
    '0 new · 45 returning'
  );
  assert.equal(
    formatEventReachLabel({ beneficiariesCount: 0, returningParticipants: 0 }),
    ''
  );

  assert.equal(
    validateAlbumInput({
      title: 'Valid',
      description: 'Valid desc',
      eventDate: '2026-09-12',
      place: 'Kumi',
      program: 'Clean Water',
      beneficiariesCount: 0,
      returningParticipants: -5,
    }) !== null,
    true
  );

  assert.equal(SHEET_HEADERS.Events[6], 'returningParticipants');
  const serialized = albumsToRows(followUpAlbums);
  const parsed = rowsToAlbums(serialized, 'u1');
  const parsedFollowUp = parsed.find((a) => a.id === 'alb_followup');
  assert.ok(parsedFollowUp);
  assert.equal(parsedFollowUp.beneficiariesCount, 0);
  assert.equal(parsedFollowUp.returningParticipants, 45);

  // Legacy/AppSheet Event sheet without returningParticipants column defaults cleanly to 0
  const legacyParsed = rowsToAlbums(
    [
      ['id', 'title', 'eventDate', 'place', 'project', 'beneficiariesCount', 'description'],
      ['alb_leg', 'Legacy Event', '2026-02-01', 'Kumi', 'Clean Water', '80', 'Old format'],
    ],
    'u1'
  );
  assert.equal(legacyParsed[0].beneficiariesCount, 80);
  assert.equal(legacyParsed[0].returningParticipants, 0);
});

test('computeArchiveOverview builds live totals, latest month, and dynamic reporting note', async () => {
  const { computeArchiveOverview, rowsToPagePatch } = await import('./reportLogic');

  const empty = computeArchiveOverview([], sampleProjects);
  assert.equal(empty.eventsCount, 0);
  assert.equal(empty.totalUniqueReached, 0);
  assert.match(empty.defaultReportingNote, /as field events and photos are added/i);

  const overviewNoReturning = computeArchiveOverview(sampleAlbums, sampleProjects);
  assert.equal(overviewNoReturning.totalUniqueReached, 915);
  assert.equal(overviewNoReturning.totalReturning, 0);
  assert.equal(overviewNoReturning.projectsCount, 3);
  assert.equal(overviewNoReturning.latestEventDate, '2026-08-03');
  assert.equal(overviewNoReturning.latestMonthLabel, 'August 2026');
  assert.match(overviewNoReturning.defaultReportingNote, /through August 2026/);
  assert.match(overviewNoReturning.defaultReportingNote, /verified individual IDs/);

  const withReturning: EventAlbum[] = [
    ...sampleAlbums,
    {
      ...sampleAlbums[0],
      id: 'alb_ret',
      eventDate: '2026-10-15',
      beneficiariesCount: 25,
      returningParticipants: 40,
    },
  ];
  const overviewWithReturning = computeArchiveOverview(withReturning, sampleProjects);
  assert.equal(overviewWithReturning.totalUniqueReached, 940);
  assert.equal(overviewWithReturning.totalReturning, 40);
  assert.equal(overviewWithReturning.latestMonthLabel, 'October 2026');
  assert.match(overviewWithReturning.defaultReportingNote, /940 unique people reached/);
  assert.match(overviewWithReturning.defaultReportingNote, /40 returning participant visits/);

  const pageWithNote: NgoPage = {
    ...samplePage,
    reportingNote: 'Custom donor reporting methodology.',
  };
  const pageRows = pageToRows(pageWithNote);
  const patched = rowsToPagePatch(pageRows, samplePage);
  assert.equal(patched.reportingNote, 'Custom donor reporting methodology.');
});

test('project code and case variants canonicalize consistently across filters, summary, overview, and target breakdown', async () => {
  const {
    computeScopedProjectTargetBreakdown,
    resolveCanonicalProgramName,
  } = await import('./reportLogic');

  const codeLinkedAlbums: EventAlbum[] = [
    ...sampleAlbums,
    {
      id: 'alb_code_ref',
      ownerId: 'u1',
      title: 'Borehole Expansion By Code',
      description: 'Event entered in AppSheet using project code instead of name.',
      eventDate: '2026-09-05',
      place: 'Kumi North',
      program: 'cw-2026', // matches sampleProjects[0].code
      beneficiariesCount: 80,
      returningParticipants: 25,
      driveFolderId: 'fld_code',
      photoCount: 99, // intentionally stale
      coverPhotoUrl: '',
    },
  ];

  assert.equal(resolveCanonicalProgramName('cw-2026', sampleProjects), 'Clean Water');

  // filterAndSortAlbums matches code-linked event when filtering by canonical project name
  const cwFiltered = filterAndSortAlbums(
    codeLinkedAlbums,
    { year: '2026', program: 'Clean Water', query: '' },
    sampleProjects
  );
  assert.equal(cwFiltered.length, 2);
  assert.ok(cwFiltered.some((a) => a.id === 'alb_code_ref'));

  // computeAnnualSummaryStats resolves programBreakdown to canonical name & ignores stale photoCount
  const stats2026 = computeAnnualSummaryStats(
    codeLinkedAlbums,
    samplePhotos,
    '2026',
    'all',
    sampleProjects
  );
  const cwBreakdown = stats2026.programBreakdown.find((r) => r.program === 'Clean Water');
  assert.ok(cwBreakdown);
  assert.equal(cwBreakdown.events, 2);
  assert.equal(cwBreakdown.beneficiaries, 500);
  assert.equal(cwBreakdown.returningParticipants, 25);
  assert.equal(cwBreakdown.photos, 2); // live photos from samplePhotos only

  // computeScopedProjectTargetBreakdown keeps denominator aligned across year & program scopes
  const multiProjects: NgoProject[] = [
    ...sampleProjects,
    {
      id: 'prj_health',
      ownerId: 'u1',
      name: 'Community Health',
      code: 'CH-2026',
      lead: 'Dr. Grace',
      location: 'Lugania',
      status: 'Active',
      targetBeneficiaries: 500,
      description: 'Clinics',
    },
  ];

  const scoped2025 = computeScopedProjectTargetBreakdown(
    multiProjects,
    codeLinkedAlbums,
    samplePhotos,
    '2025',
    'all'
  );
  // No year-specific rows exist yet, so the safe legacy targets remain visible
  // rather than disappearing from a new reporting year.
  assert.equal(scoped2025.overall.totalTargetedProjects, 2);
  assert.equal(scoped2025.overall.totalTargetBeneficiaries, 1700);

  const scoped2026CleanWater = computeScopedProjectTargetBreakdown(
    multiProjects,
    codeLinkedAlbums,
    samplePhotos,
    '2026',
    'Clean Water'
  );
  assert.equal(scoped2026CleanWater.rows.length, 1);
  assert.equal(scoped2026CleanWater.overall.totalTargetedProjects, 1);
  assert.equal(scoped2026CleanWater.overall.targetedActualBeneficiaries, 500);
  assert.equal(scoped2026CleanWater.overall.totalTargetBeneficiaries, 1200);

  // albumsToRows(albums, photos) writes live per-album photoCount instead of stale album.photoCount
  const exportedRows = albumsToRows(codeLinkedAlbums, samplePhotos);
  const exportedCodeRow = exportedRows.find((r) => r[0] === 'alb_code_ref');
  assert.ok(exportedCodeRow);
  assert.equal(exportedCodeRow[9], '0');
});

test('projectsToRows and rowsToProjects round-trip coordinator role, team members, and community focal people', async () => {
  const { SHEET_HEADERS } = await import('./reportLogic');

  assert.equal(SHEET_HEADERS.Projects[8], 'coordinatorRole');
  assert.equal(SHEET_HEADERS.Projects[10], 'focalRaisingApproach');
  assert.equal(SHEET_HEADERS.Projects[11], 'teamMembersJson');
  assert.equal(SHEET_HEADERS.Projects[12], 'communityFocalPeopleJson');

  const richProjects: NgoProject[] = [
    {
      ...sampleProjects[0],
      lead: 'Mr. Monyrath',
      coordinatorRole: 'Senior WASH Coordinator',
      coordinatorNote: 'Oversees village water committees across 12 communes.',
      focalRaisingApproach: 'Trains 3-person village maintenance committees through shadow testing and phased handover.',
      teamMembers: [
        {
          id: 'tm_1',
          name: 'Sokha Chan',
          role: 'Field Engineer',
          area: 'Kumi District',
          focusNote: 'Leads borehole siting and pump commissioning.',
        },
      ],
      communityFocalPeople: [
        {
          id: 'cfp_1',
          name: 'Mrs. Bopha Keo',
          role: 'Water Committee Chair',
          community: 'Kumi Village',
          mentorshipFocus: 'Daily chlorination log and pump spare-part fund',
          status: 'Active Mentor',
        },
      ],
    },
  ];

  const rows = projectsToRows(richProjects);
  const roundTripped = rowsToProjects(rows, 'u1');
  assert.equal(roundTripped.length, 1);
  assert.equal(roundTripped[0].coordinatorRole, 'Senior WASH Coordinator');
  assert.equal(roundTripped[0].coordinatorNote, 'Oversees village water committees across 12 communes.');
  assert.match(roundTripped[0].focalRaisingApproach ?? '', /shadow testing/);
  assert.equal(roundTripped[0].teamMembers?.length, 1);
  assert.equal(roundTripped[0].teamMembers?.[0].name, 'Sokha Chan');
  assert.equal(roundTripped[0].teamMembers?.[0].role, 'Field Engineer');
  assert.equal(roundTripped[0].communityFocalPeople?.length, 1);
  assert.equal(roundTripped[0].communityFocalPeople?.[0].name, 'Mrs. Bopha Keo');
  assert.equal(roundTripped[0].communityFocalPeople?.[0].role, 'Water Committee Chair');
  assert.equal(roundTripped[0].communityFocalPeople?.[0].community, 'Kumi Village');
  assert.equal(roundTripped[0].communityFocalPeople?.[0].status, 'Active Mentor');

  // Plain-text semicolon-separated cells entered manually in Google Sheets / AppSheet
  const plainSheetRows = [
    [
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
    ],
    [
      'prj_plain',
      'Water Access',
      'WAP',
      'Mr. Monyrath',
      'Preah Vihear',
      'Active',
      '3500',
      'Safe water access',
      'WASH Lead',
      'Coordinates province-wide drilling',
      'Hands-on pump repair coaching',
      'Vanna Pich (Hydrogeologist); Pisey Nhem (Community Mobilizer)',
      'Mr. Sovann Meas (Village Focal Lead - Kulen); Mrs. Dany Ros (Hygiene Trainer)',
    ],
  ];
  const parsedPlain = rowsToProjects(plainSheetRows, 'u1');
  assert.equal(parsedPlain.length, 1);
  assert.equal(parsedPlain[0].teamMembers?.length, 2);
  assert.equal(parsedPlain[0].teamMembers?.[0].name, 'Vanna Pich');
  assert.equal(parsedPlain[0].teamMembers?.[0].role, 'Hydrogeologist');
  assert.equal(parsedPlain[0].communityFocalPeople?.length, 2);
  assert.equal(parsedPlain[0].communityFocalPeople?.[0].name, 'Mr. Sovann Meas');
  assert.equal(parsedPlain[0].communityFocalPeople?.[0].role, 'Village Focal Lead');
  assert.equal(parsedPlain[0].communityFocalPeople?.[0].community, 'Kulen');
  assert.equal(parsedPlain[0].communityFocalPeople?.[1].role, 'Hygiene Trainer');
  assert.equal(parsedPlain[0].communityFocalPeople?.[1].status, 'Active Mentor');
});

test('buildCoordinatorProfiles groups linked projects by coordinator and computes live filtered reach and team/focal counts', async () => {
  const { buildCoordinatorProfiles } = await import('./reportLogic');

  const coordinatorProjects: NgoProject[] = [
    {
      ...sampleProjects[0],
      id: 'prj_cw',
      name: 'Clean Water',
      code: 'CW-2026',
      lead: 'Mr. Monyrath',
      coordinatorRole: 'Regional Lead',
      targetBeneficiaries: 1200,
      teamMembers: [
        { id: 't1', name: 'Sokha Chan', role: 'Field Engineer', area: 'Kumi District' },
        { id: 't2', name: 'Dara Heng', role: 'Trainer', area: 'Kumi District' },
      ],
      communityFocalPeople: [
        {
          id: 'f1',
          name: 'Mrs. Bopha Keo',
          role: 'Water Chair',
          community: 'Kumi Village',
          mentorshipFocus: 'Daily water testing',
          status: 'Active Mentor',
        },
      ],
    },
    {
      ...sampleProjects[0],
      id: 'prj_health',
      name: 'Community Health',
      code: 'CH-2026',
      lead: 'mr. monyrath', // case variation should group together
      targetBeneficiaries: 500,
      teamMembers: [
        { id: 't1b', name: 'Sokha Chan', role: 'Field Engineer', area: 'Lugania' }, // shared team member deduped
        { id: 't3', name: 'Nary Lim', role: 'Nurse', area: 'Lugania' },
      ],
      communityFocalPeople: [
        {
          id: 'f2',
          name: 'Mr. Rithy Prak',
          role: 'Health Volunteer',
          community: 'Lugania Health Post',
          mentorshipFocus: 'Maternal checkup follow-ups',
          status: 'Handover Complete',
        },
      ],
    },
    {
      ...sampleProjects[0],
      id: 'prj_lit',
      name: 'Rural Literacy',
      code: 'RL-2025',
      lead: '', // unassigned
      targetBeneficiaries: 0,
    },
  ];

  const allProfiles = buildCoordinatorProfiles(coordinatorProjects, sampleAlbums, samplePhotos, 'all');
  assert.equal(allProfiles.length, 2);

  const monyrath = allProfiles.find((p) => p.coordinatorName === 'Mr. Monyrath');
  assert.ok(monyrath);
  assert.equal(monyrath.projects.length, 2);
  assert.equal(monyrath.uniqueTeamCount, 3); // Sokha Chan deduped across the two linked projects
  assert.equal(monyrath.uniqueFocalCount, 2);
  assert.equal(monyrath.totalEvents, 2); // alb_1 + alb_3
  assert.equal(monyrath.totalPhotos, 3); // p1, p2, p4
  assert.equal(monyrath.totalUniqueReached, 730);
  assert.equal(monyrath.coordinatorRole, 'Regional Lead');

  const unassigned = allProfiles.find((p) => p.isUnassigned);
  assert.ok(unassigned);
  assert.equal(unassigned.projects[0].project.name, 'Rural Literacy');
  assert.equal(unassigned.totalEvents, 1);

  const scoped2026 = buildCoordinatorProfiles(coordinatorProjects, sampleAlbums, samplePhotos, '2026');
  const monyrath2026 = scoped2026.find((p) => p.coordinatorName === 'Mr. Monyrath');
  assert.ok(monyrath2026);
  assert.equal(monyrath2026.totalEvents, 2);
  const unassigned2026 = scoped2026.find((p) => p.isUnassigned);
  assert.ok(unassigned2026);
  assert.equal(unassigned2026.totalEvents, 0); // Rural Literacy only had a 2025 event
});

test('profile photo URL sanitization, initials, validation, and Sheets round-tripping', async () => {
  const {
    SHEET_HEADERS,
    buildCoordinatorProfiles,
    getInitials,
    projectsToRows,
    rowsToProjects,
    sanitizeProfilePhotoUrl,
    validateProjectInput,
  } = await import('./reportLogic');

  assert.equal(SHEET_HEADERS.Projects[13], 'coordinatorPhotoUrl');
  assert.equal(getInitials('Mr. Monyrath'), 'MO');
  assert.equal(getInitials('Mrs. Bopha Keo'), 'BK');
  assert.equal(getInitials('Sokha Chan'), 'SC');
  assert.equal(getInitials(''), '?');

  // Safe vs unsafe URLs
  assert.equal(
    sanitizeProfilePhotoUrl('https://drive.google.com/file/d/abc123XYZ/view'),
    'https://lh3.googleusercontent.com/d/abc123XYZ=w1600'
  );
  assert.equal(sanitizeProfilePhotoUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeProfilePhotoUrl('data:image/svg+xml;base64,PHN2Zz4='), '');
  const validDataUrl = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
  assert.equal(sanitizeProfilePhotoUrl(validDataUrl), validDataUrl);

  // Validation rejects unsafe schemes
  assert.match(
    validateProjectInput({
      name: 'Clean Water',
      code: 'CW',
      lead: 'Mr. Monyrath',
      coordinatorPhotoUrl: 'javascript:alert(1)',
      location: 'Kumi',
      status: 'Active',
      targetBeneficiaries: 100,
      description: '',
    }) ?? '',
    /photo/i
  );
  assert.match(
    validateProjectInput({
      name: 'Clean Water',
      code: 'CW',
      lead: 'Mr. Monyrath',
      location: 'Kumi',
      status: 'Active',
      targetBeneficiaries: 100,
      description: '',
      teamMembers: [
        {
          id: 'tm1',
          name: 'Sokha',
          role: 'Engineer',
          area: 'Kumi',
          photoUrl: 'data:text/html;base64,PGgxPkhpPC9oMT4=',
        },
      ],
    }) ?? '',
    /photo/i
  );

  // Sheets round-trip + coordinator profile carries avatar from second linked project
  const projectsWithPhotos: NgoProject[] = [
    {
      ...sampleProjects[0],
      id: 'prj_a',
      name: 'Water Access',
      lead: 'Mr. Monyrath',
      coordinatorPhotoUrl: '',
      teamMembers: [
        {
          id: 'tm_1',
          name: 'Sokha Chan',
          role: 'Field Engineer',
          area: 'Preah Vihear',
          focusNote: 'Pump installation',
          photoUrl: 'https://example.org/sokha.jpg',
        },
      ],
      communityFocalPeople: [
        {
          id: 'fp_1',
          name: 'Mrs. Bopha Keo',
          role: 'Water Chair',
          community: 'Kulen',
          mentorshipFocus: 'Daily testing',
          status: 'Active Mentor',
          photoUrl: validDataUrl,
        },
      ],
    },
    {
      ...sampleProjects[0],
      id: 'prj_b',
      name: 'Hygiene Outreach',
      lead: 'mr. monyrath',
      coordinatorPhotoUrl: 'https://example.org/monyrath.jpg',
    },
  ];

  const rows = projectsToRows(projectsWithPhotos);
  const parsed = rowsToProjects(rows, 'u1');
  assert.equal(parsed[0].teamMembers?.[0].photoUrl, 'https://example.org/sokha.jpg');
  assert.equal(parsed[0].communityFocalPeople?.[0].photoUrl, validDataUrl);
  assert.equal(parsed[1].coordinatorPhotoUrl, 'https://example.org/monyrath.jpg');

  const profiles = buildCoordinatorProfiles(parsed, sampleAlbums, samplePhotos, 'all');
  const monyrath = profiles.find((p) => p.coordinatorName === 'Mr. Monyrath');
  assert.ok(monyrath);
  assert.equal(monyrath.coordinatorPhotoUrl, 'https://example.org/monyrath.jpg');
});

test('outcome tracking separates activities completed from early change and proven community results', async () => {
  const {
    SHEET_HEADERS,
    albumsToRows,
    buildCsvReport,
    computeAnnualNarrativeSummary,
    computeAnnualSummaryStats,
    filterAndSortAlbums,
    isProvenOutcomeStatus,
    mergePulledAlbumsWithExisting,
    normalizeFollowUpStatus,
    rowsToAlbums,
    validateAlbumInput,
  } = await import('./reportLogic');

  assert.equal(normalizeFollowUpStatus(undefined), 'Activity Completed');
  assert.equal(normalizeFollowUpStatus('Community Sustained'), 'Community Sustained');
  assert.equal(normalizeFollowUpStatus('verified outcome'), 'Verified Outcome');
  assert.equal(normalizeFollowUpStatus('early change seen'), 'Early Change Seen');
  assert.equal(isProvenOutcomeStatus('Activity Completed'), false);
  assert.equal(isProvenOutcomeStatus('Early Change Seen'), false);
  assert.equal(isProvenOutcomeStatus('Verified Outcome'), true);
  assert.equal(isProvenOutcomeStatus('Community Sustained'), true);

  assert.equal(
    validateAlbumInput({
      title: 'Follow-up water check',
      description: 'Tested borehole pump and chlorine residual.',
      eventDate: '2026-09-10',
      place: 'Kumi',
      program: 'Clean Water',
      beneficiariesCount: 120,
      followUpStatus: 'Verified Outcome',
      outcomeObserved: 'Zero breakdown days in 90 days; clinic diarrhea cases fell by half.',
    }),
    null
  );

  assert.match(
    validateAlbumInput({
      title: 'Follow-up water check',
      description: 'Tested borehole pump.',
      eventDate: '2026-09-10',
      place: 'Kumi',
      program: 'Clean Water',
      beneficiariesCount: 120,
      outcomeObserved: 'a'.repeat(1501),
    }) ?? '',
    /1,500 characters/i
  );

  const trackedAlbums: EventAlbum[] = [
    {
      ...sampleAlbums[0],
      followUpStatus: 'Community Sustained',
      outcomeObserved: 'Village water committee collected 100% of monthly maintenance dues for 6 months.',
    },
    {
      ...sampleAlbums[1],
      eventDate: '2026-05-12',
      followUpStatus: 'Early Change Seen',
      outcomeObserved: '72% of families returned for second reading circle.',
    },
    {
      ...sampleAlbums[2],
      followUpStatus: 'Activity Completed',
      outcomeObserved: '',
    },
  ];

  const stats = computeAnnualSummaryStats(trackedAlbums, samplePhotos, '2026');
  assert.equal(stats.totalEvents, 3);
  assert.equal(stats.outcomeSummary.activityOnlyCount, 1);
  assert.equal(stats.outcomeSummary.earlyChangeCount, 1);
  assert.equal(stats.outcomeSummary.verifiedOutcomeCount, 0);
  assert.equal(stats.outcomeSummary.communitySustainedCount, 1);
  assert.equal(stats.outcomeSummary.provenResultsCount, 1);
  assert.equal(stats.outcomeSummary.followUpTrackedCount, 2);
  assert.equal(stats.outcomeSummary.documentedOutcomeNotesCount, 2);
  assert.equal(stats.outcomeSummary.provenResultsBeneficiaries, 420);
  assert.equal(stats.outcomeSummary.earlyChangeBeneficiaries, 185);
  assert.equal(stats.outcomeSummary.activityOnlyBeneficiaries, 310);
  assert.equal(stats.outcomeSummary.provenResultsRatePct, 33);

  const narrative = computeAnnualNarrativeSummary(trackedAlbums, stats, '2026');
  assert.match(narrative.narrativeParagraph, /Separating activities completed from proven results/i);
  assert.equal(narrative.outcomeHighlights.length, 2);
  assert.equal(narrative.outcomeHighlights[0].followUpStatus, 'Community Sustained');

  // Filtering / search checks outcomeObserved and followUpStatus
  const matchesByOutcome = filterAndSortAlbums(trackedAlbums, {
    year: 'all',
    program: 'all',
    query: 'maintenance dues',
  });
  assert.equal(matchesByOutcome.length, 1);
  assert.equal(matchesByOutcome[0].id, 'alb_1');

  const matchesByStatus = filterAndSortAlbums(trackedAlbums, {
    year: 'all',
    program: 'all',
    query: 'Early Change Seen',
  });
  assert.equal(matchesByStatus.length, 1);
  assert.equal(matchesByStatus[0].id, 'alb_2');

  // CSV includes Follow-Up Status and Outcome / Change Observed
  const csv = buildCsvReport(trackedAlbums, samplePhotos, 'Horizon NGO', '2026');
  assert.match(csv, /Follow-Up Status,Outcome \/ Change Observed/);
  assert.match(csv, /Community Sustained/);
  assert.match(csv, /maintenance dues/);

  // AppSheet column compatibility: indices 0..11 untouched, 12..13 appended
  assert.equal(SHEET_HEADERS.Events[11], 'submittedBy');
  assert.equal(SHEET_HEADERS.Events[12], 'followUpStatus');
  assert.equal(SHEET_HEADERS.Events[13], 'outcomeObserved');

  const rows = albumsToRows(trackedAlbums, samplePhotos);
  const parsedAlbums = rowsToAlbums(rows, 'u1');
  assert.equal(parsedAlbums[0].followUpStatus, 'Community Sustained');
  assert.match(parsedAlbums[0].outcomeObserved ?? '', /maintenance dues/);
  assert.equal(parsedAlbums[1].followUpStatus, 'Early Change Seen');
  assert.equal(parsedAlbums[2].followUpStatus, 'Activity Completed');

  // Pulling from a legacy 12-column AppSheet Google Sheet keeps website outcomes intact
  const legacy12Headers = SHEET_HEADERS.Events.slice(0, 12) as unknown as string[];
  const legacyRows = [
    legacy12Headers,
    ...rows.slice(1).map((row) => row.slice(0, 12)),
  ];
  const pulledLegacy = rowsToAlbums(legacyRows, 'u1');
  const merged = mergePulledAlbumsWithExisting(trackedAlbums, pulledLegacy, legacy12Headers);
  assert.equal(merged[0].followUpStatus, 'Community Sustained');
  assert.match(merged[0].outcomeObserved ?? '', /maintenance dues/);
  assert.equal(merged[1].followUpStatus, 'Early Change Seen');
});

test('follow-up stage guide covers all statuses and conditional outcome validation prevents missing evidence', async () => {
  const {
    FOLLOW_UP_STATUS_GUIDE,
    FOLLOW_UP_STATUS_OPTIONS,
    getAlbumFormCompletenessHints,
    validateAlbumInput,
  } = await import('./reportLogic');

  for (const status of FOLLOW_UP_STATUS_OPTIONS) {
    const guide = FOLLOW_UP_STATUS_GUIDE[status];
    assert.ok(guide.stageNumber >= 1 && guide.stageNumber <= 4);
    assert.ok(guide.timing.length > 0);
    assert.ok(guide.whenToUse.length > 0);
    assert.ok(guide.whatToRecord.length > 0);
    assert.equal(guide.requiresOutcomeNote, status !== 'Activity Completed');
  }

  // Activity Completed allows empty outcomeObserved
  assert.equal(
    validateAlbumInput({
      title: 'Solar Tapstand Handover',
      description: 'Installed tapstand and briefed household representatives.',
      eventDate: '2026-10-02',
      place: 'Tapstand B, Village 2, Kumi District, Eastern Province, Uganda',
      program: 'Clean Water',
      beneficiariesCount: 64,
      followUpStatus: 'Activity Completed',
      outcomeObserved: '',
    }),
    null
  );

  // Early Change Seen, Verified Outcome, and Community Sustained reject empty or ultra-short outcome notes
  for (const followUpStatus of ['Early Change Seen', 'Verified Outcome', 'Community Sustained'] as const) {
    const emptyErr = validateAlbumInput({
      title: 'Solar Tapstand Follow-up',
      description: 'Visited site after handover.',
      eventDate: '2026-11-02',
      place: 'Tapstand B, Village 2, Kumi District, Eastern Province, Uganda',
      program: 'Clean Water',
      beneficiariesCount: 0,
      returningParticipants: 25,
      followUpStatus,
      outcomeObserved: '',
    });
    assert.match(emptyErr ?? '', /Outcome \/ Change Observed/i);

    const shortErr = validateAlbumInput({
      title: 'Solar Tapstand Follow-up',
      description: 'Visited site after handover.',
      eventDate: '2026-11-02',
      place: 'Tapstand B, Village 2, Kumi District, Eastern Province, Uganda',
      program: 'Clean Water',
      beneficiariesCount: 0,
      returningParticipants: 25,
      followUpStatus,
      outcomeObserved: 'ok',
    });
    assert.match(shortErr ?? '', /at least 5 characters/i);
  }

  // Completeness hints catch missing comma location, zero attendance, and outcome-on-Activity-Completed mismatch
  const hints = getAlbumFormCompletenessHints({
    place: 'Kumi',
    beneficiariesCount: 0,
    returningParticipants: 0,
    followUpStatus: 'Activity Completed',
    outcomeObserved: 'Verified families still filter daily.',
  });
  assert.equal(hints.length, 3);
  assert.equal(
    getAlbumFormCompletenessHints({
      place: 'Hall, Village 2, Kumi District, Eastern Province, Uganda',
      beneficiariesCount: 30,
      returningParticipants: 10,
      followUpStatus: 'Verified Outcome',
      outcomeObserved: '88% adoption measured at 90 days.',
    }).length,
    0
  );

  // filterAndSortAlbums provenOnly and followUpStatus filtering
  const { filterAndSortAlbums } = await import('./reportLogic');
  const sampleFollowUps: EventAlbum[] = [
    {
      ...sampleAlbums[0],
      id: 'fa_1',
      followUpStatus: 'Community Sustained',
    },
    {
      ...sampleAlbums[1],
      id: 'fa_2',
      followUpStatus: 'Early Change Seen',
    },
    {
      ...sampleAlbums[2],
      id: 'fa_3',
      followUpStatus: 'Activity Completed',
    },
  ];

  const provenOnlyFiltered = filterAndSortAlbums(sampleFollowUps, {
    year: 'all',
    program: 'all',
    query: '',
    provenOnly: true,
  });
  assert.equal(provenOnlyFiltered.length, 1);
  assert.equal(provenOnlyFiltered[0].id, 'fa_1');

  const earlyChangeFiltered = filterAndSortAlbums(sampleFollowUps, {
    year: 'all',
    program: 'all',
    query: '',
    followUpStatus: 'Early Change Seen',
  });
  assert.equal(earlyChangeFiltered.length, 1);
  assert.equal(earlyChangeFiltered[0].id, 'fa_2');
});

test('parsePlaceHierarchy and computeGeographicHierarchy accurately parse points, villages, communes, districts, and provinces', async () => {
  const { parsePlaceHierarchy, computeGeographicHierarchy } = await import('./reportLogic');

  // Full 5-part hierarchy
  const p5 = parsePlaceHierarchy('Community Hall, Village 4, Khum Svay, Kumi District, Eastern Province');
  assert.equal(p5.point, 'Community Hall');
  assert.equal(p5.village, 'Village 4');
  assert.equal(p5.commune, 'Khum Svay');
  assert.equal(p5.district, 'Kumi District');
  assert.equal(p5.province, 'Eastern Province');

  // Cambodian format
  const pCambodia = parsePlaceHierarchy('Riverbank Primary School, Phum Thmey, Khum Svay, Srok Banteay Srei, Siem Reap');
  assert.equal(pCambodia.point, 'Riverbank Primary School');
  assert.equal(pCambodia.village, 'Phum Thmey');
  assert.equal(pCambodia.commune, 'Khum Svay');
  assert.equal(pCambodia.district, 'Srok Banteay Srei');
  assert.equal(pCambodia.province, 'Siem Reap');

  // 2-part and single-part with keywords
  const pDistrictVillage = parsePlaceHierarchy('Kumi District, Sector 4 Village Square');
  assert.equal(pDistrictVillage.district, 'Kumi District');
  assert.equal(pDistrictVillage.village, 'Sector 4 Village Square');

  const pSingleProvPoint = parsePlaceHierarchy('Kampong Cham Riverbank Primary School');
  assert.equal(pSingleProvPoint.province, 'Kampong Cham');
  assert.equal(pSingleProvPoint.point, 'Riverbank Primary School');

  // Aggregate breakdown across multiple albums
  const geoBreakdown = computeGeographicHierarchy([
    {
      ...sampleAlbums[0],
      place: 'Community Hall, Village 4, Khum Svay, Kumi District, Eastern Province',
    },
    {
      ...sampleAlbums[1],
      place: 'Riverbank Primary School, Phum Thmey, Khum Svay, Srok Banteay Srei, Siem Reap',
    },
    {
      ...sampleAlbums[2],
      place: 'Health Pavilion, Village 2, Kumi District, Eastern Province',
    },
  ]);

  assert.equal(geoBreakdown.totalLocations, 3);
  assert.equal(geoBreakdown.provincesCount, 2); // Eastern Province, Siem Reap
  assert.equal(geoBreakdown.districtsCount, 2); // Kumi District, Srok Banteay Srei
  assert.equal(geoBreakdown.communesCount, 1); // Khum Svay
  assert.equal(geoBreakdown.villagesCount, 3); // Village 4, Phum Thmey, Village 2
  assert.equal(geoBreakdown.pointsCount, 3); // Community Hall, Riverbank Primary School, Health Pavilion
  assert.ok(geoBreakdown.provinces.includes('Siem Reap'));
  assert.ok(geoBreakdown.provinces.includes('Eastern Province'));
});

test('security helpers escape HTML, block unsafe URLs, block SVG uploads, and neutralize CSV formulas', async () => {
  const { escapeCsvCell, escapeHtml, isSafeUploadImageFile, sanitizeExternalUrl } = await import(
    './reportLogic'
  );

  // HTML escaping prevents script/attribute injection in exported annual reports
  assert.equal(
    escapeHtml(`<script>alert("x")</script> & 'y'`),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;'
  );

  // External link sanitization allows only http/https
  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeExternalUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(
    sanitizeExternalUrl('https://drive.google.com/file/d/abc123/view'),
    'https://drive.google.com/file/d/abc123/view'
  );

  // Image upload guard blocks SVG and oversized files while allowing standard photos
  assert.equal(isSafeUploadImageFile({ type: 'image/svg+xml', name: 'bad.svg', size: 1024 }).ok, false);
  assert.equal(isSafeUploadImageFile({ type: 'text/html', name: 'evil.html', size: 1024 }).ok, false);
  assert.equal(
    isSafeUploadImageFile({ type: 'image/jpeg', name: 'huge.jpg', size: 30 * 1024 * 1024 }).ok,
    false
  );
  assert.equal(isSafeUploadImageFile({ type: 'image/jpeg', name: 'field.jpg', size: 512000 }).ok, true);
  assert.equal(isSafeUploadImageFile({ type: '', name: 'photo.heic', size: 1024000 }).ok, true);

  // CSV formula injection neutralization for strings while preserving numeric values
  assert.equal(escapeCsvCell('=IMPORTDATA("https://evil.example")'), `"'=IMPORTDATA(""https://evil.example"")"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `'+SUM(A1:A2)`);
  assert.equal(escapeCsvCell('-1+2'), `'-1+2`);
  assert.equal(escapeCsvCell('@cmd'), `'@cmd`);
  assert.equal(escapeCsvCell(-5), '-5');
});

test('demographics disaggregation, validation hints, budget/donor gap calculations, and Sheets round-tripping work accurately', async () => {
  const {
    SHEET_HEADERS,
    albumsToRows,
    buildCsvReport,
    computeAnnualSummaryStats,
    computeBudgetAndDonorSummary,
    computeDemographicsTotals,
    formatCurrencyUsd,
    formatEventDemographicsLabel,
    getAlbumFormCompletenessHints,
    mergePulledAlbumsWithExisting,
    mergePulledProjectsWithExisting,
    projectsToRows,
    rowsToAlbums,
    rowsToProjects,
    validateAlbumInput,
    validateProjectInput,
  } = await import('./reportLogic');

  assert.equal(formatCurrencyUsd(12450), '$12,450');
  assert.equal(formatCurrencyUsd(12.5), '$12.50');

  // Validation guards negative values
  assert.match(
    validateAlbumInput({
      title: 'Clinic Day',
      description: 'Health screening.',
      eventDate: '2026-08-01',
      place: 'Village 1',
      program: 'Community Health',
      beneficiariesCount: 40,
      femaleCount: -2,
      amountSpentUsd: 500,
    }) ?? '',
    /female/i
  );
  assert.match(
    validateProjectInput({
      name: 'Clean Water',
      code: 'CW',
      lead: 'Dara',
      location: 'Bakong',
      status: 'Active',
      targetBeneficiaries: 200,
      plannedBudgetUsd: -10,
      description: '',
    }) ?? '',
    /planned budget/i
  );

  // Gender exceedance hint without blocking overlapping age/inclusion metrics
  const hints = getAlbumFormCompletenessHints({
    place: 'Site A, Village 1, Bakong District',
    beneficiariesCount: 100,
    returningParticipants: 20,
    femaleCount: 80,
    maleCount: 55,
  });
  assert.ok(hints.some((h) => /Female \(80\) \+ Male \(55\) exceeds Total Attendance \(120\)/i.test(h)));

  const projectsWithBudget: NgoProject[] = [
    {
      ...sampleProjects[0],
      id: 'prj_cw',
      name: 'Clean Water',
      code: 'CW-26',
      plannedBudgetUsd: 30000,
      securedFundingUsd: 24000,
      donorName: 'Bluewell Foundation',
    },
    {
      ...sampleProjects[1],
      id: 'prj_ch',
      name: 'Community Health',
      code: 'CH-26',
      plannedBudgetUsd: 10000,
      securedFundingUsd: 10000,
      donorName: 'Health Fund',
    },
  ];

  const albumsWithBreakdown: EventAlbum[] = [
    {
      ...sampleAlbums[0],
      id: 'alb_b1',
      eventDate: '2026-05-10',
      program: 'Clean Water',
      beneficiariesCount: 200,
      returningParticipants: 40,
      femaleCount: 130,
      maleCount: 110,
      childrenCount: 70,
      youthCount: 50,
      pwdCount: 12,
      amountSpentUsd: 12500,
      donorSource: 'Bluewell Foundation',
    },
    {
      ...sampleAlbums[1],
      id: 'alb_b2',
      eventDate: '2026-08-18',
      program: 'Community Health',
      beneficiariesCount: 100,
      returningParticipants: 0,
      femaleCount: 62,
      maleCount: 38,
      childrenCount: 20,
      youthCount: 15,
      pwdCount: 8,
      amountSpentUsd: 11200, // Over $10,000 budget
      donorSource: 'Health Fund',
    },
  ];

  const demoTotals = computeDemographicsTotals(albumsWithBreakdown);
  assert.equal(demoTotals.eventsWithBreakdown, 2);
  assert.equal(demoTotals.femaleCount, 192);
  assert.equal(demoTotals.maleCount, 148);
  assert.equal(demoTotals.childrenCount, 90);
  assert.equal(demoTotals.youthCount, 65);
  assert.equal(demoTotals.pwdCount, 20);
  assert.match(
    formatEventDemographicsLabel(albumsWithBreakdown[0]),
    /130 Female · 110 Male · 70 Children · 50 Youth · 12 PwD/
  );

  const annualStats = computeAnnualSummaryStats(
    albumsWithBreakdown,
    [],
    '2026',
    'all',
    projectsWithBudget
  );
  assert.equal(annualStats.totalSpentUsd, 23700);
  assert.equal(annualStats.demographics.pwdCount, 20);

  const budgetSummary = computeBudgetAndDonorSummary(
    projectsWithBudget,
    albumsWithBreakdown,
    '2026',
    'all'
  );
  assert.equal(budgetSummary.totalPlannedBudgetUsd, 40000);
  assert.equal(budgetSummary.totalSecuredFundingUsd, 34000);
  assert.equal(budgetSummary.totalFundingGapUsd, 6000);
  assert.equal(budgetSummary.totalSpentUsd, 23700);
  assert.equal(budgetSummary.projectsWithGapCount, 1);
  assert.equal(budgetSummary.projectsOverBudgetCount, 1);

  const cwBudgetRow = budgetSummary.projectBreakdown.find((r) => r.projectId === 'prj_cw');
  assert.equal(cwBudgetRow?.status, 'Funding Gap');
  assert.equal(cwBudgetRow?.fundingGapUsd, 6000);

  const chBudgetRow = budgetSummary.projectBreakdown.find((r) => r.projectId === 'prj_ch');
  assert.equal(chBudgetRow?.status, 'Over Budget');
  assert.equal(chBudgetRow?.overspentUsd, 1200);
  assert.equal(budgetSummary.donorBreakdown.length, 2);

  // CSV includes appended disaggregation & spending columns
  const csv = buildCsvReport(albumsWithBreakdown, [], 'Horizon', '2026');
  assert.match(csv, /Female,Male,Children,Youth,PwD,Amount Spent \(USD\),Donor \/ Grant Source/);
  assert.match(csv, /130,110,70,50,12,12500,Bluewell Foundation/);

  // Google Sheets preserves positional indices [0..13] and appends [14..20]
  assert.equal(SHEET_HEADERS.Projects[14], 'plannedBudgetUsd');
  assert.equal(SHEET_HEADERS.Projects[15], 'securedFundingUsd');
  assert.equal(SHEET_HEADERS.Projects[16], 'donorName');
  assert.equal(SHEET_HEADERS.Events[14], 'femaleCount');
  assert.equal(SHEET_HEADERS.Events[19], 'amountSpentUsd');
  assert.equal(SHEET_HEADERS.Events[20], 'donorSource');

  const rtProjects = rowsToProjects(projectsToRows(projectsWithBudget), 'u1');
  assert.equal(rtProjects[0].plannedBudgetUsd, 30000);
  assert.equal(rtProjects[0].securedFundingUsd, 24000);
  assert.equal(rtProjects[0].donorName, 'Bluewell Foundation');

  const rtAlbums = rowsToAlbums(albumsToRows(albumsWithBreakdown), 'u1');
  assert.equal(rtAlbums[0].femaleCount, 130);
  assert.equal(rtAlbums[0].pwdCount, 12);
  assert.equal(rtAlbums[0].amountSpentUsd, 12500);
  assert.equal(rtAlbums[0].donorSource, 'Bluewell Foundation');

  // Legacy 14-col Sheets merge preserves website budget/donor/demographics
  const legacyPulledProjects = rowsToProjects(
    [SHEET_HEADERS.Projects.slice(0, 14), projectsToRows(projectsWithBudget)[1].slice(0, 14)],
    'u1'
  );
  const mergedProjects = mergePulledProjectsWithExisting(
    projectsWithBudget,
    legacyPulledProjects,
    [...SHEET_HEADERS.Projects.slice(0, 14)]
  );
  assert.equal(mergedProjects[0].plannedBudgetUsd, 30000);
  assert.equal(mergedProjects[0].donorName, 'Bluewell Foundation');

  const legacyPulledAlbums = rowsToAlbums(
    [SHEET_HEADERS.Events.slice(0, 14), albumsToRows(albumsWithBreakdown)[1].slice(0, 14)],
    'u1'
  );
  const mergedAlbums = mergePulledAlbumsWithExisting(
    albumsWithBreakdown,
    legacyPulledAlbums,
    [...SHEET_HEADERS.Events.slice(0, 14)]
  );
  assert.equal(mergedAlbums[0].femaleCount, 130);
  assert.equal(mergedAlbums[0].amountSpentUsd, 12500);
});

