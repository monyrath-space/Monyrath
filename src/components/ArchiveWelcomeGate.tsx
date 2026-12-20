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
    <main className="relative isolate min-h-screen overflow-hidden bg-[#F3F6F8] px-4 py-8 sm:p-8 lg:p-12">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -top-32 right-[-5rem] h-80 w-80 rounded-full bg-[#D7E8F4] blur-3xl" />
        <div className="absolute -bottom-28 left-[-4rem] h-72 w-72 rounded-full bg-[#FBE3BF] blur-3xl" />
      </div>

      <section className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-5xl items-center justify-center">
        <div className="grid w-full overflow-hidden rounded-3xl border border-[#C9D8E6] bg-white shadow-xl shadow-[#163A59]/10 lg:grid-cols-[1.06fr_.94fr]">
          <div className="bg-[#163A59] p-8 text-white sm:p-12">
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 shadow-sm">
              <HeartHandshake className="h-6 w-6 text-[#F6C55B]" aria-hidden="true" />
            </div>
            <p className="mt-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-[#D7E8F4]">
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
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#F6C55B]" aria-hidden="true" />
                Approved visitors can view the archive using their personal invitation link.
              </p>
              <p className="flex items-start gap-2.5">
                <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-[#F6C55B]" aria-hidden="true" />
                No events, photos, reports, or people are shown before access is verified.
              </p>
            </div>
          </div>

          <div className="flex items-center p-7 sm:p-12">
            <div className="w-full text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#E9F0F6] text-[#163A59]">
                <LockKeyhole className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-semibold text-[#122334]">
                {showLoading
                  ? 'Checking your secure session'
                  : user
                  ? 'Your invitation link is needed'
                  : 'Sign in securely'}
              </h2>
              <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-[#4B5E71]">
                {showLoading
                  ? 'Please wait a moment.'
                  : user
                  ? 'You are signed in, but this main address does not reveal the archive. Open the protected invitation link sent by the owner to view it or request access.'
                  : 'Sign in with the Gmail address that received an invitation. The archive owner controls who can view it.'}
              </p>

              {message && (
                <p className="mt-5 rounded-xl border border-[#F4CFA3] bg-[#FEF4E6] px-3 py-2.5 text-left text-xs leading-relaxed text-[#8E3D05]">
                  {message}
                </p>
              )}

              {!showLoading && !user && inAppBrowser && (
                <div className="mt-5 rounded-xl border border-[#C9D8E6] bg-[#E9F0F6] px-3 py-3 text-left text-xs leading-relaxed text-[#163A59]">
                  <p className="font-semibold">Open the invitation in Chrome or Safari</p>
                  <p className="mt-1 text-[#4B5E71]">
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
                  <div className="border-t border-[#E3EBF1] pt-4">
                    <p className="text-xs text-[#4B5E71]">Archive owner?</p>
                    <button
                      type="button"
                      onClick={onOwnerSignIn}
                      disabled={isSigningIn}
                      className="mt-2 text-xs font-semibold text-[#163A59] underline decoration-[#B45309]/60 underline-offset-4 hover:text-[#B45309] disabled:opacity-50"
                    >
                      Sign in to manage the archive
                    </button>
                  </div>
                </div>
              )}

              {!showLoading && user && (
                <>
                  <p className="mt-6 text-xs text-[#4B5E71]">
                    Signed in as <span className="font-semibold text-[#163A59]">{user.email}</span>
                  </p>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="mt-5 text-xs font-semibold text-[#163A59] hover:text-[#B45309] hover:underline"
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
