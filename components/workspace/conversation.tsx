'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, CheckCircle2, Lock } from 'lucide-react'
import type { AnswerContent, Message } from '@/lib/content'
import type { Mode } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

interface ConversationProps {
  messages: Message[]
  isThinking: boolean
  mode: Mode
  activeStep: number
  confirmedSteps: number[]
  onStepChange: (step: number) => void
  onConfirmStep: (step: number) => void
  pendingAdaptationPrompt?: string | null
  onConfirmAdaptation?: (adaptationNote: string) => void
}

function SpiralAvatar({ pulse = false }: { pulse?: boolean }) {
  return (
    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-card">
      <img
        src="/spiral.svg"
        alt=""
        aria-hidden="true"
        className={cn('size-full scale-125 object-contain', pulse && 'animate-pulse')}
      />
    </div>
  )
}

function stripLeadingNumber(title: string): string {
  return title.replace(/^\d+\.\s*/, '')
}

function AnswerBody({
  content,
  mode,
  activeStep,
  confirmedSteps,
  onStepChange,
  onConfirmStep,
}: {
  content: AnswerContent
  mode: Mode
  activeStep: number
  confirmedSteps: number[]
  onStepChange: (step: number) => void
  onConfirmStep: (step: number) => void
}) {
  if (mode === 'production' || content.sections.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-foreground">{content.lead}</p>
        {content.code && (
          <pre className="overflow-x-auto rounded-xl border border-border bg-background/80 p-3.5 font-mono text-xs leading-relaxed text-foreground">
            <code>{content.code.snippet}</code>
          </pre>
        )}
      </div>
    )
  }

  const totalSteps = content.sections.length
  const safeIndex = Math.max(0, Math.min(activeStep, totalSteps - 1))
  const currentSection = content.sections[safeIndex]
  const isConfirmed = confirmedSteps.includes(safeIndex)

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-foreground">{content.lead}</p>

      <div className="space-y-3 rounded-xl border border-border bg-card/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-xs font-semibold',
                isConfirmed
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                  : 'border-foreground bg-foreground text-background',
              )}
            >
              {isConfirmed ? <Check className="size-3.5" /> : safeIndex + 1}
            </span>
            <h3 className="text-sm font-semibold text-foreground">
              {stripLeadingNumber(currentSection.heading)}
            </h3>
          </div>

          <span className="shrink-0 font-mono text-[11px] text-muted-foreground/75">
            Step {safeIndex + 1} of {totalSteps}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">{currentSection.body}</p>

        <div className="flex items-center justify-end gap-2 border-t border-border/70 pt-3">
          {safeIndex > 0 && (
            <button
              type="button"
              onClick={() => onStepChange(Math.max(0, safeIndex - 1))}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition hover:bg-accent/60 hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" />
              <span>Previous step</span>
            </button>
          )}

          {isConfirmed ? (
            <button
              type="button"
              onClick={() => onConfirmStep(safeIndex)}
              title="Click to unconfirm phase"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 font-mono text-xs text-emerald-400 transition hover:bg-emerald-500/15"
            >
              <CheckCircle2 className="size-3.5" /> Confirmed
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onConfirmStep(safeIndex)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-accent/80 px-3 py-1.5 text-xs font-medium text-foreground transition hover:bg-accent"
            >
              <Check className="size-3.5 text-muted-foreground" />
              Confirm Phase
            </button>
          )}
        </div>
      </div>

      {content.code && (
        <pre className="overflow-x-auto rounded-xl border border-border bg-background/80 p-3.5 font-mono text-xs leading-relaxed text-foreground">
          <code>{content.code.snippet}</code>
        </pre>
      )}
    </div>
  )
}

export function Conversation({
  messages,
  isThinking,
  mode,
  activeStep,
  confirmedSteps,
  onStepChange,
  onConfirmStep,
  pendingAdaptationPrompt,
  onConfirmAdaptation,
}: ConversationProps) {
  const bottomRef = useRef<HTMLDivElement>(null)
  const [adaptationNote, setAdaptationNote] = useState('')

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages.length, isThinking, pendingAdaptationPrompt, activeStep])

  useEffect(() => {
    setAdaptationNote('')
  }, [pendingAdaptationPrompt])

  const isProduction = mode === 'production'

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
        {messages.map((message) => {
          if (message.role === 'user') {
            return (
              <div key={message.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-relaxed text-foreground sm:max-w-[75%]">
                  {message.content}
                </div>
              </div>
            )
          }

          return (
            <div key={message.id} className={cn('flex items-start', !isProduction && 'gap-3')}>
              {!isProduction && <SpiralAvatar />}

              <div className="min-w-0 flex-1 space-y-3">
                {!isProduction && message.premise && !message.gated && (
                  <div className="rounded-xl border border-border bg-card/60 px-3.5 py-2.5 text-xs">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Confirmed premise
                    </span>
                    <p className="mt-1 text-foreground">{message.premise}</p>
                  </div>
                )}

                {!isProduction && message.gated ? (
                  <div className="rounded-2xl border border-dashed border-border bg-card/40 p-5">
                    <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                      <Lock className="size-3.5 shrink-0 text-muted-foreground" />
                      <span>Complete your premise in the Intent Gate to unlock this answer</span>
                    </div>
                  </div>
                ) : (
                  <AnswerBody
                    content={message.content}
                    mode={mode}
                    activeStep={activeStep}
                    confirmedSteps={confirmedSteps}
                    onStepChange={onStepChange}
                    onConfirmStep={onConfirmStep}
                  />
                )}
              </div>
            </div>
          )
        })}

        {!isProduction && pendingAdaptationPrompt && onConfirmAdaptation && (
          <div className="flex items-start gap-3">
            <SpiralAvatar />

            <div className="min-w-0 flex-1 space-y-3 rounded-2xl border border-border bg-card/80 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Lock className="size-3.5 text-muted-foreground" />
                <span>Micro-Gate · Adapt your premise to this follow-up</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                You changed a constraint on the same topic. Briefly state how your assumption or
                trade-off changes before unlocking the adapted response.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={adaptationNote}
                  onChange={(e) => setAdaptationNote(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && adaptationNote.trim().length >= 8) {
                      e.preventDefault()
                      onConfirmAdaptation(adaptationNote)
                    }
                  }}
                  placeholder="e.g. With 8 sections, a bottom Tab Bar gets crowded so grouping or a drawer may win..."
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-foreground/40 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={adaptationNote.trim().length < 8}
                  onClick={() => onConfirmAdaptation(adaptationNote)}
                  className="rounded-xl bg-foreground px-3.5 py-2 text-xs font-semibold text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Unlock adapted answer
                </button>
              </div>
            </div>
          </div>
        )}

        {isThinking && (
          <div className={cn('flex items-center', !isProduction && 'gap-3')}>
            {!isProduction && <SpiralAvatar pulse />}
            <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-card px-4 py-3">
              <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground" />
              <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:150ms]" />
              <span className="size-1.5 animate-pulse rounded-full bg-muted-foreground [animation-delay:300ms]" />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  )
}