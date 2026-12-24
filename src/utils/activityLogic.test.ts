import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActivityCsv,
  canViewActivityDashboard,
  computeActivityAnalytics,
  computeUploadBatchProgress,
  filterActivityEvents,
} from './activityLogic';
import type { ActivityEvent } from '../types';

const now = new Date('2026-12-19T12:00:00.000Z');

const sampleEvents: ActivityEvent[] = [
  {
    id: 'ev1',
    ownerId: 'owner1',
    action: 'view',
    targetType: 'archive',
    targetId: 'page_1',
    targetTitle: 'AOC Community Impact',
    actorId: 'u_alice',
    actorEmail: 'alice@gmail.com',
    actorName: 'Alice Sok',
    visitorKey: 'user:u_alice',
    sessionId: 'sess_a1',
    source: 'shared_link',
    occurredAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'ev2',
    ownerId: 'owner1',
    action: 'download',
    targetType: 'report',
    targetId: 'alb_1',
    targetTitle: 'Water Access Commissioning',
    actorId: 'u_alice',
    actorEmail: 'alice@gmail.com',
    actorName: 'Alice Sok',
    visitorKey: 'user:u_alice',
    sessionId: 'sess_a2',
    source: 'shared_link',
    occurredAt: '2026-12-18T09:15:00.000Z',
  },
  {
    id: 'ev3',
    ownerId: 'owner1',
    action: 'print',
    targetType: 'summary',
    targetId: '2026',
    targetTitle: 'Annual Summary (2026)',
    actorId: 'u_bob',
    actorEmail: 'bob@gmail.com',
    actorName: 'Bob Meas',
    visitorKey: 'user:u_bob',
    sessionId: 'sess_b1',
    source: 'shared_link',
    occurredAt: '2026-12-19T08:00:00.000Z',
  },
  {
    id: 'ev4',
    ownerId: 'owner1',
    action: 'view',
    targetType: 'photo',
    targetId: 'ph_1',
    targetTitle: 'Solar Well Tapstand',
    actorId: '',
    actorEmail: '',
    actorName: 'Anonymous Visitor',
    visitorKey: 'anon:xyz',
    sessionId: 'sess_x1',
    source: 'owner',
    occurredAt: '2026-12-19T11:30:00.000Z',
  },
];

test('computeUploadBatchProgress tracks percent, completed, remaining, and partial/failed states', () => {
  const uploading = computeUploadBatchProgress([
    { id: '1', fileName: 'a.jpg', status: 'completed', progressPct: 100 },
    { id: '2', fileName: 'b.jpg', status: 'uploading', progressPct: 50 },
    { id: '3', fileName: 'c.jpg', status: 'pending', progressPct: 0 },
  ]);
  assert.equal(uploading.total, 3);
  assert.equal(uploading.completed, 1);
  assert.equal(uploading.failed, 0);
  assert.equal(uploading.remaining, 2);
  assert.equal(uploading.percent, 50);
  assert.equal(uploading.status, 'uploading');
  assert.equal(uploading.currentFileName, 'b.jpg');

  const partial = computeUploadBatchProgress([
    { id: '1', fileName: 'a.jpg', status: 'completed', progressPct: 100 },
    { id: '2', fileName: 'b.jpg', status: 'failed', progressPct: 40, error: 'Network error' },
  ]);
  assert.equal(partial.status, 'partial');
  assert.equal(partial.completed, 1);
  assert.equal(partial.failed, 1);
  assert.equal(partial.remaining, 0);
  assert.equal(partial.percent, 100);

  const failed = computeUploadBatchProgress([
    { id: '1', fileName: 'a.jpg', status: 'failed', progressPct: 0, error: 'Denied' },
  ]);
  assert.equal(failed.status, 'failed');
});

test('computeActivityAnalytics computes views, downloads, prints, unique, and returning visitors', () => {
  const all = computeActivityAnalytics(sampleEvents, {
    timeframe: 'all',
    action: 'all',
    now,
  });
  assert.equal(all.totalEvents, 4);
  assert.equal(all.totalViews, 2);
  assert.equal(all.totalDownloads, 1);
  assert.equal(all.totalPrints, 1);
  assert.equal(all.uniqueVisitors, 3);
  assert.equal(all.returningVisitors, 1);
  assert.equal(all.newVisitors, 2);

  const alice = all.visitors.find((v) => v.email === 'alice@gmail.com');
  assert.ok(alice);
  assert.equal(alice.isReturning, true);
  assert.equal(alice.views, 1);
  assert.equal(alice.downloads, 1);
  assert.equal(alice.totalActions, 2);

  const last7d = computeActivityAnalytics(sampleEvents, {
    timeframe: '7d',
    action: 'all',
    now,
  });
  // ev1 is 9 days earlier, so filtered out of 7d counts, but Alice is still returning across history
  assert.equal(last7d.totalEvents, 3);
  assert.equal(last7d.dailyTrend.length, 7);
  assert.equal(last7d.returningVisitors, 1);

  const filteredDownloads = filterActivityEvents(sampleEvents, {
    timeframe: 'all',
    action: 'download',
    query: 'water',
    now,
  });
  assert.equal(filteredDownloads.length, 1);
  assert.equal(filteredDownloads[0].id, 'ev2');
});

test('buildActivityCsv serializes header, escapes values, and neutralizes formula prefixes', () => {
  const csv = buildActivityCsv(sampleEvents.slice(0, 1));
  assert.match(csv, /"Timestamp \(ISO\)","Action","Content Type"/);
  assert.match(csv, /"alice@gmail\.com"/);

  const injected = buildActivityCsv([
    {
      ...sampleEvents[0],
      targetTitle: '=HYPERLINK("https://evil.example","Click")',
      actorName: '+1+1',
    },
  ]);
  assert.match(injected, /"'=HYPERLINK\(""https:\/\/evil\.example"",""Click""\)"/);
  assert.match(injected, /"'\+1\+1"/);
});

test('canViewActivityDashboard grants access strictly to the signed-in owner email', () => {
  assert.equal(
    canViewActivityDashboard({
      isViewOnly: false,
      isCloudSynced: true,
      userUid: 'owner_uid',
      userEmail: 'MonyrathKet@gmail.com',
      pageOwnerId: 'owner_uid',
    }),
    true
  );

  // Blocked when signed out / preview mode
  assert.equal(
    canViewActivityDashboard({
      isViewOnly: false,
      isCloudSynced: false,
      userUid: null,
      userEmail: null,
      pageOwnerId: 'owner_uid',
    }),
    false
  );

  // Blocked for any other signed-in Google account
  assert.equal(
    canViewActivityDashboard({
      isViewOnly: false,
      isCloudSynced: true,
      userUid: 'other_uid',
      userEmail: 'aocwells@gmail.com',
      pageOwnerId: 'other_uid',
    }),
    false
  );

  // Blocked in view-only / shared link mode even for owner email
  assert.equal(
    canViewActivityDashboard({
      isViewOnly: true,
      isCloudSynced: true,
      userUid: 'owner_uid',
      userEmail: 'monyrathket@gmail.com',
      pageOwnerId: 'owner_uid',
    }),
    false
  );

  // Blocked when UID does not match page owner
  assert.equal(
    canViewActivityDashboard({
      isViewOnly: false,
      isCloudSynced: true,
      userUid: 'different_uid',
      userEmail: 'monyrathket@gmail.com',
      pageOwnerId: 'owner_uid',
    }),
    false
  );
});
