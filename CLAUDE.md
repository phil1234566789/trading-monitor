# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A personal Forex trading dashboard for Philip. Vue 3 SPA (deployed to GitHub Pages) +
Supabase (Postgres + Edge Functions) backend. Live price charts (GBPUSD/EURUSD via cTrader Open
API) with order-block/liquidity/trade-setup detection, a cron-driven alert watcher that posts to
Telegram, and a trade journal ("Protokoll"). BTC-USDT/OKX support was removed entirely (frontend
chart branch, `poi-watcher`'s OKX fetch, the `okx-market` MCP server) — existing BTC rows in
`ob_zones`/`trade_positions`/etc. are untouched, just no longer written to or read from by live
code.

`PLAN-notifications.md` is a running dev log/plan doc with historical context on major features
and decisions — check it for the "why" behind non-obvious design choices before assuming
something is a bug. `git log -p -- CLAUDE.md` recovers the fuller history/dates/quotes behind any
rule below if needed.

## Commands

- `npm run dev` — Vite dev server
- `npm run build` — production build (GitHub Pages, base path `/trading-monitor/`)
- `npm run test` — run all tests once (Vitest)
- `npm run test:watch` — Vitest watch mode
- `npx vitest run test/<file>.test.js` — run a single test file
- `npm run typecheck` — `tsc` — **only checks the files listed in `tsconfig.json`'s `include`**
  (`src/pivotMarkers.ts`, `src/chartTechnik/marketStructureAnalysis.ts`, `src/chartTechnik/index.ts`,
  `src/marketStructureRendering.ts`, `test/tdd_mit_claude/ranges/tdd_mit_claude.ts`). Nothing else in the repo (not `.vue`, not
  `.js`, not `supabase/functions/**`) is type-checked by this command.

CI (`.github/workflows/ci.yml`: typecheck, test, build) runs on every branch push and PR, and
`deploy.yml` runs it before deploying. Push to `main` only once CI is green on your branch.
Handbuch-Commits im `trading`-Repo, die nur von Philip entschiedene Regeln festhalten, gehen ohne Rückfrage auf dessen
`main`, auch wenn darunter weitere reine Doku-Commits liegen; Philip wird nach Git-Mechanik nicht gefragt.
Grün getestete Code-Änderungen gehen ohne Rückfrage auf `main`. Mess- und Füll-Schreibläufe (z. B. `dobTradeSetupsFill.mjs`)
startet die Session nach grünem CI selbst, sagt sie vorher in einer Zeile an (Skript, Zeitraum, Tabelle) und zählt danach
per SQL nach; Philip bekommt keinen Befehl zum Selbstausführen. Briefs an Sessions geben das so weiter.

Supabase (edge functions + DB), via `npx supabase` (no global install in this repo):
- `npx supabase functions deploy <name>` — deploy one edge function
- `npx supabase db push` — apply pending migrations in `supabase/migrations/` to the linked
  remote project (there is no local Supabase/Docker dev stack in normal use here — `db push`
  talks straight to the remote DB; ignore the Docker-not-running warning it prints)
- `npx supabase migration repair --status applied <version>` — fix migration-history drift when
  someone ran a migration's SQL by hand in the Supabase dashboard instead of via the CLI (this
  has happened more than once in this repo — `db push` fails with "relation already exists" when
  it does)
- Login/link are already set up against the linked project; `npx supabase login` /
  `npx supabase link --project-ref <ref>` only needed on a fresh machine

## Architecture

### Two runtimes, one detection

