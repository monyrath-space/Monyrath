import { HeartHandshake, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import type { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { isRestrictedInAppBrowser } from '../utils/reportLogic';

interface ArchiveWelcomeGateProps {
  authReady: boolean;
  user: User | null;
  isSigningIn: boolean;
  message?: string | null;
  onViewerSignIn: () => void;
  onOwnerSignIn: () => void;
  onSignOut: () => void;
}

/**
 * The plain site address deliberately contains no archive content. Invited
 * readers enter through their protected ?share= link; this screen gives the
 * owner a safe management sign-in and keeps the public entry point welcoming.
 */
export function ArchiveWelcomeGate({
  authReady,
  user,
  isSigningIn,
  message,
  onViewerSignIn,
  onOwnerSignIn,
  onSignOut,
}: ArchiveWelcomeGateProps) {
  const inAppBrowser =
    typeof navigator !== 'undefined' && isRestrictedInAppBrowser(navigator.userAgent);
  const showLoading = !authReady;

  return (
    <main className="min-h-screen bg-[var(--color-warm-ivory)] px-4 py-8 sm:p-8 lg:p-12">

      <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-3xl border border-[var(--color-forest-border)] bg-white shadow-xl shadow-[var(--color-slate-navy)]/10 lg:grid-cols-[1.06fr_.94fr]">
          <div className="bg-[var(--color-slate-navy)] p-8 text-white sm:p-12">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 shadow-sm">
              <HeartHandshake className="h-6 w-6 text-[var(--color-champagne-gold)]" aria-hidden="true" />
            </div>
            <p className="mt-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-forest-soft)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Private community archive
            </p>
            <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight sm:text-4xl">
              Welcome to NGO Field Work Update
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-white/85">
              Thank you for taking an interest in the people and communities behind this work.
              This space protects field stories, photographs, and reports with secure Google sign-in.
            </p>
            <div className="mt-9 space-y-3 border-t border-white/15 pt-7 text-sm text-white/80">
              <p className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-champagne-gold)]" aria-hidden="true" />
                Approved visitors can view the archive using their personal invitation link.
              </p>
              <p className="flex items-start gap-2.5">
                <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-champagne-gold)]" aria-hidden="true" />
                No events, photos, reports, or people are shown before access is verified.
              </p>
            </div>
          </div>

          <div className="flex items-center p-7 sm:p-12">
            <div className="w-full text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)]">
                <LockKeyhole className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-semibold text-[var(--color-slate-navy-ink)]">
                {showLoading
                  ? 'Checking your secure session'
                  : user
                  ? 'Your invitation link is needed'
                  : 'Sign in securely'}
              </h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
                {showLoading
                  ? 'Please wait a moment.'
                  : user
                  ? 'You are signed in, but this main address does not reveal the archive. Open the protected invitation link sent by the owner to view it or request access.'
                  : 'Sign in with the Gmail address that received an invitation. The archive owner controls who can view it.'}
              </p>

              {message && (
                <p className="mt-5 rounded-xl border border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)] px-3 py-2.5 text-left text-xs leading-relaxed text-[var(--color-muted-crimson-dark)]">
                  {message}
                </p>
              )}

              {!showLoading && !user && inAppBrowser && (
                <div className="mt-5 rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] px-3 py-3 text-left text-xs leading-relaxed text-[var(--color-slate-navy)]">
                  <p className="font-semibold">Open the invitation in Chrome or Safari</p>
                  <p className="mt-1 text-[var(--color-slate-navy-muted)]">
                    Some in-app browsers block Google sign-in. Copy the invitation link and open it in Chrome or Safari.
                  </p>
                </div>
              )}

              {!showLoading && !user && (
                <div className="mt-7 space-y-4">
                  <GoogleSignInButton
                    onClick={onViewerSignIn}
                    disabled={isSigningIn}
                    label={isSigningIn ? 'Signing in...' : 'Sign in with Google'}
                  />
                  <div className="border-t border-[var(--color-ivory-border)] pt-4">
                    <p className="text-xs text-[var(--color-slate-navy-muted)]">Archive owner?</p>
                    <button
                      type="button"
                      onClick={onOwnerSignIn}
                      disabled={isSigningIn}
                      className="mt-2 text-xs font-semibold text-[var(--color-slate-navy)] underline decoration-[var(--color-muted-crimson)]/60 underline-offset-4 hover:text-[var(--color-muted-crimson)] disabled:opacity-50"
                    >
                      Sign in to manage the archive
                    </button>
                  </div>
                </div>
              )}

              {!showLoading && user && (
                <>
                  <p className="mt-6 text-xs text-[var(--color-slate-navy-muted)]">
                    Signed in as <span className="font-semibold text-[var(--color-slate-navy)]">{user.email}</span>
                  </p>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="mt-5 text-xs font-semibold text-[var(--color-slate-navy)] hover:text-[var(--color-muted-crimson)] hover:underline"
                  >
                    Use a different Google account
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
