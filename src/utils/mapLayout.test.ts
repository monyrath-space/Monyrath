import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampMapCoord,
  computeDefaultScenicPosition,
  hydrateFieldMapPins,
  inferFriendlyIcon,
  MAP_ICON_OPTIONS,
  parseFieldMapConfig,
  sanitizeCustomIconUrl,
  serializeFieldMapConfig,
  shortenPlaceLabel,
} from './mapLayout';
import { SEED_ALBUMS, SEED_PHOTOS } from '../data/seedData';

test('inferFriendlyIcon selects warm friendly icons matching NGO program domains', () => {
  assert.equal(inferFriendlyIcon('Clean Water', 'Bakong Borehole'), 'water');
  assert.equal(inferFriendlyIcon('Community Health', 'Lugania Pavilion'), 'health');
  assert.equal(inferFriendlyIcon('Agroforestry', 'Highland Plot'), 'sprout');
  assert.equal(inferFriendlyIcon('Rural Literacy', 'Kampong Cham Riverbank Primary School'), 'school');
  assert.equal(inferFriendlyIcon('Nutrition & School Meals', 'Village Kitchen'), 'food');
  assert.equal(inferFriendlyIcon('Youth Vocational Training', 'Center'), 'graduate');
  assert.equal(inferFriendlyIcon('Maternal & Child Care', 'Clinic'), 'child');
  assert.equal(shortenPlaceLabel('Kampong Cham Riverbank Primary School'), 'Kampong Cham Riverbank…');
  assert.ok(MAP_ICON_OPTIONS.length >= 16);
});

test('sanitizeCustomIconUrl allows safe image data URLs and HTTPS URLs and blocks unsafe schemes', () => {
  const sampleData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk';
  assert.equal(sanitizeCustomIconUrl(sampleData), sampleData);
  assert.equal(sanitizeCustomIconUrl('https://example.org/icon.png'), 'https://example.org/icon.png');
  assert.equal(sanitizeCustomIconUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeCustomIconUrl('data:text/html;base64,PHNjcmlwdD4='), '');
});

test('computeDefaultScenicPosition returns bounded percentage coordinates without overlap', () => {
  const points = [0, 1, 2, 3].map((idx) => computeDefaultScenicPosition(idx, 4));
  for (const pt of points) {
    assert.ok(pt.x >= 10 && pt.x <= 90);
    assert.ok(pt.y >= 16 && pt.y <= 84);
  }
  const uniqueKeys = new Set(points.map((p) => `${p.x},${p.y}`));
  assert.equal(uniqueKeys.size, 4);
});

test('hydrateFieldMapPins preserves dragged coordinates, custom icon URLs, and live album metrics', () => {
  const sampleData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk';
  const customJson = serializeFieldMapConfig({
    showRoute: true,
    showMetrics: false,
    pins: [
      {
        id: 'pin_bakong',
        place: 'Bakong District, Village 4 Square',
        label: 'Bakong Water Hub',
        subtitle: '95 households served',
        icon: 'solar',
        customIconUrl: sampleData,
        tone: 'amber',
        x: 77.5,
        y: 28.4,
        order: 1,
        isCustom: false,
      },
      {
        id: 'pin_custom_hq',
        place: 'East Basin HQ',
        label: 'Field Supply Depot',
        subtitle: 'Team briefing base',
        icon: 'compass',
        tone: 'navy',
        x: 15,
        y: 20,
        order: 99,
        isCustom: true,
      },
    ],
  });

  const parsed = parseFieldMapConfig(customJson);
  assert.equal(parsed.showMetrics, false);
  const pins = hydrateFieldMapPins(parsed, SEED_ALBUMS, SEED_PHOTOS);

  assert.equal(pins.length, 5);
  const bakong = pins.find((p) => p.place === 'Bakong District, Village 4 Square');
  assert.ok(bakong);
  assert.equal(bakong.label, 'Bakong Water Hub');
  assert.equal(bakong.icon, 'solar');
  assert.equal(bakong.customIconUrl, sampleData);
  assert.equal(bakong.x, 77.5);
  assert.equal(bakong.y, 28.4);
  assert.equal(bakong.eventsCount, 1);
  assert.equal(bakong.photosCount, 2);
  assert.equal(bakong.beneficiariesCount, 420);

  const customHub = pins.find((p) => p.id === 'pin_custom_hq');
  assert.ok(customHub);
  assert.equal(customHub.isCustom, true);
});

