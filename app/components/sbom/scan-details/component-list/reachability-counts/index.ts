import { service } from '@ember/service';
import Component from '@glimmer/component';
import type IntlService from 'ember-intl/services/intl';
import type SbomComponentModel from 'irene/models/sbom-component';
import type SbomFileModel from 'irene/models/sbom-file';
import { unresolvedReachabilityCounts } from 'irene/utils/sbom-reachability';

export interface SbomScanDetailsComponentListReachabilityCountsSignature {
  Args: {
    sbomComponent: SbomComponentModel;
    sbomFile?: SbomFileModel;
  };
}

const MAX_VISIBLE = 1;

type ReachabilityCount = {
  key: 'reachable' | 'potential' | 'inconclusive' | 'unsupported';
  label: string;
  count: number;
};

export default class SbomScanDetailsComponentListReachabilityCountsComponent extends Component<SbomScanDetailsComponentListReachabilityCountsSignature> {
  @service declare intl: IntlService;

  get summary() {
    return this.args.sbomComponent.reachability;
  }

  get sbFile() {
    return this.args.sbomFile ?? this.args.sbomComponent.loadedSbFile;
  }

  get counts(): ReachabilityCount[] {
    return this.allCounts.filter((item) => item.count > 0);
  }

  get visibleCounts() {
    return this.counts.slice(0, MAX_VISIBLE);
  }

  get hiddenCounts() {
    return this.counts.slice(MAX_VISIBLE);
  }

  get hasHidden() {
    return this.hiddenCounts.length > 0;
  }

  get hiddenLabel() {
    return `+${this.hiddenCounts.length}`;
  }

  get hiddenTooltip() {
    return this.hiddenCounts
      .map((item) => `${item.label} ${item.count}`)
      .join('\n');
  }

  get hasCounts() {
    return this.counts.length > 0;
  }

  private get allCounts(): ReachabilityCount[] {
    const summary = this.summary;
    const unresolved = unresolvedReachabilityCounts(summary);

    return [
      {
        key: 'reachable',
        label: this.intl.t('sbomModule.reachability.pathFound'),
        count: summary?.path_found_count ?? 0,
      },
      {
        key: 'potential',
        label: this.intl.t('sbomModule.reachability.potential'),
        count: summary?.potential_count ?? 0,
      },
      {
        key: 'inconclusive',
        label: this.intl.t('sbomModule.reachability.inconclusive'),
        count: unresolved.inconclusive,
      },
      {
        key: 'unsupported',
        label: this.intl.t('sbomModule.reachability.unsupported'),
        count: unresolved.unsupported,
      },
    ];
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails::ComponentList::ReachabilityCounts': typeof SbomScanDetailsComponentListReachabilityCountsComponent;
    'sbom/scan-details/component-list/reachability-counts': typeof SbomScanDetailsComponentListReachabilityCountsComponent;
  }
}
