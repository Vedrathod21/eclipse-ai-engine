export type RiskTolerance = "low" | "medium" | "high";
export type RunMode = "mock" | "live";
export type EvidenceGrade = "A" | "B" | "C";
export type DecisionGate = "GO" | "TEST" | "HOLD" | "KILL";

export interface InputScope {
  domain: string;
  objective: string;
  geography: string;
  professions: string;
  firstCustomer: string;
  constraints: string;
  riskTolerance: RiskTolerance;
  mock: boolean;
}

export interface CouncilRole {
  role: string;
  mandate: string;
  assumptions: string;
  evidenceUsed: string;
  uncertainty: string;
  deliverable: string;
  source: "user-specified" | "core-council";
}

export interface ModelRosterEntry {
  id: string;
  name: string;
  family: string;
  provider: string;
  modelId: string;
  mode: "real" | "simulated";
  status: "ready" | "missing_key" | "error";
  error?: string;
}

export interface EvidenceItem {
  claim: string;
  sourceTitle: string;
  publisher: string;
  publicationDate: string;
  url: string;
  sourceType: string;
  accessDate: string;
  establishes: string;
  doesNotEstablish: string;
  grade: EvidenceGrade;
}

export interface PriorArtItem {
  name: string;
  category: "product" | "company" | "patent" | "paper" | "oss";
  url: string;
  summary: string;
  gap: string;
}

export interface ExamDimensionScores {
  severity: number;
  evidence: number;
  feasibility90: number;
  distribution: number;
  defensibility: number;
  scalability: number;
  economic: number;
  safety: number;
}

export interface ExamRecord {
  model: string;
  family: string;
  score: number;
  kill: number;
  scores: ExamDimensionScores;
  decision: DecisionGate;
  disconfirmingEvidence: string;
  objection: string;
  smallestExperiment: string;
}

export interface FalsifiableBet {
  prediction: string;
  targetPopulation: string;
  indicator: string;
  observationMethod: string;
  days: number;
  probability: number;
  passThreshold: string;
  failThreshold: string;
  cost: string;
  decisionOnPass: string;
  decisionOnFail: string;
}

export interface BuildabilityPlan {
  firstUser: string;
  firstBuyer: string;
  firstWorkflow: string;
  conciergeTest: string;
  smallestPrototype: string;
  requiredDataPermissions: string;
  architectureDeps: string;
  teamRoles: string[];
  budgetRange: string;
  milestones: {
    d30: string;
    d60: string;
    d90: string;
  };
  successCriteria: string;
  killCriteria: string;
  opsBurden: string;
  gate: DecisionGate;
  holdReason?: string;
}

export interface SafetyFlags {
  domains: string[];
  specialistReviewRequired: boolean;
  privacyMinimisationNote: string;
  hardStop: boolean;
}

export interface DissentCluster {
  title: string;
  proposers: string[];
  families: string[];
  support: number;
  rarity: number;
  clusterType: "consensus" | "minority" | "single-model";
  sharedAssumption: string;
  strongestDisagreement: string;
}

export interface Candidate {
  title: string;
  claim: string;
  problem: string;
  affectedUser: string;
  workaround: string;
  why_now: string;
  firstUseCase: string;
  globalRelevance: string;
  keyAssumptions: string[];
  evidenceNeeded: string;
  incumbent: string;
  proposers: string[];
  families: string[];
  support: number;
  rarity: number;
  clusterType: "consensus" | "minority" | "single-model";
  sharedAssumption: string;
  strongestDisagreement: string;
  origin: "cast" | "inversion";
  evidence: EvidenceItem[];
  priorArt: PriorArtItem[];
  priorArtScope: string;
  exams: ExamRecord[];
  survival: number;
  kill: number;
  alpha: number;
  opportunityScore: number;
  uncertaintyPenalty: number;
  componentScores: ExamDimensionScores;
  decision: DecisionGate;
  safetyFlags: SafetyFlags;
  buildability?: BuildabilityPlan;
  bet?: FalsifiableBet;
  bet_id?: number;
}

export interface AuditEntry {
  ts: string;
  stage: string;
  actor: string;
  promptVersion: string;
  status: "ok" | "error";
  detail: string;
}

export interface RunSummary {
  ts: string;
  promptVersion: string;
  scope: InputScope;
  council: CouncilRole[];
  roster: ModelRosterEntry[];
  dissentMap: DissentCluster[];
  candidates: Candidate[];
  weights: Record<string, number>;
  errors: string[];
  auditLog: AuditEntry[];
  liveResearchUsed: boolean;
}
