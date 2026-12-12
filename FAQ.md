# 🧑‍🔬 Frequently Asked Questions (FAQ)

## General Questions

### What is Cloud Dynasty: Eclipse?
**Cloud Dynasty: Eclipse** is a multi-model opportunity intelligence engine that runs a 9-stage research and stress-testing loop—blind proposals, dissent mapping, value-chain inversion, evidence & prior-art auditing, non-author cross-examination, weighted scoring, falsifiable bets, Brier calibration, and a 90-day buildability gate.

### Why was this project created?
Most AI ideation workflows suffer from herding, unverified claims, and self-grading bias. Cloud Dynasty: Eclipse was created to treat disagreement across models as data, enforce Grade A/B/C evidence discipline, and anchor every surviving idea to a falsifiable real-world test.

### Who can use this project?
Founders, product managers, engineers, researchers, policy analysts, and open-source builders who want a structured, auditable workflow to evaluate new ideas before committing engineering effort.

---

## Installation Questions

### How do I install this project?
1. Clone the repository: `git clone https://github.com/Vedrathod21/eclipse-ai-engine.git`
2. Navigate into the folder and install dependencies: `npm install`
3. Start the server: `npm run dev`
4. Open `http://localhost:3000` in your browser.

### What are the requirements?
- **Node.js 22+** and **npm**
- Optional for live mode: server-side API keys (`GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, or `OPENAI_API_KEY`) configured via environment variables and/or `config.json`.

---

## Technical Questions

### Which technologies are used?
- **Backend**: Node.js 22, TypeScript, Express, Server-Sent Events (SSE)
- **AI Integration**: `@google/genai` SDK (`gemini-4-hydrogen` with Google Search grounding) and HTTP adapters for Anthropic and OpenAI-compatible APIs
- **Frontend**: Self-contained HTML/CSS/JavaScript workbench (`ui/index.html`)
- **Ledger & Calibration**: In-memory store (`src/ledger.ts`) implementing Brier error calibration `(score/5 - outcome)²`

### Can I modify the source code?
Yes. All core stages, scoring weights, model adapters, and UI components are modular and open for customization in `src/loop.ts`, `src/models.ts`, `src/ledger.ts`, `server.ts`, and `ui/index.html`.

### Does it support APIs?
Yes. Both outbound and inbound APIs are supported:
- **Outbound Model APIs**: Gemini (`@google/genai`), Anthropic Messages API, and any OpenAI-compatible endpoint (OpenAI, OpenRouter, Groq, Ollama).
- **Inbound Server APIs**: `GET /api/status`, `GET /api/run` (SSE), `GET /api/ledger`, `POST /api/resolve`, and `GET /api/export?format=md|json`.

---

## Contribution Questions

### How can I contribute?
Fork the repository, create a feature branch, make and verify your changes (`npm run build` and `npm run lint`), and submit a Pull Request. Full steps are documented in [CONTRIBUTING.md](CONTRIBUTING.md).

### How can I report bugs?
Use the GitHub bug report template in [.github/ISSUE_TEMPLATE/bug_report.md](.github/ISSUE_TEMPLATE/bug_report.md) and include reproduction steps, environment details, and logs.

---

## Support

If you need help or want to collaborate:
- Open a GitHub Issue on the repository.
- Connect with the author via the links in [AUTHOR/ABOUT.md](AUTHOR/ABOUT.md).