Chart and alarms must detect identically. Every chart-technical definition (OB, fractal/LS, structure 1.0,
candle patterns, RSI/EMA, sessions, age tier) lives once in `src/chartTechnik/`; everything else (frontend, edge
functions, scripts, tests) imports only `src/chartTechnik/index.ts`. Lib modules stay pure and Deno-loadable (no
Vue/DOM/Supabase/localStorage, explicit extensions). Edge functions import `src/` directly; `_shared/` files are typed
re-exports (`orderBlocks.ts`, `liquidityDetection.ts`) — list such functions in `SRC_DEPENDENT`,
`scripts/edgeFunctionsToDeploy.mjs`. Guards: `test/chartTechnikImportGuard.test.js` (import boundary, known
duplicates), `test/chartTechnikSnapshot.test.js` (characterization; red = behavior changed),
`test/setup1ParityGuard.test.js`, `test/obDetectionParityGuard.test.js`.
**Fachregeln gehören in die Lib-Funktion des Objekts, nie in den Aufrufer.** Philips Entscheidung zu einem Chart-Objekt
(OB, LS, Pivot, FVG, Session …) kommt per Grep in die Lib-Funktion, die es erzeugt oder bewertet, mit Spec-Test und Zitat;
kein Aufrufer filtert nach. Gilt für alle TFs und Aufrufer, außer Philip schränkt ausdrücklich ein.
**Jeder Fachbegriff hat in der Lib genau einen Wert.** Eine Regeländerung ändert diesen Wert, keine Schattenkopie daneben.
Ändern sich dadurch DOB-Zahlen, werden sie beziffert und gemeldet, nie umgangen.
**Erst die Lib, dann fragen oder bauen.** Braucht ein Setup, Lauf oder Brief ein Chart-Objekt (LS, OB, BOS, Pivot …), wird
vorher per Grep die Lib-Funktion gesucht, die es erkennt oder bewertet, und im Brief namentlich vorgegeben. Wann das Objekt
gültig ist, beantwortet diese Funktion (und das Handbuch), nicht eine neue Frage an Philip und nie eine zweite Implementierung. The
Pine Script source of truth for the trade-setup tuning constants lives in a sibling
`tv-indikator` project (`tv-indikator/src/inputs.pine`), referenced in comments but not in this
repo.

### Forex candle data: cTrader Open API, not Twelve Data

GBPUSD/EURUSD candles come from the cTrader Open API (`supabase/functions/_shared/ctrader/client.ts`,
`ctrader_oauth_tokens` table for the OAuth token pair), proxied through the `forex-candles` edge
function so the frontend never holds credentials directly. `src/forexCandles.js` is the frontend
fetch wrapper — response shape `{time,open,high,low,close,volume}`, oldest-first. Currently on a
regular Pepperstone Razor demo account (not a prop-firm challenge account — chosen to avoid
challenge-account deactivation).

The Twelve Data client (`_shared/twelvedata/client.ts`) is left in place but unwired — don't
assume it's live without checking `poi-watcher`'s `INSTRUMENTS` config first (everything fetches
via cTrader now). **Don't switch OB/FVG detection back to Twelve Data**: its 60+
liquidity-provider aggregation smooths away the exact wick extremes the detection depends on — a
structural mismatch, not a bug in `orderBlocks.ts`/`liquidity.ts`.

**cTrader's hard limit is 14000 bars/request** (see `fetchOneTrendbar` in `_shared/ctrader/client.ts`).
`poi-watcher`'s throttling below is not about surviving a rate limit; it's for cache consistency
and to avoid hammering the OAuth-token-backed connection unnecessarily.

### Frontend data flow (`PriceChart.vue`)

`src/components/PriceChart.vue` is the largest component and the hub: it fetches candles
(`forexCandles.js` for GBPUSD/EURUSD), runs the frontend copies of the detection algorithms, and
renders everything via `lightweight-charts` primitives. `src/candleCache.js`
(`fetchCandlesCached`) wraps the raw fetch functions with an incremental-fetch cache so
timeframe/symbol switches and polling don't refetch a whole window just to get the newest bar.

### Trading-hours / timezone handling

