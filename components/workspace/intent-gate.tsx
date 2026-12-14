'use client'

import { useEffect, useState } from 'react'
import { Check, HelpCircle, Lock, Minus, Plus, Sparkles, Unlock } from 'lucide-react'
import {
  COMPLEXITY_TIERS,
  HYPOTHESIS_MIN_LENGTH,
  validateHypothesis,
  type ComplexityLevel,
} from '@/lib/content'
import type { GateState } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

interface IntentGateProps {
  gateState: GateState
  recordedPremise: string | null
  hasLockedAnswer: boolean
  activePrompt?: string
  onConfirm: (premise: string, complexity: ComplexityLevel) => void
  onOpenGuide: () => void
}

export function IntentGate({
  gateState,
  recordedPremise,
  hasLockedAnswer,
  activePrompt,
  onConfirm,
  onOpenGuide,
}: IntentGateProps) {
  const [draft, setDraft] = useState(recordedPremise ?? '')
  const [complexity, setComplexity] = useState<ComplexityLevel>(2)
  const [editing, setEditing] = useState(!recordedPremise)
  const [submitted, setSubmitted] = useState(false)

  useEffect(() => {
    setDraft(recordedPremise ?? '')
    setEditing(!recordedPremise)
    setSubmitted(false)
  }, [recordedPremise, hasLockedAnswer, activePrompt])

  if (gateState === 'bypassed') return null

  const tier = COMPLEXITY_TIERS[complexity]
  const check = validateHypothesis(draft, complexity, activePrompt)
  const showFeedback =
    (submitted || draft.trim().length >= HYPOTHESIS_MIN_LENGTH) && !check.valid && Boolean(check.reason)

  const stepComplexity = (delta: -1 | 1) => {
    setComplexity((prev) => Math.max(1, Math.min(3, prev + delta)) as ComplexityLevel)
  }

  const handleApplyTemplate = () => {
    const trimmed = draft.trim()
    const base = trimmed.endsWith('.') || trimmed.endsWith('!') || trimmed.endsWith('?')
      ? `${trimmed} `
      : trimmed
        ? `${trimmed}. `
        : ''
    setDraft(`${base}${tier.template}`)
    setSubmitted(false)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (!check.valid) return
    onConfirm(draft.trim(), complexity)
    setEditing(false)
  }

  if (gateState === 'unlocked' && !editing && recordedPremise) {
    return (
      <div className="w-full px-4 pt-2 md:px-8">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 rounded-xl border border-indigo-500/35 bg-indigo-950/20 px-3.5 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2">
            <Unlock className="size-3.5 shrink-0 text-indigo-300" />
            <span className="shrink-0 font-medium text-indigo-200">Premise confirmed:</span>
            <span className="truncate text-foreground">“{recordedPremise}”</span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-md border border-indigo-400/25 bg-indigo-900/40 px-2 py-0.5 text-[11px] font-medium text-indigo-200">
              {tier.label}
            </span>
            <button
              type="button"
              onClick={() => {
                setEditing(true)
                setSubmitted(false)
              }}
              className="rounded-md px-2 py-0.5 text-[11px] font-medium text-indigo-200 transition-colors hover:bg-indigo-500/20 hover:text-white"
            >
              Edit
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full px-4 pt-2 md:px-8">
      <form
        onSubmit={handleSubmit}
        aria-label="Intent Gate"
        className="mx-auto w-full max-w-3xl space-y-3 rounded-2xl border border-indigo-500/45 bg-[#0D0D14] p-4 shadow-lg shadow-indigo-950/30"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-950/60 px-2.5 py-1 text-xs font-medium text-indigo-200">
              <Lock className="size-3" />
              Intent Gate
            </span>
            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] text-zinc-400 transition-colors hover:bg-indigo-950/50 hover:text-indigo-200"
            >
              <HelpCircle className="size-3" />
              <span>How it works?</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-zinc-400">Thinking depth:</span>
            <span className="text-xs font-semibold text-indigo-200">{tier.label}</span>
            <div className="ml-1 inline-flex items-center rounded-lg border border-indigo-500/30 bg-zinc-950/90 p-0.5">
              <button
                type="button"
                onClick={() => stepComplexity(-1)}
                disabled={complexity === 1}
                aria-label="Decrease thinking depth"
                className="flex size-6 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-indigo-950/70 hover:text-white disabled:opacity-30"
              >
                <Minus className="size-3" />
              </button>
              <span className="px-2 font-mono text-[11px] text-zinc-200">{complexity}/3</span>
              <button
                type="button"
                onClick={() => stepComplexity(1)}
                disabled={complexity === 3}
                aria-label="Increase thinking depth"
                className="flex size-6 items-center justify-center rounded-md text-zinc-300 transition-colors hover:bg-indigo-950/70 hover:text-white disabled:opacity-30"
              >
                <Plus className="size-3" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-zinc-300">{tier.tagline}</p>
          <button
            type="button"
            onClick={handleApplyTemplate}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/30 bg-indigo-950/40 px-2.5 py-1 text-[11px] font-medium text-indigo-200 transition-colors hover:border-violet-400/60 hover:bg-indigo-900/50 hover:text-white"
          >
            <Sparkles className="size-3 text-violet-300" />
            <span>Use {tier.label} template</span>
          </button>
        </div>

        <textarea
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            if (submitted) setSubmitted(false)
          }}
          rows={2}
          placeholder={tier.placeholder}
          className="w-full resize-none rounded-xl border border-indigo-500/30 bg-zinc-950/80 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
        />

        {showFeedback && (
          <p className="rounded-lg border border-amber-500/35 bg-amber-950/20 px-3 py-2 text-xs text-amber-200">
            {check.reason}
          </p>
        )}

        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[11px] text-zinc-400">
            {draft.trim().length} / {tier.minLength} chars · {tier.label}
          </span>
          <button
            type="submit"
            disabled={!check.valid}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:from-indigo-500 hover:to-violet-500 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Check className="size-3.5" />
            <span>Confirm Premise</span>
          </button>
        </div>
      </form>
    </div>
  )
}