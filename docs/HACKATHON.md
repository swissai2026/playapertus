# Swiss {ai} Weeks 2026 - Lausanne Hackathon

Sources: [challenges page](https://ai-weeks.ch/2026/challenges?location=lausanne-hackathon),
[event page](https://ai-weeks.ch/2026/events/lausanne-hackathon), opening slides (photos, Dec 4), own notes.

## Event

- **When:** Fri 4 Dec 2026, 09:00 - Sat 5 Dec 2026, ~17:30
- **Where:** Unlimitrust Campus, Route des Flumeaux 42, 1008 Prilly
- **Registration:** https://luma.com/lausannehackathon (free)
- **Focus:** trustworthy, ethical and open AI

## Schedule

### Day 1 - Friday 4 Dec

| Time | What | Where |
| --- | --- | --- |
| 09:00 | Doors open, breakfast | Open Space |
| 10:00 | Welcome words, challenge pitches | Le Studio |
| 11:15 | Team forming | Open Space |
| 12:00 | Lunch | Open Space |
| 14:00 - 15:00 | Expert rounds | Online & in-person |
| 18:00 | Dinner | Open Space |
| 22:00 | Building closes | |

### Day 2 - Saturday 5 Dec

| Time | What | Where |
| --- | --- | --- |
| 07:00 | Doors open | |
| 07:30 | Breakfast | Open Space |
| 09:00 | Q&A on how to submit (optional) | Open Space |
| 09:30 - 10:30 | Expert rounds | Online & in-person |
| 12:00 | Lunch & hacking | Open Space |
| **14:00** | **Code freeze - every team submits its repository** | |
| 15:00 | Science-fair judging (jury visits each table, demo + questions) | Team tables |
| 16:00 / 16:15 | Final pitches on main stage: **5 min per team (3 min pitch + 2 min Q&A)** | Le Studio |
| 17:00 | Jury deliberation & award ceremony | Le Studio |
| 17:30 | Awards & apéro | Open Space |

## Evaluation criteria

1. **Technical functionality & AI** - does it work? Technically sound and reproducible?
2. **User experience** - intuitive, useful, easy to use?
3. **Agentic depth** - do autonomous agents handle complex logic?
4. **Originality & fun factor** - novel, surprising, creatively engaging?
5. **Potential & market impact** - relevant problem? Can it grow beyond the hackathon?

## Prizes

| Prize | Reward |
| --- | --- |
| TCS challenge | CHF 1'000 |
| Public AI challenge | CHF 1'000 + session with founder (web: dinner with the Apertus / Public AI team + fast track into the contributor community) |
| Apertus - best use of the model (any challenge) | CHF 1'000 |
| Groupe Mutuel | 5 hours of coaching |
| ElevenLabs | Each team member: 3 months Scale tier ($897 value, 1.8M credits/mo) |

## Expert support

- Max 15 min per session. Come with a specific problem, question or blocker.
- Book via the booking link / QR code on the slide. Online or in person at the expert area.
- Slots: Fri 14:00-15:00, Sat 09:30-10:30.
- Experts seen on the slide:
  - **Katka Letzing** - Co-initiator/CEO Swiss {ai} Weeks, Kickstart Innovation (business models, pitching, communications, leadership)
  - **Michele Romano** - Senior AI Architect, Panter (AI architecture, Public AI, Apertus)
  - **Marco Zerauschek** - Innovation & Project Manager, Trust Valley / EPFL Innovation Park (innovation, startups, trust, business models)
- Other help: support desk, Discord `#ask-the-organizers`.

---

## Challenge 1 - TCS: Building Switzerland's Collective Digital Defense

**Question:** How can we use AI, trusted digital identities and collective intelligence to protect Switzerland from digital threats?

**Problem (web):** Scams, phishing, deepfakes and digital impersonation get more sophisticated, personalized and harder to detect, and most people face them alone. TCS has 1.6 million members and can build Switzerland's largest community-powered digital protection network, extending its trusted assistance from the road into the digital world.

**Task:** Build a working AI-powered prototype that helps people assess suspicious messages, calls and links, and turns individual reports into a shared early-warning system. Prioritize reliability, privacy, usability and responsible AI, especially when you communicate uncertain threat assessments.

### Required flow (slide: "Build an honest verdict and a reason to report again")

1. **Member submits** - email, SMS, link, screenshot, or a description of a call
2. **Verdict engine (MUST)** - clear assessment, honest confidence, official way to verify
3. **Community layer (MUST)** - every check is a report; members see the impact of theirs
4. **Early warning** - new attack waves spotted before they reach the next member

- **Guardrails:** privacy by design, accessible for everyone, DE / FR / IT is a plus, Apertus encouraged
- **Bonus idea:** call checker - "who is really calling me?"
- **Key rule:** never say "safe". At most: **"no indications found"**.

### Final advice (TCS)

- AI changes the game of attacks. How can your solution adapt to threats no one has seen before?
- Think about the threat profile of the **next 24 months**, not only today.
- How will members tell the real TCS, Swiss Post or police from a perfect fake?
- **Mentors on site:** Samuel Barbaud, Stefan Flück, Adrian Mühlethaler

### My notes

- Mission statement: "arrive safely"
- Problems: scams are real; any brand is bait; nowhere to quickly ask
- Goal: a system that evaluates the risk -> reduce uncertainty and build trust
- Target demographic: 30+
- TCS provides data on GitHub (check repo)

---

## Challenge 2 - Public AI: Build a public AI service

(Also runs at the Zurich hackathon.)

**Question:** What can you build on public AI infrastructure that you could (or would) never build on a private API?

**Problem (web):** Frontier AI comes from a few private companies, on terms they can change at will. Switzerland built the alternative: **Apertus**, a fully open model trained on public compute at CSCS, served through the Public AI Inference Utility (chat.publicai.co) as public infrastructure. Today the utility serves chat. It does not yet serve the civic applications that justify public AI: services for cantons and communes, schools, libraries and civil society that need transparency, data sovereignty and stable terms.

**Task (slide):** Build a working application or utility feature on Apertus via the Public AI developer API.

- **Build the missing layer** - privacy, transparency, governance. Example from Zurich: *Clausurus* masks personal data before the model sees it.
- **Serve the public** - cantons and communes, schools and libraries, Swiss German and Romansh.
- **Improve the utility** - let users improve the model, or contribute to the open stack itself.

**Think infrastructure:** apps can be built on any API - what does it take to make the API exist and work? Stack: your app -> OpenAI-compatible API -> governance & transparency (what is served, by whom) -> serving & routing (gateway, LiteLLM) -> public compute & open models (Apertus, CSCS). Projects on the serving side are very welcome.

**Why it matters:** your code can ship. The utility is open source and in production; strong work gets merged and deployed, with credit. Same stack serves sovereign models for the Swiss AI Initiative and AI Singapore.

**Judging:** "We judge on public value delivered, not polish."

### My notes

- For the people
- Swiss problem
- Not to do: not agentic (note: conflicts with the general "Agentic depth" criterion - clarify with mentors)

---

## Apertus (cross-challenge prize: best use of Apertus, CHF 1'000)

- **Get it:** platform.publicai.co - models `swiss-ai/apertus-v1.5-8b` and `swiss-ai/apertus-v1.5-70b` - OpenAI-compatible API
- **What good use looks like:**
  - *Play to its strengths* - multilingualism is its top priority. Let Apertus do the language work, with regional nuance.
  - *Core model, not a logo* - Apertus does real work in the demo. Show the model ID in your calls. Other models may take the agent steps.
  - *Measure and tell us* - compare it on your task, name one thing it did worse, share feedback with its developers.

## Sponsors / partners on site

TCS, Public AI, Apertus, ElevenLabs, Groupe Mutuel, Supertext, EPFL Innovation Park, Trust Valley, Panter, Kickstart, Impact Hub Lausanne.