User-facing trading-session logic (session bands on the chart, `poi-watcher`'s alert window) is
timezone-aware via `Intl.DateTimeFormat` with `timeZone: "Europe/Berlin"`, not fixed UTC offsets —
any new time-window logic should follow the same pattern rather than hardcoding a UTC offset.

**When Claude transcribes/seeds a timestamp itself** (e.g. a one-off data migration entering
trade history Philip pasted from a screenshot or a broker/bot export), default the source
timestamp to **Europe/Berlin local time**, not UTC, before converting to the UTC value actually
stored — Philip is in Germany, and unless he explicitly says a timestamp is already UTC (or some
other zone), assume it isn't. Double-check CEST vs. CET for the actual date rather than assuming a
fixed offset.

Per-instrument trading/alarm windows (which weekdays and hours a trade may open, and separately
when `poi-watcher` is allowed to actually send a Telegram message) live in the `trading_schedules`
table, edited via the "Handelszeiten" page — **not** hardcoded constants. `poi-watcher` reads
`alarm_windows` per instrument each run (`isInWindows()`); `trading_windows` is read by the
Handelszeiten page AND by the `check_pretrade_gates` MCP tool via
`evaluateTradingHoursGate` (`supabase/functions/trading-monitor-mcp/pretradeGates.ts`) as a real
Schritt-1-Gate — no longer display-only. Per-asset chart sessions (`sessions` table/`src/sessions.js`, edited via the Sessions modal
on the chart) have an `instrument` column (one session list per asset) plus a `danger` level
(`normal`/`caution`/`forbidden`) — this is how a sub-window like the GBPUSD/EURUSD "MMM" caution
session is expressed, rather than a second schedule concept.

### Trade journal: `dealing_ranges` vs. `trade_positions`

The trade journal is split into two tables instead of one flat row:

- **`dealing_ranges`** — the trade *idea* (POI → target, "dealing range" in Philip's own
  terminology): `instrument`, `direction`, `invalidation` (the price at which the whole idea is
  invalidated — NOT necessarily any one execution's stop-loss), `trade_setup_id` (link to the
  detected M5-sweep+fractal+OB pattern that originated the idea).
- **`trade_positions`** — one *execution* of that idea: `entry_price`, `stop_loss`,
  `exit_price`/`exit_time`, `outcome`, `r_multiple`, `source`, `reasoning`, `trading_account_id`,
  FK'd to its `dealing_range_id`. A dealing range can have 1-n positions (re-entries), each with
  its own entry/stop/outcome — only the invalidation of the whole idea belongs to the dealing
  range, the stop-loss belongs to one execution.

`trade_targets` (planned target levels) FK to `dealing_ranges` — a target applies to the whole
idea, shared across every re-entry underneath it. `trade_partial_exits` stay FK'd to
`trade_positions` — partial closes belong to one specific execution.

`trade_evidence` (table name; `src/tradeEvidence.ts` for the frontend types/formatting) is
dual-level on purpose: a row FKs to *either* `dealing_range_id` *or* `trade_position_id` (nullable
columns, `CHECK` constraint enforcing exactly one is set, not a generic `parent_type`/`parent_id`
pair) — some evidence gives the GO for the dealing range itself, others for a specific entry. A
generated `category` column (`'confirmation'` for `kind IN ('pivot','ob')`, `'confluence'` for
`kind IN ('fib','rsi_divergence')`) separates a **Confirmation** ("Bestätigung" = Kraftquelle: bestätigt die
Richtung, in die gehandelt wird, also die Dealing Range von–bis; die Bestätigung für einen Entry ist etwas anderes, gehört
zur Position und liegt innerhalb einer Dealing Range) from a **Confluence** ("Zusatzargument", adds confidence — see
`trading` repo `trade-from-poi.md#confirmation-confluence-und-anti-confluence--wie-eine-dealing-
range-go-bekommt` for the full definition). `TradeSetupCockpit.vue` and `TradeEditModal.vue`
(range- and position-level) render both as separate sections, sharing the same
click-in-chart mechanism: an add button arms the next chart click (`armChartClick` in
`Chart.vue`), and clicking it again disarms.

`src/trades.js`'s `fetchTrades` still returns one flat row per **position** (not per dealing
range) with the parent range's fields embedded (`instrument`/`direction`/`invalidation`/
`tradeSetupId`/`dealingRangeId`) — this keeps `TradesTable.vue`/`TradeEditModal.vue`/
`PriceChart.vue`'s existing one-row-per-trade rendering working unchanged. `TradeEditModal.vue`
loads all executions of its DR across accounts through a scoped `fetchTrades` read and renders
independent `TradeExecutionCard.vue` forms. Shared DR evidence appears once; entry evidence stays
with its execution. Adding a position appends a separate draft; only its explicit save inserts a row.
The exit date defaults to the entry's Berlin calendar day, while the exit clock remains unset.

### "Laniakea" persona (`/l`)

`.claude/commands/l.md` switches a session from this file's normal coding-assistant behavior into
"Laniakea", Philip's trading-sparring-partner persona (Bias/Setup-analysis, not code) — pointer to
`trading/claude-project-instructions.md` (the same persona instructions used in Philip's separate
claude.ai Project) plus a note to use this repo's MCP tools for live data instead of waiting for
pasted charts. Deliberately NOT merged into this file's own instructions — the persona only
applies when explicitly invoked, not to every session in this repo.

