# Changelog

All notable changes to Teaspoon IDE are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.10.0] - 2026-12-05

Minor release that cuts input-token spend on metered (paid) providers.
The agent-hardening injections added in v1.9.0 - plan digest, [STATE]
digest, advisory notes - re-ride the prompt every step, which is free
on local Ollama but billed on Gemini (backlog T35).

### Added

- **`metered` and `needsAssist` model capabilities** (extends the T9
  ModelCaps registry): `metered` marks providers whose every input
  token is billed (Gemini - personal key and managed/LiteLLM session
  alike); `needsAssist` marks weak-tier models that still benefit from
  the harness's memory aids. Gemini's `*-lite` family is the known
  weak tier; Ollama's small-model rule applies, now including
  effective-parameter tags (`gemma4:e4b` was misread as 4B and lost
  its small-tier treatment).
- **Assist Level setting** (Settings > LLM Provider): `auto` follows
  the per-model needsAssist estimate, `on`/`off` override it - the
  estimate is a pattern table and can miss new model tiers, so the
  user can correct it without waiting for a release. The row also
  shows the recommended value for the current model.

### Changed

- **Plan digest is injected only when it changed on metered
  providers**: an unchanged `[PLAN]` digest re-sent every step was
  pure billed tokens (~300-400 tokens per step). First sight and plan
  updates ("- [x]" flips, item edits) still inject, so plan-driven
  mode is preserved; free providers keep the every-step reminder.
- **[STATE] digest and advisory injections are skipped for
  non-assist models**: the small-model memory aids (state digest,
  large-read context-pressure note, huge-block split advisory, and
  the misdiagnosis hints appended to RUN_COMMAND verdicts) are noise
  for strong models. Protocol-required feedback - command results,
  failure reports, gate notices, retry/unresolved-edit reminders - is
  unchanged, so the agent loop behaves identically.

## [1.9.1] - 2026-11-28

Patch release fixing a race where the startup conversation restore
could erase freshly pushed messages. Backported from Local Edition
v1.4.0, where the bug was observed on a real run (backlog T34).

### Fixed

- **Mount-time conversation restore wiping a just-sent message.** The
  startup restore resolves asynchronously (up to ~2s of project-open
  wait plus the history read). If the user sent a message before it
  resolved, the restore replaced the whole message list with the stored
  conversation - erasing the user's message and any pushed notices,
  including the once-per-session num_ctx recommendation (whose
  shown-flag stayed set and could never refire). A send or
  conversation pick now marks the mount as interacted, and a restore
  that resolves afterwards is dropped.

## [1.9.0] - 2026-11-25

A large backport of the Local Edition's agent-hardening work plus new
defenses observed on real runs. Highlights: plan-file driven mode,
ask mode, syntax validation with rollback, and multi-layer guards for
context exhaustion, scope creep, and false completion claims.

### Added

- **Ask mode**: an Agent/Ask switch in the chat input bar. In ask mode
  the model's WRITE_FILE/EDIT_FILE/RUN_COMMAND/CLOSE_PROJECT commands
  are blocked before approval - before they can touch the disk or the
  shell - and a "Retry in code mode" button re-sends the last user
  message in agent mode (backported from the Local Edition).
- **Plan-file driven mode**: markdown plan files (todo.md, plan.md,
  *-plan.md, *_plan.md) are now tracked. A compact `[PLAN]` digest of
  open items is injected into every agent turn and names the first open
  leaf item as the "Current step"; "- [x]" completions are audited
  against verified file changes; and completing a phase asks the user
  before the next one starts - including transitions between nested
  sub-items, so a fine-grained WBS gates item by item. Plan items are
  matched by their leading number, so a "- [x]" flip made in the same
  edit as a text change (progress fields, priorities) is still
  detected, and the plan file itself sits behind a re-read gate until
  the model reads it in the run.
- **Process approval for stuck work**: the same file failing its edit
  repeatedly, or an unresolved edit the model cannot close out, now
  asks the user to retry, skip the item, or stop the run instead of
  looping; a skipped path is rejected for the rest of the run.
- **Syntax validation with auto-rollback**: applied JS/TS writes and
  edits are syntax-checked (transpile diagnostics, plus JSON.parse for
  JSON files); a broken file is rolled back to its previous content and
  the failure is reported to the model.
- **Persistent checkpoints**: applied file changes are recorded per
  project so a run's verified edits survive across sessions.
- **Approval notes**: file-edit and shell-command approval dialogs now
  show the model's prose explanation from that reply, so the "why" sits
  next to the diff instead of hidden behind the modal.
- **Recommended num_ctx guide** (Ollama): a known-model table
  (e.g. gemma4 -> 16384) shows in Settings when the effective context
  size is below the recommendation, with a one-click "Set to
  recommended value"; a run started below the recommended value also
  earns a once-per-session notice with a raise button, since the
  Settings guide alone was easy to miss.
- **Context-window defenses**: an Ollama reply cut by 'length' while
  input+output is at ~95%+ of num_ctx is treated as window exhaustion,
  not an output cap - the run stops with a "context window is full"
  notice and a raise-num_ctx retry button (the old "ask for more"
  continuation grew history into repeated truncation). A prompt
  crossing ~80% of num_ctx gets a once-per-run nearly-full warning plus
  feedback telling the model to wrap up; the overflow notice only
  fired past 100%, which was too late to help.
- **Undefined-callee warnings**: after a successful JS/TS write or
  edit, calls to functions with no definition anywhere in the project
  are flagged to the model - a common small-model pattern is claiming
  a helper was implemented when nothing defines it.
- **Scoped-run boundaries**: when the user bounds the work ("just 4.1",
  "only X"), a reply that ends with a declarative "next I'll do Y"
  after applied work is treated as the user's stop line instead of an
  anti-stall continuation. Permission questions ending in a
  sentence-final "ka." are also recognized - Japanese models often
  close a question with a period rather than a question mark.
- **SEARCH-less edit steering**: an EDIT_FILE block with no
  SEARCH/REPLACE pair gets WRITE_FILE guidance in its first feedback
  instead of burning retries on the same mistake.
- **Failure/stagnation watchdogs**: repeated identical replies with no
  on-disk progress warn and then abort the run; large READ results are
  trimmed with a notice; a run that produced zero verified changes is
  surfaced to the user.
- Re-read gate and SEARCH-failure streaks: a file whose SEARCH block
  keeps missing is held until the model re-reads it, instead of
  retrying blind (backported from the Local Edition).

### Changed

- The agent prompt now documents plan files: checkbox items, one task
  per line, "- [x]" only after the change is verified on disk.
- New e2e coverage: 28 scenario tests run against a mock LLM endpoint,
  including plan gating, ask mode, context exhaustion, and scope
  boundaries.

### Fixed

- A phase-gate/sub-item gate could be bypassed entirely when the model
  flipped "- [x]" and rewrote the item's own text in the same edit -
  completion marks and the plan audit now match items by their leading
  number as well as normalized text.
- Declarative next-work endings ("next, I'll implement 4.2") inside a
  user-scoped run were treated as stalls and force-continued straight
  past the user's boundary; they now stop the run when the work was
  applied.

## [1.8.1] - 2026-11-22

### Changed

- The agent prompt now instructs the model to split large work into
  small pieces (a short WRITE_FILE part appended with EDIT_FILE, or
  several small SEARCH/REPLACE pairs), and a syntactically valid
  write/edit block over ~80 lines earns a next-time-split advisory
  rather than being rejected.
- If the step budget is exhausted after commands ran, the model still
  gets one closing-summary reply so the user receives an answer rather
  than a bare trail of command notes.

### Fixed

- The closing-summary turn now runs inside the agent loop instead of as a
  post-loop one-shot call. Small models that emit one file per turn often
  use the summary turn to write the next file and ask "shall I continue?"
  - under the old call that continuation request was ignored, ending the
  run with work unfinished. The summary turn now gets its commands
  executed and its deferral fed back like any other step (backported
  from the Local Edition).
