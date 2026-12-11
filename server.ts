import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { getServerProviderStatus, loadModels } from "./src/models.ts";
import { Ledger } from "./src/ledger.ts";
import { runLoop } from "./src/loop.ts";
import type { InputScope, RiskTolerance, RunSummary } from "./src/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const LEDGER = new Ledger();

const app = express();
app.use(express.text({ type: "*/*" }));

function formatMarkdownReport(run: RunSummary | null): string {
  if (!run) {
    return "# Cloud Dynasty: Eclipse — Opportunity Register\n\nNo loop run has completed in this session yet.\n";
  }
  const lines: string[] = [
    `# Cloud Dynasty: Eclipse v2.0 — Opportunity Register & Audit Report`,
    ``,
    `- **Generated**: ${run.ts}`,
    `- **Prompt Version**: ${run.promptVersion}`,
    `- **Mode**: ${run.scope.mock ? "Simulated Council (Offline Demo — Grade C Unverified)" : "Live Server Models"}`,
    `- **Live Research Executed**: ${run.liveResearchUsed ? "Yes (Google Search Grounding)" : "No"}`,
    `- **Domain / Task**: ${run.scope.domain}`,
    `- **Objective**: ${run.scope.objective}`,
    `- **Geography**: ${run.scope.geography}`,
    `- **Constraints**: ${run.scope.constraints}`,
    `- **Risk Tolerance**: ${run.scope.riskTolerance}`,
    ``,
    `## Model Roster`,
    ...run.roster.map(
      (r) => `- **${r.name}** (${r.provider} / \`${r.modelId}\`) — ${r.mode.toUpperCase()} — Status: ${r.status}${r.error ? ` (${r.error})` : ""}`
    ),
    ``,
    `## Dynamic Expert Council`,
    ...run.council.map(
      (c) => `- **${c.role}** (${c.source}): ${c.mandate} | Deliverable: ${c.deliverable}`
    ),
    ``,
    `## Dissent Map`,
    ...run.dissentMap.map(
      (d) => `- **${d.title}** [${d.clusterType}] — Support: ${Math.round(d.support * 100)}%, Rarity: ${Math.round(d.rarity * 100)}% | Proposers: ${d.proposers.join(", ")}`
    ),
    ``,
    `## Ranked Opportunity Register`,
  ];

  run.candidates.forEach((c, idx) => {
    lines.push(
      ``,
      `### ${idx + 1}. ${c.title} [${c.decision}]`,
      `- **Opportunity Score**: ${c.opportunityScore} (Penalty: -${c.uncertaintyPenalty}) | **ECLIPSE Alpha**: ${c.alpha} | **Kill Risk**: ${c.kill}/5`,
      `- **Problem**: ${c.problem}`,
      `- **Affected User**: ${c.affectedUser}`,
      `- **Current Workaround**: ${c.workaround}`,
      `- **Incumbent / Substitute**: ${c.incumbent}`,
      `- **Strongest Objection**: ${(c.exams[0] ?? {}).objection ?? "None"}`,
      `- **Safety Flags**: ${c.safetyFlags.domains.length ? c.safetyFlags.domains.join(", ") : "Standard"}`,
      `- **Falsifiable Bet (#${c.bet_id ?? "-"})**: ${c.bet?.prediction ?? ""} (Pass: ${c.bet?.passThreshold ?? ""}; Fail: ${c.bet?.failThreshold ?? ""}; Due: ${c.bet?.days ?? 45}d; p=${c.bet?.probability ?? 0.35})`
    );
    if (c.buildability) {
      lines.push(
        `- **First User / Buyer**: ${c.buildability.firstUser} / ${c.buildability.firstBuyer}`,
        `- **Concierge Test**: ${c.buildability.conciergeTest}`,
        `- **30/60/90 Milestones**: 30d: ${c.buildability.milestones.d30} | 60d: ${c.buildability.milestones.d60} | 90d: ${c.buildability.milestones.d90}`
      );
    }
  });

  if (run.errors.length > 0) {
    lines.push(``, `## Errors & Failures`, ...run.errors.map((e) => `- ${e}`));
  }

  lines.push(
    ``,
    `## Audit Log`,
    ...run.auditLog.map((a) => `- [${a.ts}] **${a.stage}** (${a.actor}) — ${a.status.toUpperCase()}: ${a.detail}`)
  );

  return lines.join("\n") + "\n";
}