## Gotchas

- **Supabase/PostgREST caps a single response's row count server-side (empirically ~1000)
  regardless of what `.limit()`/`.range()` asks for** — no error, just silently fewer rows than
  requested. Any `.limit()`/`.range()` read against any table that could plausibly need more than
  ~1000 rows needs a proper pagination loop — advance the cursor by the actually-returned row
  count (`data.length`), never by the requested page size, and only treat a truly *empty* page as
  "done". Hit this repeatedly across `backfillObZones.ts`'s read-pagination,
  `forexCandles.js`'s `fetchInitialCandles`/`fetchOlderCandles`, and
  `get_forex_candles_archive`'s `getForexCandlesArchive` — assume any new one needs the same fix.
  A code fix alone doesn't clear an already-poisoned `candleCache.js` IndexedDB entry cached as
  "complete" from before the fix — bump `DB_VERSION` alongside a fix here.
  `test/supabaseRowCapGuard.test.js` scans the sources and fails on any uncapped
  `.from().select()` chain — a new unbounded read either gets a `.limit()`/pagination
  (`src/dbReadPaging.js` frontend, `_shared/fetchAllRows.ts` backend) or an allowlist entry with a
  reason.
- **`REPLAY_LOOKAHEAD_SEC` (`timeframes.js`) is a fixed *seconds* value calibrated for M5** — for a
  finer timeframe (M1) the same seconds value scales into far more lookahead bars than intended,
  which can blow through what the live edge function returns in one request and silently show
  candles from the wrong window. `candleCache.js`'s `MAX_LOOKAHEAD_BARS` caps how many lookahead
  bars any timeframe can request, with the time-window derived from the *capped* bar count (not
  the raw seconds value) so count and window stay consistent.
- **cTrader `ACCESS_DENIED` lockout, no automatic recovery** (`cTrader error ACCESS_DENIED: ...` in
  logs/Telegram — happened 2026-08-08 and 2026-08-23) — Spotware's refresh token is single-use; if
  persisting a just-rotated token ever fails, the old one in `ctrader_oauth_tokens` is already
  burned and every future auto-refresh fails with this same error forever. Fix: run
  `node scripts/ctrader-reauth.mjs` (see its header comment for the full walkthrough — opens a
  login URL, exchanges the code for fresh tokens, prints the SQL to reseed the table).

## Conventions

- Comments are in German, and are written to explain **why** (a past bug, a non-obvious
  constraint, a rejected alternative), not what the code does. Match this when editing
  existing files.
- **Respond to Philip in German** (chat replies, not just code comments) — code
  identifiers/commit messages/PR text stay English as usual; this is about the conversational
  reply text.
- **State every clock time to Philip in Europe/Berlin local time, never raw UTC** — this is about
  the chat reply text specifically (DB values/timestamps can stay UTC internally). Convert before
  stating it, and double-check CEST vs. CET for the actual date rather than assuming a fixed
  offset. This is a stricter version of the general Berlin-timezone convention above (which covers
  code); it applies even when reasoning about times purely in conversation, not just when writing code.
