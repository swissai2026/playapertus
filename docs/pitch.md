# Pitch

What we say, not how we show it. Each part: one line to remember, then the points. Numbers are listed with their source in [Sources](#sources).

## One line

> Apertus is missing the one kind of data you cannot download. We turn its mistakes into a party game, and every round gives it Swiss human judgment it never had.

## Hook

- The room plays one round of Not From Here: three texts, one is Apertus pretending to be from Zurich.
- Reveal: "Bestell mir en Chuchi!" (= "order me a kitchen").
- Turn: "Funny. But why does it not know? Who taught it to talk?"

## Problem

**Apertus is missing the one kind of data you cannot download: how Swiss people sound, joke and judge.**

- Why it cannot be scraped: Apertus learned from the web, and this data is not on the web.
- Two kinds of knowledge:
  - **Facts** (what a word means, where a festival takes place): already online, in Wikipedia and dictionaries. Pre-training picks them up, and it gets better with each version.
  - **Subtlety** (how we sound, joke, judge; what feels natural; what gives a region away): not written anywhere. It lives in people.
- Subtlety comes from fine-tuning and preference data, which needs human judgment.
- Apertus 1.5 used **no user data and no human feedback** for training. Its preference prompts come from a US dataset, and its synthetic training data comes from Chinese and US models.
- So Switzerland's own AI learned how to behave without Swiss people.
- Problem vs objective:
  - Problem: no Swiss human judgment in Apertus, and no simple way for people to give it.
  - Objective: make Apertus better, with data from the people it serves.

## Data that supports the problem

- **Training (EU AI Act summary):** 17 trillion tokens; "the amount of data per language reflects the natural frequency of web data". User data: No. Human-labelled or human-feedback data: No.
- **Where it fails (our tests, about 300 calls on Apertus 1.5 70B):**
  - Language and culture probes: 39% wrong, 56% wrong or partly wrong. Natives can judge 95% of them in under 30 s.
  - Five Swiss German dialects (Zurich, Bern, Basel, Valais, St. Gallen) came back as the same sentence.
  - "In Vaud, as in Geneva, people say quatre-vingts" (they say huitante). "Poutzer" = to brag (it means to clean).
  - A sarcastic "thanks for the 11 pm washing machine, I slept great" read as sincere.
  - Romansh identified as Swiss German, with 95% confidence.
- **The field agrees (Swiss Data Alliance whitepaper):** training data for Apertus "must be trusted and compliant and reflect the pluralism of our society", and AI-ready data needs governance "through Data Commons".

## Insight

**Every AI app needs the model to be right. Ours needs it to be wrong.**

- When the model is wrong, the room laughs, and a local knows exactly why.
- That laugh is a judgment only a local can make: the data Apertus is missing.
- We do not hide the purpose: players know they map and improve their own AI.

## Solution

**A party game where Apertus is one of the players.**

- Phones + a big screen, join by QR code, no account, four languages.
- Apertus plays for real: it pretends to be a local, bluffs, guesses where you are from.
- Games that capture subtlety:
  - **Not From Here:** everyone texts the way they really talk; find the bot.
  - **Where Are You From?:** write a line; Apertus and friends guess your canton.
  - **Cliché:** what people really say about a place vs what Apertus thinks.
  - **Lost in Translation:** a saying through a chain of languages.
- Warm-up games (Bluff, Tour Guide) use dictionary words; the value is the room's verdict, not the word.
- Every round lands on a public **data page**: a map of where Apertus knows Switzerland and where it does not.
- Model ID shown, every call logged, every row marked real or simulated.

## Impact

**Every vote is a preference pair: the Swiss data Apertus has none of.**

- What one game gives (from our simulation, 122 games): about 4 rounds, 9 local answers, 23 human judgments.
- Projection: 100 people play 3 games each (parties of 5) = 60 games, about 540 local answers and 1,400 judgments.
- What each piece becomes:
  - written answer = a natural example from a real local (fine-tuning)
  - vote = which answer sounds more human (preference)
  - flag = "this sounds wrong" (evaluation)
  - map = a public Swiss benchmark, per canton, per model version
- The loop: play → open dataset → Apertus team → new version → retest the same rounds → the map changes.
- Who benefits:
  - Apertus team: Swiss preference data and a living evaluation set.
  - People: a fun evening, and a real say in their AI.
  - Public AI: a reason to come back and to join the cooperative.

## Close

- "What if Apertus stops being wrong? Then we have won. The map turns green."
- "Put Switzerland into the training loop. Scan and play."

## Key points to hit

1. The gap: Apertus is missing the one kind of data you cannot download, Swiss human judgment.
2. The distinction: we do not catalogue facts; we capture subtlety.
3. The flip: model errors are the feature.
4. It works: live, real Apertus, model ID visible.
5. It is measurable: judgments that can be counted, open, with a path back into Apertus.

## Q&A

- **What if Apertus gets better?** More web data improves facts, not subtlety. Taste is regional and changes; each version is retested; a stronger bot is a harder opponent; a green map means we won.
- **Is game data good data?** Many votes per round, local voters weighted more, flags on reveals, real and simulated rows marked apart.
- **Can Apertus train on it?** Apertus excludes ShareAlike licences. Player data is the players' own work, so it can be CC BY or CC0, kept apart from the Wiktionary seed (CC BY-SA).
- **Privacy?** Anonymous by default, shared only by choice, no login, export and delete at any time.
- **Why a game, not a survey?** People come back and bring friends. Games have labelled data at scale before (ESP Game); crowdsourced Common Voice is already in Apertus training data.
- **Agentic depth?** Apertus plays, writes rounds, checks its own answers and classifies why it was caught.
- **Is the data page real?** Apertus answers are real; the players are simulated until real people play. Every row says which.
- **Long term?** Public AI cooperative, schools (learn your culture and how AI is trained), festivals and events.

## Wording rules

- Say "no user data and no human feedback in training". Not "no Swiss data".
- Present the gap, not blame: "Apertus is open, so we could see this gap. Now we can fill it."
- Simulated numbers are "what the map will look like", never "what we found".
- Our test numbers are small samples; native speakers have not checked every example.

## Sources

| Claim | Source | Status |
|---|---|---|
| 17T tokens, web-frequency language mix, no user data, no human feedback, US preference prompts, Chinese/US synthetic data, no ShareAlike | [Apertus 1.5 EU Public Summary](https://github.com/swiss-ai/apertus-legal/raw/main/apertus_1.5/Apertus_1_5_EU_Public_Summary.pdf) (sections 1.3, 2.1, 2.4, 2.5, 2.6) | Verified |
| "reflect the pluralism of our society", Data Commons | [Swiss Data Alliance, AI-ready Data whitepaper](https://www.swissdataalliance.ch/news/neues-whitepaper-zu-ai-ready-data), use case 4.5 | Verified |
| Failure examples and rates | [research/findings.md](../research/findings.md) | Ours, small samples |
| Per-game yield | Local simulation (`app/scripts/simulate.ts`), 122 games | Simulated players, real Apertus |
| 74% want canton-specific answers (Dialogue, n=1,314) | [docs/context.md](context.md) | **Not verified**: dialogue.publicai.ch shows no statistics. Do not use until sourced |
| Swiss German 2,674 SFT samples vs Romansh 46k | [docs/context.md](context.md) | **Not verified**: find the source |
