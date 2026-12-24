import Component from '@glimmer/component';

export default class OffensiveSecurityAttackRunsTableOutcomeHeaderComponent extends Component {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::AttackRuns::Table::OutcomeHeader': typeof OffensiveSecurityAttackRunsTableOutcomeHeaderComponent;
    'offensive-security/attack-runs/table/outcome-header': typeof OffensiveSecurityAttackRunsTableOutcomeHeaderComponent;
  }
}
