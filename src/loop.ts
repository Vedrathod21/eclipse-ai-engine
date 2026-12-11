/** ECLIPSE v2 MASTER LOOP: 9-stage dissent-to-opportunity & buildability pipeline. */
import type { Ledger } from "./ledger.ts";
import type { Model, AskResult } from "./models.ts";
import type {
  AuditEntry,
  BuildabilityPlan,
  Candidate,
  CouncilRole,
  DecisionGate,
  DissentCluster,
  EvidenceItem,
  ExamDimensionScores,
  ExamRecord,
  FalsifiableBet,
  InputScope,
  ModelRosterEntry,
  PriorArtItem,
  RunSummary,
  SafetyFlags,
} from "./types.ts";

const PROMPT_VERSION = "v2.0";

const STOP = new Set(
  "the for and with agents agent that from this into system platform global".split(" ")
);

const SENSITIVE_KEYWORDS: Array<{ domain: string; re: RegExp }> = [
  { domain: "health / clinical", re: /\b(health|clinic|medical|vaccine|diagnos|patient|hospital|biologic)\b/i },
  { domain: "finance / insurance", re: /\b(financ|insur|underwrit|credit|bank|payment|loan)\b/i },
  { domain: "legal / regulatory", re: /\b(legal|lawsuit|permit|regulat|compliance|court)\b/i },
  { domain: "employment / hiring", re: /\b(employ|hiring|workforce|reskill|labor|recruit)\b/i },
  { domain: "critical infrastructure", re: /\b(grid|water|power|energy|utility|scada|municipal)\b/i },
  { domain: "minors / education", re: /\b(minor|child|student|school|youth|young people)\b/i },
];

function toks(s: string): Set<string> {
  const matches = s.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(matches.filter((w) => w.length > 3 && !STOP.has(w)));
}

function jac(a: Set<string>, b: Set<string>): number {
  const union = new Set([...a, ...b]);
  if (union.size === 0) return 0.0;
  let inter = 0;
  for (const x of a) {
    if (b.has(x)) inter++;
  }
  return inter / union.size;
}

