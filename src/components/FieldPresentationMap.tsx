import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Baby,
  Bike,
  BookOpen,
  Calendar,
  Compass,
  Droplets,
  Eye,
  EyeOff,
  Fish,
  GraduationCap,
  GripHorizontal,
  Hammer,
  HandHelping,
  HeartHandshake,
  Home,
  ImagePlus,
  Landmark,
  MapPin,
  Maximize2,
  Megaphone,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Route,
  Sprout,
  Sun,
  Tent,
  Trash2,
  Truck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import type { AlbumPhoto, EventAlbum, NgoPage } from '../types';
import {
  clampMapCoord,
  computeDefaultScenicPosition,
  hydrateFieldMapPins,
  MAP_ICON_OPTIONS,
  parseFieldMapConfig,
  sanitizeCustomIconUrl,
  serializeFieldMapConfig,
  type FieldMapConfig,
  type FieldMapPin,
  type HydratedFieldMapPin,
  type MapIconKind,
  type MapPinTone,
} from '../utils/mapLayout';
import { formatEventReachLabel, formatReadableDate } from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface FieldPresentationMapProps {
  page: NgoPage;
  albums: EventAlbum[];
  photos: AlbumPhoto[];
  isViewOnly: boolean;
  accessToken: string | null;
  yearFilter?: string;
  programFilter?: string;
  availableYears?: string[];
  projectNames?: string[];
  onChangeYear?: (year: string) => void;
  onChangeProgram?: (program: string) => void;
  onOpenAnnualReport?: () => void;
  onSaveMapConfig: (nextMapJson: string) => Promise<void>;
  onOpenAlbumReport: (album: EventAlbum) => void;
}

function renderFriendlyIcon(icon: MapIconKind, className = 'w-5 h-5') {
  switch (icon) {
    case 'water':
      return <Droplets className={className} aria-hidden="true" />;
    case 'health':
      return <HeartHandshake className={className} aria-hidden="true" />;
    case 'sprout':
      return <Sprout className={className} aria-hidden="true" />;
    case 'school':
      return <BookOpen className={className} aria-hidden="true" />;
    case 'solar':
      return <Sun className={className} aria-hidden="true" />;
    case 'community':
      return <Home className={className} aria-hidden="true" />;
    case 'tent':
      return <Tent className={className} aria-hidden="true" />;
    case 'food':
      return <Utensils className={className} aria-hidden="true" />;
    case 'graduate':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'child':
      return <Baby className={className} aria-hidden="true" />;
    case 'transport':
      return <Truck className={className} aria-hidden="true" />;
    case 'bike':
      return <Bike className={className} aria-hidden="true" />;
    case 'construction':
      return <Hammer className={className} aria-hidden="true" />;
    case 'livestock':
      return <Fish className={className} aria-hidden="true" />;
    case 'outreach':
      return <Megaphone className={className} aria-hidden="true" />;
    case 'care':
      return <HandHelping className={className} aria-hidden="true" />;
    case 'landmark':
      return <Landmark className={className} aria-hidden="true" />;
    case 'compass':
    default:
      return <Compass className={className} aria-hidden="true" />;
  }
}

async function compressCustomIconFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, or SVG).');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read that icon image file.'));
      image.src = objectUrl;
    });

    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not supported in this browser.');

    ctx.clearRect(0, 0, size, size);
    const scale = Math.min(size / Math.max(1, img.width), size / Math.max(1, img.height));
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    const dx = (size - drawW) / 2;
    const dy = (size - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);

    const webpUrl = canvas.toDataURL('image/webp', 0.88);
    if (webpUrl.startsWith('data:image/webp') && webpUrl.length <= 15500) {
      return webpUrl;
    }
    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= 15500) {
      return pngUrl;
    }
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = 64;
    smallerCanvas.height = 64;
    const sCtx = smallerCanvas.getContext('2d');
    if (sCtx) {
      sCtx.drawImage(canvas, 0, 0, 64, 64);
      const smallWebp = smallerCanvas.toDataURL('image/webp', 0.8);
      if (smallWebp.length <= 15500) return smallWebp;
    }
    throw new Error('Custom icon image is too complex. Try a simpler icon graphic.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function PinBadgeVisual({
  icon,
  customIconUrl,
  sizeClass = 'w-5 h-5',
  imgClass = 'w-7 h-7',
}: {
  icon: MapIconKind;
  customIconUrl?: string;
  sizeClass?: string;
  imgClass?: string;
}) {
  const safeUrl = sanitizeCustomIconUrl(customIconUrl);
  if (safeUrl) {
    return (
      <span className="bg-white/95 rounded-lg p-0.5 flex items-center justify-center shadow-2xs">
        <img src={safeUrl} alt="" className={`${imgClass} object-contain rounded`} />
      </span>
    );
  }
  return renderFriendlyIcon(icon, sizeClass);
}

interface IconPickerPanelProps {
  idPrefix: string;
  selectedIcon: MapIconKind;
  customIconUrl: string;
  onSelectIcon: (icon: MapIconKind) => void;
  onChangeCustomIconUrl: (url: string) => void;
}

