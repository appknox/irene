import Component from '@glimmer/component';

export interface ReproduceStep {
  step: number;
  text: string;
  code?: string;
}

export interface OffensiveSecurityFindingDetailReproduceStepsSignature {
  Args: {
    steps: ReproduceStep[];
  };
}

export default class OffensiveSecurityFindingDetailReproduceStepsComponent extends Component<OffensiveSecurityFindingDetailReproduceStepsSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::ReproduceSteps': typeof OffensiveSecurityFindingDetailReproduceStepsComponent;
    'offensive-security/finding-detail/reproduce-steps': typeof OffensiveSecurityFindingDetailReproduceStepsComponent;
  }
}
