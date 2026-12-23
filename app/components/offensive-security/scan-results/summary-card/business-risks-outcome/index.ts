import Component from '@glimmer/component';

import { normalizeGoalVerdict } from 'irene/utils/offsec-goal-verdict';
import type OffsecScanModel from 'irene/models/offsec-scan';

export interface OffensiveSecurityScanResultsSummaryCardBusinessRisksOutcomeSignature {
  Args: {
    scan: OffsecScanModel;
    onSeeDetails: () => void;
  };
}

export default class OffensiveSecurityScanResultsSummaryCardBusinessRisksOutcomeComponent extends Component<OffensiveSecurityScanResultsSummaryCardBusinessRisksOutcomeSignature> {
  get total(): number {
    return this.args.scan.pentestGoals.length;
  }

  /** Counted the way the list API counts: goals whose verdict is exploited. */
  get exploited(): number {
    return this.args.scan.pentestGoals.filter(
      (goal) => normalizeGoalVerdict(goal.verdict) === 'exploited'
    ).length;
  }

  get notExploited(): number {
    return this.total - this.exploited;
  }

  get isAppExploited(): boolean {
    return this.exploited > 0;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard::BusinessRisksOutcome': typeof OffensiveSecurityScanResultsSummaryCardBusinessRisksOutcomeComponent;
  }
}
