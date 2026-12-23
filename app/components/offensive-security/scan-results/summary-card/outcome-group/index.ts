import Component from '@glimmer/component';

export type OutcomeTone = 'bad' | 'ok' | 'neutral';

export interface OffensiveSecurityScanResultsSummaryCardOutcomeGroupSignature {
  Args: {
    kind: 'businessRisks' | 'resilience';
    verdict: string;
    summary: string;
    linkLabel: string;
    onLinkClick: () => void;
  };
  Blocks: {
    bar: [];
    legend: [];
  };
}

export default class OffensiveSecurityScanResultsSummaryCardOutcomeGroupComponent extends Component<OffensiveSecurityScanResultsSummaryCardOutcomeGroupSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup': typeof OffensiveSecurityScanResultsSummaryCardOutcomeGroupComponent;
  }
}
