import { service } from '@ember/service';
import Component from '@glimmer/component';
import type IntlService from 'ember-intl/services/intl';
import type SbomComponentModel from 'irene/models/sbom-component';
import {
  unresolvedReachabilityCounts,
  type ReachabilityTone,
} from 'irene/utils/sbom-reachability';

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
    const unresolved = unresolvedReachabilityCounts(reachability);

    const items: ReachabilityCountItem[] = [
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
        count: unresolved.inconclusive,
      },
      {
        key: 'no-path-found',
        tone: 'no-path',
        label: this.intl.t('sbomModule.reachability.noPathFound'),
        count: reachability?.no_path_found_count ?? 0,
      },
    ];

    // Rare, so it is only listed when it applies.
    if (unresolved.unsupported > 0) {
      items.push({
        key: 'unsupported',
        tone: 'unsupported',
        label: this.intl.t('sbomModule.reachability.unsupported'),
        count: unresolved.unsupported,
      });
    }

    return items;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'sbom/component-details/summary/reachability': typeof SbomComponentDetailsSummaryReachabilityComponent;
  }
}
