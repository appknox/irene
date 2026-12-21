import Model, { attr } from '@ember-data/model';
import dayjs from 'dayjs';

import ENUMS from 'irene/enums';
import { OffsecFindingPostureEnum } from 'irene/models/offsec-finding';

export enum ResilienceBandEnum {
  WEAK = 'weak',
  MODERATE = 'moderate',
  STRONG = 'strong',
  VERY_STRONG = 'very_strong',
}

/** The run verdict the API states in `summary.verdict`. */
export enum OffsecRunVerdictEnum {
  BYPASSED = 'bypassed',
  RESISTED = 'resisted',
  NOT_ATTEMPTED = 'not_attempted',
  ERROR = 'error',
}

export const BAND_TO_RISK_RATING: Record<
  string,
  'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW'
> = {
  [ResilienceBandEnum.WEAK]: 'CRITICAL',
  [ResilienceBandEnum.MODERATE]: 'HIGH',
  [ResilienceBandEnum.STRONG]: 'MEDIUM',
  [ResilienceBandEnum.VERY_STRONG]: 'LOW',
  'very-strong': 'LOW',
};

/** Artifact metadata. Download URLs are minted on demand — see the adapter. */
export interface OffsecScanArtifact {
  name: string;
  size: number;
  content_type: string;
  download_url?: string;
  description?: string;
  desc?: string;
}

/** Findings arrive embedded on the detail response; absent on list payloads. */
export interface OffsecScanEmbeddedFinding {
  id: number;
  signature_id: string;
  group?: string;
  name: string;
  category: string;
  check_type: string;
  detected: boolean;
  // True when the check fired at runtime (it has a detection backtrace), as opposed to being
  // detected only by static analysis. Distinguishes a triggered check from an untriggered one.
  triggered?: boolean;
  /** An `OffsecFindingPostureEnum` value; empty on scans synced before the API sent it. */
  posture?: string;
  outcome: string;
  score: number | null;
  band: string;
  rationale: string;
  order: number;
  evidence_ids: string[];
}

/** How the session's CVSS score was reached; empty when nothing was scored. */
export interface OffsecCvssScoring {
  distinct_scored_findings?: number;
  /** Distinct findings per band, keyed Critical, High, Medium and Low. */
  count_by_cvss_severity?: Record<string, number>;
  /** False when an audit did not run, so the score is a lower bound. */
  all_findings_audited?: boolean;
}

/** The audit's CVSS v4 rating of one finding. */
export interface PentestFindingCvss {
  version?: string;
  vector?: string;
  score?: number;
  /** Critical, High, Medium or Low. */
  rating?: string;
  because?: string;
}

/** The reviewer's call on a finding: `valid` for a real issue, `fp` for a false positive. */
export interface PentestFindingAudit {
  status?: string;
  reason?: string;
  cvss?: PentestFindingCvss | null;
}

/** Something the agent set out to prove for a goal, and how the run settled it. */
export interface PentestHypothesis {
  id: string;
  text: string;
  /** `app` when it is about the app, `method` when it is about how the agent can test it. */
  scope?: string;
  /** confirmed or refuted; anything else is still open. */
  status?: string;
  /** True when it came over from an earlier run. */
  carried?: boolean;
  /** Ids of the observations that settled it. */
  evidence?: number[];
  notebook_id?: string;
  refuted_because?: string;
}

export interface PentestFinding {
  /** F1, F2…; techniques name the findings behind them by this id. */
  id?: string;
  pattern?: string;
  kind?: string;
  value?: string;
  redacted?: string;
  verb?: string;
  where?: string;
  quote?: string;
  observation_id?: number;
  places?: string[];
  severity?: number;
  severity_because?: string[];
  exploitability?: string;
  exploitability_because?: string;
  facts?: string[];
  reached?: string[];
  audit?: PentestFindingAudit;
  /** What the finding means for an attacker, in prose. */
  review?: string;
  /** Read from the package before the run started. */
  pre_run?: boolean;
  /** Seen when the app launched. */
  at_launch?: boolean;
  /** Ids of the techniques that turned it up. */
  techniques?: string[];
  /** False when a proof of concept tried and failed to reproduce it. */
  reproduced?: boolean;
  poc_reason?: string;
}

export interface PentestPlan {
  number: number;
  status: string;
  hypothesis: string;
  steps: string[];
  reasoning: string;
  expected: string;
  rollback?: string;
  attempt?: number;
  max_attempts?: number;
  reason?: string;
  observations?: number[];
}

