import { useState } from 'react';
import { Check, Copy, LockKeyhole, MailCheck, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ThemeToggleButton } from './ThemeToggleButton';
import { isRestrictedInAppBrowser } from '../utils/reportLogic';
import type { ThemeMode } from '../utils/theme';

interface AccessGateProps {
  authReady: boolean;
  user: User | null;
  isSigningIn: boolean;
  isLoading: boolean;
  requestSent: boolean;
  message?: string | null;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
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
  theme = 'light',
  onToggleTheme,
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
    <main className="relative min-h-screen overflow-hidden flex items-center justify-center p-4 sm:p-6">
      <div className="ambient-backdrop no-print" aria-hidden="true">
        <div className="ambient-orb ambient-orb-emerald" />
        <div className="ambient-orb ambient-orb-gold" />
        <div className="ambient-orb ambient-orb-rose" />
        <div className="ambient-orb ambient-orb-teal" />
      </div>

      {onToggleTheme && (
        <div className="fixed top-4 right-4 z-20 sm:top-6 sm:right-6">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} showLabel />
        </div>
      )}

      <section className="relative z-10 glass-card-strong animate-enter max-w-md w-full overflow-hidden rounded-3xl text-center">
        <div className="accent-stripe-top w-full" aria-hidden="true" />
        <div className="p-8 sm:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-rose-tint)]">Private visitor access</p>
          <div className="mt-4 mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#2a9d74]/22 via-[#1b7a8c]/18 to-[#d99130]/22 border border-white/80 dark:border-white/18 text-[var(--color-slate-navy)] flex items-center justify-center shadow-md">
            {requestSent ? (
              <MailCheck className="w-6 h-6 text-[var(--color-emerald-glow)]" aria-hidden="true" />
            ) : (
              <LockKeyhole className="w-6 h-6 text-[var(--color-teal-mist)]" aria-hidden="true" />
            )}
          </div>
          <h1 className="mt-4 font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
            {showLoading
              ? 'Checking secure access'
              : requestSent
              ? 'Access request sent'
              : user
              ? 'This archive needs approval'
              : 'Welcome to NGO Field Work Update'}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
            {showLoading
              ? 'Please wait while we verify this share link.'
              : requestSent
              ? 'The archive owner can approve your Gmail address from their viewer list. Return to this same link after they approve you.'
              : user
              ? 'You are signed in. Send an access request to the archive owner, who can approve or remove viewers at any time.'
              : 'Thank you for your interest in this community work. Sign in with the Gmail address you want the archive owner to approve.'}
          </p>

          {message && (
            <p className="mt-4 rounded-xl border border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)]/90 px-3 py-2 text-xs leading-relaxed text-[var(--color-muted-crimson-dark)]">
              {message}
            </p>
          )}

          {!showLoading && !user && inAppBrowser && (
            <div className="mt-4 rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)]/85 px-3 py-2.5 text-left text-xs leading-relaxed text-[var(--color-slate-navy)]">
              <p className="font-semibold">Open in Chrome or Safari to sign in</p>
              <p className="mt-1 text-[var(--color-slate-navy-muted)]">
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-teal-mist)] hover:text-[var(--color-slate-navy)] hover:underline transition-colors cursor-pointer"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[var(--color-emerald-glow)]" aria-hidden="true" />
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
              <p className="mt-5 text-xs text-[var(--color-slate-navy-muted)]">
                Signed in as <span className="font-semibold text-[var(--color-slate-navy)]">{user.email}</span>
              </p>
              {!requestSent && (
                <button
                  type="button"
                  onClick={onRequestAccess}
                  className="btn-gradient-navy mt-4 inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  Request view access
                </button>
              )}
              <button
                type="button"
                onClick={onSignOut}
                className="mt-4 block w-full text-xs font-semibold text-[var(--color-slate-navy-muted)] hover:text-[var(--color-rose-tint)] hover:underline transition-colors cursor-pointer"
              >
                Use a different Google account
              </button>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
