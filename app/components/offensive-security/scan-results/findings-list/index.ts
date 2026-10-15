import Component from '@glimmer/component';
import { action } from '@ember/object';

import { OffsecFindingPostureEnum } from 'irene/models/offsec-finding';
import { OffsecRunVerdictEnum } from 'irene/models/offsec-scan';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecScanEmbeddedFinding } from 'irene/models/offsec-scan';

export interface FindingGroup {
  key: string;
  title: string;
  summary: string;
  status: string;
  triggeredCount: number;
  bypassedCount: number;
  findings: OffsecScanEmbeddedFinding[];
}

export type PostureKey =
  | 'bypassed'
  | 'reaction_cut'
  | 'held'
  | 'held_inferred'
  | 'triggered'
  | 'not_enforced'
  | 'untested';

export interface OffensiveSecurityScanResultsFindingsListSignature {
  Args: {
    scan?: OffsecScanModel | null;
    findings: OffsecScanEmbeddedFinding[];
    onFindingClick: (findingId: number) => void;
  };
}

/** Worst first, the order the posture bar draws its segments in. */
const POSTURE_ORDER: PostureKey[] = [
  'bypassed',
  'reaction_cut',
  'held',
  'held_inferred',
  'triggered',
  'not_enforced',
  'untested',
];

const POSTURE_BY_STATUS: Record<string, PostureKey> = {
  bypassed: 'bypassed',
  bypassed_inferred: 'bypassed',
  reaction_cut: 'reaction_cut',
  resisted: 'held',
  held_inferred: 'held_inferred',
  triggered: 'triggered',
  not_enforced: 'not_enforced',
};

const VERDICTS: string[] = Object.values(OffsecRunVerdictEnum);

/** The API's posture as a badge status; `untested` and older scans fall back to the outcome. */
const STATUS_BY_POSTURE: Record<string, string> = {
  [OffsecFindingPostureEnum.BYPASSED]: 'bypassed',
  [OffsecFindingPostureEnum.BYPASSED_INFERRED]: 'bypassed_inferred',
  [OffsecFindingPostureEnum.REACTION_CUT]: 'reaction_cut',
  [OffsecFindingPostureEnum.HELD]: 'resisted',
  [OffsecFindingPostureEnum.HELD_INFERRED]: 'held_inferred',
  [OffsecFindingPostureEnum.ACTIVE_UNTESTED]: 'triggered',
  [OffsecFindingPostureEnum.NOT_ENFORCED]: 'not_enforced',
};

/** Worst first, so a group's lead finding carries the status its badge shows. */
const STATUS_WEIGHT: Record<string, number> = {
  bypassed: 0,
  bypassed_inferred: 1,
  reaction_cut: 2,
  resisted: 3,
  held_inferred: 4,
  error: 5,
};

const BYPASSED_STATUSES = new Set(['bypassed', 'bypassed_inferred']);

/** Statuses that mean the check was seen firing; inferred ones were deduced, not watched. */
const FIRED_STATUSES = new Set([
  'bypassed',
  'resisted',
  'reaction_cut',
  'not_enforced',
  'triggered',
]);

export default class OffensiveSecurityScanResultsFindingsListComponent extends Component<OffensiveSecurityScanResultsFindingsListSignature> {
  get hasFindings() {
    return this.groupedFindings.length > 0;
  }

  /**
   * Groups findings by their key (e.g. "anti-debug-ptrace", "debug-settings-probe")
   * and formats the group title to Title Case ("Anti Debug Ptrace").
   */
  get groupedFindings(): FindingGroup[] {
    const weight = (finding: OffsecScanEmbeddedFinding) =>
      STATUS_WEIGHT[this.statusKey(finding)] ?? 6;

    // Keep detected protections, attempted ones and any the API placed in a posture; drop only
    // entries none of those. A detected-but-untested finding keeps its unassessed badge.
    const activeFindings = (this.args.findings ?? []).filter(
      (finding) =>
        Boolean(finding.outcome) &&
        (finding.detected ||
          Boolean(STATUS_BY_POSTURE[finding.posture || '']) ||
          (finding.outcome !== 'not_attempted' &&
            finding.outcome !== 'unassessed'))
    );

    if (activeFindings.length === 0) {
      return [];
    }

    const groupMap = new Map<string, OffsecScanEmbeddedFinding[]>();

    for (const finding of activeFindings) {
      const groupKey =
        finding.group || finding.signature_id || finding.category || 'other';

      const existing = groupMap.get(groupKey);
      if (existing) {
        existing.push(finding);
      } else {
        groupMap.set(groupKey, [finding]);
      }
    }

    const groups: FindingGroup[] = [];

    for (const [key, list] of groupMap.entries()) {
      list.sort(
        (a, b) => weight(a) - weight(b) || (a.order ?? 0) - (b.order ?? 0)
      );

      groups.push({
        key,
        title: this.formatGroupTitle(key),
        summary: list
          .map((finding) => finding.name)
          .filter(Boolean)
          .join(', '),
        // Sorted worst-first, so the lead finding carries the group's outcome
        status: this.statusKey(list[0] as OffsecScanEmbeddedFinding),
        // A bypassed or resisted check must have fired, even without a backtrace flag
        triggeredCount: list.filter(
          (finding) =>
            finding.triggered || FIRED_STATUSES.has(this.statusKey(finding))
        ).length,
        bypassedCount: list.filter((finding) =>
          BYPASSED_STATUSES.has(this.statusKey(finding))
        ).length,
        findings: list,
      });
    }

    return groups;
  }

