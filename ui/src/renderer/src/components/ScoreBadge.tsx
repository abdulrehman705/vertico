/** Score badge tinting from sky (high) through blue-grey (low). */
export default function ScoreBadge({ score }: { score: number }): JSX.Element {
  const cls =
    score >= 80
      ? 'bg-accent text-white'
      : score >= 65
        ? 'bg-surface text-accent ring-1 ring-accent/30'
        : 'bg-surface text-muted ring-1 ring-line'
  return (
    <span className={`px-2 py-0.5 rounded-md text-sm font-bold tabular-nums shadow-sm ${cls}`}>{score}</span>
  )
}
