export interface CoverCropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export interface PdfPhotoSlot {
  x: number;
  y: number;
  width: number;
  height: number;
  captionY: number;
  rowTopY: number;
  rowTotalHeight: number;
}

/**
 * Computes exact source crop coordinates to fill a fixed-aspect target frame
 * cleanly (`object-fit: cover`, centered) without stretching or expanding the
 * frame dimensions regardless of the original photo's width/height ratio.
 */
export function computeCoverCropRect(
  srcWidth: number,
  srcHeight: number,
  targetWidth: number,
  targetHeight: number
): CoverCropRect {
  const safeSrcW = Number.isFinite(srcWidth) && srcWidth > 0 ? srcWidth : targetWidth;
  const safeSrcH = Number.isFinite(srcHeight) && srcHeight > 0 ? srcHeight : targetHeight;
  const safeTargetW = Number.isFinite(targetWidth) && targetWidth > 0 ? targetWidth : 1;
  const safeTargetH = Number.isFinite(targetHeight) && targetHeight > 0 ? targetHeight : 1;

  const srcRatio = safeSrcW / safeSrcH;
  const targetRatio = safeTargetW / safeTargetH;

  if (srcRatio > targetRatio) {
    // Image is wider than target frame -> crop left and right equally
    const sw = safeSrcH * targetRatio;
    const sx = (safeSrcW - sw) / 2;
    return { sx, sy: 0, sw, sh: safeSrcH };
  }

  // Image is taller than (or equal to) target frame -> crop top and bottom equally
  const sh = safeSrcW / targetRatio;
  const sy = (safeSrcH - sh) / 2;
  return { sx: 0, sy, sw: safeSrcW, sh };
}

/**
 * Computes deterministic 2-column or 3-column 4:3 grid slot coordinates so
 * photo positions and sizes remain identical regardless of original dimensions.
 */
export function computePdfPhotoGridRowGeometry(params: {
  margin: number;
  contentWidth: number;
  startY: number;
  columns?: 2 | 3;
  columnGap?: number;
  captionHeight?: number;
  rowGap?: number;
}): {
  columns: 2 | 3;
  colW: number;
  slotH: number;
  colGap: number;
  rowTotalHeight: number;
  slotsForRow: (rowStartY: number) => PdfPhotoSlot[];
} {
  const columns: 2 | 3 = params.columns === 3 ? 3 : 2;
  const colGap = params.columnGap ?? (columns === 3 ? 12 : 14);
  const captionHeight = params.captionHeight ?? 28;
  const rowGap = params.rowGap ?? 14;
  const colW = (params.contentWidth - colGap * (columns - 1)) / columns;
  const slotH = Math.round(colW * 0.75); // Exact 4:3 aspect ratio
  const rowTotalHeight = slotH + 10 + captionHeight + rowGap;

  return {
    columns,
    colW,
    slotH,
    colGap,
    rowTotalHeight,
    slotsForRow: (rowStartY: number) =>
      Array.from({ length: columns }, (_, colIdx) => ({
        x: params.margin + colIdx * (colW + colGap),
        y: rowStartY,
        width: colW,
        height: slotH,
        captionY: rowStartY + slotH + 13,
        rowTopY: rowStartY,
        rowTotalHeight,
      })),
  };
}
