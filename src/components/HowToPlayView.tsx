import React from 'react';
import { ArrowRight } from 'lucide-react';

interface HowToPlayViewProps {
  onStartDaily: () => void;
  onStartQuote: () => void;
  onStartAssociation: () => void;
}

export const HowToPlayView: React.FC<HowToPlayViewProps> = ({
  onStartDaily,
  onStartQuote,
  onStartAssociation,
}) => {
  return (
    <div className="space-y-8">
      {/* Editorial Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-3">
            <div className="text-xs text-[#78716C] dark:text-[#9CA3AF] flex flex-wrap items-center gap-2">
              <span>Three Daily Games</span>
              <span aria-hidden="true">·</span>
              <span>Picture</span>
              <span aria-hidden="true">·</span>
              <span>Quotes</span>
              <span aria-hidden="true">·</span>
              <span>Associations</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#F5F5F4] text-balance">
              Three daily grid puzzles. Pick one to play.
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#D1D5DB]">
              Short rules, one daily run per game, plus unlimited Free Play boards.
            </p>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onStartDaily}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2563EB] rounded-lg hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <span>Play Picture</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onStartQuote}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] dark:text-[#F5F5F4] bg-[#F3F1EC] dark:bg-[#222731] rounded-lg hover:bg-[#E7E5E4] dark:hover:bg-[#2D3340] transition-colors whitespace-nowrap"
            >
              <span>Play Quotes</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onStartAssociation}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#065F46] dark:text-[#6EE7B7] bg-[#ECFDF5] dark:bg-[#064E3B]/45 border border-[#059669]/30 dark:border-[#10B981]/35 rounded-lg hover:bg-[#D1FAE5] dark:hover:bg-[#064E3B]/65 transition-colors whitespace-nowrap"
            >
              <span>Play Associations</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-[#E5E2DC] dark:border-[#2B303B] bg-[#FAF9F7] dark:bg-[#171A21] p-6 flex items-center justify-center min-h-[220px]">
          <div className="w-full max-w-[320px] grid grid-cols-5 gap-2" aria-hidden="true">
            {[
              '#E0F2FE', '#E0F2FE', '#2563EB', '#E0F2FE', '#E0F2FE',
              '#E0F2FE', '#FACC15', '#2563EB', '#E0F2FE', '#E0F2FE',
              '#FACC15', '#FACC15', '#2563EB', '#F97316', '#E0F2FE',
              '#1E40AF', '#1E40AF', '#1E40AF', '#1E40AF', '#1E40AF',
              '#0284C7', '#38BDF8', '#0284C7', '#38BDF8', '#0284C7',
            ].map((bg, i) => (
              <div
                key={i}
                className="aspect-square rounded-lg border border-black/10 dark:border-white/10 shadow-2xs"
                style={{ backgroundColor: bg }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Game 1: Picture Lattice */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">1. Picture Lattice</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Follow A → Z or 1 → 36</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Drag across neighboring boxes to reach each circled clue in order.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Visit Every Box</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Fill 100% of the grid with zero empty boxes to reveal the hidden art.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">3 Daily Stages</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Clear 4×4, 5×5, and 6×6 boards to earn your daily score out of 1,000.
            </p>
          </div>
        </div>
      </div>

      {/* Game 2: Quote Lattice */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">2. Quote Lattice</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Pair Left → Right</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Slide adjacent cards so each quote sits left of its upright portrait.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Chrono Columns</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Order portraits from oldest (top) to newest (bottom) in each column.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Tap ↻ to Flip</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Rotate upside-down portraits. Correct matches turn black and lock.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Bridges &amp; Diagonal</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              On 5×5, use Bridge spaces to slide cards and leave one on each row&apos;s edge.
            </p>
          </div>
        </div>
      </div>

      {/* Game 3: Association Lattice */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-[#1C1917] dark:text-[#F5F5F4]">3. Association Lattice</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Neighbor Links</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Place words so horizontal and vertical neighbors connect naturally.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">Unbroken Rows &amp; Cols</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Every row and column must form one continuous association chain.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">2+ Strong per 2×2</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              Hard mode requires at least two Strong links (★) in every 2×2 block.
            </p>
          </div>

          <div className="bg-white dark:bg-[#171A21] border border-[#E5E2DC] dark:border-[#2B303B] rounded-2xl p-5 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917] dark:text-[#F5F5F4]">No Repeats</h3>
            <p className="text-xs sm:text-sm text-[#57534E] dark:text-[#D1D5DB]">
              The same directed pair (e.g. fire → heat) cannot repeat on the board.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
