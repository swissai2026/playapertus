# Game ideas

Output of the mechanics mixer (`scripts/mixer/`, run `uv run mixer.py --top 24 --rubric`), read by a human. The mixer drops nonsense (29 named constraints, 3.7M raw combinations down to 142k) and ranks the rest on fun for a 20-year-old and a 65-year-old, data value, phone plus TV fit, feasibility with a text-only model, and distance from our five games. It is a thinking tool: the ratings are opinions, and the ranking only surfaces candidates. The verdicts below are mine, and they are grounded in the code and the roadmap (stages 1 to 7), not in playtest data, since we have none yet. Treat "build" as "worth a prototype", not as proven fun.

## What we know

- Every implemented game has one shape: a short free-text or one-word box, a vote or a map tap, a reveal where Apertus is the punchline. Voters outnumber writers (`MAX_WRITERS = 7`), so the cheap, scalable roles are tap, slider and choice. Free text is the expensive input.
- The best data comes from places where humans are the reference: how locals write (Impostor), what locals say first (Cliche), where a text comes from (Wherefrom). Scoring already follows "Scoring serves the data": writers are paid for being believed as human, never for being taken for the bot.
- The 65-year-old plays well with: one word, a tap on a map, a yes/no, a slider. They play badly with: typing long sentences under a timer, ranking by drag.
- Apertus 1.5 is text-only, hallucinates on regional facts, is weak in Swiss German, and exposes logprobs. Games must treat its mistakes as the content, and every game needs a fallback when it fails.
- Distinctness matters less than quality. Several of the best ideas below are close cousins of existing games, and are better as round types inside a game we have than as a sixth game.

## Ranked ideas

Verdict scale: **build** (prototype next), **maybe** (good, but a dependency or risk to settle first), **no**.

### 1. Stump the Bot

Mixer: `asker_vs_room | sealed_bets | stump_the_model | player | free_text | dialect_words | cultural`.

**A round.** One player, the Asker (rotating, so everyone gets a turn), writes one short question about their own canton that they think Apertus will get wrong: "What do you call the thing you put on the Fasnacht Sunday table?" Apertus answers it secretly. The other players see the question and each write a short answer, sealed. Everyone then sees Apertus's answer next to the room's, and each local taps whether Apertus was right, partly right or wrong.

**Apertus** is the opponent: it answers with a normal "answer as someone who lives there" prompt. It never knows the room's answers.

**Data.** An adversarial question, a human gold answer set from locals, a model answer, and a locals' verdict on it. This is the highest-value row we can produce: a labelled failure with a human reference.

**Scoring.** The Asker scores only when Apertus is judged wrong and at least half of the other players could answer it (so the question is easy for humans, hard for the model). Answerers score for matching each other (like Cliche), not for matching Apertus. Does it pay for good data? Yes, directly: the Asker is paid for exactly the item we want (easy for humans, hard for the model), and the "humans could answer" clause stops nonsense questions. The risk is gold by consensus: a wrong but popular answer becomes gold. Mitigation: keep the verdict counts, never a single label.

**Verdict: build.** Highest data value in the batch and one sentence to explain ("beat the bot with a question from home"). Cost is one more free-text box per round for one player, so it is cheap on phones and TV. Needs the room to contain a few locals of the same canton to be meaningful; fall back to the Asker's own verdict plus the room's agreement when it does not. It also overlaps Bluff's reveal, so share the voting components.

### 2. Sure Thing (calibration bets)

Mixer: `asker_vs_room | open | calibrated_bets | bettor | slider | everyday_situations | calibration`.

**A round.** A short factual question about Switzerland that has one checkable answer ("Which canton has the most Romansh speakers?"). Apertus posts its answer face down and a confidence from its own logprobs. Every player drags a slider: "how likely is Apertus to be right?" Reveal: the real answer, Apertus's confidence, each player's bet, and a calibration dot on a shared graph.

**Apertus** is a contestant that exposes its own confidence. The 70B supports logprobs on the public API; we read the probability of the first answer token.

**Data.** Logprob versus correctness per canton and topic, plus how well humans predict the model. This is the calibration problem the roadmap findings page wants, and the only batch idea that measures "does it know when it does not know" at scale.

**Scoring.** A proper scoring rule (Brier score on the slider) so honest probabilities win. It pays for good data in the strictest sense: you cannot gain by bluffing a number. Present it as "closest to the truth wins", not as a formula.

