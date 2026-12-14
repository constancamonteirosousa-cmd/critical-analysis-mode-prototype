export interface AnswerSection {
  heading: string
  body: string
}

export interface AnswerContent {
  lead: string
  sections: AnswerSection[]
  code?: { language: string; snippet: string }
}

export interface UserMessage {
  id: string
  role: 'user'
  content: string
}

export interface AssistantMessage {
  id: string
  role: 'assistant'
  content: AnswerContent
  /** Message-level lock. Once true it only changes through a validated premise (Intent Gate). */
  gated: boolean
  premise: string | null
}

export type Message = UserMessage | AssistantMessage

export type ComplexityLevel = 1 | 2 | 3

export interface ComplexityTier {
  level: ComplexityLevel
  label: string
  tagline: string
  minLength: number
  placeholder: string
  template: string
}

export const COMPLEXITY_TIERS: Record<ComplexityLevel, ComplexityTier> = {
  1: {
    level: 1,
    label: 'Light',
    tagline: 'Quick initial angle',
    minLength: 20,
    placeholder: 'Write your quick thought...',
    template: 'I think ______ makes sense for ______ because ______. ',
  },
  2: {
    level: 2,
    label: 'Standard',
    tagline: 'Your take and what could be tricky',
    minLength: 45,
    placeholder: 'Write your thoughts...',
    template: 'I think ______ works well for ______, though ______ could be a downside. ',
  },
  3: {
    level: 3,
    label: 'Deep',
    tagline: 'Your reasoning and when it might break',
    minLength: 75,
    placeholder: 'Write your reasoning...',
    template: 'I think ______ works when ______, but might not hold up if ______. ',
  },
}

export const TEASER_POPUP = {
  eyebrow: 'Critical Thinking Space',
  headline: 'Ever read a neat answer and wonder what you skipped?',
  body: 'Critical Analysis Mode lets you sketch a quick thought first, unpack steps, and spot weak spots at your own pace.',
  ctaPrimary: 'Try Critical Analysis',
  ctaSecondary: 'Keep standard chat',
}

export interface HypothesisGuideOutcome {
  label: string
  validText: string
  invalidText: string
}

export interface ScaffoldMiniStep {
  code: string
  label: string
  hint: string
}

export type AuditIconKey = 'clarity' | 'references' | 'certainty' | 'confirmations'

export interface AuditHighlight {
  icon: AuditIconKey
  label: string
  detail: string
}

export interface OnboardingStep {
  step: string
  title: string
  subtitle: string
  detail: string
  hypothesisOutcomes?: HypothesisGuideOutcome
  scaffoldSteps?: ScaffoldMiniStep[]
  scaffoldFlowNote?: string
  auditHighlights?: AuditHighlight[]
  actionLabel?: string
  targetTab?: 'scaffolding' | 'audit'
}

export const MODE_ONBOARDING = {
  badge: 'How It Works',
  stepsOverview: [
    {
      step: '01',
      title: 'Intent Gate',
      subtitle: 'Sketch your premise before the answer opens.',
      detail:
        'Pick a depth (- / +) to set how much expertise and detail you want in the AI reply, and use a template if you want a nudge.',
      hypothesisOutcomes: {
        label: 'Hypothesis check',
        validText: 'Valid premise → unlocks the answer and opens Scaffolding.',
        invalidText:
          'Question or too vague → stays locked and gives tips to reframe.',
      },
    },
    {
      step: '02',
      title: 'Scaffolding process',
      subtitle: 'Think through the answer at your own pace.',
      detail:
        'Opens after the Intent Gate unlocks in the right-side tab. Steps appear one by one as you confirm each phase.',
      scaffoldSteps: [
        { code: '01', label: 'Frame', hint: 'Core task & context' },
        { code: '02', label: 'Premise', hint: 'Assumptions & limits' },
        { code: '03', label: 'Trade-offs', hint: 'Alternatives & costs' },
        { code: '04', label: 'Verify', hint: 'Conclusion & check' },
      ],
      scaffoldFlowNote:
        'Confirm each phase to reveal and advance to the next step.',
      actionLabel: 'Open Scaffolding tab',
      targetTab: 'scaffolding' as const,
    },
    {
      step: '03',
      title: 'Audit',
      subtitle: 'Check what backs up the answer before you trust it.',
      detail:
        'Also lives in the right-side tab whenever you want to inspect the response:',
      auditHighlights: [
        { icon: 'clarity', label: 'Clarity', detail: 'Spots gaps and unclear assumptions' },
        { icon: 'references', label: 'References', detail: 'Shows links & cited sources' },
        { icon: 'certainty', label: 'Certainty', detail: 'Separates facts from inferences' },
        { icon: 'confirmations', label: 'Confirmations', detail: 'Tracks alerts you reviewed' },
      ],
      actionLabel: 'Open Audit tab',
      targetTab: 'audit' as const,
    },
  ] satisfies OnboardingStep[],
  examplePrompt:
    'For our mobile app’s main navigation, should we use a bottom Tab Bar or a Side Menu (Hamburger Menu)?',
  exampleIncompleteTemplate:
    'I think a bottom Tab Bar works best for [core user task] because [usability reason], unless [edge case].',
  exampleComplexity: 2 as ComplexityLevel,
}