test('clampMapCoord keeps dragged markers within safe presentation board boundaries', () => {
  assert.equal(clampMapCoord(-12, 6, 94), 6);
  assert.equal(clampMapCoord(108, 6, 94), 94);
  assert.equal(clampMapCoord(42.34, 6, 94), 42.3);
});

test('hydrateFieldMapPins drops deleted non-custom album pins and respects hiddenPlaces', () => {
  const staleConfig = parseFieldMapConfig(
    serializeFieldMapConfig({
      showRoute: true,
      showMetrics: true,
      hiddenPlaces: ['Lugania Rural Health Pavilion'],
      pins: [
        {
          id: 'deleted_sample_pin',
          place: 'Old Sample Village That Was Deleted',
          label: 'Old Sample Village',
          subtitle: 'Should vanish',
          icon: 'water',
          tone: 'navy',
          x: 20,
          y: 25,
          order: 1,
          isCustom: false,
        },
        {
          id: 'custom_stop_kept',
          place: 'Stung Treng Office',
          label: 'Stung Treng Office',
          subtitle: 'Custom stop stays',
          icon: 'compass',
          tone: 'amber',
          x: 40,
          y: 50,
          order: 9,
          isCustom: true,
        },
      ],
    })
  );

  const pins = hydrateFieldMapPins(staleConfig, SEED_ALBUMS, SEED_PHOTOS);
  assert.equal(pins.some((p) => p.id === 'deleted_sample_pin'), false);
  assert.equal(pins.some((p) => p.place === 'Lugania Rural Health Pavilion'), false);
  assert.equal(pins.some((p) => p.id === 'custom_stop_kept'), true);
  assert.equal(pins.length, 4); // 3 visible seed albums + 1 custom stop
});

test('computeDefaultScenicPosition snakes row 2 right-to-left for 6 stops so route lines never cross', () => {
  const pts = [0, 1, 2, 3, 4, 5].map((i) => computeDefaultScenicPosition(i, 6));
  // Row 0 moves left -> right
  assert.ok(pts[0].x < pts[1].x && pts[1].x < pts[2].x);
  // Stop 3 (start of row 1) stays on the right directly below stop 2, moving right -> left
  assert.equal(pts[3].x, pts[2].x);
  assert.ok(pts[3].x > pts[4].x && pts[4].x > pts[5].x);
});

test('hydrateFieldMapPins uses live linked photo counts and aggregates returningParticipants', () => {
  const albumsWithStaleAndReturning = SEED_ALBUMS.slice(0, 2).map((alb, idx) => ({
    ...alb,
    photoCount: 99, // intentionally stale count
    returningParticipants: idx === 0 ? 35 : 12,
  }));
  const onlyFirstPhoto = SEED_PHOTOS.filter((p) => p.albumId === albumsWithStaleAndReturning[0].id);

  const pins = hydrateFieldMapPins(
    parseFieldMapConfig(''),
    albumsWithStaleAndReturning,
    onlyFirstPhoto
  );

  const firstPin = pins.find((p) => p.place === albumsWithStaleAndReturning[0].place);
  const secondPin = pins.find((p) => p.place === albumsWithStaleAndReturning[1].place);
  assert.ok(firstPin && secondPin);
  assert.equal(firstPin.photosCount, onlyFirstPhoto.length);
  assert.equal(firstPin.returningParticipants, 35);
  assert.equal(secondPin.photosCount, 0); // ignores stale album.photoCount = 99
  assert.equal(secondPin.returningParticipants, 12);
});

