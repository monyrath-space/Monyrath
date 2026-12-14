import { jsPDF } from 'jspdf';
import { fetchDriveImageObjectUrl } from '../services/drive';
import type { AlbumPhoto, AnnualSummaryStats, EventAlbum, NgoPage } from '../types';
import { computeCoverCropRect, computePdfPhotoGridRowGeometry } from './pdfLayout';
import { formatReadableDate } from './reportLogic';

const SLOT_CANVAS_W = 960;
const SLOT_CANVAS_H = 720; // Exact 4:3 frame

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
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  stats: AnnualSummaryStats;
  yearLabel: string;
  accessToken?: string | null;
}): Promise<void> {
  const { page, albums, photos, stats, yearLabel, accessToken } = params;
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

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(180, 83, 9);
  pdf.text(
    `${page.name.toUpperCase()}  ·  ANNUAL FIELD ACTIVITY & PHOTO REPORT`,
    headerTextX,
    y
  );
  y += 22;

  pdf.setFont('times', 'bold');
  pdf.setFontSize(22);
  pdf.setTextColor(18, 35, 52);
  const titleText = `${yearLabel === 'all' ? 'Cumulative' : yearLabel} Field Activity Summary`;
  pdf.text(titleText, headerTextX, y);
  y += 18;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(75, 94, 113);
  const metaLine = `${page.headquarters || 'Field Operations'}  ·  Generated ${new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })}`;
  pdf.text(metaLine, margin, y);
  y += 14;

  pdf.setDrawColor(22, 58, 89);
  pdf.setLineWidth(1.2);
  pdf.line(margin, y, pageWidth - margin, y);
  pdf.setLineWidth(0.5);
  y += 18;

  // Mission
  if (page.mission.trim()) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(18, 35, 52);
    const missionLines = pdf.splitTextToSize(page.mission, contentWidth) as string[];
    pdf.text(missionLines, margin, y);
    y += missionLines.length * 14 + 14;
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
  y += 72;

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

    pdf.setFont('times', 'bold');
    pdf.setFontSize(15);
    const titleLines = pdf.splitTextToSize(album.title, contentWidth) as string[];

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    const descLines = pdf.splitTextToSize(album.description, contentWidth) as string[];

    const headerHeight = 18 + 16 + titleLines.length * 18 + 16 + descLines.length * 14 + 12;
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

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(180, 83, 9);
    pdf.text(
      `EVENT ${String(i + 1).padStart(2, '0')}  ·  ${album.program.toUpperCase()}`,
      margin,
      y
    );
    y += 16;

    pdf.setFont('times', 'bold');
    pdf.setFontSize(15);
    pdf.setTextColor(15, 23, 42);
    pdf.text(titleLines, margin, y);
    y += titleLines.length * 18;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      `${formatReadableDate(album.eventDate)}  ·  ${album.place}  ·  ${album.beneficiariesCount.toLocaleString()} people reached`,
      margin,
      y
    );
    y += 16;

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(30, 41, 59);
    pdf.text(descLines, margin, y);
    y += descLines.length * 14 + 12;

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

          pdf.setFont('times', 'italic');
          pdf.setFontSize(8.5);
          pdf.setTextColor(71, 85, 105);
          const figPrefix = `Fig. ${i + 1}.${pIdx + col + 1} — `;
          const rawCaption =
            photo.caption || `${photo.place || album.place} (${photo.takenDate})`;
          const allCapLines = pdf.splitTextToSize(`${figPrefix}${rawCaption}`, slot.width) as string[];
          const capLines =
            allCapLines.length > 2
              ? [allCapLines[0], `${allCapLines[1].slice(0, -1).trimEnd()}…`]
              : allCapLines;
          pdf.text(capLines, slot.x, slot.captionY);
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
  const { page, album, albumPhotos, dateRangeLabel, columns = 2, accessToken } = params;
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

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(180, 83, 9);
  pdf.text(
    `${page.name.toUpperCase()}  ·  EVENT FIELD REPORT  ·  ${album.program.toUpperCase()}`,
    headerTextX,
    y
  );
  y += 22;

  pdf.setFont('times', 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(18, 35, 52);
  const titleLines = pdf.splitTextToSize(album.title, contentWidth - (headerTextX - margin)) as string[];
  pdf.text(titleLines, headerTextX, y);
  y += titleLines.length * 22 + 4;

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(10);
  pdf.setTextColor(75, 94, 113);
  pdf.text(
    `${dateRangeLabel}  ·  ${album.place}  ·  ${album.beneficiariesCount.toLocaleString()} people reached  ·  ${albumPhotos.length} photos`,
    margin,
    y
  );
  y += 14;

  pdf.setDrawColor(22, 58, 89);
  pdf.setLineWidth(1.2);
  pdf.line(margin, y, pageWidth - margin, y);
  pdf.setLineWidth(0.5);
  y += 18;

  if (album.description.trim()) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(30, 41, 59);
    const descLines = pdf.splitTextToSize(album.description, contentWidth) as string[];
    pdf.text(descLines, margin, y);
    y += descLines.length * 14.5 + 16;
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

      pdf.setFont('times', 'italic');
      pdf.setFontSize(8.5);
      pdf.setTextColor(71, 85, 105);
      const figPrefix = `Fig. ${String(pIdx + col + 1).padStart(2, '0')} — `;
      const rawCaption =
        photo.caption || `${photo.place || album.place} (${photo.takenDate})`;
      const allCapLines = pdf.splitTextToSize(`${figPrefix}${rawCaption}`, slot.width) as string[];
      const capLines =
        allCapLines.length > 2
          ? [allCapLines[0], `${allCapLines[1].slice(0, -1).trimEnd()}…`]
          : allCapLines;
      pdf.text(capLines, slot.x, slot.captionY);
    }
    y += gridGeom.rowTotalHeight;
  }

  const slug = album.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  pdf.save(`${slug || 'event'}-report-${album.eventDate}.pdf`);
}
