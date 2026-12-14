'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  BookOpen,
  CheckCircle2,
  CheckSquare,
  Compass,
  GitCompare,
  HelpCircle,
  Menu,
  PanelRight,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react'
import { Sidebar, type CommitGate } from './sidebar'
import { IntentGate } from './intent-gate'
import { Conversation } from './conversation'
import { PromptBar } from './prompt-bar'
import { ControlPanel } from './control-panel'
import { SpiralIcon } from '@/lib/spiral'
import {
  CONVERSATIONS,
  INITIAL_PROMPT,
  MODE_ONBOARDING,
  buildAnswer,
  buildCustomAnalysisDataset,
  buildProductionAnswer,
  computeAuditMetrics,
  validateHypothesis,
  type AuditIconKey,
  type ComplexityLevel,
  type ConversationSummary,
  type DomainAnalysisDataset,
  type Message,
} from '@/lib/content'
import { useTelemetry, type GateState, type Mode, type PanelTab } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

const AUDIT_ICONS: Record<AuditIconKey, typeof Sparkles> = {
  clarity: Sparkles,
  references: BookOpen,
  certainty: ShieldCheck,
  confirmations: CheckSquare,
}

const getConversationById = (id: string | null): ConversationSummary =>
  CONVERSATIONS.find((c) => c.id === id) ?? CONVERSATIONS[0]

const seedMessages = (convId: string, gated: boolean): Message[] => {
  const conv = getConversationById(convId)
  return [
    { id: `u-${conv.id}`, role: 'user', content: conv.prompt },
    { id: `a-${conv.id}`, role: 'assistant', content: conv.answer, gated, premise: null },
  ]
}

interface Thread {
  messages: Message[]
  draftPremise: string | null
  reviewedAlertIds: string[]
  activeStep: number
  confirmedSteps: number[]
  analysisDataset: DomainAnalysisDataset
}

const FOLLOW_UP_MODIFIERS = [
  'what if',
  '8 sections',
  'instead of',
  'how about',
  'what about',
  'if we have',
  'if the app',
]
const NEW_TOPIC_STARTERS = [
  "now let's",
  'now lets',
  'switch to',
  'new topic',
  "let's design",
  'lets design',
  'moving on to',
]

function isFollowUpOnSameTopic(prompt: string): boolean {
  const lower = prompt.toLowerCase().trim()
  if (NEW_TOPIC_STARTERS.some((phrase) => lower.startsWith(phrase))) return false
  return FOLLOW_UP_MODIFIERS.some((mod) => lower.includes(mod))
}

const WHY_POINTS = [
  {
    text: 'Explore the subject step by step in full depth',
    Icon: Compass,
  },
  {
    text: 'See how certain the AI is and spot weak assumptions',
    Icon: AlertTriangle,
  },
  {
    text: 'Compare real trade-offs before deciding',
    Icon: GitCompare,
  },
]

const TEASER_DELAY_MS = 5000

