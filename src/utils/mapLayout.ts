import type { AlbumPhoto, EventAlbum } from '../types';

export type MapIconKind =
  | 'water'
  | 'health'
  | 'sprout'
  | 'school'
  | 'solar'
  | 'community'
  | 'tent'
  | 'compass'
  | 'food'
  | 'graduate'
  | 'child'
  | 'transport'
  | 'bike'
  | 'construction'
  | 'livestock'
  | 'outreach'
  | 'care'
  | 'landmark';

export type MapPinTone = 'navy' | 'amber';

export interface FieldMapPin {
  id: string;
  place: string;
  label: string;
  subtitle: string;
  icon: MapIconKind;
  customIconUrl?: string;
  tone: MapPinTone;
  x: number; // percentage 6..94
  y: number; // percentage 12..88
  order: number;
  isCustom?: boolean;
}

export interface FieldMapConfig {
  pins: FieldMapPin[];
  hiddenPlaces?: string[];
  showRoute: boolean;
  showMetrics: boolean;
}

export interface HydratedFieldMapPin extends FieldMapPin {
  eventsCount: number;
  photosCount: number;
  beneficiariesCount: number;
  returningParticipants: number;
  latestDate: string;
  albums: EventAlbum[];
}

export const MAP_ICON_OPTIONS: Array<{ value: MapIconKind; label: string }> = [
  { value: 'water', label: 'Clean Water' },
  { value: 'health', label: 'Health Clinic' },
  { value: 'sprout', label: 'Agriculture & Trees' },
  { value: 'school', label: 'School & Literacy' },
  { value: 'solar', label: 'Solar & Energy' },
  { value: 'community', label: 'Community Hall' },
  { value: 'tent', label: 'Outreach Camp' },
  { value: 'compass', label: 'Field Hub' },
  { value: 'food', label: 'Food & Nutrition' },
  { value: 'graduate', label: 'Youth & Training' },
  { value: 'child', label: 'Child & Maternal Care' },
  { value: 'transport', label: 'Mobile Relief Van' },
  { value: 'bike', label: 'Bicycle Team' },
  { value: 'construction', label: 'Village Infrastructure' },
  { value: 'livestock', label: 'Fishery & Livelihood' },
  { value: 'outreach', label: 'Community Awareness' },
  { value: 'care', label: 'Volunteer Care' },
  { value: 'landmark', label: 'Civic Center' },
];

const VALID_ICON_KINDS = new Set<string>(MAP_ICON_OPTIONS.map((o) => o.value));

export function sanitizeCustomIconUrl(raw?: string | null): string {
  const val = (raw ?? '').trim();
  if (!val || val.length > 16000) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) {
    return val;
  }
  if (/^https:\/\/[^\s"'<>]+$/i.test(val) && val.length <= 1500) {
    return val;
  }
  return '';
}

export function clampMapCoord(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return (min + max) / 2;
  return Math.max(min, Math.min(max, Math.round(value * 10) / 10));
}

function matchDomainIcon(text: string, allowRiverWord = true): MapIconKind | null {
  if (text.includes('food') || text.includes('nutrition') || text.includes('meal') || text.includes('kitchen')) {
    return 'food';
  }
  if (
    text.includes('school') ||
    text.includes('literacy') ||
    text.includes('read') ||
    text.includes('book')
  ) {
    return 'school';
  }
  if (text.includes('youth') || text.includes('vocational') || text.includes('training')) {
    return 'graduate';
  }
  if (text.includes('child') || text.includes('maternal') || text.includes('baby') || text.includes('infant')) {
    return 'child';
  }
  if (text.includes('health') || text.includes('clinic') || text.includes('medical') || text.includes('elder')) {
    return 'health';
  }
  if (text.includes('fish') || text.includes('pond') || text.includes('aquaculture')) {
    return 'livestock';
  }
  if (
    text.includes('agro') ||
    text.includes('farm') ||
    text.includes('irrig') ||
    text.includes('tree') ||
    text.includes('forest')
  ) {
    return 'sprout';
  }
  if (
    text.includes('water') ||
    text.includes('borehole') ||
    text.includes('tap') ||
    (allowRiverWord && /\briver\b/.test(text))
  ) {
    return 'water';
  }
  if (text.includes('solar') || text.includes('energy') || text.includes('power')) {
    return 'solar';
  }
  if (text.includes('bridge') || text.includes('build') || text.includes('construct') || text.includes('repair')) {
    return 'construction';
  }
  if (text.includes('truck') || text.includes('van') || text.includes('supply') || text.includes('delivery')) {
    return 'transport';
  }
  if (text.includes('bike') || text.includes('bicycle')) {
    return 'bike';
  }
  if (text.includes('camp') || text.includes('outreach') || text.includes('mobile')) {
    return 'tent';
  }
  if (text.includes('hub') || text.includes('office')) {
    return 'compass';
  }
  return null;
}