export interface PentestObservation {
  at?: string;
  id: number;
  note: string;
  step: number;
  verb: string;
  state?: number;
  epoch?: number;
  params?: Record<string, unknown>;
  outcome: string;
  elapsed_ms: number;
  /** The tool's raw output; can run to megabytes, so it is only ever shown cut short. */
  output?: string;
}

/**
 * How far the agent got on a business risk. When a goal carries one, its detail page uses the
 * layout for that verdict: exploited and partial share one, the others each have their own.
 */
export type GoalVerdict =
  'exploited' | 'partial' | 'weakness' | 'untested' | 'held';

export interface GoalPathStep {
  /** The id of the technique this step uses, when it has one. */
  label?: string | null;
  text: string;
  /** The tool the agent called for this step, when the step was read out of a route string. */
  verb?: string;
}

/** One way the agent tried for the goal: a single technique, or several chained together. */
export interface GoalPath {
  /** The number techniques use to name the paths they were tried on. */
  number?: number;
  /** succeeded, spent, abandoned or active; succeeded means the plan saw the evidence it predicted, not that the goal was exploited. */
  status?: string;
  type: 'individual' | 'chain';
  steps: GoalPathStep[];
  expected?: string;
  outcome: string;
  summary?: string;
  /** Ids of the goal's observations this path recorded. */
  observations?: number[];
}

export type GoalTechniqueStatus =
  'exploited' | 'confirmed' | 'safe' | 'not_tested';

/** One secret the agent recovered: the line it was read from and why it matters. */
export interface GoalCredential {
  quote?: string;
  exploitability_because?: string;
  severity_because: string[];
}

/** A technique the agent assessed for a goal, with its result and how to fix it. */
export interface GoalTechnique {
  id: string;
  category: string;
  name: string;
  flaw: string;
  status: GoalTechniqueStatus;
  description?: string;
  impact?: string;
  location?: string;
  evidence?: string;
  repro?: string[];
  fix?: string;
  fix_steps?: string[];
  refs?: string[];
  tried?: string;
  outcome?: string;
  safe_result?: string;
  safe_conclusion?: string;
  /** The secrets behind a finding; a grouped card lists each one. */
  credentials?: GoalCredential[];
  /** Numbers of the paths the technique was tried on. */
  paths?: number[];
  /** The findings it turned up; listed in place of the credentials when present. */
  findings?: PentestFinding[];
  hypotheses?: PentestHypothesis[];
  /** The highest-scoring CVSS rating among the findings behind it. */
  cvss?: PentestFindingCvss;
  reproduced?: boolean;
  poc_reason?: string;
}

/** A value the agent recovered, and the observation it was read in. */
export interface PentestTechniqueEvidence {
  pattern?: string;
  value?: string;
  observation_id?: number;
  /** Id of the finding the value belongs to. */
  finding?: string;
}

/** A technique as the agent reports it, before resolveGoalView turns it into a GoalTechnique. */
export interface PentestTechnique {
  id: string;
  name: string;
  category: string;
  status: 'worked' | 'failed' | 'unproven';
  how?: string;
  why_failed?: string;
  paths?: number[];
  /** Full hypotheses on current payloads; older ones send only their ids. */
  hypotheses?: (PentestHypothesis | string)[];
  evidence?: PentestTechniqueEvidence[];
  impact?: string;
  fix?: string;
  findings?: PentestFinding[];
}

export interface PentestGoalResult {
  goal_id: string;
  goal_name: string;
  package?: string;
  status?: string;
  reason?: string;
  steps?: number;
  calls?: number;
  elapsed_seconds?: number;
  planning?: {
    asked?: number;
    opened?: number;
    single?: number;
    refused?: number;
  };
  // A GoalVerdict, or a newer value this page doesn't know yet
  verdict?: string;
  description?: string;
  detail?: string;
  paths?: GoalPath[];
  techniques?: (GoalTechnique | PentestTechnique)[];
  findings_count?: number;
  findings?: PentestFinding[];
  plans?: PentestPlan[];
  hypotheses?: PentestHypothesis[];
  observations?: PentestObservation[];
  created_at?: string;
  updated_at?: string;
}

/** A goal with its techniques in the shape the goal page reads. */
export interface ResolvedGoalResult extends Omit<
  PentestGoalResult,
  'techniques'
> {
  techniques?: GoalTechnique[];
  /** Findings no technique lists or was matched to; shown on the goal page on their own. */
  unclaimed_findings?: PentestFinding[];
}

