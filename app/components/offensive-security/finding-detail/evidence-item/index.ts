import Component from '@glimmer/component';

export interface OffensiveSecurityFindingDetailEvidenceItemSignature {
  Element: HTMLDivElement;
  Args: {
    identifier?: string;
    name?: string;
    caption?: string | null;
    code?: string | null;
    /** Caps the code block's height so a long script scrolls inside it. */
    codeMaxHeight?: string;
  };
  Blocks: {
    default: [];
  };
}

export default class OffensiveSecurityFindingDetailEvidenceItemComponent extends Component<OffensiveSecurityFindingDetailEvidenceItemSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::EvidenceItem': typeof OffensiveSecurityFindingDetailEvidenceItemComponent;
    'offensive-security/finding-detail/evidence-item': typeof OffensiveSecurityFindingDetailEvidenceItemComponent;
  }
}
