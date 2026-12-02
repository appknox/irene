import Component from '@glimmer/component';

export interface KnoxIqScanSummaryLoadingSignature {
  Element: HTMLElement;
}

export default class KnoxIqScanSummaryLoadingComponent extends Component<KnoxIqScanSummaryLoadingSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'KnoxIq::ScanSummary::Loading': typeof KnoxIqScanSummaryLoadingComponent;
  }
}