export default class OffsecScanModel extends Model {
  @attr('number')
  declare targetId: number | null;

  @attr('number')
  declare fileId: number;

  @attr('number')
  declare projectId: number;

  @attr('string')
  declare fileName: string;

  @attr('string')
  declare packageName: string;

  /**
   * Friendly app name and version, mirrored onto the scan payload from the file the
   * run targeted. Both are absent on older payloads, so every reader must fall back.
   */
  @attr('string')
  declare appName: string;

  @attr('string')
  declare version: string;

  @attr('string')
  declare platform: string;

  @attr('number')
  declare status: number;

  @attr('string')
  declare statusReason: string;

  @attr('string')
  declare objective: string;

  @attr('string')
  declare deviceSerial: string;

  @attr('string')
  declare vncUrl: string;

  @attr('string')
  declare vncToken: string;

  @attr('string')
  declare screenUrl: string;

  @attr('string')
  declare screenToken: string;

  @attr()
  declare screen:
    | {
        url?: string;
        ws_url?: string;
        token?: string;
      }
    | undefined;

  @attr('string')
  declare riskRating: string;

  @attr('number')
  declare overallResilience: number | null;

  @attr('string')
  declare resilienceBand: string;

  /** The highest CVSS v4 score among the session's reproduced findings; null when unscored. */
  @attr('number')
  declare maxCvss: number | null;

  @attr('string')
  declare cvssSeverity: string;

  @attr()
  declare cvssScoring: OffsecCvssScoring;

  /**
   * Headline counters, protection-centric because the agent runs the investigate lane:
   * it reports the mechanisms it found and assessed, not a tally of attacks.
   * `findingsUnassessed` is the honest denominator — detected but never attempted.
   */
  @attr('number')
  declare protectionsDetected: number;

  @attr('number')
  declare protectionsBypassed: number;

  @attr('number')
  declare findingsAssessed: number;

  @attr('number')
  declare findingsUnassessed: number;

  /**
   * The agent's narrative envelope (claim, confidence, evidence count) — its shape
   * depends on the run kind and it carries no numbers on this lane. Never the source
   * of the counters above; those are flattened onto the payload's top level.
   */
  @attr()
  declare summary: Record<string, unknown> | undefined;

  @attr()
  declare artifacts: OffsecScanArtifact[] | undefined;

  @attr()
  declare findings:
    | OffsecScanEmbeddedFinding[]
    | Record<
        string,
        | OffsecScanEmbeddedFinding
        | OffsecScanEmbeddedFinding[]
        | Record<string, unknown>
      >
    | undefined;

  @attr()
  declare pentestResult:
    | PentestGoalResult
    | PentestGoalResult[]
    | Record<string, unknown>
    | Record<string, unknown>[]
    | string
    | undefined;

  @attr()
  declare pentestResults:
    PentestGoalResult[] | Record<string, unknown>[] | string | undefined;

  /** One entry per business-risk goal; the source the Business Risks tab reads first. */
  @attr()
  declare pentestGoalResults: PentestGoalResult[] | undefined;

  @attr()
  declare pentest_result:
    | PentestGoalResult
    | PentestGoalResult[]
    | Record<string, unknown>
    | Record<string, unknown>[]
    | string
    | undefined;

  @attr()
  declare pentest_results:
    PentestGoalResult[] | Record<string, unknown>[] | string | undefined;

  @attr('string')
  declare appLogoUrl: string;

  @attr('string')
  declare iconUrl: string;

  @attr('string')
  declare versionCode: string;

  @attr('string')
  declare assessmentType: string;

  @attr('string')
  declare assessment_type: string;

  @attr('number')
  declare devFramework: number;

  @attr('boolean')
  declare isStaticScanStarted: boolean;

  @attr('boolean')
  declare staticScanStarted: boolean;

  @attr('string')
  declare sha1hash: string;

  @attr('string')
  declare sha1: string;

  @attr('string')
  declare md5hash: string;

  @attr('string')
  declare md5: string;

  @attr('string')
  declare sha256: string;

  @attr('string')
  declare injection: string;

  @attr('number')
  declare attacksLaunched: number;

  @attr('number')
  declare attacksExploited: number;

  @attr('number')
  declare attacksDefended: number;

  @attr('date')
  declare completedAt: Date | null;

  @attr('date')
  declare createdAt: Date | null;

  @attr('date')
  declare updatedAt: Date | null;

