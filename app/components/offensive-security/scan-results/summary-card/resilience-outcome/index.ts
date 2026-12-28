import Component from '@glimmer/component';

import { countProtections } from 'irene/utils/offsec-protection-posture';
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
  /** Counted from the findings, so the card matches the App Resilience list. */
  get counts() {
    return countProtections(this.args.scan.findingList);
  }

  get bypassed(): number {
    return this.counts.bypassed;
  }

  get neutralized(): number {
    return this.counts.neutralized;
  }

  get held(): number {
    return this.counts.held;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard::ResilienceOutcome': typeof OffensiveSecurityScanResultsSummaryCardResilienceOutcomeComponent;
  }
}
