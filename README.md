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
cp .env.example .env    # then put your own Public AI key in it
./scripts/check-api.sh  # confirms the key works and Apertus answers
```

The gateway is OpenAI compatible: base URL `https://api.publicai.co/v1`, and it
requires a `User-Agent` header on every request as well as the bearer token.
Never commit `.env`; event keys are deactivated after the hackathon.

## Docs

- [Hackathon info](docs/HACKATHON.md) - schedule, challenges, prizes, judging
- [Notes](docs/notes.md)
- [Questions](docs/questions.md)
- [Problem space](docs/problems.md) - ranked problems for the Public AI track
