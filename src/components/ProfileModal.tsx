import React, { useState } from 'react';
import { sendEmailVerification, User } from 'firebase/auth';
import { Check, LogOut, X } from 'lucide-react';
import { PLAYER_TRACKS, PlayerProfile, PlayerTrack } from '../types/game';

interface ProfileModalProps {
  user: User;
  profile: PlayerProfile | null;
  onSave: (displayName: string, headline: string, track: PlayerTrack) => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  user,
  profile,
  onSave,
  onSignOut,
  onClose,
}) => {
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user.displayName || 'Player'
  );
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [track, setTrack] = useState<PlayerTrack>(profile?.track || 'Global');
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [verifySent, setVerifySent] = useState(false);
  const [verifiedState, setVerifiedState] = useState(user.emailVerified);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await onSave(displayName, headline, track);
      setSavedToast(true);
      setTimeout(() => setSavedToast(false), 2000);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl max-w-lg w-full p-6 sm:p-7 space-y-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="profile-modal-title" className="text-xl font-bold text-[#1C1917] dark:text-[#F5F5F4]">
              Player Profile
            </h2>
            <p className="text-xs text-[#78716C] dark:text-[#9CA3AF] mt-0.5">
              Shown on global leaderboards and downloadable share cards.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className="p-1.5 text-[#78716C] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!verifiedState && (
          <div className="p-3.5 rounded-xl bg-[#FFFBEB] dark:bg-[#78350F]/35 border border-[#F59E0B]/40 text-xs text-[#92400E] dark:text-[#FCD34D] space-y-2">
            <p className="font-medium">
              Verify your email ({user.email}) to publish scores on the global leaderboard.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await sendEmailVerification(user);
                    setVerifySent(true);
                  } catch {
                    setErr('Please wait a moment before requesting another verification link.');
                  }
                }}
                className="px-2.5 py-1 rounded-md bg-white dark:bg-[#1E222B] border border-[#D97706]/40 text-[#92400E] dark:text-[#FCD34D] font-semibold hover:bg-[#FEF3C7] dark:hover:bg-[#78350F]/60 transition-colors"
              >
                {verifySent ? 'Verification Link Sent' : 'Resend Verification Email'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await user.reload();
                  setVerifiedState(Boolean(user.emailVerified));
                }}
                className="px-2.5 py-1 rounded-md bg-[#D97706] text-white font-semibold hover:bg-[#B45309] transition-colors"
              >
                I&apos;ve Verified · Refresh
              </button>
            </div>
          </div>
        )}

        {profile && (
          <div className="grid grid-cols-4 gap-3 py-4 border-y border-[#E5E2DC] dark:border-[#2B303B]">
            <div>
              <div className="text-[11px] text-[#78716C] dark:text-[#9CA3AF]">Streak</div>
              <div className="font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {profile.currentStreak}d
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#78716C] dark:text-[#9CA3AF]">Best Streak</div>
              <div className="font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {profile.bestStreak}d
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#78716C] dark:text-[#9CA3AF]">Best Score</div>
              <div className="font-mono text-lg font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                {profile.bestScore}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#78716C] dark:text-[#9CA3AF]">Days Played</div>
              <div className="font-mono text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                {profile.totalSolved}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              minLength={2}
              maxLength={40}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div>
            <label htmlFor="prof-track" className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1">
              League
            </label>
            <select
              id="prof-track"
              value={track}
              onChange={(e) => setTrack(e.target.value as PlayerTrack)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4] focus:outline-none focus:border-[#2563EB]"
            >
              {PLAYER_TRACKS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="prof-headline"
              className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1"
            >
              City or Tagline (optional)
            </label>
            <input
              id="prof-headline"
              type="text"
              maxLength={64}
              placeholder="e.g. Nairobi · Daily Puzzler"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4] placeholder:text-[#A8A29E] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {err && <p className="text-xs text-[#BE123C] dark:text-[#FB7185]">{err}</p>}

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#78716C] dark:text-[#9CA3AF] hover:text-[#BE123C] dark:hover:text-[#FB7185] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {savedToast ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Saved</span>
                </>
              ) : saving ? (
                <span>Saving...</span>
              ) : (
                <span>Save Profile</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
