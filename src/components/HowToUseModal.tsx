import {
  BookOpenCheck,
  CheckCircle2,
  Eye,
  LockKeyhole,
  MonitorSmartphone,
  RefreshCw,
  ShieldCheck,
  UsersRound,
  X,
} from 'lucide-react';

interface HowToUseModalProps {
  isOpen: boolean;
  isViewOnly: boolean;
  onClose: () => void;
  onOpenSheetData: () => void;
}

const viewerSteps = [
  {
    title: 'Open your protected link',
    khmer: 'បើកតំណចែករំលែកផ្ទាល់ខ្លួនរបស់អ្នក',
    detail: 'Use the full link sent by the archive owner. Do not use the plain website address.',
  },
  {
    title: 'Sign in with Google',
    khmer: 'ចូលដោយប្រើគណនី Google',
    detail: 'Sign in with the Gmail address you want the owner to approve.',
  },
  {
    title: 'Request access if asked',
    khmer: 'ស្នើសុំសិទ្ធិមើល ប្រសិនបើប្រព័ន្ធស្នើ',
    detail: 'Select Request view access. The owner can approve you from Share View-Only.',
  },
  {
    title: 'Browse the latest field work',
    khmer: 'មើលព័ត៌មានការងារចុះមូលដ្ឋានថ្មីៗ',
    detail: 'Use Albums, Photos, Project Locations, and Annual Summary. Refresh the page to see a recent update.',
  },
];

const contributorSteps = [
  {
    title: 'Open the AppSheet invitation',
    khmer: 'បើកតំណអញ្ជើញ AppSheet',
    detail: 'Use the AppSheet link sent by the owner and sign in with the same Gmail address that was invited.',
  },
  {
    title: 'Add an event in My Events',
    khmer: 'បន្ថែមព្រឹត្តិការណ៍នៅក្នុង My Events',
    detail: 'Tap + Add, complete the bilingual questions, then Save. Your submission belongs only to your Gmail account.',
  },
  {
    title: 'Add photos in My Photos',
    khmer: 'បន្ថែមរូបភាពនៅក្នុង My Photos',
    detail: 'Tap + Add, choose or take one full-resolution photo, choose its event, add a caption, date, and location, then Save. Add more photos one at a time.',
  },
  {
    title: 'Wait for the website sync',
    khmer: 'រង់ចាំការធ្វើសមកាលកម្មទៅគេហទំព័រ',
    detail: 'The owner keeps the website signed in and connected. New AppSheet entries are checked about every 30 seconds.',
  },
];

