'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  HelpCircle,
  Lock,
  ShieldCheck,
  X,
} from 'lucide-react'
import type { AlertSeverity, ComputedAuditMetrics, ReasoningStep } from '@/lib/content'
import type { PanelTab, TelemetryStore } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

interface ControlPanelProps {
  open: boolean
  onClose: () => void
  tab: PanelTab
  onTabChange: (tab: PanelTab) => void
  telemetry: TelemetryStore
  activeStep: number
  confirmedSteps: number[]
  onStepChange: (step: number) => void
  onConfirmStep: (step: number) => void
  released: boolean
  reasoningSteps: ReasoningStep[]
  auditMetrics: ComputedAuditMetrics
  reviewedAlertIds: string[]
  onReviewAlert: (id: string) => void
  focusVerificationsSignal?: number
  expandSourcesSignal?: number
}

const SEVERITY_BADGE_STYLES: Record<AlertSeverity, string> = {
  critical: 'border-red-500/40 bg-red-500/15 text-red-400',
  high: 'border-orange-500/40 bg-orange-500/15 text-orange-400',
  medium: 'border-yellow-500/40 bg-yellow-500/15 text-yellow-300',
  low: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400',
}

function getCertaintyBarColor(score: number): string {
  if (score <= 30) return 'bg-red-500'
  if (score <= 50) return 'bg-orange-500'
  if (score <= 80) return 'bg-yellow-400'
  return 'bg-emerald-500'
}

