import Component from '@glimmer/component';

import type OffsecFindingModel from 'irene/models/offsec-finding';

export interface OffensiveSecurityFindingDetailHeroSignature {
  Args: {
    finding: OffsecFindingModel;
    isVerified: boolean;
    isExploitAttached: boolean;
    ledeDescription: string;
    explanation?: string;
  };
}

export default class OffensiveSecurityFindingDetailHeroComponent extends Component<OffensiveSecurityFindingDetailHeroSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::Hero': typeof OffensiveSecurityFindingDetailHeroComponent;
    'offensive-security/finding-detail/hero': typeof OffensiveSecurityFindingDetailHeroComponent;
  }
}
