import type { jsPDF } from 'jspdf';
import { fetchDriveImageObjectUrl } from '../services/drive';
import type { AlbumPhoto, AnnualSummaryStats, EventAlbum, NgoPage, NgoProject } from '../types';
import { computeCoverCropRect, computePdfPhotoGridRowGeometry } from './pdfLayout';
import {
  computeBudgetAndDonorSummary,
  computeScopedProjectTargetBreakdown,
  formatCurrencyUsd,
  formatEventDemographicsLabel,
  formatEventReachLabel,
  formatReadableDate,
  normalizeFollowUpStatus,
} from './reportLogic';

const SLOT_CANVAS_W = 960;
const SLOT_CANVAS_H = 720; // Exact 4:3 frame
const KHMER_REGEX = /[\u1780-\u17FF\u19E0-\u19FF]/;

function hasKhmerChars(text: string): boolean {
  return KHMER_REGEX.test(text);
}

interface TextStyleSpec {
  fontSize: number;
  lineHeight: number;
  fontWeight?: 'normal' | 'bold';
  fontStyle?: 'normal' | 'italic';
  fontFamily?: 'sans' | 'serif';
  colorRgb: [number, number, number];
}

function wrapCanvasTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split(/\r?\n/);
  const out: string[] = [];

  for (const para of paragraphs) {
    const tokens = para.trim().split(/(\s+)/).filter(Boolean);
    if (tokens.length === 0) {
      out.push('');
      continue;
    }
    let current = '';
    for (const token of tokens) {
      const candidate = current + token;
      if (ctx.measureText(candidate).width <= maxWidth || current.length === 0) {
        current = candidate;
      } else {
        out.push(current.trimEnd());
        current = token.trimStart();
      }
    }
    if (current.trim().length > 0) {
      out.push(current.trimEnd());
    }
  }
  return out.length > 0 ? out : [''];
}

function getCanvasFontString(spec: TextStyleSpec): string {
  const weight = spec.fontWeight === 'bold' ? '600' : '400';
  const italic = spec.fontStyle === 'italic' ? 'italic ' : '';
  const family =
    spec.fontFamily === 'serif'
      ? '"Fraunces", "KantumruyPro-Regular", "Kantumruy Pro", Georgia, serif'
      : '"Plus Jakarta Sans", "KantumruyPro-Regular", "Kantumruy Pro", sans-serif';
  return `${italic}${weight} ${spec.fontSize}px ${family}`;
}

function preparePdfTextLines(
  pdf: jsPDF,
  text: string,
  maxWidth: number,
  spec: TextStyleSpec
): { lines: string[]; usesKhmer: boolean } {
  if (!hasKhmerChars(text) || typeof document === 'undefined') {
    const pdfFamily = spec.fontFamily === 'serif' ? 'times' : 'helvetica';
    const pdfStyle =
      spec.fontWeight === 'bold' && spec.fontStyle === 'italic'
        ? 'bolditalic'
        : spec.fontWeight === 'bold'
          ? 'bold'
          : spec.fontStyle === 'italic'
            ? 'italic'
            : 'normal';
    pdf.setFont(pdfFamily, pdfStyle);
    pdf.setFontSize(spec.fontSize);
    return {
      lines: pdf.splitTextToSize(text, maxWidth) as string[],
      usesKhmer: false,
    };
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { lines: [text], usesKhmer: false };
  }
  ctx.font = getCanvasFontString(spec);
  return {
    lines: wrapCanvasTextLines(ctx, text, maxWidth),
    usesKhmer: true,
  };
}