- Deferral detection now catches polite work-offer endings that announce
  the next unit of work and wait for confirmation: Japanese "...-mashou
  ka?" / "...-shimasu. yoroshii deshou ka?" phrasings, and the English
  "shall we implement/create/write/...". Previously only explicit
  "continue in the next response" phrasings were detected, so runs ended
  mid-task. Declarative next-work announcements ("Next I will implement
  X", and the Japanese equivalents with "next/remaining" markers) defer
  the same way without asking a question and are now caught too.
- Replies cut off by the output token limit no longer end the run
  silently. Ollama's done_reason 'length' and Gemini's finishReason
  MAX_TOKENS are now carried through the token-usage report; a truncated
  reply gets a "Reply cut off at the token limit" step notice and the
  model is asked to continue where it stopped, in smaller pieces.
- Empty Ollama replies near the context window limit are now explained
  instead of shown as a bare error: the error message reports the
  percentage of num_ctx the request used, and offers a one-click
  "raise num_ctx and retry" that applies for the current session only
  (a permanent change still goes through Settings). Usage counts are
  now captured even on the empty-reply path so the diagnosis works.
- Write/edit results that shrink a non-trivial file to under half its
  size are now blocked once as a probable truncated fragment, with
  feedback asking the model to split the change into smaller pieces;
  a deliberate re-send goes through and the approval dialog shows a
  "drastically shrinks the file" badge on such edits.
- Model-bound history no longer accumulates full file bodies: older
  WRITE_FILE/EDIT_FILE contents in the prompt are reduced to their
  marker lines (the files are on disk), and when an Ollama run's input
  approaches the context window, earlier READ_FILE results are swapped
  for "on disk" placeholders as well. A re-read after elision sends the
  full content again instead of the misleading "unchanged" shortcut.
- A file edit that failed and was never retried now warns the user at
  the end of the run whichever path ended it - the warning previously
  only fired on the unresolved-work nudge path.

## [1.8.0] - 2026-11-21

### Added

- **Gemini streaming**: replies now render token-by-token via
  `streamGenerateContent` SSE. The main-process relay parses `data:`
  events and forwards them to the renderer on a new `llm-relay-chunk`
  channel, keeping the API key out of the renderer. Streams get an idle
  timeout (45 s, reset per chunk) instead of the fixed 120 s cap, abort
  works mid-stream, and a proxy/model that cannot stream transparently
  falls back to a plain `generateContent` reply.
- **Gemini generation controls in Settings**: a Temperature field
  (empty = 0.7 for chat, 0.2 automatically inside agent loops - same
  measured rationale as the Ollama default) and a Thinking selector
  (Model default / Off / Low / High). Thinking maps onto
  `thinkingConfig` per model family - `thinkingLevel` on Gemini 3.x,
  `thinkingBudget` on the 2.5 line - and is omitted on models that do
  not support it.
- **Cached-token display**: when `usageMetadata` reports an implicit
  context-cache hit, the token readout shows `cached N` alongside
  in/out counts.

### Changed

- Gemini requests now carry the app/agent instructions in
  `systemInstruction` instead of appended to the user turn, and
  `maxOutputTokens` follows each model's API-reported
  `outputTokenLimit` (fallback 32,768; capped at 65,536) instead of a
  fixed 8,192 - long WRITE_FILE blocks are far less likely to truncate.
- Rate-limit and overload responses (HTTP 429/503) now wait out the
  server's `RetryInfo.retryDelay`/`Retry-After` (capped at 30 s) and
  retry up to twice, with a "Rate limited - retrying…" status in the
  loading line; waits honor Cancel. Proxies that reject the new
  `systemInstruction`/`thinkingConfig` fields get one retry without
  them.

- The send button now becomes a Stop button while a reply or agent run
  is in progress (the only previous stop control, a small ✕ next to
  "Generating response", was easy to miss mid-run and drifted sideways
  as the "..." animation changed width). Pressing it aborts the request
  and rejects any open approval dialogs, as before; the drifting
  inline ✕ is removed.
- Agent run cards now stay expanded only while the run is in progress:
  the live card grows visibly step by step, then folds itself once the
  run finishes (or a chat is reloaded - older runs start folded). A
  manual click still expands/collapses any card at any time, including
  mid-run.
- The explorer file tree now sorts folders before files (previously raw
  filesystem order mixed them), matching VS Code's default view -
  directories first, each group in case-insensitive natural order.
- Agent run cards now appear as soon as the model reply arrives and
  grow live while the step executes, instead of only showing up after
  every read, approval, write and command of the step finished. Shell
  commands list a pending "Running" action that flips to its final
  ok/failed/rejected state when the command ends, so a long test or
  build no longer leaves the chat looking idle. History writes are
  debounced during the run so the live updates do not thrash the
  conversation file.

### Fixed

- The file-edit and command approval dialogs gained a "■ Stop" button
  that aborts the whole run. Their fullscreen overlay swallowed clicks
  on the chat's Stop button, so the intended "cancel rejects open
  approvals" path existed in code but was unreachable while a dialog
  was open.
- Live Agent run updates now apply past the first action. The step
  patcher matched its message by object identity, but the first patch
  replaced that object with a copy - every later update (further
  actions, the final display text with command notes) silently missed.
  A step that wrote several files showed only the first action row and
  kept the raw `// WRITE_FILE:` text instead of the readable notes.
- Streaming no longer turns off after the model list is fetched. The
  live API omits `streamGenerateContent` from
  `supportedGenerationMethods` on every current model, so once the list
  populated the capability cache all models were judged non-streaming
  and requests silently fell back to plain `generateContent`. Any model
  that supports `generateContent` is now treated as stream-capable -
  an actual stream failure still falls back once.
- Quoted command syntax inside prose no longer executes. A summary or
  changelog excerpt mentioning `` `// RUN_COMMAND: start` `` opened a
  real command-approval dialog because `//`-family command markers were
  matched anywhere in the text. Markers must now sit at the start of a
  line (or directly after a preceding command), inline-code spans are
  masked like fenced blocks, and JSON command blobs keep their existing
  placement freedom.
- The "code shown but not written" retry no longer fires on how-to
  questions. Asking "how is the portable exe created" matched the
  creation-intent regex (Japanese and English verbs like "create") and
  a correctly fenced
  `npm run package` example was flagged as a missed file write - the
  agent loop then burned whole turns re-asking for an answer the model
  was already giving. Questions phrased as method/documentation lookups
  no longer count as creation intent, and the nudge now fires at most
  once per agent run: a model that still shows a fenced snippet after
  being told is displaying it on purpose. The closing-summary turn no
  longer emits the nudge either (its continuation would never run).
- Failed turns no longer leak into model-bound history. A request that
  errored saved its "Error: ..." bubble as an assistant message, which
  was then re-sent to the API as a `model` role turn - polluting every
  later request with error text the AI never said (and occasionally
  feeding it stale Ollama/credential failures). Error bubbles, the
  rollback notice, and the unresolved-edit warning are now flagged as
  UI-only and filtered out before history is windowed, retried, or
  folded into the rolling summary; legacy chats get the same treatment
  via a content heuristic so already-polluted histories clean
  themselves up on the next send.
- Managed sessions no longer get stuck "signed in but not signed in."
  The Settings gate keyed on the saved user name while the lock check
  used the session key, so a leftover session key with no user name
  both suppressed the sign-in gate and hid the Sign Out button. Sign
  Out now appears whenever a session key exists, and the status shows
  "Signed in" when the user name is absent.
- Re-emitted EDIT_FILE diffs no longer false-alarm. Models sometimes
  repeat a SEARCH/REPLACE block whose result is already on disk (e.g.
  re-sending `speed: 4 -> 3` after it applied); the missing SEARCH text
  failed the edit, marked the run's edit state unresolved, and ended in
  a "the file may be unmodified" warning even though the requested
  change was in place. A SEARCH miss whose replacement appears exactly
  once is now reported as "already applied" - no write, no failure, the
  unresolved-edit flag clears.
- Truncated command names no longer pass silently as prose. A reply
  cut off mid-keyword ("// READ" for "// READ_FILE:", or the merged
  "READFILE") matched no command and was ignored by the invented-command
  scan (which requires "_" or "."), so the run ended while the model
  was still waiting for a command result. Lines whose name is a prefix
  or merged-underscore variant of a real command are now flagged like
  other invented commands - but only when the rest of the line is empty
  or a single token, so prose comments such as "// WRITE your code
  here" stay text.

## [1.7.2] - 2026-10-30

### Security

- Electron 44.9.3 → 44.10.0. The bundled Node.js moves from 24.22.0
  to 24.22.1, picking up the October 21 Node.js security release
  (dns.resolve* NUL-byte truncation, TLS hostname-verification
  bypasses, a Brotli decoder overflow, and related fixes) that had
  not yet landed in Electron at the time of 1.7.1. None of the
  disclosed issues are expected to be reachable through Teaspoon
  IDE's usage, but this release ships the upstream fix anyway.

## [1.7.1] - 2026-10-22

### Security

- Electron 44.7.0 → 44.9.3. Picks up upstream ANGLE, Chromium,
  PDFium, Skia and V8 backports plus a bundled Node.js bump to
  v24.22.0. The October 21 Node.js security release (v24.22.1)
  has not landed in any Electron release yet; the remaining CVEs
  will arrive with the next Electron patch.
- Resolved `npm audit` findings alongside routine dependency
  updates: react / react-dom 19.3.1, vite 8.3.5, dotenv 18.0.8,
  playwright-core 1.64.1.

## [1.7.0] - 2026-10-21

### Added

- Agent runs now render as a collapsible step card instead of scattered
  note lines. Every action the model caused - file reads, searches,
  writes, edits, shell commands, rejections - shows as a row with its
  outcome (exit code, match count, error), grouped per agent-loop step
  with that step's latency and token counts, plus the model's
  in-between narration. Step data is persisted with the conversation;
  chats from older versions keep the legacy inline notes.

### Fixed

- On Ollama, an empty reply accompanied by a thinking trace was always
  reported as a channel-routed (gpt-oss-style) incompatibility and never
  retried. Always-thinking models like gemma4 attach a thinking trace to
  every response, so a transient empty reply there - context exhaustion,
  a degenerate turn - surfaced the "model not supported" error instead
  of being retried. The incompatibility verdict is now limited to
  channel-routed models (gpt-oss); other models get the normal
  empty-reply retry. The closing-summary turn now shares the same retry
  as the agent loop instead of failing on the first empty reply.

## [1.6.0] - 2026-10-19

### Added

- New "Chat Font Size" setting (Appearance) that scales the whole chat
  panel - messages, input box, header badges, and the conversation-list
  rail - independently of the UI/editor font size. Empty keeps the
  previous 13px size.
- When a managed (organization) session expires, the sign-in gate now
  says the session expired and pre-fills the username instead of showing
  the bare form, and Settings shows the session's expiry time next to
  "Signed in as".
- Assistant replies now show the token counts reported by the provider
  (Gemini usageMetadata, Ollama prompt_eval_count/eval_count) next to
  the latency under each response. Counts are persisted with the chat
  history like the other per-message metadata.
- New theme: Silver Screen. A fully achromatic B&W-film palette on a
  mid-gray #555 screen - syntax separates by luminance and weight (ink
  keywords, chalk-white functions) instead of hue. The theme also adds
  scope-limited chrome: silent-film intertitle styling on chat bubbles
  (double-line frame, serif centered text, a speech-tail notch on each
  card), a projection vignette with faint grain over the editor, and a
  film sprocket-hole strip above the terminal. All of it is scoped to
  [data-theme='silver'] so no other theme is affected.

