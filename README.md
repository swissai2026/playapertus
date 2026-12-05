<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/swiss-ai-weeks-white.svg">
    <img src="assets/swiss-ai-weeks-dark.svg" alt="Swiss {ai} Weeks" height="40">
  </picture>
  &nbsp;&nbsp;&nbsp;&nbsp;
  <img src="assets/public-ai.png" alt="Public AI" height="40">
</p>

# Hackathon

Swiss {ai} Weeks 2026 - Lausanne Hackathon (4-5 Dec 2026).

**Track:** Public AI - build a public AI service on Apertus via the Public AI developer API.

## Setup

```bash
cp .env.example .env              # add your Public AI key
source .env
./scripts/ask.sh "Hello Apertus"  # one question, plain curl
```

The API is OpenAI-compatible (`$PUBLICAI_BASE_URL`, bearer token) and needs a
`User-Agent` header. Never commit `.env`; event keys are deactivated after the
hackathon.

## Docs

- [Concept](docs/concept.md) - start here: problem, conclusions, game ideas, demo
- [Hackathon info](docs/HACKATHON.md) - schedule, prizes, judging, our track
- [Context](docs/context.md) - Public AI, Apertus, past projects to avoid
- [Research](research/findings.md) - live test results and what we explored
