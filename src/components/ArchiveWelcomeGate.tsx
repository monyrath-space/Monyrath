import { Eye, HeartHandshake, LockKeyhole, ShieldCheck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ThemeToggleButton } from './ThemeToggleButton';
import { isRestrictedInAppBrowser } from '../utils/reportLogic';
import type { ThemeMode } from '../utils/theme';

interface ArchiveWelcomeGateProps {
  authReady: boolean;
  user: User | null;
  isSigningIn: boolean;
  message?: string | null;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onViewerSignIn: () => void;
  onOwnerSignIn: () => void;
  onSignOut: () => void;
  onExplorePreview?: () => void;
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
  theme = 'light',
  onToggleTheme,
  onViewerSignIn,
  onOwnerSignIn,
  onSignOut,
  onExplorePreview,
}: ArchiveWelcomeGateProps) {
  const inAppBrowser =
    typeof navigator !== 'undefined' && isRestrictedInAppBrowser(navigator.userAgent);
  const showLoading = !authReady;

  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-4 sm:p-8 lg:p-12">
      <div className="ambient-backdrop no-print" aria-hidden="true">
        <div className="ambient-orb ambient-orb-emerald" />
        <div className="ambient-orb ambient-orb-gold" />
        <div className="ambient-orb ambient-orb-rose" />
        <div className="ambient-orb ambient-orb-teal" />
      </div>

      {onToggleTheme && (
        <div className="relative z-20 mx-auto mb-3 flex max-w-5xl justify-end">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} showLabel />
        </div>
      )}

      <section className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] sm:min-h-[calc(100vh-7rem)] max-w-5xl items-center justify-center">
        <div className="glass-card-strong animate-enter grid w-full overflow-hidden rounded-3xl lg:grid-cols-[1.06fr_.94fr]">
          <div className="relative overflow-hidden bg-gradient-to-br from-[#1c3043]/95 via-[#1f5d52]/92 to-[#1b7a8c]/92 p-6 text-white sm:p-12">
            <div
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#d99130]/35 blur-3xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -bottom-20 -left-16 h-60 w-60 rounded-full bg-[#c95264]/28 blur-3xl"
              aria-hidden="true"
            />
            <div className="relative z-10">
              <div className="inline-flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-2xl border border-white/30 bg-white/15 backdrop-blur-md shadow-lg">
                <HeartHandshake className="h-5 w-5 sm:h-6 sm:w-6 text-[#f6d27a]" aria-hidden="true" />
              </div>
              <p className="mt-5 sm:mt-7 text-xs font-bold uppercase tracking-[0.18em] text-[#f6d27a]">
                Private community archive
              </p>
              <h1 className="mt-2 sm:mt-3 font-serif text-2xl font-semibold leading-tight sm:text-4xl">
                Welcome to NGO Field Work Update
              </h1>
              <p className="mt-3 sm:mt-5 max-w-lg text-sm sm:text-base leading-relaxed text-white/88">
                Thank you for taking an interest in the people and communities behind this work.
                This space protects field stories, photographs, and reports with secure Google sign-in.
              </p>
              <div className="mt-5 sm:mt-9 space-y-2.5 sm:space-y-3 border-t border-white/20 pt-4 sm:pt-7 text-xs sm:text-sm text-white/85">
                <p className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#f6d27a]" aria-hidden="true" />
                  Approved visitors can view the archive using their personal invitation link.
                </p>
                <p className="flex items-start gap-2.5">
                  <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[#f6d27a]" aria-hidden="true" />
                  No events, photos, reports, or people are shown before access is verified.
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center bg-white/20 dark:bg-[#0b1826]/45 p-6 sm:p-12">
            <div className="w-full text-center">
              <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2a9d74]/22 via-[#1b7a8c]/18 to-[#d99130]/22 border border-white/80 dark:border-white/18 text-[var(--color-slate-navy)] shadow-md">
                <LockKeyhole className="h-6 w-6" aria-hidden="true" />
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
                  {onExplorePreview && (
                    <button
                      type="button"
                      onClick={onExplorePreview}
                      className="btn-glass w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-[var(--color-slate-navy)] cursor-pointer flex items-center justify-center gap-2"
                    >
                      <Eye className="w-4 h-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                      <span>Explore Starter Archive (Preview Mode)</span>
                    </button>
                  )}
                  <div className="border-t border-[var(--color-ivory-border)] pt-4">
                    <p className="text-xs text-[var(--color-slate-navy-muted)]">Archive owner?</p>
                    <button
                      type="button"
                      onClick={onOwnerSignIn}
                      disabled={isSigningIn}
                      className="mt-2 text-xs font-semibold text-[var(--color-teal-mist)] underline decoration-[var(--color-rose-tint)]/60 underline-offset-4 hover:text-[var(--color-rose-tint)] transition-colors disabled:opacity-50 cursor-pointer"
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
                    className="mt-5 text-xs font-semibold text-[var(--color-teal-mist)] hover:text-[var(--color-rose-tint)] hover:underline transition-colors cursor-pointer"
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
