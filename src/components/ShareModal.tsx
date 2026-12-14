import { useState } from 'react';
import { Check, Copy, Eye, Globe, Lock, RefreshCw, X } from 'lucide-react';
import type { NgoPage } from '../types';
import { buildShareUrl } from '../utils/reportLogic';

interface ShareModalProps {
  isOpen: boolean;
  page: NgoPage;
  isSignedIn: boolean;
  hasDrivePhotos: boolean;
  isUpdating: boolean;
  onClose: () => void;
  onToggleSharing: (nextEnabled: boolean) => void;
  onRegenerateShareLink: () => Promise<void>;
  onPreviewViewOnly: () => void;
}

export function ShareModal({
  isOpen,
  page,
  isSignedIn,
  hasDrivePhotos,
  isUpdating,
  onClose,
  onToggleSharing,
  onRegenerateShareLink,
  onPreviewViewOnly,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const shareUrl = buildShareUrl(window.location.origin, window.location.pathname, page.shareId);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="no-print fixed inset-0 z-50 bg-[#0F2B44]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#C9D8E6] rounded-xl max-w-lg w-full shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#163A59] text-white border-b border-[#0F2B44] flex items-center justify-between">
          <h2 id="share-modal-title" className="font-serif text-xl font-semibold text-white">
            Share View-Only NGO Report
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share settings"
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {page.isPublicShared ? (
                <Globe className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <Lock className="w-5 h-5 text-[#163A59] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <div>
                <p className="text-sm font-semibold text-[#122334]">
                  {page.isPublicShared
                    ? 'View-only sharing is enabled'
                    : 'Private — Personal use only'}
                </p>
                <p className="text-xs text-[#4B5E71] mt-1 leading-relaxed">
                  {page.isPublicShared
                    ? 'Anyone with the link below can view albums, dates, places, and print the annual summary. Editing and uploading remain locked to your account.'
                    : 'Only your signed-in account can view or manage these albums. Enable sharing to generate a read-only visitor link.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onToggleSharing(!page.isPublicShared)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 ${
                page.isPublicShared
                  ? 'bg-white border border-[#C9D8E6] text-[#163A59] hover:bg-[#F2F6FA]'
                  : 'bg-[#B45309] text-white hover:bg-[#964206]'
              }`}
            >
              {isUpdating
                ? 'Updating...'
                : page.isPublicShared
                ? 'Make Private'
                : 'Enable Share Link'}
            </button>
          </div>

          {!isSignedIn && (
            <p className="text-xs text-[#8E3D05] bg-[#FEF4E6] border border-[#F4CFA3] rounded-lg p-3">
              You are currently previewing with sample data. Connect Google Drive to save your own albums to the cloud and publish a live shareable URL for external donors or partners.
            </p>
          )}

          {isSignedIn && hasDrivePhotos && !page.isPublicShared && (
            <p className="text-xs text-[#4B5E71]">
              Enabling sharing will ask for your confirmation before setting view-only Drive reader permissions on uploaded event photos.
            </p>
          )}

          {page.isPublicShared && (
            <div>
              <label
                htmlFor="share-url-input"
                className="block text-xs font-semibold text-[#163A59] mb-1.5"
              >
                View-Only Share Link
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="share-url-input"
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#F2F6FA] border border-[#C9D8E6] rounded-lg text-[#122334]"
                />
                <button
                  type="button"
                  onClick={() => {
                    void handleCopy();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#163A59] rounded-lg hover:bg-[#0F2B44] transition-colors shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => {
                    void onRegenerateShareLink();
                  }}
                  title="Generate a fresh share link and retire the previous one"
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#163A59] bg-[#E9F0F6] border border-[#C9D8E6] rounded-lg hover:bg-[#DCE7F2] transition-colors disabled:opacity-50 shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Replace Link</span>
                </button>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#DCE4EC] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreviewViewOnly();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#8E3D05] bg-[#FEF4E6] border border-[#F4CFA3] rounded-lg hover:bg-[#FDE9CE] transition-colors"
            >
              <Eye className="w-4 h-4" aria-hidden="true" />
              <span>Preview View-Only Page</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-[#163A59] bg-[#E9F0F6] rounded-lg hover:bg-[#DCE7F2] transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
