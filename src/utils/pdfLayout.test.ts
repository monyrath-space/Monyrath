import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCoverCropRect, computePdfPhotoGridRowGeometry } from './pdfLayout';

test('computeCoverCropRect preserves 4:3 target proportions without distortion across mixed dimensions', () => {
  // Wide 16:9 image (1920x1080) cropped into 4:3 (960x720) -> trims sides equally
  const wide = computeCoverCropRect(1920, 1080, 960, 720);
  assert.equal(Math.round(wide.sw / wide.sh * 100), 133);
  assert.equal(wide.sy, 0);
  assert.equal(wide.sh, 1080);
  assert.ok(Math.abs(wide.sx - (1920 - wide.sw) / 2) < 0.001);

  // Tall portrait image (900x1600) cropped into 4:3 (960x720) -> trims top & bottom equally
  const portrait = computeCoverCropRect(900, 1600, 960, 720);
  assert.equal(Math.round(portrait.sw / portrait.sh * 100), 133);
  assert.equal(portrait.sx, 0);
  assert.equal(portrait.sw, 900);
  assert.ok(Math.abs(portrait.sy - (1600 - portrait.sh) / 2) < 0.001);

  // Square image (1000x1000) cropped into 4:3 -> keeps full width, trims top/bottom
  const square = computeCoverCropRect(1000, 1000, 960, 720);
  assert.equal(square.sw, 1000);
  assert.equal(square.sh, 750);
  assert.equal(square.sy, 125);
});

test('computePdfPhotoGridRowGeometry locks exact 4:3 dimensions and deterministic column positions', () => {
  const geom = computePdfPhotoGridRowGeometry({
    margin: 48,
    contentWidth: 516, // Letter 612 - 96
    startY: 120,
  });

  assert.equal(geom.colW, 251);
  assert.equal(geom.slotH, 188); // round(251 * 0.75) = exact 4:3

  const [left, right] = geom.slotsForRow(200);
  assert.equal(left.x, 48);
  assert.equal(right.x, 48 + 251 + 14);
  assert.equal(left.y, right.y);
  assert.equal(left.width, right.width);
  assert.equal(left.height, right.height);
  assert.equal(left.captionY, right.captionY);
});

test('computePdfPhotoGridRowGeometry supports 3-column contact sheet layout for dense albums', () => {
  const geom = computePdfPhotoGridRowGeometry({
    margin: 48,
    contentWidth: 516,
    startY: 120,
    columns: 3,
    columnGap: 12,
  });

  assert.equal(geom.columns, 3);
  assert.equal(geom.colW, 164); // (516 - 24) / 3
  assert.equal(geom.slotH, 123); // round(164 * 0.75) = exact 4:3

  const slots = geom.slotsForRow(200);
  assert.equal(slots.length, 3);
  assert.equal(slots[0].x, 48);
  assert.equal(slots[1].x, 48 + 164 + 12);
  assert.equal(slots[2].x, 48 + (164 + 12) * 2);
  assert.equal(slots[0].height, slots[2].height);
});
