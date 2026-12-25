import { useEffect, useState } from 'react';
import { ThemeToggleButton } from './ThemeToggleButton';
import {
  applyThemeToDocument,
  persistThemeMode,
  resolveInitialTheme,
  toggleThemeMode,
  type ThemeMode,
} from '../utils/theme';

type LegalPageKind = 'privacy' | 'terms';

interface LegalPageProps {
  kind: LegalPageKind;
}

const archiveUrl = `${window.location.pathname}${window.location.hash}`;
const privacyUrl = `${window.location.pathname}?legal=privacy`;
const termsUrl = `${window.location.pathname}?legal=terms`;

function LegalLayout({ title, children }: { title: string; children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(() => resolveInitialTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = toggleThemeMode(prev);
      persistThemeMode(next);
      return next;
    });
  };

  return (
    <div className="relative min-h-screen overflow-hidden flex flex-col text-[var(--color-slate-navy-ink)]">
      <div className="ambient-backdrop no-print" aria-hidden="true">
        <div className="ambient-orb ambient-orb-emerald" />
        <div className="ambient-orb ambient-orb-gold" />
        <div className="ambient-orb ambient-orb-rose" />
        <div className="ambient-orb ambient-orb-teal" />
      </div>

      <header className="relative z-10 glass-surface border-b border-white/70 dark:border-white/12">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <a href={archiveUrl} className="font-display text-lg font-semibold text-[var(--color-slate-navy)]">
            Rath&apos;s Apps
          </a>
          <div className="flex items-center gap-2.5">
            <ThemeToggleButton theme={theme} onToggle={handleToggleTheme} />
            <a
              href={archiveUrl}
              className="btn-glass rounded-xl px-3.5 py-2 text-sm font-semibold text-[var(--color-slate-navy)]"
            >
              Back to archive
            </a>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 mx-auto w-full max-w-4xl px-5 py-10 sm:px-8 sm:py-14">
        <article className="glass-card-strong animate-enter overflow-hidden rounded-3xl">
          <div className="accent-stripe-top w-full" aria-hidden="true" />
          <div className="p-6 sm:p-10">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[var(--color-muted-crimson)]">
              Rath&apos;s Apps
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--color-slate-navy)]">{title}</h1>
            <p className="mt-3 text-sm text-[var(--color-slate-navy-muted)]">Last updated: December 16, 2026</p>
            <div className="mt-9 space-y-8 text-[15px] leading-7 text-[var(--color-slate-navy)]">{children}</div>
          </div>
        </article>
      </main>

      <footer className="relative z-10 glass-footer border-t border-white/15 py-5 text-sm text-white/85">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-5 gap-y-2 px-5 sm:px-8">
          <a href={privacyUrl} className="hover:text-[var(--color-champagne-gold)] transition-colors">Privacy Policy</a>
          <a href={termsUrl} className="hover:text-[var(--color-champagne-gold)] transition-colors">Terms of Service</a>
        </div>
      </footer>
    </div>
  );
}

export function LegalPage({ kind }: LegalPageProps) {
  if (kind === 'terms') {
    return (
      <LegalLayout title="Terms of Service">
        <section>
          <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Purpose of this archive</h2>
          <p className="mt-3">
            Rath&apos;s Apps provides a private archive for authorised team members to view event records,
            reports, and photos. Access is provided only by the archive owner and may be withdrawn at any time.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Your responsibilities</h2>
          <p className="mt-3">
            Use your own Google account, keep the shared link private, and do not copy, redistribute, or
            publish archive material unless the archive owner has given permission. You are responsible for
            ensuring that your use of the archive follows your organisation&apos;s policies and applicable law.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Access and content</h2>
          <p className="mt-3">
            The archive owner controls which Google accounts may view the archive and may remove access or
            change content without notice. Archive materials remain the responsibility of the owner or their
            respective rights holders. This service is provided for internal team use and may be updated,
            paused, or discontinued when needed.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Questions</h2>
          <p className="mt-3">
            If you have a question about access, content, or these terms, contact the archive owner using the
            contact details provided with your invitation.
          </p>
        </section>
      </LegalLayout>
    );
  }

  return (
    <LegalLayout title="Privacy Policy">
      <section>
        <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">What this policy covers</h2>
        <p className="mt-3">
          This policy explains how Rath&apos;s Apps handles information when people use the private team archive.
          It is designed for authorised viewers and the archive owner, not for general public use.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Information used</h2>
        <p className="mt-3">
          When you choose to sign in with Google, the archive uses your Google account identity, including your
          email address, display name, and account identifier, to check whether you are an approved viewer or
          to send an access request to the archive owner. The archive also stores the event information, photos,
          and documents that the owner chooses to add.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">How Google data is used</h2>
        <p className="mt-3">
          Google sign-in is used only to identify the person requesting access. If the owner connects Google
          Drive or Google Sheets, those services are used only to store, share, upload, organise, or synchronise
          archive content selected by the owner. Google user data is not sold, used for advertising, or used for
          purposes unrelated to operating the archive.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Storage and sharing</h2>
        <p className="mt-3">
          Archive information may be stored in Google Firebase, Google Drive, and Google Sheets selected by the
          owner. The owner and people explicitly approved by the owner can view the archive. The owner can
          remove a viewer&apos;s access and revoke their related file access. Information is retained until the owner
          removes it or closes the archive.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[var(--color-slate-navy)]">Your choices</h2>
        <p className="mt-3">
          You can choose not to sign in or request access. If you want an access request or your details removed,
          contact the archive owner using the contact details provided with your invitation.
        </p>
      </section>
    </LegalLayout>
  );
}