- **When Philip corrects a mistake in how Claude worked (not a trading-analysis call, but the
  agent's own process — wrong tool priority, a skipped step, a missed convention), fix it
  durably, not by writing an auto-memory entry alone.** Memory is a recall aid, not an enforced
  mechanism — the same mistake can still happen again next time even with a memory entry in
  place, since nothing guarantees the entry gets read before the mistake repeats. The actual fix
  belongs wherever it will structurally take effect next time: this CLAUDE.md itself, an MCP
  tool's own description, a step file in the `trading` repo, a `PreToolUse` hook, or server-side
  validation — whichever closes the root cause, not just the one symptom. A memory entry can
  still be written in addition (context/why), but never as a substitute for the durable fix.
- **Eine Frage („warum ist X so?“) ist kein Auftrag.** Erst erklären; einen dabei gefundenen Bug benennen
  und auf Philips Go warten, nicht selbst fixen, committen oder pushen.
- **Pins und frühere Entscheidungen zuerst lesen.** Vor einer Fachfrage zu einem Trade oder Chart-Objekt die Pins dazu
  (`pin_context`) und die Entscheidungen im Status-Quo-Artifact lesen. Widerspricht Philips neue Aussage einer davon, die
  alte mit Datum und Chart-Link danebenstellen und klären, bevor etwas umgesetzt wird; keinen Kompromiss aus beiden bauen.
- **Den Chat nicht blockieren.** Der Planungs-/Mainchat setzt nie selbst um, auch keinen Einzeiler-Fix: jeder Bug und jede Umsetzung geht in eine eigene Session. CI-/Deploy-Warten läuft im Hintergrund; Philip will nebenher weiterreden.
- **Von Philip fachlich entschiedene Regeln werden vor dem Push nicht gemessen:** Spec-Tests, Mustertrades und Review
  genügen. Gemessen wird nur, wenn eine Zahl die Entscheidung bestimmt (Schwelle, Variante) oder Philip es will, dann nur
  an den betroffenen Tagen und erst nach dem Review.
- **Lauf-/Baustein-Messungen nach Winrate bewerten, nicht nach Summe R.** Solange TPs per Hand
  bzw. unkoordiniert sind, ist ΣR kein Gegenargument (schwache R kommen von den TPs; RR/Targets
  kommen zum Schluss, Entry-Patterns holen RR über engeren SL zurück). Tabellen und Fazit mit WR
  (und Max-DD) zuerst; das gilt auch für Briefs an Mess-Sessions.
- **„Wird X nach dem Entry noch geholt?“ misst bis zum TP, nie bis Tagesende/NY-Close.** Ein langes
  Fenster misst nur, dass der Kurs im Tag hin und her läuft. Losses laufen mechanisch durch alles
  zwischen Entry und SL, deshalb die Aussage aus den Wins (vor TP) ziehen, Losses nur daneben.
- **Trades, Pins, DRs und Mustertrades Philip gegenüber nie als Nummer nennen** (`Pin 634`, `#140`, `DR #145`),
  auch nicht, wenn eine Spec oder ein Artifact sie so führt — die UI zeigt keine Nummern. Immer Asset + Richtung + Datum +
  Entry-Zeit (Berlin) + Chart-Link; fehlt die ID, per SQL aus `pin_context`/`dob_trade_setups` holen. Gilt für Tabellen und Briefs.
- Prefer small, targeted edits with a comment explaining the non-obvious reasoning over
  refactoring for its own sake — this is a solo hobby project with a lot of hard-won bugfix
  history encoded in comments; don't erase that context while "cleaning up."
- **Neue Lib-Erkennung:** Umsetzer sucht automatisch 20 positive + 10 negative Beispiele und legt sie als Fälle in `src/chartTechnik/*.cases.js` an (Seite `#/lib-dokumentation`, zugleich Vitest); Philips Urteile werden Spec-Fälle. Philips Kommentare zu Fällen stehen in Supabase `lib_case_comments` (offen: `resolved_at is null`, Schlüssel `case_key` = `fn::Fallname`); erledigte setzt der Agent auf `resolved_at = now()`.
- **Neuer Chart-Indikator oder neues Chart-Objekt ist erst fertig, wenn Philip es anpinnen und im Trade-Setup-Cockpit
  auswählen kann.** Das steht als Abnahmekriterium in jedem Brief; fehlt es, ist der Task nicht „review“.
- **DRY within a single runtime, even for a trivial one-liner.** Before writing new logic, check
  whether the same computation already exists elsewhere in the same runtime (frontend or backend)
  and reuse/extract it instead of writing a second copy — "it's just one line" is not an exemption,
  duplicated logic is exactly what drifts apart later (e.g. two `touchedTime ?? nowSec` age
  calculations that quietly diverge). This is separate from the deliberate frontend/backend
  duplication documented above (that split is cross-runtime and unavoidable); duplication *within*
  one runtime should default to a shared function instead.
- **Layouts nutzen die volle Breite.** Keine schmale oder zentrierte Spalte mit leerer Fläche daneben; beim Trading wird
  jeder Platz genutzt (z. B. Kommentarfeld neben den Chart statt darunter).
- **Keep the codebase clean as you go, not as a later cleanup pass.** When adding or extending
  functionality, put a distinct concern (a new algorithm, a rendering/composable piece, a reusable
  utility) into its own file rather than appending to an already-large one — decide this while
  writing the code, not after the file has grown. ~1000 lines is a hard backstop, not the trigger:
  a file approaching it means the proactive splitting already fell behind. See
  `PLAN-large-file-refactor.md` for the extraction pattern used on `PriceChart.vue` (pure/testable
  logic into its own file + Vitest tests, chart-bound code into a composable with its own
  lifecycle) if a file needs catching up.
- **A comment block over ~4-5 lines needs a real reason** (e.g. several independent bug reports
  that genuinely belong at that one spot) — otherwise trim it. This doesn't override the WHY-comment
  rule above: keep the actual reasoning, cut quotes/repetition/anything already documented
  elsewhere (link to it instead of restating it).
- When explaining a detection-algorithm bug that hinges on price levels/timing (why a setup did
  or didn't fire, why a sweep did or didn't count), default to a Claude Artifact with an annotated
  price diagram (candles + the relevant levels/zones/callouts, reusing this app's own
  `chartColors.js` tokens: `candleUp`/`candleDown`/`liquidityLow`/`liquiditySweep`/`obBull` etc.)
  instead of a purely textual walkthrough. A text explanation is fine for non-price-geometric
  questions (e.g. "does X path apply to both Long and Short").
- **When renaming a user-facing label/feature, rename the underlying code identifiers too, not
  just the visible string** — file names, component names, function/variable names, CSS classes,
  debug-metadata section keys, and comments that reference the old name. Do the full rename in
  the same change (`git mv` for files, update every import), and verify with a repo-wide grep for
  the old name afterward, not just the one call site that was pointed at.
- **Task status**: at the start of any task, check whether it clearly matches an open
  task in the `digi-brain` MCP server (`list_tasks`). If it clearly matches, call
  `set_task_status(id, "work in progress")` immediately and start working, no confirmation
  needed. If it's unclear whether/which task applies, ask Philip before starting the actual work.
  **On finishing, do NOT set `status="done"` directly — set `status="review"` yourself, the
  moment implementation is done, without waiting for Philip's go-ahead** — only set
  `status="done"` once Philip has explicitly confirmed the result in chat. Any follow-up
  change/refinement request (not just an explicit "das passt nicht") means the task isn't done —
  proactively revert to `status="work in progress"` before starting on it, then repeat the
  work-in-progress → review cycle until Philip confirms. **Once the agent actually runs `git
  push` for that task's commit(s), it must call `set_task_status(id, "released")` itself right
  after the push succeeds** — never rely on a shared CI/deploy step to bulk-flip `done`→`released`,
  since multiple agents can push different tasks' commits in the same deploy and only the pushing
  agent knows which task it shipped.
- **Alles, was der ausführende Chat braucht, gehört IN den Task, nicht in die Chat-Antwort.**
  Werkzeug-Stand, frisch installierte Abhängigkeiten, Vorbild-Funktionen, Stolperfallen,
  bewusst ausgeklammerter Scope — wer den Task übernimmt, liest nur den Task. Ein Hinweis, der
  nur im Chat steht, ist für ihn nicht vorhanden.
- **`update_task(description=...)` ersetzt den ganzen Text — vorher immer `get_task` lesen und
  darauf aufbauen.** Ein Task kann zwischen zwei Chat-Runden von Philip oder einem anderen Agenten
  umgeschrieben worden sein; blind zu schreiben löscht das unwiederbringlich. Dasselbe gilt für
  `title`: ein weggelassenes Feld bleibt stehen, ein mitgeschicktes überschreibt.
- **Auto-create a task from a confirmed-feasible idea**: when Philip asks a
  "geht das/ist das teuer einzubauen?"-style question about a potential feature and the answer
  confirms it's feasible with a concrete approach (not just "yes in theory"), call `create_task`
  for it immediately (`projectId` = whichever repo it belongs to, `description` = the concrete
  approach, not just the restated problem) instead of leaving it sitting in chat. If it's unclear
  which project the idea belongs to, ask rather than guess. Creating the task doesn't imply
  starting it — only call `set_task_status(id, "work in progress")` once work actually begins.

## graphify

`graphify-out/` holds a knowledge graph of this repo. It is optional.

- Use `graphify query "<question>"` / `path` / `explain` only for open architecture questions where the file
  or symbol names are unknown; otherwise search and read the source directly.
- The graph can be stale: confirm its answers in the source. Don't run `graphify update` as part of a change;
  Philip asks for an update when he wants one.