function drawPdfTextLines(
  pdf: jsPDF,
  lines: string[],
  x: number,
  y: number,
  maxWidth: number,
  spec: TextStyleSpec,
  usesKhmer: boolean
): void {
  if (!usesKhmer || typeof document === 'undefined') {
    const pdfFamily = spec.fontFamily === 'serif' ? 'times' : 'helvetica';
    const pdfStyle =
      spec.fontWeight === 'bold' && spec.fontStyle === 'italic'
        ? 'bolditalic'
        : spec.fontWeight === 'bold'
          ? 'bold'
          : spec.fontStyle === 'italic'
            ? 'italic'
            : 'normal';
    pdf.setFont(pdfFamily, pdfStyle);
    pdf.setFontSize(spec.fontSize);
    pdf.setTextColor(spec.colorRgb[0], spec.colorRgb[1], spec.colorRgb[2]);
    pdf.text(lines, x, y);
    return;
  }

  const scale = 3;
  const padTop = Math.ceil(spec.fontSize * 0.35);
  const blockHeight = Math.max(
    spec.lineHeight,
    lines.length * spec.lineHeight + padTop
  );
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(maxWidth * scale));
  canvas.height = Math.max(1, Math.ceil(blockHeight * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);
  ctx.clearRect(0, 0, maxWidth, blockHeight);
  ctx.font = getCanvasFontString(spec);
  ctx.fillStyle = `rgb(${spec.colorRgb[0]}, ${spec.colorRgb[1]}, ${spec.colorRgb[2]})`;
  ctx.textBaseline = 'alphabetic';

  lines.forEach((line, idx) => {
    ctx.fillText(line, 0, spec.fontSize + idx * spec.lineHeight);
  });

  const dataUrl = canvas.toDataURL('image/png');
  pdf.addImage(dataUrl, 'PNG', x, y - spec.fontSize, maxWidth, blockHeight, undefined, 'FAST');
}

function drawCroppedToCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number
): string | null {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, targetW, targetH);

    const srcW = img.naturalWidth || targetW;
    const srcH = img.naturalHeight || targetH;
    const { sx, sy, sw, sh } = computeCoverCropRect(srcW, srcH, targetW, targetH);

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    return null;
  }
}

