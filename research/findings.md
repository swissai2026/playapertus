# Research: findings and what we explored

## Live tests on Apertus 1.5 70B

About 300 API calls on 4-5 Dec 2026. Small samples; native speakers must check the language examples before using them.

### Facts (trivia)

- 60 claims about towns, food, events, sports, school: 32% wrong, 52% wrong or partly wrong. A local can check 89% of errors in under 30 s.
- Sweet spot (25-60% wrong): cities, small towns, sports, everyday life. Always right: famous anchors (IOC, Gotthard). Always wrong: 2024-25 events.
- Examples: Prilly 3 of 5 facts wrong (population 18,300 vs ~12,000, MUDAC is in Lausanne, M2 does not serve Prilly). Papet vaudois with "sauerkraut and lingonberry jam". Eurovision 2024 won by "Loreen" (it was Nemo).
- Conclusion: usable as a hook, but facts can be looked up, so not a valuable contribution.

### Language and culture (the real gap)

- 41 probes: 39% wrong, 56% wrong or partly wrong. Errors more interesting (about 4/5 vs 3.3 for facts). Native speakers can judge 95% in under 30 s.
- Vaud French: "in Vaud, as in Geneva, people say quatre-vingts" (wrong: huitante); "poutzer" = to brag (it means to clean); "agender" read as non-binary (it means to schedule).
- Swiss German: understands well, writes poorly. Five dialects (Zurich, Bern, Basel, Valais, St. Gallen) came back as the same sentence, twice.
- Ticino: helvetism meanings mostly right; written dialect was a Lombard/Romansh pastiche.
- Pragmatics: read a sarcastic "thanks for the 11 pm washing machine, I slept great" as sincere.
- Messy real input: understood 6 of 8, incl. French-German and Albanian-Swiss German mixes.
- Migrant languages: Portuguese and Albanian fine; Tigrinya was a nonsense loop.
- Language identification: Romansh as "Swiss German" (95%), Frisian as "Dutch" (97%), Vaud French as "Belgium" (85%).

### Playing a local (impostor test)

Prompt: text a friend "I'm 10 min late, order me a drink", as a local.

| As | Apertus wrote | Caught? |
| --- | --- | --- |
| Zurich | "Bestell mir en Chuchi!" (= order me a kitchen) | Yes, and funny |
| Glasgow | "Get me a Buckfast, yeah?" | Likely (cliché) |
| Texas | "Get me a Shiner Bock, y'all." | Likely (cliché) |
| Lausanne | "Je serai en retard 10 min, commande-moi un verre stp ?" | Maybe not |
| Lugano | "Arrivo tra 10 min, ordina già una birra per me!" | Maybe not |

Good mix of caught and passing. Needs a larger test to tune round balance.

### Participation loops

- **Rule replay** (strongest visible effect): the 13th AHV vote in 4 languages gave 4 different wrong answers. One rule ("say when you are not sure") made all 4 say so; one verified entry made FR, IT, DE agree on "3 March 2024, 58.2%".
- **Correction with credit**: a local's correction was used and the person thanked by name, 2 of 2 runs, felt in ~2 s.
- **Will It Know?**: about 3 of 6 answers would surprise a naive player.

### Confidence (logprobs)

- Low confidence is a good error signal: under 60% almost always wrong.
- High confidence is not reliable: about 30% of 90%+ answers wrong ("longest river = Rhône" at 96%); wrong vocabulary at 99%.
- Useful for numbers, not for language. Use `top_logprobs=1` and short outputs.

### Other

- 8B and 70B gave the same answers and the same errors: no "big vs small" mechanic.
- Telephone game through Welsh, Swahili, Hindi, Icelandic, Yoruba: "early bird... second mouse gets the cheese" came back as "the land is barren, yet the smile is enough" (biggest laugh).
- Raw completion works: "Old men at the Prilly café always say..." gave "It's not the cold that hurts you, it's the damp."
- First-token probabilities work as a poll ("typical Swiss job": bank 83%, watch 13%).
- "Grosi" = grandmother: known correctly (the earlier claim it was unknown did not reproduce).

## What we explored and why we moved on

### Path

1. **Problems first**: ranked 19 problems (language inconsistency, sovereignty if US access is cut, contributions never flow back, language barriers, lonely elderly, citizens' voice, Romansh, provenance...). Settled on: sovereign AI is accessible to the people, but not built by the people.
2. **Many solution rounds**, each rejected for a clear reason (below).
3. **Ten research agents** with different lenses (anthropologist, play designer, contrarian, commons economist, ML researcher, educator, hackathon judge, live lab, material probe, linguist).
4. **Convergence**: a party game where Apertus is a player, its errors are the fun, and every round grows a shared map of its gaps. See [docs/concept.md](../docs/concept.md).

### Rejected ideas

| Idea | Why not |
| --- | --- |
| Privacy proxy, routing gateway, letter explainer | Already done, won before |
| Four-language consistency audit | Done (benchmark projects won); an audit, not participation |
| Receipt for every answer (model, cost, location) | A feature any app can add, not a product |
| Energy commons, compute donation, cable pull | Weak Apertus fit, toy demo |
| Unclaimed benefits, citizenship test for Apertus | Mistakes have real consequences; too Swiss |
| Data donation flows, "teach Apertus" sites | Felt like data harvesting |
| People interview the AI / AI as student | Felt dystopian and sad |
| Trivia correction / fact map | Facts can be looked up; Wikipedia exists |
| Speak-and-judge naturalness ratings | Valuable but feels like a chore |
| Confidence-based hand-off | Confidence fails on language errors |
| Small vs big model | Same answers |

### Agent ideas worth keeping in mind

- **Lasting commons run on a date, a place and a role** (anthropologist): events, clubs, schools, not only an app.
- **A ladder of roles** (commons economist): visitor, checker, keeper, rule-maker. A small core of keepers carries most work.
- **Votes weighted by place, not global majority** (linguist): a true local is not outvoted. Keep disagreement.
- **Base rates** (ML researcher): random samples, including correct answers, give a real error rate; hand-picked failures alone do not.
- **Facilitated rooms first** (educator): for excluded groups the barrier is trust and company.
- **Panels by lot** for governance, minority view kept (several agents).
- **A rule that changes behaviour is honest visible impact** (contrarian, judge), more than claiming the AI "got better".
- **Adopt a slice** (play designer, economist, judge): a person or club keeps a town, topic or variety, and is credited.

### Directions map (from the agents)

Discover (find failures) - Decide (rules, priorities) - Teach (undocumented knowledge) - Keep (steward a slice over time) - Use (contribution as a side effect). The chosen concept is mainly Discover, through play, with Keep as the long-term layer and Decide as an optional light layer.
