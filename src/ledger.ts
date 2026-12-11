/** In-memory v2 ledger: falsifiable bets, cross-exam reviews, Brier calibration history, and last run store. */
import type { ExamRecord, FalsifiableBet, RunSummary } from "./types.ts";

export interface BetRecord {
  id: number;
  ts: number;
  domain: string;
  title: string;
  claim: string;
  prediction: string;
  targetPopulation: string;
  indicator: string;
  observationMethod: string;
  due_days: number;
  prob: number;
  passThreshold: string;
  failThreshold: string;
  cost: string;
  decisionOnPass: string;
  decisionOnFail: string;
  alpha: number;
  opportunityScore: number;
  status: "open" | "resolved";
  outcome: number | null;
  verificationNote?: string;
  resolvedAt?: string;
}

export interface CalibrationHistoryEntry {
  betId: number;
  title: string;
  outcome: number;
  resolvedAt: string;
  verificationNote: string;
  updates: Array<{ model: string; brier: number; weightAfter: number }>;
}

export interface ModelCalibrationStat {
  model: string;
  resolvedCount: number;
  meanBrier: number;
  weight: number;
}

export class Ledger {
  private betsList: BetRecord[] = [];
  private reviewsMap = new Map<number, Array<{ model: string; score: number }>>();
  private calibMap = new Map<string, { n: number; sumBrier: number }>();
  private historyList: CalibrationHistoryEntry[] = [];
  private lastRunSummary: RunSummary | null = null;
  private nextId = 1;

  addBet(
    domain: string,
    c: {
      title: string;
      claim: string;
      alpha: number;
      opportunityScore?: number;
      exams: ExamRecord[];
    },
    bet: Partial<FalsifiableBet>
  ): number {
    const bid = this.nextId++;
    this.betsList.push({
      id: bid,
      ts: Date.now() / 1000,
      domain,
      title: c.title,
      claim: c.claim,
      prediction: bet.prediction ?? "",
      targetPopulation: bet.targetPopulation ?? "Target domain operators",
      indicator: bet.indicator ?? "",
      observationMethod: bet.observationMethod ?? "Manual tracking log",
      due_days: Number(bet.days ?? 90),
      prob: Number(bet.probability ?? 0.5),
      passThreshold: bet.passThreshold ?? "Pre-registered target threshold met",
      failThreshold: bet.failThreshold ?? "Below minimum viability threshold",
      cost: bet.cost ?? "TBD",
      decisionOnPass: bet.decisionOnPass ?? "Advance to prototype",
      decisionOnFail: bet.decisionOnFail ?? "Kill or pivot wedge",
      alpha: c.alpha,
      opportunityScore: c.opportunityScore ?? 0,
      status: "open",
      outcome: null,
    });
    this.reviewsMap.set(
      bid,
      c.exams.map((e) => ({ model: e.model, score: e.score }))
    );
    return bid;
  }

  bets(): BetRecord[] {
    return [...this.betsList].reverse().slice(0, 100);
  }

  resolve(betId: number, hit: boolean, verificationNote = "Human-reported outcome"): boolean {
    const out = hit ? 1 : 0;
    const bet = this.betsList.find((b) => b.id === betId);
    if (!bet || bet.status === "resolved") {
      return false;
    }
    const reviews = this.reviewsMap.get(betId) ?? [];
    const perModelBrier: Array<{ model: string; brier: number }> = [];
    for (const { model, score } of reviews) {
      const b = (score / 5.0 - out) ** 2;
      const prev = this.calibMap.get(model);
      if (prev) {
        prev.n += 1;
        prev.sumBrier += b;
      } else {
        this.calibMap.set(model, { n: 1, sumBrier: b });
      }
      perModelBrier.push({ model, brier: Math.round(b * 1000) / 1000 });
    }
    const resolvedAt = new Date().toISOString();
    bet.status = "resolved";
    bet.outcome = out;
    bet.verificationNote = verificationNote;
    bet.resolvedAt = resolvedAt;

    const currentWeights = this.weights();
    this.historyList.unshift({
      betId,
      title: bet.title,
      outcome: out,
      resolvedAt,
      verificationNote,
      updates: perModelBrier.map((u) => ({
        model: u.model,
        brier: u.brier,
        weightAfter: currentWeights[u.model] ?? 1.0,
      })),
    });
    if (this.historyList.length > 50) {
      this.historyList.length = 50;
    }
    return true;
  }

  /** Weight = 1/(0.1+mean Brier), normalised to mean 1. Unscored models stay at 1.0. */
  weights(): Record<string, number> {
    if (this.calibMap.size === 0) {
      return {};
    }
    const raw: Record<string, number> = {};
    for (const [m, { n, sumBrier }] of this.calibMap.entries()) {
      const meanBrier = sumBrier / n;
      raw[m] = 1 / (0.1 + meanBrier);
    }
    const values = Object.values(raw);
    const mean = values.reduce((acc, v) => acc + v, 0) / values.length;
    const out: Record<string, number> = {};
    for (const [m, v] of Object.entries(raw)) {
      out[m] = Math.round((v / mean) * 1000) / 1000;
    }
    return out;
  }

  modelStats(): ModelCalibrationStat[] {
    const w = this.weights();
    const stats: ModelCalibrationStat[] = [];
    for (const [model, { n, sumBrier }] of this.calibMap.entries()) {
      stats.push({
        model,
        resolvedCount: n,
        meanBrier: Math.round((sumBrier / n) * 1000) / 1000,
        weight: w[model] ?? 1.0,
      });
    }
    return stats;
  }

  calibrationHistory(): CalibrationHistoryEntry[] {
    return this.historyList;
  }

  setLastRun(summary: RunSummary): void {
    this.lastRunSummary = summary;
  }

  getLastRun(): RunSummary | null {
    return this.lastRunSummary;
  }
}
