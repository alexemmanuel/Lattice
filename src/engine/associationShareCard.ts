import { formatDurationMs } from './pictureEngine';
import { AssociationDailySummary } from '../types/association';

export function buildAssociationLinkedInPostText(
  summary: AssociationDailySummary,
  rank: number | null,
  totalPlayers: number,
  streak: number,
  playerName: string
): string {
  const rankLine =
    rank !== null && totalPlayers > 0
      ? `Global Rank: #${rank} of ${totalPlayers}`
      : `Daily Streak: ${streak}d`;

  const stageLines = summary.stages
    .map(
      (s) =>
        `${s.size}×${s.size}${s.strengthGradientMode ? ' Strength Gradient' : ''}: ${formatDurationMs(s.timeMs)} (${s.moves} moves)`
    )
    .join('\n');

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  return [
    `Lattice · Association Matrix #${summary.challengeNumber} — ${summary.score}/1000`,
    `${summary.archetype} · ${rankLine}`,
    '',
    stageLines,
    `Time: ${formatDurationMs(summary.totalTimeMs)} · Accuracy: ${summary.precisionPct}%`,
    '',
    `Every row, every column, zero repeated pairs. Can you beat ${playerName}'s score?`,
    `${appUrl}/?mode=association&challenge=${summary.score}&by=${encodeURIComponent(playerName)}&date=${summary.dateKey}&time=${summary.totalTimeMs}`,
  ].join('\n');
}

export function buildAssociationChallengeUrl(
  summary: AssociationDailySummary,
  playerName: string
): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const params = new URLSearchParams({
    mode: 'association',
    challenge: String(summary.score),
    by: playerName,
    date: summary.dateKey,
    time: String(summary.totalTimeMs),
  });
  return `${origin}/?${params.toString()}`;
}

export function downloadAssociationShareCardPng(
  summary: AssociationDailySummary,
  playerName: string,
  headline: string,
  rank: number | null,
  totalPlayers: number,
  streak: number
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#F8F7F4';
  ctx.fillRect(0, 0, 1200, 630);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E2DC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(40, 40, 1120, 550, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText('LATTICE · WORD ASSOCIATION MATRIX', 84, 110);

  ctx.fillStyle = '#78716C';
  ctx.font = '500 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Daily #${summary.challengeNumber} · ${summary.dateKey}`, 84, 146);

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 84px ui-monospace, monospace';
  ctx.fillText(String(summary.score), 84, 265);
  ctx.fillStyle = '#78716C';
  ctx.font = '500 28px ui-monospace, monospace';
  ctx.fillText('/ 1000', 275, 265);

  ctx.fillStyle = '#059669';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(summary.archetype, 84, 320);

  ctx.fillStyle = '#1C1917';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(playerName, 84, 415);
  if (headline) {
    ctx.fillStyle = '#57534E';
    ctx.font = '400 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(headline, 84, 448);
  }

  const metrics = [
    ['Total Time', formatDurationMs(summary.totalTimeMs)],
    ['Accuracy', `${summary.precisionPct}%`],
    ['Global Rank', rank ? `#${rank}/${totalPlayers}` : `${streak}d streak`],
  ];
  metrics.forEach(([label, val], idx) => {
    const x = 84 + idx * 240;
    ctx.fillStyle = '#78716C';
    ctx.font = '500 18px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, x, 505);
    ctx.fillStyle = '#1C1917';
    ctx.font = '700 26px ui-monospace, monospace';
    ctx.fillText(val, x, 540);
  });

  // Spoiler-free linked matrix schematic on right
  const boxX = 770;
  const boxY = 125;
  ctx.fillStyle = '#FAF9F7';
  ctx.strokeStyle = '#E5E2DC';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, 330, 390, 20);
  ctx.fill();
  ctx.stroke();

  summary.stages.forEach((st, idx) => {
    const y = boxY + 34 + idx * 175;
    ctx.fillStyle = '#1C1917';
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(`Stage ${st.stageNumber}: ${st.size}×${st.size}`, boxX + 28, y + 18);
    ctx.fillStyle = '#57534E';
    ctx.font = '500 16px ui-monospace, monospace';
    ctx.fillText(`${formatDurationMs(st.timeMs)} · ${st.moves} moves`, boxX + 28, y + 44);

    const cellSz = 16;
    const gap = 8;
    for (let r = 0; r < st.size; r++) {
      for (let c = 0; c < st.size; c++) {
        const cx = boxX + 28 + c * (cellSz + gap);
        const cy = y + 60 + r * (cellSz + gap);
        if (c < st.size - 1) {
          ctx.fillStyle = '#059669';
          ctx.fillRect(cx + cellSz, cy + cellSz / 2 - 1, gap, 2);
        }
        if (r < st.size - 1) {
          ctx.fillStyle = '#059669';
          ctx.fillRect(cx + cellSz / 2 - 1, cy + cellSz, 2, gap);
        }
        ctx.fillStyle = (r + c) % 2 === 0 ? '#059669' : '#2563EB';
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellSz, cellSz, 4);
        ctx.fill();
      }
    }
  });

  const link = document.createElement('a');
  link.download = `association-lattice-${summary.dateKey}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
