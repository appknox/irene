import Component from '@glimmer/component';

export interface OffensiveSecurityFindingDetailCardSignature {
  Args: {
    title: string;
    testKey: string;
    meta?: string;
  };
  Blocks: {
    glyph: [];
    actions: [];
    default: [];
  };
}

export default class OffensiveSecurityFindingDetailCardComponent extends Component<OffensiveSecurityFindingDetailCardSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::Card': typeof OffensiveSecurityFindingDetailCardComponent;
    'offensive-security/finding-detail/card': typeof OffensiveSecurityFindingDetailCardComponent;
  }
}
