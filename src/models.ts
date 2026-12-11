/** Model adapters and registry. Server-side only. Supports Gemini (@google/genai), Anthropic, OpenAI-compatible, and simulated mock mode. */
import crypto from "node:crypto";
import fs from "node:fs";
import { GoogleGenAI } from "@google/genai";
import type { ModelRosterEntry } from "./types.ts";

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface AskResult {
  data: any;
  groundingSources: GroundingSource[];
}

function hashInt(s: string): bigint {
  const hex = crypto.createHash("md5").update(s).digest("hex");
  return BigInt("0x" + hex);
}

async function postJson(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  timeoutMs = 120_000
): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`HTTP ${res.status}: ${txt.slice(0, 200)}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function extractJson(text: string): any {
  const match = /[\[{]/.exec(text || "");
  if (!match) {
    throw new Error("no JSON in reply");
  }
  const start = match.index;
  const slice = text.slice(start);
  try {
    return JSON.parse(slice);
  } catch {
    const openChar = slice[0];
    const closeChar = openChar === "{" ? "}" : "]";
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = 0; i < slice.length; i++) {
      const ch = slice[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === "\\") {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
      } else {
        if (ch === '"') {
          inString = true;
        } else if (ch === openChar) {
          depth++;
        } else if (ch === closeChar) {
          depth--;
          if (depth === 0) {
            return JSON.parse(slice.slice(0, i + 1));
          }
        }
      }
    }
    throw new Error("invalid JSON in reply");
  }
}

function createGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

export const POOL = [
  {
    title: "Energy-aware compute budgets for software agents",
    problem: "Multi-step AI agent loops burn unpredictable tokens and cloud compute without per-task cost or energy ceilings.",
    affectedUser: "Engineering leads running autonomous coding or research pipelines at small and mid-size teams.",
    workaround: "Manual monthly billing alerts and brittle hard-coded step limits.",
    why_now: "Agentic tool loops are moving from single prompts to long-running background jobs.",
    firstUseCase: "CI/CD wrapper that halts runaway agent retries and attributes cost per PR.",
    globalRelevance: "Applies to every software team adopting autonomous workflows worldwide.",
    incumbent: "Cloud provider billing dashboards and basic API rate limits.",
  },
  {
    title: "Water-stress leakage dispatch for municipal utilities",
    problem: "Small and mid-size municipal water districts lose treated water in aging distribution mains before leak alerts reach field crews.",
    affectedUser: "Municipal water operations managers in drought-exposed regions.",
    workaround: "Annual acoustic sweeps and reactive citizen leak reports.",
    why_now: "Low-cost pressure loggers and open weather/demand datasets enable anomaly triage without full SCADA replacement.",
    firstUseCase: "Nighttime minimum-flow anomaly triage sheet for a single district zone.",
    globalRelevance: "Relevant to thousands of resource-constrained municipalities globally.",
    incumbent: "Enterprise SCADA suites (Xylem, Itron) priced out of small-district budgets.",
  },
  {
    title: "Provenance and verification ledger for machine-assisted claims",
    problem: "Compliance and research teams struggle to separate primary-source facts from model-synthesized assertions in reports.",
    affectedUser: "Policy analysts, technical auditors, and regulatory compliance officers.",
    workaround: "Manual spot-checking of citations in spreadsheets and word processors.",
    why_now: "Automated drafting tools have flooded internal briefs with plausible-sounding unverified claims.",
    firstUseCase: "Citation-to-claim diff checker for quarterly compliance or grant submissions.",
    globalRelevance: "Cross-sector verification gap across legal, scientific, and public-sector workflows.",
    incumbent: "General reference managers (Zotero) and manual editorial review.",
  },
  {
    title: "Supply-chain early warning for underserved small manufacturers",
    problem: "Tier-2 and Tier-3 component buyers learn about port, customs, or single-supplier disruptions weeks after large enterprises.",
    affectedUser: "Operations managers at 20-to-200 person precision manufacturers.",
    workaround: "Weekly supplier email check-ins and holding excess safety stock.",
    why_now: "Public maritime, weather, and customs feeds can now be mapped to a simple BOM spreadsheet.",
    firstUseCase: "Weekly risk digest against a 50-SKU bill of materials with alternate supplier leads.",
    globalRelevance: "Small manufacturers form the backbone of global industrial supply chains.",
    incumbent: "Enterprise risk platforms (Resilinc, Everstream) built for Fortune 500 procurement.",
  },
  {
    title: "Low-cost thermal and acoustic inspection kits for cold-chain clinics",
    problem: "Rural clinics and regional pharmacies lose vaccines and biologics to silent compressor drift before alarms fire.",
    affectedUser: "Cold-chain technicians and regional public health clinic coordinators.",
    workaround: "Twice-daily manual thermometer clipboards.",
    why_now: "Commodity BLE sensors paired with predictive compressor-failure heuristics cost under $40 per unit.",
    firstUseCase: "Early compressor-drift alert for 10 regional vaccine storage fridges.",
    globalRelevance: "Cold-chain spoilage affects health systems in every climate zone.",
    incumbent: "Dedicated clinical telemetry vendors with high per-unit hardware contracts.",
  },
  {
    title: "Workforce reskilling pathways tied to verified local employer demand",
    problem: "Vocational training programs teach outdated curricula that do not match actual regional hiring specs.",
    affectedUser: "Regional workforce boards and technical community college directors.",
    workaround: "Annual employer advisory breakfasts and lagging labor statistics.",
    why_now: "Live job-spec parsing and competency mapping allow quarterly syllabus updates.",
    firstUseCase: "Quarterly skill-gap brief for one regional industrial corridor with 15 anchor employers.",
    globalRelevance: "Skills mismatch limits economic mobility in both developed and emerging markets.",
    incumbent: "Static labor-market analytics dashboards (Lightcast) lacking curriculum translation.",
  },
];

export const LONE = [
  {
    title: "Reputation market for model disagreement",
    problem: "Teams running multiple LLMs cannot tell which model is reliably calibrated versus confidently wrong in a domain.",
    affectedUser: "Applied AI engineers and research leads deploying multi-model evaluation.",
    workaround: "Ad-hoc prompt bake-offs on static benchmarks.",
    why_now: "Multi-provider routing is standard, yet Brier-calibrated historical weighting is rarely operationalized.",
    firstUseCase: "Forecast ledger tracking Brier error per model across weekly product decisions.",
    globalRelevance: "Every organization relying on multi-model decision pipelines needs empirical calibration.",
    incumbent: "Generic LLM eval suites focused on static QA accuracy rather than outcome calibration.",
  },
  {
    title: "Insurance pricing signals from software agent reliability scores",
    problem: "Underwriters lack actuarial failure data when insuring businesses deploying autonomous workflow agents.",
    affectedUser: "Specialty cyber and tech E&O insurance underwriters.",
    workaround: "Blanket exclusions or flat high deductibles for AI-assisted operations.",
    why_now: "Audit logs and kill-switch telemetry make agent failure rates measurable for the first time.",
    firstUseCase: "Standardized reliability audit scorecard for 5 B2B agent vendors seeking E&O coverage.",
    globalRelevance: "Commercial liability frameworks globally are adapting to autonomous software actions.",
    incumbent: "Traditional cyber-security rating agencies (BitSight, SecurityScorecard).",
  },
  {
    title: "Grid-flexibility scheduling for small commercial refrigeration",
    problem: "Independent grocers and cold warehouses pay peak demand tariffs because they lack automated thermal-inertia load shifting.",
    affectedUser: "Independent cold-storage operators and regional supermarket owners.",
    workaround: "Manual thermostat setbacks that risk food-safety temperature thresholds.",
    why_now: "Dynamic utility tariffs and smart sub-meters enable safe pre-cooling within food-safety bands.",
    firstUseCase: "Automated pre-cooling schedule for 3 independent cold-storage facilities during peak tariff windows.",
    globalRelevance: "Commercial refrigeration represents a major flexible load on congested grids globally.",
    incumbent: "Industrial energy-management systems focused on large factories.",
  },
  {
    title: "Accessibility plain-language bridge for municipal permit workflows",
    problem: "Small contractors and residents miss critical municipal permit steps due to dense regulatory jargon and fragmented PDFs.",
    affectedUser: "Independent tradespeople and municipal permit counter staff.",
    workaround: "Repeated in-person counter rejections and paid permit expediters.",
    why_now: "Structured checklists grounded strictly in official municipal code reduce rejection cycles.",
    firstUseCase: "Pre-submission checklist validator for residential solar/heat-pump permits in one city.",
    globalRelevance: "Permitting bottlenecks slow housing, electrification, and small business formation worldwide.",
    incumbent: "Legacy municipal e-permitting portals (Accela) with minimal applicant guidance.",
  },
];

export interface ModelConfig {
  name: string;
  family: string;
  kind?: string;
  model?: string;
  key_env?: string;
  base_url?: string;
}

export class Model {
  name: string;
  family: string;
  kind: string;
  model: string;
  key_env: string;
  base_url: string;
  simulated: boolean;

  constructor(
    name: string,
    family: string,
    kind = "mock",
    model = "",
    key_env = "",
    base_url = "",
    simulated = kind === "mock"
  ) {
    this.name = name;
    this.family = family;
    this.kind = kind;
    this.model = model;
    this.key_env = key_env;
    this.base_url = base_url;
    this.simulated = simulated;
  }

  hasKey(): boolean {
    if (this.kind === "mock") return true;
    if (!this.key_env || this.key_env === "NONE") return true;
    return Boolean(process.env[this.key_env]?.trim());
  }

  rosterEntry(): ModelRosterEntry {
    const keyOk = this.hasKey();
    return {
      id: `${this.kind}:${this.model || this.name}`,
      name: this.name,
      family: this.family,
      provider: this.kind,
      modelId: this.model || (this.kind === "mock" ? "simulated-deterministic" : "unconfigured"),
      mode: this.simulated ? "simulated" : "real",
      status: keyOk ? "ready" : "missing_key",
      error: keyOk ? undefined : `Missing server environment variable ${this.key_env}`,
    };
  }

  async ask(
    task: string,
    prompt: string,
    system = "Reply with valid JSON only. No prose, no markdown fences.",
    options?: { useSearch?: boolean }
  ): Promise<AskResult> {
    if (this.kind === "mock") {
      return { data: this._mock(task, prompt), groundingSources: [] };
    }
    if (!this.hasKey()) {
      throw new Error(`Missing API key env var ${this.key_env}`);
    }
    if (this.kind === "gemini") {
      return await this._rawGemini(prompt, system, options?.useSearch ?? false);
    }
    const rawText = await this._rawOther(prompt, system);
    return { data: extractJson(rawText), groundingSources: [] };
  }

  private async _rawGemini(
    prompt: string,
    system: string,
    useSearch: boolean
  ): Promise<AskResult> {
    const ai = createGeminiClient();
    const modelName = this.model || "gemini-4-hydrogen";
    const config: Record<string, any> = {
      systemInstruction: system,
    };
    if (useSearch) {
      config.tools = [{ googleSearch: {} }];
    } else {
      config.responseMimeType = "application/json";
    }
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
      config,
    });
    const text = response.text ?? "";
    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const groundingSources: GroundingSource[] = [];
    for (const chunk of chunks) {
      if (chunk?.web?.uri) {
        groundingSources.push({
          uri: String(chunk.web.uri),
          title: String(chunk.web.title || chunk.web.uri),
        });
      }
    }
    return { data: extractJson(text), groundingSources };
  }

  private async _rawOther(prompt: string, system: string): Promise<string> {
    const key = this.key_env && this.key_env !== "NONE" ? process.env[this.key_env] ?? "" : "";
    if (this.kind === "anthropic") {
      const r = await postJson(
        "https://api.anthropic.com/v1/messages",
        { "x-api-key": key, "anthropic-version": "2023-06-01" },
        {
          model: this.model,
          max_tokens: 2048,
          system,
          messages: [{ role: "user", content: prompt }],
        }
      );
      return r.content[0].text;
    }
    if (this.kind === "openai") {
      const base = (this.base_url || "https://api.openai.com/v1").replace(/\/+$/, "");
      const headers: Record<string, string> = key ? { Authorization: `Bearer ${key}` } : {};
      const r = await postJson(`${base}/chat/completions`, headers, {
        model: this.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      });
      return r.choices[0].message.content;
    }
    throw new Error(`unknown kind ${this.kind}`);
  }

  /** Deterministic simulated council model so the full 9-stage workflow can be demonstrated offline. */
  private _mock(task: string, prompt: string): any {
    const n = this.name;
    if (task === "cast") {
      const ranked = [...POOL.slice(1)]
        .sort((a, b) => {
          const ha = hashInt(n + a.title);
          const hb = hashInt(n + b.title);
          return ha < hb ? -1 : ha > hb ? 1 : 0;
        })
        .slice(0, 3);
      const loneIdx = Number(hashInt(n) % BigInt(LONE.length));
      const ideas = [POOL[0], ...ranked, LONE[loneIdx]];
      return ideas.map((item) => ({
        title: item.title,
        claim: `${item.title}: ${item.problem}`,
        problem: item.problem,
        affectedUser: item.affectedUser,
        workaround: item.workaround,
        why_now: item.why_now,
        firstUseCase: item.firstUseCase,
        globalRelevance: item.globalRelevance,
        keyAssumptions: [
          `${item.affectedUser} feel sufficient pain to trial a new workflow within 90 days.`,
          `Existing substitute (${item.incumbent}) leaves a clear gap for a focused wedge.`,
        ],
        evidenceNeeded: "Interviews with 8-10 target operators plus baseline cost/time measurements.",
        incumbent: item.incumbent,
      }));
    }
    if (task === "invert") {
      const m = /CONSENSUS: (.*)/.exec(prompt);
      const t = m ? m[1].trim() : "Consensus idea";
      return [
        {
          title: `Insurer & compliance layer for: ${t}`,
          claim: "Value accrues to the party underwriting or auditing the risk, not just the primary software user.",
          problem: `Consensus around '${t}' focuses on end-user tooling while underwriters and auditors absorb unpriced tail risk.`,
          affectedUser: "Compliance leads, insurers, and procurement reviewers.",
          workaround: "Manual questionnaires and blanket policy exclusions.",
          why_now: "Crowded end-user tooling leaves the verification and risk-transfer bottleneck wide open.",
          firstUseCase: "Standardized audit export and risk-threshold scorecard for 5 pilot organizations.",
          globalRelevance: "Applicable wherever regulated buyers evaluate autonomous or high-stakes workflows.",
          keyAssumptions: [
            "Risk bearers will pay for standardized pre-deployment verification.",
            "Primary tool builders will expose telemetry needed for audit scoring.",
          ],
          evidenceNeeded: "5 discovery interviews with procurement/risk buyers confirming willingness to pay.",
          incumbent: "Manual audit checklists and Big-4 consulting reviews.",
        },
        {
          title: `Maintainer & data-steward cooperative around: ${t}`,
          claim: "Shared baseline telemetry owned by operators beats fragmented point SaaS.",
          problem: "Individual small operators cannot justify standalone enterprise monitoring contracts.",
          affectedUser: "Regional operator associations and shared-services cooperatives.",
          workaround: "Ad-hoc spreadsheets and informal peer calls.",
          why_now: "Lightweight open schemas make pooled benchmarking viable without exposing proprietary margins.",
          firstUseCase: "Shared weekly anomaly benchmark across 6 regional operators.",
          globalRelevance: "Replicable across fragmented SME sectors worldwide.",
          keyAssumptions: [
            "Operators trust anonymized pooled benchmarks enough to share baseline metrics.",
          ],
          evidenceNeeded: "Commitment from 4 operators to share anonymized 30-day baseline logs.",
          incumbent: "Disconnected spreadsheets and enterprise consultants.",
        },
      ];
    }
    if (task === "evidence") {
      const m = /IDEA: (.*)/.exec(prompt);
      const t = m ? m[1].trim() : "Opportunity";
      return {
        evidence: [
          {
            claim: `Simulated hypothesis: target operators experience measurable friction around '${t}'.`,
            sourceTitle: "Simulated mode — no live web or dataset retrieval executed",
            publisher: "Local deterministic mock",
            publicationDate: "N/A",
            url: "",
            sourceType: "simulated",
            accessDate: new Date().toISOString().slice(0, 10),
            establishes: "Illustrative workflow structure only; does NOT establish market demand or novelty.",
            doesNotEstablish: "Real customer willingness to pay, market size, or competitor absence.",
            grade: "C",
          },
        ],
        priorArt: [
          {
            name: "Incumbent / substitute search required",
            category: "product",
            url: "",
            summary: "Live prior-art search was not run in simulated mode.",
            gap: "Run live Gemini Search grounding or manual patent/product/OSS search before making novelty claims.",
          },
        ],
        priorArtScope: "Simulated offline placeholder — no external products, patents, or papers queried.",
      };
    }
    if (task === "exam") {
      const m = /IDEA: (.*)/.exec(prompt);
      const t = m ? m[1] : "";
      const base = Number(hashInt(n + t) % 3n);
      const scores = {
        severity: 3 + (base % 3),
        evidence: 1 + Number(hashInt(t + "ev") % 2n), // honest C-grade evidence score in mock mode
        feasibility90: 3 + Number(hashInt(n + "f90") % 3n),
        distribution: 2 + Number(hashInt(t + "dist") % 3n),
        defensibility: 2 + Number(hashInt(n + "def") % 3n),
        scalability: 3 + Number(hashInt(t + "sc") % 3n),
        economic: 2 + Number(hashInt(n + "ec") % 3n),
        safety: 3 + Number(hashInt(t + "saf") % 3n),
      };
      const avgScore = Math.round(
        ((scores.severity + scores.feasibility90 + scores.distribution + scores.defensibility + scores.scalability) / 5) * 10
      ) / 10;
      const killRisk = 1 + Number(hashInt(t + n) % 4n);
      const decision = killRisk >= 4 ? "HOLD" : "TEST";
      return {
        score: Math.min(5, Math.max(1, avgScore)),
        kill_risk: killRisk,
        scores,
        decision,
        disconfirmingEvidence: "No verified Grade A/B customer demand signal yet; incumbent workflow inertia may exceed switching benefit.",
        objection: `${n}: Distribution access to the first buyer and proof of switching urgency remain unverified.`,
        smallestExperiment: "Run a 14-day manual concierge test with 5 target operators before writing production software.",
      };
    }
    if (task === "bet") {
      return {
        prediction: "At least 3 of 8 interviewed target operators run a 14-day manual pilot using existing data exports.",
        targetPopulation: "Target domain operators in selected geography (n=8 interviews)",
        indicator: "Qualified pilot sign-ups and baseline hours/cost saved per week",
        observationMethod: "Structured discovery interviews + 14-day concierge tracking log",
        days: 45,
        probability: 0.35,
        passThreshold: ">= 3 active pilots completing 14 days with >= 20% time/cost reduction",
        failThreshold: "< 2 pilots or < 10% measurable improvement",
        cost: "$0 software build; ~20 team hours",
        decisionOnPass: "Proceed to smallest functional prototype (60-day milestone).",
        decisionOnFail: "Kill or pivot wedge after documenting failure mode in ledger.",
      };
    }
    if (task === "build") {
      const m = /IDEA: (.*)/.exec(prompt);
      const t = m ? m[1].trim() : "Opportunity";
      return {
        firstUser: "Frontline operations lead experiencing the daily bottleneck",
        firstBuyer: "Department head or owner with discretionary sub-$5k tooling budget",
        firstWorkflow: `Weekly exception triage and structured output review for ${t}`,
        conciergeTest: "Deliver the output manually via spreadsheet/CSV + brief for 5 users over 14 days.",
        smallestPrototype: "Single-tenant web intake + automated scoring/export pipeline with human review step.",
        requiredDataPermissions: "Minimal operational logs/exports; no PII or sensitive credentials required for initial pilot.",
        architectureDeps: "Node/TypeScript service, structured rules/model adapter, audit log, CSV/JSON export.",
        teamRoles: ["Product Lead", "Systems Architect / Engineer", "Customer Researcher", "Evidence Auditor"],
        budgetRange: "$500 - $2,500 (hosting, research stipends, API credits; excludes team salaries)",
        milestones: {
          d30: "Complete 8 customer discovery interviews, Grade A/B evidence audit, and 14-day concierge test.",
          d60: "Ship smallest functional prototype to 3 pilot users and instrument baseline metric tracking.",
          d90: "Evaluate falsifiable bet outcome; decide GO to scale, iterate wedge, or KILL.",
        },
        successCriteria: "Measurable workflow reduction verified by 3+ pilot operators without manual engineering intervention.",
        killCriteria: "Zero willingness to share sample workflow data or <10% measured improvement after 45 days.",
        opsBurden: "Low during concierge test (~4 hrs/week human review); requires automated alerts before scaling.",
        gate: "TEST",
      };
    }
    throw new Error(`Unknown task: ${task}`);
  }
}

export function getServerProviderStatus() {
  return {
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    anthropicConfigured: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    openaiConfigured: Boolean(process.env.OPENAI_API_KEY?.trim()),
    configJsonPresent: fs.existsSync("config.json"),
  };
}

export function loadModels(configPath = "config.json", mock = true): {
  models: Model[];
  roster: ModelRosterEntry[];
  liveResearchAvailable: boolean;
} {
  if (mock) {
    const models = [
      new Model("sim-scout-a", "simulated-scout", "mock", "simulated-deterministic"),
      new Model("sim-architect-b", "simulated-architect", "mock", "simulated-deterministic"),
      new Model("sim-contrarian-c", "simulated-contrarian", "mock", "simulated-deterministic"),
      new Model("sim-auditor-d", "simulated-auditor", "mock", "simulated-deterministic"),
    ];
    return {
      models,
      roster: models.map((m) => m.rosterEntry()),
      liveResearchAvailable: false,
    };
  }

  if (fs.existsSync(configPath)) {
    const cfg = JSON.parse(fs.readFileSync(configPath, "utf-8")) as {
      models: ModelConfig[];
    };
    const models = cfg.models.map(
      (m) =>
        new Model(
          m.name,
          m.family,
          m.kind ?? "openai",
          m.model ?? "",
          m.key_env ?? "",
          m.base_url ?? "",
          false
        )
    );
    const hasGemini = models.some((m) => m.kind === "gemini" && m.hasKey());
    return {
      models,
      roster: models.map((m) => m.rosterEntry()),
      liveResearchAvailable: hasGemini,
    };
  }

  // No config.json: use server-side Gemini (gemini-4-hydrogen) when GEMINI_API_KEY is available.
  // Per Section 3.1: if only one real model API is available, label distinct analytical perspectives clearly as simulated perspectives if added, or run real Gemini + simulated perspectives transparently.
  const geminiModel = new Model(
    "gemini-hydrogen",
    "google-gemini",
    "gemini",
    "gemini-4-hydrogen",
    "GEMINI_API_KEY",
    "",
    false
  );

  // Also include simulated perspective reviewers labeled clearly as simulated (not independent real models) if only 1 real provider exists
  const models: Model[] = [
    geminiModel,
    new Model("sim-contrarian", "simulated-perspective", "mock", "simulated-perspective", "", "", true),
    new Model("sim-redteam", "simulated-perspective", "mock", "simulated-perspective", "", "", true),
  ];

  return {
    models,
    roster: models.map((m) => m.rosterEntry()),
    liveResearchAvailable: geminiModel.hasKey(),
  };
}
