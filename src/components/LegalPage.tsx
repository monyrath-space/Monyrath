type LegalPageKind = 'privacy' | 'terms';

interface LegalPageProps {
  kind: LegalPageKind;
}

const archiveUrl = `${window.location.pathname}${window.location.hash}`;
const privacyUrl = `${window.location.pathname}?legal=privacy`;
const termsUrl = `${window.location.pathname}?legal=terms`;

function LegalLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F3F6F8] text-[#122334]">
      <header className="border-b border-[#C9D8E6] bg-white">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <a href={archiveUrl} className="font-display text-lg font-semibold text-[#163A59]">
            Rath&apos;s Apps
          </a>
          <a
            href={archiveUrl}
            className="rounded-lg border border-[#C9D8E6] px-3 py-2 text-sm font-semibold text-[#163A59] transition-colors hover:bg-[#E9F0F6]"
          >
            Back to archive
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 sm:py-16">
        <article className="rounded-2xl border border-[#DCE4EC] bg-white p-6 shadow-sm sm:p-10">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.16em] text-[#B45309]">
            Rath&apos;s Apps
          </p>
          <h1 className="font-display text-4xl font-semibold tracking-tight text-[#163A59]">{title}</h1>
          <p className="mt-3 text-sm text-[#4B5E71]">Last updated: December 16, 2026</p>
          <div className="mt-9 space-y-8 text-[15px] leading-7 text-[#243849]">{children}</div>
        </article>
      </main>

      <footer className="border-t border-[#0F2B44] bg-[#163A59] py-5 text-sm text-white/80">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-x-5 gap-y-2 px-5 sm:px-8">
          <a href={privacyUrl} className="hover:text-[#FBBF24]">Privacy Policy</a>
          <a href={termsUrl} className="hover:text-[#FBBF24]">Terms of Service</a>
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
          <h2 className="font-display text-2xl font-semibold text-[#163A59]">Purpose of this archive</h2>
          <p className="mt-3">
            Rath&apos;s Apps provides a private archive for authorised team members to view event records,
            reports, and photos. Access is provided only by the archive owner and may be withdrawn at any time.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-semibold text-[#163A59]">Your responsibilities</h2>
          <p className="mt-3">
            Use your own Google account, keep the shared link private, and do not copy, redistribute, or
            publish archive material unless the archive owner has given permission. You are responsible for
            ensuring that your use of the archive follows your organisation&apos;s policies and applicable law.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-semibold text-[#163A59]">Access and content</h2>
          <p className="mt-3">
            The archive owner controls which Google accounts may view the archive and may remove access or
            change content without notice. Archive materials remain the responsibility of the owner or their
            respective rights holders. This service is provided for internal team use and may be updated,
            paused, or discontinued when needed.
          </p>
        </section>
        <section>
          <h2 className="font-display text-2xl font-semibold text-[#163A59]">Questions</h2>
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
        <h2 className="font-display text-2xl font-semibold text-[#163A59]">What this policy covers</h2>
        <p className="mt-3">
          This policy explains how Rath&apos;s Apps handles information when people use the private team archive.
          It is designed for authorised viewers and the archive owner, not for general public use.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[#163A59]">Information used</h2>
        <p className="mt-3">
          When you choose to sign in with Google, the archive uses your Google account identity, including your
          email address, display name, and account identifier, to check whether you are an approved viewer or
          to send an access request to the archive owner. The archive also stores the event information, photos,
          and documents that the owner chooses to add.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[#163A59]">How Google data is used</h2>
        <p className="mt-3">
          Google sign-in is used only to identify the person requesting access. If the owner connects Google
          Drive or Google Sheets, those services are used only to store, share, upload, organise, or synchronise
          archive content selected by the owner. Google user data is not sold, used for advertising, or used for
          purposes unrelated to operating the archive.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[#163A59]">Storage and sharing</h2>
        <p className="mt-3">
          Archive information may be stored in Google Firebase, Google Drive, and Google Sheets selected by the
          owner. The owner and people explicitly approved by the owner can view the archive. The owner can
          remove a viewer&apos;s access and revoke their related file access. Information is retained until the owner
          removes it or closes the archive.
        </p>
      </section>
      <section>
        <h2 className="font-display text-2xl font-semibold text-[#163A59]">Your choices</h2>
        <p className="mt-3">
          You can choose not to sign in or request access. If you want an access request or your details removed,
          contact the archive owner using the contact details provided with your invitation.
        </p>
      </section>
    </LegalLayout>
  );
}
