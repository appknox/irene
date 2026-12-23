import Component from '@glimmer/component';

import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecResilienceOutcomeEnum } from 'irene/models/offsec-scan';

export interface OffensiveSecurityScanResultsSummaryCardResilienceOutcomeSignature {
  Args: {
    scan: OffsecScanModel;
    outcome: OffsecResilienceOutcomeEnum;
    onSeeDetails: () => void;
  };
}

export default class OffensiveSecurityScanResultsSummaryCardResilienceOutcomeComponent extends Component<OffensiveSecurityScanResultsSummaryCardResilienceOutcomeSignature> {
  get detected(): number {
    return this.args.scan.protectionsDetected ?? 0;
  }

  get bypassed(): number {
    return this.args.scan.protectionsBypassed ?? 0;
  }

  get held(): number {
    return this.args.scan.protectionsResisted;
  }

  get untested(): number {
    return this.args.scan.findingsUnassessed ?? 0;
  }

  get hasUntested(): boolean {
    return this.untested > 0;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard::ResilienceOutcome': typeof OffensiveSecurityScanResultsSummaryCardResilienceOutcomeComponent;
  }
}
