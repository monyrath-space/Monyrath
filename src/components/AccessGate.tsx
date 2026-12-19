import { useState } from 'react';
import { Check, Copy, LockKeyhole, MailCheck, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { isRestrictedInAppBrowser } from '../utils/reportLogic';

interface AccessGateProps {
  authReady: boolean;
  user: User | null;
  isSigningIn: boolean;
  isLoading: boolean;
  requestSent: boolean;
  message?: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  onRequestAccess: () => void;
}

export function AccessGate({
  authReady,
  user,
  isSigningIn,
  isLoading,
  requestSent,
  message,
  onSignIn,
  onSignOut,
  onRequestAccess,
}: AccessGateProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const showLoading = !authReady || isLoading;
  const inAppBrowser =
    typeof navigator !== 'undefined' && isRestrictedInAppBrowser(navigator.userAgent);

  const handleCopyCurrentLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Clipboard may be blocked inside restricted WebViews.
    }
  };

  return (
    <main className="min-h-screen bg-[#F3F6F8] flex items-center justify-center p-6">
      <section className="max-w-md w-full bg-white border border-[#DCE4EC] rounded-2xl shadow-sm p-8 text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#E9F0F6] text-[#163A59] flex items-center justify-center">
          {requestSent ? (
            <MailCheck className="w-6 h-6" aria-hidden="true" />
          ) : (
            <LockKeyhole className="w-6 h-6" aria-hidden="true" />
          )}
        </div>
        <h1 className="mt-4 font-serif text-2xl font-semibold text-[#122334]">
          {showLoading
            ? 'Checking secure access'
            : requestSent
            ? 'Access request sent'
            : user
            ? 'This archive needs approval'
            : 'Sign in to view this archive'}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#4B5E71]">
          {showLoading
            ? 'Please wait while we verify this share link.'
            : requestSent
            ? 'The archive owner can approve your Gmail address from their viewer list. Return to this same link after they approve you.'
            : user
            ? 'You are signed in. Send an access request to the archive owner, who can approve or remove viewers at any time.'
            : 'This is a restricted view-only archive. Sign in with the Google account you want the owner to approve.'}
        </p>

        {message && (
          <p className="mt-4 rounded-lg border border-[#F4CFA3] bg-[#FEF4E6] px-3 py-2 text-xs leading-relaxed text-[#8E3D05]">
            {message}
          </p>
        )}

        {!showLoading && !user && inAppBrowser && (
          <div className="mt-4 rounded-lg border border-[#C9D8E6] bg-[#E9F0F6] px-3 py-2.5 text-left text-xs leading-relaxed text-[#163A59]">
            <p className="font-semibold">Open in Chrome or Safari to sign in</p>
            <p className="mt-1 text-[#4B5E71]">
              In-app browsers (like Facebook or Messenger) block Google sign-in storage. Copy this link and paste it into Chrome or Safari.
            </p>
          </div>
        )}

        {!showLoading && !user && (
          <div className="mt-6 flex flex-col items-center gap-3">
            <GoogleSignInButton
              onClick={onSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
            />
            <button
              type="button"
              onClick={() => void handleCopyCurrentLink()}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#163A59] hover:underline"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                  <span>Link copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copy link to open in Chrome or Safari</span>
                </>
              )}
            </button>
          </div>
        )}

        {!showLoading && user && (
          <>
            <p className="mt-5 text-xs text-[#4B5E71]">
              Signed in as <span className="font-semibold text-[#163A59]">{user.email}</span>
            </p>
            {!requestSent && (
              <button
                type="button"
                onClick={onRequestAccess}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#163A59] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2B44]"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Request view access
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="mt-4 block w-full text-xs font-semibold text-[#4B5E71] hover:text-[#163A59] hover:underline"
            >
              Use a different Google account
            </button>
          </>
        )}
      </section>
    </main>
  );
}
