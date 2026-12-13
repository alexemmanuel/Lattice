import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Trophy,
  ArrowRight,
} from 'lucide-react';
import {
  DailyRunSummary,
  DailyScoreEntry,
  PLAYER_TRACKS,
  PlayerProfile,
  PlayerTrack,
} from '../types/game';
import { coordKey, formatDurationMs } from '../engine/pictureEngine';
import {
  buildLinkedInPostText,
  buildLinkedInShareUrl,
  downloadShareCardPng,
} from '../engine/shareCard';
import { EmailVerificationNotice } from './EmailVerificationNotice';

interface DailySummaryPanelProps {
  summary: DailyRunSummary;
  user: User | null;
  profile: PlayerProfile | null;
  submittedEntry: DailyScoreEntry | null;
  dailyLeaderboard: DailyScoreEntry[];
  isPublishing: boolean;
  publishError: string | null;
  onSignIn: (mode?: 'signin' | 'signup') => void;
  onPublishScore: (displayName: string, headline: string, track: PlayerTrack) => Promise<void>;
  onOpenLeaderboard: () => void;
  onOpenPractice: () => void;
}

export const DailySummaryPanel: React.FC<DailySummaryPanelProps> = ({
  summary,
  user,
  profile,
  submittedEntry,
  dailyLeaderboard,
  isPublishing,
  publishError,
  onSignIn,
  onPublishScore,
  onOpenLeaderboard,
  onOpenPractice,
}) => {
  const [displayName, setDisplayName] = useState(
    profile?.displayName || user?.displayName || 'Player'
  );
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [track, setTrack] = useState<PlayerTrack>(profile?.track || 'Global');
  const [copiedPost, setCopiedPost] = useState(false);
  const [downloadedPng, setDownloadedPng] = useState(false);

  React.useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHeadline(profile.headline);
      setTrack(profile.track);
    } else if (user?.displayName) {
      setDisplayName(user.displayName.slice(0, 40));
    }
  }, [profile, user]);

  const myRank = React.useMemo(() => {
    if (!submittedEntry) return null;
    const idx = dailyLeaderboard.findIndex((e) => e.uid === submittedEntry.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [dailyLeaderboard, submittedEntry]);

  const activeName = submittedEntry?.displayName || displayName || 'Player';
  const activeHeadline = submittedEntry?.headline ?? headline;
  const activeStreak = submittedEntry?.streakAtSubmit || profile?.currentStreak || 1;

  const postText = React.useMemo(
    () =>
      buildLinkedInPostText(
        summary,
        myRank,
        dailyLeaderboard.length,
        activeStreak,
        activeName
      ),
    [summary, myRank, dailyLeaderboard.length, activeStreak, activeName]
  );

  const linkedInUrl = React.useMemo(() => buildLinkedInShareUrl(postText), [postText]);

  const handleCopyPost = async () => {
    try {
      await navigator.clipboard.writeText(postText);
      setCopiedPost(true);
      setTimeout(() => setCopiedPost(false), 5000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadPng = () => {
    downloadShareCardPng(
      summary,
      activeName,
      activeHeadline,
      myRank,
      dailyLeaderboard.length,
      activeStreak
    );
    setDownloadedPng(true);
    setTimeout(() => setDownloadedPng(false), 2200);
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onPublishScore(displayName, headline, track);
  };

  return (
    <div className="space-y-8">
      {/* Main Score & 3-Picture Gallery Card */}
      <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-[#E5E2DC] dark:border-[#2B303B]">
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF] flex items-center gap-2">
              <span>All 3 Pictures Uncovered</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Daily #{summary.challengeNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{summary.dateKey}</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] text-balance">
              {summary.archetype}
            </h2>
            <p className="text-sm text-[#57534E] dark:text-[#D1D5DB] max-w-xl">
              You filled every single box across all three daily boards. Post your score to the
              global leaderboard and share your spoiler-free card to LinkedIn.
            </p>
          </div>

          <div className="flex items-baseline gap-2 shrink-0">
            <span className="font-mono text-5xl sm:text-6xl font-bold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums tracking-tight">
              {summary.score}
            </span>
            <span className="font-mono text-lg text-[#78716C] dark:text-[#9CA3AF] tabular-nums">/ 1000</span>
          </div>
        </div>

        {/* 4-Column Score Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-b border-[#E5E2DC] dark:border-[#2B303B]">
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Total Time</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
              {formatDurationMs(summary.totalTimeMs)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Path Accuracy</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
              {summary.precisionPct}%
            </div>
          </div>
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Hints Used</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
              {summary.hintsUsed}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Global Rank</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
              {myRank !== null ? `#${myRank}` : '—'}
            </div>
          </div>
        </div>

        {/* Today's 3 Unveiled Full-Canvas Pictures */}
        <div className="pt-6">
          <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-4">
            Today&apos;s Picture Gallery
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {summary.stages.map((st) => (
              <div
                key={st.stageNumber}
                className="flex items-center gap-4 p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#1E222B] border border-[#E5E2DC] dark:border-[#2B303B]"
              >
                <div
                  className="w-16 h-16 shrink-0 bg-white dark:bg-[#11141A] border border-[#E5E2DC] dark:border-[#323844] rounded-lg p-1 grid gap-[2px]"
                  style={{
                    gridTemplateColumns: `repeat(${st.gridSize}, minmax(0, 1fr))`,
                    gridTemplateRows: `repeat(${st.gridSize}, minmax(0, 1fr))`,
                  }}
                  aria-hidden="true"
                >
                  {Array.from({ length: st.gridSize * st.gridSize }, (_, idx) => {
                    const r = Math.floor(idx / st.gridSize);
                    const c = idx % st.gridSize;
                    const color = st.artColors?.[coordKey(r, c)];
                    return (
                      <div
                        key={idx}
                        className="rounded-[2px]"
                        style={{ backgroundColor: color || '#E0F2FE' }}
                      />
                    );
                  })}
                </div>

                <div className="min-w-0">
                  <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">
                    {st.startLabel}→{st.endLabel} · {st.gridSize}×{st.gridSize}
                  </div>
                  <div className="font-display font-semibold text-base text-[#1C1917] dark:text-[#F5F5F4] truncate">
                    {st.pictureName}
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                    {formatDurationMs(st.timeMs)} · {st.parMoves} boxes
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Two-Column Action Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                Global Daily Leaderboard
              </h3>
              <span className="text-xs font-mono text-[#78716C] dark:text-[#9CA3AF] tabular-nums">
                {dailyLeaderboard.length} players today
              </span>
            </div>

            {submittedEntry ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/35 border border-[#059669]/25 dark:border-[#10B981]/35 text-sm text-[#065F46] dark:text-[#6EE7B7]">
                  <div className="font-semibold flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>Score posted for {summary.dateKey}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#065F46]/85 dark:text-[#6EE7B7]/85">
                    Ranked {myRank !== null ? `#${myRank} globally` : 'on today’s board'} as{' '}
                    {submittedEntry.displayName} ({submittedEntry.track}) ·{' '}
                    {submittedEntry.streakAtSubmit}-day streak.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onOpenLeaderboard}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white dark:text-[#1C1917] bg-[#1C1917] dark:bg-[#F5F5F4] rounded-lg hover:bg-[#292524] dark:hover:bg-[#E7E5E4] transition-colors whitespace-nowrap"
                  >
                    <Trophy className="w-4 h-4" />
                    <span>View Live Leaderboard</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenPractice}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
                  >
                    <span>Play More Pictures</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : !user ? (
              <div className="space-y-4">
                <p className="text-sm text-[#57534E] dark:text-[#D1D5DB] leading-relaxed">
                  Sign up or log in to post your score on today&apos;s global leaderboard, save
                  your daily streak, and see how you rank worldwide.
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSignIn('signup')}
                    className="px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
                  >
                    Sign Up
                  </button>
                  <button
                    type="button"
                    onClick={() => onSignIn('signin')}
                    className="px-5 py-2.5 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-[#F3F1EC] dark:bg-[#222731] border border-[#E5E2DC] dark:border-[#373E4C] rounded-lg hover:bg-[#E7E5E4] dark:hover:bg-[#2D3340] transition-colors whitespace-nowrap"
                  >
                    Log In
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePublishSubmit} className="space-y-4">
                <EmailVerificationNotice user={user} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="pub-name"
                      className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1"
                    >
                      Your Name
                    </label>
                    <input
                      id="pub-name"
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
                    <label
                      htmlFor="pub-track"
                      className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1"
                    >
                      League
                    </label>
                    <select
                      id="pub-track"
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
                </div>

                <div>
                  <label
                    htmlFor="pub-headline"
                    className="block text-xs font-medium text-[#57534E] dark:text-[#D1D5DB] mb-1"
                  >
                    City or Tagline (optional)
                  </label>
                  <input
                    id="pub-headline"
                    type="text"
                    maxLength={64}
                    placeholder="e.g. Lagos · Daily Puzzler"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#11141A] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg text-[#1C1917] dark:text-[#F5F5F4] placeholder:text-[#A8A29E] dark:placeholder:text-[#6B7280] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>

                {publishError && <p className="text-xs text-[#BE123C] dark:text-[#FB7185]">{publishError}</p>}

                <button
                  type="submit"
                  disabled={isPublishing}
                  className="px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {isPublishing ? 'Posting Score...' : 'Post to Global Leaderboard'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4] mb-1">
              Share to LinkedIn Feed
            </h3>
            <p className="text-xs text-[#78716C] dark:text-[#9CA3AF] mb-3">
              No picture spoilers — share your daily score, emoji progress, or high-res PNG card.
            </p>
            <pre className="p-4 rounded-xl bg-[#F8F7F4] dark:bg-[#11141A] border border-[#E5E2DC] dark:border-[#2B303B] font-mono text-xs text-[#292524] dark:text-[#E5E7EB] whitespace-pre-wrap leading-relaxed overflow-x-auto">
              {postText}
            </pre>
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1 items-center">
            <button
              type="button"
              onClick={handleCopyPost}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
            >
              <Copy className="w-3.5 h-3.5 text-[#78716C] dark:text-[#9CA3AF]" />
              <span>Copy</span>
              {copiedPost && (
                <span className="text-[11px] font-normal text-[#059669] dark:text-[#34D399] ml-1 animate-copied-fade">
                  Copied!
                </span>
              )}
            </button>

            <a
              href={linkedInUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Share on LinkedIn</span>
            </a>

            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-white dark:bg-[#1E222B] border border-[#D6D3CD] dark:border-[#373E4C] rounded-lg hover:bg-[#F8F7F4] dark:hover:bg-[#262B36] transition-colors whitespace-nowrap"
            >
              {downloadedPng ? (
                <Check className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{downloadedPng ? 'Card Saved' : 'Download PNG Card'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
