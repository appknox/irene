import Component from '@glimmer/component';
import { service } from '@ember/service';

import type IntlService from 'ember-intl/services/intl';

import { FindingExposure } from 'irene/models/sbom-file';

interface SbomScanDetailsComponentListReachabilityHeaderComponentSignature {
  Args: {
    onReachabilityChange: (exposure: string | null) => void;
    selectedReachability?: string | null;
    title?: string;
  };
}

export default class SbomScanDetailsComponentListReachabilityHeaderComponent extends Component<SbomScanDetailsComponentListReachabilityHeaderComponentSignature> {
  @service declare intl: IntlService;

  get reachabilityOptions() {
    return [
      { key: this.intl.t('all'), value: null },
      {
        key: this.intl.t('sbomModule.reachability.pathFound'),
        value: FindingExposure.CONFIRMED,
      },
      {
        key: this.intl.t('sbomModule.reachability.potential'),
        value: FindingExposure.POTENTIAL,
      },
      {
        key: this.intl.t('sbomModule.reachability.noPathFound'),
        value: FindingExposure.NONE_OBSERVED,
      },
      {
        key: this.intl.t('sbomModule.reachability.inconclusive'),
        value: FindingExposure.UNKNOWN,
      },
      {
        key: this.intl.t('sbomModule.reachability.unsupported'),
        value: FindingExposure.UNSUPPORTED,
      },
    ];
  }

  get title() {
    return this.args.title || this.intl.t('sbomModule.reachability.title');
  }

  get selectedReachability() {
    return this.args.selectedReachability ?? null;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails::ComponentList::ReachabilityHeader': typeof SbomScanDetailsComponentListReachabilityHeaderComponent;
  }
}
