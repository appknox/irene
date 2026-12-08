import { service } from '@ember/service';
import Component from '@glimmer/component';
import type IntlService from 'ember-intl/services/intl';
import type SbomComponentModel from 'irene/models/sbom-component';
import type { ReachabilityTone } from 'irene/utils/sbom-reachability';

export interface SbomComponentDetailsSummaryReachabilitySignature {
  Args: {
    sbomComponent: SbomComponentModel;
  };
}

type ReachabilityCountItem = {
  key: string;
  label: string;
  tone: ReachabilityTone;
  count: number;
};

export default class SbomComponentDetailsSummaryReachabilityComponent extends Component<SbomComponentDetailsSummaryReachabilitySignature> {
  @service declare intl: IntlService;

  get reachability() {
    return this.args.sbomComponent.reachability;
  }

  get countItems(): ReachabilityCountItem[] {
    const reachability = this.reachability;

    return [
      {
        key: 'path-found',
        tone: 'reachable',
        label: this.intl.t('sbomModule.reachability.pathFound'),
        count: reachability?.path_found_count ?? 0,
      },
      {
        key: 'potential',
        tone: 'potential',
        label: this.intl.t('sbomModule.reachability.potential'),
        count: reachability?.potential_count ?? 0,
      },
      {
        key: 'unknown',
        tone: 'inconclusive',
        label: this.intl.t('sbomModule.reachability.inconclusive'),
        count: reachability?.unknown_count ?? 0,
      },
      {
        key: 'no-path-found',
        tone: 'no-path',
        label: this.intl.t('sbomModule.reachability.noPathFound'),
        count: reachability?.no_path_found_count ?? 0,
      },
    ];
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'sbom/component-details/summary/reachability': typeof SbomComponentDetailsSummaryReachabilityComponent;
  }
}