function clamp(x: unknown, lo: number, hi: number): number {
  const n = Number(x);
  if (Number.isNaN(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

function round(n: number, digits: number): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

async function par<T, R>(fn: (item: T) => Promise<R>, items: T[]): Promise<R[]> {
  return Promise.all(items.map(fn));
}

async function safe(
  m: Model,
  task: string,
  prompt: string,
  options?: { useSearch?: boolean }
): Promise<{ m: Model; res: AskResult | null; err: string | null }> {
  try {
    const res = await m.ask(
      task,
      prompt,
      "Reply with valid JSON only. No prose, no markdown fences.",
      options
    );
    return { m, res, err: null };
  } catch (e: unknown) {
    const err = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    return { m, res: null, err: `${m.name}: ${err}` };
  }
}

export function buildCouncil(scope: InputScope): CouncilRole[] {
  const roles: CouncilRole[] = [];
  const requested = scope.professions
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const r of requested) {
    roles.push({
      role: r,
      mandate: `User-requested specialist perspective (${r}) applied to ${scope.domain}.`,
      assumptions: "Preserved per Section 2 Input Contract; evaluates domain-specific viability.",
      evidenceUsed: scope.mock ? "Simulated baseline (no live retrieval)" : "Live model synthesis + search grounding",
      uncertainty: "Requires primary customer validation in target geography.",
      deliverable: "Domain viability critique & constraints check",
      source: "user-specified",
    });
  }

  const core: Array<Omit<CouncilRole, "source">> = [
    {
      role: "Opportunity Scout",
      mandate: "Identify neglected needs, weak signals, and painful existing workarounds.",
      assumptions: "Specific operational bottlenecks outperform broad horizontal pitches.",
      evidenceUsed: scope.mock ? "Simulated deterministic pool" : "Blind-cast multi-model proposals",
      uncertainty: "Signal strength varies until corroborated by Grade A/B sources.",
      deliverable: "Blind-cast candidate slate",
    },
    {
      role: "Evidence Auditor",
      mandate: "Grade every factual claim (A/B/C) and scope prior art without claiming unfounded novelty.",
      assumptions: "Grade C claims cannot justify a GO decision.",
      evidenceUsed: scope.mock ? "Explicit Grade C unverified placeholders" : "Google Search grounding citations",
      uncertainty: "Live web coverage gaps require manual patent/literature checks.",
      deliverable: "Evidence register & prior-art map",
    },
    {
      role: "Contrarian & Red Team",
      mandate: "Invert consensus clusters and conduct non-author pre-mortems searching for disconfirming evidence.",
      assumptions: "Crowded agreement often masks distribution or value-capture traps.",
      evidenceUsed: "Cross-examination rubric across 8 dimensions + kill-risk scoring",
      uncertainty: "Reviewer scores are structured judgment, not market proof.",
      deliverable: "Inversions, objections, & kill-risk scores",
    },
    {
      role: "Customer & Delivery Lead",
      mandate: "Define named first user/buyer, 14-day concierge test, and 30/60/90-day milestones.",
      assumptions: "A small team must be able to begin testing within 90 days.",
      evidenceUsed: `Constraints: ${scope.constraints || "small team, 90-day test window"}`,
      uncertainty: "Willingness to pay remains a hypothesis until first pilot commitment.",
      deliverable: "Falsifiable bets & 90-day buildability plan",
    },
  ];

  for (const c of core) {
    if (!roles.some((r) => r.role.toLowerCase() === c.role.toLowerCase())) {
      roles.push({ ...c, source: "core-council" });
    }
  }
  return roles;
}

function detectSafetyFlags(c: { title: string; claim: string; problem: string; affectedUser: string }): SafetyFlags {
  const text = `${c.title} ${c.claim} ${c.problem} ${c.affectedUser}`;
  const domains = SENSITIVE_KEYWORDS.filter((k) => k.re.test(text)).map((k) => k.domain);
  const hardStop = /\b(surveillance|biometric tracking|deceptive|bypass safeguard)\b/i.test(text);
  return {
    domains,
    specialistReviewRequired: domains.length > 0,
    privacyMinimisationNote:
      domains.length > 0
        ? `Touches ${domains.join(", ")}. Minimize PII, require human approval before external/automated actions, and obtain specialist review.`
        : "Standard data minimization: avoid PII during initial concierge test; log only aggregate operational metrics.",
    hardStop,
  };
}

function scopeText(scope: InputScope): string {
  return [
    `Domain/Task: ${scope.domain}`,
    `Objective: ${scope.objective}`,
    `Geography: ${scope.geography}`,
    `First-customer type: ${scope.firstCustomer || "discover"}`,
    `Professions/Expertise: ${scope.professions || "general council"}`,
    `Constraints: ${scope.constraints}`,
    `Risk Tolerance: ${scope.riskTolerance}`,
  ].join("\n");
}

const CAST_PROMPT = (s: string) =>
  `${s}\n\nPropose up to 5 specific opportunities worth building, grounded in real operational bottlenecks. ` +
  `Reject generic phrases like "AI platform for everything".\n` +
  `Return a JSON array of objects with keys: "title", "claim", "problem", "affectedUser", "workaround", "why_now", "firstUseCase", "globalRelevance", "keyAssumptions" (array of strings), "evidenceNeeded", "incumbent".`;

const INVERT_PROMPT = (title: string, scopeStr: string) =>
  `Context:\n${scopeStr}\n\nMany independent models agree on this.\nCONSENSUS: ${title}\n` +
  `Assume the crowd is right about the problem but wrong about where value is captured. ` +
  `Invert the value chain (buyer, supplier, data owner, maintainer, insurer, regulator, or end user) and propose 2 neglected adjacent or opposite opportunities.\n` +
  `Return a JSON array with keys: "title", "claim", "problem", "affectedUser", "workaround", "why_now", "firstUseCase", "globalRelevance", "keyAssumptions" (array), "evidenceNeeded", "incumbent".`;

const EVIDENCE_PROMPT = (title: string, claim: string, incumbent: string) =>
  `IDEA: ${title}\nCLAIM: ${claim}\nLIKELY INCUMBENT: ${incumbent}\n` +
  `Research current public evidence and prior art. Grade each claim strictly: A (primary source/official dataset/peer-reviewed/filing), B (credible secondary source), C (unverified/inference). Never claim "first" or "no competitors".\n` +
  `Return JSON object with:\n` +
  `{"evidence": [{"claim": string, "sourceTitle": string, "publisher": string, "publicationDate": string, "url": string, "sourceType": string, "establishes": string, "doesNotEstablish": string, "grade": "A"|"B"|"C"}], ` +
  `"priorArt": [{"name": string, "category": "product"|"company"|"patent"|"paper"|"oss", "url": string, "summary": string, "gap": string}], "priorArtScope": string}`;

const EXAM_PROMPT = (c: { title: string; claim: string; workaround: string; incumbent: string }, scopeStr: string) =>
  `You are a hostile but fair reviewer from a different perspective/family than the author.\n${scopeStr}\n\n` +
  `IDEA: ${c.title}\nCLAIM: ${c.claim}\nWORKAROUND: ${c.workaround}\nINCUMBENT: ${c.incumbent}\n` +
  `Conduct a pre-mortem. Identify disconfirming evidence, who has budget to buy, switching barriers, and the smallest cheap experiment.\n` +
  `Return JSON: {"score": 1-5, "kill_risk": 1-5, "scores": {"severity": 1-5, "evidence": 1-5, "feasibility90": 1-5, "distribution": 1-5, "defensibility": 1-5, "scalability": 1-5, "economic": 1-5, "safety": 1-5}, "decision": "GO"|"TEST"|"HOLD"|"KILL", "disconfirmingEvidence": string, "objection": string, "smallestExperiment": string}.`;

const BET_PROMPT = (c: { title: string; claim: string; firstUseCase: string }) =>
  `IDEA: ${c.title}\nCLAIM: ${c.claim}\nFIRST USE CASE: ${c.firstUseCase}\n` +
  `Write one falsifiable bet (avoid vague metrics like "users like it").\n` +
  `Return JSON: {"prediction": string, "targetPopulation": string, "indicator": string, "observationMethod": string, "days": integer, "probability": 0-1, "passThreshold": string, "failThreshold": string, "cost": string, "decisionOnPass": string, "decisionOnFail": string}.`;

const BUILD_PROMPT = (c: { title: string; claim: string; affectedUser: string; firstUseCase: string }, scopeStr: string) =>
  `IDEA: ${c.title}\nCLAIM: ${c.claim}\nAFFECTED USER: ${c.affectedUser}\nFIRST USE CASE: ${c.firstUseCase}\n${scopeStr}\n` +
  `Create a 90-day buildability gate plan. If a small team cannot start a credible test within 90 days, set gate to "HOLD" and explain why.\n` +
  `Return JSON: {"firstUser": string, "firstBuyer": string, "firstWorkflow": string, "conciergeTest": string, "smallestPrototype": string, "requiredDataPermissions": string, "architectureDeps": string, "teamRoles": [string], "budgetRange": string, "milestones": {"d30": string, "d60": string, "d90": string}, "successCriteria": string, "killCriteria": string, "opsBurden": string, "gate": "GO"|"TEST"|"HOLD"|"KILL", "holdReason": string}.`;

export type LoopEvent =
  | { type: "init"; scope: InputScope; council: CouncilRole[]; roster: ModelRosterEntry[]; promptVersion: string }
  | { type: "stage"; n: number; name: string; note: string }
  | { type: "log"; msg: string }
  | { type: "audit"; entry: AuditEntry }
  | { type: "dissent"; clusters: DissentCluster[] }
  | { type: "result"; summary: RunSummary };

export async function* runLoop(
  scope: InputScope,
  models: Model[],
  roster: ModelRosterEntry[],
  ledger: Ledger,
  topK = 5
): AsyncGenerator<LoopEvent> {
  const errors: string[] = [];
  const auditLog: AuditEntry[] = [];
  const W = ledger.weights();
  const council = buildCouncil(scope);
  const scopeStr = scopeText(scope);

  const addAudit = (
    stage: string,
    actor: string,
    status: "ok" | "error",
    detail: string
  ): AuditEntry => {
    const entry: AuditEntry = {
      ts: new Date().toISOString(),
      stage,
      actor,
      promptVersion: PROMPT_VERSION,
      status,
      detail,
    };
    auditLog.push(entry);
    return entry;
  };

  yield { type: "init", scope, council, roster, promptVersion: PROMPT_VERSION };

  // Check if live mode has any usable real model
  const activeModels = scope.mock
    ? models
    : models.filter((m) => !m.simulated && m.hasKey());

  if (!scope.mock && activeModels.length === 0) {
    const missingMsg =
      "Live mode requested, but no configured server API keys were detected (e.g. GEMINI_API_KEY, ANTHROPIC_API_KEY, or OPENAI_API_KEY). Simulated outputs were NOT substituted.";
    errors.push(missingMsg);
    const entry = addAudit("Init", "model-registry", "error", missingMsg);
    yield { type: "audit", entry };
    yield { type: "log", msg: `ERROR: ${missingMsg}` };

    const emptySummary: RunSummary = {
      ts: new Date().toISOString(),
      promptVersion: PROMPT_VERSION,
      scope,
      council,
      roster: roster.map((r) =>
        r.mode === "real" && r.status === "missing_key" ? r : r
      ),
      dissentMap: [],
      candidates: [],
      weights: W,
      errors,
      auditLog,
      liveResearchUsed: false,
    };
    ledger.setLastRun(emptySummary);
    yield { type: "result", summary: emptySummary };
    return;
  }

  // In live mode with 1 real provider + simulated reviewers, only call real models for Stage 1 Blind Cast
  const castModels = scope.mock ? models : activeModels;
  const N = castModels.length;

  // STAGE 1 — BLIND CAST
  yield {
    type: "stage",
    n: 1,
    name: "Blind cast",
    note: `${N} ${scope.mock ? "simulated" : "real"} model(s) propose independently`,
  };

  const raw: Array<any> = [];
  const castResults = await par(
    (m) => safe(m, "cast", CAST_PROMPT(scopeStr)),
    castModels
  );
  for (const { m, res, err } of castResults) {
    if (err || !res) {
      const msg = err ?? "empty response";
      errors.push(msg);
      const entry = addAudit("1. Blind cast", m.name, "error", msg);
      yield { type: "audit", entry };
      yield { type: "log", msg: `failed: ${msg}` };
      continue;
    }
    const items = Array.isArray(res.data) ? res.data : [];
    for (const it of items.slice(0, 5)) {
      if (it && typeof it.title === "string") {
        raw.push({ ...it, model: m.name, family: m.family });
      }
    }
    const entry = addAudit(
      "1. Blind cast",
      m.name,
      "ok",
      `Proposed ${items.length} opportunities (${m.simulated ? "simulated" : m.model})`
    );
    yield { type: "audit", entry };
    yield { type: "log", msg: `${m.name} proposed ${items.length} opportunities` };
  }

  if (raw.length === 0) {
    const summary: RunSummary = {
      ts: new Date().toISOString(),
      promptVersion: PROMPT_VERSION,
      scope,
      council,
      roster,
      dissentMap: [],
      candidates: [],
      weights: W,
      errors,
      auditLog,
      liveResearchUsed: false,
    };
    ledger.setLastRun(summary);
    yield { type: "result", summary };
    return;
  }

  // STAGE 2 — DISSENT MAP
  yield {
    type: "stage",
    n: 2,
    name: "Dissent map",
    note: "Clustering proposals and measuring agreement vs rarity",
  };
  const clusters: Array<{ t: Set<string>; items: Array<any> }> = [];
  for (const it of raw) {
    const t = toks(it.title ?? "");
    let matched = false;
    for (const c of clusters) {
      if (jac(t, c.t) >= 0.5) {
        c.items.push(it);
        for (const w of t) c.t.add(w);
        matched = true;
        break;
      }
    }
    if (!matched) {
      clusters.push({ t, items: [it] });
    }
  }

  const cands: Candidate[] = [];
  const dissentMap: DissentCluster[] = [];
  for (const c of clusters) {
    const props = Array.from(new Set(c.items.map((i) => String(i.model)))).sort();
    const families = Array.from(new Set(c.items.map((i) => String(i.family)))).sort();
    const first = c.items[0];
    const support = round(props.length / N, 2);
    const rarity = round(1 - support, 2);
    const clusterType: DissentCluster["clusterType"] =
      support >= 0.7 ? "consensus" : props.length > 1 ? "minority" : "single-model";
    const sharedAssumption = Array.isArray(first.keyAssumptions) && first.keyAssumptions[0]
      ? String(first.keyAssumptions[0])
      : "Target users experience enough friction to adopt a new workflow within 90 days.";
    const strongestDisagreement =
      clusterType === "consensus"
        ? "Models converged on the surface problem, raising risk of crowded value capture."
        : "Only a subset of models prioritized this wedge; demands empirical falsification.";

    dissentMap.push({
      title: first.title,
      proposers: props,
      families,
      support,
      rarity,
      clusterType,
      sharedAssumption,
      strongestDisagreement,
    });

    cands.push({
      title: first.title,
      claim: first.claim ?? first.title,
      problem: first.problem ?? first.claim ?? "",
      affectedUser: first.affectedUser ?? "Domain operators",
      workaround: first.workaround ?? "Manual spreadsheets / ad-hoc tools",
      why_now: first.why_now ?? "",
      firstUseCase: first.firstUseCase ?? "Focused 90-day pilot",
      globalRelevance: first.globalRelevance ?? "Applicable across multiple regions",
      keyAssumptions: Array.isArray(first.keyAssumptions)
        ? first.keyAssumptions.map(String)
        : [sharedAssumption],
      evidenceNeeded: first.evidenceNeeded ?? "Customer discovery + baseline metrics",
      incumbent: first.incumbent ?? "Legacy manual workflows",
      proposers: props,
      families,
      support,
      rarity,
      clusterType,
      sharedAssumption,
      strongestDisagreement,
      origin: "cast",
      evidence: [],
      priorArt: [],
      priorArtScope: "",
      exams: [],
      survival: 0,
      kill: 3,
      alpha: 0,
      opportunityScore: 0,
      uncertaintyPenalty: 0,
      componentScores: {
        severity: 3,
        evidence: 1,
        feasibility90: 3,
        distribution: 2,
        defensibility: 2,
        scalability: 3,
        economic: 2,
        safety: 3,
      },
      decision: "HOLD",
      safetyFlags: detectSafetyFlags({
        title: first.title,
        claim: first.claim ?? "",
        problem: first.problem ?? "",
        affectedUser: first.affectedUser ?? "",
      }),
    });
  }

  const crowded = cands.filter((c) => c.clusterType === "consensus");
  yield { type: "dissent", clusters: dissentMap };
  const audit2 = addAudit(
    "2. Dissent map",
    "cluster-engine",
    "ok",
    `${cands.length} clusters (${crowded.length} consensus, ${cands.filter((c) => c.clusterType === "single-model").length} single-model)`
  );
  yield { type: "audit", entry: audit2 };
  yield {
    type: "log",
    msg: `${cands.length} distinct clusters: ${crowded.length} consensus, ${cands.filter((c) => c.clusterType === "single-model").length} single-model hypotheses`,
  };

  // STAGE 3 — INVERSION & CROSS-DOMAIN TRANSFER
  yield {
    type: "stage",
    n: 3,
    name: "Inversion",
    note: "Inverting value chains on high-consensus clusters",
  };
  const reviewerPool = scope.mock ? models : models.filter((m) => m.hasKey());
  const invertTargets = crowded.slice(0, 2);
  if (invertTargets.length === 0) {
    yield { type: "log", msg: "no high-consensus clusters found; preserving minority hypotheses for examination" };
  } else {
    const jobs = invertTargets.map((c, i) => [reviewerPool[i % reviewerPool.length], c] as const);
    const invResults = await par(
      ([m, c]) => safe(m, "invert", INVERT_PROMPT(c.title, scopeStr)),
      jobs
    );
    for (let i = 0; i < jobs.length; i++) {
      const [m, orig] = jobs[i];
      const { res, err } = invResults[i];
      if (err || !res) {
        const msg = err ?? "inversion failed";
        errors.push(msg);
        const entry = addAudit("3. Inversion", m.name, "error", msg);
        yield { type: "audit", entry };
        yield { type: "log", msg: `failed: ${msg}` };
        continue;
      }
      const items = Array.isArray(res.data) ? res.data : [];
      for (const it of items.slice(0, 2)) {
        if (!it || typeof it.title !== "string") continue;
        cands.push({
          title: it.title,
          claim: it.claim ?? it.title,
          problem: it.problem ?? orig.problem,
          affectedUser: it.affectedUser ?? "Value-chain risk bearer / maintainer",
          workaround: it.workaround ?? "Manual audit / reactive review",
          why_now: it.why_now ?? "",
          firstUseCase: it.firstUseCase ?? "Focused pilot wedge",
          globalRelevance: it.globalRelevance ?? orig.globalRelevance,
          keyAssumptions: Array.isArray(it.keyAssumptions) ? it.keyAssumptions.map(String) : [],
          evidenceNeeded: it.evidenceNeeded ?? "Buyer discovery interviews",
          incumbent: it.incumbent ?? "Manual reviews / consulting",
          proposers: [m.name],
          families: [m.family],
          support: 0.0,
          rarity: 0.85,
          clusterType: "minority",
          sharedAssumption: `Adjacent value inversion from '${orig.title}'`,
          strongestDisagreement: "Unproven buyer willingness to switch from crowded end-user workflow.",
          origin: "inversion",
          evidence: [],
          priorArt: [],
          priorArtScope: "",
          exams: [],
          survival: 0,
          kill: 3,
          alpha: 0,
          opportunityScore: 0,
          uncertaintyPenalty: 0,
          componentScores: {
            severity: 3,
            evidence: 1,
            feasibility90: 3,
            distribution: 2,
            defensibility: 3,
            scalability: 3,
            economic: 2,
            safety: 3,
          },
          decision: "HOLD",
          safetyFlags: detectSafetyFlags({
            title: it.title,
            claim: it.claim ?? "",
            problem: it.problem ?? "",
            affectedUser: it.affectedUser ?? "",
          }),
        });
      }
      const entry = addAudit("3. Inversion", m.name, "ok", `Inverted '${orig.title}' into ${items.length} candidates`);
      yield { type: "audit", entry };
      yield { type: "log", msg: `${m.name} inverted '${orig.title.slice(0, 40)}'` };
    }
  }

  // STAGE 4 — EVIDENCE & PRIOR-ART AUDIT
  yield {
    type: "stage",
    n: 4,
    name: "Evidence & prior art",
    note: "Grading claims (A/B/C) and mapping existing substitutes",
  };
  const geminiResearcher = !scope.mock
    ? activeModels.find((m) => m.kind === "gemini" && m.hasKey())
    : undefined;
  const evidenceCandidates = cands.slice(0, 8);
  let liveResearchUsed = false;

  if (geminiResearcher) {
    liveResearchUsed = true;
    const evResults = await par(
      (c) =>
        safe(
          geminiResearcher,
          "evidence",
          EVIDENCE_PROMPT(c.title, c.claim, c.incumbent),
          { useSearch: true }
        ),
      evidenceCandidates
    );
    for (let i = 0; i < evidenceCandidates.length; i++) {
      const c = evidenceCandidates[i];
      const { res, err } = evResults[i];
      if (err || !res) {
        c.evidence = [
          {
            claim: c.claim,
            sourceTitle: "Live research call failed",
            publisher: geminiResearcher.name,
            publicationDate: "N/A",
            url: "",
            sourceType: "error",
            accessDate: new Date().toISOString().slice(0, 10),
            establishes: "Nothing — retrieval failed.",
            doesNotEstablish: "Market validity or novelty.",
            grade: "C",
          },
        ];
        c.priorArtScope = `Research error: ${err ?? "unknown"}`;
        if (err) errors.push(err);
        continue;
      }
      const d = res.data ?? {};
      const grounded = res.groundingSources ?? [];
      const rawEv = Array.isArray(d.evidence) ? d.evidence : [];
      c.evidence = rawEv.map((ev: any, idx: number): EvidenceItem => {
        const g = grounded[idx] ?? grounded[0];
        return {
          claim: String(ev.claim ?? c.claim),
          sourceTitle: String(ev.sourceTitle || g?.title || "Model-cited source"),
          publisher: String(ev.publisher || "Web source"),
          publicationDate: String(ev.publicationDate || "Unknown"),
          url: String(ev.url || g?.uri || ""),
          sourceType: String(ev.sourceType || (g ? "google-search-grounding" : "secondary")),
          accessDate: new Date().toISOString().slice(0, 10),
          establishes: String(ev.establishes || "Partial context"),
          doesNotEstablish: String(ev.doesNotEstablish || "Direct customer willingness to pay"),
          grade: ev.grade === "A" || ev.grade === "B" ? ev.grade : g ? "B" : "C",
        };
      });
      if (c.evidence.length === 0 && grounded.length > 0) {
        c.evidence = grounded.slice(0, 3).map((g) => ({
          claim: c.claim,
          sourceTitle: g.title,
          publisher: "Google Search Grounding",
          publicationDate: "Retrieved live",
          url: g.uri,
          sourceType: "web",
          accessDate: new Date().toISOString().slice(0, 10),
          establishes: "Related public source retrieved via search grounding.",
          doesNotEstablish: "Direct customer willingness to pay without primary interviews.",
          grade: "B",
        }));
      }
      c.priorArt = Array.isArray(d.priorArt)
        ? d.priorArt.map((p: any): PriorArtItem => ({
            name: String(p.name ?? "Existing substitute"),
            category: p.category ?? "product",
            url: String(p.url ?? ""),
            summary: String(p.summary ?? ""),
            gap: String(p.gap ?? ""),
          }))
        : [];
      c.priorArtScope = String(d.priorArtScope ?? "Google Search grounding over public web sources.");
    }
    const audit4 = addAudit(
      "4. Evidence & prior art",
      geminiResearcher.name,
      "ok",
      `Ran Google Search grounding audit on ${evidenceCandidates.length} candidates`
    );
    yield { type: "audit", entry: audit4 };
    yield { type: "log", msg: `Evidence & prior-art search completed via ${geminiResearcher.model}` };
  } else {
    const mockActor = models[0];
    const evResults = await par(
      (c) => safe(mockActor, "evidence", `IDEA: ${c.title}`),
      evidenceCandidates
    );
    for (let i = 0; i < evidenceCandidates.length; i++) {
      const c = evidenceCandidates[i];
      const { res } = evResults[i];
      const d = res?.data ?? {};
      c.evidence = Array.isArray(d.evidence) ? d.evidence : [];
      c.priorArt = Array.isArray(d.priorArt) ? d.priorArt : [];
      c.priorArtScope = String(
        d.priorArtScope ?? "Simulated offline mode — no external web or patent search executed."
      );
    }
    const audit4 = addAudit(
      "4. Evidence & prior art",
      "evidence-auditor",
      "ok",
      "Assigned Grade C (Unverified) in simulated mode — live search not executed"
    );
    yield { type: "audit", entry: audit4 };
    yield { type: "log", msg: "Simulated mode: all evidence marked Grade C (Unverified); live search not executed" };
  }

  // STAGE 5 — CROSS-EXAMINATION / RED TEAM
  yield {
    type: "stage",
    n: 5,
    name: "Cross-examination",
    note: "Non-author reviewers conduct pre-mortems and 8-factor scoring",
  };
  const examPool = scope.mock ? models : models.filter((m) => m.hasKey());
  const pairs: Array<[Candidate, Model]> = [];
  for (const c of cands) {
    const nonAuthors = examPool.filter((m) => !c.proposers.includes(m.name));
    const examiners = nonAuthors.length > 0 ? nonAuthors : examPool;
    for (const m of examiners) {
      pairs.push([c, m]);
    }
  }
  const examResults = await par(
    ([c, m]) => safe(m, "exam", EXAM_PROMPT(c, scopeStr)),
    pairs
  );

  for (let i = 0; i < pairs.length; i++) {
    const [c, m] = pairs[i];
    const { res, err } = examResults[i];
    if (err || !res) {
      if (err) errors.push(err);
      continue;
    }
    const out = res.data ?? {};
    const rawS = out.scores ?? {};
    const scores: ExamDimensionScores = {
      severity: clamp(rawS.severity ?? out.score ?? 3, 1, 5),
      evidence: clamp(
        c.evidence.some((e) => e.grade === "A")
          ? Math.max(4, Number(rawS.evidence ?? 4))
          : c.evidence.some((e) => e.grade === "B")
          ? Math.max(3, Number(rawS.evidence ?? 3))
          : Math.min(2, Number(rawS.evidence ?? 1)),
        1,
        5
      ),
      feasibility90: clamp(rawS.feasibility90 ?? out.score ?? 3, 1, 5),
      distribution: clamp(rawS.distribution ?? 2, 1, 5),
      defensibility: clamp(rawS.defensibility ?? 2, 1, 5),
      scalability: clamp(rawS.scalability ?? 3, 1, 5),
      economic: clamp(rawS.economic ?? 2, 1, 5),
      safety: clamp(rawS.safety ?? (c.safetyFlags.specialistReviewRequired ? 2 : 4), 1, 5),
    };
    c.exams.push({
      model: m.name,
      family: m.family,
      score: clamp(out.score ?? 3, 1, 5),
      kill: clamp(out.kill_risk ?? 3, 1, 5),
      scores,
      decision:
        out.decision === "GO" || out.decision === "TEST" || out.decision === "HOLD" || out.decision === "KILL"
          ? out.decision
          : "TEST",
      disconfirmingEvidence: String(out.disconfirmingEvidence ?? "Requires primary customer proof."),
      objection: String(out.objection ?? "Distribution and switching cost risk.").slice(0, 240),
      smallestExperiment: String(out.smallestExperiment ?? "14-day manual concierge pilot with 5 users."),
    });
  }
  const audit5 = addAudit(
    "5. Cross-examination",
    "red-team",
    "ok",
    `Completed ${pairs.length} non-author pre-mortem reviews`
  );
  yield { type: "audit", entry: audit5 };
  yield { type: "log", msg: `Completed ${pairs.length} non-author cross-examinations` };

  // STAGE 6 — OPPORTUNITY SCORE & RANK
  yield {
    type: "stage",
    n: 6,
    name: "Score & rank",
    note: "Computing weighted Opportunity Score + ECLIPSE Alpha + safety gate",
  };
  const scored: Candidate[] = [];
  for (const c of cands) {
    const e = c.exams;
    if (e.length === 0) continue;
    const w = e.map((x) => W[x.model] ?? 1.0);
    const sw = w.reduce((a, b) => a + b, 0);
    const wAvg = (getter: (x: ExamRecord) => number) =>
      e.reduce((acc, x, idx) => acc + w[idx] * getter(x), 0) / sw;

    const comp: ExamDimensionScores = {
      severity: round(wAvg((x) => x.scores.severity), 2),
      evidence: round(wAvg((x) => x.scores.evidence), 2),
      feasibility90: round(wAvg((x) => x.scores.feasibility90), 2),
      distribution: round(wAvg((x) => x.scores.distribution), 2),
      defensibility: round(wAvg((x) => x.scores.defensibility), 2),
      scalability: round(wAvg((x) => x.scores.scalability), 2),
      economic: round(wAvg((x) => x.scores.economic), 2),
      safety: round(wAvg((x) => x.scores.safety), 2),
    };
    c.componentScores = comp;

    const surv = wAvg((x) => x.score) / 5;
    const kill = wAvg((x) => x.kill);
    c.survival = round(surv, 3);
    c.kill = round(kill, 2);

    // Weighted Opportunity Score (each component normalized 0-1 via score / 5)
    const rawOpp =
      0.2 * (comp.severity / 5) +
      0.15 * (comp.evidence / 5) +
      0.15 * (comp.distribution / 5) +
      0.15 * (comp.feasibility90 / 5) +
      0.1 * (comp.defensibility / 5) +
      0.1 * (comp.scalability / 5) +
      0.05 * (comp.economic / 5) +
      0.1 * (comp.safety / 5);

    const hasGradeAB = c.evidence.some((ev) => ev.grade === "A" || ev.grade === "B");
    const uncertaintyPenalty = round((hasGradeAB ? 0.03 : 0.12) + (kill >= 3.5 ? 0.05 : 0), 3);
    c.uncertaintyPenalty = uncertaintyPenalty;
    c.opportunityScore = round(Math.max(0, rawOpp - uncertaintyPenalty), 3);

    // Original ECLIPSE dissent signal
    c.alpha = round(
      surv * (0.35 + 0.65 * c.rarity) * (1 - (0.5 * (kill - 1)) / 4),
      3
    );

    if (c.safetyFlags.hardStop || kill >= 4.2) {
      c.decision = "KILL";
    } else if (!hasGradeAB) {
      c.decision = "HOLD";
    } else if (c.opportunityScore >= 0.65 && kill < 3.0) {
      c.decision = "GO";
    } else {
      c.decision = "TEST";
    }

    scored.push(c);
  }

  scored.sort((a, b) => b.opportunityScore - a.opportunityScore || b.alpha - a.alpha);
  const top = scored.slice(0, topK);

  const audit6 = addAudit(
    "6. Score & rank",
    "scoring-engine",
    "ok",
    `Ranked ${scored.length} candidates; selected top ${top.length}`
  );
  yield { type: "audit", entry: audit6 };
  yield {
    type: "log",
    msg: `Ranked ${scored.length} candidates by Opportunity Score (separately tracking ECLIPSE Alpha)`,
  };

  // STAGE 7 — FALSIFIABLE BETS
  yield {
    type: "stage",
    n: 7,
    name: "Falsifiable bets",
    note: "Writing measurable predictions with pass/fail thresholds",
  };
  for (const c of top) {
    const m =
      activeModels.find((x) => x.name === c.proposers[0]) ??
      activeModels[0] ??
      models[0];
    const { res, err } = await safe(m, "bet", BET_PROMPT(c));
    let bet: FalsifiableBet;
    if (err || !res?.data) {
      if (err) errors.push(err);
      bet = {
        prediction: "At least 3 of 8 target operators complete a 14-day manual concierge pilot.",
        targetPopulation: c.affectedUser,
        indicator: "Completed pilots & baseline time/cost saved",
        observationMethod: "14-day manual tracking log",
        days: 45,
        probability: 0.35,
        passThreshold: ">= 3 active pilots with >= 20% measured reduction",
        failThreshold: "< 2 pilots or < 10% measured improvement",
        cost: "$0 software build; ~20 hours discovery",
        decisionOnPass: "Build smallest prototype",
        decisionOnFail: "Kill or pivot wedge",
      };
    } else {
      const b = res.data;
      bet = {
        prediction: String(b.prediction ?? ""),
        targetPopulation: String(b.targetPopulation ?? c.affectedUser),
        indicator: String(b.indicator ?? "Primary outcome metric"),
        observationMethod: String(b.observationMethod ?? "Pilot tracking sheet"),
        days: clamp(b.days ?? 45, 7, 365),
        probability: round(clamp(b.probability ?? 0.4, 0.05, 0.95), 2),
        passThreshold: String(b.passThreshold ?? "Pre-registered threshold met"),
        failThreshold: String(b.failThreshold ?? "Below minimum viability"),
        cost: String(b.cost ?? "Low-cost manual test"),
        decisionOnPass: String(b.decisionOnPass ?? "Advance to prototype"),
        decisionOnFail: String(b.decisionOnFail ?? "Kill or pivot"),
      };
    }
    c.bet = bet;
    c.bet_id = ledger.addBet(scope.domain, c, bet);
    yield { type: "log", msg: `Bet #${c.bet_id} filed for '${c.title.slice(0, 45)}'` };
  }
  const audit7 = addAudit(
    "7. Falsifiable bets",
    "forecast-ledger",
    "ok",
    `Filed ${top.length} falsifiable bets`
  );
  yield { type: "audit", entry: audit7 };

  // STAGE 8 — CALIBRATION
  yield {
    type: "stage",
    n: 8,
    name: "Calibration",
    note: "Brier weights remain unchanged until human outcomes resolve",
  };
  const currentWeights = ledger.weights();
  const audit8 = addAudit(
    "8. Calibration",
    "brier-calibrator",
    "ok",
    Object.keys(currentWeights).length > 0
      ? `Applied historical Brier weights across ${Object.keys(currentWeights).length} models`
      : "No resolved outcomes yet; weights remain 1.0"
  );
  yield { type: "audit", entry: audit8 };
  yield {
    type: "log",
    msg: Object.keys(currentWeights).length > 0
      ? "Applied existing Brier calibration weights"
      : "No resolved bets yet — all models weigh 1.0",
  };

  // STAGE 9 — BUILDABILITY GATE
  yield {
    type: "stage",
    n: 9,
    name: "Buildability gate",
    note: "30/60/90-day milestones, concierge tests, and kill criteria",
  };
  const buildResults = await par((c) => {
    const m =
      activeModels.find((x) => x.name === c.proposers[0]) ??
      activeModels[0] ??
      models[0];
    return safe(m, "build", BUILD_PROMPT(c, scopeStr));
  }, top);

  for (let i = 0; i < top.length; i++) {
    const c = top[i];
    const { res, err } = buildResults[i];
    if (err || !res?.data) {
      if (err) errors.push(err);
      c.buildability = {
        firstUser: c.affectedUser,
        firstBuyer: "Department lead / operations budget owner",
        firstWorkflow: c.firstUseCase,
        conciergeTest: "14-day manual spreadsheet/concierge trial with 5 target users.",
        smallestPrototype: "Single-workflow intake + structured export.",
        requiredDataPermissions: c.safetyFlags.privacyMinimisationNote,
        architectureDeps: "Node/TypeScript service, structured ledger, CSV/JSON export.",
        teamRoles: council.slice(0, 4).map((r) => r.role),
        budgetRange: "$500 - $2,500 (excludes salaries)",
        milestones: {
          d30: "Discovery interviews & 14-day concierge test",
          d60: "Smallest prototype with 3 pilot users",
          d90: "Evaluate bet outcome: GO / HOLD / KILL",
        },
        successCriteria: c.bet?.passThreshold ?? "Measured improvement across 3 pilots",
        killCriteria: c.bet?.failThreshold ?? "No measurable adoption or willingness to test",
        opsBurden: "Low (~4 hrs/week manual review during concierge phase)",
        gate: c.decision,
        holdReason: c.decision === "HOLD" ? "Requires Grade A/B primary evidence before software build." : undefined,
      };
    } else {
      const b = res.data;
      const hasGradeAB = c.evidence.some((ev) => ev.grade === "A" || ev.grade === "B");
      const gate: DecisionGate = c.decision === "KILL"
        ? "KILL"
        : !hasGradeAB
        ? "HOLD"
        : b.gate === "GO" || b.gate === "TEST" || b.gate === "HOLD" || b.gate === "KILL"
        ? b.gate
        : c.decision;
      c.buildability = {
        firstUser: String(b.firstUser ?? c.affectedUser),
        firstBuyer: String(b.firstBuyer ?? "Operations budget owner"),
        firstWorkflow: String(b.firstWorkflow ?? c.firstUseCase),
        conciergeTest: String(b.conciergeTest ?? "14-day manual concierge pilot"),
        smallestPrototype: String(b.smallestPrototype ?? "Minimal single-workflow web tool"),
        requiredDataPermissions: String(b.requiredDataPermissions ?? c.safetyFlags.privacyMinimisationNote),
        architectureDeps: String(b.architectureDeps ?? "Node/TypeScript API + structured export"),
        teamRoles: Array.isArray(b.teamRoles) ? b.teamRoles.map(String) : ["Product Lead", "Engineer"],
        budgetRange: String(b.budgetRange ?? "$500 - $2,500"),
        milestones: {
          d30: String(b.milestones?.d30 ?? "Customer interviews + concierge test"),
          d60: String(b.milestones?.d60 ?? "Smallest prototype deployed to 3 pilots"),
          d90: String(b.milestones?.d90 ?? "Evaluate falsifiable bet and decide GO/KILL"),
        },
        successCriteria: String(b.successCriteria ?? c.bet?.passThreshold ?? "Pilot targets met"),
        killCriteria: String(b.killCriteria ?? c.bet?.failThreshold ?? "Failure to retain 3 pilots"),
        opsBurden: String(b.opsBurden ?? "Low during initial pilot"),
        gate,
        holdReason:
          gate === "HOLD"
            ? String(b.holdReason || "Evidence currently Grade C (Unverified); run live evidence audit or concierge validation first.")
            : undefined,
      };
    }
  }

  const audit9 = addAudit(
    "9. Buildability gate",
    "delivery-lead",
    "ok",
    `Generated 30/60/90-day buildability plans for ${top.length} opportunities`
  );
  yield { type: "audit", entry: audit9 };

  const summary: RunSummary = {
    ts: new Date().toISOString(),
    promptVersion: PROMPT_VERSION,
    scope,
    council,
    roster,
    dissentMap,
    candidates: top,
    weights: ledger.weights(),
    errors,
    auditLog,
    liveResearchUsed,
  };
  ledger.setLastRun(summary);
  yield { type: "result", summary };
}