### Changed

- The Font Family field now offers an "Installed Fonts" picker listing
  the fonts on the machine (Chromium's Font Access API). It stays a
  free-text input, so a font name can always be typed manually on
  platforms where enumeration is unavailable or denied.
- The API key visibility toggle now reads Show/Hide instead of emoji
  glyphs (the "eye in speech bubble" sequence did not combine on
  Windows and read ambiguously).

### Fixed

- Saving a Gemini API key together with a newly enabled LLM proxy no
  longer reports the key as rejected: the proxy URL is now stored before
  the key is re-validated, so the check runs through the proxy. LiteLLM
  virtual keys that only work via the proxy were wrongly flagged because
  validation ran against the direct API before the proxy setting was
  persisted. Only actual auth rejections (400/401/403) flag the key now -
  a 404 from a proxy that lacks the models route, or a 429 rate limit,
  no longer does - and when a proxy is configured the message names the
  proxy as the rejecting side.

## [1.5.1] - 2026-10-18

### Fixed

- Agent-loop tool results (READ_FILE contents, command output) are now
  kept in the running history for the whole run instead of surviving
  only one step. A measured qwen3.5:4b run showed the model correctly
  reporting "I read them but can't see the contents" - earlier file
  contents had scrolled out of context, and the "unchanged" reply on
  re-reads told it to use data it no longer had, trapping it in an
  unrecoverable re-read loop.
- GREP / FIND_FILES arguments wrapped in quotes by the model
  (`// GREP: "member.*discount"`) no longer search for the quote
  characters literally - a measured qwen3.5:4b agent run spent seven
  turns re-quoting patterns and never found anything. A zero-match GREP
  result now also carries a hint to simplify the pattern or READ_FILE
  the expected file instead.

## [1.5.0] - 2026-10-17

### Added

- The Ollama "Thinking" setting now accepts effort levels (Low / Medium /
  High) in addition to On/Off, passed to `/api/chat` as a string `think`
  value for models that support levels (gpt-oss, qwen3, ...).
- New Ollama "Context Size" setting, passed to `/api/chat` as
  `options.num_ctx`. Empty keeps Ollama's default (4096); 8192+ is
  recommended for agent loops, where the system prompt + tool results +
  model reasoning can exceed the default and surface as an empty reply.
- New Ollama "Temperature" setting, passed as `options.temperature`.
- Agent-loop tool feedback now leads with a canonical verdict line
  (`[RESULT] OK/FAILED/NO TESTS RAN` with test counts), so weak models
  no longer have to interpret raw output to know whether a command
  worked - a failing test run can no longer be misread as "command not
  found", and a zero-test run is no longer reported as a pass.
- Each agent-loop continuation now opens with a `[STATE]` digest listing
  the files the model has already changed and read in the run - models
  that forgot their own writes or re-verified finished work get the
  facts back without relying on their memory.
- Re-reading an unchanged file returns "unchanged since your previous
  read" instead of the full content, saving a redundant prefill on every
  repeat READ_FILE.

### Changed

- Switching the Ollama model in Settings now resets Context Size to the
  Ollama default (empty = 4096), since a value tuned for one model is
  not necessarily right for another.
- Agent-loop calls (command turns, closing summaries, history
  compaction) now send `temperature: 0.2` to Ollama when no Temperature
  is configured - measured runs showed the model default (~1.0) causes
  language drift and hallucinated details. Plain chat keeps the model
  default when unset.

### Fixed

- `think` values incompatible with the selected Ollama model are now
  mapped before the request instead of sent verbatim. Ollama silently
  treats a level sent to a boolean-only model (qwen3.5) as "thinking on",
  so levels now degrade to the nearest boolean (low -> off, medium/high
  -> on); and `think: false` on always-reasoning models (gpt-oss and
  gemma4 - measured: gemma4 returns a zero-content turn when thinking is
  disabled) produced a reasoning-only turn that surfaced as an empty
  reply, so "off" is now sent as `low`, their effective minimum.
- An empty Ollama reply is now retried automatically up to twice inside
  the agent loop. When the model emitted reasoning but no reply text
  (gpt-oss-style commentary channel routing, which retries cannot fix),
  the error now says the model is unsupported instead of reporting a
  generic empty response.

## [1.4.0] - 2026-10-16

### Changed

- LLM provider layer rebuilt around a registry (`src/services/providers.ts`).
  Each provider declares its capabilities per model (streaming support,
  prompt variant, history window); the chat loop now asks the registry
  instead of branching on provider names.
- Gemini calls moved from the `@google/generative-ai` SDK to direct REST
  requests issued by the Electron main process through a new LLM relay.
  The API key is attached in the main process and never enters the
  renderer: `secrets-get` now refuses `*_api_key` credentials (write-only:
  set / existence-check via `secrets-has` / remove), and the proxy and
  managed endpoint URLs are stored in the secret store alongside the keys
  so the relay resolves destinations itself.
- The Settings API-key field no longer displays the saved key; it shows
  "saved" state and replaces the key only when a new one is typed in.
  If the stored key is rejected by the API (4xx), a warning now appears
  under the field so "saved but invalid" is distinguishable from
  "saved and working".
- The Gemini model dropdown now lists live models fetched from the API
  (`llm-list-models` through the same relay, works for both personal key
  and managed proxy sessions) with curated display names kept where they
  match; falls back to the built-in list when unreachable. The API has no
  deprecation flag, so models a full major version behind the newest
  listed are demoted to the bottom with a "(legacy)" marker instead of
  being hidden (custom ids still work).
- Organization (managed) usage is fetched in the main process
  (`managed-usage`), so the managed key also never enters the renderer.

### Removed

- The unused native function-calling path (`sendMessageWithTools` /
  `executeTool`) in the Gemini service, and the `@google/generative-ai`
  dependency itself. The model-agnostic text command protocol remains the
  only tool mechanism.

## [1.3.1] - 2026-10-15

### Changed

- Gemini model list updated to match the current API lineup: added
  Gemini 4 Argon (flagship) and Gemini 3 Pro (Preview); corrected the
  preview endpoint IDs (`gemini-3.1-pro-preview`,
  `gemini-3-flash-preview`, `gemini-3.5-live-translate-preview`,
  `gemini-3.1-flash-live-preview`, `gemini-3.1-flash-tts-preview`) and
  Gemini Omni Flash's real ID (`gemini-omni-1.1-flash`); removed
  entries that no longer exist or are superseded (Gemini 3.7 Flash,
  Gemini 3.5 Flash, Gemini 1.5 Flash/Pro). Older models can still be
  typed in via the Custom Model field.
- Dependency updates via Dependabot: React 18.3.1 -> 19.3.0 (with
  matching `@types/react` / `@types/react-dom`), @google/generative-ai
  0.24.1, dotenv 18.0.6, marked 18.1.0, TypeScript 7.0.2,
  @vitejs/plugin-react 6.1.2, concurrently 10, cross-env 10,
  @types/node 26, Electron 44.7, playwright-core 1.64.

### Fixed

- `npm audit` clean again: concurrently 10.0.6 pulls in shell-quote
  1.12.0, resolving the GHSA-pqg4-j6r4-53mv command-injection
  advisory.
- The model-not-found fallback now retries with `gemini-3.8-flash`
  instead of the removed `gemini-1.5-flash`.

## [1.3.0] - 2026-10-11

### Changed

- Chat bubbles are no longer hard-wired to `--accent` / `--bg-active`:
  new per-theme variables `--bubble-user`, `--on-bubble-user`,
  `--bubble-ai`, `--on-bubble-ai`, and `--bubble-*-border` style the
  user and assistant message bubbles. Five themes now use dedicated
  bubble colors chosen in the theme mocks instead of the accent:
  Muted Ocean (pale bubble-blue user `#8fa7b8`), Otegami (kraft
  envelope user `#d6c49c` + white envelope AI `#fdfbf7`), Soda Float
  (foam-white user `#ffffff` + soda-blue AI `#2e6d9e`), Chaya
  (dango-pink user `#f2b8c6`), and Rich Wine (cork user `#5c3d28`).
  All other themes keep the previous accent/bubble appearance.
- React updated from 18.2.0 to 18.3.1 (the final React 18 release,
  adding deprecation warnings that ease a future React 19 migration);
  `@types/react` / `@types/react-dom` bumped to the 18.3 line to
  match. No code changes required.

### Added

- `--window-size=WxH` command-line flag (e.g.
  `Teaspoon.exe --window-size=1372x734`) sets the window's content
  area to an exact size, for reproducible screenshots. Defaults to
  1400x900 as before.

### Fixed

- `npm run dev` could open a different application entirely: the
  Electron loader scanned ports 5173-5190 and loaded whatever
  answered first - when another project's dev server held 5173, that
  app opened instead of Teaspoon IDE. The loader now probes each
  candidate port over HTTP and only loads a page whose HTML is
  actually Teaspoon IDE, retrying for up to 60s (which also replaces
  `wait-on` and tolerates Vite shifting off its preferred 5273 after
  a collision).

## [1.2.0] - 2026-10-10

### Added

- CPU Threads field under Settings > LLM Provider (Ollama): caps the
  number of CPU threads Ollama may use for inference, so a local model
  no longer pins every core at 100% while generating and the PC stays
  responsive for other work. The field shows the machine's logical
  processor count (via `navigator.hardwareConcurrency`) as the upper
  bound; leaving it empty lets Ollama choose its own default (note:
  this default changed across Ollama versions - e.g. all cores on
  0.21.x vs n_threads=3 on 0.40.x - so the cap doubles as a guarantee
  independent of Ollama's shifting defaults).
  Applies on change - no Save needed, like the other Ollama settings.
- Thinking selector under Settings > LLM Provider (Ollama): forces
  reasoning on or off for models that support it (qwen3.5, gpt-oss,
  ...), or leaves the choice to the model with "Model default". Turning
  it off makes replies dramatically faster on slow hardware where a
  thinking trace otherwise dominates the response time.

### Changed

- `ollamaService` now talks to Ollama's native `/api/chat` endpoint
  instead of the OpenAI-compatible `/v1/chat/completions`. The OpenAI
  request schema has no way to carry `options` such as `num_thread`,
  so the thread cap above required the native endpoint. Streaming now
  parses Ollama's NDJSON chunks (`message.content`, `done` flag) rather
  than SSE `data:` lines; thinking-type models' `message.thinking` is
  ignored just as `delta.reasoning` was. Note: pointing the Ollama
  endpoint at a generic OpenAI-only server (e.g. LiteLLM) is no longer
  supported - the field is meant for a real Ollama instance.

## [1.1.2] - 2026-10-09

### Changed

- All `localStorage` writes in `configService.set()` now funnel through
  the single `writeStorage()` helper (which routes secrets to the OS
  keychain and everything else to `localStorage`), replacing a long
  if/else chain of individual `setItem` calls. `geminiService` no longer
  writes `gemini_model` directly; model fallbacks and restores go through
  `configService.set('GEMINI_MODEL', ...)`. This consolidates the code
  paths CodeQL flags under "clear text storage of sensitive information"
  to a single fallback line, so remaining alerts are recognizable as the
  intentional non-Electron fallback.
- `vite.config.ts` renamed to `vite.config.mts` so it is unambiguously ESM,
  ahead of Vite's planned `configLoader: 'native'` default (the previous
  `.ts` file relied on Vite's bundled loader injecting a `__dirname`
  shim). The `'@'` alias now uses `import.meta.url` instead. The rest of
  the project (Electron main/preload, `forge.config.js`) intentionally
  stays CommonJS, so `"type": "module"` was not added.

## [1.1.1] - 2026-10-08

### Security

- API keys are no longer stored as plain text in the renderer's
  `localStorage`. Both the personal Gemini key and the organization-managed
  session key are now encrypted with the OS keychain through Electron
  `safeStorage` and persisted in `userData/secrets.json`. The renderer
  reaches them through a synchronous IPC bridge (`secrets-get` /
  `secrets-set` / `secrets-remove`, restricted to the two known key
  names), so `configService` keeps its synchronous API. Keys saved by
  older versions are migrated automatically on first launch and the
  plaintext copy in `localStorage` is removed. On platforms without a
  keychain (e.g. headless Linux) values fall back to an unencrypted
  prefix, matching the previous exposure.
- Resolved all 49 `npm audit` findings (GitHub Dependabot alerts):
  - `simple-git` updated to v4 (fixes the critical
    `@simple-git/argv-parser` advisory); the v4 named-export API is now
    used in `ipcHandlers.js`.
  - `electron-builder` removed - it was an unused dev dependency.
  - Electron Forge upgraded to v8, closing the `tar`, `tmp`,
    `extract-zip`, `sprintf-js` and `@electron/get` chains.
  - Vite upgraded to v8 with `@vitejs/plugin-react` v5, closing the
    `esbuild` dev-server and `vite` advisories.
  - `monaco-editor` bumped to 0.57 with an `overrides` pin forcing its
    bundled `dompurify` to the patched 3.4.16; the direct `dompurify`
    dependency is now `^3.4.16`.

### Added

- `SECURITY.md` (private vulnerability reporting instructions) and a
  Dependabot configuration covering npm and GitHub Actions updates.

## [1.1.0] - 2026-10-08

### Security

- File-system and Git IPC handlers are now confined server-side (in the
  main process) to directories the user has implicitly authorized,
  instead of trusting renderer-supplied paths. The main process keeps a
  set of "allowed roots" that is populated only by paths carrying user
  consent - a folder chosen through the native picker, a folder passed on
  the command line or dropped on the executable, a folder the app just
  created or cloned into - plus an explicit `register-project-root` call
  the renderer makes when it opens a project without a dialog (recent
  list, drag-and-drop onto the window).
- `read-file`, `write-file`, `delete-file`, `search-files`,
  `find-files`, `watch-project`, `open-path`, `terminal-run`, and all
  `git-*` handlers now reject paths outside the allowed roots.
  `create-directory`, `read-directory`, and `git-clone` additionally
  accept a brand-new directory directly under an allowed root or the
  user's Documents folder, so the create-project flows still work.
- What this prevents: a malformed or injected AI command that slips past
  the renderer's project-root check (`resolveFilePath`) can no longer
  read or write arbitrary files - e.g. `WRITE_FILE` to a startup folder
  or `READ_FILE` on a private key now fails in the main process. Search
  and watch requests can no longer enumerate arbitrary directories by
  passing a fake `rootPath` (which `delete-file` previously trusted
  unchecked), and terminal/git operations are likewise pinned to opened
  project folders.
- Scope note: this is defense-in-depth, not a sandbox boundary - a fully
  compromised renderer could still call `register-project-root` itself.
  Renderer-side XSS remains mitigated by DOMPurify-sanitized markdown.

### Fixed

- A dangling `// WRITE_FILE:` / `// EDIT_FILE:` opener (e.g. a response
  cut off mid-block by a timeout) is now reported to the model even when
  other files in the same response were written successfully. Previously
  the malformed-block check only fired when no write parsed at all, so a
  truncated third file was silently dropped and the model could claim it
  had been written. The retry feedback also now includes the target path
  and the last lines the model managed to emit, so it can resume the file
  faithfully instead of rewriting it from memory and silently dropping
  not-yet-emitted functions.
- The model can no longer end a turn by deferring remaining work to a
  "next response" and asking the user to say "continue" - the deferral
  is detected and the agent loop continues automatically instead.
- Opening the app in a browser (`RUN_COMMAND` that opens a file) while a
  file edit or run failure is still unresolved now continues the agent
  loop so the outstanding work is fixed first, instead of leaving the
  user with an incomplete build and a surprise edit approval afterwards.
- The agent no longer launches the result (browser opener / app start)
  on its own initiative after creating files; the system prompt now
  requires an explicit user request to run, open, or preview something.
  Users may still be planning follow-up work, and opening a
  half-finished app was confusing.

## [1.0.0] - 2026-10-05

### Added

- Six new color themes, selectable under Settings > Appearance >
  Theme: Violet Fizz (`fizz`, dark), Otegami (`otegami`, light washi
  paper with vermilion accents), Soda Float (`float`, light sky-blue
  soda), Modern Syntax eXtensible (`msx`, dark saturated blue screen
  with white text and bright palette colors), Chaya (`chaya`, dark
  tea-field green), and Coquette (`coquette`, light blush pink). Each
  ships with a matching Monaco editor theme; Otegami, Soda Float, and
  Coquette report as light themes to the OS chrome.
- The application menu, the right-click context menu, and native
  dialogs (folder picker, HTML/PDF export save dialogs) now follow the
  UI language instead of always being English. The selected language
  lives in the renderer's localStorage, which the main process cannot
  read, so the renderer pushes it over a new `set-language` IPC; the
  main process keeps its own copy of the `lang/<code>.json` dictionary
  and rebuilds the menu whenever the language changes. Menus appear in
  English for the brief window before the renderer reports the saved
  language at startup.
- Settings dialog sections are now grouped into collapsible panels
  (Appearance, AI Context, LLM Provider, LLM Proxy, History), so the
  growing list of options no longer scrolls as one flat page. The
  Gemini API key and model selection live under LLM Provider, and the
  LiteLLM proxy and organization sign-in under LLM Proxy. Collapsed
  state is remembered across restarts; LLM Proxy and History start
  collapsed.

### Fixed

- Clear API Key in Settings now asks for a second click (Confirm /
  Cancel), matching the existing two-step confirm on Clear All Chat
  History. It also no longer wipes the model selection, custom model
  name, and proxy URL along with the key - those are user preferences
  the owner can change back, so only the secret is removed.
- Filled out `lang/ja.json` (~90 keys) and routed the remaining
  hardcoded English through `t()`, so a Japanese UI no longer shows
  English in: the File/Edit/View/Window/Help menus and their items
  (Cut/Copy/Paste, zoom, fullscreen, ...), IPC error strings (invalid
  remote/branch/config names, "process not found", "path outside the
  project root", ...), Gemini/Ollama/organization sign-in error
  messages, the Settings model dropdown labels and proxy example line,
  the terminal "Stop" button, the rollback notice, the "Current model"
  tooltip, the user/assistant role labels on chat messages, the
  path-rejection reasons shown in chat notes, and the About dialog's
  "Version" label.

## [0.9.1] - 2026-10-04

### Added

- `// CLOSE_PROJECT` command: the AI can now close the open project
  when asked (e.g. "close the project"), routing through the same
  cleanup as File > Close Project. Reversible and non-destructive,
  so it runs without an approval dialog; commands emitted after it
  in the same reply fail cleanly. Previously the model had no way to
  close a project and would reply as if it had.
- New Project now warns when the chosen target folder already exists
  and is not empty. Because directory creation is recursive, such a
  folder was previously adopted silently as the project - mixing new
  files into an existing directory and binding the conversation to a
  path another project already used. The dialog now shows the item
  count and requires a second "Open Anyway" click to adopt it;
  changing the name or parent resets the warning.

### Changed

- The command parser moved from Chat.tsx to services/commandParser.ts so
  it runs under plain node; `npm run test:parser` exercises it against
  every malformed model output seen in the wild (URL truncation, glued
  commands, JSON blobs, bare commands, fenced examples, CJK prose).

### Fixed

- Commands typed without the "//" prefix ("WRITE_FILE: x.md" as a bare
  line) were previously invisible to the parser - nothing ran and no
  retry fired. Bare WRITE_FILE/EDIT_FILE headings (body to the next END
  terminator or end of reply) and bare single-line commands now execute;
  the colon after the keyword is required so prose doesn't match. The
  prompt now notes that the "//" prefix is required.
- Weak models sometimes emit commands as JSON blobs
  ([{"command": "WRITE_FILE", ...}]) instead of the // syntax; they used to
  sit in the reply as inert text. Objects that JSON.parse cleanly are now
  executed like real commands (common field names - path/file/cmd/target/
  content - are mapped), while blobs inside markdown fences or malformed
  JSON stay inert. The system prompt now also states that JSON is not a
  valid command format.
- `// RUN_COMMAND: start https://...` (open a URL in the browser) always
  failed: the command argument was cut at the `//` inside the URL, so
  only `start https:` survived - the approval dialog showed that
  truncated prefix and the open attempt then failed. Command arguments
  now end only before whitespace + `//` or a `//` command keyword,
  keeping URLs and UNC paths intact; `start`/`open`/`xdg-open` targets
  given as a markdown link (`[label](url)`) now resolve to the real URL.
- File commands whose path ran into the reply's next sentence with no
  separator ("// READ_FILE: .../Spec.md<glued prose> ...") tried to open
  the whole line as a filename and failed with ENOENT; the argument is
  now cut at the ".ext" boundary when non-ASCII prose is glued on
  (real CJK directory names are kept).
- Command syntax shown for documentation now stays inert. Examples the
  model wrote inside markdown code fences used to execute like real
  commands - asking "what commands can you use" made
  READ_FILE/WRITE_FILE run on template paths and even closed the open
  project via a CLOSE_PROJECT example. Lines inside ``` fences are now
  left as visible text, and the prompt tells the model to fence
  examples. Template-looking "<file_path>" args are deliberately treated
  as real attempts, so they reach the create-project prompt or a
  visible error instead of being silently ignored.
- Closing a project no longer disrupts the chat. Both the new
  CLOSE_PROJECT command and File > Close Project previously remounted
  the Chat panel: an in-flight agent loop was orphaned (its final
  reply was lost), the visible conversation was replaced by an older
  project-less one, and a leftover project-bound conversation could
  reopen its project when picked from the rail. The project now closes
  around the running chat, the editor releases the open file via the
  shared project-opened event, and the current conversation stays
  visible.
- A conversation keeps its project binding when the project closes
  mid-chat (previously the next save rebound it to "no project"), so
  reopening the project restores that conversation instead of
  starting empty. Chats continued with no project open still mark
  themselves as the conversation to show in that state.
- Reloading the app with a project open could show the wrong
  conversation: Chat's mount-time load ran before the Explorer's async
  project restore finished, saw "no project", and loaded the last
  project-less chat instead of the project's one. It now waits for the
  restore when a last-project path is configured. A stale
  "last project-less conversation" pointer is also cleared once its
  conversation gets bound to a project, so it can no longer hijack the
  startup load.
- Markdown tables in assistant chat messages could overflow the message
  bubble and trigger a horizontal scrollbar in the chat pane. Tables now
  always fit the bubble width (cell text, including long file paths,
  wraps as needed), and the message list no longer scrolls horizontally.
- Command result notes (Read file, Wrote file, Listed files, ...)
  showed the absolute path; they now show the project-relative path,
  so the OS user name no longer appears in chat history or gets echoed
  back to cloud providers.
- The chat header could push its action buttons (Rollback, Clear,
  focus toggle, Settings) off the right edge on narrow panes whenever
  the title side grew - a long model name, the budget badge, or the
  Rollback button appearing. The title/badges now shrink with an
  ellipsis while the buttons stay fully visible.

## [0.9.0] - 2026-10-03

### Added

- Chat focus mode: a toggle button in the chat header (or View > Toggle
  Chat Focus, Ctrl+Shift+B) hides the sidebar, editor, and terminal so
  the chat fills the window. The panes stay mounted and their widths are
  remembered; menu actions that need them (Open Project, Quick Open,
  Terminal, exports, ...) bring them back automatically. The mode is
  remembered across restarts.
- Conversation list in chat focus: a rail beside the chat shows all
  saved conversations with title, project badge, and timestamp, like
  hosted chat apps. Entries load in place (opening the bound project,
  or clearing it for project-less chats), can be deleted, and
  "+ New chat" starts a fresh conversation.
- Project-less conversations are persisted too: chats started with no
  folder open are saved and the last one is restored on the next run.
- Create-project prompt: when the AI wants to write a file while no
  project is open, a dialog offers to create a project folder (default
  parent: Documents) instead of rejecting the write. The new folder
  opens in place without remounting the chat, so the pending operation
  continues to the normal approval step. Offered at most once per user
  turn.
- Long-conversation compaction: chats longer than the recent window
  (20 messages) send older turns as a rolling summary instead of the
  full transcript, keeping requests within small-model context limits.
  The extra summarization call can be disabled in Settings > AI
  Context to keep request counts identical to before.
- New theme **Rich Wine** (`wine`): a bar-lit wine palette - red-tinted
  near-black surfaces, silvery text and type (the cocktail spoon),
  copper-orange keywords, amber/champagne strings and numbers, and
  mauve functions, so no code color reads as an error.
- Adversarial E2E suite (e2e/run.mjs, "npm run test:e2e"): launches
  the real app under Playwright's Electron support with a private
  --user-data-dir and stubs the Gemini endpoint via page.route(), so
  scripted model output exercises the command parser, file-access
  guards, approval dialogs, conversation storage, and markdown
  sanitization deterministically - no API key or network needed.

### Changed

- Assistant chat messages now render as Markdown (headings, lists,
  tables, code blocks) using the same marked + DOMPurify pipeline as
  the editor's .md preview. User messages and the streaming bubble
  stay plain text.
- Chat history moved from localStorage to JSON files under
  userData/chat-history (one file per conversation plus an index),
  with atomic writes and an automatic one-time migration - the ~5MB
  quota no longer caps growth, rawContent blobs (raw model output incl.
  file bodies) are trimmed from older messages before saving, and
  exhausted saves can no longer be silently dropped.

### Fixed

- Security: file commands are now rejected unless they resolve inside
  an open project. With no project open, absolute paths used to pass
  through, so a bare "// READ_FILE: C:/..." could silently read any
  file on disk and send its contents to the model; ".." segments were
  not normalized, so "../../x" escaped the project root as a string
  that only looked root-relative; and reads/lists fell back to the
  raw command argument on resolution failure, which let a rejected
  relative path read relative to the app's working directory.
- File commands emitted with markdown ":::" fences
  (:::WRITE_FILE: path ... :::) are now parsed as commands instead of
  shown as raw text - gemini-lite-class models emit that dialect
  reliably, so writes and the create-project prompt previously never
  fired.
- The current user message is no longer sent twice per request (once
  in the history array, once as the prompt).
- The model can no longer mistake a truncated history for the start
  of the conversation: when earlier turns are dropped by the
  recent-message window, the prompt discloses it (or attributes them
  to the summary), so questions like "answer my first question" get
  an honest answer instead of the first visible turn.
- The app-context prompt now describes the app accurately - chat
  focus, supported platforms (Windows/macOS/Linux), the built-in
  providers (Gemini API / Ollama / LiteLLM proxy), and the text-tab
  sidebar - so the model no longer invents UI elements, platforms, or
  providers; a UI-state note covers "I can't see the sidebar" while
  chat focus is on.
- The no-project prompt now matches actual behavior: WRITE_FILE and
  EDIT_FILE trigger the create-project dialog rather than failing,
  bare "create a project" requests are sent there directly via a
  starter file, the manual path (File > New Project... / the
  Explorer's New Project button) is named as the fallback, and the
  model is told not to repeat the "no project is open" note in every
  reply.

## [0.8.0] - 2026-10-03

### Fixed

- Command failures are no longer fed back to the model as bare exit
  codes: RUN_COMMAND results now carry the output tail and an
  interpretation hint that distinguishes test-runner failures,
  command-not-found errors, and other non-zero exits. The system prompt
  tells the model that a non-zero exit is a result to read, not proof of
  a broken environment, and after three consecutive failed commands the
  feedback tells it to stop probing alternate interpreters/PATHs - the
  model previously burned ~30 steps hunting for Python installs after
  misreading a failing test as an environment problem.
- Tests that were already failing before the agent's first edit are now
  reported as pre-existing failures rather than regressions, and the
  prompt tells the model to say so and finish instead of trying to fix
  unrelated failures.
- A failed WRITE_FILE/EDIT_FILE can no longer be silently abandoned: it
  stays flagged as unresolved until a later write/edit succeeds (a
  passing test run no longer clears the flag), every continuation
  message reminds the model that the target file is still unchanged on
  disk, and the end-of-turn nudge names the failed operation and the
  last failing command's output. If the model declares completion anyway
  without ever applying the change, a warning is appended telling the
  user the reported changes may not exist on disk - previously a failed
  edit followed by a passing narrow test could produce a confident but
  false "refactoring complete" report.
- Terminal panel: finished command blocks now auto-collapse to a
  one-line status row (icon, command, exit code) while the running
  process stays expanded, so earlier failed commands no longer dominate
  the view after a task ultimately succeeds. Completed headers are
  clickable to expand/collapse their output; Clear still removes all
  finished blocks.
- The terminal input placeholder no longer shows `npm install`, which
  looked like an already-entered or suggested command - it now reads
  "Type a command...".
- Open Project dialog: the action row (Select Folder / Clone Repository
  / New Project / Cancel) now wraps instead of overflowing the
  fixed-width dialog and overlapping the content below, which happened
  whenever the combined button width exceeded the dialog - depending on
  UI language and font metrics.

## [0.7.0] - 2026-10-01

### Changed

- The "Quiet Light" theme is renamed "Organic Light" - the palette is
  a muted warm-paper variant of our own rather than a port of VS Code's
  Quiet Light, so it gets its own name. The stored setting value stays
  `quiet`, so existing selections keep working.

### Added

- Four new themes (Settings > Theme): **Muted Ocean** (deep-sea blue,
  Night Owl-inspired but with reduced text luminance), **Ancient
  Console** (eye-friendly green-phosphor CRT homage with the editor pane
  as the brightest surface), **Walnut** (dark wood with cool silvery
  "new nail" text), and **Heritage** (pale woodgrain with reddish-black
  groove text, echoing beige-box PCs). Each theme ships with a matching
  Monaco editor palette; the internal ids are `ocean`, `console`,
  `walnut`, and `heritage`.
- Post-edit test verification is now part of the agent's standard
  procedure: when the project has a test suite (a `tests/` directory,
  `test_*.py` files, a `test` script in package.json, etc.), the prompt
  requires running it via RUN_COMMAND after edits and fixing regressions
  before the final answer. It also reminds the model to keep public
  signatures and semantics intact when the user asks for
  behavior-preserving changes.

### Fixed

- White text on `--accent` backgrounds is no longer hardcoded: a new
  `--on-accent` variable sets the label color per theme, so themes with
  light accents (Muted Ocean's gold, Ancient Console's green, Walnut's
  brass) now render near-black ink text on user chat bubbles, send and
  submit buttons, and dialogs - previously white on gold was barely
  readable.
- `EDIT_FILE` parsing is far more tolerant of small-model output:
  delimiter runs of the wrong length (`<<<`/`>>>>` instead of seven),
  missing `SEARCH`/`REPLACE` words, and diff blocks wrapped in markdown
  fences are all accepted instead of rejected. An `EDIT_FILE` opener that
  was never closed with `// END_EDIT_FILE` is now salvaged when the body
  already ends with a complete `>>>>>>> REPLACE` delimiter - previously
  the block was dropped and the model burned a step re-emitting it.
- `WRITE_FILE` bodies that contain SEARCH/REPLACE diff markers are
  rejected before touching the disk (the markers would be written
  literally, producing a broken file). The model is told to re-emit the
  raw file content instead.
- Repeated edit failures now escalate: the error feedback includes a
  complete minimal `EDIT_FILE` example, and after two consecutive
  failures the model is told to stop retrying diff syntax and emit a
  `WRITE_FILE` with the full file content instead.
- The agent loop no longer lets a turn end on an unresolved failure: if
  the model gives its final answer while an earlier command or edit in
  the same session failed (e.g. tests still red), it gets one explicit
  nudge to either fix the failure or state why it is unrelated.
- The continuation prompt now reports the remaining step budget
  (`Step N of 6`) and tells the model to reply with a plain final answer
  once the work is done - small models kept re-verifying finished work
  until the step budget ran out.

## [0.6.0] - 2026-09-29

### Changed

- Renamed the project from **Forger** to **Teaspoon IDE** (package and
  repository `forger-ide` → `teaspoon-ide`) to avoid confusion with the many
  similarly named Forge/Forger projects. The name reflects the design goal:
  getting real work done on a teaspoon of tokens.

### Added

- Explorer file watching: the main process watches the open project
  folder (`fs.watch` recursive on Windows/macOS, per-directory watchers
  elsewhere) and the Explorer tree reloads automatically when files or
  folders are added, deleted, or renamed outside the app - external
  editors, Windows Explorer, terminal commands, `git checkout`, etc.
  Events are debounced, expanded folders stay expanded, and changes
  inside ignored directories (`node_modules`, `.git`, `dist`, ...) are
  not reported, matching the project-search ignore policy. The Git
  panel refreshes its status on the same signal, so external git
  operations are reflected without a manual refresh. A refresh button
  (⟳) in the Explorer header triggers a manual reload as well.

## [0.5.0] - 2026-09-26

### Added

- **Organization (managed) mode** for centrally managed deployments: enabling
  "Require organization sign-in" in Settings locks the app behind a sign-in
  gate until the user authenticates against the organization server. The
  server issues a per-user virtual API key that talks to an LLM proxy
  (e.g. LiteLLM), so real provider keys never leave the server. "Continue
  without an organization" switches back to local/personal use at any time.
- Organization-controlled model selection: the sign-in response carries the
  list of models the issued key may use; the Organization section shows a
  restricted model dropdown and the personal Model Selection is locked while
  a managed session is active.
- Budget indicator in the chat header: the remaining allotted budget is shown
  as a percentage (e.g. `99.9%`) - never a currency amount - next to the
  model badge while signed in to an organization. It warns below 20% and
  turns red at 0%, refreshes after each response and every 60 seconds, and
  its tooltip shows the reset date.
- Managed-mode error messages: a spent personal budget, an exhausted
  organization-wide provider quota, a rate limit, and a model that is not
  permitted by the organization each produce a clear localized message
  instead of raw proxy/provider errors.

### Changed

- In managed mode the provider/model fallback is disabled: the organization
  controls the model list and the fallback no longer rewrites the personal
  model setting.

### Fixed

- Clearing the API key in Settings now notifies the chat immediately, so the
  configured/unconfigured state updates without a restart.

## [0.4.0] - 2026-09-26

### Added

- Open the current project's root folder in the OS file manager from the
  Explorer header (↗) or File > Open Project Folder. Uses Electron's
  shell integration, so no per-OS or per-distro command is needed.
- Git setup dialogs: clone a repository from the Open Project dialog or
  into an empty open project folder, add or update remotes, create the
  initial commit, push a branch with upstream tracking, and configure
  `user.name` / `user.email` globally or for the current repository. The
  toolbar Push action also configures upstream automatically when the
  target remote is unambiguous.

### Fixed

- Terminal output and chat messages now stay pinned to the bottom while the
  user is already there. Scrolling up pauses auto-follow (so history can be
  read without being yanked down); sending a message or opening the panel
  resumes it. Terminal's default height was raised, its scroll body can
  shrink correctly, and its header/input rows no longer collapse when space
  is tight. The editor is also explicitly relaid out when the terminal is
  shown or resized, and editor overflow is clipped at the pane boundary,
  fixing the first-show header clipping that previously needed a manual
  pane resize.
- Browser-open RUN_COMMAND approval no longer shows or runs prose glued to
  the target by small models (for example
  `xdg-open start index.html[result message]`); recognizable opener
  commands are normalized to the host opener plus URL/file target, while
  unrelated shell commands are left unchanged.

## [0.3.2] - 2026-09-25

### Added

- Chat history controls: clear the current project's conversation from the
  Chat header, or delete saved conversations for every project from
  Settings. Both destructive actions require confirmation; clearing all
  histories also immediately resets the open Chat panel.

### Fixed

- Clearing all chat history no longer uses Electron's synchronous native
  confirmation dialog, which left Settings controls unresponsive after it
  closed. Destructive chat clears now use inline Confirm/Cancel controls.
- Editor undo/redo (Edit menu and Ctrl+Z/Ctrl+Shift+Z) did nothing: when
  the menu opened the editor lost text focus, so the handler fell back to
  the native (DOM) undo, which cannot reach Monaco's undo stack. The
  handler now calls `model.undo()/redo()` on the open file's model unless
  focus is in another editable element.
- AI file writes that wrapped the whole file in a markdown code fence
  ("```md ... ```") are unwrapped before writing - the fence was being
  saved literally, breaking markdown preview.
- WRITE_FILE blocks where a small model used the closing "```" of a
  wrapped body as the terminator (instead of "// END_WRITE_FILE") are now
  salvaged instead of looping on "incomplete block" retries.
- File-path arguments like "README.md (assuming you meant ...)" - prose
  parentheses appended by small models - are cleaned before use, so they
  no longer produce ENOENT reads of garbage filenames.
- Command-like lines inside WRITE_FILE/EDIT_FILE bodies (e.g. a README's
  own "// RUN_COMMAND:" example) are file content, not commands - they no
  longer execute or trip the malformed/unknown-command checks.
- The "code shown but not written" retry now fires for any response that
  contains a code fence (previously only when the whole reply was one
  fence) - models dodged the check by adding prose around the snippet.
- Explorer empty state: the Recent Projects list items inherited the
  accent-background button style, making them unreadable (dark text on
  teal, worst in Quiet Light). The rule now targets only the direct
  Open/New Project buttons.

### Changed

- Each open file now gets its own Monaco model (`path` + `keepCurrentModel`),
  so undo history and cursor position survive markdown preview toggles
  and file switches instead of being reset.
- Privacy: the LLM no longer sees absolute paths. Project context
  (file tree, selected/full-file contents) and command feedback
  (READ_FILE/LIST_FILES/WRITE_FILE/EDIT_FILE results, RUN_COMMAND output)
  use project-relative paths - previously `C:\Users\<name>\...` leaked
  the OS user name to cloud providers.
- The system prompt now names the host OS's browser opener directly
  (`// RUN_COMMAND: xdg-open <target>` on Linux, `start`/`open`
  elsewhere) instead of showing a three-OS table - small models were
  listing the manual steps for every OS instead of emitting the command.

## [0.3.1] - 2026-09-25

### Added

- Right-click context menu (undo/redo/cut/copy/paste/select-all in
  editable fields, copy/select-all on selected text) - Electron ships no
  built-in one, so chat text could not be copied on Linux/Windows.
- README: `git clone` and Node.js v22 install via `n`/`nvm` documented in
  Getting Started (English and Japanese).

### Fixed

- Settings: the Save/Clear buttons only apply to Gemini settings and are
  now hidden when the provider is Ollama - everything Ollama-side applies
  on change, so they blocked saving for no reason.
- "Clear API Key" no longer wipes unrelated settings (theme, provider,
  Ollama endpoint/model) - it deleted the entire in-memory config.
- `// END_READ_FILE`-style invented terminators no longer trigger the
  "unknown command" retry; only invented openers do.
- Two more small-model misfires now trigger a corrective retry instead of
  ending the turn: a file-creation request answered with only a markdown
  code fence (never written to disk), and the model parroting the app's
  own "Command execution results:" wrapper as its reply.

## [0.3.0] - 2026-09-24

### Added

- Cross-platform "open in browser": the agent prompt now documents the
  per-OS opener (`start` / `open` / `xdg-open`), and `RUN_COMMAND`
  intercepts all three plus `cmd /c start`, routing them through Electron's
  `shell.openPath` / `shell.openExternal` on every platform.
- Application icon (`assets/icon.ico` multi-size, `assets/icon.png`,
  transparent background): applied to the packaged exe, the Squirrel
  installer (`setupIcon`), the Add/Remove Programs entry (`iconUrl`), the
  Linux window/deb icon, and the About dialog.
- "Quiet Light" theme: a muted warm-paper light theme for users who find
  pure white backgrounds glaring. Covers the full UI (CSS variables),
  Monaco (`forger-quiet` editor theme), and the terminal, selectable via
  Settings > Theme.

### Changed

- About dialog: the tagline is now the brand slogan "Standalone,
  Privacy-First AI IDE", the app icon is shown, and the app name uses the
  brand gold (`#f1af10`; darker amber on light themes).
- Agent prompt: explicitly requires emitting `// WRITE_FILE:` when asked
  to create a file (never a bare markdown code fence), using the exact
  file name the user asked for (no renames, extension changes, or
  subdirectory moves), the correct block terminator, and only
  opening/running files that already exist. Fixes small local models (e.g. qwen2.5-coder:1.5b) rewriting
  "index.html" into "routes/TestIndex.tsx" and opening files before
  creating them.
- Small Ollama models (<3B params, detected from the model tag) now use a
  compact system prompt (command protocol only, no app-context text) and
  only the last 8 history turns - long prompts and polluted history
  degrade instruction-following at that size.
- When no project is open, the model is told that file-operation and
  shell commands are unavailable and to ask the user to open a project
  first (both Ollama and Gemini), instead of receiving commands that all
  fail and hallucinating fake files and results on retry.

### Fixed

- A successful "open in browser" (`start`/`open`/`xdg-open`) no longer
  continues the agent loop: it produces no terminal output, and feeding
  "(no output)" back made small models read it as a failure - retrying,
  guessing the wrong OS, and fabricating results. The turn now ends with
  a success note and closing summary. The host OS is also stated in the
  system prompt so models stop emitting Linux commands on Windows.
- Invented commands (e.g. "// CREATE_INDEX.HTML") are detected and
  reported back to the model with the list of valid commands so it can
  retry, instead of being shown as raw text that ends the turn.
- `start`/`open`/`xdg-open` no longer chokes on trailing prose: the
  prompt example itself showed "(or start http://localhost:3000)" inside
  the command, which small models copy verbatim. The example was fixed
  and unquoted trailing parenthetical text is stripped from the target.
- Writes into a subdirectory the user never asked for are rejected before
  touching the disk: when the request names a bare file (e.g.
  "index.html") but the model targets "views/index.html", the write is
  refused and the model is told to emit it at the project root instead.
- Malformed file-command blocks are handled more gracefully: commands
  without a colon (`// READ_FILE file.js`) and blocks closed with another
  language's comment marker (`# END_WRITE_FILE`) now parse correctly; a
  `// WRITE_FILE` / `// EDIT_FILE` opener that still cannot be parsed is
  reported back to the model (naming the correct terminator) so it can
  re-emit a complete block, and the chat shows a retry note instead of
  raw command text.

## [0.2.0] - 2026-09-23

### Fixed

- `RUN_COMMAND start <target>` (open in browser) now launches the app
  reliably: `start` inside a transient ConPTY `cmd` could exit before the
  browser appeared. File/URL targets are opened via Electron's
  `shell.openPath` / `shell.openExternal` instead, confined to the project
  root for files.
- Small local models no longer imitate "▶️ Ran: ..." execution notes: chat
  history sent to the model now uses the raw response, so display notes
  (including notes saved in older chats) can no longer leak into the context
  and be parroted back as fake results.
- Switching provider/model in Settings mid-generation no longer retargets
  the in-flight request: the provider and model are pinned when Send is
  pressed, so every agent-loop step (and the model label) of one turn always
  uses the model that was selected at send time.

### Added

- Response time display: each assistant message now shows the LLM call's
  round-trip time (e.g. `(6.1s)`). In multi-step agent runs each turn shows
  its own turnaround, which makes comparing local model speeds easy.
- Streaming responses for the Ollama provider: replies appear token-by-token
  like AnythingLLM/Ollama CLI, so slow local models feel alive instead of
  sitting on "Generating response..." for a minute. Cancelling now actually
  aborts the in-flight HTTP request. (Gemini path unchanged.)
- Per-message model label: assistant messages show the model that produced
  them (e.g. `assistant (ollama:qwen3.5:4b)`), so switching models mid-chat
  stays verifiable.

## [0.1.1] - 2026-09-23

### Fixed

- AI agent now knows how to open files/URLs in the user's browser: the system
  prompt explains that `// RUN_COMMAND: start <target>` opens the default
  browser on Windows. Previously, small local models (e.g. `gemma4:e4b`) did not
  emit a command when asked to "open it in my browser".

## [0.1.0] - 2026-09-22

Initial public release.

### Added

- Standalone Electron AI editor: file explorer, Monaco editor, Git, real TTY
  terminal, and AI chat in a single window
- Agent loop with approval dialogs: WRITE_FILE / EDIT_FILE (diff edits) /
  READ_FILE / LIST_FILES / GREP / FIND_FILES / RUN_COMMAND
- Checkpoint & rollback for AI-touched files
- Gemini API (BYOK) and Ollama (fully offline) providers; LiteLLM proxy support
- File-tree-only context mode for token efficiency
- English/Japanese UI via `lang/<code>.json` localization
- Windows packaging (portable exe / Squirrel installer)
