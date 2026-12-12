# 🚀 Cloud Dynasty: Eclipse

## 📌 What is this project?

**Cloud Dynasty: Eclipse** (Eclipse Engine) is a multi-model opportunity intelligence and decision-validation engine. It helps developers, researchers, and product teams discover, stress-test, rank, and plan 90-day validation pilots for real-world opportunities by treating model disagreement as structured signal rather than noise.

---

## 🎯 Problem Statement

Many users and developers face challenges such as:

- **Echo-chamber brainstorming**: Single-model prompts produce generic, crowded ideas that sound plausible but lack differentiation.
- **Unverified claims**: AI-generated proposals often blur primary evidence with unsupported inference and omit prior-art checks.
- **Self-grading bias**: Models evaluating their own ideas overlook distribution barriers, switching costs, and fatal flaws.
- **No feedback loop**: Ideas are rarely converted into dated, falsifiable predictions or calibrated against real-world outcomes.

---

## ✨ Features

- **9-Stage ECLIPSE Master Loop**: Runs Blind Cast, Dissent Map, Value-Chain Inversion, Evidence & Prior-Art Audit, Non-Author Cross-Examination, Weighted Scoring, Falsifiable Bets, Brier Calibration, and a 90-Day Buildability Gate.
- **Real & Simulated Execution Modes**: Supports offline deterministic simulated council runs (`mock=1`) as well as live server-side model calls via `@google/genai` (`gemini-4-hydrogen` with Google Search grounding) and `config.json` (Anthropic / OpenAI-compatible providers).
- **Dynamic Expert Council**: Preserves user-specified professions and adds core council roles (Opportunity Scout, Evidence Auditor, Contrarian & Red Team, Customer & Delivery Lead).
- **Transparent Dual Scoring**: Computes an 8-factor weighted **Opportunity Score** (with uncertainty penalty and safety hard-stop gate) alongside **ECLIPSE Alpha** (`survival × (0.35 + 0.65 × rarity) × (1 − 0.5 × (kill − 1)/4)`).
- **Evidence Grading & Safety Flags**: Grades claims `A / B / C` with clickable grounding sources when live search runs, and flags sensitive domains (health, finance, legal, critical infrastructure, minors, employment).
- **Falsifiable Bet Ledger & Brier Calibration**: Tracks dated predictions with pass/fail thresholds and recalibrates model weights via Brier error only when human-reported outcomes resolve.
- **Live Streaming UI & Exports**: Streams all 9 stages over Server-Sent Events (SSE) and exports full Opportunity Registers and Audit Reports in Markdown (`.md`) and JSON (`.json`).

---

## 🛠️ Tech Stack

- **Runtime**: Node.js 22+ (native TypeScript execution)
- **Backend**: Express, TypeScript, Server-Sent Events (SSE)
- **AI SDK**: `@google/genai` (`gemini-4-hydrogen` + Google Search grounding), plus optional Anthropic / OpenAI-compatible HTTP adapters
- **Frontend**: HTML5, CSS3, Vanilla JavaScript (`ui/index.html`)
- **Storage**: In-memory structured store (`Map` / `Array`) for bets, calibration history, and audit logs

---

## 📥 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/Vedrathod21/eclipse-ai-engine.git
   cd eclipse-ai-engine
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables (optional, for live models)**
   Copy `.env.example` to `.env` or set environment variables on the server:
   ```bash
   GEMINI_API_KEY=your_gemini_api_key
   ANTHROPIC_API_KEY=your_anthropic_api_key
   OPENAI_API_KEY=your_openai_api_key
   PORT=3000
   ```
   Optionally copy `config.example.json` to `config.json` to configure multiple model families.

4. **Start the server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

---

## 🚀 How to Use

1. Fill in the **Input Contract & Execution Scope** form (`Domain / Task`, `Objective`, `Geography`, `Professions / Expertise`, `First-Customer Type`, `Constraints`, and `Risk Tolerance`).
2. Select **Simulated council (offline demo)** to test the full 9-stage workflow deterministically, or **Live server models** when server API keys are configured.
3. Click **Run 9-Stage Loop** to stream live progress, model roster status, dissent clusters, graded evidence, ranked opportunities, and 30/60/90-day buildability plans.
4. Resolve bets in the **Falsifiable Bet Ledger** once real-world outcomes are observed to update per-model Brier calibration weights.
5. Click **Export Report** (Markdown or JSON) to download the complete Opportunity Register and Audit Report.

---

## 🏗️ Project Architecture

The project follows a modular architecture:

- **Input Layer** (`ui/index.html`, `src/types.ts`): Captures the structured Input Contract (domain, objective, geography, professions, constraints, risk tolerance, run mode) and displays live server provider status without exposing secrets to the browser.
- **Processing Layer** (`server.ts`, `src/models.ts`): Handles HTTP/SSE endpoints (`/api/status`, `/api/run`, `/api/ledger`, `/api/resolve`, `/api/export`), manages server-side adapters for `@google/genai`, Anthropic, OpenAI-compatible endpoints, and deterministic mock models, and tracks real vs. simulated roster status.
- **Logic Layer** (`src/loop.ts`, `src/ledger.ts`): Executes the 9-stage ECLIPSE Master Loop (clustering, Jaccard similarity, value-chain inversion, A/B/C evidence grading, non-author cross-examination, 8-factor Opportunity Score & Alpha calculation, safety flags, Brier calibration, and 90-day buildability gates).
- **Output Layer** (`ui/index.html`, `server.ts`): Streams stage events via SSE to the workbench UI, renders the ranked opportunity register, dissent map, evidence table, calibration history, and audit log, and exports Markdown/JSON reports.

---

## 💡 Why use this project?

- Separates **model opinion** from **graded evidence** (`C`-only hypotheses are flagged `HOLD` rather than promoted as validated opportunities).
- Enforces **non-author cross-examination** so proposing models never grade their own ideas.
- Keeps scoring formulas, uncertainty penalties, and failed API calls completely transparent in the UI and audit log.
- Bridges high-level brainstorming directly to concrete **14-day concierge tests** and **30/60/90-day milestones**.

---

## ❓ Frequently Asked Questions (FAQ)

### What is this project?
Cloud Dynasty: Eclipse is an open-source multi-model opportunity discovery and stress-testing engine that turns model disagreement, evidence grading, and red-team pre-mortems into ranked, falsifiable 90-day bets.

### Is this project free?
Yes, the software is open-source and free to run locally in simulated mode. Live mode requires your own API keys and may incur provider usage costs based on your chosen models.

### How can I install it?
Install Node.js 22+, clone the repository, run `npm install`, and start the server with `npm run dev` on port `3000`.

### Can developers contribute?
Yes! Contributions, bug reports, adapter improvements, and documentation updates are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

### Is it suitable for beginners?
Yes. Beginners can run the complete 9-stage loop offline using Simulated Mode with zero API keys, and explore the clean TypeScript modules (`src/loop.ts`, `src/models.ts`, `src/ledger.ts`, `server.ts`).

For more answers, see [FAQ.md](FAQ.md).

---

## 🤝 Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

---

## 🐛 Issues and Feedback

Found a bug or have a feature suggestion? Open an issue using our template at [.github/ISSUE_TEMPLATE/bug_report.md](.github/ISSUE_TEMPLATE/bug_report.md).

---

## 📄 License

This project is open-source. Please check the repository license terms before commercial redistribution.

---

## ⭐ Support

If you find **Cloud Dynasty: Eclipse** useful, consider starring the repository, sharing feedback via GitHub Issues, or connecting with the author in [AUTHOR/ABOUT.md](AUTHOR/ABOUT.md).
