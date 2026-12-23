import Component from '@glimmer/component';

import type { OutcomeTone } from 'irene/components/offensive-security/scan-results/summary-card/outcome-group';

export interface OffensiveSecurityScanResultsSummaryCardOutcomeGroupBarSegmentSignature {
  Args: {
    key: string;
    tone: OutcomeTone;
    count: number;
  };
}

export default class OffensiveSecurityScanResultsSummaryCardOutcomeGroupBarSegmentComponent extends Component<OffensiveSecurityScanResultsSummaryCardOutcomeGroupBarSegmentSignature> {
  get isDrawn(): boolean {
    return this.args.count > 0;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup::BarSegment': typeof OffensiveSecurityScanResultsSummaryCardOutcomeGroupBarSegmentComponent;
  }
}