  /** How many defenses sit in each posture; errors and unreached checks count as untested. */
  get postureCounts(): Record<PostureKey, number> {
    const counts = Object.fromEntries(
      POSTURE_ORDER.map((key) => [key, 0])
    ) as Record<PostureKey, number>;

    for (const group of this.groupedFindings) {
      counts[POSTURE_BY_STATUS[group.status] ?? 'untested']++;
    }

    return counts;
  }

  /** Bar segments for the postures that have at least one defense, worst first. */
  get postureSegments(): { key: PostureKey; count: number }[] {
    const counts = this.postureCounts;

    return POSTURE_ORDER.map((key) => ({ key, count: counts[key] })).filter(
      (segment) => segment.count > 0
    );
  }

  /** The API's outcome line once the run is over, minus its `Outcome:` prefix; empty on older scans. */
  get runOutcomeLine(): string {
    const { scan } = this.args;

    if (!scan || scan.isInProgress) {
      return '';
    }

    const line = String(scan.summaryObject['outcome_line'] || '').replace(
      /^Outcome:\s*/,
      ''
    );

    return line.charAt(0).toUpperCase() + line.slice(1);
  }

  /** The run's verdict, `none` when left blank; null on scans synced before the API stated one. */
  get runVerdict(): string | null {
    const summary = this.args.scan?.summaryObject ?? {};

    if (!this.runOutcomeLine || !('verdict' in summary)) {
      return null;
    }

    const verdict = String(summary['verdict'] || '');

    return VERDICTS.includes(verdict) ? verdict : 'none';
  }

  /** Everything held, inferred holds included, for the totals line. */
  get heldTotal(): number {
    const { held, held_inferred } = this.postureCounts;

    return held + held_inferred;
  }

  /** Defenses that were present but never put to a bypass attempt, once the run is over. */
  get showBypassNote(): boolean {
    const { triggered, untested } = this.postureCounts;

    return !this.args.scan?.isInProgress && triggered + untested > 0;
  }

  formatGroupTitle(key: string) {
    if (!key) {
      return '';
    }

    const acronyms: Record<string, string> = {
      ssl: 'SSL',
      tls: 'TLS',
      usb: 'USB',
      sdk: 'SDK',
      ocr: 'OCR',
      api: 'API',
      cwe: 'CWE',
      cve: 'CVE',
      apk: 'APK',
      ipa: 'IPA',
    };

    return key
      .split(/[-_/]+/)
      .filter(Boolean)
      .map((word) => {
        const lower = word.toLowerCase();
        if (acronyms[lower]) {
          return acronyms[lower];
        }

        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }

  /**
   * The status a finding's badge shows. A not-yet-bypassed check splits on whether it fired at
   * runtime: `triggered` (its mechanism fired, it has a backtrace) versus `not_attempted`
   * (detected only statically, never fired). Bypassed/resisted/error keep their own outcome.
   */
  statusKey(finding: OffsecScanEmbeddedFinding) {
    const fromApi = STATUS_BY_POSTURE[finding.posture || ''];

    if (fromApi) {
      return fromApi;
    }

    const outcome = finding.outcome || '';
    if (
      outcome === 'bypassed' ||
      outcome === 'resisted' ||
      outcome === 'error'
    ) {
      return outcome;
    }
    if (finding.triggered) {
      return 'triggered';
    }

    return outcome || 'not_attempted';
  }

  outcomeClass(outcome: string) {
    switch (outcome) {
      case 'bypassed':
      case 'bypassed_inferred':
        return 'exploited';
      case 'resisted':
      case 'held_inferred':
        return 'defended';
      case 'triggered':
      case 'reaction_cut':
        return 'detected';
      case 'error':
        return 'errored';
      default:
        return 'neutral';
    }
  }

  @action
  handleCategoryClick(group: FindingGroup): void {
    const firstFinding = group.findings[0];
    if (firstFinding?.id) {
      this.args.onFindingClick(firstFinding.id);
    }
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::FindingsList': typeof OffensiveSecurityScanResultsFindingsListComponent;
  }
}
