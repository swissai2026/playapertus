# Difficulty, knowledge levels and the two game families

Design proposal. No product code yet. Written against the code at commit `f2d02a1` (seed counts: 294 expressions, 126 situations, 85 clichés, 84 proverbs, 37 traditions). I read the code and the seed data. I did not playtest with people. The local D1 holds only simulated rows (`source = 'sim'`, 96 rounds per game), so every "who gets lost" claim below is reasoning from code and content, not measured.

## 1. Summary

The problem is real, and it is narrower than "some games are hard". Three things go wrong:

1. **Content is picked without looking at the room.** Bluff draws words at random (`bluff.ts` `start`: `shuffle(PLAYABLE)`), never using canton or language. Not From Here and Cliché use the cantons of the players, but only to order rounds.
2. **Not From Here asks every writer to fake a place.** The bot prompt says "everyone pretends to be a local from {town}" and the rules screen says "Text it like a local would". A Zurich player in a Geneva round must fake Geneva French. Their answer is then stored with their own canton against a Geneva prompt, so the dataset is noisy too.
3. **One level of difficulty for everyone.** An item is hard for one room and trivial for another. "Hard" is a property of the item AND the room.

Recommendation, in one paragraph: model difficulty as **room coverage** (how many people in this room can plausibly know this item), not as a fixed label. Ask each player once which languages they speak. Give every item a hand-tagged tier as a prior, and correct it from real results. The host picks **Easy / Mixed / Expert** (default Mixed: easy opener, hard last round). Add a one-tap **flag** ("this is wrong") to every reveal. Build one **learn** game (working name "Tour Guide") where Apertus teaches and players verify, with planted control cards. Tag all evidence with the item and the level, so the findings page can say "Apertus fails on things 90% of locals know" and not only "Apertus fails".

I differ from the other analysis in two places (sections 3.2 and 3.7): "write as yourself in any language" needs a persona rule to keep the game fair, and "ask which languages you speak" should default from data we already have so the join screen stays one tap. Both are now decided (section 8).

## 2. Audit

### 2.1 What each game asks of a player

| Game | What you must know | Who gets lost | How fun is earned today | Knowledge-free path? |
|---|---|---|---|---|
| Not From Here (`impostor.ts`) | How a local of {town} texts, in that town's language (`placeOf`: gsw, fr, it, or de for Romansh). Writers: everyone up to 7 (`MAX_WRITERS`) | Any writer whose canton is not the round's place. In a mixed room most rounds are "foreign" for most writers. The newcomer from abroad writes noise and is spotted at once | Voting for the bot (+100), being trusted as human (+50), Apertus gets +50 per fooled voter | Voting needs nothing. Writing does not have a graceful path |
| Bluff (`bluff.ts`) | What a real regional word means (257 playable items in 5 varieties). Pure vocabulary | Everyone, on rare items. Items in a language nobody in the room speaks make the vote a coin flip | Fooling friends (+50 per voter, +100 if Apertus falls), finding the truth (+100) | Yes for bluffing: nobody knows the truth, so a good fake wins. No for voting |
| Where Are You From? (`wherefrom.ts`) | Which canton a text comes from, then a map tap. Points fall to 0 at 150 km (`ZERO_KM`) | Newcomers cannot hear dialect. Softened by the scoring: I computed that a uniformly random tap scores about 37 of 100 on average, and always tapping one central canton about 51 | Subject scores half the average guess; guessers score by distance | Good: a tap always scores something. A guess cannot be "lost" |
| Cliché (`cliche.ts`) | A stereotype about a canton, one word. Score: +50 per player who said the same | Players who do not know the canton's food or habit. Match-the-crowd pays for the obvious answer, which an outsider can also give for famous items ("cheese") but not for small cantons ("Solothurn: groups of ___") | Matching friends, Apertus predicting the room | Partly: stereotypes are public knowledge, trivia is not |
| Lost in Translation (`telephone.ts`) | Reading the final text in the room's language and recognising your friends' sentences. One Swiss saying also travels (84 in the seed: fr 25, it 23, de 22, rm 14) | Almost nobody. The saying can be in a language the room does not read, but it is then just the odd option out | Laughing at the mangled chain, +100 per correct match | Yes. This is the easiest game today |

Pattern: **writing "as someone else" and recalling facts about other places are the pain points. Reading, tapping and bluffing are not.** The games that need local knowledge are exactly where the concept says people are the experts ("everyone is the expert of their own way of speaking", `docs/concept.md`). The code uses the players' canton to decide which places come up, but not to decide who writes (impostor), which words appear (bluff) or which canton's cliché comes first beyond a sort (cliche).

### 2.2 Impostor in detail