/* -------------------------------------------------------------------------- */
/*  Scaffolding & Audit Domain Data Models                                    */
/* -------------------------------------------------------------------------- */

export type AlertSeverity = 'critical' | 'high' | 'medium' | 'low'

export interface ReasoningStep {
  title: string
  description: string
  questions: string[]
  hint: string
}

export interface CitedSource {
  title: string
  domain: string
  year: number
  status: 'verified' | 'unverified'
  url: string
  groundedClaims: number
}

export interface ValidationAlert {
  id: string
  severity: AlertSeverity
  title: string
  detail: string
  location: string
  requiresReview: boolean
  /** Practical guidance on how to verify or test this alert */
  verificationRecommendation: string
}

export interface DomainAnalysisDataset {
  reasoningSteps: ReasoningStep[]
  sources: CitedSource[]
  alerts: ValidationAlert[]
  claimStats: {
    verifiedFacts: number
    totalFacts: number
    inferredStatements: number
    totalStatements: number
  }
}

export interface ComputedAuditMetrics {
  sources: CitedSource[]
  alerts: ValidationAlert[]
  confidenceIndicators: { label: string; value: number }[]
  certaintyScore: number
  uncertaintyScore: number
  breakdown: {
    verifiedSourcesCount: number
    totalSourcesCount: number
    verifiedFacts: number
    totalFacts: number
    inferredStatements: number
    totalStatements: number
  }
}

export function computeAuditMetrics(dataset: DomainAnalysisDataset): ComputedAuditMetrics {
  const { sources, alerts, claimStats } = dataset
  const totalSourcesCount = sources.length
  const verifiedSourcesCount = sources.filter((s) => s.status === 'verified').length

  const verifiableFactsPct =
    claimStats.totalFacts > 0
      ? Math.round((claimStats.verifiedFacts / claimStats.totalFacts) * 100)
      : 0

  const citedSourcesPct =
    totalSourcesCount > 0 ? Math.round((verifiedSourcesCount / totalSourcesCount) * 100) : 0

  const directSupportPct =
    claimStats.totalStatements > 0
      ? Math.round(
          ((claimStats.totalStatements - claimStats.inferredStatements) /
            claimStats.totalStatements) *
            100,
        )
      : 0

  const alertPenalty = alerts.reduce((sum, alert) => {
    if (alert.severity === 'critical') return sum + 12
    if (alert.severity === 'high') return sum + 8
    if (alert.severity === 'medium') return sum + 4
    return sum + 2
  }, 0)

  const rawCertainty = Math.round(
    verifiableFactsPct * 0.45 + citedSourcesPct * 0.35 + directSupportPct * 0.2 - alertPenalty,
  )
  const certaintyScore = Math.max(5, Math.min(95, rawCertainty))
  const uncertaintyScore = 100 - certaintyScore

  return {
    sources,
    alerts,
    confidenceIndicators: [
      { label: 'Verifiable facts', value: verifiableFactsPct },
      { label: 'Direct evidence (non-inferred)', value: directSupportPct },
      { label: 'Verified sources', value: citedSourcesPct },
    ],
    certaintyScore,
    uncertaintyScore,
    breakdown: {
      verifiedSourcesCount,
      totalSourcesCount,
      verifiedFacts: claimStats.verifiedFacts,
      totalFacts: claimStats.totalFacts,
      inferredStatements: claimStats.inferredStatements,
      totalStatements: claimStats.totalStatements,
    },
  }
}

export interface ConversationSummary {
  id: string
  title: string
  lens: 'Designer' | 'Engineer' | 'Literature / Idea'
  prompt: string
  answer: AnswerContent
  analysis: DomainAnalysisDataset
}

