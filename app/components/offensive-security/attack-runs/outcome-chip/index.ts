import Component from '@glimmer/component';
import type { AkIconVariantType } from 'ak-icons';

import type { OutcomeTone } from 'irene/components/offensive-security/scan-results/summary-card/outcome-group';

export interface OffensiveSecurityAttackRunsOutcomeChipSignature {
  Element: HTMLSpanElement;
  Args: {
    tone: OutcomeTone;
    iconName: AkIconVariantType;
    label?: string;
    count?: number;
  };
}

export default class OffensiveSecurityAttackRunsOutcomeChipComponent extends Component<OffensiveSecurityAttackRunsOutcomeChipSignature> {
  get hasCount(): boolean {
    return this.args.count !== undefined;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::AttackRuns::OutcomeChip': typeof OffensiveSecurityAttackRunsOutcomeChipComponent;
  }
}