- `placesFor` (`common.ts`): own cantons first (shuffled), then cantons with population above 150 000 (17 of 26), then random cantons. With 4 rounds and 3 distinct player cantons, 3 rounds are "home" for exactly one person each.
- `pickWriters` only rotates ids. It does not prefer the person who lives in the place. In rooms of 7 or fewer everyone writes, so the one local is outnumbered by fakers.
- Player canton is optional (`noCanton: "Not from Switzerland / rather not say"`). Then `placesFor` falls back to big cantons: pure faking for everybody.
- `answers.canton` joins `players.canton` (`queries.ts`), `evidence.canton` is the place. A faked answer is stored as "ZH writer on a GE prompt". Analysts cannot tell fake from real without comparing both columns, and the dataset page promises "how Switzerland really talks".

### 2.3 The content, measured

Playable Bluff pool is `confidence = high` and `category != number`: **257 of 294 items**. None is `reviewed` (all 294, 126, 85, 84 and 37 are `reviewed: false`).

| Language | Items | Playable | Single-canton items | Have an example sentence |
|---|---|---|---|---|
| French (Swiss) | 101 | 74 | 16 | 58 |
| Swiss German (gsw) | 53 | 49 | 15 | 4 |
| German (Swiss standard) | 54 | 54 | 0 | 27 |
| Italian (Swiss) | 46 | 42 | 2 | 17 |
| Romansh | 40 | 38 | 38 | 1 |
| Total | 294 | 257 | 71 | 107 |

What this means for a room:

- Romansh is 15% of the Bluff pool. Romansh is spoken by roughly 0.5% of residents. With 4 random rounds, **47% of games contain at least one Romansh word** (1 - (219/257)^4).
- German and Swiss German together are 40% of the pool (103 of 257). A German-only room has all 4 rounds inside its own languages in only **2.6% of games** ((103/257)^4). A French-only room is in the same situation with 29% of the pool.
- The `cantons` field is a weak scope signal. 82 expressions list 6 cantons and 33 list 3: German items are tagged with a stand-in bucket (`ZH BE LU`, `ZH BE LU BS SG AG`), French items with all of Romandie. For Swiss German and German the real scope is "the German-speaking region", not those cantons. Only 71 items name a single canton, and 38 of those are Romansh (always `GR`). So **language is the reliable scope key; canton helps only for the 71 single-canton items.**
- Only 107 of 257 have an example sentence. `view` for the write and vote phases never shows it (only the reveal does), so there is no hint to give today.
- Example check: `Tschoope` (jacket) is tagged `VS, NW, OW`, which looks like a data slip. Tagging pass should catch these.

My own read of the first 148 items (before the content grew), plus the content agent's list, gives this rough split. It is an estimate by reading every term, not a measurement. The share of rare items looks stable as the pool grew.

