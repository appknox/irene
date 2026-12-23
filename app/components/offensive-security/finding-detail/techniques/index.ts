import Component from '@glimmer/component';

export interface PresentationTechnique {
  name: string;
  description?: string;
}

export interface PresentationPanel {
  title: string;
  subtitle?: string;
  techniques?: PresentationTechnique[];
}

export interface OffensiveSecurityFindingDetailTechniquesSignature {
  Args: {
    panel: PresentationPanel;
  };
}

export default class OffensiveSecurityFindingDetailTechniquesComponent extends Component<OffensiveSecurityFindingDetailTechniquesSignature> {
  get techniques(): PresentationTechnique[] {
    return this.args.panel.techniques ?? [];
  }

  get hasTechniques() {
    return this.techniques.length > 0;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::Techniques': typeof OffensiveSecurityFindingDetailTechniquesComponent;
    'offensive-security/finding-detail/techniques': typeof OffensiveSecurityFindingDetailTechniquesComponent;
  }
}
