import Component from '@glimmer/component';

export interface OffensiveSecurityFindingDetailEvidenceItemSignature {
  Args: {
    identifier?: string;
    name?: string;
    surface?: string;
    ok?: boolean;
    caption?: string | null;
    code?: string | null;
    image?: string | null;
  };
  Blocks: {
    default: [];
  };
}

export default class OffensiveSecurityFindingDetailEvidenceItemComponent extends Component<OffensiveSecurityFindingDetailEvidenceItemSignature> {
  get isFailed() {
    return this.args.ok === false;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::EvidenceItem': typeof OffensiveSecurityFindingDetailEvidenceItemComponent;
    'offensive-security/finding-detail/evidence-item': typeof OffensiveSecurityFindingDetailEvidenceItemComponent;
  }
}