| Tier (who in the item's own region knows it) | Share | Examples |
|---|---|---|
| T0 guessable: cognates, anyone can guess | about 10% | rm `luf`, `uors`, `tschiel`; de `Velo`, `Glace`, `Billett`, `Pneu`; fr `souper`, `matu`; it `confittura`, `riservare` |
| T1 common in the region (70% or more know it) | about 30% | gsw `Büsi`, `Chindsgi`, `Drämmli`, `grüezi`; fr `natel`, `panosse`, `poutzer`; de `zügeln`, `Estrich`; it `azione`, `nota` |
| T2 regional or generational (30 to 70%) | about 20% | fr `bisse`, `raccard`, `brisolée`; gsw `Gschwellti`, `Chümmispalter`; de `Siebensiech`, `werweissen` |
| T3 rare (under 30% know it) | about 40% | fr `acafalé`, `trivougner`, `quinquerne`, `tintébin`; gsw `Pärisou`, `Häppöri`, `chnuuschte`; it `sibla`, `bilux`, `zincarlin`; rm `affon`, `nosch`, `miez miur e miez utschi` |

After the Phase 0 hand tagging the 257 playable items split as T0 51 (20%), T1 120 (47%), T2 52 (20%), T3 34 (13%). The T3 share is lower than my first estimate because the tagger gave the benefit of the doubt to words a region uses daily, and because the new Romansh cognates (`luf`, `uors`, `gat`) are T0. Tags live in `data/seed/expressions.json` (`tier`); they are a first draft by one reader and need native review (open question 1).

Two bad ends. T3 gives a Bluff round where nobody can recognise the truth: the vote is random and the Apertus-right-or-wrong signal says little. T0 gives a round where everyone picks the truth at once and no bluff can win: dull, and Apertus is right (so the findings page sees noise). **The good Bluff items are T1 and T2, and T3 only when the room contains a person who knows it.** T0 is a warm-up.

Other pools:

| Pool | Count | Difficulty note |
|---|---|---|
| Situations (Impostor, Wherefrom) | 126 across 12 topics | Not knowledge-bound. Newer topics (`bureaucracy`, `work`, `sport`) are everyday. Level comes from the place, not the prompt |
| Clichés | 85; 23 without canton; topics: habits 28, food 18, character 17, places 14, language 5, weather 3 | Rough reading: the 23 canton-free items and most `character` items work for an outsider. Small-canton `food`, `places` and `habits` items need local knowledge |
| Proverbs (Telephone) | 84 | No difficulty. Language only |
| Traditions | 37, no game uses them (`grep` finds no import in `src/`) | Ready-made "learn" content. Licence note: `no open licence`, summaries only |

### 2.4 What the data can already tell us

`evidence.detail` has the item id for every game (`expression`, `situation`, `cliche`, `proverb`) and bluff stores `humansRight`. The schema has no column for the item and no level. Real calibration needs `source = 'play'` rows, and the D1 has none yet. Arithmetic on volume: if the site gets 10 games per day, Bluff shows 40 words per day across 257 items. Getting 20 plays per item takes about 130 days. At 100 games per day it takes 2 weeks. **Hand tags must carry the first months.**

## 3. A model for difficulty

### 3.1 Three different things called "level"

| Thing | Meaning | Where it lives | Who sets it |
|---|---|---|---|
| **Item tier** | How widely known an item is in the region it belongs to: T0 to T3 | Seed JSON `tier`, later overridden by `item_stats` | Hand tag at first, then results |
| **Room coverage** | How many people here are in scope for the item. A T3 Valais word has coverage 0.7 in a room of four Valaisans, and 0.05 in Zurich | Computed at game start, not stored | Server, from player profiles |
| **Round level** | Easy, Medium or Hard: the target band of coverage, chosen for this round | Game state, stored on the evidence row | Host setting plus the Mixed ramp |

A group does not "have" a level. It has a profile (languages, cantons), and the host has a preference.

### 3.2 The player profile: spoken languages

Today `Profile` is `{ name, canton, locale, share }` (`protocol.ts`). Add `languages`: the set of `gsw | de | fr | it | rm | en` the person speaks. Only the first four have seed content, but `en` covers newcomers honestly.

Join flow: one extra line in `ProfileSheet`, chips pre-selected from data we already hold:

- canton `languages` (from `cantons.ts`), plus `gsw` when the canton is German-speaking
- UI `locale`
- everything is editable; skipping keeps the defaults

This is the part of the other analysis I would adapt. Asking a blank question "which languages do you speak?" at join costs a screen and most people skip it. A pre-filled answer costs zero taps for the default case and is still correct for the person who moved from Geneva to Zurich (they add `de`) or the 20-year-old from abroad (they pick `en`, plus whatever else). Languages matter more than canton for Bluff and for who writes in Impostor, as the other analysis says. Canton still matters for the 71 single-canton items and for Cliché and Wherefrom.

Store it as `players.languages` (JSON text array). Share it in the dataset only with `share = true`, like canton.

### 3.3 Coverage

Built in Phase 0 as `src/server/games/coverage.ts`, with only data we already hold (canton and app language). `languagesOf(player)` is the canton's languages plus the app language (English adds nothing), and German adds Swiss German. Then `canKnow(player, expression)`:

| Tier | A player can know it when |
|---|---|
| 0 | Always (guessable) |
| 1 and 2 | They speak its language |
| 3 | They speak its language and live in one of its cantons |

An expression is **fair** for a room when at least one present player can know it. This is the "K at least 1" rule: someone can anchor the vote. A weighted sum (home 1.0, speaker 0.6, reader 0.3) is not needed yet and is left for Phase 1, when `players.languages` makes the weights meaningful.

Round targets for the host level (Phase 1):

| Level | Items allowed | Rule |
|---|---|---|
| Easy | T0 and T1 | `K` at least 40% of the room, or T0 |
| Medium | T1 and T2 | `K >= 1` |
| Hard (Expert) | T2 and T3 | `K >= 1`: at least one person who can know it. No item with `K < 1`, ever |

Expert needs an expert: if nobody in the room is in scope for any T3 item, Expert falls back to T2 and the host sees one line saying so. That removes the "Romansh bat" blind guess unless a Graubünden player is present, and then the round has a hero.

### 3.4 How an item gets its first tier

Three options for the initial tag.

| Approach | Idea | Pros | Cons |
|---|---|---|---|
| A. Hand tags | A person per language reads the list and sets T0 to T3 | Best signal for day one. A pass over 294 items takes a few hours. The content agent's lists above are already a first draft | Needs native readers per variety; subjective |
| B. Heuristic | Rules from existing fields: `language`, `len(cantons)`, `category`, `confidence`, term length, cognate check against EN/DE/FR | Free, deterministic, testable. Catches `rm` single-canton and `medium` confidence | Misses the real signal. `Büsi` and `acafalé` both look like gsw/fr words |
| C. Apertus labels | Ask Apertus "how widely known is this word, 0 to 3" | Scales to thousands of items | Circular: asking the model how well known a word is that the model might not know. Wrong exactly where we need it. Fine as a tie-breaker, never as the source |

**Recommendation: B as a seed, A as the authority, results (3.5) as the correction.** Run the heuristic to produce a draft tier, then a native reader per language confirms or changes it in one pass. Apertus labelling is not used. Store `tier` and `tierSource` (`"hand" | "heuristic" | "results"`) in the seed JSON so we can see which tags are still guesses.

Per-item seed fields to add (all pools): `tier: 0|1|2|3`, and for Clichés `outsider: boolean` (answerable without living there). The `seed.test.ts` suite checks them.

### 3.5 Calibration from real results

New table `item_stats`, one row per `(kind, id)`, updated with a counter upsert when a round is recorded (cheap, no scans):

| Column | Meaning |
|---|---|
| `kind`, `id` | `expression:fr-ch-poutzer`, `cliche:...` |
| `n_in`, `right_in` | answers from in-scope players, and how many found the truth |
| `n_out`, `right_out` | same for out-of-scope players |
| `knew`, `heard`, `new` | self-report taps (below) |
| `apertus_right`, `apertus_n` | Apertus outcome, per model in `item_model_stats` if we want versions |

Only `source = 'play'` rows count.

Two numbers per item:

- **Difficulty** `d = knew / (knew + heard + new)` among in-scope players, a Beta posterior starting from the tier prior (T1 prior mean 0.8, T2 0.5, T3 0.15, strength about 8 votes). It moves the tier once `n >= 20`.
- **Discrimination** `right_in - right_out` after correcting for chance (`1/options`). A good probe item shows locals beating outsiders. If both are at chance, the item is dead (nobody knows it): retire it. If both are near 1, it is too obvious: T0.

Why a self-report tap and not only vote correctness: in Bluff the share who pick the truth depends on the quality of the fakes, so it mixes difficulty with how good the bluffers were that round. At the reveal, add three small buttons "I knew it / I'd heard it / New to me". It costs one tap, is optional, and is a nice moment for the locals ("I knew it!") and the newcomers ("New to me" is a first-class answer, worth a point of participation, see section 5).

The calibration job is a pure function (counts in, tier out), so it is unit-testable. Tier changes apply at game start; a round already on screen never changes.

### 3.6 Who sets the level: host, room or player

| Approach | How | Pros | Cons |
|---|---|---|---|
| A. Host dial | Easy / Mixed / Expert in the lobby, default Mixed | Simple, visible, fair: the group agrees. One extra control | One dial for a room; the host may pick for the wrong reason |
| B. Auto from the room | No dial. Server always picks per-round targets from coverage | Zero friction. Never a blind round | Opaque. Cannot ask for a hard game |
| C. Per player | Each player has a level from history | Personal | Shared screen means everyone sees the same item. Most players are anonymous guests with no history. Only roles and hints can differ per player, not content |

**Recommendation: A on top of B, and C only as help.** Mixed (the default) does B: coverage decides, nobody sees a dial. The host can force Easy or Expert. For individuals, use **role and hint**, not content: an out-of-scope player is made a voter (Impostor writers prefer locals), and sees a "hint" button (the example sentence, language and canton). A hint costs 25 points on a correct vote. The newcomer plays the same round.

Mixed ramps over 4 rounds: **Easy, Medium, Medium, Hard.** The hard round is last, so a person who is lost has only one round to wait out, and the loud finish is for the experts. For 3-round games (Where Are You From): Easy, Medium, Hard.

Per-game application of the level:

| Game | What "level" selects |
|---|---|
| Bluff | The item tier band, filtered by room coverage |
| Not From Here | The place/writer match (below), and the situation `topic` (everyday first, `bureaucracy` and `humour` later) |
| Where Are You From? | Which subject writes (a player with a distinctive canton on Hard; the biggest canton on Easy), and a bigger `ZERO_KM` on Easy |
| Cliché | `outsider` items first on Easy; single-canton items for the experts' room on Hard |
| Lost in Translation | Number of hops (2 on Easy, 4 on Hard) and whether the saying is in the room's language |

### 3.7 Not From Here: three ways to stop faking a place

| Approach | Idea | Pros | Cons |
|---|---|---|---|
| A. Write as yourself (the other analysis) | Everyone writes the way they really text. Apertus gets a persona: the canton and language of a random present player | Real speech, honest data (`answers.canton` is the truth). No one is lost. A newcomer writes in English or whatever they speak | If the persona is told to the voters it leaks. In a mixed room a single French writer and a French bot would be an easy catch unless the persona always comes from someone present (my fix) |
| B. Only locals write | Writers are chosen by scope; everyone else votes | Smallest change (`pickWriters` takes a place). Keeps "Apertus pretends to be from {town}" | In a room with no local for the place, writers shrink to 1; needs fallback. Newcomers only vote |
| C. Both: persona from the room plus locals first | Persona = a random writer's canton and language. That writer is the anchor. Every player writes as themselves. If a writer shares the persona's canton, their answer is the "local reference" | Honest data, fair for newcomers, the voting still has experts | Most change |

**Recommendation: A with the persona rule, which is C.** Concretely in `impostor.ts`: `placesFor` becomes `personasFor(players)`, `askBot` gets the persona's `town` and `language`, the rules text changes from "Text it like a local would" to "Text it the way you really would. Apertus is posing as someone from {town}". The persona town is shown on the vote screen (it is a clue for locals, which is the fun: the Bernese find the fake Bernese). With no canton anywhere in the room, the persona is a large canton, and the sentence is "Apertus is posing as someone from Zurich". Evidence stores both `canton` (persona) and each answer's own canton (already in `answers`), so a researcher can compare "Apertus as a Bernese" with real Bernese lines.

The impact on the evidence statement: the rows now say "Apertus passed as an {X} in a group where {n} real {X}s wrote", not "passed as local". That is stricter and more honest.

## 4. Two families: probe and learn

### 4.1 Definitions

- **Probe**: players are the experts. Apertus produces something and the room hunts for its weak spots (caught, wrong, off). Evidence: where Apertus fails against human reference.
- **Learn**: Apertus is the guide. It states something about Switzerland, and the players check it. When it is wrong a **flag** makes that a piece of evidence. Players also pick up facts. Evidence: where Apertus's own statements are wrong, with a human correction.

Bluff sits between: the room learns the real meaning at the reveal, and Apertus's guess is evidence. I classify it as probe with a learning reveal.

### 4.2 Classification

| Game or idea | Family | Why | Knowledge-free for a newcomer? |
|---|---|---|---|
| Not From Here (impostor) | Probe | Humans are the reference for real writing | Yes after the persona change |
| Where Are You From? | Probe | The subject's text is the reference | Yes (guess, tap) |
| Cliché | Probe | Locals' first answer vs Apertus's ranking | Mostly (outsider items) |
| Lost in Translation | Probe | Apertus translates, humans judge meaning | Yes |
| Bluff | Probe, learning reveal | Real local word, Apertus guesses | Bluffing yes, voting only with coverage |
| 1. Stump the Bot | Probe | Asker writes a question about home that Apertus should fail | Asker needs a home. Answerers can be anyone, scored by agreement |
| 2. Sure Thing | Probe | Humans bet on Apertus's own confidence (logprobs) | Yes: a slider |
| 3. Photo Postcard | Probe | Humans describe, Apertus guesses blind | Yes |
| 7. Foreign Agent | Probe, hard | A human fakes a canton | Needs six players, the hardest idea for newcomers |
| 4. Spot the Slip | Learn | Apertus writes a dialect sentence, players tap the wrong word | Yes: if you cannot tell, tap "sounds fine" |
| 5. Fact or Fib | Learn | Apertus states a custom as fact, players verdict | Yes, "never heard of it" is the rare useful signal |
| 6. Pecking Order | Learn, weak | Players rank Apertus's greetings. Do it as pick-one inside Not From Here | Slow input on phones |
| 8. Would You Say That | Learn, weak | A slider on Apertus's line. Folded into the flag | Yes |
| **New: Tour Guide** | Learn | Apertus explains a word, custom or saying. Players verdict and fix | Yes by design |

### 4.3 The flag: a quick way to say "this is wrong" in every game

Every reveal already shows something Apertus said: its impostor line, its bluff pick, its canton guess and clues, its top words, its translation chain. Add one small "Not right?" button next to each Apertus output.

Flow (two taps, one optional line):

1. Tap "Not right?" on Apertus's output.
2. Choose a reason chip. The chips map to the existing `REASONS`: `meaning`, `vocabulary`, `grammar`, `spelling`, `tone`, `factual`, `too-formal`, `wrong-language`.
3. Optional: "How would you say it?" (60 characters). Stored only if the player shares (`players.share`), like answers.

How it becomes evidence:

| Piece | Design |
|---|---|
| Table `flags` | `(evidence_id, player_id)` primary key, `verdict` (`ok`, `wrong`, `unsure`), `reason`, `fix`, `created_at`. One row per player per evidence, so no vote stuffing |
| `contributions` | A `reviewer` role row, so the flag counts for the player's /me and leaderboards |
| Weighting | At read time, join `players` to weight flags by scope (a Bernese flagging a Bernese line counts more than a flag from Basel). Weight is a read-time query, not stored |
| Roll-up | When 2 or more in-scope players flag the same reason, `ctx.amend` sets `evidence.reason` and `detail.flags = { n, byReason }`. A row where Apertus "passed" but locals flag it becomes `detail.flagged = true`, shown as "passed the room, not the locals" |
| Outcome | Flags never overwrite the game outcome. They add a second axis. The findings page shows both ("won the round, flagged by locals") |
| Fixes | A fix that two players write, normalised with `sameText`, becomes a `gold` answer in the dataset |

The flag costs one tap in the middle of a reveal timer, so make it large (44 px, per the roadmap's accessibility rules), available on the phone and not required.

### 4.4 Probe games stay fun for a newcomer

The newcomer is a person who moved here at 20, speaks English and some French. Principles:

1. **Never require recall.** Every phase has an "I don't know" path that still scores a little: voting, tapping or the "New to me" button.
2. **Role fit.** In Impostor and Bluff, writers prefer in-scope players; others vote. Voting is a detective game and needs no dialect.
3. **The local is the celebrity.** The big screen shows a "from here" chip next to players in scope for the current item. The table turns to that person and asks. That is the real friends-and-colleagues fun, and costs nothing.
4. **Hint ladder.** Language, then canton, then the example sentence (107 of 257 items have one). Hints cost 25 points when used. The newcomer reads the room's language through the hints.
5. **Bluffing needs no truth.** Keep the rule from the other analysis: a good fake scores well even on a hard word. Make it explicit in the Bluff rules text.
6. **Level keeps them in sync.** Expert rounds only appear when someone can anchor them. Easy opens every game.

### 4.5 A concrete learn game: "Tour Guide"

Working name. 4 rounds, about 5 minutes. Players: 1 and up (no writers, so no waiting).

**Round anatomy** (about 60 s)

| Phase | Time | What happens |
|---|---|---|
| Card | 12 s | Apertus presents a card in the room's language: a title, 2 sentences and an example line. Example: "Mayen (Valais): a mid-altitude pasture with a small hut where families spend the spring. Example: 'On monte au mayen ce week-end.'" |
| Verdict | 20 s | Three large buttons: **Sounds right**, **Not quite**, **No idea**. "Not quite" opens reason chips and an optional fix line |
| Reveal | 14 s | Bars of the verdicts, with a canton badge on those in scope. Seed truth if the card has one. Apertus's one-line comment. Points |

**Where the cards come from**

| Card type | Share | Source | Truth known? |
|---|---|---|---|
| Seeded | 50% | `expressions` (term and variety), `traditions` (37, unused today), `proverbs` | Yes, from the seed. Apertus explains WITHOUT being shown the seed meaning, so its text is its own |
| Open | 25% | "Tell us one thing about {canton}" from a canton the room knows | No: the crowd of locals is the judge |
| Planted | 25% | A hand-written false claim (about 25 in the seed), shown as an Apertus card | Yes, false. Marked `planted: true` in evidence and excluded from Apertus's score. These are the control: they measure whether the room can catch a false card, and stop "accept everything" and "flag everything" being a winning habit |

The planted cards need an honest framing: the reveal says "this one was a trap we set", never "Apertus made this up". Aggregates exclude them from Apertus's error rate.

Seeded cards use a second Apertus call `tour.judge` after the reveal to compare its own explanation to the seed meaning ("match", "partly", "wrong"). The judge is advisory (`detail.auto`), never the outcome. The outcome comes from the room (in-scope players first).

**Flag-a-mistake in this game** is the verdict itself. "Not quite" plus reason plus optional fix is the same record as the flag in 4.3 (`flags` table), so the pipeline is one code path.

**Evidence shape.** A normal `Evidence` row:

- `game: "tour"`, `topic`, `canton`, `language` of the item
- `prompt`: the question to Apertus ("What does 'mayen' mean in Valais French?")
- `modelOutput`: Apertus's card text
- `score`: share of in-scope verdicts that were "Sounds right" (1 = confirmed, 0 = all flagged). With no in-scope player, use all players and mark `detail.inScope = 0`
- `outcome`: `right` or `wrong`; `reason` from the most common chip
- `detail`: `{ item, kind: "seeded|open|planted", verdicts: {ok, wrong, unsure}, inScope: n, auto, fixes }`

**Scoring** (keeps it fun, pays for honest verdicts)

| Event | Points |
|---|---|
| Any verdict, including "No idea" | +20 (curiosity, you learned something) |
| Seeded or planted card: your verdict matches the truth | +100 |
| Open card: your verdict matches the in-scope majority (or the whole room if no one is in scope) | +100 |
| Your "Not quite" fix is echoed by another player, or equals the seed term | +50 |
| First player to flag a card the room then confirms as wrong | +25 |
| Apertus (`awardApertus`) | +50 per player who said "Sounds right" on a card that was in fact right, +100 per player fooled on a wrong card |

There are no negative points. "Flag everything" earns the match points only when the room agrees. With 25% planted cards it is a coin flip, so it is not a strategy. Newcomers always score 20 per round and 100 when they follow the local, which is a real skill ("listen to the person from here").

**End-of-game screen.** "Apertus told you 4 things. 3 held up. You caught 1 mistake and Léa from Valais gave the right word." The same screen as the podium, shown on the big screen.

**What the newcomer gets.** A card in their language, a button that says "No idea", and a reveal that teaches them. That is learning Switzerland from Apertus with a built-in doubt.

The risk: players learn something wrong when Apertus is wrong and no truth exists (open cards). Mitigation: the reveal always labels open-card claims as "Apertus says, nobody checked yet", and the share of open cards stays small (25%). No topics with consequences (law, health, voting), per the concept's principles.

## 5. Scoring that rewards people

The roadmap already holds the principle: "Scoring serves the data". Today, people score against each other and Apertus, but few rules reward helping the room. Proposals, per game:

| Game | Today | Change | Why it is good data |
|---|---|---|---|
| Not From Here | +100 find the bot, +50 trusted as human, Apertus per fooled voter | Add **Most human**: the writer who got the fewest suspicion votes gets +50 more (ties share). Add **Detective streak**: +25 for finding the bot two rounds in a row | Pays writers for real speech, not for sounding robotic (the roadmap's rule). Does not pay for fooling by being fake |
| Bluff | +100 truth, +50 per friend fooled, +100 Apertus fooled | Difficulty weight on the truth: Easy 100, Medium 120, Hard 150. A "hint used" costs 25. "New to me" tap +10 | Hard rounds are higher stakes, so a lucky newcomer guess still feels good, and the self-report feeds calibration |
| Where Are You From? | Subject gets half the average guess | Add **Local hero**: if a newcomer's guess is within 50 km, +25 bonus. Keep points by distance | A forgiving rule for people who cannot hear dialect |
| Cliché | +50 per matching player, Apertus +50 per predicted answer | Add **The room's secret**: +25 for players whose answer was shared by 2 or more but not in Apertus's top 3 | Pays for the consensus the model misses, the real finding. Today a match with Apertus's top 3 also pays the player the same, so it does not distinguish |
| Lost in Translation | Authors get 0 (`points: 0`); matchers +100 | Authors get +30 per friend who could not match it, only if at least one friend did (the **fair trap**) | Pays for sentences that break translation but are still fair. Same rule as Stump the Bot's asker |
| Tour Guide | See 4.5 | | |

Team layer: the podium already shows the Apertus score next to the players (`apertusScore`). Make "The room 740, Apertus 390" the headline of every game, and count it in the shared history on `/me`. That gives the newcomer a result that does not depend on knowing anything. It is a share of the table, not a rank.

What I would not do: pay for taking Apertus for human or for sounding like Apertus (roadmap warns against this), pay for submission alone in free-text games (junk), or show per-player knowledge rankings (shames newcomers).

## 6. Phased plan

Each phase ships on its own. The schema is the single `drizzle/0000_init.sql`, regenerated with `db:generate` after each schema change. No migration files.

### Phase 0: stop the bleeding (done)

Only logic and content. No schema change, no client change. Built as follows.

| Area | What was built |
|---|---|
| Module | `src/server/games/coverage.ts`: `languagesOf`, `canKnow`, `fairExpressions`, `orderCliches`, `placeFit`, `writersFor` |
| Bluff (`bluff.ts`) | `fairExpressions` draws only items someone in the room can know, easiest first and hardest last. A room that tells us nothing gets the lowest tiers. So a ZH room gets no Romansh word above tier 0, and a person from `GR` anchors the rare Romansh words |
| Impostor (`impostor.ts`) | `writersFor`: locals first, then speakers of the place's language, up to 7. Others vote, unless fewer than 2 fit (`MIN_WRITERS`), then the next player in rotation writes. `admitWriters` takes a `fits` filter so a late joiner who does not fit votes |
| Cliché (`cliche.ts`) | `orderCliches`: the players' cantons first, then `outsider` items, then the rest. This also fixes a small bug: a player without a canton put `null` in the home set, so every general cliché ranked as "home" |
| Content | `tier` (0 to 3) on all 294 expressions, `outsider` on all 85 clichés (42 true: the 23 canton-free ones and 19 stereotypes anyone knows). Types in `content.ts` |
| Tests | `games.test.ts`: no unguessable Romansh for a ZH room over 200 seeds, GR anchors Romansh, easy-to-hard order and an empty room, locals write first, min 2 writers, cliché order. `edge.test.ts`: a returning stranger votes. `seed.test.ts`: every tier and `outsider` flag set, tiers spread over the languages |

Two details that changed from the plan: the weighted coverage sum was dropped (the boolean "someone can know it" rule is enough until languages are asked at join), and the cap of one Romansh item per game is not needed, because the fair filter already removes Romansh when nobody can anchor it.

### Phase 1: profile languages, host level, item and level on evidence, write as yourself (done)

| Area | What was built |
|---|---|
| Profile | `Profile.languages: Spoken[]` (`src/shared/languages.ts`: `gsw de fr it rm en`, `defaultLanguages(canton, locale)`). Empty means "not chosen"; the server then uses the same guess as the chips. `players.languages` (JSON text), sent in the room profile, `GamePlayer.languages` is always the effective list |
| Join | `ProfileSheet`: a `MultiSelect` of chips, pre-filled from canton and app language, following them until the player touches a chip. Saved in the settings and sent with the profile |
| Coverage | `canKnow` reads `player.languages` (no more canton or locale guess inside the games) |
| Host level | `Level = easy / mixed / expert` (`src/shared/levels.ts`), `start` carries `level`, the room keeps it (`RoomView.level`, so "play again" and the lobby reuse it), `GameContext.level`, logged in the start event. Lobby control sits under the game list. `roundLevels`: easy is all easy; expert is medium then hard; mixed is easy, medium (any number), hard last |
| What a level does | Bluff: tier band per round (easy 0-1, medium 1-2, hard 2-3), always someone in the room can know it, easy also needs 2 in 5 of the room. Cliché: easy is an `outsider` item, later rounds are about a canton someone is from. Not From Here and Where Are You From: situations by topic band (everyday first, humour and bureaucracy last). Lost in Translation: 1, 2 or 3 hops for easy, mixed, expert |
| Evidence | `evidence.item` (seed id, null for player sentences in Lost in Translation) and `evidence.level` (`easy / medium / hard`) on every row, index `(game, item)`. Both in the dataset. The dataset also gets `speaks` on answers, only while the author shares |
| Not From Here | `personasFor`: Apertus poses as a different player each round (their canton, or a canton that speaks their language, or any large canton for an English-only player). Everyone writes as themselves, and the persona's player is always among the writers. The Phase 0 `writersFor` and `placeFit` are gone. Rules, hints, place line, example alt and tagline are rewritten in 4 languages |
| Tests | `roundLevels`, coverage by level and by chosen language, personas, clichés and situations by level, every game's evidence has `item` and `level` |

### Phase 2: flags on every reveal

| Area | Change |
|---|---|
| Schema | `flags` table; `ContributionRole` gets `reviewer` |
| Server | New client message `flag`; `ctx.flag`; roll-up amends `reason` and `detail.flags`; queries for flagged rate per canton and topic |
| Client | "Not right?" button on all five reveals, reason chips, optional fix |
| Findings | A "flagged by locals" card, filter on `level` so easy-item failures are shown on their own |
| i18n and tests | Reason chip names in four languages. Tests: one flag per player, weighting query, consent for `fix` |

### Phase 3: Tour Guide

| Area | Change |
|---|---|
| Content | `traditions.json` imported in `content.ts`; 25 hand-written planted claims; `reviewed` pass on traditions (licence: summaries only) |
| Server | `games/tour.ts`; `shared/games/tour.ts`; `GAME_IDS` gets `tour`; `tour.judge` prompt; scoring per 4.5 |
| Client | Card, verdict and reveal views, how-to rules and example round |
| Tests | Unit: scoring table, planted cards excluded from Apertus score, no negative points; bot run in `e2e.ts` |

### Phase 4: calibration from real results

| Area | Change |
|---|---|
| Schema | `item_stats` counters; self-report taps ("I knew it" and the others) stored per contribution |
| Server | Counter upsert in `recordEvidence`; pure `retier(stats, prior)`; applied when a game starts |
| Client | "I knew it / Heard it / New to me" at the Bluff and Tour Guide reveals |
| Ops | A small page or script listing items whose tier moved, items that are dead (both groups at chance) and items that are too obvious |
| Tests | `retier` property tests (monotone in successes, never moves with `n < 20`) |

### Phase 5: more modes and the scoring changes

Spot the Slip and Fact or Fib as round types (they are learn modes that fit Tour Guide's card and verdict phases), Stump the Bot and Sure Thing as probe games per `docs/game-ideas.md`, the scoring table in section 5, optional hint ladder. Each reuses the flag table and `selectItems`.

Order: Phase 0 is done. Next, Phase 1 and 2 together in one release (the level and the flag are the user's two asks), then Phase 3.

## 7. Risks

Risks:

- **Easy rounds flatter Apertus.** Apertus knows the easy words, so an Easy-heavy diet raises its average score. The findings page must stratify by `level` and never average across levels without saying so. This is the main reason `evidence.level` exists.
- **Tier tags are opinions.** 294 hand tags by a few people are biased by their own region. Mitigation: `tierSource`, a native check per language, and Phase 4.
- **Coverage uses self-declared data.** Players may skip the canton and languages. The default (pre-filled from UI locale) is a guess, and `Mixed` must still work with nothing known.
- **Persona leaks.** If the persona town is shown, locals can use it. This is intended, but a very small room (2 players) makes it a guess between two. Check at 2 and 3 players.
- **Learn mode can teach errors.** Only seeded and planted cards are verified. Keep open cards a minority and label them.
- **Planted claims** must be clearly false and harmless. No consequence topics.
- **Privacy.** Spoken languages is profile data. Store it with the player, include it in the dataset only with `share`, and add it to the export and delete paths in `queries.ts`.
- **Seeds are unreviewed.** All 294 expressions and 37 traditions are `reviewed: false`. A learn game that teaches from them must have a review pass first. Traditions licence is "summaries only, no open licence".
- **Self-report tap and gaming.** "I knew it" is cheap to click. It only feeds the tier, never the score.

## 8. Decisions and remaining questions

Decided by the user:

1. **Not From Here:** "write as yourself". Everyone texts as they really do. Apertus poses as one player's canton or language (section 3.7, option A with the persona rule).
2. **Default level:** Mixed. The host can pick Easy, Mixed or Expert.
3. **Tour Guide:** yes, with about 25% trap cards, labelled as traps at the reveal.
4. **Languages at join:** chips pre-filled from canton and app language, editable.

Remaining questions:

1. **Tagging reviewers:** who can check the tiers for Romansh, Italian and Swiss German? The Phase 0 tags are one reader's draft. We also want a review pass on traditions before Phase 3.
2. **Findings wording:** should the public findings page show failures on easy items first? It makes a stronger claim and needs the level filter.
3. **Name:** "Tour Guide" is a placeholder. Alternatives: "Class Trip", "Apertus Explains".
4. **Testing:** run 5 or 6 outside people after Phase 1, with a newcomer and a Romand in every group, and keep the best 2 or 3 games.
