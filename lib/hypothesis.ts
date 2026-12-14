export const HYPOTHESIS_MIN_LENGTH = 20

const AFFIRMATION_STARTERS = [
  // Portuguese
  'acho que',
  'acredito que',
  'penso que',
  'creio que',
  'suponho que',
  'espero que',
  'presumo que',
  'imagino que',
  'parece-me que',
  'tenho a certeza que',
  'estou convencido que',
  'estou convencida que',
  'a minha hipótese',
  'minha hipótese',
  'a minha intuição',
  'na minha opinião',
  'provavelmente',
  'aposto que',
  // English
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
  'como',
  'porque',
  'porquê',
  'por que',
  'o que',
  'qual',
  'quais',
  'quando',
  'onde',
  'quem',
  'quanto',
  'será que',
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
    return { valid: false, reason: 'That reads as a question. Commit to a claim instead (e.g. “Acho que…”).' }
  }

  if (!startsWithPhrase(text, AFFIRMATION_STARTERS)) {
    return {
      valid: false,
      reason: 'Start with an affirmation such as “Acho que…”, “Acredito que…” or “I believe…”.',
    }
  }

  return { valid: true }
}