  cachedLogLines?: string[];
  cachedLogUrl?: string;
  logAttempted?: boolean;

  get formattedUploadedOn(): string | null {
    if (!this.createdAt) {
      return null;
    }

    return dayjs(this.createdAt).format('ddd MMM DD YYYY, h:mm:ss A');
  }

  get targetFileId(): number | string | null {
    let raw: unknown =
      this.fileId ??
      (this as unknown as Record<string, unknown>)['file_id'] ??
      (this as unknown as Record<string, unknown>)['file'];

    if (
      raw &&
      typeof raw === 'object' &&
      'id' in (raw as Record<string, unknown>)
    ) {
      raw = (raw as Record<string, unknown>)['id'];
    }

    if (
      (typeof raw === 'number' || typeof raw === 'string') &&
      String(raw).trim() !== ''
    ) {
      return raw as number | string;
    }

    return this.id ? String(this.id) : null;
  }

  get displayTargetId(): number | string {
    const rawTargetId =
      this.targetId ??
      (this as unknown as Record<string, unknown>)['target_id'] ??
      (this as unknown as Record<string, unknown>)['targetId'];

    if (
      rawTargetId !== null &&
      rawTargetId !== undefined &&
      String(rawTargetId).trim() !== ''
    ) {
      return rawTargetId as number | string;
    }

    return this.id;
  }

  get sha1Value(): string | null {
    return this.sha1hash || this.sha1 || null;
  }

  get md5Value(): string | null {
    return this.md5hash || this.md5 || null;
  }

  get appIconUrl(): string | null {
    return (
      this.iconUrl ||
      this.appLogoUrl ||
      ((this as unknown as Record<string, unknown>)['icon_url'] as string) ||
      ((this as unknown as Record<string, unknown>)[
        'app_logo_url'
      ] as string) ||
      null
    );
  }

  get versionLabel(): string {
    if (
      this.version !== null &&
      this.version !== undefined &&
      String(this.version).trim() !== ''
    ) {
      return String(this.version);
    }

    return '—';
  }

  get devFrameworkCode(): number | string | null {
    return (
      this.devFramework ??
      (this as unknown as Record<string, unknown>)['dev_framework'] ??
      (this as unknown as Record<string, unknown>)['development_framework'] ??
      null
    );
  }

  get devFrameworkLabel(): string {
    const raw = this.devFrameworkCode;

    const frameworkMap: Record<number, string> = {
      [-1]: 'Unknown',
      0: 'Android Native',
      1: 'React Native',
      2: 'Flutter',
      3: 'Xamarin',
      4: 'Cordova',
      5: 'Android (Unknown)',
      6: 'iOS Native',
      7: 'Swift',
      8: 'React Native',
      9: 'Flutter',
      10: 'Xamarin',
      11: 'Cordova',
      12: 'iOS (Unknown)',
    };

    if (raw !== null && raw !== undefined && String(raw).trim() !== '') {
      const numKey = Number(raw);
      if (!Number.isNaN(numKey) && numKey in frameworkMap) {
        return frameworkMap[numKey] ?? '—';
      }
      if (typeof raw === 'string' && (raw as string).trim()) {
        return raw as string;
      }
    }

    return '—';
  }

  get isStaticScanStartedValue(): boolean {
    return Boolean(
      this.isStaticScanStarted ??
      this.staticScanStarted ??
      (this as unknown as Record<string, unknown>)['is_static_scan_started'] ??
      (this as unknown as Record<string, unknown>)['static_scan_started']
    );
  }

  get displayErrorMessage(): string | null {
    const reason = this.statusReason;
    if (reason && String(reason).trim()) {
      return String(reason)
        .trim()
        .replaceAll(
          'result.resilience.json',
          '"Risk rating + per-finding results"'
        );
    }

    return null;
  }

  get displayName(): string {
    return (
      this.appName || this.fileName || this.packageName || `scan ${this.id}`
    );
  }

  get platformIcon(): 'android' | 'apple' {
    return this.platform === 'ios' ? 'apple' : 'android';
  }

  get isNotStarted(): boolean {
    return this.status === ENUMS.OFFSEC_SCAN_STATUS.NOT_STARTED;
  }

  get isQueued(): boolean {
    return this.status === ENUMS.OFFSEC_SCAN_STATUS.QUEUED;
  }

  get isRunning(): boolean {
    return this.status === ENUMS.OFFSEC_SCAN_STATUS.RUNNING;
  }

