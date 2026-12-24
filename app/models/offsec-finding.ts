import Model, { attr } from '@ember-data/model';

export interface OffsecFindingEvidence {
  id: number;
  evidence_id: string;
  step: number;
  source: string;
  strength: string;
  tool: string;
  ok: boolean;
  summary: string;
  content: string;
  error: string;
  metadata: Record<string, unknown>;
}

/** One protection check the app was seen running, with its backtrace (`detail.detection_backtrace[]`). */
export interface OffsecDetectionTrigger {
  mechanism_id?: string;
  /** The primitive the check ran, e.g. `file-exists` or `jb-probe`. */
  kind?: string;
  arg?: string;
  layer?: string;
  /** The first app-owned frame: the method to hook or patch. */
  app_frame?: string | null;
  /** Android only: `app_frame` resolved to a file in the decoded APK. */
  smali_path?: string | null;
  stack?: string[];
}

/** Where the API places a finding after the run; `_inferred` means deduced, not watched. */
export enum OffsecFindingPostureEnum {
  BYPASSED = 'bypassed',
  BYPASSED_INFERRED = 'bypassed_inferred',
  HELD = 'held',
  HELD_INFERRED = 'held_inferred',
  REACTION_CUT = 'reaction_cut',
  NOT_ENFORCED = 'not_enforced',
  ACTIVE_UNTESTED = 'active_untested',
  UNTESTED = 'untested',
}

export default class OffsecFindingModel extends Model {
  @attr('string')
  declare signatureId: string;

  @attr('string')
  declare name: string;

  @attr('string')
  declare category: string;

  @attr('string')
  declare checkType: string;

  @attr('boolean')
  declare detected: boolean;

  /** True when the check fired at runtime (it has a detection backtrace), not just detected. */
  @attr('boolean')
  declare triggered: boolean;

  @attr('string')
  declare outcome: string;

  /** An `OffsecFindingPostureEnum` value; empty on scans synced before the API sent it. */
  @attr('string')
  declare posture?: string;

  @attr('number')
  declare score: number | null;

  @attr('string')
  declare band: string;

  @attr('string')
  declare rationale: string;

  @attr('number')
  declare order: number;

  @attr()
  declare detail: Record<string, unknown> | undefined;

  @attr()
  declare evidence: OffsecFindingEvidence[] | undefined;

  @attr('string')
  declare fridaScript?: string;

  @attr()
  declare impact?: unknown;

  @attr()
  declare businessRisk?: unknown;

  @attr()
  declare exploitEvidence?: unknown;

  /** The API's posture when it says more than the outcome; `untested` adds nothing to it. */
  private get decidedPosture(): string {
    const posture = this.posture || '';

    return posture === OffsecFindingPostureEnum.UNTESTED ? '' : posture;
  }

  /** The agent got past this protection — the finding that actually matters. */
  get isExploited(): boolean {
    const posture = this.decidedPosture;

    return posture
      ? posture === OffsecFindingPostureEnum.BYPASSED ||
          posture === OffsecFindingPostureEnum.BYPASSED_INFERRED
      : this.outcome === 'bypassed';
  }

  get isResisted(): boolean {
    const posture = this.decidedPosture;

    return posture
      ? posture === OffsecFindingPostureEnum.HELD ||
          posture === OffsecFindingPostureEnum.HELD_INFERRED
      : this.outcome === 'resisted';
  }

  /** The outcome was deduced for this check, not watched. */
  get isInferred(): boolean {
    return (
      this.posture === OffsecFindingPostureEnum.BYPASSED_INFERRED ||
      this.posture === OffsecFindingPostureEnum.HELD_INFERRED
    );
  }

  /** Bypassed indirectly: deduced, or still running in an app the run unblocked with its reaction cut. */
  get isNeutralized(): boolean {
    return (
      this.posture === OffsecFindingPostureEnum.REACTION_CUT ||
      this.posture === OffsecFindingPostureEnum.BYPASSED_INFERRED
    );
  }

  /** Seen firing in an app that never blocked: the app ran the check and ignored it. */
  get isNotEnforced(): boolean {
    return this.posture === OffsecFindingPostureEnum.NOT_ENFORCED;
  }

  get isNotBypassedOrResisted(): boolean {
    return !this.isExploited && !this.isResisted;
  }

  /** The check fired at runtime but no bypass was completed — active, observed, not defeated. */
  get isTriggered(): boolean {
    if (this.decidedPosture) {
      return this.decidedPosture === OffsecFindingPostureEnum.ACTIVE_UNTESTED;
    }

    return this.triggered && this.isNotBypassedOrResisted;
  }

  /** Detected in the app, but the check never fired during the run — present, not triggered. */
  get isUntriggered(): boolean {
    if (this.decidedPosture) {
      return false;
    }

    return (
      !this.triggered &&
      this.isNotBypassedOrResisted &&
      (this.outcome === 'not_attempted' || this.outcome === 'unassessed')
    );
  }

  get wasAttempted(): boolean {
    return (
      this.outcome !== 'not_attempted' &&
      this.outcome !== 'unassessed' &&
      this.outcome !== ''
    );
  }

  /**
   * How the outcome should read in the UI. Kept here rather than in a helper so the
   * table, the detail header and the tabs cannot drift apart.
   */
  get outcomeClass():
    'exploited' | 'defended' | 'errored' | 'detected' | 'not-applicable' {
    switch (this.outcome) {
      case 'bypassed':
        return 'exploited';
      case 'resisted':
        return 'defended';
      case 'error':
        return 'errored';
      case 'not_attempted':
      case 'unassessed':
        return 'detected';
      default:
        return 'not-applicable';
    }
  }

  /** Severity is only meaningful once a protection has actually been bypassed. */
  get severity(): 'critical' | 'high' | 'medium' | 'low' | 'none' {
    if (!this.isExploited) {
      return 'none';
    }

    switch ((this.band || '').toLowerCase()) {
      case 'weak':
        return 'critical';
      case 'moderate':
        return 'high';
      case 'strong':
        return 'medium';
      case 'very_strong':
        return 'low';
      default:
        return 'medium';
    }
  }

  get bandLabel(): string {
    return (this.band || '').replaceAll('_', ' ');
  }

  get evidenceList(): OffsecFindingEvidence[] {
    return this.evidence ?? [];
  }

  get attempts(): Array<Record<string, unknown>> {
    return (this.detail?.['attempts'] as Array<Record<string, unknown>>) ?? [];
  }

  get bypassAttempted(): Record<string, unknown> | null {
    return (
      (this.detail?.['bypass_attempted'] as Record<string, unknown>) ?? null
    );
  }

  get detectionEvidence(): Array<Record<string, unknown>> {
    return (
      (this.detail?.['detection_evidence'] as Array<Record<string, unknown>>) ??
      []
    );
  }

  get techniqueId(): string {
    const firstAttempt = this.attempts[0];

    return (
      (firstAttempt?.['technique_id'] as string) ||
      (this.bypassAttempted?.['catalog_id'] as string) ||
      ''
    );
  }

  get techniqueTags(): string[] {
    if (!this.techniqueId) {
      return [];
    }

    return this.techniqueId.split('+').filter(Boolean);
  }
}

declare module 'ember-data/types/registries/model' {
  export default interface ModelRegistry {
    'offsec-finding': OffsecFindingModel;
  }
}
