'use client'

import { useState } from 'react'
import { ArrowUp, Lock } from 'lucide-react'
import type { Mode } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

interface PromptBarProps {
  mode: Mode
  onModeChange: (mode: Mode) => void
  onSend: (prompt: string) => void
  disabled: boolean
  locked: boolean
}

const MODES: { id: Mode; label: string }[] = [
  { id: 'production', label: 'Production Mode' },
  { id: 'critical', label: 'Critical Analysis Mode' },
]

export function PromptBar({ mode, onModeChange, onSend, disabled, locked }: PromptBarProps) {
  const [value, setValue] = useState('')
  const canSend = value.trim().length > 0 && !disabled && !locked

  const submit = () => {
    if (!canSend) return
    onSend(value.trim())
    setValue('')
  }

  return (
    <div className="shrink-0 px-4 pb-4 md:px-8">
      <div className="mx-auto w-full max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
          className="rounded-2xl border border-input bg-card p-2 focus-within:border-ring"
        >
          <label htmlFor="prompt-input" className="sr-only">
            Ask a question
          </label>
          <textarea
            id="prompt-input"
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey) return
              if (e.nativeEvent.isComposing || e.keyCode === 229) return
              e.preventDefault()
              submit()
            }}
            placeholder={locked ? 'Confirm a premise in the Intent Gate to ask…' : 'Ask a new question…'}
            className="field-sizing-content max-h-40 min-h-10 w-full resize-none bg-transparent px-2 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <div role="radiogroup" aria-label="Response mode" className="flex rounded-lg bg-background p-0.5">
              {MODES.map(({ id, label }) => {
                const active = mode === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onModeChange(id)}
                    className={cn(
                      'flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors',
                      active ? 'bg-accent text-foreground' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span className={id === 'critical' ? 'hidden sm:inline' : undefined}>{label}</span>
                    {id === 'critical' && <span className="sm:hidden">Critical</span>}
                  </button>
                )
              })}
            </div>
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send"
              className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-30"
            >
              {locked ? <Lock className="size-4" aria-hidden="true" /> : <ArrowUp className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </form>
        <p className="mt-2 text-center text-[11px] text-muted-foreground">
          {mode === 'critical'
            ? 'Critical Analysis Mode: answers unlock only after you commit to a premise.'
            : 'Production Mode: answers are delivered immediately.'}
        </p>
      </div>
    </div>
  )
}