export function HowToUseModal({
  isOpen,
  isViewOnly,
  onClose,
  onOpenSheetData,
}: HowToUseModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto glass-modal-backdrop p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-to-use-title"
    >
      <section className="glass-modal-panel my-auto w-full max-w-4xl overflow-hidden rounded-2xl">
        <header className="flex items-start justify-between gap-4 bg-gradient-to-r from-[#1c3043] via-[#1f5d52] to-[#1b7a8c] px-5 py-5 text-white sm:px-7 border-b border-white/15">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#f6d27a] to-[#d99130] text-[#1c3043] shadow-md">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 id="how-to-use-title" className="font-serif text-xl font-semibold sm:text-2xl">
                How to use this archive
              </h2>
              <p className="mt-1 text-sm text-white/80">របៀបប្រើប្រាស់បណ្ណសារការងារចុះមូលដ្ឋាន</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close how to use guide"
            className="rounded-lg p-2 text-white/80 transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>

        <div className="max-h-[78vh] space-y-6 overflow-y-auto p-5 sm:p-7">
          <div className="rounded-xl border border-[var(--color-forest-border)] bg-[var(--color-forest-soft)] p-4 text-sm leading-relaxed text-[var(--color-slate-navy)]">
            <strong>Quick rule / ច្បាប់សំខាន់៖</strong> Viewers use the protected website link. Field staff add their own records in AppSheet. The owner reviews sharing and keeps website sync connected.
          </div>

          <GuideSection
            icon={<Eye className="h-5 w-5" aria-hidden="true" />}
            iconClass="bg-[var(--color-forest-soft)] text-[var(--color-slate-navy)]"
            title="Website viewers / សម្រាប់អ្នកមើលគេហទំព័រ"
            steps={viewerSteps}
          />

          <section className="rounded-xl border border-[var(--color-ivory-border)] bg-white p-5 space-y-3">
            <div>
              <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">
                How to fill the Events form logically / របៀបបំពេញទម្រង់ព្រឹត្តិការណ៍ឱ្យបានត្រឹមត្រូវ
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--color-slate-navy-muted)]">
                Fill Steps 1–3 on the day of the event, then update Step 4 later during follow-up visits so no attendance or impact evidence is missed.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]/70 p-3.5 text-xs space-y-1">
                <p className="font-bold text-[var(--color-slate-navy)]">On Event Day (Day 1)</p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">
                  <strong>1. Place:</strong> Enter smallest to largest with commas (Point, Village, District, Province, Country).
                </p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">
                  <strong>2. Headcount:</strong> Put first-time people under <em>New / Unique</em> and repeat attendees under <em>Returning</em> (never count the same person as New twice).
                </p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">
                  <strong>3. Status:</strong> Choose <strong>Activity Completed</strong> and describe what your team delivered in Field Report Description. Outcome Observed is optional on Day 1.
                </p>
              </div>
              <div className="rounded-lg border border-[var(--color-ivory-border)] bg-[var(--color-ivory-soft)]/70 p-3.5 text-xs space-y-1">
                <p className="font-bold text-[var(--color-slate-navy)]">On Follow-Up Visits (Weeks 1 to Months 12+)</p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">
                  <strong>Stage 2 · Early Change Seen (Wks 1–8):</strong> Early behavior change or return attendance seen.
                </p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">
                  <strong>Stage 3 · Verified Outcome (Mos 2–6):</strong> Real measurable change verified by records or site checks.
                </p>
                <p className="text-[var(--color-slate-navy-muted)] leading-relaxed">
                  <strong>Stage 4 · Community Sustained (Mos 6–12+):</strong> Local leaders/families maintain it independently. Stages 2–4 always require a concrete note in <strong>Outcome / Change Observed</strong>.
                </p>
              </div>
            </div>
          </section>

          {!isViewOnly && (
            <>
              <GuideSection
                icon={<MonitorSmartphone className="h-5 w-5" aria-hidden="true" />}
                iconClass="bg-[var(--color-champagne-soft)] text-[var(--color-muted-crimson-dark)]"
                title="Field team in AppSheet / សម្រាប់ក្រុមការងារនៅក្នុង AppSheet"
                steps={contributorSteps}
              />

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[#BFE3CF] bg-[#F0FDF4] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#166534]">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    Privacy / ឯកជនភាព
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#3F5C48]">
                    Contributors can add and update only their own AppSheet records. The archive owner can see every record and manage access.
                    <br />
                    អ្នកចូលរួមអាចមើល និងកែប្រែតែទិន្នន័យរបស់ខ្លួនប៉ុណ្ណោះ។
                  </p>
                </div>
                <div className="rounded-xl border border-[var(--color-crimson-border)] bg-[var(--color-crimson-soft)] p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[var(--color-muted-crimson-dark)]">
                    <RefreshCw className="h-5 w-5" aria-hidden="true" />
                    Sync / ការធ្វើសមកាលកម្ម
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#6B482A]">
                    Keep “website and linked Sheet in sync” switched on. The owner must keep this website open and connected to Google Drive for background AppSheet updates.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-forest-border)] bg-white p-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
                <div className="flex items-start gap-3">
                  <UsersRound className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-muted-crimson)]" aria-hidden="true" />
                  <p className="text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
                    <strong className="text-[var(--color-slate-navy)]">Owner checklist / បញ្ជីត្រួតពិនិត្យអ្នកគ្រប់គ្រង៖</strong>{' '}
                    set or revise each project’s annual unique-reach target from NGO Projects → Annual Targets before reporting begins; approve viewer requests in Share View-Only; then check Sheet &amp; Data if a new AppSheet entry is not yet visible.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSheetData();
                  }}
                  className="mt-3 inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--color-slate-navy)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-slate-navy-deep)] sm:mt-0"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Open Sheet &amp; Data
                </button>
              </div>
            </>
          )}

          {isViewOnly && (
            <div className="rounded-xl border border-[var(--color-forest-border)] bg-white p-4 text-sm leading-relaxed text-[var(--color-slate-navy-muted)]">
              <LockKeyhole className="mr-2 inline h-4 w-4 text-[var(--color-muted-crimson)]" aria-hidden="true" />
              This is a view-only archive. To contribute new events or photos, ask the owner to invite your Gmail address to AppSheet.
              <br />
              នេះជាបណ្ណសារសម្រាប់មើលតែប៉ុណ្ណោះ។ សូមស្នើអ្នកគ្រប់គ្រងអញ្ជើញ Gmail របស់អ្នកទៅកាន់ AppSheet ប្រសិនបើអ្នកចង់បន្ថែមទិន្នន័យ។
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--color-forest-border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--color-slate-navy)] transition-colors hover:bg-[var(--color-ivory-soft)]"
            >
              Done / រួចរាល់
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function GuideSection({
  icon,
  iconClass,
  title,
  steps,
}: {
  icon: React.ReactNode;
  iconClass: string;
  title: string;
  steps: Array<{ title: string; khmer: string; detail: string }>;
}) {
  return (
    <section>
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconClass}`}>{icon}</span>
        <h3 className="font-serif text-lg font-semibold text-[var(--color-slate-navy)]">{title}</h3>
      </div>
      <ol className="mt-3 grid gap-3 md:grid-cols-2">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3 rounded-xl border border-[var(--color-ivory-border)] bg-white p-4">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-slate-navy)] text-xs font-bold text-white">
              {index + 1}
            </span>
            <div>
              <p className="text-sm font-bold text-[var(--color-slate-navy)]">{step.title}</p>
              <p className="mt-0.5 text-sm font-medium text-[var(--color-muted-crimson)]">{step.khmer}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-slate-navy-muted)]">{step.detail}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