export function ControlPanel({
  open,
  onClose,
  tab,
  onTabChange,
  telemetry,
  activeStep,
  confirmedSteps,
  onStepChange,
  onConfirmStep,
  released,
  reasoningSteps,
  auditMetrics,
  reviewedAlertIds,
  onReviewAlert,
  focusVerificationsSignal = 0,
  expandSourcesSignal = 0,
}: ControlPanelProps) {
  const [revealedHints, setRevealedHints] = useState<number[]>([])
  const [showConfidenceTab, setShowConfidenceTab] = useState(false)
  const [verificationsTabOpen, setVerificationsTabOpen] = useState(true)
  const [sourcesTabOpen, setSourcesTabOpen] = useState(false)
  const [openVerificationIds, setOpenVerificationIds] = useState<string[]>([])
  const verificationsSectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (focusVerificationsSignal > 0 && open && tab === 'audit') {
      setVerificationsTabOpen(true)
      verificationsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [focusVerificationsSignal, open, tab])

  useEffect(() => {
    if (expandSourcesSignal > 0 && open && tab === 'audit') {
      setSourcesTabOpen(true)
    }
  }, [expandSourcesSignal, open, tab])

  const toggleHint = (index: number) => {
    const willReveal = !revealedHints.includes(index)
    setRevealedHints((prev) => (willReveal ? [...prev, index] : prev.filter((i) => i !== index)))
    if (willReveal) {
      telemetry.countHint()
      telemetry.log('hint_revealed', { step: index + 1 })
    }
  }

  const toggleVerificationDrawer = (id: string) => {
    setOpenVerificationIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const highestConfirmed = confirmedSteps.length > 0 ? Math.max(...confirmedSteps) : -1
  const maxUnlockedPhase = Math.max(activeStep, highestConfirmed + 1)

  const totalAlerts = auditMetrics.alerts.length
  const reviewedCount = reviewedAlertIds.length
  const pendingAlertsCount = Math.max(0, totalAlerts - reviewedCount)
  const allAlertsReviewed = pendingAlertsCount === 0

  const unverifiedSourcesCount = auditMetrics.sources.filter((s) => s.status !== 'verified').length

  return (
    <aside
      aria-label="Critical analysis controls"
      aria-hidden={!open}
      className={cn(
        'fixed inset-y-0 right-0 z-30 flex w-80 shrink-0 flex-col border-l border-sidebar-border bg-sidebar transition-all duration-200 lg:static lg:z-auto',
        open ? 'translate-x-0 lg:w-96' : 'pointer-events-none translate-x-full lg:w-0 lg:border-l-0',
      )}
    >
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-sidebar-border px-3">
        <div role="tablist" className="flex flex-1 rounded-lg bg-background p-1">
          {(['scaffolding', 'audit'] as PanelTab[]).map((t) => {
            const active = tab === t
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onTabChange(t)}
                className={cn(
                  'flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition-colors',
                  active
                    ? 'bg-accent text-foreground shadow-xs'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t}
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          aria-label="Close control panel"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 [scrollbar-gutter:stable]">
        {!released ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 bg-background/40 p-6 text-center">
            <Lock className="size-5 text-muted-foreground" />
            <p className="text-xs font-medium text-foreground">Complete your premise first</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Scaffolding steps and Audit metrics unlock once the Intent Gate is confirmed.
            </p>
          </div>
        ) : tab === 'scaffolding' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                Reasoning Phases
              </p>
              <span className="font-mono text-[11px] text-muted-foreground">
                {confirmedSteps.length}/{reasoningSteps.length} confirmed
              </span>
            </div>

            <ol className="space-y-3">
              {reasoningSteps.map((step, index) => {
                const isActive = index === activeStep
                const isConfirmed = confirmedSteps.includes(index)
                const isUnlocked = index <= maxUnlockedPhase
                const hintOpen = revealedHints.includes(index)
                const canGoPrev = index > 0
                const canGoNext = index < reasoningSteps.length - 1 && index <= highestConfirmed

                return (
                  <li
                    key={step.title}
                    className={cn(
                      'rounded-xl border p-3.5 transition-colors',
                      isActive
                        ? 'border-border bg-accent/50'
                        : isConfirmed
                          ? 'border-border/80 bg-background/50'
                          : isUnlocked
                            ? 'border-border/70 bg-background/35'
                            : 'border-border/40 bg-background/20 opacity-60',
                    )}
                  >
                    <button
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => isUnlocked && onStepChange(index)}
                      className={cn(
                        'flex w-full items-start gap-3 text-left',
                        !isUnlocked && 'cursor-not-allowed',
                      )}
                    >
                      <span
                        className={cn(
                          'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                          isActive
                            ? 'border-foreground bg-foreground text-background'
                            : isConfirmed
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                              : isUnlocked
                                ? 'border-border bg-background text-foreground'
                                : 'border-border text-muted-foreground',
                        )}
                      >
                        {isConfirmed ? <Check className="size-3.5" /> : index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-medium text-foreground">{step.title}</span>
                          {!isUnlocked && <Lock className="size-3.5 shrink-0 text-muted-foreground" />}
                        </div>
                        {isActive && (
                          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {step.description}
                          </p>
                        )}
                      </div>
                    </button>

                    {isActive && (
                      <div className="mt-3 space-y-2.5 pl-9">
                        <div className="space-y-1.5">
                          {step.questions.map((q) => (
                            <p
                              key={q}
                              className="rounded-lg border border-border/70 bg-background/70 px-2.5 py-2 text-xs leading-relaxed text-foreground"
                            >
                              {q}
                            </p>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => toggleHint(index)}
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
                          >
                            <HelpCircle className="size-3.5" />
                            <span>{hintOpen ? 'Hide example' : 'Show example'}</span>
                          </button>

                          {isConfirmed ? (
                            <button
                              type="button"
                              onClick={() => onConfirmStep(index)}
                              title="Click to unconfirm phase"
                              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-mono text-[11px] text-emerald-400 transition hover:bg-emerald-500/10"
                            >
                              <CheckCircle2 className="size-3.5" /> Confirmed
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onConfirmStep(index)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-accent/80 px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-accent"
                            >
                              <Check className="size-3.5 text-muted-foreground" />
                              Confirm Phase
                            </button>
                          )}
                        </div>

                        {hintOpen && (
                          <p className="rounded-lg border border-border/80 bg-background px-2.5 py-2 font-mono text-[11px] leading-relaxed text-muted-foreground">
                            {step.hint}
                          </p>
                        )}

                        <div className="flex items-center justify-between gap-2 border-t border-border/70 pt-2.5">
                          <button
                            type="button"
                            disabled={!canGoPrev}
                            onClick={() => canGoPrev && onStepChange(index - 1)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/80 px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ChevronLeft className="size-3.5" />
                            Previous
                          </button>

                          <span className="font-mono text-xs text-muted-foreground">
                            Step {index + 1} of {reasoningSteps.length}
                          </span>

                          <button
                            type="button"
                            disabled={!canGoNext}
                            onClick={() => canGoNext && onStepChange(index + 1)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/80 px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            Next
                            <ChevronRight className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 1. Certainty card with Confidence breakdown tab below percentage */}
            <section className="space-y-3 rounded-xl border border-border bg-background/60 p-3.5">
              <div className="text-lg font-semibold text-foreground">
                {auditMetrics.certaintyScore}% certainty
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-accent">
                <div
                  className={cn(
                    'h-full rounded-full transition-all',
                    getCertaintyBarColor(auditMetrics.certaintyScore),
                  )}
                  style={{ width: `${auditMetrics.certaintyScore}%` }}
                />
              </div>

              <p className="text-xs leading-relaxed text-muted-foreground">
                From {auditMetrics.breakdown.verifiedFacts}/{auditMetrics.breakdown.totalFacts} verified facts,{' '}
                {auditMetrics.breakdown.verifiedSourcesCount}/{auditMetrics.breakdown.totalSourcesCount} verified sources, and{' '}
                {auditMetrics.breakdown.inferredStatements} inferred claims.
              </p>

              <div className="pt-0.5">
                <button
                  type="button"
                  role="tab"
                  aria-selected={showConfidenceTab}
                  onClick={() => setShowConfidenceTab((prev) => !prev)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    showConfidenceTab
                      ? 'border-foreground/30 bg-accent text-foreground'
                      : 'border-border bg-background text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>Confidence breakdown</span>
                  {showConfidenceTab ? (
                    <ChevronUp className="size-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="size-3.5 shrink-0" />
                  )}
                </button>
              </div>

              {showConfidenceTab && (
                <div className="space-y-2.5 border-t border-border/80 pt-3">
                  {auditMetrics.confidenceIndicators.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-foreground">{item.label}</span>
                        <span className="font-mono text-muted-foreground">{item.value}%</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-accent">
                        <div
                          className="h-full rounded-full bg-foreground/65 transition-all"
                          style={{ width: `${item.value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2. Verifications unified tab container */}
            <section
              ref={verificationsSectionRef}
              className="overflow-hidden rounded-xl border border-border bg-background/60"
            >
              <button
                type="button"
                role="tab"
                aria-expanded={verificationsTabOpen}
                onClick={() => setVerificationsTabOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-accent/40"
              >
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 shrink-0 text-muted-foreground" />
                  <span className="text-sm font-semibold text-foreground">Verifications</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-xs font-medium',
                      allAlertsReviewed
                        ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-400'
                        : 'border-border bg-accent/60 text-muted-foreground',
                    )}
                  >
                    {allAlertsReviewed ? 'All reviewed' : `${pendingAlertsCount} to confirm`}
                  </span>
                  {verificationsTabOpen ? (
                    <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                  )}
                </div>
              </button>

              {verificationsTabOpen && (
                <div className="divide-y divide-border/80 border-t border-border/80">
                  {auditMetrics.alerts.map((alert) => {
                    const isReviewed = reviewedAlertIds.includes(alert.id)
                    const isDrawerOpen = openVerificationIds.includes(alert.id)
                    return (
                      <div key={alert.id} className="space-y-2.5 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold leading-snug text-foreground">
                            {alert.title}
                          </p>
                          <span
                            className={cn(
                              'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize',
                              SEVERITY_BADGE_STYLES[alert.severity],
                            )}
                          >
                            {alert.severity}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-muted-foreground">{alert.detail}</p>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                          <button
                            type="button"
                            onClick={() => toggleVerificationDrawer(alert.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-background/80 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                          >
                            <span>How to verify</span>
                            {isDrawerOpen ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )}
                          </button>

                          {isReviewed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                              <CheckCircle2 className="size-3.5" /> Reviewed
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onReviewAlert(alert.id)}
                              className="rounded-lg border border-border bg-accent/70 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                            >
                              Mark as Reviewed
                            </button>
                          )}
                        </div>

                        {isDrawerOpen && (
                          <div className="space-y-1 rounded-lg border border-border/80 bg-background/80 p-2.5 text-xs">
                            <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                              <span>VERIFICATION RECOMMENDATION</span>
                              <span>{alert.location}</span>
                            </div>
                            <p className="leading-relaxed text-foreground">
                              {alert.verificationRecommendation}
                            </p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* 3. Cited Sources unified tab container */}
            <section className="overflow-hidden rounded-xl border border-border bg-background/60">
              <button
                type="button"
                role="tab"
                aria-expanded={sourcesTabOpen}
                onClick={() => setSourcesTabOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left transition-colors hover:bg-accent/40"
              >
                <span className="text-sm font-semibold text-foreground">Cited Sources</span>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-xs font-medium',
                      unverifiedSourcesCount === 0
                        ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-400'
                        : 'border-border bg-accent/60 text-muted-foreground',
                    )}
                  >
                    {unverifiedSourcesCount === 0
                      ? 'All verified'
                      : `${unverifiedSourcesCount} unverified`}
                  </span>
                  {sourcesTabOpen ? (
                    <ChevronUp className="size-4 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                  )}
                </div>
              </button>

              {sourcesTabOpen && (
                <ul className="divide-y divide-border/80 border-t border-border/80">
                  {auditMetrics.sources.map((src) => {
                    const verified = src.status === 'verified'
                    return (
                      <li key={src.title} className="space-y-1.5 p-3.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-start gap-1 font-medium text-foreground underline-offset-4 hover:underline"
                          >
                            <span>{src.title}</span>
                            <ExternalLink className="mt-0.5 size-3 shrink-0 text-muted-foreground" />
                          </a>
                          <span
                            className={cn(
                              'shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                              verified
                                ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-400'
                                : 'border-red-500/40 bg-red-500/15 text-red-400',
                            )}
                          >
                            {src.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                          <span>
                            {src.domain} · {src.year}
                          </span>
                          <span>{src.groundedClaims} claims</span>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          </div>
        )}
      </div>
    </aside>
  )
}