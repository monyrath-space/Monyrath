import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Printer,
} from 'lucide-react';
import type {
  ActivityAction,
  ActivityTargetType,
  AlbumPhoto,
  EventAlbum,
  NgoPage,
  NgoProject,
} from '../types';
import {
  buildCoordinatorProfiles,
  buildCsvReport,
  computeAnnualNarrativeSummary,
  computeAnnualSummaryStats,
  computeArchiveOverview,
  computeBudgetAndDonorSummary,
  computeScopedProjectTargetBreakdown,
  escapeHtml,
  filterAndSortAlbums,
  formatCurrencyUsd,
  formatEventDemographicsLabel,
  formatEventReachLabel,
  formatReadableDate,
  getAvailableYears,
  isProvenOutcomeStatus,
  normalizeFollowUpStatus,
  PROGRAM_OPTIONS,
} from '../utils/reportLogic';
import { exportAnnualSummaryPdf } from '../utils/pdfExport';
import { ResilientPhoto } from './ResilientPhoto';
import { ProfileAvatar } from './ProfileAvatar';

interface AnnualSummaryViewProps {
  page: NgoPage;
  projects?: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  projectNames: string[];
  selectedYear?: string;
  selectedProgram?: string;
  onChangeYear?: (year: string) => void;
  onChangeProgram?: (program: string) => void;
  isViewOnly?: boolean;
  accessToken: string | null;
  onEditAlbum?: (album: EventAlbum) => void;
  onOpenAlbum?: (album: EventAlbum) => void;
  onOpenCoordinator?: (coordinatorName: string) => void;
  onTrackActivity?: (event: {
    action: ActivityAction;
    targetType: ActivityTargetType;
    targetId: string;
    targetTitle: string;
  }) => void;
}