/* -------------------------------------------------------------------------- */
/*  3 Focused Conversations: 1. Designer · 2. Engineer · 3. Literature/Idea  */
/* -------------------------------------------------------------------------- */

export const INITIAL_PROMPT =
  'For our mobile app’s main navigation, should we use a bottom Tab Bar or a Side Menu (Hamburger Menu)?'

export const INITIAL_ANSWER: AnswerContent = {
  lead: 'For a mobile app with a handful of core destinations, a bottom Tab Bar is usually the stronger default: it keeps navigation visible and inside the thumb zone. A Hamburger Menu saves screen space, but it hides the destinations people need most.',
  sections: [
    {
      heading: '1. Frame the Problem',
      body: 'Start by defining primary user tasks, screen sizes, and whether users switch top-level destinations repeatedly during a single session.',
    },
    {
      heading: '2. Test the Premise',
      body: 'Visible destinations are discoverable without a tap, and the bottom edge sits within easy reach for one-handed use on most phones — though ergonomics vary across hand and screen sizes.',
    },
    {
      heading: '3. Compare Alternatives',
      body: 'Hidden navigation works for secondary destinations such as settings or account switching, whereas a bottom Tab Bar protects discoverability for core features.',
    },
    {
      heading: '4. Conclude & Verify',
      body: 'Put the three to five most-used destinations in a bottom Tab Bar, keep secondary items in a “More” tab or profile view, and validate with a first-click test.',
    },
  ],
}

