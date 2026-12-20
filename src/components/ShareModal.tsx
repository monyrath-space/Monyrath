import { useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Lock,
  MailCheck,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { NgoPage } from '../types';
import type { ViewerAccessRequest } from '../services/firestoreArchive';
import { buildShareUrl } from '../utils/reportLogic';

interface ShareModalProps {
  isOpen: boolean;
  page: NgoPage;
  isSignedIn: boolean;
  hasDrivePhotos: boolean;
  isUpdating: boolean;
  allowedViewerEmails: string[];
  pendingAccessRequests: ViewerAccessRequest[];
  onClose: () => void;
  onToggleSharing: (nextEnabled: boolean) => void;
  onRegenerateShareLink: () => Promise<void>;
  onPreviewViewOnly: () => void;
  onAddViewer: (email: string) => Promise<void>;
  onApproveRequest: (request: ViewerAccessRequest) => Promise<void>;
  onDeclineRequest: (request: ViewerAccessRequest) => Promise<void>;
  onRemoveViewer: (email: string) => void;
}

export function ShareModal({
  isOpen,
  page,
  isSignedIn,
  hasDrivePhotos,
  isUpdating,
  allowedViewerEmails,
  pendingAccessRequests,
  onClose,
  onToggleSharing,
  onRegenerateShareLink,
  onPreviewViewOnly,
  onAddViewer,
  onApproveRequest,
  onDeclineRequest,
  onRemoveViewer,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [viewerEmail, setViewerEmail] = useState('');

  if (!isOpen) return null;

  const shareUrl = buildShareUrl(window.location.origin, window.location.pathname, page.shareId);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked by the browser.
    }
  };

  const handleAddViewer = async () => {
    const email = viewerEmail.trim();
    if (!email) return;
    await onAddViewer(email);
    setViewerEmail('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="no-print fixed inset-0 z-50 bg-[var(--color-slate-navy-deep)]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[var(--color-forest-border)] rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 z-10 px-6 py-4 bg-[var(--color-slate-navy)] text-white border-b border-[var(--color-slate-navy-deep)] flex items-center justify-between">
          <h2 id="share-modal-title" className="font-serif text-xl font-semibold text-white">
            Restricted View-Only Sharing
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
          <div className="p-4 bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-[var(--color-slate-navy)] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-[var(--color-slate-navy-ink)]">
                  {page.isPublicShared ? 'Restricted share link is active' : 'Private — owner only'}
                </p>
                <p className="text-xs text-[var(--color-slate-navy-muted)] mt-1 leading-relaxed">
                  {page.isPublicShared
                    ? 'Visitors must sign in with Google. They can request access, and only Gmail addresses you approve can open this archive.'
                    : 'Enable the link to let approved Gmail accounts request and view this archive.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onToggleSharing(!page.isPublicShared)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors shrink-0 disabled:opacity-50 ${
                page.isPublicShared
                  ? 'bg-white border border-[var(--color-forest-border)] text-[var(--color-slate-navy)] hover:bg-[var(--color-ivory-soft)]'
                  : 'bg-[var(--color-muted-crimson)] text-white hover:bg-[var(--color-muted-crimson-dark)]'
              }`}
            >
              {isUpdating
                ? 'Updating...'
                : page.isPublicShared
                ? 'Disable Link'
                : 'Enable Link'}
            </button>
          </div>

          {!isSignedIn && (
            <p className="text-xs text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg p-3">
              Connect your Google account before creating a protected link or managing viewers.
            </p>
          )}

          {isSignedIn && hasDrivePhotos && (
            <p className="text-xs text-[var(--color-slate-navy-muted)] bg-[var(--color-ivory-soft)] border border-[var(--color-ivory-border)] rounded-lg p-3">
              Approved viewers receive reader access to the uploaded Drive photos. Removing a viewer also removes that Drive permission.
            </p>
          )}

          {page.isPublicShared && (
            <>
              <div>
                <label htmlFor="share-url-input" className="block text-xs font-semibold text-[var(--color-slate-navy)] mb-1.5">
                  Protected View-Only Share Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="share-url-input"
                    type="text"
                    readOnly
                    value={shareUrl}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-[var(--color-ivory-soft)] border border-[var(--color-forest-border)] rounded-lg text-[var(--color-slate-navy-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] transition-colors shrink-0"
                  >
                    {copied ? (
                      <><Check className="w-3.5 h-3.5 text-[var(--color-champagne-gold)]" aria-hidden="true" /><span>Copied</span></>
                    ) : (
                      <><Copy className="w-3.5 h-3.5" aria-hidden="true" /><span>Copy Link</span></>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void onRegenerateShareLink()}
                    title="Generate a fresh share link and retire the previous one"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /><span>Replace Link</span>
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-[var(--color-slate-navy-muted)] leading-relaxed">
                  Send this exact link (including <span className="font-mono text-[var(--color-slate-navy)]">?share=...</span>) — opening the main app URL without it loads a separate workspace. On phones or tablets, viewers should open it in Chrome or Safari (not inside Facebook or Messenger).
                </p>
              </div>

              <section className="rounded-lg border border-[var(--color-ivory-border)] overflow-hidden">
                <div className="px-4 py-3 bg-[var(--color-ivory-soft)] border-b border-[var(--color-ivory-border)] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--color-slate-navy)]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[var(--color-slate-navy)]">Approved viewers</h3>
                </div>
                <div className="p-4">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      value={viewerEmail}
                      onChange={(event) => setViewerEmail(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') void handleAddViewer();
                      }}
                      placeholder="person@gmail.com"
                      className="flex-1 px-3 py-2 text-sm border border-[var(--color-forest-border)] rounded-lg text-[var(--color-slate-navy-ink)]"
                    />
                    <button
                      type="button"
                      disabled={isUpdating || !viewerEmail.trim()}
                      onClick={() => void handleAddViewer()}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-sm font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] disabled:opacity-50"
                    >
                      <UserPlus className="w-4 h-4" aria-hidden="true" /> Add viewer
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    {allowedViewerEmails.length === 0 ? (
                      <p className="text-xs text-[var(--color-slate-navy-muted)]">No Gmail accounts are approved yet.</p>
                    ) : (
                      allowedViewerEmails.map((email) => (
                        <div key={email} className="flex items-center justify-between gap-3 rounded-lg bg-[var(--color-ivory-soft)] px-3 py-2">
                          <span className="text-sm text-[var(--color-slate-navy-ink)] break-all">{email}</span>
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => onRemoveViewer(email)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted-crimson)] hover:underline disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Remove
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>

              <section className="rounded-lg border border-[var(--color-ivory-border)] overflow-hidden">
                <div className="px-4 py-3 bg-[var(--color-ivory-soft)] border-b border-[var(--color-ivory-border)] flex items-center gap-2">
                  <MailCheck className="w-4 h-4 text-[var(--color-slate-navy)]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[var(--color-slate-navy)]">Pending access requests</h3>
                </div>
                <div className="p-4 space-y-2">
                  {pendingAccessRequests.length === 0 ? (
                    <p className="text-xs text-[var(--color-slate-navy-muted)]">No pending requests.</p>
                  ) : (
                    pendingAccessRequests.map((request) => (
                      <div key={request.userId} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-lg bg-[var(--color-ivory-soft)] px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[var(--color-slate-navy-ink)] truncate">{request.email}</p>
                          {request.displayName && <p className="text-xs text-[var(--color-slate-navy-muted)] truncate">{request.displayName}</p>}
                        </div>
                        <div className="flex gap-2 shrink-0">
                          <button type="button" disabled={isUpdating} onClick={() => void onApproveRequest(request)} className="px-3 py-1.5 text-xs font-semibold text-white bg-[var(--color-slate-navy)] rounded-lg hover:bg-[var(--color-slate-navy-deep)] disabled:opacity-50">Approve</button>
                          <button type="button" disabled={isUpdating} onClick={() => void onDeclineRequest(request)} className="px-3 py-1.5 text-xs font-semibold text-[var(--color-slate-navy-muted)] bg-white border border-[var(--color-forest-border)] rounded-lg hover:bg-[var(--color-ivory-soft)] disabled:opacity-50">Decline</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          <div className="pt-3 border-t border-[var(--color-ivory-border)] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => { onClose(); onPreviewViewOnly(); }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[var(--color-muted-crimson-dark)] bg-[var(--color-crimson-soft)] border border-[var(--color-crimson-border)] rounded-lg hover:bg-[var(--color-crimson-soft-hover)] transition-colors"
            >
              <Eye className="w-4 h-4" aria-hidden="true" /><span>Preview View-Only Page</span>
            </button>
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-semibold text-[var(--color-slate-navy)] bg-[var(--color-forest-soft)] rounded-lg hover:bg-[var(--color-forest-soft-hover)] transition-colors">Done</button>
          </div>
        </div>
      </div>
    </div>
  );
}
