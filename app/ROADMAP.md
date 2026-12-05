# Roadmap

Working order agreed with the team. Each stage is iterated until it feels right.
Priority: foundations first. Everything later builds on stage 1, so it must be
correct, generic, composable and reusable before games multiply.

Rules for every stage:

- Prefer the simpler, more composable, generic solution. No complexity for a
  case that does not justify it.
- No legacy: when a better data model or architecture appears, rewrite it.
  The schema is one init migration, regenerated from scratch (local prototype,
  no users). While we iterate, the production database may be wiped and
  rebuilt from the init migration plus the simulated seed at any deploy.
- Onion architecture: decisions in a pure core (games, runner, scoring), side
  effects at the edges (Durable Objects, D1, Apertus HTTP, React). Interfaces
  between them are explicit.
- Verification loop after every feature: unit tests only for essential core
  decisions (Vitest), a headless bot-player script against the local server
  for multiplayer flows (joins, disconnects, reconnects, full games), and
  manual checks in Chromium for UI. No test for the sake of a test.
- Tests stay fast (the unit suite runs in seconds) and simple. Few regression
  tests while the code moves quickly; refactor and speed up tests together
  with the code at every checkpoint.
- Commit as we go: one commit per meaningful step (a feature, a game, a
  checkpoint), large commits are fine. Typecheck, lint and tests green first.
- Checkpoint at the end of each stage: step back, run the reflect skill, and
  implement the recommendations that are worth it before moving on.
- UX for everyone, checked at every stage: a fun activity with colleagues, for
  a 20-year-old and a 65-year-old alike. Swiss touch. Every element has a real
  purpose (clear next step, no decoration that competes with the task).
  Accessible: WCAG AA contrast in every style, large tap targets (44 px),
  readable type sizes, keyboard and screen reader friendly, reduced motion
  respected, never colour alone. No overlapping or crowded elements. Excellent
  on phones (one-hand, small screens, landscape) and on desktop (playing on a
  laptop is a first-class case, not only TV). Screenshots at 360, 390, 768 and
  1440 px wide in every style, plus an automated contrast check.

## Status at code freeze (5 December 2026)