**Verdict: build.** Tiny to implement (one slider, one stored answer, one number), works for a crowd of 40, readable by a 65-year-old, and it needs no free text at all. Weak spot is fun for the young: it is a bet, not a joke. Mitigate with the reveal (Apertus 98% sure and wrong is a laugh) and by pairing it with Stump the Bot questions. Needs a gold-answer seed with checkable questions, so it depends on the stage 6 seed data. Do not use questions where the "truth" is contested.

### 3. Photo Postcard (the image idea from stage 5b)

Mixer: `asker_vs_room | hidden_author | accuracy_distance | oracle | photo_caption | places_geography | image_grounding`.

**The constraint.** Apertus cannot see images (the API has chat and completions only). So it never looks at the photo. The game works on text that humans wrote about the photo.

**A round.** A photo of a Swiss place, from an open-licensed set (Wikimedia Commons, swisstopo, with the canton, title and licence stored with the photo). Players look at it and write one line, as they would describe it to a friend ("the lake with the fountain, where we always go after school"). Captions are shown without names. Apertus reads only the anonymous captions, never the photo, and guesses the canton and what the picture shows. Players tap the canton on the map. Reveal: the true place, Apertus's blind guess, each guess's distance.

**Apertus** is a blind guesser: from three human captions it names a canton and gives its clues, the same trick as Wherefrom, except the human text describes a scene instead of being the player's own phrase.

**Data.** Photo and caption pairs in people's own dialect and register, tied to a known place; how well a text-only model recovers place from lived description; which cantons and landmark types it confuses.

**Scoring.** Guessers score by distance (as in Wherefrom). Writers score when the other players' guesses land near the true canton using their caption, so informative captions pay and "nice view" does not. Does it pay for good data? Mostly yes. The risk is gaming: a caption that just names the town ("Lausanne") always wins. Mitigate by banning the place name (reject captions that contain the title or canton name, a simple server check) and by picking photos where the place name is not in the image.

**Verdict: maybe, lean build.** Best ideas for the 65-year-old (photos are universally fun) and the biggest pay-off for the visual pillar of stage 5b. The blocker is the asset pipeline: licence tracking, 40 or so photos with verified canton, and delivery sizes (stage 5b). A cheaper start is to ship a bank of 30 photos, no uploads, and treat user uploads as a later idea. Without a photo bank it does not exist, so the decision is really "do we fund the asset work".

### 4. Spot the Slip

Mixer: `room_vs_apertus | sealed_bets | stump_the_model | saboteur | tap_the_error | humour_wordplay | dialect`, then simplified.

**A round.** Apertus is asked to write a short Swiss German sentence for a canton. The text is shown and every player taps the one word that does not sound like locals there (a standard German leak, a French spelling, a word from the wrong region). Taps are sealed, then shown as a heat strip over the sentence.

**Apertus** is the saboteur only in the sense that its output is the thing under scrutiny. A stricter variant has it deliberately swap one word for a plausible wrong one, but that needs a second call and a check that the swap is real; skip it first.

**Data.** Token-level native judgement of a model's dialect output, per canton: where exactly it sounds foreign. That is far more useful than a thumbs down on a whole answer.

**Scoring.** Taps score for agreeing with the crowd's main tap (match the crowd). Pays for good data when the crowd is locals; with a mixed room the cantons of the tappers matter, so weight by canton and keep per-canton counts. Not gameable by Apertus. Risk is herding: people tap the word they see others tap. Sealed taps fix that.

**Verdict: maybe.** One tap, 20 seconds, clear to a 65-year-old, and the data is the sharpest of the bunch. The weak point is fun for the young, and a room with no local of the sentence's canton, where taps are noise. Fits as a quick round type inside Impostor or Cliche (a "slip round") rather than as a sixth game.

### 5. Fact or Fib

Mixer: `everyone_writes | hidden_author | match_the_crowd | oracle | map_tap | dialect_words | cultural`, changed so nobody writes.

**A round.** Apertus states a local custom or word as fact ("In Valais, Fasnacht starts with a cheese roll"). A fraction of claims are real, taken from the seed data. Players tap on the map where it is true and where it is not, or "never heard of it".

**Apertus** produces the claim in its sincere voice, a deliberate hallucination magnet.

**Data.** Human verdict per Apertus claim per canton, a direct hallucination label. Locals' "never heard of it" is the rarest and most useful signal.

**Scoring.** Match the crowd, with a bonus for the minority who were right when the seed says so. Pays for good data when the seed knows the truth; without that it pays for conformity.

**Verdict: maybe.** Very easy to play and very easy to build (no free text), but it overlaps Bluff and Cliche. Worth it only as a round type, and only when the seed holds the truth for a decent share of claims.

### 6. Pecking Order

