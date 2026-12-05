<p align="center">
  <img src="assets/readme/logo.png" alt="" width="120">
</p>

<h1 align="center">Play Apertus</h1>

<p align="center">
  <b>Party games where one player is an AI.</b><br>
  Apertus is missing the one kind of data you cannot download. Every round gives it the Swiss human judgment it never had.
</p>

<p align="center">
  <a href="https://playapertus.ch"><b>playapertus.ch →</b></a>
</p>

<p align="center">
  <img src="assets/readme/home.png" alt="The Play Apertus home page: party games where one player is an AI" width="900">
</p>

## The problem

**Apertus is missing the one kind of data you cannot download: how Swiss people sound, joke and judge.**

- Apertus learned from the web, and this data is not on the web.
- **Facts** (what a word means, where a festival takes place) are online. Pre-training picks them up.
- **Subtlety** (how we sound, joke and judge, what gives a region away) is not written anywhere. It lives in
  people, and a model only learns it from human judgment.
- Apertus 1.5 was trained with [no user data and no human feedback](https://github.com/swiss-ai/apertus-legal/raw/main/apertus_1.5/Apertus_1_5_EU_Public_Summary.pdf).
  Switzerland's own AI learned how to behave without Swiss people.
- In [our tests](research/findings.md) it got 39% of language and culture probes wrong, gave five Swiss
  German dialects the same sentence, and said "poutzer" means to brag (it means to clean).

## Our answer

**A party game where Apertus is one of the players.** Every AI app needs the model to be right. Ours needs
it to be wrong: when Apertus slips, the room laughs, and a local knows exactly why.

- Phones and a big screen, join by QR code, no account, four languages.
- Apertus plays for real: it pretends to be a local, bluffs, and guesses where you are from.
- Every vote is a preference pair. A written answer is a natural example from a real local, a vote says
  which answer sounds more human, and a flag says "this sounds wrong".
- Every round lands on a public map of where Apertus knows Switzerland and where it does not, retested on
  each new Apertus version.

<p align="center">
  <img src="assets/readme/big-screen.png" alt="Cliché on the big screen: Apertus's guesses with their probabilities beside what the players said" width="760">
</p>

| Game | How it works |
|---|---|
| **Not From Here** | Everyone texts the way they really do. One of you is Apertus. Find it. |
| **Bluff** | A real local word. Invent fake meanings. Apertus guesses for real. |
| **Where Are You From?** | Write a line your way. Apertus and your friends guess your canton. |
| **Cliché** | Fill the blank, then see what Apertus thinks everyone says. |
| **Lost in Translation** | Your sentence travels through the Swiss languages. Can you still recognise it? |
| **Sounds Right?** | Apertus explains something Swiss. Does it sound right? Some cards are traps. |
| **Data Museum** | A painting rebuilt from its pixels. Name it first. Apertus only gets the numbers. |

## The data

The [Data page](https://playapertus.ch/data) shows how well Apertus knows each canton, where it mixes them
up, and how its versions compare. Players choose if their answers are shared, and the dataset is open.
Every row says which model answered and whether the players were real or simulated.

<p align="center">
  <img src="assets/readme/data.png" alt="The Data page: a map of how well Apertus knows each canton, with its mix-ups drawn as arcs" width="900">
</p>

## How it is built

This prototype runs on Cloudflare (Workers, Durable Objects, D1) with React, and calls Apertus through the
[Public AI](https://publicai.co) API. The goal is to host and run all of it in Switzerland. The lobby and
question music were made with [ElevenLabs](https://elevenlabs.io).

## Run it locally

```bash
cd app
bun install
cp .dev.vars.example .dev.vars    # add your Public AI key
bun run db:migrate
bun run dev
```

Checks: `bun run lint`, `bun run typecheck`, `bun run test`. Deploy with `bun run build && npx wrangler deploy`.

## More

- [Pitch](docs/pitch.md): problem, solution, impact, numbers and their sources
- [Concept](docs/concept.md): the problem, the three ideas and the game ideas
- [Difficulty](docs/difficulty.md): levels, room coverage and the two game families
- [Roadmap](app/ROADMAP.md)
- [Research](research/findings.md): live test results

---

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/apertus-white.svg">
    <img src="assets/apertus-dark.svg" alt="Apertus" height="32">
  </picture>
  &nbsp;&nbsp;&nbsp;&nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/swiss-ai-weeks-white.svg">
    <img src="assets/swiss-ai-weeks-dark.svg" alt="Swiss {ai} Weeks" height="32">
  </picture>
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="assets/public-ai.png" alt="Public AI" height="32">
  &nbsp;&nbsp;&nbsp;&nbsp;
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/elevenlabs-white.svg">
    <img src="assets/elevenlabs-dark.svg" alt="ElevenLabs" height="24">
  </picture>
</p>

<p align="center">
  Built at the Swiss {ai} Weeks 2026 Lausanne hackathon, Public AI track.<br>
  <a href="LICENSE">MIT License</a>
</p>
