<p align="center">
  <img src="assets/readme/logo.png" alt="" width="120">
</p>

<h1 align="center">Play Apertus</h1>

<p align="center">
  <b>Party games where one player is an AI.</b><br>
  Catch it, and map what it doesn't know.
</p>

<p align="center">
  <a href="https://playapertus.ch"><b>playapertus.ch →</b></a>
</p>

<p align="center">
  <img src="assets/readme/home.png" alt="The Play Apertus home page: party games where one player is an AI" width="900">
</p>

## The problem

> Sovereign AI is open to the people, but it is not yet built by the people.

People can use [Apertus](https://huggingface.co/swiss-ai), the Swiss open language model, but they have no
simple way to see where it fails *for them*: their dialect, their canton, their jokes. Facts can be looked
up. How people really speak, only they can judge.

## Our answer

Friends join a party from their phones with a QR code. Apertus plays with them: it bluffs, guesses and
pretends to be local. When it slips, the room laughs, and the slip goes on a public map of what Apertus
knows about Switzerland.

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

Every round feeds the [Data page](https://playapertus.ch/data): how well Apertus knows each canton, where
it mixes them up, and how its versions compare. Players choose if their answers are shared. The dataset is
open.

<p align="center">
  <img src="assets/readme/data.png" alt="The Data page: a map of how well Apertus knows each canton, with its mix-ups drawn as arcs" width="900">
</p>

## How it is built

This prototype runs on Cloudflare (Workers, Durable Objects, D1) with React, and calls Apertus through the
[Public AI](https://publicai.co) API. The goal is to host and run all of it in Switzerland.

## Run it locally

```bash
cd app
bun install
cp .dev.vars.example .dev.vars    # add your Public AI key
bun run db:migrate
bun run dev
```

Checks: `bun run lint`, `bun run typecheck`, `bun run test`. Deploy with `npx vite build && npx wrangler deploy`.

## More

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
</p>

<p align="center">
  Built at the Swiss {ai} Weeks 2026 Lausanne hackathon, Public AI track.
</p>