export const CONVERSATIONS: ConversationSummary[] = [
  {
    id: 'conv-designer',
    title: '01 · Designer — Mobile Nav',
    lens: 'Designer',
    prompt: INITIAL_PROMPT,
    answer: INITIAL_ANSWER,
    analysis: {
      reasoningSteps: [
        {
          title: 'Frame the Problem',
          description: 'Clarify primary mobile tasks, destination count, and session switching frequency.',
          questions: [
            'How many top-level destinations do users actually switch between in a typical session?',
            'Is the app primarily used one-handed on the go or in longer two-handed sessions?',
          ],
          hint: 'Example: “Users switch between Home, Search, and Orders 4–5 times per visit on mobile.”',
        },
        {
          title: 'Test the Premise',
          description: 'Check whether thumb-zone reach and visibility hold across devices.',
          questions: [
            'Does bottom-edge placement still work well on larger phones or tablets?',
            'Would more than 5 destinations force cramped labels or awkward truncation?',
          ],
          hint: 'Example: “Thumb reach holds for 3–5 tabs, but breaks down if we need 8 top-level sections.”',
        },
        {
          title: 'Compare Alternatives',
          description: 'Weigh Tab Bar discoverability against Hamburger Menu space savings.',
          questions: [
            'Which secondary routes (Settings, Help, Account) can move out of primary navigation?',
            'How much engagement drop can we tolerate on items hidden inside a drawer?',
          ],
          hint: 'Example: “Keep 4 core flows in the Tab Bar and tuck Settings/Profile under a single Account tab.”',
        },
        {
          title: 'Conclude & Verify',
          description: 'Validate the navigation hierarchy with a quick usability check.',
          questions: [
            'Which navigation pattern will be your default for the MVP?',
            'What quick prototype test (e.g., first-click test) will confirm users find key screens?',
          ],
          hint: 'Example: “Run a 5-user first-click test on the 3 most common tasks before locking the UI.”',
        },
      ],
      sources: [
        {
          title: 'Apple Human Interface Guidelines — Tab Bars',
          domain: 'developer.apple.com',
          year: 2024,
          status: 'verified',
          url: 'https://developer.apple.com/design/human-interface-guidelines/tab-bars',
          groundedClaims: 4,
        },
        {
          title: 'Nielsen Norman Group — Menu Design: Checklist of 16 UX Guidelines',
          domain: 'nngroup.com',
          year: 2023,
          status: 'verified',
          url: 'https://www.nngroup.com/articles/menu-design/',
          groundedClaims: 3,
        },
        {
          title: 'Mobile Ergonomics & One-Handed Reach Research',
          domain: 'uxmatters.com',
          year: 2013,
          status: 'unverified',
          url: 'https://www.uxmatters.com/',
          groundedClaims: 2,
        },
      ],
      alerts: [
        {
          id: 'des-alert-1',
          severity: 'high',
          title: 'Destination count assumption (3–5 items)',
          detail: 'Tab Bar advantage drops sharply if your information architecture requires 6+ top-level routes.',
          location: 'Phase 2 · Test the Premise',
          requiresReview: true,
          verificationRecommendation:
            'List every top-level screen in your IA tree. If more than 5 core routes exist, test whether grouping secondary items under a single Account/More tab keeps labels legible at 360px width.',
        },
        {
          id: 'des-alert-2',
          severity: 'medium',
          title: 'Older thumb-zone ergonomics dataset (2013)',
          detail: 'Screen aspect ratios and one-handed reach patterns have shifted on modern tall displays.',
          location: 'Phase 2 · Test the Premise',
          requiresReview: true,
          verificationRecommendation:
            'Run a quick reachability and first-click check on your actual target phone sizes (standard vs. large/tall screens) rather than relying on older single-hand reach diagrams.',
        },
      ],
      claimStats: {
        verifiedFacts: 7,
        totalFacts: 9,
        inferredStatements: 4,
        totalStatements: 10,
      },
    },
  },
  {
    id: 'conv-engineer',
    title: '02 · Engineer — State & Logs',
    lens: 'Engineer',
    prompt:
      'Should step gating and telemetry events live in client state with JSON export or be persisted in a backend session store from day one?',
    answer: {
      lead: 'For an interactive prototype or early validation workspace, client state with deterministic transitions and structured JSON export keeps iteration fast without premature backend overhead.',
      sections: [
        {
          heading: '1. Frame the Problem',
          body: 'Clarify whether you are validating interaction mechanics and researcher/user sessions now or building multi-user persistence and auth.',
        },
        {
          heading: '2. Test the Premise',
          body: 'Client state makes state transitions immediate and inspectable, but loses cross-device history unless exported or synced.',
        },
        {
          heading: '3. Compare Alternatives',
          body: 'A backend store adds API/schema/auth complexity early; local state + JSON export gives instant portability with minimal moving parts.',
        },
        {
          heading: '4. Conclude & Verify',
          body: 'Keep state typed and modular in client hooks/stores now, and define a clear backend trigger only when multi-user sync is required.',
        },
      ],
    },
    analysis: {
      reasoningSteps: [
        {
          title: 'Frame the Problem',
          description: 'Define current validation goals, session lifecycle, and infrastructure constraints.',
          questions: [
            'Are sessions single-device study runs or multi-user collaborative workflows right now?',
            'What latency or offline reliability do you need during live user testing?',
          ],
          hint: 'Example: “Each participant completes a single-session evaluation on one laptop.”',
        },
        {
          title: 'Test the Premise',
          description: 'Audit where client-only state could lose data or break reproducibility.',
          questions: [
            'What happens if the participant refreshes the browser mid-session?',
            'Is manual JSON export reliable enough for collecting every test run?',
          ],
          hint: 'Example: “A hard refresh resets in-memory telemetry unless mirrored to localStorage or exported.”',
        },
        {
          title: 'Compare Alternatives',
          description: 'Compare client state + JSON export against a full backend session store.',
          questions: [
            'How many hours of auth, schema, and API maintenance would a backend add this week?',
            'Do you need server-side aggregation across participants immediately?',
          ],
          hint: 'Example: “Client hooks + typed JSON schema ship today; a DB adds auth and migration overhead.”',
        },
        {
          title: 'Conclude & Verify',
          description: 'Set a clean boundary for migrating from local state to backend storage.',
          questions: [
            'How will you structure event payloads so they can later POST to an API unchanged?',
            'What exact milestone triggers moving from JSON export to a database?',
          ],
          hint: 'Example: “Keep telemetry events strictly typed now and add a backend endpoint once remote studies start.”',
        },
      ],
      sources: [
        {
          title: 'React Documentation — Managing State & Reducers',
          domain: 'react.dev',
          year: 2024,
          status: 'verified',
          url: 'https://react.dev/learn/managing-state',
          groundedClaims: 4,
        },
        {
          title: 'Martin Fowler — YAGNI (You Aren’t Gonna Need It)',
          domain: 'martinfowler.com',
          year: 2022,
          status: 'verified',
          url: 'https://martinfowler.com/bliki/Yagni.html',
          groundedClaims: 3,
        },
        {
          title: 'W3C Web Storage & Session Persistence Notes',
          domain: 'w3.org',
          year: 2023,
          status: 'verified',
          url: 'https://www.w3.org/TR/webstorage/',
          groundedClaims: 2,
        },
        {
          title: 'Telemetry Buffer Loss Benchmarks on Page Unload',
          domain: 'web.dev',
          year: 2021,
          status: 'unverified',
          url: 'https://web.dev/',
          groundedClaims: 1,
        },
      ],
      alerts: [
        {
          id: 'eng-alert-1',
          severity: 'critical',
          title: 'Volatile memory on browser reload',
          detail: 'Pure React state loses telemetry logs if the tab closes or refreshes before JSON export.',
          location: 'Phase 2 · Test the Premise',
          requiresReview: true,
          verificationRecommendation:
            'Test triggering a browser reload mid-session in DevTools: check whether events/gates survive or mirror snapshots to sessionStorage/localStorage with a recovery check.',
        },
        {
          id: 'eng-alert-2',
          severity: 'medium',
          title: 'Manual export dependency',
          detail: 'Relying on researchers or users to click Export JSON risks missing incomplete sessions.',
          location: 'Phase 3 · Compare Alternatives',
          requiresReview: true,
          verificationRecommendation:
            'Simulate an early tab close or unfinished session and inspect the exported JSON schema to verify timestamps, gate transitions, and partial logs are intact.',
        },
      ],
      claimStats: {
        verifiedFacts: 8,
        totalFacts: 10,
        inferredStatements: 3,
        totalStatements: 10,
      },
    },
  },
  {
    id: 'conv-literature',
    title: '03 · Literature / Idea — Friction',
    lens: 'Literature / Idea',
    prompt:
      'Does research on cognitive offloading and desirable friction mean adding friction always improves learning and critical judgment?',
    answer: {
      lead: 'No — cognitive friction only supports learning and critical judgment when it targets the right mental step without overwhelming working memory.',
      sections: [
        {
          heading: '1. Frame the Problem',
          body: 'Distinguish extraneous friction (UI confusion, tedious clicks) from germane/productive friction (prompting hypothesis formation or verification).',
        },
        {
          heading: '2. Test the Premise',
          body: 'Excessive friction on trivial or repetitive tasks causes fatigue and workaround behavior rather than deeper reflection.',
        },
        {
          heading: '3. Compare Alternatives',
          body: 'Unconditional friction slows experts and routine work; zero friction encourages blind acceptance on high-stakes decisions.',
        },
        {
          heading: '4. Conclude & Verify',
          body: 'Calibrate friction by task complexity and user intent, then test whether users actually engage with reflection prompts vs. bypassing them.',
        },
      ],
    },
    analysis: {
      reasoningSteps: [
        {
          title: 'Frame the Problem',
          description: 'Separate productive cognitive effort from accidental interface clutter.',
          questions: [
            'Which exact moment in the workflow needs deeper reflection vs. effortless speed?',
            'Are we trying to prevent blind automation bias or teach a conceptual skill?',
          ],
          hint: 'Example: “Friction before seeing an AI conclusion targets automation bias; extra clicks on navigation do not.”',
        },
        {
          title: 'Test the Premise',
          description: 'Check when desirable difficulties turn into cognitive overload or gaming.',
          questions: [
            'What happens when users face the same reflection gate on low-stakes or repetitive queries?',
            'Will users type filler text just to bypass the gate if the friction feels arbitrary?',
          ],
          hint: 'Example: “Mandatory gates on trivial lookups lead to filler inputs rather than genuine reasoning.”',
        },
        {
          title: 'Compare Alternatives',
          description: 'Compare adaptive/calibrated friction against always-on or zero-friction designs.',
          questions: [
            'How does adaptive friction behave for novices versus domain experts?',
            'What is the cost of zero friction when the AI presents uncertain or inferred claims?',
          ],
          hint: 'Example: “Adjusting depth and gating only new premises balances reflection with workflow momentum.”',
        },
        {
          title: 'Conclude & Verify',
          description: 'Define behavioral signals that prove friction is helping rather than annoying.',
          questions: [
            'What observable user behavior indicates genuine critical engagement?',
            'How will you measure bypass/filler behavior versus thoughtful premise revision?',
          ],
          hint: 'Example: “Compare premise specificity and alert review rates across light vs. deep gate settings.”',
        },
      ],
      sources: [
        {
          title: 'Bjork & Bjork — Making Things Hard on Yourself, But in a Good Way (Desirable Difficulties)',
          domain: 'bjorklab.psych.ucla.edu',
          year: 2011,
          status: 'verified',
          url: 'https://bjorklab.psych.ucla.edu/research/',
          groundedClaims: 4,
        },
        {
          title: 'Risko & Gilbert — Cognitive Offloading (Trends in Cognitive Sciences)',
          domain: 'cell.com',
          year: 2016,
          status: 'verified',
          url: 'https://www.cell.com/trends/cognitive-sciences/',
          groundedClaims: 3,
        },
        {
          title: 'Sweller — Cognitive Load Theory & Instructional Design',
          domain: 'springer.com',
          year: 2019,
          status: 'verified',
          url: 'https://link.springer.com/',
          groundedClaims: 3,
        },
        {
          title: 'LLM Automation Bias & Micro-Friction Field Preprint',
          domain: 'arxiv.org',
          year: 2024,
          status: 'unverified',
          url: 'https://arxiv.org/',
          groundedClaims: 1,
        },
      ],
      alerts: [
        {
          id: 'lit-alert-1',
          severity: 'high',
          title: 'Lab-to-AI generalization gap',
          detail: 'Classic desirable-difficulty findings come from memory/study tasks and may not transfer 1:1 to LLM chat.',
          location: 'Phase 2 · Test the Premise',
          requiresReview: true,
          verificationRecommendation:
            'Cross-check original study tasks (e.g., recall/problem sets) against interactive LLM chat workflows and note where task structure differs before claiming transfer.',
        },
        {
          id: 'lit-alert-2',
          severity: 'low',
          title: 'Gate-gaming / satisficing risk',
          detail: 'If friction is not calibrated to task stakes, users often enter minimal filler text to unlock output.',
          location: 'Phase 3 · Compare Alternatives',
          requiresReview: true,
          verificationRecommendation:
            'Inspect sample premise inputs during pilot runs to see whether users write genuine reasoning or copy/paste minimal filler just to pass the gate.',
        },
      ],
      claimStats: {
        verifiedFacts: 6,
        totalFacts: 10,
        inferredStatements: 5,
        totalStatements: 11,
      },
    },
  },
]