app.get("/", (_req, res) => {
  res.sendFile(path.join(ROOT, "ui", "index.html"));
});

app.get("/api/status", (_req, res) => {
  const providers = getServerProviderStatus();
  const live = loadModels(path.join(ROOT, "config.json"), false);
  const mock = loadModels(path.join(ROOT, "config.json"), true);
  res.json({
    promptVersion: "v2.0",
    providers,
    liveResearchAvailable: live.liveResearchAvailable,
    rosterLive: live.roster,
    rosterMock: mock.roster,
  });
});

app.get("/api/ledger", (_req, res) => {
  res.json({
    bets: LEDGER.bets(),
    weights: LEDGER.weights(),
    modelStats: LEDGER.modelStats(),
    calibrationHistory: LEDGER.calibrationHistory(),
    lastRun: LEDGER.getLastRun(),
  });
});

app.get("/api/run", async (req, res) => {
  const str = (key: string, fallback: string, max = 300) =>
    typeof req.query[key] === "string" && req.query[key].trim()
      ? req.query[key].trim().slice(0, max)
      : fallback;

  const rtRaw = str("riskTolerance", "medium", 16);
  const riskTolerance: RiskTolerance =
    rtRaw === "low" || rtRaw === "high" ? rtRaw : "medium";
  const mock = req.query.mock !== "0";

  const scope: InputScope = {
    domain: str("domain", "global opportunities worth building in the next 5 years", 400),
    objective: str("objective", "discover, validate, and scope 90-day pilot", 200),
    geography: str("geography", "global", 160),
    professions: str("professions", "", 240),
    firstCustomer: str("firstCustomer", "", 200),
    constraints: str("constraints", "small team, first test within 90 days", 240),
    riskTolerance,
    mock,
  };

  const { models, roster } = loadModels(path.join(ROOT, "config.json"), mock);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  try {
    for await (const e of runLoop(scope, models, roster, LEDGER)) {
      if (closed) break;
      res.write(`data: ${JSON.stringify(e)}\n\n`);
    }
    if (!closed) {
      res.write('data: {"type":"done"}\n\n');
    }
  } catch (err) {
    if (!closed) {
      const msg = err instanceof Error ? err.message : String(err);
      res.write(`data: ${JSON.stringify({ type: "log", msg: `error: ${msg}` })}\n\n`);
      res.write('data: {"type":"done"}\n\n');
    }
  } finally {
    res.end();
  }
});

app.post("/api/resolve", (req, res) => {
  try {
    const raw = typeof req.body === "string" && req.body.trim() ? req.body : "{}";
    const d = JSON.parse(raw) as { id?: number | string; hit?: boolean; note?: string };
    const note =
      typeof d.note === "string" && d.note.trim()
        ? d.note.trim().slice(0, 240)
        : "Human-reported outcome";
    const ok = LEDGER.resolve(Number(d.id), Boolean(d.hit), note);
    res.json({
      ok,
      weights: LEDGER.weights(),
      modelStats: LEDGER.modelStats(),
      calibrationHistory: LEDGER.calibrationHistory(),
    });
  } catch {
    res.status(400).json({ error: "invalid JSON body" });
  }
});

app.get("/api/export", (req, res) => {
  const format = req.query.format === "json" ? "json" : "md";
  const lastRun = LEDGER.getLastRun();
  if (format === "json") {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="eclipse-register-v2.json"');
    res.send(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          lastRun,
          bets: LEDGER.bets(),
          weights: LEDGER.weights(),
          modelStats: LEDGER.modelStats(),
          calibrationHistory: LEDGER.calibrationHistory(),
        },
        null,
        2
      )
    );
    return;
  }
  res.setHeader("Content-Type", "text/markdown; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="eclipse-register-v2.md"');
  res.send(formatMarkdownReport(lastRun));
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, "0.0.0.0", () => {
  console.log(`Eclipse engine v2.0 on http://0.0.0.0:${port}`);
});