function IconPickerPanel({
  idPrefix,
  selectedIcon,
  customIconUrl,
  onSelectIcon,
  onChangeCustomIconUrl,
}: IconPickerPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState(
    customIconUrl.startsWith('https://') ? customIconUrl : ''
  );
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (customIconUrl.startsWith('https://')) {
      setUrlInput(customIconUrl);
    } else if (!customIconUrl) {
      setUrlInput('');
    }
  }, [customIconUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await compressCustomIconFile(file);
      onChangeCustomIconUrl(dataUrl);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Unable to process icon image.');
    }
  };

  const handleApplyUrl = () => {
    setUploadError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onChangeCustomIconUrl('');
      return;
    }
    const safe = sanitizeCustomIconUrl(trimmed);
    if (!safe) {
      setUploadError('Please enter a valid https:// image URL or upload an image file.');
      return;
    }
    onChangeCustomIconUrl(safe);
  };

  const safeCustom = sanitizeCustomIconUrl(customIconUrl);
  const selectedLabel =
    MAP_ICON_OPTIONS.find((o) => o.value === selectedIcon)?.label ?? 'Friendly Icon';

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--color-slate-navy)]">
          Choose Friendly Icon ({MAP_ICON_OPTIONS.length})
          {!safeCustom && (
            <span className="ml-1.5 font-normal text-[var(--color-slate-navy-muted)]">· {selectedLabel}</span>
          )}
        </span>
        {safeCustom && (
          <button
            type="button"
            onClick={() => {
              onChangeCustomIconUrl('');
              setUrlInput('');
            }}
            className="text-[11px] font-semibold text-[var(--color-muted-crimson)] hover:underline"
          >
            Switch back to built-in icon
          </button>
        )}
      </div>

      {/* 18-icon clickable square tile grid */}
      <div className="flex flex-wrap gap-1.5">
        {MAP_ICON_OPTIONS.map((opt) => {
          const isSelected = !safeCustom && selectedIcon === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              title={opt.label}
              aria-label={opt.label}
              onClick={() => {
                onSelectIcon(opt.value);
                onChangeCustomIconUrl('');
              }}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-[var(--color-slate-navy)] text-[var(--color-champagne-gold)] border-[var(--color-slate-navy)] ring-2 ring-[var(--color-champagne-gold)]/50'
                  : 'bg-white text-[var(--color-slate-navy)] border-[var(--color-forest-border)] hover:bg-[var(--color-forest-soft)]'
              }`}
            >
              {renderFriendlyIcon(opt.value, 'w-4 h-4')}
            </button>
          );
        })}
      </div>

      {/* Insert Your Own Icon box */}
      <div className="p-2.5 rounded-lg bg-[var(--color-crimson-soft)]/70 border border-[var(--color-crimson-border)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {safeCustom ? (
              <img
                src={safeCustom}
                alt="Custom icon preview"
                className="w-8 h-8 rounded-md bg-white border border-[var(--color-forest-border)] object-contain p-0.5 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-md bg-white border border-dashed border-[var(--color-muted-crimson)]/50 flex items-center justify-center text-[var(--color-muted-crimson)] shrink-0">
                <ImagePlus className="w-4 h-4" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[var(--color-slate-navy)]">
                Insert Your Own Icon
              </p>
              <p className="text-[10px] text-[var(--color-slate-navy-muted)] truncate">
                Upload PNG, JPG, WebP, or SVG you made
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            id={`${idPrefix}-custom-icon-file`}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--color-muted-crimson)] rounded-md hover:bg-[var(--color-muted-crimson-dark)] shrink-0"
          >
            {safeCustom ? 'Replace Image' : 'Upload Icon'}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <input
            id={`${idPrefix}-custom-icon-url`}
            type="url"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="Or paste https:// icon image link..."
            className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-white border border-[var(--color-forest-border)] rounded-md focus:outline-none focus:border-[var(--color-slate-navy)]"
          />
          <button
            type="button"
            onClick={handleApplyUrl}
            className="px-2 py-1 text-[11px] font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-md hover:bg-[var(--color-forest-soft)] shrink-0"
          >
            Use Link
          </button>
        </div>

        {uploadError && (
          <p className="text-[11px] font-medium text-red-700">{uploadError}</p>
        )}
      </div>
    </div>
  );
}

export function FieldPresentationMap({
  page,
  albums,
  photos,
  isViewOnly,
  accessToken,
  yearFilter = 'all',
  programFilter = 'all',
  availableYears = [],
  projectNames = [],
  onChangeYear,
  onChangeProgram,
  onOpenAnnualReport,
  onSaveMapConfig,
  onOpenAlbumReport,
}: FieldPresentationMapProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);

  const initialConfig = useMemo(
    () => parseFieldMapConfig(page.mapLayoutJson),
    [page.mapLayoutJson]
  );

  const [config, setConfig] = useState<FieldMapConfig>(initialConfig);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [isFullPreview, setIsFullPreview] = useState(false);
  const [isEditingPin, setIsEditingPin] = useState(false);
  const [isAddingStop, setIsAddingStop] = useState(false);

  // Dragging state
  const [draggingPinId, setDraggingPinId] = useState<string | null>(null);
  const dragStateRef = useRef<{
    pinId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  // Add Stop draft state
  const [newLabel, setNewLabel] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newIcon, setNewIcon] = useState<MapIconKind>('community');
  const [newCustomIconUrl, setNewCustomIconUrl] = useState('');
  const [newTone, setNewTone] = useState<MapPinTone>('amber');

  // Edit Pin draft state
  const [editLabel, setEditLabel] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editIcon, setEditIcon] = useState<MapIconKind>('water');
  const [editCustomIconUrl, setEditCustomIconUrl] = useState('');
  const [editTone, setEditTone] = useState<MapPinTone>('navy');
  const [editOrder, setEditOrder] = useState(1);

  useEffect(() => {
    setConfig(initialConfig);
  }, [initialConfig]);

  useEffect(() => {
    if (!isFullPreview) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullPreview(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullPreview]);

  const hydratedPins = useMemo(
    () => hydrateFieldMapPins(config, albums, photos),
    [config, albums, photos]
  );

  const selectedPin = useMemo(
    () => hydratedPins.find((p) => p.id === selectedPinId) ?? null,
    [hydratedPins, selectedPinId]
  );

  const totalReachedOnMap = useMemo(
    () => hydratedPins.reduce((sum, p) => sum + p.beneficiariesCount, 0),
    [hydratedPins]
  );

  const totalReturningOnMap = useMemo(
    () => hydratedPins.reduce((sum, p) => sum + p.returningParticipants, 0),
    [hydratedPins]
  );

  const totalEventsOnMap = useMemo(
    () => hydratedPins.reduce((sum, p) => sum + p.eventsCount, 0),
    [hydratedPins]
  );

  const totalPhotosOnMap = useMemo(
    () => hydratedPins.reduce((sum, p) => sum + p.photosCount, 0),
    [hydratedPins]
  );

  const persistConfig = (nextConfig: FieldMapConfig) => {
    setConfig(nextConfig);
    void onSaveMapConfig(serializeFieldMapConfig(nextConfig));
  };

  const mergeWithOffFilterPins = (
    baseConfig: FieldMapConfig,
    updatedVisiblePins: FieldMapPin[]
  ): FieldMapPin[] => {
    const visibleIds = new Set(updatedVisiblePins.map((p) => p.id));
    const visiblePlaces = new Set(
      updatedVisiblePins.map((p) => p.place.trim().toLowerCase()).filter(Boolean)
    );
    const preservedOffFilterPins = baseConfig.pins.filter((p) => {
      // Custom pins are always hydrated regardless of active album filters,
      // so any missing custom pin was explicitly removed by the user.
      if (p.isCustom) return false;
      const placeKey = p.place.trim().toLowerCase();
      return !visibleIds.has(p.id) && (!placeKey || !visiblePlaces.has(placeKey));
    });
    return [...updatedVisiblePins, ...preservedOffFilterPins];
  };

  const upsertPinsIntoConfig = (
    mutator: (pins: FieldMapPin[]) => FieldMapPin[],
    extra?: Partial<Omit<FieldMapConfig, 'pins'>>
  ): FieldMapConfig => {
    const basePins: FieldMapPin[] = hydratedPins.map((hp) => ({
      id: hp.id,
      place: hp.place,
      label: hp.label,
      subtitle: hp.subtitle,
      icon: hp.icon,
      ...(hp.customIconUrl ? { customIconUrl: hp.customIconUrl } : {}),
      tone: hp.tone,
      x: hp.x,
      y: hp.y,
      order: hp.order,
      isCustom: hp.isCustom,
    }));
    const nextVisiblePins = mutator(basePins);
    return {
      showRoute: extra?.showRoute ?? config.showRoute,
      showMetrics: extra?.showMetrics ?? config.showMetrics,
      hiddenPlaces: extra?.hiddenPlaces ?? config.hiddenPlaces ?? [],
      pins: mergeWithOffFilterPins(config, nextVisiblePins),
    };
  };

  const handlePointerDownPin = (
    e: React.PointerEvent<HTMLDivElement>,
    pin: HydratedFieldMapPin
  ) => {
    if (isViewOnly) {
      setSelectedPinId(pin.id);
      setIsEditingPin(false);
      return;
    }
    if ((e.target as HTMLElement).closest('button[data-no-drag="true"]')) {
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pinId: pin.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: pin.x,
      origY: pin.y,
      moved: false,
    };
    setDraggingPinId(pin.id);
  };

  const handlePointerMovePin = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const board = boardRef.current;
    if (!drag || !board) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) {
      return;
    }
    drag.moved = true;

    const rect = board.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nextX = clampMapCoord(drag.origX + (dx / rect.width) * 100, 7, 93);
    const nextY = clampMapCoord(drag.origY + (dy / rect.height) * 100, 14, 86);

    setConfig((prev) => {
      const existingHydrated = hydrateFieldMapPins(prev, albums, photos);
      const updatedVisiblePins: FieldMapPin[] = existingHydrated.map((hp) => ({
        id: hp.id,
        place: hp.place,
        label: hp.label,
        subtitle: hp.subtitle,
        icon: hp.icon,
        ...(hp.customIconUrl ? { customIconUrl: hp.customIconUrl } : {}),
        tone: hp.tone,
        x: hp.id === drag.pinId ? nextX : hp.x,
        y: hp.id === drag.pinId ? nextY : hp.y,
        order: hp.order,
        isCustom: hp.isCustom,
      }));
      return { ...prev, pins: mergeWithOffFilterPins(prev, updatedVisiblePins) };
    });
  };

  const handlePointerUpPin = (
    e: React.PointerEvent<HTMLDivElement>,
    pin: HydratedFieldMapPin
  ) => {
    const drag = dragStateRef.current;
    if (!drag) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore if capture already released
    }

    const wasMoved = drag.moved;
    dragStateRef.current = null;
    setDraggingPinId(null);

    if (wasMoved) {
      // Persist final coordinates immediately after drop
      void onSaveMapConfig(serializeFieldMapConfig(config));
    } else {
      setSelectedPinId((prev) => (prev === pin.id ? null : pin.id));
      setIsEditingPin(false);
    }
  };

  const openEditForPin = (pin: HydratedFieldMapPin) => {
    setEditLabel(pin.label);
    setEditSubtitle(pin.subtitle);
    setEditIcon(pin.icon);
    setEditCustomIconUrl(pin.customIconUrl ?? '');
    setEditTone(pin.tone);
    setEditOrder(pin.order);
    setIsEditingPin(true);
  };

  const handleSavePinEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPin || !editLabel.trim()) return;
    const safeCustom = sanitizeCustomIconUrl(editCustomIconUrl);
    const nextConfig = upsertPinsIntoConfig((pins) =>
      pins.map((p) =>
        p.id === selectedPin.id
          ? {
              ...p,
              label: editLabel.trim().slice(0, 80),
              subtitle: editSubtitle.trim().slice(0, 140),
              icon: editIcon,
              customIconUrl: safeCustom || undefined,
              tone: editTone,
              order: Math.max(1, Number(editOrder) || 1),
            }
          : p
      )
    );
    persistConfig(nextConfig);
    setIsEditingPin(false);
  };

  const handleAddCustomStop = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    const id = `pin_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nextOrder = hydratedPins.length + 1;
    const pos = computeDefaultScenicPosition(hydratedPins.length, hydratedPins.length + 1);
    const safeCustom = sanitizeCustomIconUrl(newCustomIconUrl);
    const created: FieldMapPin = {
      id,
      place: newLabel.trim(),
      label: newLabel.trim().slice(0, 80),
      subtitle: newSubtitle.trim().slice(0, 140) || 'Team Presentation Stop',
      icon: newIcon,
      ...(safeCustom ? { customIconUrl: safeCustom } : {}),
      tone: newTone,
      x: pos.x,
      y: pos.y,
      order: nextOrder,
      isCustom: true,
    };
    const nextConfig = upsertPinsIntoConfig((pins) => [...pins, created]);
    persistConfig(nextConfig);
    setSelectedPinId(id);
    setNewLabel('');
    setNewSubtitle('');
    setNewCustomIconUrl('');
    setIsAddingStop(false);
  };

  const handleHideOrRemovePin = (pin: HydratedFieldMapPin) => {
    if (pin.isCustom) {
      const nextConfig = upsertPinsIntoConfig((pins) => pins.filter((p) => p.id !== pin.id));
      persistConfig(nextConfig);
    } else {
      const normalizedPlace = pin.place.trim().toLowerCase();
      const nextHidden = Array.from(
        new Set([...(config.hiddenPlaces ?? []), normalizedPlace].filter(Boolean))
      );
      const nextConfig = upsertPinsIntoConfig(
        (pins) => pins.filter((p) => p.id !== pin.id),
        { hiddenPlaces: nextHidden }
      );
      persistConfig(nextConfig);
    }
    if (selectedPinId === pin.id) setSelectedPinId(null);
    setIsEditingPin(false);
  };

  const handleRestoreHiddenPins = () => {
    const nextConfig = upsertPinsIntoConfig((pins) => pins, { hiddenPlaces: [] });
    persistConfig(nextConfig);
  };

  const hiddenCount = (config.hiddenPlaces ?? []).length;

  const handleResetLayout = () => {
    const nextConfig = upsertPinsIntoConfig((pins) =>
      pins.map((p, idx) => {
        const scenic = computeDefaultScenicPosition(idx, pins.length);
        return { ...p, x: scenic.x, y: scenic.y, order: idx + 1 };
      })
    );
    persistConfig(nextConfig);
  };

  // Build smooth SVG quadratic route connecting ordered stops
  const routePathD = useMemo(() => {
    if (!config.showRoute || hydratedPins.length < 2) return '';
    const pts = hydratedPins.map((p) => ({ x: p.x * 10, y: p.y * 5.6 }));
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i += 1) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midX = (prev.x + curr.x) / 2;
      const curveLift = i % 2 === 0 ? -28 : 28;
      const midY = (prev.y + curr.y) / 2 + curveLift;
      d += ` Q ${midX} ${midY}, ${curr.x} ${curr.y}`;
    }
    return d;
  }, [config.showRoute, hydratedPins]);

  const containerClass = isFullPreview
    ? 'fixed inset-0 z-50 bg-[var(--color-warm-ivory)] flex flex-col p-3 sm:p-5 overflow-hidden'
    : 'space-y-4';

  return (
    <section className={containerClass} aria-label="Field work locations presentation map">
      {/* Top Toolbar */}
      <div className="bg-white border border-[var(--color-ivory-border)] rounded-xl px-4 sm:px-6 py-3.5 space-y-3 shrink-0">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-slate-navy)] text-[var(--color-champagne-gold)] flex items-center justify-center shrink-0">
              <Compass className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-lg sm:text-xl font-semibold text-[var(--color-slate-navy)]">
                  Field Work Locations Board
                </h2>
                <span className="text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] px-2 py-0.5 rounded-md tabular-nums">
                  {hydratedPins.length} {hydratedPins.length === 1 ? 'Location' : 'Locations'} ·{' '}
                  {totalEventsOnMap} {totalEventsOnMap === 1 ? 'Event' : 'Events'} ·{' '}
                  {totalPhotosOnMap} {totalPhotosOnMap === 1 ? 'Photo' : 'Photos'} ·{' '}
                  {totalReachedOnMap.toLocaleString()} Unique Reached
                  {totalReturningOnMap > 0
                    ? ` · +${totalReturningOnMap.toLocaleString()} Returning`
                    : ''}
                  {hiddenCount > 0 ? ` · ${hiddenCount} hidden` : ''}
                </span>
              </div>
              <p className="text-xs text-[var(--color-slate-navy-muted)] mt-0.5">
                {isViewOnly
                  ? 'Click any location pin to preview field stories and open event reports.'
                  : 'Drag and drop any location card to arrange your presentation flow, or click a pin to customize its icon and story.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                persistConfig(upsertPinsIntoConfig((p) => p, { showRoute: !config.showRoute }))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                config.showRoute
                  ? 'bg-[var(--color-forest-soft)] border-[var(--color-slate-navy)] text-[var(--color-slate-navy)]'
                  : 'bg-white border-[var(--color-forest-border)] text-[var(--color-slate-navy-muted)] hover:bg-[var(--color-ivory-soft)]'
              }`}
            >
              <Route className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
              <span>Journey Path</span>
            </button>

            <button
              type="button"
              onClick={() =>
                persistConfig(upsertPinsIntoConfig((p) => p, { showMetrics: !config.showMetrics }))
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                config.showMetrics
                  ? 'bg-[var(--color-forest-soft)] border-[var(--color-slate-navy)] text-[var(--color-slate-navy)]'
                  : 'bg-white border-[var(--color-forest-border)] text-[var(--color-slate-navy-muted)] hover:bg-[var(--color-ivory-soft)]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 text-[var(--color-muted-crimson)]" aria-hidden="true" />
              <span>Show Counts</span>
            </button>

            {!isViewOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setIsAddingStop((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Stop</span>
                </button>
                <button
                  type="button"
                  onClick={handleResetLayout}
                  title="Arrange all locations cleanly along the scenic path"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset Layout</span>
                </button>
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreHiddenPins}
                    title="Show event locations previously hidden from this map"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors tabular-nums"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Show Hidden ({hiddenCount})</span>
                  </button>
                )}
              </>
            )}

            {onOpenAnnualReport && (
              <button
                type="button"
                onClick={() => {
                  setIsFullPreview(false);
                  onOpenAnnualReport();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors"
              >
                <span>Annual Report</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFullPreview((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] transition-colors"
            >
              {isFullPreview ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[var(--color-champagne-gold)]" aria-hidden="true" />
                  <span>Exit Full Preview</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[var(--color-champagne-gold)]" aria-hidden="true" />
                  <span>Full Preview</span>
                </>
              )}
            </button>
          </div>
        </div>

        {(onChangeYear || onChangeProgram) && (
          <div className="pt-2.5 border-t border-[var(--color-ivory-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              {onChangeYear && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="map-year-filter" className="font-semibold text-[var(--color-slate-navy)]">
                    Year:
                  </label>
                  <select
                    id="map-year-filter"
                    value={yearFilter}
                    onChange={(e) => onChangeYear(e.target.value)}
                    className="px-2.5 py-1 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                  >
                    <option value="all">All Years</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {onChangeProgram && (
                <div className="flex items-center gap-1.5">
                  <label htmlFor="map-program-filter" className="font-semibold text-[var(--color-slate-navy)]">
                    Project:
                  </label>
                  <select
                    id="map-program-filter"
                    value={programFilter}
                    onChange={(e) => onChangeProgram(e.target.value)}
                    className="px-2.5 py-1 text-xs border border-[var(--color-forest-border)] rounded-lg bg-white text-[var(--color-slate-navy-ink)] focus:outline-none focus:border-[var(--color-slate-navy)]"
                  >
                    <option value="all">All Projects</option>
                    {projectNames.map((prog) => (
                      <option key={prog} value={prog}>
                        {prog}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {(yearFilter !== 'all' || programFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeYear?.('all');
                    onChangeProgram?.('all');
                  }}
                  className="text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline"
                >
                  Reset Filters
                </button>
              )}
            </div>

            <span className="text-[11px] text-[var(--color-slate-navy-muted)]">
              Synced live with Event Albums, Photos &amp; Annual Summary
            </span>
          </div>
        )}
      </div>

      {/* Add Custom Stop Inline Drawer */}
      {isAddingStop && !isViewOnly && (
        <form
          onSubmit={handleAddCustomStop}
          className="bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-xl p-4 space-y-3 shrink-0"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label htmlFor="map-add-label" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                Location Label *
              </label>
              <input
                id="map-add-label"
                type="text"
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g., East Basin Logistics Hub"
                maxLength={80}
                className="w-full px-3 py-1.5 text-sm bg-white border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
              />
            </div>
            <div>
              <label htmlFor="map-add-sub" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                Friendly Subtitle
              </label>
              <input
                id="map-add-sub"
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="e.g., Starting point for field teams"
                maxLength={140}
                className="w-full px-3 py-1.5 text-sm bg-white border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
              />
            </div>
            <div>
              <label htmlFor="map-add-tone" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                Badge Color
              </label>
              <select
                id="map-add-tone"
                value={newTone}
                onChange={(e) => setNewTone(e.target.value as MapPinTone)}
                className="w-full px-3 py-1.5 text-sm bg-white border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
              >
                <option value="amber">Warm Amber</option>
                <option value="navy">Harbor Navy</option>
              </select>
            </div>
          </div>

          <div className="bg-white/90 border border-[var(--color-crimson-border)] rounded-xl p-3">
            <IconPickerPanel
              idPrefix="add-stop"
              selectedIcon={newIcon}
              customIconUrl={newCustomIconUrl}
              onSelectIcon={setNewIcon}
              onChangeCustomIconUrl={setNewCustomIconUrl}
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddingStop(false)}
              className="px-3 py-1.5 text-sm font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)]"
            >
              Place on Map
            </button>
          </div>
        </form>
      )}

      {/* Main Presentation Stage: Full Preview Board + Side Spotlight Card */}
      <div
        className={`grid gap-4 items-stretch ${
          selectedPin
            ? 'grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px]'
            : 'grid-cols-1'
        } ${isFullPreview ? 'flex-1 min-h-0' : ''}`}
      >
        {/* Illustrated Presentation Canvas */}
        <div
          ref={boardRef}
          className={`relative w-full rounded-2xl border-2 border-[var(--color-forest-border)] bg-[var(--color-paper)] overflow-hidden select-none shadow-sm ${
            isFullPreview ? 'h-full min-h-[460px]' : 'h-[580px] sm:h-[640px] lg:h-[680px]'
          }`}
        >
          {/* Illustrated Scenic Backdrop SVG (slice keeps sun & contours circular at any aspect ratio) */}
          <svg
            viewBox="0 0 1000 560"
            preserveAspectRatio="xMidYMid slice"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="field-sky-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E3EFE9" />
                <stop offset="45%" stopColor="#F8F7F4" />
                <stop offset="100%" stopColor="var(--color-ivory-soft)" />
              </linearGradient>
              <pattern id="field-dot-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                <circle cx="14" cy="14" r="1.15" fill="var(--color-forest-border)" opacity="0.65" />
              </pattern>
            </defs>

            {/* Base soft paper sky */}
            <rect width="1000" height="560" fill="url(#field-sky-grad)" />
            <rect width="1000" height="560" fill="url(#field-dot-grid)" />

            {/* Warm sunlit glow halo */}
            <circle cx="835" cy="95" r="78" fill="var(--color-crimson-soft)" opacity="0.95" />
            <circle cx="835" cy="95" r="46" fill="var(--color-crimson-soft-hover)" opacity="0.9" />
            <circle cx="835" cy="95" r="22" fill="var(--color-champagne-gold)" opacity="0.35" />

            {/* Soft illustrated highland ridge silhouettes */}
            <path
              d="M0 190 Q140 120 290 175 T610 155 T1000 170 L1000 560 L0 560 Z"
              fill="var(--color-forest-soft)"
              opacity="0.7"
            />
            <path
              d="M0 295 Q210 235 410 285 T810 260 T1000 290 L1000 560 L0 560 Z"
              fill="#E3EFE9"
              opacity="0.55"
            />

            {/* Gentle meandering illustrated river */}
            <path
              d="M -20 445 C 190 385, 300 495, 510 420 C 710 350, 820 450, 1020 390"
              fill="none"
              stroke="var(--color-forest-border)"
              strokeWidth="26"
              strokeLinecap="round"
              opacity="0.65"
            />
            <path
              d="M -20 445 C 190 385, 300 495, 510 420 C 710 350, 820 450, 1020 390"
              fill="none"
              stroke="#FFFDF9"
              strokeWidth="2"
              strokeDasharray="10 12"
              opacity="0.75"
            />

            {/* Soft topographic contour rings */}
            <ellipse
              cx="230"
              cy="330"
              rx="135"
              ry="70"
              fill="none"
              stroke="var(--color-forest-border)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
            />
            <ellipse
              cx="740"
              cy="325"
              rx="155"
              ry="82"
              fill="none"
              stroke="var(--color-forest-border)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
            />
          </svg>

          {/* Percentage-aligned Journey Route Path overlay matching draggable pin coordinates */}
          {routePathD && (
            <svg
              viewBox="0 0 1000 560"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path
                d={routePathD}
                fill="none"
                stroke="#FFFDF9"
                strokeWidth="6"
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
                opacity="0.85"
              />
              <path
                d={routePathD}
                fill="none"
                stroke="var(--color-muted-crimson)"
                strokeWidth="3"
                vectorEffect="non-scaling-stroke"
                strokeDasharray="9 8"
                strokeLinecap="round"
              />
            </svg>
          )}

          {/* Editorial Title Badge inside Top-Left of Map */}
          <div className="absolute top-4 left-4 z-10 pointer-events-none bg-white/95 backdrop-blur-xs border border-[var(--color-forest-border)] rounded-xl px-3.5 py-2 shadow-xs">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-muted-crimson)]">
              Field Presentation Map
            </p>
            <p className="font-serif text-sm sm:text-base font-semibold text-[var(--color-slate-navy)]">
              {page.name}
            </p>
          </div>

          {/* Decorative Compass Rose in Top-Right */}
          <div
            className="hidden sm:flex absolute top-4 right-4 z-10 pointer-events-none items-center gap-2 bg-white/90 border border-[var(--color-forest-border)] rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)]"
            aria-hidden="true"
          >
            <Compass className="w-4 h-4 text-[var(--color-muted-crimson)]" />
            <span>{page.headquarters || 'Field Region'}</span>
          </div>

          {/* Empty state if zero locations */}
          {hydratedPins.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <div className="bg-white border border-[var(--color-ivory-border)] rounded-xl p-6 text-center max-w-sm shadow-sm">
                <MapPin className="w-8 h-8 text-[var(--color-muted-crimson)] mx-auto mb-2" aria-hidden="true" />
                <p className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                  No field locations yet
                </p>
                <p className="text-xs text-[var(--color-slate-navy-muted)] mt-1">
                  Create an event album or click “Add Stop” above to place your first friendly location marker.
                </p>
              </div>
            </div>
          )}

          {/* Draggable Friendly Location Pins */}
          {hydratedPins.map((pin, idx) => {
            const isSelected = selectedPinId === pin.id;
            const isDragging = draggingPinId === pin.id;
            const isAmber = pin.tone === 'amber';

            return (
              <div
                key={pin.id}
                role="button"
                tabIndex={0}
                aria-label={`${pin.label}${pin.subtitle ? ` — ${pin.subtitle}` : ''}. ${
                  isViewOnly ? 'Click to inspect details' : 'Drag to move or click to inspect'
                }`}
                onPointerDown={(e) => handlePointerDownPin(e, pin)}
                onPointerMove={handlePointerMovePin}
                onPointerUp={(e) => handlePointerUpPin(e, pin)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedPinId(pin.id);
                    setIsEditingPin(false);
                  }
                }}
                style={{
                  left: `${pin.x}%`,
                  top: `${pin.y}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 group touch-none focus:outline-none ${
                  isDragging
                    ? 'z-30 scale-105 cursor-grabbing'
                    : isSelected
                    ? 'z-20 scale-[1.03]'
                    : 'z-10 hover:z-20 hover:-translate-y-[54%]'
                } ${isViewOnly ? 'cursor-pointer' : 'cursor-grab'} transition-transform duration-150`}
              >
                <div
                  className={`flex items-center gap-2.5 pl-2 pr-3 py-2 rounded-2xl border-2 bg-white transition-shadow ${
                    isSelected
                      ? 'border-[var(--color-muted-crimson)] shadow-lg ring-4 ring-[var(--color-champagne-gold)]/25'
                      : isDragging
                      ? 'border-[var(--color-slate-navy)] shadow-xl'
                      : 'border-[var(--color-forest-border)] shadow-md group-hover:border-[var(--color-slate-navy)] group-hover:shadow-lg'
                  }`}
                >
                  {/* Friendly Rounded Icon Badge */}
                  <div
                    className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isAmber
                        ? 'bg-[var(--color-muted-crimson)] text-white'
                        : 'bg-[var(--color-slate-navy)] text-[var(--color-champagne-gold)]'
                    }`}
                  >
                    <PinBadgeVisual
                      icon={pin.icon}
                      customIconUrl={pin.customIconUrl}
                      sizeClass="w-5 h-5"
                      imgClass="w-7 h-7"
                    />
                    <span
                      className={`absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center border border-white tabular-nums ${
                        isAmber
                          ? 'bg-[var(--color-slate-navy)] text-white'
                          : 'bg-[var(--color-muted-crimson)] text-white'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                  </div>

                  {/* Friendly Readable Label & Subtitle */}
                  <div className="min-w-0 max-w-[210px] sm:max-w-[235px] text-left">
                    <div className="flex items-center gap-1">
                      <p className="text-xs sm:text-sm font-bold text-[var(--color-slate-navy-ink)] truncate leading-tight">
                        {pin.label}
                      </p>
                      {!isViewOnly && (
                        <GripHorizontal
                          className="w-3.5 h-3.5 text-[var(--color-slate-navy-muted)]/60 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    {pin.subtitle && (
                      <p className="text-[11px] text-[var(--color-slate-navy-muted)] truncate leading-tight mt-0.5">
                        {pin.subtitle}
                      </p>
                    )}
                    {config.showMetrics && (
                      <p className="text-[11px] font-semibold text-[var(--color-muted-crimson)] mt-0.5 tabular-nums truncate">
                        {pin.eventsCount > 0
                          ? `${pin.eventsCount} ${pin.eventsCount === 1 ? 'event' : 'events'} · ${
                              formatEventReachLabel({
                                beneficiariesCount: pin.beneficiariesCount,
                                returningParticipants: pin.returningParticipants,
                              }) || '0 reached'
                            }`
                          : 'Presentation Stop'}
                      </p>
                    )}
                  </div>
                </div>

                {/* Friendly Pointer Tail Dot */}
                <div className="flex flex-col items-center pointer-events-none" aria-hidden="true">
                  <div
                    className={`w-0.5 h-2.5 ${
                      isSelected || isAmber ? 'bg-[var(--color-muted-crimson)]' : 'bg-[var(--color-slate-navy)]'
                    }`}
                  />
                  <div
                    className={`w-3 h-3 rounded-full border-2 border-white shadow-xs ${
                      isSelected || isAmber ? 'bg-[var(--color-muted-crimson)]' : 'bg-[var(--color-slate-navy)]'
                    }`}
                  />
                </div>
              </div>
            );
          })}

          {/* Bottom Legend Bar inside Canvas */}
          <div className="hidden sm:flex absolute bottom-3 left-4 right-4 z-10 pointer-events-none items-center justify-between text-[11px] text-[var(--color-slate-navy-muted)]">
            <span className="bg-white/90 border border-[var(--color-forest-border)] rounded-lg px-2.5 py-1 font-medium">
              {isViewOnly
                ? 'Interactive Presentation Board · Click any pin to view field stories'
                : 'Presentation Mode · Drag any pin to reposition · Click a pin to edit or preview'}
            </span>
            <span className="bg-white/90 border border-[var(--color-forest-border)] rounded-lg px-2.5 py-1 font-semibold text-[var(--color-slate-navy)] tabular-nums">
              {hydratedPins.length} Stops Mapped
            </span>
          </div>
        </div>

        {/* Side Spotlight Card when a Pin is Clicked */}
        {selectedPin && (
          <aside
            className={`bg-white border border-[var(--color-ivory-border)] rounded-2xl p-5 flex flex-col justify-between gap-4 overflow-y-auto shadow-sm ${
              isFullPreview ? 'max-h-full' : 'max-h-[680px]'
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                      selectedPin.tone === 'amber'
                        ? 'bg-[var(--color-muted-crimson)] text-white'
                        : 'bg-[var(--color-slate-navy)] text-[var(--color-champagne-gold)]'
                    }`}
                  >
                    <PinBadgeVisual
                      icon={selectedPin.icon}
                      customIconUrl={selectedPin.customIconUrl}
                      sizeClass="w-5 h-5"
                      imgClass="w-8 h-8"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-muted-crimson)]">
                      Stop {String(selectedPin.order).padStart(2, '0')}
                    </p>
                    <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy-ink)] leading-snug">
                      {selectedPin.label}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPinId(null);
                    setIsEditingPin(false);
                  }}
                  aria-label="Close location details"
                  className="p-1.5 text-[var(--color-slate-navy-muted)] hover:text-[var(--color-slate-navy-ink)] hover:bg-[var(--color-forest-soft)] rounded-lg transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {selectedPin.subtitle && (
                <p className="text-sm text-[var(--color-slate-navy-muted)] leading-relaxed">
                  {selectedPin.subtitle}
                </p>
              )}

              <div className="text-xs text-[var(--color-slate-navy-muted)] flex items-center gap-1.5 bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-lg px-3 py-2">
                <MapPin className="w-3.5 h-3.5 text-[var(--color-slate-navy)] shrink-0" aria-hidden="true" />
                <span className="font-medium text-[var(--color-slate-navy-ink)]">{selectedPin.place}</span>
              </div>

              {/* Metrics Strip */}
              {selectedPin.eventsCount > 0 && (
                <div className="grid grid-cols-3 gap-2 tabular-nums">
                  <div className="p-2.5 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
                    <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Events</p>
                    <p className="font-serif text-lg font-semibold text-[var(--color-slate-navy-ink)]">
                      {selectedPin.eventsCount}
                    </p>
                  </div>
                  <div className="p-2.5 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg">
                    <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">Photos</p>
                    <p className="font-serif text-lg font-semibold text-[var(--color-slate-navy-ink)]">
                      {selectedPin.photosCount}
                    </p>
                  </div>
                  <div className="p-2.5 bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg">
                    <p className="text-[11px] font-semibold text-[var(--color-muted-crimson-dark)]">Unique Reached</p>
                    <p className="font-serif text-lg font-semibold text-[var(--color-slate-navy-ink)]">
                      {selectedPin.beneficiariesCount.toLocaleString()}
                    </p>
                    {selectedPin.returningParticipants > 0 && (
                      <p className="text-[10px] font-semibold text-[var(--color-muted-crimson-dark)] mt-0.5">
                        +{selectedPin.returningParticipants.toLocaleString()} returning
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Inline Customize Icon/Label Form (Owner Mode) */}
              {isEditingPin && !isViewOnly ? (
                <form
                  onSubmit={handleSavePinEdit}
                  className="p-3.5 bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-xl space-y-3"
                >
                  <div>
                    <label htmlFor="edit-pin-label" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                      Pin Title
                    </label>
                    <input
                      id="edit-pin-label"
                      type="text"
                      required
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      maxLength={80}
                      className="w-full px-2.5 py-1.5 text-sm bg-white border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-pin-sub" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                      Friendly Note
                    </label>
                    <input
                      id="edit-pin-sub"
                      type="text"
                      value={editSubtitle}
                      onChange={(e) => setEditSubtitle(e.target.value)}
                      maxLength={140}
                      className="w-full px-2.5 py-1.5 text-sm bg-white border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                    />
                  </div>
                  <IconPickerPanel
                    idPrefix="edit-pin"
                    selectedIcon={editIcon}
                    customIconUrl={editCustomIconUrl}
                    onSelectIcon={setEditIcon}
                    onChangeCustomIconUrl={setEditCustomIconUrl}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="edit-pin-tone" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                        Color
                      </label>
                      <select
                        id="edit-pin-tone"
                        value={editTone}
                        onChange={(e) => setEditTone(e.target.value as MapPinTone)}
                        className="w-full px-2 py-1.5 text-xs bg-white border border-[var(--color-forest-border)] rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                      >
                        <option value="navy">Harbor Navy</option>
                        <option value="amber">Warm Amber</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="edit-pin-order" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1">
                        Stop Number
                      </label>
                      <input
                        id="edit-pin-order"
                        type="number"
                        min={1}
                        max={99}
                        value={editOrder}
                        onChange={(e) => setEditOrder(Math.max(1, Number(e.target.value || 1)))}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[var(--color-forest-border)] rounded-lg tabular-nums focus:outline-none focus:border-[var(--color-slate-navy)]"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingPin(false)}
                      className="px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-white border border-[var(--color-forest-border)] rounded-lg"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)]"
                    >
                      Save Pin
                    </button>
                  </div>
                </form>
              ) : (
                /* Matching Event Albums at this Location */
                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-slate-navy)]">
                    Field Activities Here ({selectedPin.albums.length})
                  </p>
                  {selectedPin.albums.length === 0 ? (
                    <p className="text-xs text-[var(--color-slate-navy-muted)] bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-lg p-3">
                      Custom presentation stop. Drag it anywhere on the map to help explain your team&apos;s journey.
                    </p>
                  ) : (
                    selectedPin.albums.map((alb) => {
                      const coverUrl =
                        alb.coverPhotoUrl ||
                        photos.find((p) => p.albumId === alb.id)?.imageUrl ||
                        '';
                      return (
                        <div
                          key={alb.id}
                          className="border border-[var(--color-ivory-border)] rounded-xl overflow-hidden bg-white hover:border-[var(--color-forest-green)] transition-colors"
                        >
                          {coverUrl && (
                            <div className="relative h-28 bg-[var(--color-forest-soft)] overflow-hidden">
                              <ResilientPhoto
                                src={coverUrl}
                                alt={alb.title}
                                accessToken={accessToken}
                                fallbackTitle={alb.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="p-3">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-muted-crimson)]">
                              {alb.program}
                            </p>
                            <p className="font-serif text-sm font-semibold text-[var(--color-slate-navy-ink)] mt-0.5">
                              {alb.title}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--color-slate-navy-muted)] tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="w-3 h-3" aria-hidden="true" />
                                {formatReadableDate(alb.eventDate)}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Users className="w-3 h-3" aria-hidden="true" />
                                {formatEventReachLabel(alb) || '0 reached'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setIsFullPreview(false);
                                onOpenAlbumReport(alb);
                              }}
                              className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[var(--color-muted-crimson)] hover:text-[var(--color-muted-crimson-dark)]"
                            >
                              <span>Open Album Report</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Footer Controls on Spotlight Card */}
            {!isViewOnly && !isEditingPin && (
              <div className="pt-3 border-t border-[var(--color-ivory-border)] flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => openEditForPin(selectedPin)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Customize Icon &amp; Text</span>
                </button>
                {selectedPin.isCustom ? (
                  <button
                    type="button"
                    onClick={() => handleHideOrRemovePin(selectedPin)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleHideOrRemovePin(selectedPin)}
                    title="Hide this location pin from the presentation map without deleting your album"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[var(--color-slate-navy-muted)] hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hide Pin</span>
                  </button>
                )}
              </div>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