  get isCompleted(): boolean {
    return this.status === ENUMS.OFFSEC_SCAN_STATUS.COMPLETED;
  }

  get isFailed(): boolean {
    return this.status === ENUMS.OFFSEC_SCAN_STATUS.FAILED;
  }

  /** Terminal runs stop polling and can load their persisted log. */
  get isTerminal(): boolean {
    return this.isCompleted || this.isFailed;
  }

  get isInProgress(): boolean {
    return !this.isTerminal;
  }

  /**
   * A finished run whose detail payload is already in the store (list payloads carry no
   * `findings`), so pages can show it without fetching the multi-megabyte detail again.
   * A queued or running scan is never served from cache: it must stay live.
   */
  get isLoadedTerminal(): boolean {
    return this.isTerminal && this.findings !== undefined;
  }

  /**
   * Risk bucket for the table's colour coding. Falls back to the resilience band
   * when the agent did not emit a rating, so a completed run is never blank.
   */
  get effectiveResilience(): number | null {
    if (
      this.overallResilience !== null &&
      this.overallResilience !== undefined
    ) {
      return this.overallResilience;
    }

    const detected = this.protectionsDetected ?? 0;

    if (detected === 0) {
      return null;
    }

    const bypassed = this.protectionsBypassed ?? 0;

    return Math.round(((detected - bypassed) / detected) * 100);
  }

  get effectiveRiskRating(): 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | null {
    if (!this.isTerminal) {
      return null;
    }

    const rating = (this.riskRating || '').trim().toUpperCase();

    if (['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'].includes(rating)) {
      return rating as 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    }

    if (rating === 'MODERATE') {
      return 'HIGH';
    }

    const band = (this.resilienceBand || '').toLowerCase().replace('-', '_');

    if (band && BAND_TO_RISK_RATING[band]) {
      return BAND_TO_RISK_RATING[band];
    }

    return null;
  }

  get riskClass():
    'critical' | 'high' | 'medium' | 'low' | 'unknown' | 'not_assessed' {
    const effective = this.effectiveRiskRating;

    if (effective) {
      return effective.toLowerCase() as 'critical' | 'high' | 'medium' | 'low';
    }

    if (!this.isTerminal) {
      return 'unknown';
    }

    return 'not_assessed';
  }

  get resilienceClass():
    'weak' | 'medium' | 'strong' | 'very-strong' | 'unknown' {
    const score = this.effectiveResilience;

    if (score === null || score === undefined) {
      return 'unknown';
    }

    if (score < 40) {
      return 'weak';
    }

    if (score < 80) {
      return 'medium';
    }

    if (score < 95) {
      return 'strong';
    }

    return 'very-strong';
  }

  get protectionsResisted(): number {
    const total = this.findingsAssessed ?? this.protectionsDetected ?? 0;

    return Math.max(total - (this.protectionsBypassed ?? 0), 0);
  }

  /** The scan summary as an object; some payloads send it as a JSON string. */
  get summaryObject(): Record<string, unknown> {
    if (typeof this.summary === 'string') {
      try {
        return (JSON.parse(this.summary) as Record<string, unknown>) ?? {};
      } catch {
        return {};
      }
    }

    return typeof this.summary === 'object' && this.summary !== null
      ? this.summary
      : {};
  }

  get hasResilience(): boolean {
    return (
      this.isCompleted &&
      this.overallResilience !== null &&
      this.overallResilience !== undefined
    );
  }

  /** The assessment type from either payload spelling, lower-cased, or '' when the payload has none. */
  get assessmentTypeText(): string {
    return (this.assessmentType || this.assessment_type || '').toLowerCase();
  }

  get isComprehensive(): boolean {
    const raw = this.assessmentTypeText;

    if (raw) {
      return raw.includes('comprehensive');
    }

    return Boolean(this.hasPentestResult);
  }

  get isResilienceOnly(): boolean {
    const raw = this.assessmentTypeText;

    if (raw) {
      return raw.includes('resilience');
    }

    return !this.isComprehensive;
  }

  /** True only when the payload says so; unlike `isResilienceOnly` it never guesses from missing data. */
  get isExplicitlyResilienceOnly(): boolean {
    return this.assessmentTypeText.includes('resilience');
  }

  /** Single source for the date the list both shows and sorts on: when the run started, so a late finish or failure doesn't reorder it. */
  get scannedOn(): Date | null {
    return this.createdAt;
  }

  get scannedOnLabel(): string {
    return this.scannedOn ? dayjs(this.scannedOn).format('DD-MM-YYYY') : '-';
  }

