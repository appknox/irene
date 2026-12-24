import Component from '@glimmer/component';
import { action } from '@ember/object';

import { OffsecFindingPostureEnum } from 'irene/models/offsec-finding';
import { OffsecRunVerdictEnum } from 'irene/models/offsec-scan';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecScanEmbeddedFinding } from 'irene/models/offsec-scan';

/** The three postures the list shows; every other posture is left out. */
export type FindingStatus = 'bypassed' | 'neutralized' | 'held';

export interface FindingGroup {
  key: string;
  title: string;
  summary: string;
  status: FindingStatus;
  triggeredCount: number;
  findings: OffsecScanEmbeddedFinding[];
}

export interface PostureSummary {
  key: FindingStatus;
  label: string;
  count: number;
}

export interface OffensiveSecurityScanResultsFindingsListSignature {
  Args: {
    scan?: OffsecScanModel | null;
    findings: OffsecScanEmbeddedFinding[];
    onFindingClick: (findingId: number) => void;
  };
}

const POSTURE = OffsecFindingPostureEnum;

/** Worst first: the order groups sort their findings in and the posture bar draws its segments in. */
const STATUS_ORDER: FindingStatus[] = ['bypassed', 'neutralized', 'held'];

/** Bypassed directly, bypassed indirectly (neutralized), or held; active_untested, not_enforced and untested are hidden. */
const STATUS_BY_POSTURE: Record<string, FindingStatus> = {
  [POSTURE.BYPASSED]: 'bypassed',
  [POSTURE.REACTION_CUT]: 'neutralized',
  [POSTURE.BYPASSED_INFERRED]: 'neutralized',
  [POSTURE.HELD]: 'held',
  [POSTURE.HELD_INFERRED]: 'held',
};

const STATUS_LABELS: Record<FindingStatus, string> = {
  bypassed: 'offensiveSecurity.outcome.bypassed',
  neutralized: 'offensiveSecurity.outcome.neutralized',
  held: 'offensiveSecurity.postureHeld',
};

/** Postures that mean the check was seen firing; inferred ones were deduced, not watched. */
const FIRED_POSTURES = new Set<string>([
  POSTURE.BYPASSED,
  POSTURE.HELD,
  POSTURE.REACTION_CUT,
  POSTURE.NOT_ENFORCED,
  POSTURE.ACTIVE_UNTESTED,
]);

const VERDICTS: string[] = Object.values(OffsecRunVerdictEnum);

/** The API's posture; scans synced before it sent one fall back to the outcome and trigger. */
function postureOf(finding: OffsecScanEmbeddedFinding): string {
  if (finding.posture) {
    return finding.posture;
  }

  if (finding.outcome === 'bypassed') {
    return POSTURE.BYPASSED;
  }

  if (finding.outcome === 'resisted') {
    return POSTURE.HELD;
  }

  return finding.triggered ? POSTURE.ACTIVE_UNTESTED : POSTURE.UNTESTED;
}

function statusRank(finding: OffsecScanEmbeddedFinding): number {
  const status = STATUS_BY_POSTURE[postureOf(finding)];

  return status ? STATUS_ORDER.indexOf(status) : STATUS_ORDER.length;
}

export default class OffensiveSecurityScanResultsFindingsListComponent extends Component<OffensiveSecurityScanResultsFindingsListSignature> {
  get hasFindings() {
    return this.groupedFindings.length > 0;
  }

  /**
   * Groups findings by their key (e.g. "anti-debug-ptrace") with a Title Case name ("Anti Debug
   * Ptrace"). A group takes the posture of its worst finding and is left out when that posture is
   * not one the list shows.
   */
  get groupedFindings(): FindingGroup[] {
    const groupMap = new Map<string, OffsecScanEmbeddedFinding[]>();

    for (const finding of this.args.findings ?? []) {
      const groupKey =
        finding.group || finding.signature_id || finding.category || 'other';

      groupMap.set(groupKey, [...(groupMap.get(groupKey) ?? []), finding]);
    }

    const groups: FindingGroup[] = [];

    for (const [key, list] of groupMap.entries()) {
      list.sort(
        (a, b) =>
          statusRank(a) - statusRank(b) || (a.order ?? 0) - (b.order ?? 0)
      );

      const status =
        STATUS_BY_POSTURE[postureOf(list[0] as OffsecScanEmbeddedFinding)];

      if (!status) {
        continue;
      }

      groups.push({
        key,
        title: this.formatGroupTitle(key),
        summary: list
          .map((finding) => finding.name)
          .filter(Boolean)
          .join(', '),
        status,
        // A bypassed or held check must have fired, even without a backtrace flag
        triggeredCount: list.filter(
          (finding) =>
            finding.triggered || FIRED_POSTURES.has(postureOf(finding))
        ).length,
        findings: list,
      });
    }

    return groups;
  }

  /** Each shown posture with how many protections sit in it, worst first. */
  get postureSummary(): PostureSummary[] {
    return STATUS_ORDER.map((key) => ({
      key,
      label: STATUS_LABELS[key],
      count: this.groupedFindings.filter((group) => group.status === key)
        .length,
    }));
  }

  /** Bar segments for the postures that have at least one protection. */
  get postureSegments(): PostureSummary[] {
    return this.postureSummary.filter((posture) => posture.count > 0);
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

  statusLabel(status: FindingStatus) {
    return STATUS_LABELS[status];
  }

  statusClass(status: FindingStatus) {
    switch (status) {
      case 'bypassed':
        return 'exploited';
      case 'neutralized':
        return 'detected';
      default:
        return 'defended';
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