Live at [playapertus.ch](https://playapertus.ch). Lint, typecheck and 186 unit
tests are green. The bot script plays all seven games end to end, on phones
alone and with a big screen; Cliché also passes against the real Apertus.

| Stage                      | Status                                                                                                                                                                                                           |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Foundations             | Done. Anonymous sessions, QR rooms, phone and big-screen views, reconnection, a pure game runner replayable from its events, Apertus retries and fallbacks, every call logged with its model.                    |
| 2. Games                   | Done. Not From Here, Bluff, Where Are You From?, Cliché (multi-word answers with true probabilities), Lost in Translation, Sounds Right? and Data Museum, each with How to play, levels and a "Not right?" flag. |
| 3. Data and /me            | Done. Data page with the canton map, mix-up arcs, model filter, lenses, story wall and open dataset; /me with history; public profiles.                                                                          |
| 3b. Identity and credit    | Done. Handles, passkeys, optional recovery email, leaderboards.                                                                                                                                                  |
| 4. Feel                    | Done. Motion, synthesised sound effects, a clock tick for the last seconds, lobby and question music on by default (never on the home page).                                                                     |
| 5. Styles                  | Done. Fête, Swiss, Retro, Chalet and Advent, each in light and dark, AA contrast checked.                                                                                                                        |
| 6. Data                    | Done. Seed content with sources and licences; simulated players flagged `sim`. The Daily challenge uses real rounds only, so it appears once people have played.                                                 |
| 7. Performance and sharing | Done. Entry bundle within budget, web-vitals logged, static share cards per language.                                                                                                                            |
| 8. Trust                   | Done. Consent-first sharing, privacy and terms, export and delete.                                                                                                                                               |
| 9. Final pass              | Ongoing polish until the freeze; no known bugs.                                                                                                                                                                  |

Open after the freeze:

- Real play data: production holds only simulated players so far; the Daily
  challenge and the real-versus-simulated comparison fill in as people play.
- Native speakers still need to review the seed content flagged for review.
- Hosting: the prototype runs on Cloudflare; the goal is to host and run it
  all in Switzerland.
- Per-result share cards would need a paid Workers plan (CPU limit).

## 1. Foundations (highest priority)

- Anonymous identity, party rooms (QR), phone + big-screen views.
- Realtime sync, reconnection after network loss, persistence, hibernation.
- Generic game engine: phases, deadlines, async Apertus jobs, scoring,
  evidence. New games only describe their rules.
- Dynamic roles: depending on room size, some players write and the rest vote
  (everyone writes in small rooms; a rotating subset in big rooms), so a vote
  never shows too many options.
- Apertus client: retries with exponential backoff and jitter, timeouts,
  graceful fallbacks in every game when the model fails.
- Model transparency: show the model id in the UI; store every call (model,
  purpose, input / output / reasoning / cached tokens, latency, status) for
  inference statistics on the data page.
- Reproducibility: each game has a seed and an event log (start, actions,
  timeouts, Apertus results), so a game can be replayed exactly for debugging,
  tests and the dataset.
- Shared Evidence model; reusable, transferable UI components.

## 2. Games

Not From Here (impostor), Bluff, Where Are You From?, Cliché, Lost in
Translation. All feed the shared Evidence.

### How to play (every game)

- Understand a game in under 20 seconds, before it starts: a short animated
  example round (fake players, real UI components), three one-line rules with
  pictures, and what you score for. Shown in the lobby when the host picks a
  game, on the big screen while people join, and reachable from an info
  button during play.
- The first round of a game teaches in place: a one-line hint per phase
  ("Apertus wrote one of these. Find it."), which disappears for players who
  already know the game.
- Same structure for every game, so learning one teaches how to learn the
  next.

### Scoring serves the data

Points must reward the behaviour we want in the dataset. In Not From Here,
human answers are the reference for "how locals really write", so writers
score when the room trusts them as human (+50 if nobody took their answer for
Apertus), never when they are taken for the bot. "More robotic than the
robot" stays as a fun badge with no points. Voters still score for finding
Apertus, and Apertus scores per fooled voter. Apply the same check to every
new game: what does the scoring pay people to do, and is that good data?

## 3. Data and /me

Public data page with many visualizations (keep the best), open data explorer
(filters, patterns, relationships), inference statistics. /me shows personal
contributions over time.

## 3b. Identity, credit and leaderboards

Play as a guest, claim a name to get credit. Never a login wall.

Two levels only, one player id:

- **Guest (default):** no sign-in. Join and create parties, score in the
  party, `/me` works on this device.
- **Contributor (optional):** claims a public handle (`@leo`). Gets credit in
  the dataset, appears on leaderboards, a public profile at `/u/leo`, and the
  same history on every device. Claiming upgrades the guest player in place,
  so all guest history comes along and histories never need merging.

Sessions, the same for everyone:

- The Worker issues an `httpOnly`, `Secure`, `SameSite=Lax` session cookie on
  the first visit. It identifies the player for HTTP and the WebSocket
  upgrade. The secret leaves `localStorage` and URLs.
- Export, delete and "forget this device" act on the session's player.

Sign-in for contributors:

- **Passkey** (WebAuthn, e.g. `@simplewebauthn/server`, runs on Workers): no
  personal data, one tap. Passkeys sync through the platform (iCloud
  Keychain, Google Password Manager), and the browser's own QR flow signs in
  on another device. No code of ours for either.
- **Optional recovery email:** only to send a one-time sign-in link when no
  passkey is available. Never shown, never in the dataset, sent through a
  Swiss mail service (e.g. Infomaniak), deleted with the account.
- No passwords, no social login.

Handles:

- 3-20 characters `[a-z0-9_]`, unique, case-insensitive. Reserved words
  (`admin`, `apertus`, route names...), a bad-word list in the four
  languages, and a "report name" button. Changeable, with old handles held
  for a while so links do not jump to someone else.

Attribution:

- At claim time the contributor picks "credit me as `@leo`" or "keep me
  anonymous" (`credit` flag, changeable). The dataset export carries the
  handle only where `credit` is true; the dataset card lists all credited
  contributors (CC BY attribution).
- Data page: "caught by `@leo` and 3 others" on the best catches (credited
  handles only, the rest counted).

Leaderboards (one clean metric each, independent of who else is in the room;
party points are not comparable across rooms):

- **Bot hunters:** share of votes that found Apertus, at least 20 votes,
  weekly and all-time. Claimed names only; guests see "claim your name to
  appear here".
- **Cantons:** catch rate per canton this week, with a minimum vote count.
- Further boards (best writers, volume) only if players ask for them.

Data model:

- `players`: `handle` (unique, nullable), `credit` (bool), `recovery_email`
  (nullable).
- New tables: `sessions` (hashed token, player, device label, created, last
  seen) and `passkeys` (credential id, public key, counter, transports,
  player).
- New pages: `/u/:handle` and a leaderboard (a tab on the data page).

## 4. Feel

Motion, synthesized sound, light music, mute.

## 5. Site styles

3-5 styles switchable with a picker. Each changes layout, spacing, shape, type
and motion, not only colors.

### Light, dark, system

Colour scheme is a second, independent choice next to the style: Light, Dark
or System (default, follows `prefers-color-scheme` and updates live).

- Every style has a designed light and dark palette (not an automatic
  invert). Styles keep their identity in both: Terminal 79 light is still a terminal,
  Fête dark is still a party.
- Tokens resolve from `[data-style][data-scheme]`, so components never know
  the scheme. Set `color-scheme` so native controls, scrollbars and form
  fields follow, and update `<meta name="theme-color">` for the phone chrome.
- No flash on load: a tiny inline script in `index.html` sets `data-style`
  and `data-scheme` from storage before first paint.
- Charts, maps and illustrations use the same tokens, with sequential and
  diverging scales validated against both surfaces.
- The big screen follows its own setting (dark often reads better on a TV).
- Contrast check (WCAG AA) runs for every style in both schemes; screenshots
  cover both.
- The picker shows it as one row of three icons (sun, moon, auto) above the
  style previews, and the previews render in the chosen scheme.

## 5b. Visual assets

- Cohesion first: one visual language that ties pages, games, icons,
  avatars, backgrounds and illustrations together in each style, so the
  whole site feels like one designed object, not assembled parts.
- Less text, more pictures: illustration / vector art per game and per page,
  in each style's own visual language (doodles for Fête, line art for Swiss...).
- Openly licensed sources (e.g. Wikimedia Commons, swisstopo imagery, open
  illustration sets), with attribution and licence tracked like the seed data.
- Icon set for the minimal styles.
- Optimized delivery: SVG where possible, modern formats (AVIF/WebP), sized
  variants, lazy loading.
- Explore image-based game ideas (e.g. Apertus describes a Swiss photo,
  players guess the place), noting that the model is text-only.

## 6. Data

- Local seed dataset of Swiss language/culture content and open data.
- Simulated seed database so the data page has realistic data from day one:
  - Probe the real Apertus endpoint for many rounds of every game (real model
    outputs, real logprobs).
  - Simulate players answering and voting, with a tunable generator: player
    count, skill per region, noise / mislabel rate, fatigue, time spread,
    consent rate.
  - Every simulated row is flagged (`source = "sim"`), so the data page can show,
    hide or compare it with real play.

## 7. Performance and sharing

- React Compiler on (done early); live updates must not re-render whole trees
  (narrow subscriptions, stable props, split components).
- Instant feel: prefetch routes and data on intent, keep previous data while
  refetching, preload what the next screen needs; skeletons only when there is
  truly nothing to show.
- First paint: small initial bundle, lazy routes, pre-render static pages
  (home, legal, 404) and consider server rendering where it pays off.
- Sharing and SEO: per-page meta, one social card per language drawn with
  Satori at build time (scripts/og.ts), sitemap.
- Measure, don't guess: web-vitals in the client, Lighthouse runs, React
  profiler traces for the party and data screens; fix the worst offenders.

## 8. Trust and data, light and friendly, not corporate

- Home is the game: join or create a party in one tap; the mission is one
  short, fun paragraph.
- Simple privacy policy and terms (Swiss nFADP), a playful 404.
- Export all my data (JSON, including handle, recovery email and sessions);
  delete my account with all its data (handle, passkeys, email, sessions).
- Contributed data is public: full dataset download with a licence.

## 9. Final pass

Once every stage is done: one more pass over everything to simplify, split
code where it helps, harden, and make components more reusable.

## 10. Ideas for later (after everything above is robust)

- Solo play and a daily challenge / daily puzzle (like chess.com puzzles):
  one short Apertus-related puzzle per day, streaks, shareable result.
- Python "mechanics mixer": combine game characteristics (roles, information
  hiding, scoring, Apertus role, input type, Swiss theme, problem addressed)
  into candidate concepts, generate a batch, then give an honest opinion on
  which are worth building, based on what we learned in stages 1-7.
