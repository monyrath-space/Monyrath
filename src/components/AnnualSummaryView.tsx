import { useState } from 'react';
import { Download, FileSpreadsheet, FileText, Pencil, Printer } from 'lucide-react';
import type { AlbumPhoto, EventAlbum, NgoPage } from '../types';
import {
  buildCsvReport,
  computeAnnualSummaryStats,
  filterAndSortAlbums,
  formatReadableDate,
  getAvailableYears,
  PROGRAM_OPTIONS,
} from '../utils/reportLogic';
import { exportAnnualSummaryPdf } from '../utils/pdfExport';
import { ResilientPhoto } from './ResilientPhoto';

interface AnnualSummaryViewProps {
  page: NgoPage;
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  projectNames: string[];
  isViewOnly?: boolean;
  accessToken: string | null;
  onEditAlbum?: (album: EventAlbum) => void;
}

export function AnnualSummaryView({
  page,
  albums,
  photos,
  projectNames,
  isViewOnly = false,
  accessToken,
  onEditAlbum,
}: AnnualSummaryViewProps) {
  const availableYears = getAvailableYears(albums);
  const [selectedYear, setSelectedYear] = useState<string>(availableYears[0] || 'all');
  const [selectedProgram, setSelectedProgram] = useState<string>('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  const reportAlbums = filterAndSortAlbums(albums, {
    year: selectedYear,
    program: selectedProgram,
    query: '',
  });
  const stats = computeAnnualSummaryStats(albums, photos, selectedYear, selectedProgram);
  const periodTitle = selectedYear === 'all' ? 'Cumulative' : selectedYear;

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportAnnualSummaryPdf({
        page,
        albums: reportAlbums,
        photos,
        stats,
        yearLabel: selectedYear,
        accessToken,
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
  };

  const handleDownloadHtml = () => {
    const sheetEl = document.getElementById('annual-report-sheet');
    if (!sheetEl) return;
    const htmlDoc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${page.name} — ${periodTitle} Annual Report</title>
<style>
  body { font-family: Georgia, serif; max-width: 840px; margin: 40px auto; padding: 0 24px; color: #0f172a; line-height: 1.6; }
  h1, h2, h3 { color: #0f172a; }
  .meta { font-family: sans-serif; font-size: 12px; color: #475569; }
  .chapter { border-top: 1px solid #cbd5e1; padding-top: 24px; margin-top: 28px; }
</style>
</head>
<body>
<h1>${page.name} — ${periodTitle} Annual Field Activity Report</h1>
<p class="meta">${page.headquarters} · ${stats.totalEvents} Events · ${stats.totalPhotos} Photos · ${stats.totalBeneficiaries.toLocaleString()} People Reached</p>
<p>${page.mission}</p>
${reportAlbums
  .map(
    (alb, idx) => `<div class="chapter">
  <p class="meta">EVENT ${String(idx + 1).padStart(2, '0')} · ${alb.program} · ${formatReadableDate(alb.eventDate)} · ${alb.place}</p>
  <h2>${alb.title}</h2>
  <p>${alb.description}</p>
</div>`
  )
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
  };

  return (
    <section className="space-y-6">
      {/* Export & Filter Toolbar (hidden when printing) */}
      <div className="no-print bg-white border border-[#DCE4EC] rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="report-year-select" className="block text-xs font-semibold text-[#163A59] mb-1">
              Report Year
            </label>
            <select
              id="report-year-select"
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="px-3 py-2 text-sm border border-[#C9D8E6] rounded-lg bg-white text-[#122334] focus:outline-none focus:border-[#163A59]"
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
            <label htmlFor="report-program-select" className="block text-xs font-semibold text-[#163A59] mb-1">
              Project Filter
            </label>
            <select
              id="report-program-select"
              value={selectedProgram}
              onChange={(e) => setSelectedProgram(e.target.value)}
              className="px-3 py-2 text-sm border border-[#C9D8E6] rounded-lg bg-white text-[#122334] focus:outline-none focus:border-[#163A59]"
            >
              <option value="all">All Projects</option>
              {(projectNames.length ? projectNames : [...PROGRAM_OPTIONS]).map((prog) => (
                <option key={prog} value={prog}>
                  {prog}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#964206] transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print Layout</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void handleDownloadPdf();
            }}
            disabled={isExportingPdf || reportAlbums.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#163A59] rounded-lg hover:bg-[#0F2B44] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>{isExportingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={reportAlbums.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            disabled={reportAlbums.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Export HTML</span>
          </button>
        </div>
      </div>

      {/* Print-Ready Institutional Editorial Annual Report Sheet */}
      <div
        id="annual-report-sheet"
        className="bg-white border border-[#DCE4EC] rounded-xl p-6 sm:p-10 lg:p-12 print:border-none print:p-0 print:rounded-none"
      >
        {/* Institutional Masthead */}
        <header className="border-b-2 border-[#163A59] pb-6">
          <p className="text-xs font-bold tracking-widest uppercase text-[#B45309]">
            {page.name} · Annual Field Activity &amp; Photographic Summary
          </p>
          <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-semibold text-[#122334] text-balance">
            {periodTitle} Field Operations Report
          </h2>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#4B5E71]">
            <span className="font-semibold text-[#163A59]">
              {page.headquarters || 'Field Operations'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Prepared{' '}
              {new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>
          {page.mission && (
            <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#122334]/90 max-w-5xl">
              {page.mission}
            </p>
          )}
        </header>

        {/* 4-Column Executive KPI Strip */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4">
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg">
            <p className="text-xs font-semibold text-[#163A59]">Field Events</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#122334] tabular-nums">
              {stats.totalEvents}
            </p>
          </div>
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg">
            <p className="text-xs font-semibold text-[#163A59]">Archived Photos</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#122334] tabular-nums">
              {stats.totalPhotos}
            </p>
          </div>
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg">
            <p className="text-xs font-semibold text-[#163A59]">Locations Reached</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#122334] tabular-nums">
              {stats.uniquePlacesCount}
            </p>
          </div>
          <div className="p-4 bg-[#FEF4E6] border border-[#F4CFA3] rounded-lg">
            <p className="text-xs font-semibold text-[#8E3D05]">People Reached</p>
            <p className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-[#122334] tabular-nums">
              {stats.totalBeneficiaries.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Program Breakdown Table */}
        {stats.programBreakdown.length > 0 && (
          <div className="mt-8 print-avoid-break">
            <h3 className="font-serif text-lg font-semibold text-[#163A59] mb-3">
              Program Activity Overview
            </h3>
            <div className="overflow-x-auto border border-[#C9D8E6] rounded-lg">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#163A59] text-white text-xs font-semibold">
                  <tr>
                    <th className="py-2.5 px-4">Program Area</th>
                    <th className="py-2.5 px-4 text-right">Events</th>
                    <th className="py-2.5 px-4 text-right">Photos</th>
                    <th className="py-2.5 px-4 text-right">People Reached</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE4EC] tabular-nums">
                  {stats.programBreakdown.map((row) => (
                    <tr key={row.program} className="hover:bg-[#F2F6FA]">
                      <td className="py-2.5 px-4 font-semibold text-[#122334]">{row.program}</td>
                      <td className="py-2.5 px-4 text-right text-[#4B5E71]">{row.events}</td>
                      <td className="py-2.5 px-4 text-right text-[#4B5E71]">{row.photos}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-[#163A59]">
                        {row.beneficiaries.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Chronological Event Chapters */}
        <div className="mt-10 space-y-10">
          {reportAlbums.length === 0 ? (
            <div className="py-12 text-center border-t border-[#DCE4EC]">
              <p className="text-sm text-[#4B5E71]">
                No field events recorded for the selected year and program filter.
              </p>
            </div>
          ) : (
            reportAlbums.map((album, idx) => {
              const albumPhotos = photos.filter((p) => p.albumId === album.id);
              return (
                <article
                  key={album.id}
                  className="pt-8 border-t border-[#C9D8E6]"
                >
                  <div className="print-keep-with-next">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5E71] font-medium">
                          <span className="font-bold uppercase tracking-wider text-[#B45309]">
                            Event {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#163A59]">{album.program}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatReadableDate(album.eventDate)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{album.place}</span>
                          {album.beneficiariesCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {album.beneficiariesCount.toLocaleString()} reached
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-1.5 font-serif text-2xl font-semibold text-[#122334]">
                          {album.title}
                        </h3>
                      </div>

                      {!isViewOnly && onEditAlbum && (
                        <button
                          type="button"
                          onClick={() => onEditAlbum(album)}
                          className="no-print inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Edit Event</span>
                        </button>
                      )}
                    </div>
                    <p className="mt-2.5 text-[15px] leading-relaxed text-[#4B5E71] max-w-5xl">
                      {album.description}
                    </p>
                  </div>

                  {albumPhotos.length > 0 && (
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 print-photo-grid">
                      {albumPhotos.map((photo, pIdx) => (
                        <figure key={photo.id} className="print-avoid-break">
                          <div className="relative aspect-[4/3] w-full bg-[#E9F0F6] rounded-lg overflow-hidden border border-[#C9D8E6] print-photo-frame">
                            <ResilientPhoto
                              src={photo.localPreviewUrl || photo.imageUrl}
                              alt={photo.caption || album.title}
                              driveFileId={photo.driveFileId}
                              accessToken={accessToken}
                              fallbackTitle={photo.fileName}
                              className="absolute inset-0 w-full h-full object-cover object-center"
                            />
                          </div>
                          <figcaption className="mt-2 text-xs font-serif italic text-[#4B5E71] min-h-[2.25rem] line-clamp-2">
                            <span className="not-italic font-sans font-bold text-[#B45309]">
                              Fig. {idx + 1}.{pIdx + 1}
                            </span>{' '}
                            — {photo.caption || `${photo.place || album.place} (${photo.takenDate})`}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
