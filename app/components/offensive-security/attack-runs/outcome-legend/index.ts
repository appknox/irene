import Component from '@glimmer/component';

export interface OffensiveSecurityAttackRunsOutcomeLegendSignature {
  Element: HTMLDivElement;
}

export default class OffensiveSecurityAttackRunsOutcomeLegendComponent extends Component<OffensiveSecurityAttackRunsOutcomeLegendSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::AttackRuns::OutcomeLegend': typeof OffensiveSecurityAttackRunsOutcomeLegendComponent;
  }
}
