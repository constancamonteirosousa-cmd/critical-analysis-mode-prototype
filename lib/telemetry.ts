'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type Mode = 'production' | 'critical'
export type PanelTab = 'scaffolding' | 'audit'
export type GateState = 'locked' | 'unlocked' | 'bypassed'

export type TelemetryEventType =
  | 'session_start'
  | 'mode_switch'
  | 'gate_state_change'
  | 'gate_persisted'
  | 'premise_confirmed'
  | 'prompt_sent'
  | 'answer_released'
  | 'tab_switch'
  | 'hint_requested'
  | 'step_advanced'
  | 'scaffold_step_change'
  | 'alert_validated'
  | 'alert_reviewed'
  | 'panel_toggle'
  | 'sidebar_toggle'
  | 'new_chat'
  | 'followup_classified'
  | 'micro_gate_confirmed'
  | 'topic_reset'
  | 'lens_preset_launched'
  | 'commit_blocked'
  | 'telemetry_exported'

export interface TelemetryEvent {
  seq: number
  type: TelemetryEventType
  timestamp: string
  elapsedMs: number
  payload?: Record<string, unknown>
}

interface Clock<K extends string> {
  current: K
  since: number
  totals: Record<K, number>
}

function createClock<K extends string>(initial: K, keys: K[]): Clock<K> {
  const totals = Object.fromEntries(keys.map((k) => [k, 0])) as Record<K, number>
  return { current: initial, since: 0, totals }
}

function switchClock<K extends string>(clock: Clock<K>, next: K, now: number) {
  clock.totals[clock.current] += now - clock.since
  clock.current = next
  clock.since = now
}

function readClock<K extends string>(clock: Clock<K>, now: number): Record<K, number> {
  const out = { ...clock.totals }
  out[clock.current] += now - clock.since
  return out
}

export interface TelemetrySummary {
  sessionDurationMs: number
  modeSwitches: number
  gateLocks: number
  gateUnlocks: number
  prompts: number
  hints: number
  eventCount: number
  modeDwellMs: Record<Mode, number>
  gateDwellMs: Record<GateState, number>
  tabDwellMs: Record<PanelTab, number>
}