Mixer: `asker_vs_room | open | rank_agreement | describer | ranking | dialect_words | tone`.

**A round.** A situation ("you meet your neighbour's grandmother at the Migros"). Apertus writes four greetings in different registers. Players rank them from most to least natural for their canton, sealed. Reveal: the room's order, and where Apertus's own favourite landed.

**Apertus** is a describer and a contestant: it writes the options and says which one it would pick.

**Data.** Preference rankings per canton and register, which is directly usable as preference data and shows whether its idea of "natural" matches locals'.

**Scoring.** Points for ranking close to the room (rank agreement). Pays for good data in regions where there is a real consensus, and rewards herding where there is not. The ranking input is slow for a 65-year-old on a phone.

**Verdict: maybe, lean no as a standalone game.** The data is good and the mechanic is a bit dry; the ranking input is the weakest on small screens. Do it as picking the best of three (a choice, not a drag) inside Impostor's vote, where it costs nothing.

### 7. Foreign Agent

Mixer: `two_teams | secret_role | stump_the_model | player | map_tap | food_customs | cultural`, reduced.

**A round.** Like Impostor, but one human player is secretly told "you are not from here" and a canton to imitate. Everyone writes the prompt answer; the room tries to find both the human fake and Apertus.

**Apertus** is a second impostor, a player in the same box.

**Data.** Non-local imitations of a dialect next to real locals: hard negatives that make a dialect classifier honest. No other game produces them.

**Scoring.** The human impostor scores for not being found, locals for finding them. Does it pay for good data? The fake answers are the data, so imitation effort is rewarded, but the "real" answers lose the "trusted as human" bonus when a fake takes it. Needs care.

**Verdict: maybe.** Great energy for a table of colleagues, high fun for the young. It needs six or more players and a mixed-canton room, so it is the idea most dependent on who shows up. Prototype as an optional room setting on Impostor ("add a human impostor") before making it a game.

### 8. Would You Say That?

Mixer: `everyone_writes | sealed_bets | accuracy_distance | oracle | slider | everyday_situations | dialect`.

**A round.** Apertus writes one sentence "as a person from Bern". Every Bernese in the room drags a slider: "I would say this" from never to always. Others skip.

**Data.** Native acceptability ratings per canton: a scale rather than a tap, but the same signal as Spot the Slip.

**Verdict: no as its own game.** It duplicates Spot the Slip with a worse input (a slider is less decisive than a tap) and has no real game in it: no reveal, no stake. If the slip round proves out, add a slider as a variant there.

### 9. Reverse

Mixer: `everyone_writes | hidden_author | catch_the_bot | player | free_text`. This is the concept's "humans write like an AI, the AI writes like a human".

**A round.** Players imitate the AI; Apertus imitates a human; voters pick.

**Data.** What people think an AI sounds like. That is a different research problem, not ours.

**Scoring.** Paying people to sound robotic is the exact bad incentive the roadmap warns about: it floods the human reference with fake text.

**Verdict: no.** Undermines Impostor's data. Keep "more robotic than the robot" as the badge it already is.

### 10. Pun Court

Mixer: `asker_vs_room | open | fool_the_room | judge | free_text | humour_wordplay | tone`.

**A round.** Players write a pun or an ironic reply, Apertus judges the funniest, the room appeals.

**Data.** Humour ratings from a model, which are unreliable, plus human ratings with a lot of noise.

**Scoring.** Pays for jokes, not for localised data, and Apertus as judge adds a flawed signal on top of a subjective one.

**Verdict: no.** Fun for the young, painful for the 65-year-old when the model misreads irony, and it breaks the "model being wrong is a feature" promise because there is no ground truth to be wrong about.

## Recommended order

1. **Stump the Bot.** Strongest data, simple to explain, one new role (the Asker). Shares the reveal with Bluff.
2. **Sure Thing.** Smallest build, and the only calibration data we will have. Seed the question bank from stage 6.
3. **Photo Postcard,** once the photo bank exists. Decide on the asset work first; it is the one idea whose cost is not code.

Run Spot the Slip, Fact or Fib and Foreign Agent as round types or room options inside existing games before giving them a lobby tile. Drop Reverse, Pun Court, and Would You Say That? as standalone games.

## Reproducing and extending

```
cd scripts/mixer
uv run mixer.py --top 24 --rubric                       # the batch behind this page
uv run mixer.py --top 5 --only apertus=bettor           # pin a dimension
uv run mixer.py --list                                  # every option and its ratings
```

All options, ratings, constraints and the five existing games are plain data at the top of `mixer.py`. Change a rating or add a constraint, and the batch changes.