export function AnnualSummaryView({
  page,
  projects = [],
  albums,
  photos,
  projectNames,
  selectedYear: controlledYear,
  selectedProgram: controlledProgram,
  onChangeYear,
  onChangeProgram,
  isViewOnly = false,
  accessToken,
  onEditAlbum,
  onOpenAlbum,
  onOpenCoordinator,
  onTrackActivity,
}: AnnualSummaryViewProps) {
  const availableYears = getAvailableYears(albums);
  const [internalYear, setInternalYear] = useState<string>('all');
  const [internalProgram, setInternalProgram] = useState<string>('all');
  const selectedYear = controlledYear ?? internalYear;
  const selectedProgram = controlledProgram ?? internalProgram;

  const setSelectedYear = (next: string) => {
    if (onChangeYear) onChangeYear(next);
    else setInternalYear(next);
  };
  const setSelectedProgram = (next: string | ((prev: string) => string)) => {
    const resolved = typeof next === 'function' ? next(selectedProgram) : next;
    if (onChangeProgram) onChangeProgram(resolved);
    else setInternalProgram(resolved);
  };

  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [showVerifiedOnly, setShowVerifiedOnly] = useState(false);

  const reportAlbums = useMemo(
    () =>
      filterAndSortAlbums(
        albums,
        {
          year: selectedYear,
          program: selectedProgram,
          query: '',
        },
        projects
      ),
    [albums, selectedYear, selectedProgram, projects]
  );

  const stats = useMemo(
    () =>
      computeAnnualSummaryStats(
        albums,
        photos,
        selectedYear,
        selectedProgram,
        projects
      ),
    [albums, photos, selectedYear, selectedProgram, projects]
  );

  const periodTitle = selectedYear === 'all' ? 'All Years' : selectedYear;

  const narrative = useMemo(
    () => computeAnnualNarrativeSummary(reportAlbums, stats, periodTitle),
    [reportAlbums, stats, periodTitle]
  );

  const { rows: projectProgress, overall: overallTargetSummary } = useMemo(
    () =>
      computeScopedProjectTargetBreakdown(
        projects,
        albums,
        photos,
        selectedYear,
        selectedProgram,
        'all',
        page.annualTargets ?? []
      ),
    [projects, albums, photos, selectedYear, selectedProgram, page.annualTargets]
  );

  const archiveOverview = useMemo(
    () => computeArchiveOverview(reportAlbums, projects, photos),
    [reportAlbums, projects, photos]
  );

  const budgetSummary = useMemo(
    () => computeBudgetAndDonorSummary(projects, reportAlbums, selectedProgram),
    [projects, reportAlbums, selectedProgram]
  );

  const coordinatorProfiles = useMemo(() => {
    const all = buildCoordinatorProfiles(projects, albums, photos, selectedYear);
    if (selectedProgram === 'all') return all;
    return all.filter((profile) =>
      profile.projects.some(
        (l) => l.project.name.trim().toLowerCase() === selectedProgram.trim().toLowerCase()
      )
    );
  }, [projects, albums, photos, selectedYear, selectedProgram]);

  const maxProgramBeneficiaries = useMemo(
    () =>
      Math.max(
        1,
        ...projectProgress.map((p) =>
          p.actualBeneficiaries > 0 ? p.actualBeneficiaries : p.eventsCount
        )
      ),
    [projectProgress]
  );

  const maxMonthlyEvents = useMemo(
    () => Math.max(1, ...narrative.monthlyActivity.map((m) => m.events)),
    [narrative.monthlyActivity]
  );

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportAnnualSummaryPdf({
        page,
        projects,
        albums: reportAlbums,
        photos,
        stats,
        yearLabel: selectedYear,
        programLabel: selectedProgram,
        accessToken,
      });
      onTrackActivity?.({
        action: 'download',
        targetType: 'summary',
        targetId: `summary_${selectedYear}_${selectedProgram}`,
        targetTitle: `Annual Summary ${periodTitle} (PDF)`,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildCsvReport(reportAlbums, photos, page.name, selectedYear);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ngo-annual-summary-${selectedYear}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onTrackActivity?.({
      action: 'download',
      targetType: 'summary',
      targetId: `summary_${selectedYear}_${selectedProgram}`,
      targetTitle: `Annual Summary ${periodTitle} (CSV)`,
    });
  };

  const handleDownloadHtml = () => {
    const sheetEl = document.getElementById('annual-report-sheet');
    if (!sheetEl) return;
    const htmlDoc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(page.name)} — ${escapeHtml(periodTitle)} Annual Report</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Kantumruy+Pro:wght@400;500;600;700&display=swap" rel="stylesheet" />
<style>
  body { font-family: Georgia, "KantumruyPro-Regular", "Kantumruy Pro", serif; max-width: 860px; margin: 40px auto; padding: 0 24px; color: #1C3043; line-height: 1.65; background: #F8F7F4; }
  h1, h2, h3 { color: var(--color-slate-navy); }
  .meta { font-family: "KantumruyPro-Regular", "Kantumruy Pro", sans-serif; font-size: 12px; color: #536678; }
  .lead { font-size: 16px; color: #1C3043; background: #F1EEE7; padding: 16px 20px; border: 1px solid #DED8CC; border-radius: 8px; }
  .chapter { border-top: 1px solid #DED8CC; padding-top: 20px; margin-top: 24px; }
</style>
</head>
<body>
<h1>${escapeHtml(page.name)} — ${escapeHtml(periodTitle)} Annual Field Narrative</h1>
<p class="meta">${escapeHtml(page.headquarters)} · ${stats.totalEvents} Events · ${stats.outcomeSummary.provenResultsCount} Proven Community Results (${stats.outcomeSummary.provenResultsRatePct}%) · ${stats.totalPhotos} Photos · ${stats.totalBeneficiaries.toLocaleString()} Unique Reached${stats.totalReturningParticipants > 0 ? ` · ${stats.totalReturningParticipants.toLocaleString()} Returning` : ''}${overallTargetSummary.totalTargetBeneficiaries > 0 ? ` · Target: ${overallTargetSummary.targetedActualBeneficiaries.toLocaleString()}/${overallTargetSummary.totalTargetBeneficiaries.toLocaleString()} (${overallTargetSummary.overallProgressPct}%)` : ''}${stats.demographics.eventsWithBreakdown > 0 ? ` · Disaggregation: ${stats.demographics.femaleCount.toLocaleString()} Female, ${stats.demographics.maleCount.toLocaleString()} Male, ${stats.demographics.childrenCount.toLocaleString()} Children, ${stats.demographics.youthCount.toLocaleString()} Youth, ${stats.demographics.pwdCount.toLocaleString()} PwD` : ''}${budgetSummary.totalPlannedBudgetUsd > 0 || budgetSummary.totalSpentUsd > 0 ? ` · Budget Planned: ${escapeHtml(formatCurrencyUsd(budgetSummary.totalPlannedBudgetUsd))}, Secured: ${escapeHtml(formatCurrencyUsd(budgetSummary.totalSecuredFundingUsd))}, Spent: ${escapeHtml(formatCurrencyUsd(budgetSummary.totalSpentUsd))}${budgetSummary.totalFundingGapUsd > 0 ? `, Funding Gap: ${escapeHtml(formatCurrencyUsd(budgetSummary.totalFundingGapUsd))}` : ''}` : ''}</p>
<p class="lead">${escapeHtml(narrative.narrativeParagraph)}</p>
<p>${escapeHtml(page.mission)}</p>
<p class="meta">${escapeHtml(page.reportingNote?.trim() || archiveOverview.defaultReportingNote)}</p>
${reportAlbums
  .map((alb, idx) => {
    const reach = formatEventReachLabel(alb);
    const demo = formatEventDemographicsLabel(alb);
    const spent = (alb.amountSpentUsd ?? 0) > 0 ? `Spent ${formatCurrencyUsd(alb.amountSpentUsd ?? 0)}` : '';
    const statusLabel = normalizeFollowUpStatus(alb.followUpStatus);
    const outcomeNote = (alb.outcomeObserved ?? '').trim();
    return `<div class="chapter">
  <p class="meta">EVENT ${String(idx + 1).padStart(2, '0')} · ${escapeHtml(alb.program)} · ${escapeHtml(formatReadableDate(alb.eventDate))} · ${escapeHtml(alb.place)}${reach ? ` · ${escapeHtml(reach)}` : ''}${demo ? ` · ${escapeHtml(demo)}` : ''}${spent ? ` · ${escapeHtml(spent)}` : ''} · ${escapeHtml(statusLabel)}</p>
  <h2>${escapeHtml(alb.title)}</h2>
  <p>${escapeHtml(alb.description)}</p>
  ${outcomeNote ? `<p><strong>Outcome / Change Observed:</strong> ${escapeHtml(outcomeNote)}</p>` : ''}
</div>`;
  })
  .join('\n')}
</body>
</html>`;
    const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ngo-annual-summary-${selectedYear}.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    onTrackActivity?.({
      action: 'download',
      targetType: 'summary',
      targetId: `summary_${selectedYear}_${selectedProgram}`,
      targetTitle: `Annual Summary ${periodTitle} (HTML)`,
    });
  };

  return (
    <section className="space-y-5">
      {/* Compact Filter & Export Toolbar */}
      <div className="no-print glass-card animate-enter rounded-2xl px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label
              htmlFor="report-year-select"
              className="block text-[11px] font-semibold text-[var(--color-slate-navy-muted)] mb-1"
            >
              Report Period
            </label>
            <select
              id="report-year-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="glass-input px-3 py-1.5 text-sm rounded-xl focus:outline-none"
            >
              <option value="all">All Years</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="report-program-select"
              className="block text-[11px] font-semibold text-[var(--color-slate-navy-muted)] mb-1"
            >
              Program Area
            </label>
            <select
              id="report-program-select"
              value={selectedProgram}
              onChange={(e) => setSelectedProgram(e.target.value)}
              className="glass-input px-3 py-1.5 text-sm rounded-xl focus:outline-none"
            >
              <option value="all">All Programs</option>
              {(projectNames.length ? projectNames : [...PROGRAM_OPTIONS]).map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </select>
          </div>

          {(selectedYear !== 'all' || selectedProgram !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedYear('all');
                setSelectedProgram('all');
              }}
              className="self-end px-3 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onTrackActivity?.({
                action: 'print',
                targetType: 'summary',
                targetId: `summary_${selectedYear}_${selectedProgram}`,
                targetTitle: `Annual Summary ${periodTitle}`,
              });
              window.print();
            }}
            className="btn-gradient-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Print Summary</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void handleDownloadPdf();
            }}
            disabled={isExportingPdf || reportAlbums.length === 0}
            className="btn-gradient-navy inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isExportingPdf ? 'Generating PDF...' : 'Download Full PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={reportAlbums.length === 0}
            className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            disabled={reportAlbums.length === 0}
            className="btn-glass inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>HTML</span>
          </button>
        </div>
      </div>

      {/* Compact Narrative & Visual Annual Report Sheet */}
      <div
        id="annual-report-sheet"
        className="glass-card-strong animate-enter rounded-2xl p-6 sm:p-8 lg:p-10 print:bg-white print:border-none print:p-0 print:rounded-none space-y-8"
      >
        {/* 1. Asymmetric Executive Narrative Masthead */}
        <header className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 lg:gap-8 pb-7 border-b border-[var(--color-ivory-border)] items-start">
          <div className="space-y-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-[var(--color-muted-crimson)]">
                <span className="uppercase">{page.name}</span>
                <span aria-hidden="true" className="text-[var(--color-forest-border)]">·</span>
                <span className="text-[var(--color-slate-navy-muted)] font-medium">
                  {periodTitle} Annual Impact Brief
                </span>
              </div>
              <h2 className="mt-1.5 font-serif text-2xl sm:text-3xl lg:text-[34px] font-semibold text-[var(--color-slate-navy-ink)] leading-tight text-balance">
                {periodTitle} Field Narrative &amp; Program Impact
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-[var(--color-slate-navy-muted)]">
                <span className="font-medium text-[var(--color-slate-navy)]">
                  {page.headquarters || 'Field Operations'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{narrative.dateSpanLabel}</span>
                {selectedProgram !== 'all' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[var(--color-muted-crimson)]">{selectedProgram}</span>
                  </>
                )}
              </div>
            </div>

            {/* Synthesized Executive Field Narrative */}
            <div className="max-w-3xl space-y-3">
              <p className="text-[15px] sm:text-base leading-relaxed text-[var(--color-slate-navy-ink)] first-letter:text-[42px] first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-1.5 first-letter:mt-0.5 first-letter:leading-[0.85] first-letter:text-[var(--color-slate-navy)]">
                {narrative.narrativeParagraph}
              </p>
              {page.mission && (
                <p className="text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
                  {page.mission}
                </p>
              )}
            </div>
          </div>

          {/* Right Highlight Brief (Institutional Definition List) */}
          <aside className="bg-[var(--color-ivory-soft)] rounded-xl p-5 space-y-3.5">
            <h3 className="font-serif text-base font-semibold text-[var(--color-slate-navy)]">
              Executive Snapshot
            </h3>
            <dl className="divide-y divide-[var(--color-ivory-border)] text-xs">
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="text-[var(--color-slate-navy-muted)]">Active Programs</dt>
                <dd className="font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                  {narrative.programBars.length}
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="text-[var(--color-slate-navy-muted)]">Proven Results</dt>
                <dd className="font-semibold text-emerald-800 dark:text-emerald-300 text-right tabular-nums">
                  {stats.outcomeSummary.provenResultsCount} / {stats.totalEvents} events (
                  {stats.outcomeSummary.provenResultsRatePct}%)
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="text-[var(--color-slate-navy-muted)]">Avg. Reach / Event</dt>
                <dd className="font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                  {narrative.avgBeneficiariesPerEvent.toLocaleString()} people
                </dd>
              </div>
              {overallTargetSummary.totalTargetBeneficiaries > 0 && (
                <div className="py-2 flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--color-slate-navy-muted)]">Target Goal Progress</dt>
                  <dd className="font-semibold text-[var(--color-muted-crimson)] text-right tabular-nums">
                    {overallTargetSummary.targetedActualBeneficiaries.toLocaleString()} /{' '}
                    {overallTargetSummary.totalTargetBeneficiaries.toLocaleString()} (
                    {overallTargetSummary.overallProgressPct}%)
                  </dd>
                </div>
              )}
              {narrative.topProgram && (
                <div className="py-2 flex items-baseline justify-between gap-3">
                  <dt className="text-[var(--color-slate-navy-muted)]">Leading Program</dt>
                  <dd className="font-semibold text-[var(--color-slate-navy)] text-right tabular-nums">
                    {narrative.topProgram.program} ({narrative.topProgram.sharePct}%)
                  </dd>
                </div>
              )}
              {narrative.featuredAlbum && (
                <div className="pt-2.5 space-y-1">
                  <dt className="text-[var(--color-slate-navy-muted)]">Largest Community Outreach</dt>
                  <dd>
                    {onOpenAlbum ? (
                      <button
                        type="button"
                        onClick={() => onOpenAlbum(narrative.featuredAlbum!)}
                        className="text-left font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] transition-colors inline-flex items-start gap-1"
                      >
                        <span className="line-clamp-2">{narrative.featuredAlbum.title}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                        {narrative.featuredAlbum.title}
                      </span>
                    )}
                    <p className="text-[11px] text-[var(--color-slate-navy-muted)] mt-0.5 tabular-nums">
                      {narrative.featuredAlbum.place} ·{' '}
                      {formatEventReachLabel(narrative.featuredAlbum) || '0 reached'}
                    </p>
                  </dd>
                </div>
              )}
            </dl>
          </aside>
        </header>

        {/* 2. Modern 4-Metric Impact Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print:grid-cols-4">
          <div className="px-4 py-3.5 bg-[var(--color-ivory-soft)] rounded-xl">
            <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Field Deployments</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy)] tabular-nums">
              {stats.totalEvents}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
              across {narrative.programBars.length || 0} program{narrative.programBars.length === 1 ? '' : 's'}
            </p>
          </div>

          <div className="px-4 py-3.5 bg-[var(--color-crimson-soft)] rounded-xl">
            <p className="text-xs font-medium text-[var(--color-muted-crimson-dark)]">New / Unique Reached</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
              {stats.totalBeneficiaries.toLocaleString()}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-muted-crimson-dark)] tabular-nums">
              {stats.totalReturningParticipants > 0
                ? `+${stats.totalReturningParticipants.toLocaleString()} returning · ${stats.totalAttendance.toLocaleString()} total`
                : `~${narrative.avgBeneficiariesPerEvent.toLocaleString()} per event`}
            </p>
          </div>

          <div className="px-4 py-3.5 bg-[var(--color-ivory-soft)] rounded-xl">
            <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Communities Served</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy)] tabular-nums">
              {stats.uniquePlacesCount}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)]">unique field sites</p>
          </div>

          <div className="px-4 py-3.5 bg-[var(--color-ivory-soft)] rounded-xl">
            <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Linked Field Photos</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[var(--color-slate-navy)] tabular-nums">
              {stats.totalPhotos}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)]">viewable in event albums</p>
          </div>
        </div>

        {/* 2B. Activities Completed vs. Proven Community Results */}
        {stats.totalEvents > 0 && (() => {
          const verifiedHighlights = narrative.outcomeHighlights.filter((item) =>
            isProvenOutcomeStatus(item.followUpStatus)
          );
          const visibleOutcomeHighlights = showVerifiedOnly
            ? verifiedHighlights
            : narrative.outcomeHighlights;
          const hiddenEarlyChangeCount =
            narrative.outcomeHighlights.length - verifiedHighlights.length;

          return (
            <div className="pt-6 border-t border-[var(--color-ivory-border)] space-y-4 print-avoid-break">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                    Activities Completed vs. Proven Community Results
                  </h3>
                  <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                    Separates initial event delivery from follow-up observations where community change has been verified or sustained
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 tabular-nums">
                    {stats.outcomeSummary.provenResultsRatePct}% verified or sustained
                  </span>
                  <button
                    type="button"
                    aria-pressed={showVerifiedOnly}
                    onClick={() => setShowVerifiedOnly((prev) => !prev)}
                    className={`no-print inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      showVerifiedOnly
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-400/40 text-emerald-950 dark:text-emerald-100 shadow-xs ring-1 ring-emerald-400/40'
                        : 'btn-glass text-[var(--color-slate-navy)]'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-xs ${
                        showVerifiedOnly ? 'bg-emerald-500' : 'bg-slate-400 dark:bg-slate-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span>Verified Impact Only</span>
                    <span
                      className={`tabular-nums text-[11px] font-bold ${
                        showVerifiedOnly
                          ? 'text-emerald-800 dark:text-emerald-300'
                          : 'text-[var(--color-slate-navy-muted)]'
                      }`}
                    >
                      {verifiedHighlights.length}
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="glass-subcard rounded-xl p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--color-slate-navy-muted)]">
                      Activities Completed
                    </p>
                    <span className="w-2 h-2 rounded-xs bg-[var(--color-slate-navy-muted)]" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {stats.outcomeSummary.activityOnlyCount}{' '}
                    <span className="text-sm font-sans font-normal text-[var(--color-slate-navy-muted)]">
                      {stats.outcomeSummary.activityOnlyCount === 1 ? 'event' : 'events'}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-slate-navy-muted)] tabular-nums">
                    {stats.outcomeSummary.activityOnlyBeneficiaries.toLocaleString()} reached · awaiting follow-up verification
                  </p>
                </div>

                <div className="rounded-xl border border-amber-200/80 dark:border-amber-400/30 bg-amber-50/75 dark:bg-amber-950/40 backdrop-blur-sm p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-900 dark:text-amber-300">Early Change Seen</p>
                    <span className="w-2 h-2 rounded-xs bg-amber-500" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {stats.outcomeSummary.earlyChangeCount}{' '}
                    <span className="text-sm font-sans font-normal text-amber-900/80 dark:text-amber-200/80">
                      {stats.outcomeSummary.earlyChangeCount === 1 ? 'event' : 'events'}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80 tabular-nums">
                    {stats.outcomeSummary.earlyChangeBeneficiaries.toLocaleString()} reached · early community adoption noted
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowVerifiedOnly((prev) => !prev)}
                  aria-pressed={showVerifiedOnly}
                  className={`w-full flex flex-col justify-start text-left rounded-xl border backdrop-blur-sm p-4 transition-all cursor-pointer ${
                    showVerifiedOnly
                      ? 'border-emerald-400 dark:border-emerald-400/60 bg-emerald-50/90 dark:bg-emerald-950/60 ring-2 ring-emerald-400/35 shadow-xs'
                      : 'border-emerald-200/80 dark:border-emerald-400/30 bg-emerald-50/70 dark:bg-emerald-950/40 hover:border-emerald-300 dark:hover:border-emerald-400/50 hover:bg-emerald-50/90 dark:hover:bg-emerald-950/55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                      Proven Community Results
                    </p>
                    <span className="w-2 h-2 rounded-xs bg-emerald-500" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 font-serif text-2xl font-semibold text-emerald-950 dark:text-emerald-100 tabular-nums">
                    {stats.outcomeSummary.provenResultsCount}{' '}
                    <span className="text-sm font-sans font-normal text-emerald-900/85 dark:text-emerald-200/85">
                      {stats.outcomeSummary.provenResultsCount === 1 ? 'event' : 'events'}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-emerald-900/85 dark:text-emerald-200/85 tabular-nums">
                    {stats.outcomeSummary.provenResultsBeneficiaries.toLocaleString()} reached ·{' '}
                    {stats.outcomeSummary.verifiedOutcomeCount} verified,{' '}
                    {stats.outcomeSummary.communitySustainedCount} sustained
                  </p>
                </button>
              </div>

              {showVerifiedOnly && narrative.outcomeHighlights.length > 0 && (
                <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 dark:border-emerald-400/30 bg-emerald-50/65 dark:bg-emerald-950/45 px-3.5 py-2 text-xs text-emerald-950 dark:text-emerald-100">
                  <span className="tabular-nums">
                    Showing <strong>{visibleOutcomeHighlights.length}</strong> verified or sustained community{' '}
                    {visibleOutcomeHighlights.length === 1 ? 'report' : 'reports'}
                    {hiddenEarlyChangeCount > 0
                      ? ` (${hiddenEarlyChangeCount} early-change ${hiddenEarlyChangeCount === 1 ? 'entry' : 'entries'} hidden)`
                      : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowVerifiedOnly(false)}
                    className="font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
                  >
                    Show All Follow-Ups
                  </button>
                </div>
              )}

              {visibleOutcomeHighlights.length > 0 ? (
                <div className="glass-subcard rounded-xl divide-y divide-[var(--color-ivory-border)]">
                  {visibleOutcomeHighlights.map((item) => {
                    const matchedAlbum = reportAlbums.find((a) => a.id === item.albumId);
                    return (
                      <div
                        key={item.albumId}
                        className="p-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                            <span
                              className={`inline-flex items-center gap-1.5 font-semibold ${
                                isProvenOutcomeStatus(item.followUpStatus)
                                  ? 'text-emerald-800 dark:text-emerald-300'
                                  : 'text-amber-800 dark:text-amber-300'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-xs ${
                                  isProvenOutcomeStatus(item.followUpStatus)
                                    ? 'bg-emerald-600'
                                    : 'bg-amber-600'
                                }`}
                                aria-hidden="true"
                              />
                              {item.followUpStatus}
                            </span>
                            <span aria-hidden="true" className="text-[var(--color-slate-navy-muted)]">·</span>
                            <span className="font-medium text-[var(--color-slate-navy)]">{item.program}</span>
                            <span aria-hidden="true" className="text-[var(--color-slate-navy-muted)]">·</span>
                            <span className="text-[var(--color-slate-navy-muted)] tabular-nums">
                              {formatReadableDate(item.eventDate)}
                            </span>
                          </div>
                          <p className="font-serif text-sm sm:text-[15px] font-semibold text-[var(--color-slate-navy-ink)]">
                            {matchedAlbum && onOpenAlbum ? (
                              <button
                                type="button"
                                onClick={() => onOpenAlbum(matchedAlbum)}
                                className="text-left hover:text-[var(--color-muted-crimson)] transition-colors cursor-pointer"
                              >
                                {item.title}
                              </button>
                            ) : (
                              item.title
                            )}
                          </p>
                          {item.outcomeObserved && (
                            <p className="text-xs sm:text-[13px] leading-relaxed text-[var(--color-slate-navy-ink)]/90">
                              {item.outcomeObserved}
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-medium text-[var(--color-slate-navy-muted)] tabular-nums whitespace-nowrap shrink-0">
                          {item.beneficiariesCount.toLocaleString()} reached
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : showVerifiedOnly && narrative.outcomeHighlights.length > 0 ? (
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-[var(--color-slate-navy-muted)] bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-xl px-4 py-3">
                  <span>
                    No events in this period have reached Verified Outcome or Community Sustained status yet.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowVerifiedOnly(false)}
                    className="no-print font-semibold text-[var(--color-muted-crimson)] hover:underline shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    Show All Follow-Ups
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[var(--color-slate-navy-muted)] bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-xl px-4 py-3">
                  All events in this period are currently recorded at the initial activity stage. Edit any Event Album after a follow-up visit to record Follow-Up Status and Outcome / Change Observed.
                </p>
              )}
            </div>
          );
        })()}

        {/* 2C. Reach Disaggregation (Gender, Age & Inclusion) */}
        {stats.demographics.eventsWithBreakdown > 0 && (() => {
          const d = stats.demographics;
          const genderSum = d.femaleCount + d.maleCount;
          const femalePct = genderSum > 0 ? Math.round((d.femaleCount / genderSum) * 100) : 0;
          const malePct = genderSum > 0 ? 100 - femalePct : 0;

          return (
            <div className="pt-6 border-t border-[var(--color-ivory-border)] space-y-4 print-avoid-break">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                    Reach Disaggregation (Gender, Age &amp; Inclusion)
                  </h3>
                  <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5 tabular-nums">
                    Reported across {d.eventsWithBreakdown} of {stats.totalEvents}{' '}
                    {stats.totalEvents === 1 ? 'event' : 'events'} · Age and disability categories can overlap with gender
                  </p>
                </div>
                {genderSum > 0 && (
                  <span className="text-xs font-semibold text-[var(--color-slate-navy)] tabular-nums shrink-0">
                    Gender ratio: {femalePct}% Female · {malePct}% Male
                  </span>
                )}
              </div>

              {genderSum > 0 && (
                <div className="space-y-1.5">
                  <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-[var(--color-forest-soft)]">
                    <div
                      className="h-full bg-[var(--color-muted-crimson)] transition-all duration-300"
                      style={{ width: `${femalePct}%` }}
                      title={`Female: ${d.femaleCount.toLocaleString()} (${femalePct}%)`}
                    />
                    <div
                      className="h-full bg-[var(--color-slate-navy)] transition-all duration-300"
                      style={{ width: `${malePct}%` }}
                      title={`Male: ${d.maleCount.toLocaleString()} (${malePct}%)`}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 print:grid-cols-5">
                <div className="glass-subcard rounded-xl px-4 py-3">
                  <p className="text-[11px] font-semibold text-[var(--color-muted-crimson-dark)]">Female</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {d.femaleCount.toLocaleString()}
                  </p>
                  {genderSum > 0 && (
                    <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                      {femalePct}% of gender split
                    </p>
                  )}
                </div>
                <div className="glass-subcard rounded-xl px-4 py-3">
                  <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Male</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {d.maleCount.toLocaleString()}
                  </p>
                  {genderSum > 0 && (
                    <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                      {malePct}% of gender split
                    </p>
                  )}
                </div>
                <div className="glass-subcard rounded-xl px-4 py-3">
                  <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Children (&lt;15)</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {d.childrenCount.toLocaleString()}
                  </p>
                </div>
                <div className="glass-subcard rounded-xl px-4 py-3">
                  <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Youth (15–24)</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {d.youthCount.toLocaleString()}
                  </p>
                </div>
                <div className="glass-subcard rounded-xl px-4 py-3 col-span-2 sm:col-span-1">
                  <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Persons with Disabilities</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {d.pwdCount.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          );
        })()}

        {/* 3. Program Impact & Activity Highlights (Target vs. Actual + Paired Photos) */}
        {projectProgress.length > 0 && (
          <div className="pt-6 border-t border-[var(--color-ivory-border)] space-y-4 print-avoid-break">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                  Program Impact &amp; Activity Highlights
                </h3>
                <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                  People reached against planned project targets, paired with field activity photography
                </p>
              </div>
              {selectedProgram !== 'all' && (
                <button
                  type="button"
                  onClick={() => setSelectedProgram('all')}
                  className="no-print text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline shrink-0 self-start sm:self-auto"
                >
                  Show all programs
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {projectProgress.map((row, idx) => {
                const isSelected = selectedProgram === row.projectName;
                const isHighlightAccent = row.isGoalReached || idx === 0;
                const fallbackWidthPct = Math.max(
                  6,
                  Math.round(
                    ((row.actualBeneficiaries > 0 ? row.actualBeneficiaries : row.eventsCount) /
                      maxProgramBeneficiaries) *
                      100
                  )
                );
                const widthPct =
                  row.progressPct !== null ? Math.max(4, row.barFillPct) : fallbackWidthPct;

                return (
                  <article
                    key={row.projectId || row.projectName}
                    className={`rounded-xl border p-4 transition-colors ${
                      isSelected
                        ? 'border-[var(--color-slate-navy)] bg-[var(--color-forest-soft)]/50'
                        : 'border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedProgram((prev) =>
                            prev === row.projectName ? 'all' : row.projectName
                          )
                        }
                        className="text-left min-w-0 flex-1 group"
                      >
                        <h4 className="font-serif text-base font-semibold text-[var(--color-slate-navy-ink)] group-hover:text-[var(--color-muted-crimson)] transition-colors truncate">
                          {row.projectName}
                        </h4>
                        <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)] truncate tabular-nums">
                          {[
                            row.code,
                            row.lead ? `Lead: ${row.lead}` : '',
                            `${row.eventsCount} ${row.eventsCount === 1 ? 'event' : 'events'}`,
                            `${row.photosCount} ${row.photosCount === 1 ? 'photo' : 'photos'}`,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      </button>

                      <span
                        className={`text-xs font-semibold tabular-nums shrink-0 ${
                          row.isGoalReached
                            ? 'text-[var(--color-muted-crimson)]'
                            : row.progressPct !== null
                              ? 'text-[var(--color-slate-navy)]'
                              : 'text-[var(--color-slate-navy-muted)]'
                        }`}
                      >
                        {row.progressPct !== null
                          ? `${row.progressPct}%${row.isGoalReached ? ' · Goal reached' : ''}`
                          : 'No target set'}
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                        <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                          {row.actualBeneficiaries.toLocaleString()} unique reached
                          {row.returningParticipants > 0 && (
                            <span className="font-normal text-[var(--color-slate-navy-muted)]">
                              {' '}
                              · +{row.returningParticipants.toLocaleString()} returning
                            </span>
                          )}
                        </span>
                        <span className="text-[var(--color-slate-navy-muted)]">
                          {row.targetBeneficiaries > 0
                            ? `Target: ${row.targetBeneficiaries.toLocaleString()}`
                            : 'Relative share'}
                        </span>
                      </div>
                      <div className="h-2 w-full bg-[var(--color-forest-soft)] rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            isHighlightAccent ? 'bg-[var(--color-muted-crimson)]' : 'bg-[var(--color-slate-navy)]'
                          }`}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>

                    {row.highlightPhotos.length > 0 && (
                      <div className="mt-3.5 grid grid-cols-3 gap-2">
                        {row.highlightPhotos.map((item) => {
                          const src =
                            item.photo.localPreviewUrl ||
                            item.photo.imageUrl ||
                            item.album.coverPhotoUrl;
                          return (
                            <button
                              key={item.photo.id}
                              type="button"
                              onClick={() => onOpenAlbum?.(item.album)}
                              disabled={!onOpenAlbum}
                              title={`${item.album.title}${item.photo.caption ? ` — ${item.photo.caption}` : ''}`}
                              aria-label={`Open ${item.album.title} album`}
                              className="group relative aspect-[4/3] w-full rounded-lg overflow-hidden border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] text-left disabled:cursor-default"
                            >
                              <ResilientPhoto
                                src={src}
                                alt={item.photo.caption || item.album.title}
                                driveFileId={item.photo.driveFileId}
                                accessToken={accessToken}
                                fallbackTitle={item.album.title}
                                className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                              />
                              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-2 py-1">
                                <p className="text-[10px] font-medium text-white truncate">
                                  {item.album.title}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* 3A2. Budget Execution & Donor Funding Gaps */}
        {(budgetSummary.totalPlannedBudgetUsd > 0 ||
          budgetSummary.totalSecuredFundingUsd > 0 ||
          budgetSummary.totalSpentUsd > 0 ||
          budgetSummary.donorBreakdown.length > 0) && (() => {
          const visibleBudgetProjects = budgetSummary.projectBreakdown.filter(
            (row) =>
              row.plannedBudgetUsd > 0 ||
              row.securedFundingUsd > 0 ||
              row.spentUsd > 0 ||
              Boolean(row.donorName)
          );

          return (
            <div className="pt-6 border-t border-[var(--color-ivory-border)] space-y-5 print-avoid-break">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                    Budget Execution &amp; Donor Funding Gaps
                  </h3>
                  <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                    Compares planned project budgets, secured donor grants, and actual event expenditure in the field
                  </p>
                </div>
                {budgetSummary.totalFundingGapUsd > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 tabular-nums shrink-0">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Total Funding Gap: {formatCurrencyUsd(budgetSummary.totalFundingGapUsd)}</span>
                  </span>
                ) : budgetSummary.totalPlannedBudgetUsd > 0 ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>All Active Budgets Funded</span>
                  </span>
                ) : null}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 print:grid-cols-4">
                <div className="glass-subcard rounded-xl px-4 py-3.5">
                  <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Planned Budget</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {formatCurrencyUsd(budgetSummary.totalPlannedBudgetUsd)}
                  </p>
                </div>
                <div className="glass-subcard rounded-xl px-4 py-3.5">
                  <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Secured Funding</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy)] tabular-nums">
                    {formatCurrencyUsd(budgetSummary.totalSecuredFundingUsd)}
                  </p>
                </div>
                <div className="glass-subcard rounded-xl px-4 py-3.5">
                  <p className="text-xs font-medium text-[var(--color-slate-navy-muted)]">Actual Field Spend</p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {formatCurrencyUsd(budgetSummary.totalSpentUsd)}
                  </p>
                  {budgetSummary.totalSecuredFundingUsd > 0 && (
                    <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                      {Math.round((budgetSummary.totalSpentUsd / budgetSummary.totalSecuredFundingUsd) * 100)}% of secured used
                    </p>
                  )}
                </div>
                <div
                  className={`rounded-xl border px-4 py-3.5 ${
                    budgetSummary.totalFundingGapUsd > 0
                      ? 'border-amber-200/80 dark:border-amber-400/30 bg-amber-50/75 dark:bg-amber-950/40'
                      : 'border-emerald-200/80 dark:border-emerald-400/30 bg-emerald-50/70 dark:bg-emerald-950/40'
                  }`}
                >
                  <p
                    className={`text-xs font-semibold ${
                      budgetSummary.totalFundingGapUsd > 0
                        ? 'text-amber-900 dark:text-amber-300'
                        : 'text-emerald-900 dark:text-emerald-300'
                    }`}
                  >
                    {budgetSummary.totalFundingGapUsd > 0 ? 'Unfunded Gap' : 'Unspent Secured'}
                  </p>
                  <p className="mt-1 font-serif text-xl sm:text-2xl font-semibold text-[var(--color-slate-navy-ink)] tabular-nums">
                    {budgetSummary.totalFundingGapUsd > 0
                      ? formatCurrencyUsd(budgetSummary.totalFundingGapUsd)
                      : formatCurrencyUsd(Math.max(0, budgetSummary.totalSecuredFundingUsd - budgetSummary.totalSpentUsd))}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--color-slate-navy-muted)]">
                    {budgetSummary.totalFundingGapUsd > 0 ? 'needs donor commitment' : 'available for field delivery'}
                  </p>
                </div>
              </div>

              {visibleBudgetProjects.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                  {visibleBudgetProjects.map((row) => {
                    const spendPct =
                      row.plannedBudgetUsd > 0
                        ? Math.min(100, Math.round((row.spentUsd / row.plannedBudgetUsd) * 100))
                        : row.securedFundingUsd > 0
                          ? Math.min(100, Math.round((row.spentUsd / row.securedFundingUsd) * 100))
                          : 0;
                    const isOverBudget = row.plannedBudgetUsd > 0 && row.remainingBudgetUsd < 0;
                    const hasGap = row.fundingGapUsd > 0;

                    return (
                      <div key={`budget_${row.projectName}`} className="glass-subcard rounded-xl p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="font-serif text-sm sm:text-base font-semibold text-[var(--color-slate-navy-ink)] truncate">
                              {row.projectName}
                            </h4>
                            <p className="text-[11px] text-[var(--color-slate-navy-muted)] truncate">
                              {row.donorName ? `Donor / Grant: ${row.donorName}` : 'No primary grant assigned'}
                            </p>
                          </div>
                          {isOverBudget ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 dark:text-red-300 tabular-nums shrink-0">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Over Budget {formatCurrencyUsd(Math.abs(row.remainingBudgetUsd))}</span>
                            </span>
                          ) : hasGap ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-300 tabular-nums shrink-0">
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Gap {formatCurrencyUsd(row.fundingGapUsd)}</span>
                            </span>
                          ) : row.plannedBudgetUsd > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Funded</span>
                            </span>
                          ) : null}
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                          <div>
                            <span className="block text-[10px] text-[var(--color-slate-navy-muted)]">Planned</span>
                            <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                              {formatCurrencyUsd(row.plannedBudgetUsd)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[var(--color-slate-navy-muted)]">Secured</span>
                            <span className="font-semibold text-[var(--color-slate-navy)]">
                              {formatCurrencyUsd(row.securedFundingUsd)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] text-[var(--color-slate-navy-muted)]">Spent</span>
                            <span className="font-semibold text-[var(--color-slate-navy-ink)]">
                              {formatCurrencyUsd(row.spentUsd)}
                            </span>
                          </div>
                        </div>

                        {(row.plannedBudgetUsd > 0 || row.securedFundingUsd > 0) && (
                          <div className="h-1.5 w-full rounded-full overflow-hidden bg-[var(--color-forest-soft)]">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isOverBudget
                                  ? 'bg-red-600'
                                  : hasGap
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-600'
                              }`}
                              style={{ width: `${spendPct}%` }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {budgetSummary.donorBreakdown.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-[var(--color-ivory-border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--color-ivory-soft)] text-[var(--color-slate-navy)] font-semibold">
                      <tr>
                        <th className="py-2.5 px-3.5">Donor / Grant Allocation</th>
                        <th className="py-2.5 px-3 text-right">Projects</th>
                        <th className="py-2.5 px-3 text-right">Events</th>
                        <th className="py-2.5 px-3 text-right">Secured</th>
                        <th className="py-2.5 px-3 text-right">Spent</th>
                        <th className="py-2.5 px-3.5 text-right">Remaining</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-ivory-border)]">
                      {budgetSummary.donorBreakdown.map((donor) => {
                        const remaining = donor.securedFundingUsd - donor.spentUsd;
                        return (
                          <tr key={donor.donorName}>
                            <td className="py-2.5 px-3.5 font-semibold text-[var(--color-slate-navy-ink)]">
                              {donor.donorName}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--color-slate-navy-muted)]">
                              {donor.projectsCount}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--color-slate-navy-muted)]">
                              {donor.eventsCount}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-medium text-[var(--color-slate-navy)]">
                              {formatCurrencyUsd(donor.securedFundingUsd)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--color-slate-navy-ink)]">
                              {formatCurrencyUsd(donor.spentUsd)}
                            </td>
                            <td
                              className={`py-2.5 px-3.5 text-right tabular-nums font-semibold ${
                                remaining < 0
                                  ? 'text-red-700 dark:text-red-300'
                                  : 'text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {formatCurrencyUsd(remaining)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

        {/* 3B. Field Coordinators, Teams & Community Focal People Raised */}
        {coordinatorProfiles.some(
          (c) => !c.isUnassigned || c.uniqueTeamCount > 0 || c.uniqueFocalCount > 0
        ) && (
          <div className="pt-6 border-t border-[var(--color-ivory-border)] space-y-4 print-avoid-break">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                  Field Leadership &amp; Community Focal People
                </h3>
                <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                  Project coordinators, field team members, and local community champions raised to sustain project outcomes
                </p>
              </div>
              {onOpenCoordinator && (
                <button
                  type="button"
                  onClick={() => onOpenCoordinator('')}
                  className="no-print text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline shrink-0"
                >
                  Open Teams &amp; Focal Hub →
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {coordinatorProfiles.map((profile) => (
                <article
                  key={`rep_coord_${profile.coordinatorKey}`}
                  className="rounded-xl border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)] p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <ProfileAvatar
                        src={profile.coordinatorPhotoUrl}
                        name={profile.coordinatorName}
                        accessToken={accessToken}
                        size="sm"
                        tone="navy"
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        {onOpenCoordinator && !profile.isUnassigned ? (
                          <button
                            type="button"
                            onClick={() => onOpenCoordinator(profile.coordinatorName)}
                            className="font-serif text-base font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] hover:underline text-left"
                          >
                            {profile.coordinatorName}
                          </button>
                        ) : (
                          <h4 className="font-serif text-base font-semibold text-[var(--color-slate-navy-ink)]">
                            {profile.coordinatorName}
                          </h4>
                        )}
                        <p className="text-xs text-[var(--color-slate-navy-muted)]">
                          {profile.coordinatorRole || 'Project Coordinator'} ·{' '}
                          {profile.projects.map((l) => l.project.name).join(', ')}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[var(--color-muted-crimson)] tabular-nums shrink-0">
                      {profile.uniqueTeamCount} team · {profile.uniqueFocalCount} focal
                    </span>
                  </div>

                  {profile.projects.some((l) => l.focalRaisingApproach) && (
                    <p className="text-xs text-[var(--color-slate-navy-muted)] leading-relaxed">
                      {profile.projects
                        .map((l) => l.focalRaisingApproach)
                        .filter(Boolean)
                        .join(' ')}
                    </p>
                  )}

                  {profile.communityFocalPeople.length > 0 && (
                    <p className="text-[11px] text-[var(--color-slate-navy-ink)]">
                      <span className="font-semibold text-[var(--color-slate-navy)]">Community Focal Leaders:</span>{' '}
                      {profile.communityFocalPeople
                        .map((f) => `${f.name} (${f.role || f.community || 'Focal Leader'})`)
                        .join(' · ')}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </div>
        )}

        {/* 4. Deployment Cadence & Key Sites */}
        {reportAlbums.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-6 border-t border-[var(--color-ivory-border)] print-avoid-break">
            <div>
              <h3 className="font-serif text-base font-semibold text-[var(--color-slate-navy)]">
                Deployment Cadence
              </h3>
              <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                Monthly activity rhythm across {periodTitle}
              </p>

              {/* 12-Month Visual Bar Cadence */}
              <div
                className="mt-4 grid grid-cols-12 gap-1.5 items-end h-24 pt-2 pb-2 px-2.5 bg-[var(--color-ivory-soft)] rounded-xl"
                aria-label="Monthly field event cadence"
              >
                {narrative.monthlyActivity.map((m) => {
                  const heightPct =
                    m.events > 0 ? Math.max(26, Math.round((m.events / maxMonthlyEvents) * 100)) : 8;
                  return (
                    <div
                      key={m.month}
                      title={`${m.month}: ${m.events} event(s), ${m.beneficiaries.toLocaleString()} reached`}
                      className="flex flex-col items-center justify-end h-full gap-1"
                    >
                      <div className="w-full flex-1 flex flex-col items-center justify-end gap-0.5">
                        {m.events > 0 && (
                          <span className="text-[10px] font-semibold text-[var(--color-slate-navy)] leading-none tabular-nums">
                            {m.events}
                          </span>
                        )}
                        <div
                          className={`w-full max-w-[16px] rounded-t transition-all ${
                            m.events > 0 ? 'bg-[var(--color-slate-navy)]' : 'bg-[var(--color-ivory-border)]'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="text-[10px] font-medium text-[var(--color-slate-navy-muted)] tabular-nums">
                        {m.month.slice(0, 1)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:pl-6 lg:border-l lg:border-[var(--color-ivory-border)]">
              <h3 className="font-serif text-base font-semibold text-[var(--color-slate-navy)]">
                Primary Field Locations
              </h3>
              <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                Top community sites reached during this period
              </p>
              <div className="mt-3 divide-y divide-[var(--color-ivory-border)] text-xs">
                {narrative.topPlaces.map((loc) => (
                  <div
                    key={loc.place}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <span className="font-medium text-[var(--color-slate-navy-ink)] truncate">{loc.place}</span>
                    <span className="text-[var(--color-slate-navy-muted)] tabular-nums whitespace-nowrap shrink-0">
                      {loc.events} {loc.events === 1 ? 'visit' : 'visits'} ·{' '}
                      {loc.beneficiaries.toLocaleString()} reached
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 4. Compact Narrative Event Chronicles (No giant photo walls; links to full Album) */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 pb-3 border-b border-[var(--color-slate-navy)]">
            <div>
              <h3 className="font-serif text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                Field Event Chronicles ({reportAlbums.length})
              </h3>
              <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                Compact narrative summary of every documented event. Select any event to open its full photo gallery.
              </p>
            </div>
          </div>

          {reportAlbums.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[var(--color-slate-navy-muted)]">
                No field events recorded for the selected year and program filter.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--color-ivory-border)]">
              {reportAlbums.map((album, idx) => {
                const albumPhotos = photos.filter((p) => p.albumId === album.id);
                const thumbSrc =
                  album.coverPhotoUrl ||
                  albumPhotos[0]?.localPreviewUrl ||
                  albumPhotos[0]?.imageUrl ||
                  '';
                const thumbPhoto = albumPhotos[0];
                const captionDigest = albumPhotos
                  .map((p) => p.caption.trim())
                  .filter(Boolean)
                  .slice(0, 2)
                  .join(' · ');

                return (
                  <article
                    key={album.id}
                    className="py-5 first:pt-2 last:pb-0 print-avoid-break"
                  >
                    <div
                      className={`grid gap-4 items-start ${
                        thumbSrc ? 'grid-cols-1 sm:grid-cols-[160px_minmax(0,1fr)]' : 'grid-cols-1'
                      }`}
                    >
                      {thumbSrc && (
                        <button
                          type="button"
                          onClick={() => onOpenAlbum?.(album)}
                          disabled={!onOpenAlbum}
                          aria-label={`Open album ${album.title} (${albumPhotos.length} photos)`}
                          className="group relative aspect-[4/3] w-full sm:w-40 rounded-lg overflow-hidden border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] text-left shrink-0 disabled:cursor-default"
                        >
                          <ResilientPhoto
                            src={thumbSrc}
                            alt={album.title}
                            driveFileId={thumbPhoto?.driveFileId}
                            accessToken={accessToken}
                            fallbackTitle={album.title}
                            className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                          {albumPhotos.length > 0 && (
                            <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[var(--color-navy-solid)]/85 backdrop-blur-xs text-white text-[10px] font-semibold tabular-nums">
                              {albumPhotos.length} {albumPhotos.length === 1 ? 'photo' : 'photos'}
                            </span>
                          )}
                        </button>
                      )}

                      <div className="min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-slate-navy-muted)]">
                              <span className="font-bold text-[var(--color-muted-crimson)] tabular-nums">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-[var(--color-slate-navy)]">{album.program}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatReadableDate(album.eventDate)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{album.place}</span>
                              {(album.beneficiariesCount > 0 || (album.returningParticipants ?? 0) > 0) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-[var(--color-slate-navy-ink)] tabular-nums">
                                    {formatEventReachLabel(album)}
                                  </span>
                                </>
                              )}
                              {formatEventDemographicsLabel(album) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">{formatEventDemographicsLabel(album)}</span>
                                </>
                              )}
                              {(album.amountSpentUsd ?? 0) > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="tabular-nums">
                                    Spent {formatCurrencyUsd(album.amountSpentUsd ?? 0)}
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  isProvenOutcomeStatus(album.followUpStatus)
                                    ? 'text-emerald-800 dark:text-emerald-300'
                                    : normalizeFollowUpStatus(album.followUpStatus) === 'Early Change Seen'
                                      ? 'text-amber-800 dark:text-amber-300'
                                      : 'text-[var(--color-slate-navy-muted)]'
                                }`}
                              >
                                {normalizeFollowUpStatus(album.followUpStatus)}
                              </span>
                            </div>

                            <h4 className="mt-1 font-serif text-lg sm:text-xl font-semibold text-[var(--color-slate-navy-ink)]">
                              {onOpenAlbum ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenAlbum(album)}
                                  className="text-left hover:text-[var(--color-muted-crimson)] transition-colors cursor-pointer"
                                >
                                  {album.title}
                                </button>
                              ) : (
                                album.title
                              )}
                            </h4>
                          </div>

                          <div className="no-print flex items-center gap-1.5 shrink-0">
                            {onOpenAlbum && (
                              <button
                                type="button"
                                onClick={() => onOpenAlbum(album)}
                                className="btn-glass inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] rounded-xl whitespace-nowrap cursor-pointer"
                              >
                                <span>Open Album</span>
                                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                            {!isViewOnly && onEditAlbum && (
                              <button
                                type="button"
                                onClick={() => onEditAlbum(album)}
                                aria-label={`Edit ${album.title}`}
                                className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy)] hover:bg-[var(--color-forest-soft)] rounded-lg transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-sm leading-relaxed text-[var(--color-slate-navy-ink)]/90 max-w-4xl">
                          {album.description}
                        </p>

                        {album.outcomeObserved?.trim() && (
                          <div className="rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]/80 px-3.5 py-2.5 max-w-4xl">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-slate-navy)]">
                              Outcome / Change Observed · {normalizeFollowUpStatus(album.followUpStatus)}
                            </p>
                            <p className="mt-1 text-xs sm:text-[13px] leading-relaxed text-[var(--color-slate-navy-ink)]">
                              {album.outcomeObserved}
                            </p>
                          </div>
                        )}

                        {captionDigest && (
                          <p className="text-xs text-[var(--color-slate-navy-muted)] italic line-clamp-2">
                            Field notes: {captionDigest}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
