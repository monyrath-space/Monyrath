import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWatermarkLabel, toDisplayPreviewUrl } from './photoProtection';

test('toDisplayPreviewUrl downsizes Google Drive lh3 preview URLs without touching local or smaller URLs', () => {
  assert.equal(
    toDisplayPreviewUrl('https://lh3.googleusercontent.com/d/abc123XYZ=w1600', 900),
    'https://lh3.googleusercontent.com/d/abc123XYZ=w900'
  );
  assert.equal(
    toDisplayPreviewUrl('https://lh3.googleusercontent.com/d/abc123XYZ=s2048', 800),
    'https://lh3.googleusercontent.com/d/abc123XYZ=s800'
  );
  assert.equal(
    toDisplayPreviewUrl('https://lh3.googleusercontent.com/d/abc123XYZ', 900),
    'https://lh3.googleusercontent.com/d/abc123XYZ=w900'
  );
  // Already smaller than cap — leave unchanged
  assert.equal(
    toDisplayPreviewUrl('https://lh3.googleusercontent.com/d/abc123XYZ=w640', 900),
    'https://lh3.googleusercontent.com/d/abc123XYZ=w640'
  );
  // Local/data/blob/external URLs remain unchanged
  assert.equal(toDisplayPreviewUrl('blob:http://localhost:3000/abc', 900), 'blob:http://localhost:3000/abc');
  assert.equal(toDisplayPreviewUrl('/assets/sample.jpg', 900), '/assets/sample.jpg');
  assert.equal(
    toDisplayPreviewUrl('https://example.org/photo.jpg', 900),
    'https://example.org/photo.jpg'
  );
});

test('buildWatermarkLabel formats organization name and view-only state cleanly', () => {
  assert.equal(
    buildWatermarkLabel('Horizon Field Foundation', true),
    'Horizon Field Foundation · View Only'
  );
  assert.equal(
    buildWatermarkLabel('Horizon Field Foundation', false),
    'Horizon Field Foundation · Protected'
  );
  assert.equal(buildWatermarkLabel('', true), 'Protected · View Only');
});
