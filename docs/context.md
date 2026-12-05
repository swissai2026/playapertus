# Context: Public AI, Apertus, what exists

## Public AI

- Mission: "AI that belongs to its citizens", AI as "public infrastructure like parks, trains, or electricity", communities "build, own, and govern AI together".
- Inference Utility (publicai.co): non-profit, fiscally sponsored by Metagov, about $134k raised, compute donated (AWS, CSCS, Exoscale, Infomaniak...). Public AI Switzerland (publicai.ch) is a cooperative (CHF 100, one member one vote).
- Usage: 25B tokens since launch, about 17% failed requests in a recent month, 64% of users outside Switzerland.
- Tokens are a commodity (Infomaniak sells Apertus 70B at CHF 0.70/M input). Public AI must win on trust, governance and a data commons, not on price.
- Open needs on GitHub (`forpublicai`): national data flywheel with opt-in licences (publicai.co #15), community system prompt for Switzerland (chat #2, 13 comments, no revision since Sept 2025), national RAG per canton (#27), citation and link-out (#15), which endpoint served a request (#33), proof of jurisdiction (#35), advertising stack to fund free use (#28), credit system for libraries.
- Silent fallback bug (platform #58, closed): the 70B rejected system messages and the gateway answered with another model.

## Swiss National AI Dialogue (dialogue.publicai.ch, n=1,314, Dec 2026)

A one-off questionnaire + Apertus interviewer that turns each person's view into a quote. Nothing comes back to the participant.

- 91% want public-interest governance; 79% prefer Swiss AI even if foreign is better.
- **74% want answers specific to their canton.**
- 89% want chat data kept local; 46% want to be asked before a human reads their chats.
- 41% want a clearly labelled best guess when the AI is unsure; 57% want it to decline voting advice.
- Only 2 Romansh participants, few people over 65.

## Apertus 1.5

- Strengths: 1,811 languages, 40% non-English data, fully open data and weights, 262k context, Romansh 46k SFT samples.
- Weaknesses: Swiss German only 2,674 SFT samples, hallucinates on many factual questions, tool use and thinking cannot run together, weak at agentic use.
- API: `https://api.publicai.co/v1`, OpenAI-compatible, only chat/completions, completions, models (no embeddings, audio, images). `User-Agent` header required. Models `swiss-ai/apertus-v1.5-70b` and `-8b`. Supports logprobs and tool calling. Put instructions in the user message if a system message fails.

## Already done at past hackathons (avoid)

About 160 Apertus projects ([list](https://raw.githubusercontent.com/rnckp/awesome-ai-switzerland/main/HACK_APERTUS.md)). Crowded: PII masking proxies (won Public AI in Zurich), data-residency gateways, official letter explainers, Swiss law RAG, voting-booklet fact-checkers, parliament classifiers, expert factuality benchmarks (incl. 4-language consistency), archive Q&A, interview coaches, easy-language drafting, scam detection, generic sovereign chat. Anything like "an LLM processes documents" is too common.
