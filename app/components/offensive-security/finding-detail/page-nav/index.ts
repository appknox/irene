import Component from '@glimmer/component';

import type OffsecFindingModel from 'irene/models/offsec-finding';

export interface OffensiveSecurityFindingDetailPageNavSignature {
  Element: HTMLElement;
  Args: {
    /** The page's worst finding, whose posture the row shows. */
    lead?: OffsecFindingModel;
    /** 1-based position of the page among the protection's pages. */
    position: number;
    total: number;
    onPrevious: () => void;
    onNext: () => void;
  };
}

export default class OffensiveSecurityFindingDetailPageNavComponent extends Component<OffensiveSecurityFindingDetailPageNavSignature> {
  get hasManyPages() {
    return this.args.total > 1;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::PageNav': typeof OffensiveSecurityFindingDetailPageNavComponent;
    'offensive-security/finding-detail/page-nav': typeof OffensiveSecurityFindingDetailPageNavComponent;
  }
}
