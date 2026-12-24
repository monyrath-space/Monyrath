import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Upload, X } from 'lucide-react';
import type { NgoPage } from '../types';
import {
  getPageCoverImageUrls,
  isSafeUploadImageFile,
  MAX_COVER_IMAGES,
  normalizeCoverImageUrls,
} from '../utils/reportLogic';
import { ResilientPhoto } from './ResilientPhoto';

interface EditPageModalProps {
  isOpen: boolean;
  page: NgoPage;
  isSaving: boolean;
  hasDriveToken: boolean;
  accessToken?: string | null;
  onClose: () => void;
  onSave: (updates: {
    name: string;
    tagline: string;
    mission: string;
    headquarters: string;
    reportingNote?: string;
    coverImageUrl: string;
    coverFile?: File;
    coverImageUrls?: string[];
    coverFiles?: File[];
    logoUrl: string;
    logoFile?: File;
  }) => Promise<boolean | void>;
}

export function EditPageModal({
  isOpen,
  page,
  isSaving,
  hasDriveToken,
  accessToken = null,
  onClose,
  onSave,
}: EditPageModalProps) {
  const [name, setName] = useState(page.name);
  const [tagline, setTagline] = useState(page.tagline);
  const [mission, setMission] = useState(page.mission);
  const [headquarters, setHeadquarters] = useState(page.headquarters);
  const [reportingNote, setReportingNote] = useState(page.reportingNote ?? '');
  const [coverUrlsText, setCoverUrlsText] = useState(() =>
    getPageCoverImageUrls(page).join('\n')
  );
  const [coverFiles, setCoverFiles] = useState<File[]>([]);
  const [coverPreviewUrls, setCoverPreviewUrls] = useState<string[]>([]);
  const coverPreviewUrlsRef = useRef<string[]>([]);
  const [logoUrl, setLogoUrl] = useState(page.logoUrl ?? '');
  const [logoFile, setLogoFile] = useState<File | undefined>(undefined);
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(page.name);
    setTagline(page.tagline);
    setMission(page.mission);
    setHeadquarters(page.headquarters);
    setReportingNote(page.reportingNote ?? '');
    setCoverUrlsText(getPageCoverImageUrls(page).join('\n'));
    setCoverFiles([]);
    setCoverPreviewUrls([]);
    coverPreviewUrlsRef.current = [];
    setLogoUrl(page.logoUrl ?? '');
    setLogoFile(undefined);
    setLogoPreviewUrl(null);
    setError(null);
  }, [isOpen, page]);

  useEffect(() => {
    return () => {
      coverPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    };
  }, [logoPreviewUrl]);

  const clearPendingCoverPreviews = () => {
    coverPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    coverPreviewUrlsRef.current = [];
    setCoverPreviewUrls([]);
    setCoverFiles([]);
  };

  const handleClose = () => {
    clearPendingCoverPreviews();
    onClose();
  };

  if (!isOpen) return null;

  const handleCoverFileChange = (fileList: FileList | null) => {
    const selected = Array.from(fileList ?? []);
    if (selected.length === 0) return;
    for (const file of selected) {
      const check = isSafeUploadImageFile(file, 15 * 1024 * 1024);
      if (!check.ok) {
        setError(check.reason || 'Please select JPG, PNG, or WebP image files for the cover slideshow.');
        return;
      }
    }
    const currentUrls = normalizeCoverImageUrls(
      coverUrlsText.split(/\r?\n/),
      ''
    );
    const availableSlots = MAX_COVER_IMAGES - currentUrls.length - coverFiles.length;
    if (availableSlots <= 0) {
      setError(`You can keep up to ${MAX_COVER_IMAGES} cover photos.`);
      return;
    }
    const accepted = selected.slice(0, availableSlots);
    const newPreviewUrls = accepted.map((file) => URL.createObjectURL(file));
    setError(null);
    setCoverFiles((current) => [...current, ...accepted]);
    setCoverPreviewUrls((current) => {
      const next = [...current, ...newPreviewUrls];
      coverPreviewUrlsRef.current = next;
      return next;
    });
  };

  const removePendingCoverFile = (index: number) => {
    setCoverFiles((current) => current.filter((_, currentIndex) => currentIndex !== index));
    setCoverPreviewUrls((current) => {
      const next = current.filter((_, currentIndex) => currentIndex !== index);
      const removed = current[index];
      if (removed) URL.revokeObjectURL(removed);
      coverPreviewUrlsRef.current = next;
      return next;
    });
  };

  const removeSavedCover = (index: number) => {
    const savedCovers = normalizeCoverImageUrls(coverUrlsText.split(/\r?\n/), '');
    if (savedCovers.length + coverFiles.length <= 1) {
      setError('Keep at least one cover image for the website header. Add a replacement first.');
      return;
    }
    setError(null);
    setCoverUrlsText(savedCovers.filter((_, currentIndex) => currentIndex !== index).join('\n'));
  };

  const handleLogoFileChange = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    const logoCheck = isSafeUploadImageFile(file, 15 * 1024 * 1024);
    if (!logoCheck.ok) {
      setError(logoCheck.reason || 'Please pick a JPG, PNG, or WebP image for the organization logo.');
      return;
    }
    setError(null);
    setLogoFile(file);
    if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    setLogoPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Organization name is required.');
      return;
    }
    const coverImageUrls = normalizeCoverImageUrls(coverUrlsText.split(/\r?\n/), '');
    if (coverImageUrls.length + coverFiles.length === 0) {
      setError('Keep at least one cover image for the website header.');
      return;
    }
    if (coverImageUrls.length + coverFiles.length > MAX_COVER_IMAGES) {
      setError(`You can keep up to ${MAX_COVER_IMAGES} cover photos.`);
      return;
    }
    setError(null);
    try {
      const saved = await onSave({
        name: name.trim(),
        tagline: tagline.trim(),
        mission: mission.trim(),
        headquarters: headquarters.trim(),
        reportingNote: reportingNote.trim(),
        coverImageUrl: coverImageUrls[0] || page.coverImageUrl,
        coverImageUrls,
        coverFiles,
        logoUrl: logoUrl.trim(),
        logoFile,
      });
      if (saved === false) {
        setError('Connect Google Drive & Sheets first to upload cover/logo files, or paste an image URL.');
        return;
      }
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save page settings.');
    }
  };

  const displayedLogo = logoPreviewUrl || logoUrl;
  const listedCoverUrls = normalizeCoverImageUrls(coverUrlsText.split(/\r?\n/), '');
  const displayedCoverUrl = coverPreviewUrls[0] || listedCoverUrls[0] || page.coverImageUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-page-title"
      className="no-print fixed inset-0 z-50 glass-modal-backdrop flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="glass-modal-panel rounded-2xl max-w-lg w-full overflow-hidden my-8">
        <div className="px-6 py-4 bg-gradient-to-r from-[#1c3043] via-[#1f5d52] to-[#1b7a8c] text-white border-b border-white/15 flex items-center justify-between">
          <h2 id="edit-page-title" className="font-serif text-xl font-semibold text-white">
            Edit NGO Page Details
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close page settings"
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          {error && (
            <div className="p-3 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          {/* Cover Slideshow */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cover Slideshow
            </span>
            <div className="relative h-28 w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200 mb-2">
              <ResilientPhoto
                src={displayedCoverUrl}
                alt="First cover preview"
                accessToken={coverPreviewUrls.length > 0 ? null : accessToken}
                className="w-full h-full object-cover"
                disableWatermark
              />
              <label className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white/95 hover:bg-white rounded-lg shadow-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Cover Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    handleCoverFileChange(e.target.files);
                    e.currentTarget.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
            <p className="mb-1.5 text-[11px] leading-relaxed text-slate-500">
              Add up to {MAX_COVER_IMAGES} images. They change automatically every 6 seconds; the first item starts the slideshow.
            </p>
            {listedCoverUrls.length > 0 && (
              <div className="mb-2">
                <p className="mb-1.5 text-[11px] font-semibold text-[var(--color-slate-navy)]">
                  Current cover photos ({listedCoverUrls.length}) — remove a photo to take it out of the slideshow.
                </p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {listedCoverUrls.map((url, index) => (
                    <div key={url} className="relative overflow-hidden rounded-md border border-[var(--color-forest-border)] bg-slate-100 aspect-[16/9]">
                      <ResilientPhoto
                        src={url}
                        alt={`Current cover ${index + 1}`}
                        accessToken={accessToken}
                        className="h-full w-full object-cover"
                        disableWatermark
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-[var(--color-slate-navy-deep)]/80 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {index === 0 ? 'Starts' : index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSavedCover(index)}
                        aria-label={`Remove cover ${index + 1}`}
                        title="Remove from slideshow"
                        className="absolute right-1 top-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-sm hover:bg-red-50 hover:text-red-700"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <label htmlFor="ngo-cover-urls" className="sr-only">
              Add cover image URLs, one per line
            </label>
            <textarea
              id="ngo-cover-urls"
              aria-label="Add cover image URLs, one per line"
              rows={Math.min(5, Math.max(2, listedCoverUrls.length || 2))}
              value={coverUrlsText}
              onChange={(e) => setCoverUrlsText(e.target.value)}
              placeholder="Optional: paste additional cover image URLs, one per line..."
              maxLength={MAX_COVER_IMAGES * 1001}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
            <p className="mt-1 text-[10px] leading-relaxed text-slate-500">
              To replace a cover, add the new photo first, remove the old one, then save. Removing a cover only removes it from this slideshow; it does not delete the original photo from Google Drive or an event album.
            </p>
            {coverFiles.length > 0 && (
              <div className="mt-2 space-y-1.5">
                <p className="text-[11px] font-semibold text-[var(--color-slate-navy)]">
                  New cover photos to upload ({coverFiles.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {coverFiles.map((file, index) => (
                    <div
                      key={`${file.name}_${index}`}
                      className="flex max-w-full items-center gap-1.5 px-2 py-1 text-[11px] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-md"
                    >
                      <span className="truncate max-w-44" title={file.name}>{file.name}</span>
                      <button
                        type="button"
                        onClick={() => removePendingCoverFile(index)}
                        aria-label={`Remove ${file.name} from new cover photos`}
                        className="text-[var(--color-slate-navy-muted)] hover:text-red-700 font-bold"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Organization Logo / Avatar Preview + Replace */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Organization Logo / Avatar
            </span>
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-slate-navy)] overflow-hidden flex items-center justify-center shrink-0">
                {displayedLogo ? (
                  <ResilientPhoto
                    src={displayedLogo}
                    alt="Organization logo preview"
                    accessToken={logoPreviewUrl ? null : accessToken}
                    className="w-full h-full object-cover"
                    disableWatermark
                  />
                ) : (
                  <span className="text-xs font-semibold text-white">Default</span>
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{logoFile ? logoFile.name : 'Upload / Replace Logo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleLogoFileChange(e.target.files)}
                      className="sr-only"
                    />
                  </label>
                  {(logoUrl || logoFile) && (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoUrl('');
                        setLogoFile(undefined);
                        if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
                        setLogoPreviewUrl(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-300 rounded-lg"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset Emblem</span>
                    </button>
                  )}
                </div>
                <input
                  id="ngo-logo-url"
                  type="text"
                  aria-label="Logo image URL"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="Or paste logo image URL..."
                  maxLength={1000}
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
                />
              </div>
            </div>
            {(coverFiles.length > 0 || logoFile) && (
              <p className={`mt-1.5 text-[11px] font-medium ${hasDriveToken ? 'text-[var(--color-slate-navy)]' : 'text-[var(--color-muted-crimson-dark)]'}`}>
                {hasDriveToken
                  ? 'Selected image file(s) will upload to your Google Drive folder when saved.'
                  : 'Connect Google Drive & Sheets first so uploaded files save permanently, or paste an image URL above.'}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="ngo-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Organization / Page Name *
            </label>
            <input
              id="ngo-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={120}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>
          <div>
            <label htmlFor="ngo-tagline" className="block text-xs font-semibold text-slate-700 mb-1.5">
              One-Line Tagline
            </label>
            <input
              id="ngo-tagline"
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              maxLength={220}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>
          <div>
            <label htmlFor="ngo-hq" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Region / Headquarters
            </label>
            <input
              id="ngo-hq"
              type="text"
              value={headquarters}
              onChange={(e) => setHeadquarters(e.target.value)}
              maxLength={160}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>
          <div>
            <label htmlFor="ngo-mission" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mission &amp; Annual Report Overview
            </label>
            <textarea
              id="ngo-mission"
              rows={3}
              value={mission}
              onChange={(e) => setMission(e.target.value)}
              maxLength={1200}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Keep this focused on your mission statement — live reach totals update automatically from your Events.
            </p>
          </div>
          <div>
            <label
              htmlFor="ngo-reporting-note"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Reporting Note (Optional)
            </label>
            <textarea
              id="ngo-reporting-note"
              rows={2}
              value={reportingNote}
              onChange={(e) => setReportingNote(e.target.value)}
              placeholder="Leave blank to automatically generate a live methodology note from your archived events."
              maxLength={600}
              className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[var(--color-slate-navy)]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[var(--color-ivory-border)]">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-sm font-medium text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[var(--color-muted-crimson)] rounded-lg hover:bg-[var(--color-muted-crimson-dark)]"
            >
              {isSaving ? 'Saving...' : 'Save Page Info'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
