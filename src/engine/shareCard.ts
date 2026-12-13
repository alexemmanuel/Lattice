import { DailyRunSummary } from '../types/game';
import { formatDurationMs } from './pictureEngine';

export function buildChallengeUrl(
  summary: DailyRunSummary,
  playerName: string
): string {
  const base = typeof window !== 'undefined' ? window.location.origin : '';
  const params = new URLSearchParams({
    date: summary.dateKey,
    challenge: String(summary.score),
    time: String(summary.totalTimeMs),
    by: playerName.slice(0, 32),
  });
  return `${base}/?${params.toString()}`;
}

export function buildLinkedInPostText(
  summary: DailyRunSummary,
  rank: number | null,
  totalPlayers: number,
  streak: number,
  playerName: string
): string {
  const stageRows = summary.stages.map((st) => {
    const clean = st.moves <= st.parMoves + 2 && st.hintsUsed === 0;
    const tileEmojis = Array.from({ length: st.gridSize }, (_, idx) => {
      if (st.hintsUsed > 0 && idx === st.gridSize - 1) return '🟨';
      if (st.stageNumber === 1) return clean ? '🟧' : '⬜';
      if (st.stageNumber === 2) return clean ? '🟦' : '⬜';
      return clean ? '🟩' : '⬜';
    }).join('');
    const range = `${st.startLabel}→${st.endLabel}`.padEnd(5);
    return `${range}  ${tileEmojis}  ${formatDurationMs(st.timeMs)}`;
  });

  const rankLine =
    rank !== null && totalPlayers > 0
      ? `Global Rank: #${rank} of ${totalPlayers} today`
      : `Title: ${summary.archetype}`;

  const streakLine = streak > 1 ? ` · ${streak}-day streak` : '';
  const challengeUrl = buildChallengeUrl(summary, playerName);

  return [
    `LATTICE #${summary.challengeNumber} · ${summary.score}/1000${streakLine}`,
    `Completed all 3 full-grid puzzles in ${formatDurationMs(summary.totalTimeMs)} (${summary.precisionPct}% accuracy)`,
    rankLine,
    '',
    ...stageRows,
    '',
    `Can you fill every box in order and beat ${summary.score} today? (No spoilers!)`,
    challengeUrl,
  ].join('\n');
}

export function buildLinkedInShareUrl(postText: string): string {
  return `https://www.linkedin.com/feed/?shareActive=true&mini=true&text=${encodeURIComponent(postText)}`;
}

export function downloadShareCardPng(
  summary: DailyRunSummary,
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

  ctx.fillStyle = '#E5E2DC';
  for (let x = 36; x < 1200; x += 48) {
    for (let y = 36; y < 630; y += 48) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E2DC';
  ctx.lineWidth = 2;
  roundRect(ctx, 56, 52, 1088, 526, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 28px "Bricolage Grotesque", sans-serif';
  ctx.fillText('LATTICE', 104, 118);

  ctx.fillStyle = '#78716C';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(`DAILY PICTURE PUZZLE #${summary.challengeNumber}  ·  ${summary.dateKey}`, 248, 117);

  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(104, 146);
  ctx.lineTo(1096, 146);
  ctx.stroke();

  ctx.fillStyle = '#57534E';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Daily Puzzle Score', 104, 198);

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 96px "IBM Plex Mono", monospace';
  ctx.fillText(String(summary.score), 100, 294);

  ctx.fillStyle = '#78716C';
  ctx.font = '500 28px "IBM Plex Mono", monospace';
  ctx.fillText('/ 1000', 322, 294);

  ctx.fillStyle = '#2563EB';
  ctx.font = '600 24px "Bricolage Grotesque", sans-serif';
  ctx.fillText(summary.archetype, 104, 344);

  const rankText =
    rank !== null && totalPlayers > 0
      ? `Global Rank #${rank} of ${totalPlayers}${streak > 1 ? `  ·  ${streak}-day streak` : ''}`
      : streak > 1
        ? `${streak}-day streak  ·  3 Hidden Pictures Uncovered`
        : '3 Hidden Pictures Uncovered';

  ctx.fillStyle = '#57534E';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(rankText, 104, 380);

  const kpis = [
    { label: 'Total Time', value: formatDurationMs(summary.totalTimeMs) },
    { label: 'Path Accuracy', value: `${summary.precisionPct}%` },
    { label: 'Hints Used', value: String(summary.hintsUsed) },
  ];
  kpis.forEach((kpi, idx) => {
    const x = 104 + idx * 195;
    ctx.fillStyle = '#78716C';
    ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(kpi.label, x, 448);

    ctx.fillStyle = '#1C1917';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.fillText(kpi.value, x, 484);
  });

  ctx.fillStyle = '#F8F7F4';
  ctx.strokeStyle = '#E5E2DC';
  roundRect(ctx, 688, 182, 408, 312, 16);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#57534E';
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Today’s 3 Hidden Pictures (Spoiler-Free)', 716, 218);

  const accentColors = ['#EA580C', '#2563EB', '#059669'];

  summary.stages.forEach((stage, i) => {
    const rowY = 264 + i * 78;
    ctx.fillStyle = '#1C1917';
    ctx.font = '600 17px "Bricolage Grotesque", sans-serif';
    ctx.fillText(
      `Stage 0${stage.stageNumber} · ${stage.startLabel}→${stage.endLabel} (${stage.gridSize}×${stage.gridSize})`,
      716,
      rowY
    );

    ctx.fillStyle = '#78716C';
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(
      `${formatDurationMs(stage.timeMs)}  ·  ${stage.parMoves} boxes`,
      716,
      rowY + 22
    );

    const barX = 930;
    const barW = 136;
    const barH = 12;
    ctx.fillStyle = '#E7E5E4';
    roundRect(ctx, barX, rowY - 4, barW, barH, 6);
    ctx.fill();

    const ratio = Math.min(1, stage.parMoves / Math.max(stage.parMoves, stage.moves));
    ctx.fillStyle = accentColors[i];
    roundRect(ctx, barX, rowY - 4, Math.max(22, Math.round(barW * ratio)), barH, 6);
    ctx.fill();
  });

  ctx.strokeStyle = '#E7E5E4';
  ctx.beginPath();
  ctx.moveTo(104, 522);
  ctx.lineTo(1096, 522);
  ctx.stroke();

  ctx.fillStyle = '#1C1917';
  ctx.font = '600 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(playerName, 104, 554);

  if (headline) {
    ctx.fillStyle = '#78716C';
    ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
    const nameWidth = ctx.measureText(playerName).width;
    ctx.fillText(`  ·  ${headline}`, 104 + nameWidth, 554);
  }

  ctx.fillStyle = '#2563EB';
  ctx.font = '600 15px "IBM Plex Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('FILL EVERY BOX · PLAY LATTICE', 1096, 554);
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.download = `lattice-daily-${summary.challengeNumber}.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
