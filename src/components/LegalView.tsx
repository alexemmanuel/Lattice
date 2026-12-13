import React from 'react';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';

interface LegalViewProps {
  section: 'privacy' | 'terms';
  onChangeSection: (section: 'privacy' | 'terms') => void;
  onBack: () => void;
  backLabel?: string;
}

export const LegalView: React.FC<LegalViewProps> = ({
  section,
  onChangeSection,
  onBack,
  backLabel = 'Back to Puzzles',
}) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Top Bar: Back + Document Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 text-xs sm:text-sm font-medium text-[#57534E] dark:text-[#D1D5DB] bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-lg hover:text-[#1C1917] dark:hover:text-[#F5F5F4] hover:bg-[#FAF9F7] dark:hover:bg-[#1E222B] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{backLabel}</span>
        </button>

        <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg">
          <button
            type="button"
            onClick={() => onChangeSection('privacy')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              section === 'privacy'
                ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Privacy Policy</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeSection('terms')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              section === 'terms'
                ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Terms &amp; Conditions</span>
          </button>
        </div>
      </div>

      {section === 'privacy' ? (
        <article className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="space-y-2 pb-5 border-b border-[#E5E2DC] dark:border-[#2B303B]">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <ShieldCheck className="w-4 h-4" />
              <span>Lattice Legal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4]">
              Privacy Policy
            </h1>
            <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">
              Effective Date: December 13, 2026
            </p>
          </header>

          <div className="space-y-5 text-sm leading-relaxed text-[#44403C] dark:text-[#D1D5DB]">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                1. Information We Collect
              </h2>
              <p>
                You can play Lattice daily and practice puzzles without creating an account. If you
                choose to sign up or sign in to publish scores to the global leaderboards, we
                collect only the information needed to operate your account:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  <strong className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    Authentication Details:
                  </strong>{' '}
                  Your email address, unique user identifier, and verification status managed
                  through Firebase Authentication (when signing in with Email/Password, Google, or
                  Apple).
                </li>
                <li>
                  <strong className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    Player Profile:
                  </strong>{' '}
                  Your chosen display name, selected league, and optional city or tagline.
                </li>
                <li>
                  <strong className="font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                    Gameplay &amp; Leaderboard Records:
                  </strong>{' '}
                  Daily puzzle scores, completion times, move counts, hint counts, streaks, and
                  total solved days for Picture Lattice, Quote Lattice, and Association Lattice.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                2. Local Browser Storage
              </h2>
              <p>
                Lattice uses browser <code className="font-mono text-xs">localStorage</code> to save
                your theme preference (light or dark mode) and preserve your in-progress or
                completed daily boards locally on your device. This data remains in your browser
                unless you clear your site data.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                3. How We Use Your Information
              </h2>
              <p>Your information is used strictly to:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Authenticate your session, verify your email, and support password resets.</li>
                <li>Save your career streaks and display your scores on daily and career leaderboards.</li>
                <li>
                  Generate user-initiated share links and downloadable score cards when you choose
                  to copy or share a challenge.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                4. Public Visibility &amp; Third-Party Services
              </h2>
              <p>
                Your email address is never displayed on public leaderboards. When you publish a
                daily score, only your display name, league, optional tagline, and puzzle
                statistics are visible to other players. Lattice does not sell personal data or run
                third-party advertising trackers. Authentication and database storage are powered by
                Google Firebase.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                5. Your Choices &amp; Data Control
              </h2>
              <p>
                You may update your display name, league, or tagline at any time inside the Player
                Profile modal, sign out from your account, or clear local puzzle data from your
                browser settings. Please note that submitted daily leaderboard scores cannot be
                modified once posted for a UTC challenge day.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                6. Updates to This Policy
              </h2>
              <p>
                We may update this Privacy Policy as Lattice evolves. Any changes will appear on
                this page with an updated effective date.
              </p>
            </section>
          </div>
        </article>
      ) : (
        <article className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="space-y-2 pb-5 border-b border-[#E5E2DC] dark:border-[#2B303B]">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA]">
              <FileText className="w-4 h-4" />
              <span>Lattice Legal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4]">
              Terms &amp; Conditions
            </h1>
            <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">
              Effective Date: December 13, 2026
            </p>
          </header>

          <div className="space-y-5 text-sm leading-relaxed text-[#44403C] dark:text-[#D1D5DB]">
            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                1. Acceptance of Terms
              </h2>
              <p>
                By accessing or playing Lattice, creating an account, or submitting scores to daily
                leaderboards, you agree to be bound by these Terms &amp; Conditions and our Privacy
                Policy. If you do not agree, please discontinue use of the service.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                2. Accounts &amp; Verification
              </h2>
              <p>
                To keep leaderboards fair, publishing daily scores requires a verified account (via
                verified email address or supported OAuth provider). You are responsible for
                maintaining the confidentiality of your login credentials and for activity under
                your account.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                3. Fair Play &amp; Leaderboards
              </h2>
              <p>
                Daily challenges reset at 00:00 UTC and allow one official score submission per
                player per game mode each day. Once posted, a daily score is final. You agree not
                to:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Use automated scripts, bots, or exploits to solve puzzles or inflate scores.</li>
                <li>Submit multiple accounts to manipulate leaderboard standings.</li>
                <li>
                  Use offensive, impersonating, or inappropriate display names or taglines on public
                  leaderboards.
                </li>
              </ul>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                4. Intellectual Property
              </h2>
              <p>
                All Lattice puzzle mechanics, visual designs, scoring systems, curated challenges,
                and source code remain the property of Lattice and its creators. You are welcome to
                share personal result links and score cards for non-commercial social sharing.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                5. Service Availability &amp; Disclaimer
              </h2>
              <p>
                Lattice is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis
                without warranties of any kind. We may modify puzzle formats, leaderboard rules, or
                availability at any time without prior notice, and we are not liable for lost local
                browser progress or service interruptions.
              </p>
            </section>

            <section className="space-y-1.5">
              <h2 className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                6. Changes to These Terms
              </h2>
              <p>
                We may revise these Terms &amp; Conditions periodically. Continued use of Lattice
                after changes are posted constitutes acceptance of the updated terms.
              </p>
            </section>
          </div>
        </article>
      )}
    </div>
  );
};
