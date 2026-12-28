import Component from '@glimmer/component';
import { action } from '@ember/object';

import { OffsecRunVerdictEnum } from 'irene/models/offsec-scan';
import {
  PROTECTION_POSTURES,
  groupProtections,
  hasCheckFired,
  protectionTitle,
} from 'irene/utils/offsec-protection-posture';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecScanEmbeddedFinding } from 'irene/models/offsec-scan';
import type { ProtectionPosture } from 'irene/utils/offsec-protection-posture';

export interface FindingGroup {
  key: string;
  title: string;
  summary: string;
  status: ProtectionPosture;
  triggeredCount: number;
  findings: OffsecScanEmbeddedFinding[];
}

export interface PostureSummary {
  key: ProtectionPosture;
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

const STATUS_LABELS: Record<ProtectionPosture, string> = {
  bypassed: 'offensiveSecurity.outcome.bypassed',
  neutralized: 'offensiveSecurity.outcome.neutralized',
  held: 'offensiveSecurity.postureHeld',
};

const VERDICTS: string[] = Object.values(OffsecRunVerdictEnum);

export default class OffensiveSecurityScanResultsFindingsListComponent extends Component<OffensiveSecurityScanResultsFindingsListSignature> {
  get hasFindings() {
    return this.groupedFindings.length > 0;
  }

  /** Each protection, titled from its key ("anti-debug-ptrace" reads "Anti Debug Ptrace"). */
  get groupedFindings(): FindingGroup[] {
    return groupProtections(this.args.findings ?? []).map((group) => ({
      key: group.key,
      title: protectionTitle(group.key),
      summary: group.findings
        .map((finding) => finding.name)
        .filter(Boolean)
        .join(', '),
      status: group.posture,
      triggeredCount: group.findings.filter(hasCheckFired).length,
      findings: group.findings,
    }));
  }

  /** Each reported posture with how many protections sit in it, worst first. */
  get postureSummary(): PostureSummary[] {
    return PROTECTION_POSTURES.map((key) => ({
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

  statusLabel(status: ProtectionPosture) {
    return STATUS_LABELS[status];
  }

  statusClass(status: ProtectionPosture) {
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
