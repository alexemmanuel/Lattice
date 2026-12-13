import React, { useState } from 'react';
import { Flame, Trophy, ArrowRight } from 'lucide-react';
import {
  DailyScoreEntry,
  PLAYER_TRACKS,
  PlayerProfile,
  PlayerTrack,
} from '../types/game';
import {
  formatCountdown,
  formatDurationMs,
  formatReadableDate,
  getChallengeNumber,
} from '../engine/pictureEngine';

import { QuoteDailyScoreEntry } from '../types/quote';
import { AssociationDailyScoreEntry } from '../types/association';

interface LeaderboardViewProps {
  dateKey: string;
  countdownMs: number;
  dailyEntries: DailyScoreEntry[];
  quoteEntries: QuoteDailyScoreEntry[];
  associationEntries: AssociationDailyScoreEntry[];
  careerProfiles: PlayerProfile[];
  currentUserId: string | null;
  loading: boolean;
  error: string | null;
  onPlayDaily: () => void;
  onPlayQuote: () => void;
  onPlayAssociation: () => void;
}

export const LeaderboardView: React.FC<LeaderboardViewProps> = ({
  dateKey,
  countdownMs,
  dailyEntries,
  quoteEntries,
  associationEntries,
  careerProfiles,
  currentUserId,
  loading,
  error,
  onPlayDaily,
  onPlayQuote,
  onPlayAssociation,
}) => {
  const [boardTab, setBoardTab] = useState<'daily' | 'quote' | 'association' | 'streaks'>('daily');
  const [trackFilter, setTrackFilter] = useState<'All' | PlayerTrack>('All');

  const challengeNumber = getChallengeNumber(dateKey);

  const filteredDaily = React.useMemo(() => {
    if (trackFilter === 'All') return dailyEntries;
    return dailyEntries.filter((e) => e.track === trackFilter);
  }, [dailyEntries, trackFilter]);

  const filteredQuote = React.useMemo(() => {
    if (trackFilter === 'All') return quoteEntries;
    return quoteEntries.filter((e) => e.track === trackFilter);
  }, [quoteEntries, trackFilter]);

  const filteredAssociation = React.useMemo(() => {
    if (trackFilter === 'All') return associationEntries;
    return associationEntries.filter((e) => e.track === trackFilter);
  }, [associationEntries, trackFilter]);

  const filteredCareer = React.useMemo(() => {
    if (trackFilter === 'All') return careerProfiles;
    return careerProfiles.filter((p) => p.track === trackFilter);
  }, [careerProfiles, trackFilter]);

  const activeEntries =
    boardTab === 'quote'
      ? quoteEntries
      : boardTab === 'association'
        ? associationEntries
        : dailyEntries;
  const displayedDailyRows =
    boardTab === 'quote'
      ? filteredQuote
      : boardTab === 'association'
        ? filteredAssociation
        : filteredDaily;

  const topScore = activeEntries.length > 0 ? activeEntries[0].score : null;
  const avgScore =
    activeEntries.length > 0
      ? Math.round(activeEntries.reduce((s, e) => s + e.score, 0) / activeEntries.length)
      : null;

  return (
    <div className="space-y-8">
      {/* Header Split */}
      <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden border border-[#E5E2DC] dark:border-[#2B303B] bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] dark:from-[#1E293B] dark:to-[#172554] shrink-0 flex items-center justify-center">
            <Trophy className="w-9 h-9 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] flex items-center gap-2">
              <span>Global Standings</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Daily #{challengeNumber}</span>
              <span aria-hidden="true">·</span>
              <span>{formatReadableDate(dateKey)}</span>
            </div>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] text-balance">
              World Leaderboard
            </h1>
            <p className="mt-1 text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Daily global scores for Picture, Quotes, and Associations.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 w-full md:w-auto pt-4 md:pt-0 border-t md:border-t-0 border-[#E5E2DC] dark:border-[#2B303B] shrink-0">
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Players Today</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
              {activeEntries.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Top Score</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
              {topScore !== null ? topScore : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Next Daily In</div>
            <div className="mt-1 font-mono text-xl font-semibold text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
              {formatCountdown(countdownMs)}
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switch + League Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#ECEAE4] dark:bg-[#222731] rounded-lg w-fit overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setBoardTab('daily')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              boardTab === 'daily'
                ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
            }`}
          >
            Picture Daily
          </button>
          <button
            type="button"
            onClick={() => setBoardTab('quote')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              boardTab === 'quote'
                ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
            }`}
          >
            Quote Daily
          </button>
          <button
            type="button"
            onClick={() => setBoardTab('association')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              boardTab === 'association'
                ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
            }`}
          >
            Association Daily
          </button>
          <button
            type="button"
            onClick={() => setBoardTab('streaks')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              boardTab === 'streaks'
                ? 'bg-white dark:bg-[#171A21] text-[#1C1917] dark:text-[#F5F5F4] shadow-xs'
                : 'text-[#57534E] dark:text-[#9CA3AF] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
            }`}
          >
            Longest Streaks
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <span className="text-xs text-[#78716C] dark:text-[#9CA3AF] whitespace-nowrap">League:</span>
          {(['All', ...PLAYER_TRACKS] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTrackFilter(t)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                trackFilter === t
                  ? 'bg-[#1C1917] dark:bg-[#F5F5F4] text-white dark:text-[#1C1917]'
                  : 'bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] text-[#57534E] dark:text-[#D1D5DB] hover:text-[#1C1917] dark:hover:text-[#F5F5F4]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* Standings Table */}
      <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl overflow-hidden">
        {error ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-medium text-[#BE123C] dark:text-[#FB7185]">Unable to load live standings.</p>
            <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">Check your connection or try refreshing.</p>
          </div>
        ) : loading ? (
          <div className="p-10 text-center text-sm text-[#78716C] dark:text-[#9CA3AF]">
            Loading global standings...
          </div>
        ) : boardTab === 'daily' || boardTab === 'quote' || boardTab === 'association' ? (
          displayedDailyRows.length === 0 ? (
            <div className="p-12 text-center space-y-4">
              <div className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
                {trackFilter === 'All'
                  ? `No ${
                      boardTab === 'quote'
                        ? 'Quote Lattice'
                        : boardTab === 'association'
                          ? 'Association Lattice'
                          : 'Picture Lattice'
                    } scores yet for Daily #${challengeNumber}`
                  : `No scores yet in the ${trackFilter} league today`}
              </div>
              <p className="text-sm text-[#78716C] dark:text-[#9CA3AF] max-w-md mx-auto">
                {boardTab === 'quote'
                  ? 'Complete both Quote Lattice stages and post your score to claim #1.'
                  : boardTab === 'association'
                    ? 'Complete both Association Lattice boards and post your score to claim #1.'
                    : 'Uncover all three hidden pictures and post your score to claim #1.'}
              </p>
              <button
                type="button"
                onClick={
                  boardTab === 'quote'
                    ? onPlayQuote
                    : boardTab === 'association'
                      ? onPlayAssociation
                      : onPlayDaily
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
              >
                <span>
                  {boardTab === 'quote'
                    ? 'Play Quote Lattice'
                    : boardTab === 'association'
                      ? 'Play Association Lattice'
                      : 'Play Picture Daily'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E5E2DC] dark:border-[#2B303B] bg-[#FAF9F7] dark:bg-[#1E222B] text-xs text-[#78716C] dark:text-[#9CA3AF]">
                    <th className="py-3 pl-6 pr-3 font-medium w-16">Rank</th>
                    <th className="py-3 px-4 font-medium">Player</th>
                    <th className="py-3 px-4 font-medium text-right">Score</th>
                    <th className="py-3 px-4 font-medium text-right">Time</th>
                    <th className="py-3 px-4 font-medium text-right">Moves</th>
                    <th className="py-3 pl-4 pr-6 font-medium text-right">Streak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F1EC] dark:divide-[#242934] text-sm">
                  {displayedDailyRows.map((entry, idx) => {
                    const isMe = currentUserId === entry.uid;
                    const rank = idx + 1;
                    return (
                      <tr
                        key={entry.scoreId}
                        className={
                          isMe
                            ? 'bg-[#EFF6FF]/60 dark:bg-[#1E3A8A]/25'
                            : 'hover:bg-[#FAF9F7] dark:hover:bg-[#1E222B]'
                        }
                      >
                        <td className="py-3.5 pl-6 pr-3 font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F5F4]">
                          #{rank}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#1C1917] dark:text-[#F5F5F4] flex items-center gap-2">
                            <span>{entry.displayName}</span>
                            {isMe && (
                              <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">(You)</span>
                            )}
                          </div>
                          <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] mt-0.5">
                            <span>{entry.track}</span>
                            {entry.headline && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">
                                  ·
                                </span>
                                <span>{entry.headline}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-right text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                          {entry.score}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-right text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                          {formatDurationMs(entry.totalTimeMs)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-right text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                          {entry.totalMoves} / {entry.parMoves}
                        </td>
                        <td className="py-3.5 pl-4 pr-6 font-mono text-right text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                          <span className="inline-flex items-center justify-end gap-1">
                            <Flame className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                            <span>{entry.streakAtSubmit}d</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {avgScore !== null && activeEntries && (
                <div className="px-6 py-3 border-t border-[#E5E2DC] dark:border-[#2B303B] bg-[#FAF9F7] dark:bg-[#1E222B] text-xs text-[#78716C] dark:text-[#9CA3AF] flex items-center justify-between">
                  <span>Today&apos;s average score: {avgScore} / 1000</span>
                  <span>Ties are broken by fastest total time</span>
                </div>
              )}
            </div>
          )
        ) : filteredCareer.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="text-base font-semibold text-[#1C1917] dark:text-[#F5F5F4]">
              No streaks recorded yet
            </div>
            <p className="text-sm text-[#78716C] dark:text-[#9CA3AF]">
              Finish today&apos;s 3-picture challenge to start your global streak.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E5E2DC] dark:border-[#2B303B] bg-[#FAF9F7] dark:bg-[#1E222B] text-xs text-[#78716C] dark:text-[#9CA3AF]">
                  <th className="py-3 pl-6 pr-3 font-medium w-16">Rank</th>
                  <th className="py-3 px-4 font-medium">Player</th>
                  <th className="py-3 px-4 font-medium text-right">Current Streak</th>
                  <th className="py-3 px-4 font-medium text-right">Best Streak</th>
                  <th className="py-3 px-4 font-medium text-right">Best Score</th>
                  <th className="py-3 pl-4 pr-6 font-medium text-right">Days Played</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3F1EC] dark:divide-[#242934] text-sm">
                {filteredCareer.map((p, idx) => {
                  const isMe = currentUserId === p.uid;
                  return (
                    <tr
                      key={p.uid}
                      className={
                        isMe
                          ? 'bg-[#EFF6FF]/60 dark:bg-[#1E3A8A]/25'
                          : 'hover:bg-[#FAF9F7] dark:hover:bg-[#1E222B]'
                      }
                    >
                      <td className="py-3.5 pl-6 pr-3 font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#F5F5F4]">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[#1C1917] dark:text-[#F5F5F4] flex items-center gap-2">
                          <span>{p.displayName}</span>
                          {isMe && (
                            <span className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">(You)</span>
                          )}
                        </div>
                        <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] mt-0.5">
                          <span>{p.track}</span>
                          {p.headline && (
                            <>
                              <span className="mx-1.5" aria-hidden="true">
                                ·
                              </span>
                              <span>{p.headline}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-semibold text-right text-[#1C1917] dark:text-[#F5F5F4] tabular-nums">
                        {p.currentStreak}d
                      </td>
                      <td className="py-3.5 px-4 font-mono text-right text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                        {p.bestStreak}d
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-right text-[#2563EB] dark:text-[#60A5FA] tabular-nums">
                        {p.bestScore}
                      </td>
                      <td className="py-3.5 pl-4 pr-6 font-mono text-right text-[#57534E] dark:text-[#D1D5DB] tabular-nums">
                        {p.totalSolved}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
