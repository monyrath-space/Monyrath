import { useEffect, useState } from 'react';
import { RotateCcw, Upload, X } from 'lucide-react';
import type { NgoPage } from '../types';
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
  const [coverImageUrl, setCoverImageUrl] = useState(page.coverImageUrl);
  const [coverFile, setCoverFile] = useState<File | undefined>(undefined);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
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
    setCoverImageUrl(page.coverImageUrl);
    setCoverFile(undefined);
    setCoverPreviewUrl(null);
    setLogoUrl(page.logoUrl ?? '');
    setLogoFile(undefined);
    setLogoPreviewUrl(null);
    setError(null);
  }, [isOpen, page]);

  useEffect(() => {
    return () => {
      if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
      if (logoPreviewUrl) URL.revokeObjectURL(logoPreviewUrl);
    };
  }, [coverPreviewUrl, logoPreviewUrl]);

  if (!isOpen) return null;

  const handleCoverFileChange = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please pick a JPG, PNG, or WebP image for the cover banner.');
      return;
    }
    setError(null);
    setCoverFile(file);
    if (coverPreviewUrl) URL.revokeObjectURL(coverPreviewUrl);
    setCoverPreviewUrl(URL.createObjectURL(file));
  };

  const handleLogoFileChange = (fileList: FileList | null) => {
    const file = fileList?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please pick a JPG, PNG, or WebP image for the organization logo.');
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
    setError(null);
    try {
      const saved = await onSave({
        name: name.trim(),
        tagline: tagline.trim(),
        mission: mission.trim(),
        headquarters: headquarters.trim(),
        reportingNote: reportingNote.trim(),
        coverImageUrl: coverImageUrl.trim() || page.coverImageUrl,
        coverFile,
        logoUrl: logoUrl.trim(),
        logoFile,
      });
      if (saved === false) {
        setError('Connect Google Drive & Sheets first to upload cover/logo files, or paste an image URL.');
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save page settings.');
    }
  };

  const displayedLogo = logoPreviewUrl || logoUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-page-title"
      className="no-print fixed inset-0 z-50 bg-[#0F2B44]/60 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-[#C9D8E6] rounded-xl max-w-lg w-full shadow-xl overflow-hidden my-8">
        <div className="px-6 py-4 bg-[#163A59] text-white border-b border-[#0F2B44] flex items-center justify-between">
          <h2 id="edit-page-title" className="font-serif text-xl font-semibold text-white">
            Edit NGO Page Details
          </h2>
          <button
            type="button"
            onClick={onClose}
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

          {/* Cover Photo Preview + Replace */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Cover Banner Image
            </span>
            <div className="relative h-28 w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200 mb-2">
              <ResilientPhoto
                src={coverPreviewUrl || coverImageUrl}
                alt="Cover preview"
                accessToken={coverPreviewUrl ? null : accessToken}
                className="w-full h-full object-cover"
              />
              <label className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white/95 hover:bg-white rounded-lg shadow-sm cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{coverFile ? coverFile.name : 'Replace Cover'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleCoverFileChange(e.target.files)}
                  className="sr-only"
                />
              </label>
            </div>
            <input
              id="ngo-cover-url"
              type="text"
              aria-label="Cover image URL"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="Or paste cover image URL..."
              maxLength={1000}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
            />
          </div>

          {/* Organization Logo / Avatar Preview + Replace */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Organization Logo / Avatar
            </span>
            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-xl border border-[#C9D8E6] bg-[#163A59] overflow-hidden flex items-center justify-center shrink-0">
                {displayedLogo ? (
                  <ResilientPhoto
                    src={displayedLogo}
                    alt="Organization logo preview"
                    accessToken={logoPreviewUrl ? null : accessToken}
                    className="w-full h-full object-cover"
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
                  className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
                />
              </div>
            </div>
            {(coverFile || logoFile) && (
              <p className={`mt-1.5 text-[11px] font-medium ${hasDriveToken ? 'text-[#163A59]' : 'text-[#8E3D05]'}`}>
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
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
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
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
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
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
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
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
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
              className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#163A59]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#DCE4EC]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#163A59] bg-[#E9F0F6] rounded-lg hover:bg-[#DCE7F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#B45309] rounded-lg hover:bg-[#964206]"
            >
              {isSaving ? 'Saving...' : 'Save Page Info'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
