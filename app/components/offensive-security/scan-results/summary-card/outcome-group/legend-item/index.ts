import Component from '@glimmer/component';

import type { OutcomeTone } from 'irene/components/offensive-security/scan-results/summary-card/outcome-group';

export interface OffensiveSecurityScanResultsSummaryCardOutcomeGroupLegendItemSignature {
  Args: {
    key: string;
    tone: OutcomeTone;
    label: string;
    count: number;
  };
}

export default class OffensiveSecurityScanResultsSummaryCardOutcomeGroupLegendItemComponent extends Component<OffensiveSecurityScanResultsSummaryCardOutcomeGroupLegendItemSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup::LegendItem': typeof OffensiveSecurityScanResultsSummaryCardOutcomeGroupLegendItemComponent;
  }
}
