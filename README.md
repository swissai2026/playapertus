<p align="center">
  <img src="assets/readme/logo.png" alt="" width="120">
</p>

<h1 align="center">Play Apertus</h1>

<p align="center">
  <b>Party games where one player is an AI.</b><br>
  Catch it, and map what it doesn't know.
</p>

<p align="center">
  <a href="https://apertus-party.leo-c50.workers.dev"><b>Play now →</b></a>
</p>

<p align="center">
  <img src="assets/readme/home.png" alt="The Play Apertus home page: party games where one player is an AI" width="900">
</p>

## The problem

> Sovereign AI is open to the people, but it is not yet built by the people.

Switzerland has its own open language model, [Apertus](https://huggingface.co/swiss-ai). People can use it,
but they have no simple, fun way to see where it fails *for them*: their dialect, their canton, their jokes,
their way of saying things. 74% of the people asked in the Swiss National AI Dialogue want answers specific
to their canton. Nobody has a map of where Apertus is not there yet.

Facts can be looked up. What only people can judge is how they really speak. **Everyone is the expert of
their own way of speaking.**

## Our answer

Friends meet around one big screen and join with their phones from a QR code, with no account. Apertus
plays with them: it bluffs, guesses and pretends to be local. When it slips, the room laughs, and the slip
becomes a data point on a public map of what Apertus knows about Switzerland.

1. **Apertus is a player.** It is not a chatbot added to a survey.
2. **Its mistakes are the fun part.** The game rewards answers that are easy for people and hard for the model.
3. **Every round adds to a shared picture.** Each round goes to an open dataset that anyone can download, and every new Apertus version can be tested again.

<p align="center">
  <img src="assets/readme/big-screen.png" alt="Cliché on the big screen: Apertus's guesses with their probabilities beside what the players said" width="760">
</p>

## The games

| Game | How it works |
|---|---|
| **Not From Here** | Everyone texts the way they really do. One of you is Apertus. Find it. |
| **Bluff** | A real local word. Invent fake meanings. Apertus guesses for real. |
| **Where Are You From?** | Write a line your way. Apertus and your friends guess your canton on the map. |
| **Cliché** | Fill the blank, then see what Apertus thinks everyone says, with its true probabilities. |
| **Lost in Translation** | Your sentence travels through the Swiss languages. Can you still recognise it? |
| **Sounds Right?** | Apertus explains something Swiss. Does it sound right? Some cards are traps. |
| **Data Museum** | A masterpiece rebuilt from its pixels. Name it before it appears. Apertus only gets the numbers. |

There is also a **Daily challenge**: one minute, one puzzle, the same for everyone.

## The data

Every round feeds the [Data page](https://apertus-party.leo-c50.workers.dev/data): a live map of how well
Apertus knows each canton, where it confuses one region for another, which topics it misses, and how the
model sizes and versions compare. Players choose if their answers go to the commons. The whole dataset is
open and downloadable.

<p align="center">
  <img src="assets/readme/data.png" alt="The Data page: a map of how well Apertus knows each canton, with its mix-ups drawn as arcs" width="900">
</p>

## Five styles

Each style changes the layout, type, shapes and motion, not only the colours. All of them have light and
dark modes, in English, French, German and Italian.

<p align="center">
  <img src="assets/readme/styles.png" alt="The home page in the five styles: Fête, Swiss, Retro, Chalet and Advent" width="900">
</p>

## How it is built

- **Cloudflare Workers** serve the app and the API. Each party room is a **Durable Object** that holds the game and syncs every screen in real time over WebSockets.
- **D1** with **Drizzle** stores the evidence that the Data page and the open dataset are built from.
- **React**, **Vite**, **Tailwind CSS v4** and **Motion** run the client, with a small synthesised sound engine and music.
- **Apertus** (v1 and v1.5, 8B and 70B) through the [Public AI](https://publicai.co) API. Cliché reads the model's token probabilities, so its percentages are the model's own.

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