export const RECENT_CONVERSATIONS = CONVERSATIONS

/** Normal, direct response for Production Mode (no step-by-step scaffolding blocks). */
export function buildProductionAnswer(prompt: string): AnswerContent {
  const lower = prompt.trim().toLowerCase()
  if (lower.includes('tab bar') || lower.includes('navigation')) {
    return {
      lead: 'A bottom Tab Bar is generally better when you have 3 to 5 core destinations that users switch between frequently on mobile, keeping navigation visible and easy to reach with one hand. Put secondary items like settings, account, or help inside a Profile or “More” view, and only use a Hamburger Menu when you have too many top-level sections to fit cleanly.',
      sections: [],
    }
  }

  return {
    lead: `For “${prompt.trim()}”, start with the simplest approach that solves your immediate need, keep state predictable, and check how it behaves with real usage before adding extra layers.`,
    sections: [],
  }
}

/** Structured 4-phase response for Critical Analysis Mode. */
export function buildAnswer(prompt: string): AnswerContent {
  const topic = prompt.trim().replace(/[?.!]+$/, '')
  const short = topic.length > 72 ? `${topic.slice(0, 72)}…` : topic
  return {
    lead: `Structured response to “${short}”. Use each phase below to test your premise rather than taking the summary at face value.`,
    sections: [
      {
        heading: '1. Frame the Problem',
        body: 'Define the target user task, primary device context, and success metric before comparing architectural choices.',
      },
      {
        heading: '2. Test the Premise',
        body: 'Examine which assumptions drive your hypothesis and whether they hold under realistic constraints.',
      },
      {
        heading: '3. Compare Alternatives',
        body: 'Weigh the main trade-offs, maintenance cost, and failure modes of each alternative rather than relying on habit alone.',
      },
      {
        heading: '4. Conclude & Verify',
        body: 'Commit to a provisional decision with a concrete check or metric that would confirm or overturn it.',
      },
    ],
  }
}

