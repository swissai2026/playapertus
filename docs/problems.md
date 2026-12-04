# Problem space - Public AI track

Phase 1: problems only, no solutions locked. This file combines 6 research
tracks: primary sources, Swiss statistics, contrarian infrastructure ideas,
competition, demo impact and business/funding.

## 1. Key facts that shape the choice

### What Public AI is and what it needs

- Public AI Inference Utility (publicai.co) is a non-profit project fiscally
  sponsored by Metagov. Funders: Mozilla, FLI, Center for Cultural Innovation.
  Public AI Switzerland (publicai.ch) is a cooperative: CHF 100 per member, one
  member one vote.
- Money: about $134k raised on
  [OpenCollective](https://opencollective.com/publicai). Compute is donated
  (AWS, Exoscale, CSCS, Cudo, NCI, Jülich, Infomaniak, PHOENIQS).
- Usage ([progress repo](https://github.com/forpublicai/progress), 16 Nov 2026):
  25B tokens since launch and 6.55B tokens in the last 30 days. **About 17% of
  requests failed** in the last 30 days, and 64% of users are outside
  Switzerland.
- **Tokens are a commodity.** Infomaniak sells Apertus 70B at CHF 0.70/M input
  tokens. Public AI cannot win on "sovereign API" alone. It must win on trust,
  governance, a pooled public utility, free access and a data commons.
- **Their own "help wanted" list**
  ([contributing](https://publicai.co/contributing), GitHub `forpublicai`):
  - evaluation and monitoring
  - telemetry that sends useful data back to the national labs
  - a reputation system based on data contributions ("Plus/Pro")
  - opt-in data flywheel with machine-readable licences, e.g. "Swiss AI may use
    it, OpenAI may not" (publicai.co #15, chat #31)
  - proof of jurisdiction (chat #35)
  - show which model and endpoint served a request (chat #33, #52)
  - community-decided national system prompts (chat #2, #3, open since 2025)
  - national RAG per canton (chat #27)
  - tool use (chat #24)
- **Silent fallback bug** (platform #58): `apertus-v1.5-70b` rejected system
  messages, and the gateway silently answered with SEA-LION. This happened on 8
  of 11 requests.

### Swiss National AI Dialogue results (pre-print, 3 Dec 2026, n=1,314)

[dialogue.publicai.ch](https://dialogue.publicai.ch/) -
[PDF](https://publicai.ch/assets/downloads/SNAD-pre-print-Dec-2026.pdf)

- 91% want AI governed by Swiss public-interest principles.
- 79% want Swiss AI even if a foreign AI is better.
- **74% want answers for their canton.**
- 89% want chat data kept local (46% on-device, 43% Swiss infrastructure).
- 46% want to be asked first, each time, before a human reads their chats. The
  current terms of service default to opt-out instead.
- 70% keep training opt-outs even at a performance cost.
- 41% want a "best guess, clearly labelled" when the AI is not sure.
- 57% want the AI to decline voting recommendations.
- 98% want a human in consequential decisions.
- Sample bias: 70% daily AI users, **only 2 Romansh participants**, few people
  aged 65+.

### Apertus: strengths and weaknesses (for the Apertus prize)

- **Strengths:**
  - 1,811 languages and 40% non-English training data.
  - Romansh: 46k fine-tuning (SFT) examples across 6 varieties, much better than
    comparable models.
  - Fully open data, with robots.txt opt-outs applied retroactively.
  - 262k context window (v1.5).
  - Small edge models: 0.5B, 1.5B and 4B, with MLX and quantized builds.
- **Weaknesses:**
  - **Swiss German has only 2,674 SFT samples.**
  - Hallucinates on about 6-7 of 10 factual questions (PreciseWiki).
  - Tool use and thinking mode cannot run together, and the model is "not
    designed for agentic use".
  - Sometimes claims another provider made it.
  - Far behind Qwen3.5 on reasoning benchmarks.
- **Data protection gap:** v1.0 promised a hash-file output filter for PII
  deletion requests. The v1.5 card says "currently no output filter is
  provided".
- **API limits:** only `/chat/completions`, `/completions` and `/models` exist.
  There are **no embeddings, audio or image endpoints**, even though v1.5
  accepts image and audio input. The API needs a `User-Agent` header. The free
  tier allows 100 requests/min.
- **Prize rules:** Apertus must do real work, the model ID must be visible, and
  the team must name one thing it did worse.

### Already done, so the judges have seen it - avoid

- **PII masking proxy:** Clausurus won the Public AI prize in Zurich 2026.
  Clausus, Schild, Redacta and Velum did the same at Hack Apertus.
- **Data-residency routing gateway:** SRG SSR built one in Zurich 2026.
- **"Explain my official letter":** BriefKlar, Klarbrief, Klartext, SRG.
- **Swiss law RAG:** CertusAI won the 2025 Apertus prize. Also Fedlex Answer.
- **Voting booklet fact-check:** 13+ projects, e.g. Scrutineer, VoteLens.
- **Parliament topic extraction, commune life-event navigator, Amtsposcht,
  easy-language drafting.**
- **Scam detection:** the TCS challenge at this same event.
- **Generic sovereign chat:** Euria, myAI, Lumo, chat.publicai.co.

Full list of about 160 projects:
[HACK_APERTUS.md](https://raw.githubusercontent.com/rnckp/awesome-ai-switzerland/main/HACK_APERTUS.md)

## 2. Ranked problems

Each problem gets a score from 1 to 5 on 8 criteria:

| Criterion   | Question                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------- |
| **Care**    | Do people care? Are there emotion and real statistics?                                      |
| **Clear**   | Can a judge understand it in 15 seconds?                                                    |
| **Wow**     | Is there a live, interactive demo moment that is not a dashboard?                           |
| **Novel**   | Is it new compared with past projects and competitors?                                      |
| **PAI**     | Does Public AI want it, and could it only be built on public AI ("never on a private API")? |
| **Apertus** | Does it show Apertus strengths?                                                             |
| **Agentic** | Does it have real agentic depth (a judging criterion)?                                      |
| **SMART**   | Is it specific, measurable, and achievable by Sat 14:00?                                    |

Maximum total is 40.

| #   | Problem                                                                 | Care | Clear | Wow | Novel | PAI | Apertus | Agentic | SMART | **Total** |
| --- | ----------------------------------------------------------------------- | ---- | ----- | --- | ----- | --- | ------- | ------- | ----- | --------- |
| 1   | Same question, different answer per national language                   | 4    | 5     | 5   | 4     | 4   | 5       | 3       | 5     | **35**    |
| 2   | Switzerland cannot run if US AI access is cut                           | 4    | 5     | 5   | 4     | 5   | 4       | 3       | 4     | **34**    |
| 3   | Public contributions never flow back to improve Apertus                 | 3    | 4     | 4   | 4     | 5   | 5       | 2       | 5     | **32**    |
| 4   | Language barrier at counters and in clinics                             | 5    | 5     | 4   | 2     | 4   | 5       | 3       | 4     | **32**    |
| 5   | Lonely elderly people and exhausted carers                              | 5    | 5     | 5   | 3     | 3   | 2       | 4       | 3     | **30**    |
| 6   | Citizens' voice never changes model behavior                            | 3    | 4     | 4   | 4     | 5   | 3       | 3       | 4     | **30**    |
| 7   | Romansh and dialects die between generations                            | 4    | 4     | 4   | 4     | 3   | 5       | 2       | 4     | **30**    |
| 8   | Nobody can see where an answer came from or whether their data is in it | 3    | 3     | 5   | 5     | 5   | 3       | 2       | 3     | **29**    |
| 9   | Phone scams targeting elderly people                                    | 5    | 5     | 4   | 1     | 2   | 3       | 4       | 4     | 28        |
| 10  | Non-English speakers pay more per thought (token tax)                   | 3    | 4     | 3   | 4     | 4   | 4       | 1       | 5     | 28        |
| 11  | Households lost under the new energy law                                | 3    | 3     | 3   | 4     | 3   | 3       | 5       | 3     | 27        |
| 12  | Hidden political lean inside the model                                  | 3    | 3     | 4   | 5     | 4   | 3       | 2       | 3     | 27        |
| 13  | Is this message really from my commune? (deepfakes, e-ID)               | 4    | 4     | 4   | 3     | 3   | 3       | 3       | 3     | 27        |
| 14  | You cannot verify which model served you                                | 2    | 3     | 4   | 4     | 5   | 2       | 2       | 4     | 26        |
| 15  | AI energy is invisible and does not follow the Swiss sun                | 3    | 3     | 4   | 4     | 4   | 1       | 3       | 4     | 26        |
| 16  | AI-assisted public decisions cannot be replayed later                   | 3    | 3     | 4   | 5     | 4   | 2       | 1       | 3     | 25        |
| 17  | Every commune buys or builds AI alone                                   | 2    | 4     | 2   | 3     | 5   | 3       | 3       | 3     | 25        |
| 18  | The model guesses but does not say so                                   | 3    | 4     | 3   | 2     | 4   | 3       | 2       | 4     | 25        |
| 19  | Professionals bound by secrecy have no lawful AI                        | 2    | 3     | 2   | 2     | 3   | 3       | 3       | 3     | 21        |

## 3. Problem cards (top 8)

### 1. Same question, different answer in DE / FR / IT / Romansh

- **Problem:** A model that leans differently on the same vote or policy
  question depending on the language is a quiet threat to a 4-language
  democracy. Nobody measures this for Swiss languages.
- **Evidence:**
  - A 2026 study on Swiss votes found the same answer across all 4 languages on
    only 50-58% of votes for open models, against 97.9% for GPT-5.4
    ([arXiv 2606.00048](https://arxiv.org/pdf/2606.00048)).
  - Prompt language is the strongest lever on political stance
    ([arXiv 2601.17016](https://arxiv.org/pdf/2601.17016)).
  - SNAD: 57% want the AI to decline voting recommendations.
- **Why public AI:** Romansh has no market, and a fix needs open weights. It is
  a fairness test that a public utility can run in public on every model it
  serves.
- **Demo moment:** Ask one question in 4 languages, and a map of Switzerland
  shows how far apart the answers are. Then apply the fix and watch the gap
  close. The audience can add their own question live.
- **Competition:** One research paper and no product. Fact-check projects exist,
  but none measures consistency across languages.
- **Watch out:** It must not turn into a voting-booklet tool, which is a crowded
  space.

### 2. Switzerland cannot run if US AI access is cut

- **Problem:** Communes, hospitals and emergency services depend more and more
  on US AI, and nobody knows what breaks if that access stops.
- **Evidence:**
  - 74% of European business leaders fear a US "kill switch" (Proton survey).
  - The cantonal data protection commissioners (privatim, Nov 2025) call
    sensitive data in international cloud services "in most cases
    impermissible".
  - The ICC/Microsoft episode.
  - Notfalltreffpunkte (emergency meeting points) exist for exactly the case
    where communication fails, e.g. about 310 in canton Zurich
    ([BABS concept](https://www.babs.admin.ch/dam/de/sd-web/Z8gD79plAgZG/Konzept_Notfalltreffpunkte_de.pdf)).
- **Why public AI:** Open weights can be copied onto a local box, which is
  impossible with GPT or Claude. This is the most literal answer to "what would
  you never build on a private API?".
- **Demo moment:** Pull the network cable on stage, and the service keeps
  working on local Apertus 8B or 4B. Alternative: a "simulate sanctions" button
  replays real workflows on Apertus and shows a sovereignty readiness score.
- **Competition:** No AI-dependence chaos-testing tool exists. Sturmglocke at
  Hack Apertus was a crisis training game, not resilience.
- **This also covers:** your "army" idea, without being military.

### 3. Public contributions never flow back to improve Apertus

- **Problem:** The data flywheel is designed but not built. Swiss German has
  only 2,674 SFT samples. SNAD reached only 2 Romansh speakers. Nobody can say
  on which Swiss tasks Apertus is "good enough", so integrators do not adopt it:
  Liip said "it wasn't ready yet".
- **Evidence:** publicai.co #15, chat #31; "Plus/Pro via data contributions" on
  the contributing page; the Apertus 1.5 report.
- **Why public AI:** Only an open model with open training can take
  contributions back. It directly meets two goals from the slides: "let users
  improve the model" and "measure and tell us".
- **Demo moment:** The room does a blind A/B vote, Apertus against Big Tech, on
  Swiss tasks. A live leaderboard reveals the results. Every vote becomes open
  preference data for the Apertus team.
- **Competition:** Common Voice (speech only), OpenAssistant (dead), CIP (not
  tied to a model). Nothing Swiss exists.
- **Bonus:** This is the evidence engine for the Apertus prize, and it can run
  at the table all afternoon.

### 4. Language barrier at counters and in clinics

- **Problem:**
  - 844k adults are weak in reading, numeracy and problem solving.
  - 27.7% of residents are foreign nationals.
  - Interpreting is not reimbursed by basic health insurance.
  - Children interpret their parents' diagnoses.
- **Evidence:**
  [BFS PIAAC Oct 2025](https://www.admin.ch/fr/newnsb/JrHo0f0D4ssv3Nu8Ee678);
  [BAG on intercultural interpreting](https://www.bag.admin.ch/de/interkulturelles-dolmetschen).
  Ticino already uses Apertus for Ukrainian and Romanian.
- **Why public AI:** Health, asylum and social data cannot go to a US cloud. The
  long tail of languages is exactly what Apertus is built for.
- **Demo moment:** "Who here speaks a language we did not prepare?" A volunteer
  describes a symptom, and the doctor gets a structured note.
- **Competition:** Letter explainers are crowded. Live interpreting at a counter
  is open.
- **Risk:** The API has no audio endpoint, so voice needs our own speech model.

### 5. Lonely elderly people and exhausted carers

- **Problem:**
  - 161k people have dementia, rising to 286k.
  - 600k family carers.
  - 37% of people over 85 are lonely.
  - Volunteers are short.
  - Falls are noticed days late.
- **Evidence:** [BAG on dementia](https://www.bag.admin.ch/de/demenz),
  [Spitex statistics (BFS)](https://www.admin.ch/de/newnsb/LYHUFjvu-TkMtM87xxZ-f),
  [swissinfo](https://www.swissinfo.ch/eng/aging-society/loneliness-affects-many-seniors-lack-of-volunteers/87644077).
- **Why public AI:** Health data from vulnerable people, and dialect.
- **Demo moment:** A phone on the table calls "Rosmarie, 84" in Swiss German.
  The AI remembers yesterday's call, picks up a "small fall", and the daughter's
  phone buzzes. Then we pull the cable and it keeps talking.
- **Competition:** ElliQ is US-only. Nothing Swiss exists.
- **Risk:** Apertus is weak in Swiss German, there is no audio API, and voice
  latency is high. The emotion is strongest here, but the Apertus fit is
  weakest.

### 6. Citizens' voice never changes model behavior

- **Problem:** 91% want AI governed by Swiss public-interest principles. The
  SNAD results "feed the next Charter", but nothing connects a public decision
  to the model's actual behavior. The community system prompt issues have been
  open since 2025, and a Claritas study shows the Charter only works if
  providers deploy it.
- **Why public AI:** No company lets a binding public vote change its production
  model.
- **Demo moment:** An "Abstimmungsbüchlein" (voting booklet) for AI. A proposed
  rule shows its before/after effect on fixed test prompts, including unintended
  side effects. The room votes, and the change goes live with a public log
  entry.
- **Competition:** CIP Alignment Assemblies and Anthropic's Collective
  Constitutional AI, but neither previews the impact or deploys the result.
- **Swiss angle:** direct democracy for AI.

### 7. Romansh and dialects die between generations

- **Problem:** About 40% of Romansh speakers live outside Graubünden, and there
  are almost no children's media in the 6 varieties.
- **Why public AI:** No company optimises for about 60k speakers. Romansh is
  Apertus's strongest showcase: 46k examples and clearly better than Llama.
- **Demo moment:** A story box tells a bedtime story in Vallader, compared side
  by side with GPT's version, with its errors highlighted.
- **Risk:** No Romansh voice exists, and there is little agentic depth.

### 8. Nobody can see where an answer came from, or whether their data is in it

- **Problem:** Opt-outs stop at training time. The promised PII output filter is
  missing in v1.5. Users cannot trace an answer back to its source.
- **Why public AI:** Only a model with an open corpus allows tracing answers
  back to training documents, in the style of OLMoTrace. Closed models cannot do
  this by design.
- **Demo moment:** The model quotes a Swiss newspaper. On stage, the newspaper
  changes its robots.txt, and the next answer withdraws the quote and names the
  date consent was withdrawn.
- **Competition:** OLMoTrace exists, for OLMo only. The Public AI team has
  floated the idea but has not built it.
- **Risk:** Indexing the corpus is heavy work (SMART 3).

## 4. Clusters - the top problems connect

- **Glass box** (problems 3, 6, 8, 12, 14, 16): "the public can see into the
  model and steer it". This is the most unique answer to "never on a private
  API" and matches Public AI's own roadmap. Risk: it is abstract, so it needs a
  human story.
- **Resilience** (problem 2, with 4 or 5 as the human face): the cable-pull
  moment.
- **Multilingual fairness** (problems 1, 7, 10, 4): the best match for the
  Apertus prize.
- **Care** (problems 5, 9): the highest emotion, but crowded (scams) or a weak
  Apertus fit (Swiss German voice).

**A strong combination pattern:** a human problem (Care) as the opening story, a
resilience or glass-box property as the "never on a private API" proof, and the
A/B arena (problem 3) as the measurement for the Apertus prize.

## 5. Where your ideas landed

| Your idea                              | Where it landed                        | Note                                                                                                                                            |
| -------------------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Android app for Apertus                | A distribution solution, not a problem | It does not answer "why choose it over ChatGPT". The Apertus Mini 4B edge models make an offline phone possible, which links to problem 2.      |
| Proton-style privacy platform          | Problem 8, Glass box                   | Proton Lumo already offers Apertus 1.5.                                                                                                         |
| Smart home energy assistant (2027)     | Problems 11 and 15                     | About 1,860 local electricity communities (LEGs); feed-in pay moves to market prices on 1 Jan 2027. Existing tools only do billing and control. |
| Army track                             | Problem 2                              | Resilience and sovereignty, not military.                                                                                                       |
| B2B / compliance                       | Problems 17 and 19                     | Strongest fundability case: Köniz pays CHF 800 per seat per year. Weak demo.                                                                    |
| "Sensitive people", not sensitive data | Problems 4 and 5                       | The highest emotion.                                                                                                                            |
| People contributing (dialogue)         | Problems 3 and 6                       | This is exactly the flywheel Public AI wants.                                                                                                   |
| Public AI anonymizing proxy            | Avoid                                  | It already won in Zurich.                                                                                                                       |

## 6. Verify on site

- Does tool calling work on `swiss-ai/apertus-v1.5-70b` through
  `api.publicai.co`?
- Can we get audio or image input to Apertus 1.5 through the API? Today the
  catalog lists it as chat only.
- Can we change serving-side settings or the gateway, or only call the public
  API? This decides whether problems 14 and 16 are possible.
- "Not agentic" (track mentor) against "Agentic depth" (jury): which one wins
  for this track?
- Can one project enter both the TCS and Public AI challenges?
- Who are the Public AI judges, and have they seen Hack Apertus?

---

- childcare
- elderly
- environement
- volenteering

- effective altruism
- ai governance

---

- vulnerable demographic
- something that the judges care
- off the radar

---

- problem specific to a canton or insititution

---

## flip it

- games on the phone for elderly to improve apertus
- gameify
- how can the person give the data also gain?
- majority voting
- open changelog

- make it easier
  - contribute data to public commons
  - understanding the benefits
  - voice data from specific regions making sure the data is labelleded as such

1. you don't need to use ai in the application (maybe too much interating with
   AI), KISS, help them connect with other people, keep their habits and routine

- what data is or is not useful:
  - a lot of generic data is not useful
  - larger patterns are useful
  - useful super specific knowledge (maintain deeper dataset)
    - history of place and people and families
    - support local data sources

- family wikipedia

- what about targetting not only ederly

- instead of a software, build a methodology to make it easy
  - think about the whole lifecycle

- gameify: skeptical, you design bad products, they are not actually fun
  - designing first the fun site
  - don't start from the data, make something fun then add data contributing to
    it

- "come togeather to offer and alternative"

## effective altruism

- donations flows
- donate money or contribute time
- contribution pannel, show the quantitative
  - "help save pandas" vs "saving pandas with help with X..."
- use quantitative to build metrics

- EA people

out of topic
