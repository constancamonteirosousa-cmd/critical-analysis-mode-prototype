'use client'

import { useEffect, useState } from 'react'
import { Activity, Download, MessageSquare, PanelLeftClose, Plus } from 'lucide-react'
import type { ConversationSummary } from '@/lib/content'
import { formatDuration, type GateState, type Mode, type Telemetry } from '@/lib/telemetry'
import { cn } from '@/lib/utils'

export interface CommitGate {
  enabled: boolean
  reason?: string
  onBlocked: () => void
}

interface SidebarProps {
  open: boolean
  onToggle: () => void
  onNewChat: () => void
  conversations: ConversationSummary[]
  activeId: string | null
  onSelect: (id: string) => void
  telemetry: Telemetry
  gateState: GateState
  mode: Mode
  commit?: CommitGate
}

const GATE_LABEL: Record<GateState, string> = {
  locked: 'Locked',
  unlocked: 'Unlocked',
  bypassed: 'Bypassed',
}

export function Sidebar({
  open,
  onToggle,
  onNewChat,
  conversations,
  activeId,
  onSelect,
  telemetry,
  gateState,
  mode,
  commit,
}: SidebarProps) {
  const [, setTick] = useState(0)
  const [blockedNotice, setBlockedNotice] = useState(false)

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 1000)
    return () => window.clearInterval(id)
  }, [])

  const isCommitEnabled = commit ? commit.enabled : true

  const handleExportClick = () => {
    if (!isCommitEnabled) {
      commit?.onBlocked()
      setBlockedNotice(true)
      window.setTimeout(() => setBlockedNotice(false), 3000)
      return
    }
    telemetry.exportLog()
  }

  const summary = telemetry.getSummary()

  const stats = [
    { label: 'Session', value: formatDuration(summary.sessionDurationMs) },
    { label: 'Events', value: summary.eventCount },
    { label: 'Prompts', value: summary.prompts },
    { label: 'Mode switches', value: summary.modeSwitches },
    { label: 'Gate unlocks', value: summary.gateUnlocks },
    { label: 'Hints', value: summary.hints },
  ]

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onToggle}
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
        />
      )}
      <aside
        aria-label="Conversations and telemetry"
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200 lg:static lg:z-auto',
          open ? 'translate-x-0' : '-translate-x-full lg:hidden',
        )}
      >
        <div className="flex items-center justify-between gap-2 p-3">
          <button
            type="button"
            onClick={onNewChat}
            className="flex h-10 flex-1 items-center gap-2 rounded-lg border border-sidebar-border px-3 text-sm font-medium transition-colors hover:bg-sidebar-accent"
          >
            <Plus className="size-4" aria-hidden="true" />
            New chat
          </button>
          <button
            type="button"
            onClick={onToggle}
            aria-label="Close sidebar"
            className="flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground"
          >
            <PanelLeftClose className="size-4" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Recent conversations" className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <p className="px-2 pb-2 pt-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            Recent
          </p>
          <ul className="flex flex-col gap-0.5">
            {conversations.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelect(c.id)}
                  aria-current={activeId === c.id ? 'page' : undefined}
                  className={cn(
                    'flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm transition-colors',
                    activeId === c.id
                      ? 'bg-sidebar-accent text-foreground'
                      : 'text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground',
                  )}
                >
                  <MessageSquare className="size-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{c.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="telemetry-heading" className="border-t border-sidebar-border p-3">
          <div className="rounded-xl border border-sidebar-border bg-card/40 p-3">
            <div className="flex items-center justify-between">
              <h2
                id="telemetry-heading"
                className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground"
              >
                <Activity className="size-3.5" aria-hidden="true" />
                Telemetry
              </h2>
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="size-1.5 animate-pulse rounded-full bg-success" aria-hidden="true" />
                Live
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
              <span className="rounded-md bg-sidebar-accent px-1.5 py-0.5 text-foreground">
                {mode === 'critical' ? 'Critical' : 'Production'}
              </span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5',
                  gateState === 'locked' && 'bg-warning/15 text-warning',
                  gateState === 'unlocked' && 'bg-success/15 text-success',
                  gateState === 'bypassed' && 'bg-sidebar-accent text-muted-foreground',
                )}
              >
                Gate: {GATE_LABEL[gateState]}
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col">
                  <dt className="text-[11px] text-muted-foreground">{s.label}</dt>
                  <dd className="font-mono text-sm tabular-nums text-foreground">{s.value}</dd>
                </div>
              ))}
            </dl>

            <button
              type="button"
              aria-disabled={!isCommitEnabled}
              title={!isCommitEnabled ? commit?.reason : undefined}
              onClick={handleExportClick}
              className={cn(
                'mt-3 flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-sidebar-border text-xs font-medium transition-colors hover:bg-sidebar-accent',
                !isCommitEnabled && 'cursor-not-allowed opacity-50',
              )}
            >
              <Download className="size-3.5" aria-hidden="true" />
              Export log (JSON)
            </button>

            {blockedNotice && commit?.reason && (
              <p className="mt-2 text-[11px] leading-snug text-warning">{commit.reason}</p>
            )}
          </div>
        </section>

        <div className="flex items-center gap-3 border-t border-sidebar-border p-3">
          <span
            className="flex size-9 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background"
            aria-hidden="true"
          >
            UN
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">User name</p>
            <p className="truncate text-xs text-muted-foreground">Research participant</p>
          </div>
        </div>
      </aside>
    </>
  )
}