/** Builds prompt-specific Scaffolding and Audit datasets for custom user prompts. */
export function buildCustomAnalysisDataset(prompt: string): DomainAnalysisDataset {
  const clean = prompt.trim().replace(/[?.!]+$/, '')
  const shortTopic = clean.length > 56 ? `${clean.slice(0, 56)}…` : clean

  return {
    reasoningSteps: [
      {
        title: 'Frame the Problem',
        description: `Clarify the core goal and constraints around “${shortTopic}”.`,
        questions: [
          `What specific outcome or constraint matters most for “${shortTopic}”?`,
          'Which user, system, or context boundary must be respected first?',
        ],
        hint: 'Example: “Define the primary user need and the hardest constraint before picking a solution.”',
      },
      {
        title: 'Test the Premise',
        description: 'Inspect the hidden assumptions inside your hypothesis.',
        questions: [
          'Which assumption in your premise has not been verified yet?',
          `Under what edge case or scale would your assumption about “${shortTopic}” fail?`,
        ],
        hint: 'Example: “Check whether what works in a small test case still holds under real-world load.”',
      },
      {
        title: 'Compare Alternatives',
        description: 'Weigh competing approaches and their trade-offs.',
        questions: [
          'What is the strongest alternative to your current approach, and where does it win?',
          'What complexity or downside are you accepting with your preferred option?',
        ],
        hint: 'Example: “Compare speed and simplicity against long-term flexibility and maintenance cost.”',
      },
      {
        title: 'Conclude & Verify',
        description: 'Choose a provisional direction and a concrete validation check.',
        questions: [
          'What provisional decision makes the most sense right now?',
          'How will you test or measure whether that decision works?',
        ],
        hint: 'Example: “Commit to a testable default and define one clear metric or check to verify it.”',
      },
    ],
    sources: [
      {
        title: `Domain Baseline Reference — ${shortTopic}`,
        domain: 'standards.org',
        year: 2024,
        status: 'verified',
        url: 'https://www.w3.org/',
        groundedClaims: 3,
      },
      {
        title: 'Context-Specific Empirical Heuristics (Inferred)',
        domain: 'research-notes.org',
        year: 2023,
        status: 'unverified',
        url: 'https://arxiv.org/',
        groundedClaims: 2,
      },
    ],
    alerts: [
      {
        id: 'custom-alert-1',
        severity: 'high',
        title: 'Custom prompt context unverified',
        detail: `Verify how local constraints affect “${shortTopic}” before treating the structured breakdown as final.`,
        location: 'Phase 2 · Test the Premise',
        requiresReview: true,
        verificationRecommendation: `Check primary documentation or a small test case for “${shortTopic}” to confirm the main constraint holds in practice.`,
      },
      {
        id: 'custom-alert-2',
        severity: 'medium',
        title: 'Trade-off weighting depends on priorities',
        detail: 'Confirm which trade-off matters more in your context before committing.',
        location: 'Phase 3 · Compare Alternatives',
        requiresReview: true,
        verificationRecommendation:
          'Rank your top two priorities (speed, reliability, maintainability, or user clarity) and verify which option wins under those weights.',
      },
    ],
    claimStats: {
      verifiedFacts: 4,
      totalFacts: 8,
      inferredStatements: 5,
      totalStatements: 9,
    },
  }
}

