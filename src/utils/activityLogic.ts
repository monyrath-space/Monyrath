import type {
  ActivityAction,
  ActivityEvent,
  BatchUploadProgressState,
  UploadProgressItem,
} from '../types';

export const ACTIVITY_ADMIN_EMAIL = 'monyrathket@gmail.com';

export function canViewActivityDashboard(params: {
  isViewOnly: boolean;
  isCloudSynced: boolean;
  userUid?: string | null;
  userEmail?: string | null;
  pageOwnerId?: string | null;
}): boolean {
  if (params.isViewOnly || !params.isCloudSynced) return false;
  if (!params.userUid || !params.pageOwnerId || params.userUid !== params.pageOwnerId) {
    return false;
  }
  return (params.userEmail ?? '').trim().toLowerCase() === ACTIVITY_ADMIN_EMAIL;
}

export type ActivityTimeframe = '7d' | '30d' | 'all';

export interface VisitorEngagementRow {
  visitorKey: string;
  displayName: string;
  email: string;
  isIdentified: boolean;
  isReturning: boolean;
  sessionCount: number;
  views: number;
  downloads: number;
  prints: number;
  totalActions: number;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface ContentEngagementRow {
  key: string;
  targetType: ActivityEvent['targetType'];
  targetId: string;
  targetTitle: string;
  views: number;
  downloads: number;
  prints: number;
  totalActions: number;
  uniqueVisitors: number;
  lastActivityAt: string;
}

export interface DailyActivityPoint {
  dateKey: string; // YYYY-MM-DD
  label: string;
  views: number;
  downloads: number;
  prints: number;
  total: number;
}

export interface ActivityAnalyticsSummary {
  totalEvents: number;
  totalViews: number;
  totalDownloads: number;
  totalPrints: number;
  uniqueVisitors: number;
  returningVisitors: number;
  newVisitors: number;
  visitors: VisitorEngagementRow[];
  topContent: ContentEngagementRow[];
  dailyTrend: DailyActivityPoint[];
  filteredEvents: ActivityEvent[];
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function computeUploadBatchProgress(items: UploadProgressItem[]): BatchUploadProgressState {
  const total = items.length;
  if (total === 0) {
    return {
      total: 0,
      completed: 0,
      failed: 0,
      remaining: 0,
      percent: 0,
      status: 'idle',
      currentFileName: '',
      items: [],
    };
  }

  let completed = 0;
  let failed = 0;
  let progressSum = 0;
  let currentFileName = '';

  for (const item of items) {
    const pct = clampPercent(item.progressPct);
    if (item.status === 'completed') {
      completed += 1;
      progressSum += 100;
    } else if (item.status === 'failed') {
      failed += 1;
      progressSum += 100;
    } else {
      progressSum += pct;
      if (!currentFileName && item.status === 'uploading') {
        currentFileName = item.fileName;
      }
    }
  }

  if (!currentFileName) {
    const nextPending = items.find((item) => item.status === 'pending');
    if (nextPending) currentFileName = nextPending.fileName;
  }

  const remaining = Math.max(0, total - completed - failed);
  const percent = clampPercent(progressSum / total);

  let status: BatchUploadProgressState['status'] = 'uploading';
  if (remaining === 0) {
    if (failed === 0) status = 'completed';
    else if (completed === 0) status = 'failed';
    else status = 'partial';
  }

  return {
    total,
    completed,
    failed,
    remaining,
    percent: remaining === 0 ? 100 : percent,
    status,
    currentFileName,
    items,
  };
}

export function filterActivityEvents(
  events: ActivityEvent[],
  options: {
    timeframe: ActivityTimeframe;
    action: ActivityAction | 'all';
    query?: string;
    now?: Date;
  }
): ActivityEvent[] {
  const nowMs = (options.now ?? new Date()).getTime();
  const cutoffMs =
    options.timeframe === '7d'
      ? nowMs - 7 * 24 * 60 * 60 * 1000
      : options.timeframe === '30d'
      ? nowMs - 30 * 24 * 60 * 60 * 1000
      : 0;
  const q = (options.query ?? '').trim().toLowerCase();

  return events
    .filter((ev) => {
      if (options.action !== 'all' && ev.action !== options.action) return false;
      const ts = Date.parse(ev.occurredAt);
      if (cutoffMs > 0 && Number.isFinite(ts) && ts < cutoffMs) return false;
      if (q) {
        const hay = `${ev.actorName} ${ev.actorEmail} ${ev.targetTitle} ${ev.targetType} ${ev.action} ${ev.source}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt));
}

function formatShortDateLabel(isoDay: string): string {
  const parsed = new Date(`${isoDay}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDay;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function computeActivityAnalytics(
  allEvents: ActivityEvent[],
  options: {
    timeframe: ActivityTimeframe;
    action: ActivityAction | 'all';
    query?: string;
    now?: Date;
  }
): ActivityAnalyticsSummary {
  const now = options.now ?? new Date();
  const filteredEvents = filterActivityEvents(allEvents, { ...options, now });

  // Identify returning visitors across ALL known history (distinct sessions OR
  // events separated by at least 30 minutes).
  const visitorHistoryMap = new Map<
    string,
    { sessions: Set<string>; timestamps: number[] }
  >();
  for (const ev of allEvents) {
    const key = ev.visitorKey || (ev.actorEmail ? `email:${ev.actorEmail}` : `anon:${ev.id}`);
    const entry = visitorHistoryMap.get(key) ?? {
      sessions: new Set<string>(),
      timestamps: [],
    };
    if (ev.sessionId) entry.sessions.add(ev.sessionId);
    const ts = Date.parse(ev.occurredAt);
    if (Number.isFinite(ts)) entry.timestamps.push(ts);
    visitorHistoryMap.set(key, entry);
  }

  const isVisitorReturning = (visitorKey: string): { returning: boolean; sessions: number } => {
    const hist = visitorHistoryMap.get(visitorKey);
    if (!hist) return { returning: false, sessions: 1 };
    if (hist.sessions.size >= 2) {
      return { returning: true, sessions: hist.sessions.size };
    }
    const sorted = [...hist.timestamps].sort((a, b) => a - b);
    let visitCount = sorted.length > 0 ? 1 : 0;
    for (let i = 1; i < sorted.length; i += 1) {
      if (sorted[i] - sorted[i - 1] >= 30 * 60 * 1000) {
        visitCount += 1;
      }
    }
    return { returning: visitCount >= 2, sessions: Math.max(1, visitCount, hist.sessions.size) };
  };

  let totalViews = 0;
  let totalDownloads = 0;
  let totalPrints = 0;

  const visitorsMap = new Map<string, VisitorEngagementRow>();
  const contentMap = new Map<string, { row: ContentEngagementRow; visitors: Set<string> }>();
  const trendMap = new Map<string, DailyActivityPoint>();

  for (const ev of filteredEvents) {
    if (ev.action === 'view') totalViews += 1;
    else if (ev.action === 'download') totalDownloads += 1;
    else if (ev.action === 'print') totalPrints += 1;

    const vKey = ev.visitorKey || (ev.actorEmail ? `email:${ev.actorEmail}` : `anon:${ev.id}`);
    const meta = isVisitorReturning(vKey);
    const existingVisitor = visitorsMap.get(vKey);
    if (!existingVisitor) {
      const hasIdentity = Boolean(ev.actorEmail || (ev.actorName && ev.actorName !== 'Anonymous Visitor'));
      visitorsMap.set(vKey, {
        visitorKey: vKey,
        displayName:
          ev.actorName && ev.actorName.trim()
            ? ev.actorName.trim()
            : ev.actorEmail || 'Anonymous Visitor',
        email: ev.actorEmail || '',
        isIdentified: hasIdentity,
        isReturning: meta.returning,
        sessionCount: meta.sessions,
        views: ev.action === 'view' ? 1 : 0,
        downloads: ev.action === 'download' ? 1 : 0,
        prints: ev.action === 'print' ? 1 : 0,
        totalActions: 1,
        firstSeenAt: ev.occurredAt,
        lastSeenAt: ev.occurredAt,
      });
    } else {
      if (ev.action === 'view') existingVisitor.views += 1;
      else if (ev.action === 'download') existingVisitor.downloads += 1;
      else if (ev.action === 'print') existingVisitor.prints += 1;
      existingVisitor.totalActions += 1;
      if (Date.parse(ev.occurredAt) < Date.parse(existingVisitor.firstSeenAt)) {
        existingVisitor.firstSeenAt = ev.occurredAt;
      }
      if (Date.parse(ev.occurredAt) > Date.parse(existingVisitor.lastSeenAt)) {
        existingVisitor.lastSeenAt = ev.occurredAt;
      }
      if (!existingVisitor.email && ev.actorEmail) {
        existingVisitor.email = ev.actorEmail;
        existingVisitor.isIdentified = true;
      }
    }

    const cKey = `${ev.targetType}:${ev.targetId || ev.targetTitle}`;
    const existingContent = contentMap.get(cKey);
    if (!existingContent) {
      contentMap.set(cKey, {
        row: {
          key: cKey,
          targetType: ev.targetType,
          targetId: ev.targetId,
          targetTitle: ev.targetTitle || 'Archive',
          views: ev.action === 'view' ? 1 : 0,
          downloads: ev.action === 'download' ? 1 : 0,
          prints: ev.action === 'print' ? 1 : 0,
          totalActions: 1,
          uniqueVisitors: 1,
          lastActivityAt: ev.occurredAt,
        },
        visitors: new Set([vKey]),
      });
    } else {
      if (ev.action === 'view') existingContent.row.views += 1;
      else if (ev.action === 'download') existingContent.row.downloads += 1;
      else if (ev.action === 'print') existingContent.row.prints += 1;
      existingContent.row.totalActions += 1;
      existingContent.visitors.add(vKey);
      existingContent.row.uniqueVisitors = existingContent.visitors.size;
      if (Date.parse(ev.occurredAt) > Date.parse(existingContent.row.lastActivityAt)) {
        existingContent.row.lastActivityAt = ev.occurredAt;
      }
    }

    const dayKey = ev.occurredAt.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(dayKey)) {
      const point = trendMap.get(dayKey) ?? {
        dateKey: dayKey,
        label: formatShortDateLabel(dayKey),
        views: 0,
        downloads: 0,
        prints: 0,
        total: 0,
      };
      if (ev.action === 'view') point.views += 1;
      else if (ev.action === 'download') point.downloads += 1;
      else if (ev.action === 'print') point.prints += 1;
      point.total += 1;
      trendMap.set(dayKey, point);
    }
  }

  const visitors = Array.from(visitorsMap.values()).sort(
    (a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)
  );
  const returningVisitors = visitors.filter((v) => v.isReturning).length;
  const uniqueVisitors = visitors.length;
  const newVisitors = Math.max(0, uniqueVisitors - returningVisitors);

  const topContent = Array.from(contentMap.values())
    .map((entry) => entry.row)
    .sort((a, b) => b.totalActions - a.totalActions || Date.parse(b.lastActivityAt) - Date.parse(a.lastActivityAt))
    .slice(0, 12);

  // Fill continuous days for 7d/30d views so the bar chart has even spacing.
  const dailyTrend: DailyActivityPoint[] = [];
  if (options.timeframe === '7d' || options.timeframe === '30d') {
    const days = options.timeframe === '7d' ? 7 : 30;
    for (let i = days - 1; i >= 0; i -= 1) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      const dayKey = d.toISOString().slice(0, 10);
      dailyTrend.push(
        trendMap.get(dayKey) ?? {
          dateKey: dayKey,
          label: formatShortDateLabel(dayKey),
          views: 0,
          downloads: 0,
          prints: 0,
          total: 0,
        }
      );
    }
  } else {
    dailyTrend.push(
      ...Array.from(trendMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey)).slice(-30)
    );
  }

  return {
    totalEvents: filteredEvents.length,
    totalViews,
    totalDownloads,
    totalPrints,
    uniqueVisitors,
    returningVisitors,
    newVisitors,
    visitors,
    topContent,
    dailyTrend,
    filteredEvents,
  };
}

export function formatActivityDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildActivityCsv(events: ActivityEvent[]): string {
  const header = [
    'Timestamp (ISO)',
    'Action',
    'Content Type',
    'Content Title',
    'Visitor Name',
    'Visitor Email',
    'Visitor Key',
    'Source',
  ];
  const rows = [header.map(escapeCsvCell).join(',')];
  for (const ev of events) {
    rows.push(
      [
        ev.occurredAt,
        ev.action,
        ev.targetType,
        ev.targetTitle,
        ev.actorName,
        ev.actorEmail,
        ev.visitorKey,
        ev.source,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return rows.join('\n');
}