  get protectionsBypassedLabel(): string {
    if (
      this.protectionsBypassed !== null &&
      this.protectionsBypassed !== undefined
    ) {
      return String(this.protectionsBypassed);
    }

    return '—';
  }

  get artifactList(): OffsecScanArtifact[] {
    return this.artifacts ?? [];
  }

  get findingList(): OffsecScanEmbeddedFinding[] {
    const raw = this.findings;
    let list: OffsecScanEmbeddedFinding[] = [];

    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      list = parseFindingsObject(raw as Record<string, unknown>);
    }

    // Keep every detected protection, every attempted one and any the API placed in a posture;
    // drop only entries that are none of those (noise). A detected-but-untested protection (a
    // probe the run never reached) still belongs in the list, with its unassessed badge.
    return list.filter(isFindingRelevant);
  }

  /**
   * The run's business-risk goals: `pentest_goal_results` when the API sends any, otherwise the
   * older `pentest_results` / `pentest_result` fields that earlier runs carry.
   */
  get pentestGoals(): PentestGoalResult[] {
    const goalResults = this.pentestGoalResults;

    if (Array.isArray(goalResults) && goalResults.length > 0) {
      return goalResults.filter(Boolean);
    }

    let raw: unknown =
      this.pentestResults ??
      this.pentestResult ??
      this.pentest_results ??
      this.pentest_result ??
      (this as unknown as Record<string, unknown>)['pentest_results'] ??
      (this as unknown as Record<string, unknown>)['pentest_result'];

    if (!raw) {
      const summaryObj = this.summaryObject;

      raw = summaryObj['pentest_results'] ?? summaryObj['pentest_result'];
    }

    if (!raw) {
      return [];
    }

    if (typeof raw === 'string') {
      try {
        raw = JSON.parse(raw);
      } catch {
        return [];
      }
    }

    if (Array.isArray(raw)) {
      return raw.filter(Boolean) as PentestGoalResult[];
    }

    if (typeof raw === 'object' && raw !== null) {
      const record = raw as Record<string, unknown>;
      if (
        'goal_id' in record ||
        'goal_name' in record ||
        'plans' in record ||
        'findings' in record
      ) {
        return [raw as unknown as PentestGoalResult];
      }

      const values = Object.values(record);
      if (values.length > 0 && typeof values[0] === 'object') {
        return values as unknown as PentestGoalResult[];
      }

      return [raw as unknown as PentestGoalResult];
    }

    return [];
  }

  get hasPentestResult(): boolean {
    return this.pentestGoals.length > 0;
  }
}

function parseFindingItem(
  item: unknown,
  key: string,
  fallbackOrder?: number
): OffsecScanEmbeddedFinding | null {
  if (!item || typeof item !== 'object') {
    return null;
  }
  const findingItem = item as OffsecScanEmbeddedFinding;

  return {
    ...findingItem,
    group: findingItem.group || key,
    signature_id: findingItem.signature_id || key,
    ...(fallbackOrder !== undefined
      ? { order: findingItem.order ?? fallbackOrder }
      : {}),
  };
}

function parseFindingsObject(
  raw: Record<string, unknown>
): OffsecScanEmbeddedFinding[] {
  const list: OffsecScanEmbeddedFinding[] = [];

  for (const [key, val] of Object.entries(raw)) {
    if (Array.isArray(val)) {
      val.forEach((item, index) => {
        const finding = parseFindingItem(item, key, index);
        if (finding) {
          list.push(finding);
        }
      });
    } else {
      const finding = parseFindingItem(val, key);
      if (finding) {
        list.push(finding);
      }
    }
  }

  return list;
}

/** Postures the API decided; a finding in one belongs in the list whatever its outcome. */
const DECIDED_POSTURES = new Set<string>(
  Object.values(OffsecFindingPostureEnum).filter(
    (posture) => posture !== OffsecFindingPostureEnum.UNTESTED
  )
);

function isFindingRelevant(finding: OffsecScanEmbeddedFinding): boolean {
  if (!finding.outcome) {
    return false;
  }
  if (finding.detected || DECIDED_POSTURES.has(finding.posture ?? '')) {
    return true;
  }

  return (
    finding.outcome !== 'not_attempted' && finding.outcome !== 'unassessed'
  );
}

declare module 'ember-data/types/registries/model' {
  export default interface ModelRegistry {
    'offsec-scan': OffsecScanModel;
  }
}