export function Workspace() {
  const [mode, setMode] = useState<Mode>('production')
  const [activeConversation, setActiveConversation] = useState<string | null>(CONVERSATIONS[0].id)
  const [messages, setMessages] = useState<Message[]>(() => seedMessages(CONVERSATIONS[0].id, false))
  const [draftPremise, setDraftPremise] = useState<string | null>(null)
  const [complexity, setComplexity] = useState<ComplexityLevel>(MODE_ONBOARDING.exampleComplexity)
  const [analysisDataset, setAnalysisDataset] = useState<DomainAnalysisDataset>(
    () => CONVERSATIONS[0].analysis,
  )

  const [showTeaserPopup, setShowTeaserPopup] = useState(false)
  const [showQuestionCallout, setShowQuestionCallout] = useState(false)
  const [helpHoverOpen, setHelpHoverOpen] = useState(false)
  const [showCriticalGuide, setShowCriticalGuide] = useState(false)
  const [guideStepIdx, setGuideStepIdx] = useState(0)

  const [reviewedAlertIds, setReviewedAlertIds] = useState<string[]>([])
  const [activeStep, setActiveStep] = useState<number>(0)
  const [confirmedSteps, setConfirmedSteps] = useState<number[]>([])
  const [pendingAdaptationPrompt, setPendingAdaptationPrompt] = useState<string | null>(null)
  const [isThinking, setIsThinking] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [panelOpen, setPanelOpen] = useState(true)
  const [tab, setTab] = useState<PanelTab>('scaffolding')
  const [verificationHoverOpen, setVerificationHoverOpen] = useState(false)
  const [focusVerificationsSignal, setFocusVerificationsSignal] = useState(0)
  const [expandSourcesSignal, setExpandSourcesSignal] = useState(0)

  const idCounter = useRef(1)
  const threads = useRef<Record<string, Thread>>({})
  const activeRef = useRef<string | null>(activeConversation)

  useEffect(() => {
    activeRef.current = activeConversation
  }, [activeConversation])

  const activePromptText = useMemo(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user')
    if (lastUser) return lastUser.content
    return getConversationById(activeConversation).prompt || INITIAL_PROMPT
  }, [messages, activeConversation])

  const hasLockedAnswer = messages.some((m) => m.role === 'assistant' && m.gated)
  const hasReleasedAnswer = messages.some((m) => m.role === 'assistant' && !m.gated)

  const gateState: GateState =
    mode === 'production' ? 'bypassed' : hasLockedAnswer || !draftPremise ? 'locked' : 'unlocked'
  const chatLocked = (mode === 'critical' && gateState === 'locked') || Boolean(pendingAdaptationPrompt)

  const panelReleased = mode === 'critical' && gateState === 'unlocked' && hasReleasedAnswer && !hasLockedAnswer

  const auditMetrics = useMemo(() => computeAuditMetrics(analysisDataset), [analysisDataset])

  const telemetry = useTelemetry({ mode, gate: gateState, tab })
  const { trackGate, trackMode, trackTab, log, countPrompt } = telemetry

  useEffect(() => {
    trackGate(gateState)
  }, [gateState, trackGate])

  useEffect(() => {
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches
    if (!isDesktop) {
      setSidebarOpen(false)
      setPanelOpen(false)
    }
  }, [])

  useEffect(() => {
    if (mode !== 'production') return
    const timer = window.setTimeout(() => {
      setShowTeaserPopup(true)
    }, TEASER_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [mode])

  const saveCurrentThread = () => {
    if (!activeConversation) return
    threads.current[activeConversation] = {
      messages,
      draftPremise,
      reviewedAlertIds,
      activeStep,
      confirmedSteps,
      analysisDataset,
    }
  }

  const loadThread = (convId: string, thread?: Thread) => {
    const conv = getConversationById(convId)
    if (thread) {
      const shouldGate = mode === 'critical' && !thread.draftPremise
      setMessages(
        thread.messages.map((m, idx) =>
          m.role === 'assistant' && idx === thread.messages.length - 1
            ? { ...m, gated: shouldGate }
            : m,
        ),
      )
      setDraftPremise(thread.draftPremise)
      setReviewedAlertIds(thread.reviewedAlertIds)
      setActiveStep(thread.activeStep ?? 0)
      setConfirmedSteps(thread.confirmedSteps ?? [])
      setAnalysisDataset(thread.analysisDataset ?? conv.analysis)
    } else {
      setMessages(seedMessages(convId, mode === 'critical'))
      setDraftPremise(null)
      setReviewedAlertIds([])
      setActiveStep(0)
      setConfirmedSteps([])
      setAnalysisDataset(conv.analysis)
    }
    setPendingAdaptationPrompt(null)
  }

  const switchToCriticalMode = () => {
    setShowTeaserPopup(false)
    setMode('critical')
    trackMode('critical')
    setDraftPremise(null)
    setActiveStep(0)
    setConfirmedSteps([])
    setMessages((prev) =>
      prev.map((m, idx) =>
        m.role === 'assistant' && idx === prev.length - 1 ? { ...m, gated: true, premise: null } : m,
      ),
    )
    setShowQuestionCallout(true)
  }

  const handleModeChange = (next: Mode) => {
    if (next === mode) return
    if (next === 'critical') {
      switchToCriticalMode()
      return
    }
    setMode('production')
    trackMode('production')
    setShowCriticalGuide(false)
    setShowQuestionCallout(false)
    setMessages((prev) => prev.map((m) => (m.role === 'assistant' ? { ...m, gated: false } : m)))
  }

  const handleTabChange = (next: PanelTab) => {
    setTab(next)
    trackTab(next)
  }

  const handleStepChange = (nextStep: number) => {
    setActiveStep(nextStep)
    log('scaffold_step_change', { step: nextStep + 1 })
  }

  const handleConfirmStep = (stepIndex: number) => {
    const alreadyConfirmed = confirmedSteps.includes(stepIndex)

    if (alreadyConfirmed) {
      const remaining = confirmedSteps.filter((idx) => idx < stepIndex)
      setConfirmedSteps(remaining)
      setActiveStep(stepIndex)
      log('scaffold_step_unconfirmed', { unconfirmedStep: stepIndex + 1 })
      return
    }

    setConfirmedSteps((prev) => [...prev, stepIndex])
    const nextStep = Math.min(analysisDataset.reasoningSteps.length - 1, stepIndex + 1)
    setActiveStep(nextStep)
    log('scaffold_step_confirmed', { confirmedStep: stepIndex + 1, nextStep: nextStep + 1 })
  }

  const handleConfirmPremise = (raw: string, nextComplexity: ComplexityLevel = complexity) => {
    const premise = raw.trim()
    if (!validateHypothesis(premise, nextComplexity, activePromptText).valid) return

    const lockedIds = messages.filter((m) => m.role === 'assistant' && m.gated).map((m) => m.id)
    setComplexity(nextComplexity)
    setDraftPremise(premise)
    setActiveStep(0)
    setConfirmedSteps([])
    setTab('scaffolding')
    trackTab('scaffolding')
    setPanelOpen(true)

    if (lockedIds.length > 0) {
      setMessages((prev) =>
        prev.map((m) => (m.role === 'assistant' && m.gated ? { ...m, gated: false, premise } : m)),
      )
      log('premise_confirmed', {
        premise,
        length: premise.length,
        complexity: nextComplexity,
        appliedTo: lockedIds,
        timing: 'after_prompt',
      })
      log('answer_released', { messageIds: lockedIds, via: 'intent_gate' })
    } else {
      log('premise_confirmed', {
        premise,
        length: premise.length,
        complexity: nextComplexity,
        appliedTo: 'next_answer',
        timing: 'before_prompt',
      })
    }
  }

  const handleReviewAlert = (id: string) => {
    if (reviewedAlertIds.includes(id)) return
    setReviewedAlertIds((prev) => [...prev, id])
    log('alert_reviewed', { alertId: id })
  }

  const totalAlerts = auditMetrics.alerts.length
  const reviewedCount = reviewedAlertIds.length
  const allAlertsReviewed = reviewedCount >= totalAlerts
  const hasPendingVerifications = panelReleased && !allAlertsReviewed

  const handleOpenAuditVerifications = () => {
    setVerificationHoverOpen(false)
    if (!hasPendingVerifications) return
    setTab('audit')
    trackTab('audit')
    setPanelOpen(true)
    setFocusVerificationsSignal((s) => s + 1)
    setExpandSourcesSignal((s) => s + 1)
    log('open_audit_verifications', { reviewedCount, totalAlerts })
  }

  const deliverAnswer = useCallback(
    (
      promptText: string,
      convId: string | null,
      premiseForAnswer: string | null,
      via: string,
      targetMode: Mode = mode,
    ) => {
      const n = idCounter.current++
      setIsThinking(true)

      window.setTimeout(
        () => {
          const answer: Message = {
            id: `a-${n}`,
            role: 'assistant',
            content:
              targetMode === 'production' ? buildProductionAnswer(promptText) : buildAnswer(promptText),
            gated: false,
            premise: premiseForAnswer,
          }

          if (activeRef.current === convId) {
            setMessages((prev) => [...prev, answer])
            setActiveStep(0)
            setConfirmedSteps([])
            if (targetMode === 'critical') {
              setTab('scaffolding')
              trackTab('scaffolding')
              setPanelOpen(true)
            }
          } else if (convId && threads.current[convId]) {
            threads.current[convId].messages = [...threads.current[convId].messages, answer]
          }

          setIsThinking(false)
          log('answer_released', { messageIds: [answer.id], via })
        },
        targetMode === 'production' ? 350 : 900,
      )
    },
    [log, mode, trackTab],
  )

  const handleSend = useCallback(
    (prompt: string) => {
      if (chatLocked) return

      const n = idCounter.current++
      const convId = activeConversation
      countPrompt()
      log('prompt_sent', {
        mode,
        length: prompt.length,
        premisePreRecorded: Boolean(draftPremise),
        complexity,
      })

      setMessages((prev) => [...prev, { id: `u-${n}`, role: 'user', content: prompt }])

      if (mode === 'production') {
        deliverAnswer(prompt, convId, null, 'production_mode', 'production')
        return
      }

      const hasPriorContext = messages.some((m) => m.role === 'assistant' && !m.gated)
      const sameTopic = hasPriorContext && isFollowUpOnSameTopic(prompt)

      log('followup_classified', { prompt, sameTopic })

      if (sameTopic) {
        setPendingAdaptationPrompt(prompt)
        return
      }

      const nextDataset = buildCustomAnalysisDataset(prompt)
      setAnalysisDataset(nextDataset)
      setDraftPremise(null)
      setReviewedAlertIds([])
      setActiveStep(0)
      setConfirmedSteps([])
      log('topic_reset', { prompt })

      const newAnswerId = `a-${idCounter.current++}`
      setMessages((prev) => [
        ...prev,
        { id: newAnswerId, role: 'assistant', content: buildAnswer(prompt), gated: true, premise: null },
      ])
    },
    [chatLocked, activeConversation, countPrompt, log, mode, draftPremise, complexity, messages, deliverAnswer],
  )

  const handleConfirmAdaptation = (adaptationNote: string) => {
    const trimmed = adaptationNote.trim()
    if (!pendingAdaptationPrompt || trimmed.length < 8) return

    const promptToAnswer = pendingAdaptationPrompt
    setPendingAdaptationPrompt(null)
    setDraftPremise(trimmed)
    log('micro_gate_confirmed', { adaptation: trimmed, prompt: promptToAnswer })
    deliverAnswer(promptToAnswer, activeConversation, trimmed, 'micro_gate', 'critical')
  }

  const handleNewChat = () => {
    saveCurrentThread()
    const currentIdx = CONVERSATIONS.findIndex((c) => c.id === activeConversation)
    const nextConv = CONVERSATIONS[(currentIdx + 1) % CONVERSATIONS.length]
    setActiveConversation(nextConv.id)
    loadThread(nextConv.id, threads.current[nextConv.id])
    log('new_chat', { conversationId: nextConv.id })
  }

  const handleSelectConversation = (id: string) => {
    if (id === activeConversation) return
    saveCurrentThread()
    setActiveConversation(id)
    loadThread(id, threads.current[id])
    log('new_chat', { conversationId: id })
  }

  const toggleSidebar = () => {
    setSidebarOpen((o) => !o)
    log('sidebar_toggle', { open: !sidebarOpen })
  }

  const togglePanel = () => {
    if (!panelReleased) return
    setPanelOpen((o) => !o)
    log('panel_toggle', { open: !panelOpen })
  }

  const commitGate: CommitGate = {
    enabled: mode === 'production' || (gateState === 'unlocked' && allAlertsReviewed),
    reason:
      gateState !== 'unlocked'
        ? 'Unlock the Intent Gate first.'
        : `Review all validation alerts in Audit first (${reviewedCount}/${totalAlerts} reviewed).`,
    onBlocked: () => {
      log('commit_blocked', { reviewedCount, totalAlerts })
    },
  }

  const currentGuideStep = MODE_ONBOARDING.stepsOverview[guideStepIdx] ?? MODE_ONBOARDING.stepsOverview[0]

  return (
    <div className="relative flex h-dvh w-full overflow-hidden bg-background text-foreground">
      <Sidebar
        open={sidebarOpen}
        onToggle={toggleSidebar}
        onNewChat={handleNewChat}
        conversations={CONVERSATIONS}
        activeId={activeConversation}
        onSelect={handleSelectConversation}
        telemetry={telemetry}
        gateState={gateState}
        mode={mode}
        commit={commitGate}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={toggleSidebar}
                className="flex size-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                aria-label="Open sidebar"
              >
                <Menu className="size-5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {mode === 'critical' && (
              <div
                className="relative"
                onMouseEnter={() => setVerificationHoverOpen(true)}
                onMouseLeave={() => setVerificationHoverOpen(false)}
              >
                <button
                  type="button"
                  onClick={handleOpenAuditVerifications}
                  disabled={!hasPendingVerifications}
                  aria-label="Open verifications and sources in Audit"
                  className={cn(
                    'flex size-9 items-center justify-center rounded-xl border transition-colors',
                    hasPendingVerifications
                      ? 'animate-pulse border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                      : 'cursor-default border-border/50 bg-background/40 text-muted-foreground/45',
                  )}
                >
                  <ShieldCheck className="size-4" />
                </button>

                {verificationHoverOpen && (
                  <div className="pointer-events-none absolute right-0 top-11 z-30 w-64 rounded-xl border border-border bg-[#0D0D14] p-2.5 text-left text-xs text-zinc-200 shadow-xl">
                    <p className="font-medium text-white">
                      {reviewedCount}/{totalAlerts} Verifications Reviewed
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-400">
                      {hasPendingVerifications
                        ? 'Click to open Audit with Verifications & Sources.'
                        : allAlertsReviewed && panelReleased
                          ? 'All verifications reviewed.'
                          : 'Unlock premise first to inspect Audit.'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {mode === 'critical' && (
              <div
                className="relative"
                onMouseEnter={() => setHelpHoverOpen(true)}
                onMouseLeave={() => setHelpHoverOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => {
                    setHelpHoverOpen(false)
                    setShowQuestionCallout(false)
                    setGuideStepIdx(0)
                    setShowCriticalGuide(true)
                  }}
                  aria-label="How Critical Analysis Mode works"
                  className="flex size-9 items-center justify-center rounded-xl border border-border bg-card/70 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  <HelpCircle className="size-4" />
                </button>

                {helpHoverOpen && !showQuestionCallout && (
                  <div className="pointer-events-none absolute right-0 top-11 z-30 w-64 rounded-xl border border-border bg-[#0D0D14] p-2.5 text-left text-xs text-zinc-200 shadow-xl">
                    <p className="font-medium text-white">Critical Analysis Mode</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400">
                      Frame your premise first, step through the reasoning phases, and verify sources in Audit. Click for walkthrough.
                    </p>
                  </div>
                )}

                {showQuestionCallout && (
                  <div className="absolute right-0 top-11 z-30 w-60 rounded-xl border border-border bg-[#0D0D14] p-3 text-left text-xs text-zinc-200 shadow-xl">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-white">Want to know how it works?</p>
                      <button
                        type="button"
                        onClick={() => setShowQuestionCallout(false)}
                        aria-label="Dismiss tip"
                        className="text-zinc-400 transition-colors hover:text-white"
                      >
                        <X className="size-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuestionCallout(false)
                        setHelpHoverOpen(false)
                        setGuideStepIdx(0)
                        setShowCriticalGuide(true)
                      }}
                      className="mt-2 w-full rounded-lg border border-border bg-accent px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-accent/80"
                    >
                      Quick walkthrough
                    </button>
                  </div>
                )}
              </div>
            )}

            {mode === 'critical' && panelReleased && (
              <button
                type="button"
                onClick={togglePanel}
                className={cn(
                  'flex size-9 items-center justify-center rounded-xl border transition-colors',
                  panelOpen
                    ? 'border-indigo-500 bg-indigo-600 text-white'
                    : 'border-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
                )}
                aria-label={panelOpen ? 'Close control panel' : 'Open control panel'}
                aria-pressed={panelOpen}
              >
                <PanelRight className="size-5" />
              </button>
            )}
          </div>
        </header>

        {mode === 'critical' && (
          <IntentGate
            gateState={gateState}
            recordedPremise={draftPremise}
            hasLockedAnswer={hasLockedAnswer}
            activePrompt={activePromptText}
            onConfirm={handleConfirmPremise}
            onOpenGuide={() => {
              setHelpHoverOpen(false)
              setShowQuestionCallout(false)
              setGuideStepIdx(0)
              setShowCriticalGuide(true)
            }}
          />
        )}

        <Conversation
          messages={messages}
          isThinking={isThinking}
          mode={mode}
          activeStep={activeStep}
          confirmedSteps={confirmedSteps}
          onStepChange={handleStepChange}
          onConfirmStep={handleConfirmStep}
          pendingAdaptationPrompt={pendingAdaptationPrompt}
          onConfirmAdaptation={handleConfirmAdaptation}
        />

        <PromptBar
          mode={mode}
          onModeChange={handleModeChange}
          onSend={handleSend}
          disabled={isThinking}
          locked={chatLocked}
        />
      </main>

      {mode === 'critical' && panelReleased && (
        <ControlPanel
          open={panelOpen}
          onClose={togglePanel}
          tab={tab}
          onTabChange={handleTabChange}
          telemetry={telemetry}
          activeStep={activeStep}
          confirmedSteps={confirmedSteps}
          onStepChange={handleStepChange}
          onConfirmStep={handleConfirmStep}
          released={panelReleased}
          reasoningSteps={analysisDataset.reasoningSteps}
          auditMetrics={auditMetrics}
          reviewedAlertIds={reviewedAlertIds}
          onReviewAlert={handleReviewAlert}
          focusVerificationsSignal={focusVerificationsSignal}
          expandSourcesSignal={expandSourcesSignal}
        />
      )}

      {/* Entry card */}
      {showTeaserPopup && mode === 'production' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg space-y-6 rounded-2xl border border-indigo-500/35 bg-[#0D0D14] p-7 pt-14 text-zinc-100 shadow-2xl">
            <button
              type="button"
              onClick={() => setShowTeaserPopup(false)}
              className="absolute right-5 top-4 z-10 p-1.5 text-zinc-400 transition-colors hover:text-white"
              aria-label="Close card"
            >
              <X className="size-5" />
            </button>

            <div className="relative overflow-hidden rounded-xl border border-indigo-500/20 bg-indigo-950/35 px-6 py-6 pr-32">
              <div className="space-y-2.5">
                <span className="inline-block rounded-md border border-indigo-400/25 bg-indigo-900/40 px-2.5 py-0.5 text-xs font-medium text-indigo-200">
                  + Learning
                </span>
                <div className="space-y-1">
                  <h2 className="text-3xl font-bold tracking-tight text-white">Want Clarity?</h2>
                  <p className="text-base text-zinc-400">Tired of empty answers?</p>
                </div>
              </div>
              <SpiralIcon className="pointer-events-none absolute -right-6 top-1/2 size-36 -translate-y-1/2 opacity-95" />
            </div>

            <div className="space-y-3.5 px-1">
              <p className="text-sm font-medium text-zinc-400">Why you should try:</p>
              {WHY_POINTS.map(({ text, Icon }) => (
                <div key={text} className="flex items-center gap-4 text-sm text-zinc-100">
                  <Icon className="size-5 shrink-0 text-white" />
                  <span className="truncate">{text}</span>
                </div>
              ))}
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={switchToCriticalMode}
                className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white transition hover:from-indigo-500 hover:to-violet-500"
              >
                Try Critical Analysis Mode
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive step guide */}
      {showCriticalGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="max-h-[90dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl border border-indigo-500/35 bg-[#0D0D14] p-6 text-zinc-100 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-medium uppercase tracking-wider text-indigo-300">
                How to use Critical Analysis Mode
              </span>
              <button
                type="button"
                onClick={() => setShowCriticalGuide(false)}
                className="shrink-0 rounded-lg p-1 text-zinc-400 transition-colors hover:bg-zinc-900 hover:text-white"
                aria-label="Close guide"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex gap-2">
              {MODE_ONBOARDING.stepsOverview.map((item, idx) => (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setGuideStepIdx(idx)}
                  className={cn(
                    'flex-1 rounded-lg border py-2 text-xs font-semibold transition',
                    idx === guideStepIdx
                      ? 'border-violet-400/70 bg-gradient-to-r from-indigo-600/40 to-violet-600/40 text-white'
                      : 'border-zinc-800 bg-zinc-950/70 text-zinc-400 hover:text-zinc-200',
                  )}
                >
                  {item.step}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-white">
                  {currentGuideStep.title}
                </h2>
                <p className="text-sm font-medium text-indigo-200">{currentGuideStep.subtitle}</p>
              </div>

              <p className="text-sm leading-relaxed text-zinc-300">{currentGuideStep.detail}</p>

              {currentGuideStep.hypothesisOutcomes && (
                <div className="space-y-2.5 pt-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
                    {currentGuideStep.hypothesisOutcomes.label}
                  </p>
                  <div className="flex items-start gap-3 rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5 text-sm text-zinc-200">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" aria-hidden="true" />
                    <span>{currentGuideStep.hypothesisOutcomes.validText}</span>
                  </div>
                  <div className="flex items-start gap-3 rounded-xl border border-rose-500/25 bg-rose-950/20 p-3.5 text-sm text-zinc-200">
                    <XCircle className="mt-0.5 size-4 shrink-0 text-rose-400" aria-hidden="true" />
                    <span>{currentGuideStep.hypothesisOutcomes.invalidText}</span>
                  </div>
                </div>
              )}

              {currentGuideStep.scaffoldSteps && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-col">
                    {currentGuideStep.scaffoldSteps.map((s, index) => (
                      <React.Fragment key={s.code}>
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/80 px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-indigo-500/15 text-xs font-bold text-indigo-300">
                              {s.code}
                            </span>
                            <span className="text-sm font-semibold text-white">{s.label}</span>
                          </div>
                          <span className="text-xs text-zinc-400">{s.hint}</span>
                        </div>
                        {index < currentGuideStep.scaffoldSteps!.length - 1 && (
                          <div className="flex justify-center py-1" aria-hidden="true">
                            <ArrowDown className="size-3.5 text-indigo-400/70" />
                          </div>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                  {currentGuideStep.scaffoldFlowNote && (
                    <p className="pt-1 text-xs text-zinc-400">{currentGuideStep.scaffoldFlowNote}</p>
                  )}
                </div>
              )}

              {currentGuideStep.auditHighlights && (
                <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                  {currentGuideStep.auditHighlights.map((item) => {
                    const Icon = AUDIT_ICONS[item.icon]
                    return (
                      <div
                        key={item.label}
                        className="flex items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/80 p-3.5"
                      >
                        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                          <Icon className="size-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold text-white">{item.label}</p>
                          <p className="text-xs leading-relaxed text-zinc-400">{item.detail}</p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {currentGuideStep.targetTab && panelReleased && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      handleTabChange(currentGuideStep.targetTab!)
                      setPanelOpen(true)
                      setShowCriticalGuide(false)
                    }}
                    className="rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25 hover:text-white"
                  >
                    {currentGuideStep.actionLabel}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGuideStepIdx((i) => Math.max(0, i - 1))}
                disabled={guideStepIdx === 0}
                className="rounded-lg border border-zinc-800 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900 disabled:opacity-35"
              >
                Back
              </button>
              {guideStepIdx < MODE_ONBOARDING.stepsOverview.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setGuideStepIdx((i) => i + 1)}
                  className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500"
                >
                  Next step
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowCriticalGuide(false)}
                  className="rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white hover:from-indigo-500 hover:to-violet-500"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}