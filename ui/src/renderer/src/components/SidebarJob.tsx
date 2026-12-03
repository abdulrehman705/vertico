import { useEffect, useState } from 'react'
import { applyEvent, etaSeconds, formatEta, progressStore } from '../lib/jobProgress'
import { useEvents } from '../lib/useEvents'
import { t } from '../lib/i18n'

/** The running job, small, in the sidebar: visible from every page, so
 *  nobody has to go back to the Dashboard to see whether it is still going.
 *  Clicking it opens the queue. Hidden when nothing runs. */
export default function SidebarJob(): JSX.Element | null {
  const [progress, setProgress] = useState(progressStore.current)
  const [now, setNow] = useState(Date.now())

  useEvents((e) => {
    if (e.type !== 'progress' && e.type !== 'job') return
    progressStore.current = applyEvent(progressStore.current, e)
    setProgress(progressStore.current)
  })
  // Another component may have cleared the shared store (a missed "done"
  // event recovered by polling); follow it rather than show a stale job.
  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now())
      setProgress(progressStore.current)
    }, 1000)
    return () => clearInterval(id)
  }, [])

  if (!progress.active) return null
  const pct = Math.round(progress.fraction * 100)
  const single = progress.kind === 'render' || progress.kind === 'translate'
  const eta = etaSeconds(progress, now)

  return (
    <button
      onClick={() => window.dispatchEvent(new CustomEvent('open-queue'))}
      className="mx-3 mb-2 rounded-xl border border-accent/30 bg-accent/[0.08] px-3 py-2.5 text-left transition-colors hover:bg-accent/[0.14]"
      title={progress.title}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-xs font-medium">{progress.label || t('Working…')}</span>
        {!single && (
          <span className="shrink-0 text-xs font-semibold tabular-nums text-accent">{pct}%</span>
        )}
      </div>
      <div className="progress-track mt-1.5 h-1">
        <div className="progress-fill" style={{ width: single ? '100%' : `${Math.max(3, pct)}%` }} />
      </div>
      <p className="mt-1.5 truncate text-[10px] text-muted tabular-nums">
        {single
          ? t('Open the queue to see what is left')
          : eta !== null
            ? `~${formatEta(eta)} ${t('left')}`
            : t('Estimating time…')}
      </p>
    </button>
  )
}