/* -------------------------------------------------------------------------- */
/*  Intent Gate: level-based starters + topic-specific validation             */
/* -------------------------------------------------------------------------- */

export const HYPOTHESIS_MIN_LENGTH = 20
export const MIN_HYPOTHESIS_LENGTH = HYPOTHESIS_MIN_LENGTH

export const LOCKED_PROMPT_PLACEHOLDER = 'Complete your premise in the Intent Gate to ask…'

export type HypothesisIssue =
  | 'empty'
  | 'too_short'
  | 'question'
  | 'not_usability'
  | 'unfilled_blank'
  | 'off_topic'

export interface HypothesisCheck {
  valid: boolean
  issue: HypothesisIssue | null
  reason: string | null
  mediation: string | null
}

const QUESTION_START =
  /^(which|what|how|why|who|when|where|should|is|are|do|does|can|could|would)\b/i

const REASONING_TERMS =
  /(thumb|reach|discover|cognitive|visib|ergonom|tap target|one-hand|recogni|recall|learnab|findab|glance|hypothesis|claim|predict|believe|think|assume|screen|hierarchy|switch|state|latency|trade-off|tradeoff|downside|tricky|evidence|friction|memory|fail|break|hold up|because|when|if|though|client|server|backend|json|export|persist|session|log|event|gate|gating|reload|refresh|store|offload|desirable|judgment|judgement|learning|overload|habit|routine|focus|attention)/i

const DESIGN_NAV_TERMS =
  /(tab bar|hamburger|side menu|drawer|nav|navigation|thumb|reach|discover|ergonom|tap|one-hand|screen|menu|icon|layout|route|destination)/i

