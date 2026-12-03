import { useEffect, useRef, useState } from 'react'
import {
  STEPS,
  applyEvent,
  emptyProgress,
  etaSeconds,
  formatElapsed,
  formatEta,
  progressStore,
  stepIndex
} from '../lib/jobProgress'
import { api } from '../lib/api'
import { useEvents } from '../lib/useEvents'
import { useJobWatch } from '../lib/useJobWatch'
import { t } from '../lib/i18n'

/** Live progress for the running job: stage label, percent bar, an estimated
 *  time remaining that ticks down, and a Cancel button. Hidden when idle. */
export default function ProcessingBar(): JSX.Element | null {
  const [progress, setProgress] = useState(progressStore.current)
  const [now, setNow] = useState(Date.now())
  const [cancelling, setCancelling] = useState(false)
  const lastEventAt = useRef(Date.now())

  useEvents((e) => {
    lastEventAt.current = Date.now()
    progressStore.current = applyEvent(progressStore.current, e)
    setProgress(progressStore.current)
    if (e.type === 'job' && ['done', 'failed', 'cancelled'].includes(e.status ?? ''))
      setCancelling(false)
  })

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  // The bar used to be cleared ONLY by a terminal event, and would claim to be
  // processing forever if that event went missing. useJobWatch is where that
  // lesson now lives, so the Dashboard and the clip list get it too.
  useJobWatch({
    active: progress.active,
    lastEventAt,
    onSettled: () => {
      progressStore.current = { ...emptyProgress }
      setProgress(progressStore.current)
      setCancelling(false)
    }
  })

  if (!progress.active) return null
  const eta = etaSeconds(progress, now)
  const pct = Math.round(progress.fraction * 100)

  // Remote rendering set to one worker that isn't there: the clips wait for
  // it, and this brings them back to this PC instead.
  const waiting = Boolean(progress.remote?.startsWith('waiting for'))
  const renderHere = async (): Promise<void> => {
    if (!progress.videoId) return
    try {
      await api.renderLocally(progress.videoId)
    } catch {
      // the next progress event says where the clips are
    }
  }

  const cancel = async (): Promise<void> => {
    if (!progress.videoId) return
    setCancelling(true)
    try {
      await api.cancelProcessing(progress.videoId)
    } catch {
      setCancelling(false)
    }
  }

  const step = stepIndex(progress.stage)
  // A re-render is one step with no measurable progress: an honest moving
  // bar, not a pipeline stuck at "step 1 of 5, 0%".
  const single = progress.kind === 'render' || progress.kind === 'translate'
  const elapsed = progress.startedAt ? now - progress.startedAt : 0
  // Long stages (transcribing an hour of speech, one AI call per batch) can go
  // a while between events. Saying how fresh the last one is, and that this is
  // normal, is the difference between "working" and "is it frozen?".
  const quietFor = progress.lastEventAt ? Math.max(0, now - progress.lastEventAt) : 0
  const quiet = quietFor > 20_000

  return (
    <div className="card space-y-2.5 animate-rise" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="relative flex size-2 shrink-0">
            <span className="absolute inline-flex size-full rounded-full bg-accent opacity-60 animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-accent" />
          </span>
          <p className="label shrink-0">{t('Processing')}</p>
          <p className="text-sm font-semibold truncate" title={progress.title}>
            {progress.title || (single ? t('Applying your changes to a clip') : t('Your video'))}
          </p>
        </div>
        <div className="shrink-0 flex items-center gap-3">
          {!single && (
            <>
              <p className="text-xs text-muted tabular-nums">
                {eta !== null ? `~${formatEta(eta)} ${t('left')}` : t('Estimating time…')}
              </p>
              <p className="text-2xl font-bold tabular-nums leading-none">
                {pct}
                <span className="text-sm text-muted font-semibold">%</span>
              </p>
            </>
          )}
          {/* Reachable from wherever the bar is shown: while a long batch
              runs, the queue is the screen that answers "what's left?" */}
          <button
            className="btn-ghost !px-3 !py-1.5 text-xs"
            onClick={() => window.dispatchEvent(new CustomEvent('open-queue'))}
          >
            {t('Queue')}
          </button>
          {waiting && (
            <button className="btn-ghost !px-3 !py-1.5 text-xs" onClick={renderHere}>
              Render here instead
            </button>
          )}
          <button
            className="btn-ghost !px-3 !py-1.5 text-xs hover:!border-error/50 hover:!text-error"
            onClick={cancel}
            disabled={cancelling || !progress.videoId}
          >
            {cancelling ? t('Cancelling…') : t('Cancel')}
          </button>
        </div>
      </div>

      <div
        className="progress-track h-2"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('Video processing progress')}
      >
        <div className="progress-fill" style={{ width: single ? '100%' : `${Math.max(2, pct)}%` }} />
      </div>

      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs">
        <p className="truncate">
          <span className="font-medium">{progress.label || 'Working…'}</span>
          {progress.detail && progress.stage !== 'render' ? (
            <span className="text-muted"> · {progress.detail}</span>
          ) : null}
        </p>
        <p className="text-muted tabular-nums">
          {t('Elapsed')} {formatElapsed(elapsed)}
          {progress.lastEventAt ? (
            <>
              {' · '}
              <span className={quiet ? 'text-warn' : ''}>
                {t('last update')} {formatElapsed(quietFor)} {t('ago')}
              </span>
              {quiet ? ` · ${t('still working, long steps report rarely')}` : ''}
            </>
          ) : null}
        </p>
      </div>

      {/* Where in the pipeline this is: done steps ticked, the current one lit. */}
      <ol className={single ? 'hidden' : 'grid grid-cols-5 gap-2'}>
        {STEPS.map((s, i) => {
          const done = step > i
          const current = step === i
          return (
            <li
              key={s.id}
              aria-current={current ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-lg border px-2 py-1 text-xs transition-colors ${
                current
                  ? 'border-accent/50 bg-accent/[0.08] text-ink'
                  : done
                    ? 'border-success/30 bg-success/[0.07] text-ink/80'
                    : 'border-line text-muted'
              }`}
            >
              <span
                className={`grid size-4 shrink-0 place-items-center rounded-full text-[9px] font-bold ${
                  current
                    ? 'bg-accent text-white'
                    : done
                      ? 'bg-success text-white'
                      : 'bg-raised text-muted'
                }`}
                aria-hidden
              >
                {done ? '✓' : i + 1}
              </span>
              <span className="truncate font-medium">{t(s.label)}</span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