function loadRawImage(src: string, useAnonymousCors: boolean): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (useAnonymousCors) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadImageIntoFixedSlotDataUrl(params: {
  src: string;
  driveFileId?: string;
  accessToken?: string | null;
  targetW: number;
  targetH: number;
}): Promise<string | null> {
  const { src, driveFileId, accessToken, targetW, targetH } = params;
  if (!src && !(driveFileId && accessToken)) return null;

  if (src) {
    const isBlobOrData = src.startsWith('blob:') || src.startsWith('data:');
    const directImg = await loadRawImage(src, !isBlobOrData);
    if (directImg) {
      const cropped = drawCroppedToCanvas(directImg, targetW, targetH);
      if (cropped) return cropped;
    }
  }

  // Fallback for private Google Drive images that block cross-origin canvas reads
  if (driveFileId && accessToken) {
    const objectUrl = await fetchDriveImageObjectUrl(accessToken, driveFileId);
    if (objectUrl) {
      try {
        const driveImg = await loadRawImage(objectUrl, false);
        if (driveImg) {
          return drawCroppedToCanvas(driveImg, targetW, targetH);
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }
  }

  return null;
}

export async function exportAnnualSummaryPdf(params: {
  page: NgoPage;
  projects?: NgoProject[];
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  stats: AnnualSummaryStats;
  yearLabel: string;
  programLabel?: string;
  accessToken?: string | null;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const {
    page,
    projects = [],
    albums,
    photos,
    stats,
    yearLabel,
    programLabel = 'all',
    accessToken,
  } = params;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const bottomMargin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - bottomMargin) {
      pdf.addPage();
      y = 52;
    }
  };

  // Masthead (with optional square-cropped logo badge)
  let headerTextX = margin;
  if (page.logoUrl) {
    const logoDataUrl = await loadImageIntoFixedSlotDataUrl({
      src: page.logoUrl,
      accessToken,
      targetW: 240,
      targetH: 240,
    });
    if (logoDataUrl) {
      pdf.addImage(logoDataUrl, 'JPEG', margin, y - 8, 36, 36, undefined, 'FAST');
      pdf.setDrawColor(203, 213, 225);
      pdf.rect(margin, y - 8, 36, 36, 'S');
      headerTextX = margin + 46;
    }
  }

  const kickerSpec: TextStyleSpec = {
    fontSize: 9,
    lineHeight: 13,
    fontWeight: 'bold',
    fontFamily: 'sans',
    colorRgb: [180, 83, 9],
  };
  const kickerPrep = preparePdfTextLines(
    pdf,
    `${page.name.toUpperCase()}  ·  ANNUAL FIELD ACTIVITY & PHOTO REPORT`,
    contentWidth - (headerTextX - margin),
    kickerSpec
  );
  drawPdfTextLines(
    pdf,
    kickerPrep.lines,
    headerTextX,
    y,
    contentWidth - (headerTextX - margin),
    kickerSpec,
    kickerPrep.usesKhmer
  );
  y += kickerPrep.lines.length * 13 + 9;

  pdf.setFont('times', 'bold');
  pdf.setFontSize(22);
  pdf.setTextColor(18, 35, 52);
  const titleText = `${yearLabel === 'all' ? 'Cumulative' : yearLabel} Field Activity Summary`;
  pdf.text(titleText, headerTextX, y);
  y += 18;

  const metaSpec: TextStyleSpec = {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: 'normal',
    fontFamily: 'sans',
    colorRgb: [75, 94, 113],
  };
  const scopeDetail = programLabel !== 'all' ? `${programLabel}  ·  ` : '';
  const metaLine = `${page.headquarters || 'Field Operations'}  ·  ${scopeDetail}Generated ${new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })}`;
  const metaPrep = preparePdfTextLines(pdf, metaLine, contentWidth, metaSpec);
  drawPdfTextLines(pdf, metaPrep.lines, margin, y, contentWidth, metaSpec, metaPrep.usesKhmer);
  y += metaPrep.lines.length * 14;

  pdf.setDrawColor(22, 58, 89);
  pdf.setLineWidth(1.2);
  pdf.line(margin, y, pageWidth - margin, y);
  pdf.setLineWidth(0.5);
  y += 18;

  // Mission
  if (page.mission.trim()) {
    const missionSpec: TextStyleSpec = {
      fontSize: 10,
      lineHeight: 14,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [18, 35, 52],
    };
    const missionPrep = preparePdfTextLines(pdf, page.mission, contentWidth, missionSpec);
    drawPdfTextLines(
      pdf,
      missionPrep.lines,
      margin,
      y,
      contentWidth,
      missionSpec,
      missionPrep.usesKhmer
    );
    y += missionPrep.lines.length * 14 + 14;
  }

  // Executive Metrics Grid
  ensureSpace(70);
  const boxWidth = (contentWidth - 24) / 4;
  const metrics = [
    { label: 'FIELD EVENTS', value: String(stats.totalEvents), accent: false },
    { label: 'ARCHIVED PHOTOS', value: String(stats.totalPhotos), accent: false },
    { label: 'LOCATIONS', value: String(stats.uniquePlacesCount), accent: false },
    { label: 'PEOPLE REACHED', value: stats.totalBeneficiaries.toLocaleString(), accent: true },
  ];

  metrics.forEach((m, idx) => {
    const x = margin + idx * (boxWidth + 8);
    if (m.accent) {
      pdf.setFillColor(254, 244, 230);
      pdf.setDrawColor(244, 207, 163);
    } else {
      pdf.setFillColor(233, 240, 246);
      pdf.setDrawColor(201, 216, 230);
    }
    pdf.roundedRect(x, y, boxWidth, 50, 4, 4, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    if (m.accent) {
      pdf.setTextColor(142, 61, 5);
    } else {
      pdf.setTextColor(22, 58, 89);
    }
    pdf.text(m.label, x + 10, y + 17);
    pdf.setFont('times', 'bold');
    pdf.setFontSize(16);
    pdf.setTextColor(18, 35, 52);
    pdf.text(m.value, x + 10, y + 38);
  });
  y += 66;

  if (stats.totalReturningParticipants > 0) {
    const retSpec: TextStyleSpec = {
      fontSize: 9,
      lineHeight: 13,
      fontWeight: 'bold',
      fontFamily: 'sans',
      colorRgb: [142, 61, 5],
    };
    const retLine = `Unique Reached: ${stats.totalBeneficiaries.toLocaleString()}  ·  Returning Participants: +${stats.totalReturningParticipants.toLocaleString()}  ·  Total Attendance: ${stats.totalAttendance.toLocaleString()}`;
    const retPrep = preparePdfTextLines(pdf, retLine, contentWidth, retSpec);
    ensureSpace(retPrep.lines.length * 13 + 8);
    drawPdfTextLines(pdf, retPrep.lines, margin, y, contentWidth, retSpec, retPrep.usesKhmer);
    y += retPrep.lines.length * 13 + 8;
  }

  if (stats.totalEvents > 0) {
    const outcomeSummarySpec: TextStyleSpec = {
      fontSize: 9,
      lineHeight: 13,
      fontWeight: 'bold',
      fontFamily: 'sans',
      colorRgb: [22, 101, 52],
    };
    const {
      provenResultsCount,
      provenResultsRatePct,
      provenResultsBeneficiaries,
      earlyChangeCount,
      activityOnlyCount,
    } = stats.outcomeSummary;
    const outcomeSummaryLine = `Activities vs. Proven Results: ${provenResultsCount}/${stats.totalEvents} events verified/sustained (${provenResultsRatePct}%, ${provenResultsBeneficiaries.toLocaleString()} reached)  ·  ${earlyChangeCount} early change seen  ·  ${activityOnlyCount} initial activity only`;
    const outcomePrep = preparePdfTextLines(pdf, outcomeSummaryLine, contentWidth, outcomeSummarySpec);
    ensureSpace(outcomePrep.lines.length * 13 + 8);
    drawPdfTextLines(
      pdf,
      outcomePrep.lines,
      margin,
      y,
      contentWidth,
      outcomeSummarySpec,
      outcomePrep.usesKhmer
    );
    y += outcomePrep.lines.length * 13 + 8;
  }

  if (stats.demographics.eventsWithBreakdown > 0) {
    const demoSpec: TextStyleSpec = {
      fontSize: 9,
      lineHeight: 13,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [51, 65, 85],
    };
    const d = stats.demographics;
    const demoLine = `Reach Disaggregation (${d.eventsWithBreakdown}/${stats.totalEvents} events): Female ${d.femaleCount.toLocaleString()}  ·  Male ${d.maleCount.toLocaleString()}  ·  Children ${d.childrenCount.toLocaleString()}  ·  Youth ${d.youthCount.toLocaleString()}  ·  PwD ${d.pwdCount.toLocaleString()}`;
    const demoPrep = preparePdfTextLines(pdf, demoLine, contentWidth, demoSpec);
    ensureSpace(demoPrep.lines.length * 13 + 8);
    drawPdfTextLines(pdf, demoPrep.lines, margin, y, contentWidth, demoSpec, demoPrep.usesKhmer);
    y += demoPrep.lines.length * 13 + 8;
  }

  const budgetSummary = computeBudgetAndDonorSummary(projects, albums, programLabel);
  if (
    budgetSummary.totalPlannedBudgetUsd > 0 ||
    budgetSummary.totalSecuredFundingUsd > 0 ||
    budgetSummary.totalSpentUsd > 0
  ) {
    const budgetSpec: TextStyleSpec = {
      fontSize: 9,
      lineHeight: 13,
      fontWeight: 'bold',
      fontFamily: 'sans',
      colorRgb: budgetSummary.totalFundingGapUsd > 0 ? [142, 61, 5] : [22, 101, 52],
    };
    const gapPart =
      budgetSummary.totalFundingGapUsd > 0
        ? `  ·  Funding Gap: ${formatCurrencyUsd(budgetSummary.totalFundingGapUsd)}`
        : '';
    const budgetLine = `Budget & Donor Summary: Planned ${formatCurrencyUsd(budgetSummary.totalPlannedBudgetUsd)}  ·  Secured ${formatCurrencyUsd(budgetSummary.totalSecuredFundingUsd)}  ·  Field Spend ${formatCurrencyUsd(budgetSummary.totalSpentUsd)}${gapPart}`;
    const budgetPrep = preparePdfTextLines(pdf, budgetLine, contentWidth, budgetSpec);
    ensureSpace(budgetPrep.lines.length * 13 + 8);
    drawPdfTextLines(pdf, budgetPrep.lines, margin, y, contentWidth, budgetSpec, budgetPrep.usesKhmer);
    y += budgetPrep.lines.length * 13 + 8;
  }

  const { rows: targetedRows } = computeScopedProjectTargetBreakdown(
    projects,
    albums,
    photos,
    yearLabel,
    programLabel
  );
  const targetedProjects = targetedRows.filter((p) => p.targetBeneficiaries > 0);
  if (targetedProjects.length > 0) {
    const progSummarySpec: TextStyleSpec = {
      fontSize: 9,
      lineHeight: 13,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [22, 58, 89],
    };
    const progressLine =
      'Project Target Progress: ' +
      targetedProjects
        .map(
          (p) =>
            `${p.projectName} ${p.actualBeneficiaries.toLocaleString()}/${p.targetBeneficiaries.toLocaleString()} (${p.progressPct}%)`
        )
        .join('  ·  ');
    const progPrep = preparePdfTextLines(pdf, progressLine, contentWidth, progSummarySpec);
    ensureSpace(progPrep.lines.length * 13 + 12);
    drawPdfTextLines(
      pdf,
      progPrep.lines,
      margin,
      y,
      contentWidth,
      progSummarySpec,
      progPrep.usesKhmer
    );
    y += progPrep.lines.length * 13 + 12;
  }

  const gridGeom = computePdfPhotoGridRowGeometry({
    margin,
    contentWidth,
    startY: y,
    columnGap: 14,
    captionHeight: 28,
    rowGap: 14,
  });

  // Chronological Event Chapters
  for (let i = 0; i < albums.length; i += 1) {
    const album = albums[i];
    const albumPhotos = photos.filter((p) => p.albumId === album.id);

    const albumTitleSpec: TextStyleSpec = {
      fontSize: 15,
      lineHeight: 19,
      fontWeight: 'bold',
      fontFamily: 'serif',
      colorRgb: [15, 23, 42],
    };
    const titlePrep = preparePdfTextLines(pdf, album.title, contentWidth, albumTitleSpec);

    const albumDescSpec: TextStyleSpec = {
      fontSize: 10,
      lineHeight: 15,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [30, 41, 59],
    };
    const descPrep = preparePdfTextLines(pdf, album.description, contentWidth, albumDescSpec);

    const headerHeight = 18 + 16 + titlePrep.lines.length * 19 + 16 + descPrep.lines.length * 15 + 12;
    const keepWithFirstRowHeight =
      headerHeight + (albumPhotos.length > 0 ? gridGeom.rowTotalHeight : 0);

    // Keep chapter header glued to at least its first photo row if it fits on a fresh page
    if (keepWithFirstRowHeight <= pageHeight - bottomMargin - 52) {
      ensureSpace(keepWithFirstRowHeight);
    } else {
      ensureSpace(headerHeight);
    }

    pdf.setDrawColor(226, 232, 240);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 18;

    const progSpec: TextStyleSpec = {
      fontSize: 8.5,
      lineHeight: 12,
      fontWeight: 'bold',
      fontFamily: 'sans',
      colorRgb: [180, 83, 9],
    };
    const progText = `EVENT ${String(i + 1).padStart(2, '0')}  ·  ${album.program.toUpperCase()}`;
    const progPrep = preparePdfTextLines(pdf, progText, contentWidth, progSpec);
    drawPdfTextLines(pdf, progPrep.lines, margin, y, contentWidth, progSpec, progPrep.usesKhmer);
    y += progPrep.lines.length * 12 + 4;

    drawPdfTextLines(
      pdf,
      titlePrep.lines,
      margin,
      y,
      contentWidth,
      albumTitleSpec,
      titlePrep.usesKhmer
    );
    y += titlePrep.lines.length * 19;

    const albumMetaSpec: TextStyleSpec = {
      fontSize: 9.5,
      lineHeight: 14,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [71, 85, 105],
    };
    const reachLabel = formatEventReachLabel(album) || '0 reached';
    const followUpLabel = normalizeFollowUpStatus(album.followUpStatus);
    const demoLabel = formatEventDemographicsLabel(album);
    const spendLabel =
      (album.amountSpentUsd ?? 0) > 0
        ? `Spent ${formatCurrencyUsd(album.amountSpentUsd ?? 0)}`
        : '';
    const albumMetaText = [
      formatReadableDate(album.eventDate),
      album.place,
      reachLabel,
      demoLabel,
      spendLabel,
      followUpLabel,
    ]
      .filter(Boolean)
      .join('  ·  ');
    const albumMetaPrep = preparePdfTextLines(pdf, albumMetaText, contentWidth, albumMetaSpec);
    drawPdfTextLines(
      pdf,
      albumMetaPrep.lines,
      margin,
      y,
      contentWidth,
      albumMetaSpec,
      albumMetaPrep.usesKhmer
    );
    y += albumMetaPrep.lines.length * 14 + 2;

    drawPdfTextLines(
      pdf,
      descPrep.lines,
      margin,
      y,
      contentWidth,
      albumDescSpec,
      descPrep.usesKhmer
    );
    y += descPrep.lines.length * 15 + 8;

    const cleanOutcome = (album.outcomeObserved ?? '').trim();
    if (cleanOutcome) {
      const outcomeSpec: TextStyleSpec = {
        fontSize: 9.5,
        lineHeight: 14,
        fontWeight: 'bold',
        fontFamily: 'sans',
        colorRgb: [22, 101, 52],
      };
      const outcomePrep = preparePdfTextLines(
        pdf,
        `Outcome / Change Observed (${followUpLabel}): ${cleanOutcome}`,
        contentWidth,
        outcomeSpec
      );
      ensureSpace(outcomePrep.lines.length * 14 + 8);
      drawPdfTextLines(
        pdf,
        outcomePrep.lines,
        margin,
        y,
        contentWidth,
        outcomeSpec,
        outcomePrep.usesKhmer
      );
      y += outcomePrep.lines.length * 14 + 8;
    }
    y += 4;

    // Render ALL photos in deterministic 2-column 4:3 grid with fixed frame & crop
    if (albumPhotos.length > 0) {
      for (let pIdx = 0; pIdx < albumPhotos.length; pIdx += 2) {
        const pair = albumPhotos.slice(pIdx, pIdx + 2);
        ensureSpace(gridGeom.rowTotalHeight);
        const rowSlots = gridGeom.slotsForRow(y);

        for (let col = 0; col < pair.length; col += 1) {
          const photo = pair[col];
          const slot = rowSlots[col];
          const src = photo.localPreviewUrl || photo.imageUrl;
          const croppedDataUrl = await loadImageIntoFixedSlotDataUrl({
            src,
            driveFileId: photo.driveFileId,
            accessToken,
            targetW: SLOT_CANVAS_W,
            targetH: SLOT_CANVAS_H,
          });

          if (croppedDataUrl) {
            pdf.addImage(
              croppedDataUrl,
              'JPEG',
              slot.x,
              slot.y,
              slot.width,
              slot.height,
              undefined,
              'FAST'
            );
            pdf.setDrawColor(226, 232, 240);
            pdf.rect(slot.x, slot.y, slot.width, slot.height, 'S');
          } else {
            pdf.setFillColor(241, 245, 249);
            pdf.setDrawColor(203, 213, 225);
            pdf.rect(slot.x, slot.y, slot.width, slot.height, 'FD');
            pdf.setFont('helvetica', 'normal');
            pdf.setFontSize(8.5);
            pdf.setTextColor(100, 116, 139);
            pdf.text(photo.fileName.slice(0, 34), slot.x + 10, slot.y + slot.height / 2);
          }

          const figPrefix = `Fig. ${i + 1}.${pIdx + col + 1} — `;
          const rawCaption =
            photo.caption || `${photo.place || album.place} (${photo.takenDate})`;
          const capSpec: TextStyleSpec = {
            fontSize: 8.5,
            lineHeight: 11.5,
            fontWeight: 'normal',
            fontStyle: 'italic',
            fontFamily: 'serif',
            colorRgb: [71, 85, 105],
          };
          const capPrep = preparePdfTextLines(pdf, `${figPrefix}${rawCaption}`, slot.width, capSpec);
          const capLines =
            capPrep.lines.length > 2
              ? [capPrep.lines[0], `${capPrep.lines[1].slice(0, -1).trimEnd()}…`]
              : capPrep.lines;
          drawPdfTextLines(pdf, capLines, slot.x, slot.captionY, slot.width, capSpec, capPrep.usesKhmer);
        }
        y += gridGeom.rowTotalHeight;
      }
    }
  }

  const slug = page.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  pdf.save(`${slug || 'ngo'}-annual-summary-${yearLabel}.pdf`);
}

export async function exportSingleAlbumPdf(params: {
  page: NgoPage;
  album: EventAlbum;
  albumPhotos: AlbumPhoto[];
  dateRangeLabel: string;
  columns?: 2 | 3;
  accessToken?: string | null;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { page, album, albumPhotos, dateRangeLabel, columns = 2, accessToken } = params;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const bottomMargin = 48;
  const contentWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - bottomMargin) {
      pdf.addPage();
      y = 52;
    }
  };

  let headerTextX = margin;
  if (page.logoUrl) {
    const logoDataUrl = await loadImageIntoFixedSlotDataUrl({
      src: page.logoUrl,
      accessToken,
      targetW: 240,
      targetH: 240,
    });
    if (logoDataUrl) {
      pdf.addImage(logoDataUrl, 'JPEG', margin, y - 8, 36, 36, undefined, 'FAST');
      pdf.setDrawColor(203, 213, 225);
      pdf.rect(margin, y - 8, 36, 36, 'S');
      headerTextX = margin + 46;
    }
  }

  const singleKickerSpec: TextStyleSpec = {
    fontSize: 9,
    lineHeight: 13,
    fontWeight: 'bold',
    fontFamily: 'sans',
    colorRgb: [180, 83, 9],
  };
  const singleKickerPrep = preparePdfTextLines(
    pdf,
    `${page.name.toUpperCase()}  ·  EVENT FIELD REPORT  ·  ${album.program.toUpperCase()}`,
    contentWidth - (headerTextX - margin),
    singleKickerSpec
  );
  drawPdfTextLines(
    pdf,
    singleKickerPrep.lines,
    headerTextX,
    y,
    contentWidth - (headerTextX - margin),
    singleKickerSpec,
    singleKickerPrep.usesKhmer
  );
  y += singleKickerPrep.lines.length * 13 + 9;

  const singleTitleSpec: TextStyleSpec = {
    fontSize: 20,
    lineHeight: 24,
    fontWeight: 'bold',
    fontFamily: 'serif',
    colorRgb: [18, 35, 52],
  };
  const singleTitlePrep = preparePdfTextLines(
    pdf,
    album.title,
    contentWidth - (headerTextX - margin),
    singleTitleSpec
  );
  drawPdfTextLines(
    pdf,
    singleTitlePrep.lines,
    headerTextX,
    y,
    contentWidth - (headerTextX - margin),
    singleTitleSpec,
    singleTitlePrep.usesKhmer
  );
  y += singleTitlePrep.lines.length * 24 + 4;

  const singleMetaSpec: TextStyleSpec = {
    fontSize: 10,
    lineHeight: 14,
    fontWeight: 'normal',
    fontFamily: 'sans',
    colorRgb: [75, 94, 113],
  };
  const singleReachLabel = formatEventReachLabel(album) || '0 reached';
  const singleFollowUpStatus = normalizeFollowUpStatus(album.followUpStatus);
  const singleMetaText = `${dateRangeLabel}  ·  ${album.place}  ·  ${singleReachLabel}  ·  ${albumPhotos.length} photos  ·  ${singleFollowUpStatus}`;
  const singleMetaPrep = preparePdfTextLines(pdf, singleMetaText, contentWidth, singleMetaSpec);
  drawPdfTextLines(
    pdf,
    singleMetaPrep.lines,
    margin,
    y,
    contentWidth,
    singleMetaSpec,
    singleMetaPrep.usesKhmer
  );
  y += singleMetaPrep.lines.length * 14;

  const singleDemoLabel = formatEventDemographicsLabel(album);
  const singleSpendText =
    (album.amountSpentUsd ?? 0) > 0
      ? `Field Spend: ${formatCurrencyUsd(album.amountSpentUsd ?? 0)}${album.donorSource?.trim() ? ` (${album.donorSource.trim()})` : ''}`
      : album.donorSource?.trim()
        ? `Donor / Grant: ${album.donorSource.trim()}`
        : '';
  const extraDetailLine = [singleDemoLabel ? `Disaggregation: ${singleDemoLabel}` : '', singleSpendText]
    .filter(Boolean)
    .join('  ·  ');
  if (extraDetailLine) {
    const extraSpec: TextStyleSpec = {
      fontSize: 9,
      lineHeight: 13,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [51, 65, 85],
    };
    const extraPrep = preparePdfTextLines(pdf, extraDetailLine, contentWidth, extraSpec);
    drawPdfTextLines(pdf, extraPrep.lines, margin, y, contentWidth, extraSpec, extraPrep.usesKhmer);
    y += extraPrep.lines.length * 13 + 2;
  }

  pdf.setDrawColor(22, 58, 89);
  pdf.setLineWidth(1.2);
  pdf.line(margin, y, pageWidth - margin, y);
  pdf.setLineWidth(0.5);
  y += 18;

  if (album.description.trim()) {
    const singleDescSpec: TextStyleSpec = {
      fontSize: 10.5,
      lineHeight: 15,
      fontWeight: 'normal',
      fontFamily: 'sans',
      colorRgb: [30, 41, 59],
    };
    const singleDescPrep = preparePdfTextLines(pdf, album.description, contentWidth, singleDescSpec);
    drawPdfTextLines(
      pdf,
      singleDescPrep.lines,
      margin,
      y,
      contentWidth,
      singleDescSpec,
      singleDescPrep.usesKhmer
    );
    y += singleDescPrep.lines.length * 15 + 12;
  }

  const singleOutcome = (album.outcomeObserved ?? '').trim();
  if (singleOutcome || singleFollowUpStatus !== 'Activity Completed') {
    const singleOutcomeSpec: TextStyleSpec = {
      fontSize: 10,
      lineHeight: 14.5,
      fontWeight: 'bold',
      fontFamily: 'sans',
      colorRgb: [22, 101, 52],
    };
    const singleOutcomeText = singleOutcome
      ? `Outcome / Change Observed (${singleFollowUpStatus}): ${singleOutcome}`
      : `Follow-Up Status: ${singleFollowUpStatus} — awaiting outcome observation note.`;
    const singleOutcomePrep = preparePdfTextLines(
      pdf,
      singleOutcomeText,
      contentWidth,
      singleOutcomeSpec
    );
    ensureSpace(singleOutcomePrep.lines.length * 14.5 + 12);
    drawPdfTextLines(
      pdf,
      singleOutcomePrep.lines,
      margin,
      y,
      contentWidth,
      singleOutcomeSpec,
      singleOutcomePrep.usesKhmer
    );
    y += singleOutcomePrep.lines.length * 14.5 + 12;
  }

  const colCount: 2 | 3 = columns === 3 ? 3 : 2;
  const gridGeom = computePdfPhotoGridRowGeometry({
    margin,
    contentWidth,
    startY: y,
    columns: colCount,
    columnGap: colCount === 3 ? 12 : 14,
    captionHeight: 28,
    rowGap: 14,
  });

  for (let pIdx = 0; pIdx < albumPhotos.length; pIdx += colCount) {
    const rowPhotos = albumPhotos.slice(pIdx, pIdx + colCount);
    ensureSpace(gridGeom.rowTotalHeight);
    const rowSlots = gridGeom.slotsForRow(y);

    for (let col = 0; col < rowPhotos.length; col += 1) {
      const photo = rowPhotos[col];
      const slot = rowSlots[col];
      const src = photo.localPreviewUrl || photo.imageUrl;
      const croppedDataUrl = await loadImageIntoFixedSlotDataUrl({
        src,
        driveFileId: photo.driveFileId,
        accessToken,
        targetW: SLOT_CANVAS_W,
        targetH: SLOT_CANVAS_H,
      });

      if (croppedDataUrl) {
        pdf.addImage(
          croppedDataUrl,
          'JPEG',
          slot.x,
          slot.y,
          slot.width,
          slot.height,
          undefined,
          'FAST'
        );
        pdf.setDrawColor(226, 232, 240);
        pdf.rect(slot.x, slot.y, slot.width, slot.height, 'S');
      } else {
        pdf.setFillColor(241, 245, 249);
        pdf.setDrawColor(203, 213, 225);
        pdf.rect(slot.x, slot.y, slot.width, slot.height, 'FD');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8.5);
        pdf.setTextColor(100, 116, 139);
        pdf.text(photo.fileName.slice(0, 28), slot.x + 8, slot.y + slot.height / 2);
      }

      const figPrefix = `Fig. ${String(pIdx + col + 1).padStart(2, '0')} — `;
      const rawCaption =
        photo.caption || `${photo.place || album.place} (${photo.takenDate})`;
      const capSpec: TextStyleSpec = {
        fontSize: 8.5,
        lineHeight: 11.5,
        fontWeight: 'normal',
        fontStyle: 'italic',
        fontFamily: 'serif',
        colorRgb: [71, 85, 105],
      };
      const capPrep = preparePdfTextLines(pdf, `${figPrefix}${rawCaption}`, slot.width, capSpec);
      const capLines =
        capPrep.lines.length > 2
          ? [capPrep.lines[0], `${capPrep.lines[1].slice(0, -1).trimEnd()}…`]
          : capPrep.lines;
      drawPdfTextLines(pdf, capLines, slot.x, slot.captionY, slot.width, capSpec, capPrep.usesKhmer);
    }
    y += gridGeom.rowTotalHeight;
  }

  const slug = album.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  pdf.save(`${slug || 'event'}-report-${album.eventDate}.pdf`);
}