export function useTelemetry(initial: { mode: Mode; gate: GateState; tab: PanelTab }) {
  const startedAt = useRef(0)
  const sessionId = useRef('')
  const events = useRef<TelemetryEvent[]>([])
  const counters = useRef({ modeSwitches: 0, gateLocks: 0, gateUnlocks: 0, prompts: 0, hints: 0 })
  const modeClock = useRef(createClock<Mode>(initial.mode, ['production', 'critical']))
  const gateClock = useRef(createClock<GateState>(initial.gate, ['locked', 'unlocked', 'bypassed']))
  const tabClock = useRef(createClock<PanelTab>(initial.tab, ['scaffolding', 'audit']))
  const [version, setVersion] = useState(0)

  const log = useCallback((type: TelemetryEventType, payload?: Record<string, unknown>) => {
    const now = Date.now()
    events.current.push({
      seq: events.current.length + 1,
      type,
      timestamp: new Date(now).toISOString(),
      elapsedMs: startedAt.current ? now - startedAt.current : 0,
      payload,
    })
    setVersion((v) => v + 1)
  }, [])

  useEffect(() => {
    if (startedAt.current) return
    const now = Date.now()
    startedAt.current = now
    sessionId.current = `sess_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`
    modeClock.current.since = now
    gateClock.current.since = now
    tabClock.current.since = now
    log('session_start', {
      userAgent: navigator.userAgent,
      viewport: { width: window.innerWidth, height: window.innerHeight },
      initialMode: modeClock.current.current,
      initialGate: gateClock.current.current,
    })
  }, [log])

  const trackMode = useCallback(
    (next: Mode) => {
      const clock = modeClock.current
      if (clock.current === next) return
      const now = Date.now()
      const dwellInPrevious = now - clock.since
      const previous = clock.current
      switchClock(clock, next, now)
      counters.current.modeSwitches += 1
      log('mode_switch', { from: previous, to: next, dwellInPreviousMs: dwellInPrevious })
    },
    [log],
  )

  const trackGate = useCallback(
    (next: GateState) => {
      const clock = gateClock.current
      if (clock.current === next) return
      const now = Date.now()
      const dwellInPrevious = now - clock.since
      const previous = clock.current
      switchClock(clock, next, now)
      if (next === 'locked') counters.current.gateLocks += 1
      if (next === 'unlocked') counters.current.gateUnlocks += 1
      log('gate_state_change', { from: previous, to: next, dwellInPreviousMs: dwellInPrevious })
    },
    [log],
  )

  const trackTab = useCallback(
    (next: PanelTab) => {
      const clock = tabClock.current
      if (clock.current === next) return
      const now = Date.now()
      const dwellInPrevious = now - clock.since
      const previous = clock.current
      switchClock(clock, next, now)
      log('tab_switch', { from: previous, to: next, dwellInPreviousMs: dwellInPrevious })
    },
    [log],
  )

  const countPrompt = useCallback(() => {
    counters.current.prompts += 1
  }, [])

  const countHint = useCallback(() => {
    counters.current.hints += 1
  }, [])

  const getSummary = useCallback((): TelemetrySummary => {
    const now = Date.now()
    const ready = startedAt.current > 0
    return {
      sessionDurationMs: ready ? now - startedAt.current : 0,
      ...counters.current,
      eventCount: events.current.length,
      modeDwellMs: ready ? readClock(modeClock.current, now) : modeClock.current.totals,
      gateDwellMs: ready ? readClock(gateClock.current, now) : gateClock.current.totals,
      tabDwellMs: ready ? readClock(tabClock.current, now) : tabClock.current.totals,
    }
  }, [])

  const getEvents = useCallback(() => events.current, [])

  const exportLog = useCallback(() => {
    log('telemetry_exported')
    const summary = getSummary()
    const payload = {
      schema: 'cognitive-friction-telemetry/v1',
      sessionId: sessionId.current,
      startedAt: new Date(startedAt.current).toISOString(),
      exportedAt: new Date().toISOString(),
      currentState: {
        mode: modeClock.current.current,
        gate: gateClock.current.current,
        tab: tabClock.current.current,
      },
      summary,
      events: events.current,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `telemetry_${sessionId.current}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }, [getSummary, log])

  return {
    version,
    log,
    trackMode,
    trackGate,
    trackTab,
    countPrompt,
    countHint,
    getSummary,
    getEvents,
    exportLog,
  }
}

export type Telemetry = ReturnType<typeof useTelemetry>

export function formatDuration(ms: number) {
  const totalSeconds = Math.floor(ms / 1000)
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
}

export const HYPOTHESIS_MIN_LENGTH = 20

const AFFIRMATION_STARTERS = [
  'i think',
  'i believe',
  'i expect',
  'i assume',
  'i suspect',
  'i guess',
  'i predict',
  'i bet',
  'my hypothesis',
  'my guess',
  'my intuition',
  'in my opinion',
  'probably',
]

const QUESTION_STARTERS = [
  'what',
  'how',
  'why',
  'which',
  'when',
  'where',
  'who',
  'is',
  'are',
  'can',
  'could',
  'should',
  'do',
  'does',
  'will',
]

export type HypothesisValidation = { valid: true } | { valid: false; reason: string }

function normalize(text: string) {
  return text.toLowerCase().replace(/^[\s"'“”«»(-]+/, '')
}

function startsWithPhrase(text: string, phrases: string[]) {
  return phrases.some((p) => text === p || text.startsWith(`${p} `) || text.startsWith(`${p},`))
}

export function validateHypothesis(raw: string): HypothesisValidation {
  const text = normalize(raw.trim())

  if (text.length < HYPOTHESIS_MIN_LENGTH) {
    return { valid: false, reason: `Too short — a hypothesis needs at least ${HYPOTHESIS_MIN_LENGTH} characters.` }
  }

  if (text.includes('?') || startsWithPhrase(text, QUESTION_STARTERS)) {
    return { valid: false, reason: 'That reads as a question. Commit to a claim instead (e.g., “I think…”).' }
  }

  if (!startsWithPhrase(text, AFFIRMATION_STARTERS)) {
    return {
      valid: false,
      reason: 'Start with an affirmation such as “I think…”, “I believe…”, or “My hypothesis…”.',
    }
  }

  return { valid: true }
}