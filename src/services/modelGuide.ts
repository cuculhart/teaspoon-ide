// Recommended values per known model family (v1.2.0, backlog L9).
// Conservative on purpose: only entries where a known-good value is
// established are listed, and unknown models get no guidance rather
// than a wrong suggestion.
//   ctx    - recommended num_ctx where a larger window is known to
//            matter for agent loops.
//   assist - known answer for the agent-loop "assist" injections
//            ([STATE] digest, advisories), for models where real runs
//            established whether they help. The caller falls back to
//            the provider's needsAssist estimate when undefined.
const MODEL_GUIDE: { match: RegExp; ctx?: number; assist?: boolean }[] = [
  // gemma4 family: thinking is always on, so agent loops burn context on
  // top of the reasoning trace - the measured working value is 16384.
  // e-notation sizes (e4b) are effective-parameter counts - small tier,
  // so the assist injections stay recommended.
  { match: /^gemma4:/i, ctx: 16384, assist: true },
]

export function recommendedNumCtxForModel(model: string): number | undefined {
  const name = model.trim()
  if (!name) return undefined
  return MODEL_GUIDE.find((g) => g.match.test(name))?.ctx
}

export function recommendedAssistForModel(model: string): boolean | undefined {
  const name = model.trim()
  if (!name) return undefined
  return MODEL_GUIDE.find((g) => g.match.test(name))?.assist
}