export function inferFriendlyIcon(program: string, place: string): MapIconKind {
  const programMatch = matchDomainIcon(program.toLowerCase(), true);
  if (programMatch) return programMatch;

  const placeMatch = matchDomainIcon(place.toLowerCase(), true);
  if (placeMatch) return placeMatch;

  return 'community';
}

export function computeDefaultScenicPosition(
  index: number,
  total: number
): { x: number; y: number } {
  const safeTotal = Math.max(1, total);
  if (safeTotal === 1) return { x: 50, y: 48 };
  if (safeTotal === 2) {
    return index === 0 ? { x: 30, y: 54 } : { x: 70, y: 40 };
  }
  if (safeTotal === 3) {
    const pts = [
      { x: 22, y: 60 },
      { x: 50, y: 36 },
      { x: 78, y: 56 },
    ];
    return pts[index % 3];
  }
  if (safeTotal === 4) {
    const pts = [
      { x: 18, y: 62 },
      { x: 39, y: 34 },
      { x: 63, y: 64 },
      { x: 82, y: 34 },
    ];
    return pts[index % 4];
  }

  const cols = Math.min(4, Math.ceil(Math.sqrt(safeTotal * 1.4)));
  const rows = Math.ceil(safeTotal / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  // Serpentine S-curve order so row transitions drop smoothly down without diagonal cross-lines
  const visualCol = row % 2 === 1 ? cols - 1 - col : col;
  const colStep = cols > 1 ? 66 / (cols - 1) : 0;
  const rowStep = rows > 1 ? 52 / (rows - 1) : 0;
  const waveOffset = visualCol % 2 === 0 ? 5 : -5;

  return {
    x: clampMapCoord(17 + visualCol * colStep, 10, 90),
    y: clampMapCoord(24 + row * rowStep + waveOffset, 16, 84),
  };
}

export function shortenPlaceLabel(place: string): string {
  const trimmed = place.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Field Site';
  const commaIdx = trimmed.indexOf(',');
  if (commaIdx > 2 && commaIdx <= 28) {
    return trimmed.slice(0, commaIdx).trim();
  }
  if (trimmed.length <= 28) return trimmed;
  const candidate = trimmed.slice(0, 28);
  const lastSpace = candidate.lastIndexOf(' ');
  const cleanCut = lastSpace >= 12 ? candidate.slice(0, lastSpace).trim() : candidate.trim();
  return `${cleanCut}…`;
}

export function parseFieldMapConfig(rawJson?: string | null): FieldMapConfig {
  const fallback: FieldMapConfig = {
    pins: [],
    hiddenPlaces: [],
    showRoute: true,
    showMetrics: true,
  };
  if (!rawJson || !rawJson.trim()) return fallback;
  try {
    const parsed = JSON.parse(rawJson) as Partial<FieldMapConfig>;
    const pins: FieldMapPin[] = Array.isArray(parsed.pins)
      ? parsed.pins
          .filter((p) => p && typeof p.id === 'string' && typeof p.label === 'string')
          .map((p, idx) => {
            const safeCustomIcon = sanitizeCustomIconUrl(p.customIconUrl);
            const iconVal = VALID_ICON_KINDS.has(String(p.icon))
              ? (p.icon as MapIconKind)
              : 'community';
            return {
              id: p.id,
              place: typeof p.place === 'string' ? p.place : p.label,
              label: p.label.slice(0, 80),
              subtitle: typeof p.subtitle === 'string' ? p.subtitle.slice(0, 140) : '',
              icon: iconVal,
              ...(safeCustomIcon ? { customIconUrl: safeCustomIcon } : {}),
              tone: p.tone === 'amber' ? 'amber' : 'navy',
              x: clampMapCoord(Number(p.x ?? 50), 6, 94),
              y: clampMapCoord(Number(p.y ?? 50), 12, 88),
              order: typeof p.order === 'number' ? p.order : idx + 1,
              isCustom: Boolean(p.isCustom),
            };
          })
      : [];

    const hiddenPlaces: string[] = Array.isArray(parsed.hiddenPlaces)
      ? Array.from(
          new Set(
            parsed.hiddenPlaces
              .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
              .map((p) => p.trim().toLowerCase().slice(0, 180))
          )
        )
      : [];

    return {
      pins,
      hiddenPlaces,
      showRoute: parsed.showRoute !== false,
      showMetrics: parsed.showMetrics !== false,
    };
  } catch {
    return fallback;
  }
}

export function serializeFieldMapConfig(config: FieldMapConfig): string {
  const hiddenPlaces = Array.from(
    new Set(
      (config.hiddenPlaces ?? [])
        .map((p) => p.trim().toLowerCase().slice(0, 180))
        .filter(Boolean)
    )
  );
  return JSON.stringify({
    pins: config.pins.map((p, idx) => {
      const safeCustomIcon = sanitizeCustomIconUrl(p.customIconUrl);
      return {
        id: p.id,
        place: p.place.slice(0, 180),
        label: p.label.slice(0, 80),
        subtitle: p.subtitle.slice(0, 140),
        icon: p.icon,
        ...(safeCustomIcon ? { customIconUrl: safeCustomIcon } : {}),
        tone: p.tone,
        x: clampMapCoord(p.x, 6, 94),
        y: clampMapCoord(p.y, 12, 88),
        order: typeof p.order === 'number' ? p.order : idx + 1,
        isCustom: Boolean(p.isCustom),
      };
    }),
    ...(hiddenPlaces.length > 0 ? { hiddenPlaces } : {}),
    showRoute: config.showRoute,
    showMetrics: config.showMetrics,
  });
}

export function hydrateFieldMapPins(
  savedConfig: FieldMapConfig,
  albums: EventAlbum[],
  photos: AlbumPhoto[]
): HydratedFieldMapPin[] {
  const photosPerAlbum = new Map<string, number>();
  for (const ph of photos) {
    photosPerAlbum.set(ph.albumId, (photosPerAlbum.get(ph.albumId) ?? 0) + 1);
  }

  const hiddenSet = new Set(
    (savedConfig.hiddenPlaces ?? []).map((p) => p.trim().toLowerCase()).filter(Boolean)
  );

  // Group albums by normalized place
  const placeGroups = new Map<string, EventAlbum[]>();
  const orderedPlaces: string[] = [];
  const sortedAlbums = [...albums].sort((a, b) => a.eventDate.localeCompare(b.eventDate));

  for (const alb of sortedAlbums) {
    const placeName = alb.place.trim() || 'Field Location';
    const key = placeName.toLowerCase();
    if (hiddenSet.has(key)) continue;
    const list = placeGroups.get(key);
    if (list) {
      list.push(alb);
    } else {
      placeGroups.set(key, [alb]);
      orderedPlaces.push(placeName);
    }
  }

  const savedByPlace = new Map<string, FieldMapPin>();
  for (const pin of savedConfig.pins) {
    if (pin.place.trim()) {
      savedByPlace.set(pin.place.trim().toLowerCase(), pin);
    }
  }

  const hydrated: HydratedFieldMapPin[] = [];
  const totalAuto = orderedPlaces.length;

  orderedPlaces.forEach((placeName, idx) => {
    const key = placeName.toLowerCase();
    const groupAlbums = placeGroups.get(key) ?? [];
    const primaryAlbum = groupAlbums[groupAlbums.length - 1] ?? groupAlbums[0];
    const existing = savedByPlace.get(key);
    const scenic = computeDefaultScenicPosition(idx, totalAuto);

    const eventsCount = groupAlbums.length;
    const photosCount = groupAlbums.reduce(
      (sum, a) => sum + (photosPerAlbum.get(a.id) ?? 0),
      0
    );
    const beneficiariesCount = groupAlbums.reduce(
      (sum, a) => sum + Math.max(0, Math.round(a.beneficiariesCount || 0)),
      0
    );
    const returningParticipants = groupAlbums.reduce(
      (sum, a) => sum + Math.max(0, Math.round(a.returningParticipants || 0)),
      0
    );
    const latestDate = primaryAlbum?.eventDate ?? '';

    if (existing) {
      hydrated.push({
        ...existing,
        eventsCount,
        photosCount,
        beneficiariesCount,
        returningParticipants,
        latestDate,
        albums: [...groupAlbums].reverse(),
      });
    } else {
      const icon = inferFriendlyIcon(primaryAlbum?.program ?? '', placeName);
      hydrated.push({
        id: `pin_${idx + 1}_${placeName.toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 24)}`,
        place: placeName,
        label: shortenPlaceLabel(placeName),
        subtitle: primaryAlbum?.program ? `${primaryAlbum.program} Field Site` : 'Community Work Site',
        icon,
        tone: idx % 2 === 1 ? 'amber' : 'navy',
        x: scenic.x,
        y: scenic.y,
        order: idx + 1,
        isCustom: false,
        eventsCount,
        photosCount,
        beneficiariesCount,
        returningParticipants,
        latestDate,
        albums: [...groupAlbums].reverse(),
      });
    }
  });

  // Only keep explicitly added custom presentation pins (never resurrect deleted album locations)
  for (const pin of savedConfig.pins) {
    if (pin.isCustom) {
      hydrated.push({
        ...pin,
        eventsCount: 0,
        photosCount: 0,
        beneficiariesCount: 0,
        returningParticipants: 0,
        latestDate: '',
        albums: [],
      });
    }
  }

  return hydrated.sort((a, b) => a.order - b.order);
}