const ENGINEER_STATE_TERMS =
  /(client|server|backend|json|export|persist|persistence|session|log|event|state|store|database|db|api|schema|auth|reload|refresh|memory|sync|latency|hook|telemetry|gate|gating)/i

const LITERATURE_FRICTION_TERMS =
  /(friction|offload|offloading|desirable|cognitive|learning|judgment|judgement|memory|working memory|overload|habit|routine|bias|focus|attention|research|study|effort)/i

function isAlignedWithContext(text: string, contextPrompt?: string): boolean {
  const promptLower = (contextPrompt ?? INITIAL_PROMPT).toLowerCase()

  const isEngineerTopic =
    promptLower.includes('client state') ||
    promptLower.includes('json export') ||
    promptLower.includes('backend session') ||
    promptLower.includes('telemetry')

  if (isEngineerTopic) {
    return ENGINEER_STATE_TERMS.test(text)
  }

  const isLiteratureTopic =
    promptLower.includes('cognitive offloading') ||
    promptLower.includes('desirable friction') ||
    promptLower.includes('critical judgment')

  if (isLiteratureTopic) {
    return LITERATURE_FRICTION_TERMS.test(text)
  }

  const isDesignTopic =
    promptLower.includes('tab bar') ||
    promptLower.includes('hamburger') ||
    promptLower.includes('navigation')

  if (isDesignTopic) {
    return DESIGN_NAV_TERMS.test(text)
  }

  const keywords = promptLower
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 4)

  if (keywords.length === 0) return true
  return keywords.some((kw) => text.toLowerCase().includes(kw))
}

export function validateHypothesis(
  raw: string,
  complexity: ComplexityLevel = 1,
  contextPrompt?: string,
): HypothesisCheck {
  const text = raw.trim()
  const requiredLength = COMPLEXITY_TIERS[complexity].minLength

  if (text.length === 0) {
    return { valid: false, issue: 'empty', reason: null, mediation: null }
  }

  if (text.includes('______')) {
    const msg = 'Fill in the blank spaces (______) in your own words before confirming.'
    return { valid: false, issue: 'unfilled_blank', reason: msg, mediation: msg }
  }

  if (text.includes('?') || QUESTION_START.test(text)) {
    const msg = 'Try stating a quick thought instead of a question (for example, “I think…”).'
    return { valid: false, issue: 'question', reason: msg, mediation: msg }
  }

  if (text.length < requiredLength) {
    const msg = `Add a bit more detail for ${COMPLEXITY_TIERS[complexity].label} depth (at least ${requiredLength} chars).`
    return { valid: false, issue: 'too_short', reason: msg, mediation: null }
  }

  if (!REASONING_TERMS.test(text)) {
    const msg = 'Add a brief reason or situation explaining why you see it that way.'
    return { valid: false, issue: 'not_usability', reason: msg, mediation: msg }
  }

  if (!isAlignedWithContext(text, contextPrompt)) {
    const promptLower = (contextPrompt ?? INITIAL_PROMPT).toLowerCase()
    const msg =
      promptLower.includes('client state') || promptLower.includes('telemetry')
        ? 'Your premise looks well-formed, but it does not match the Engineer prompt (client state, JSON export, persistence, or telemetry).'
        : promptLower.includes('cognitive offloading') || promptLower.includes('desirable friction')
          ? 'Your premise looks well-formed, but it does not match the Literature / Idea prompt (cognitive offloading, desirable friction, learning, or judgment).'
          : 'Your premise looks well-formed, but it does not match the current prompt topic. Align it with what is being asked.'
    return { valid: false, issue: 'off_topic', reason: msg, mediation: msg }
  }

  return { valid: true, issue: null, reason: null, mediation: null }
}

/* -------------------------------------------------------------------------- */
/*  Default Fallback Exports (Designer dataset)                               */
/* -------------------------------------------------------------------------- */

export const REASONING_STEPS = CONVERSATIONS[0].analysis.reasoningSteps
export const CITED_SOURCES = CONVERSATIONS[0].analysis.sources
export const VALIDATION_ALERTS = CONVERSATIONS[0].analysis.alerts
const DEFAULT_METRICS = computeAuditMetrics(CONVERSATIONS[0].analysis)
export const CONFIDENCE_INDICATORS = DEFAULT_METRICS.confidenceIndicators
export const UNCERTAINTY_SCORE = DEFAULT_METRICS.uncertaintyScore