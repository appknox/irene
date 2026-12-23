import Component from '@glimmer/component';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import { OffsecResilienceOutcomeEnum } from 'irene/models/offsec-scan';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OutcomeTone } from 'irene/components/offensive-security/scan-results/summary-card/outcome-group';

export interface OffensiveSecurityAttackRunsTableOutcomeSignature {
  Args: {
    scan: OffsecScanModel;
  };
}

const RESILIENCE_TONE: Record<OffsecResilienceOutcomeEnum, OutcomeTone> = {
  [OffsecResilienceOutcomeEnum.BREACHED]: 'bad',
  [OffsecResilienceOutcomeEnum.HELD]: 'ok',
  [OffsecResilienceOutcomeEnum.UNTESTED]: 'neutral',
};

export default class OffensiveSecurityAttackRunsTableOutcomeComponent extends Component<OffensiveSecurityAttackRunsTableOutcomeSignature> {
  @service declare intl: IntlService;

  get businessRisksTotal(): number {
    return this.args.scan.businessRisksTotal ?? 0;
  }

  get businessRisksExploited(): number {
    return this.args.scan.businessRisksExploited ?? 0;
  }

  get protectionsBypassed(): number {
    return this.args.scan.protectionsBypassed ?? 0;
  }

  /** Only a comprehensive run attacks business risks; one whose goals never synced has none to report. */
  get showsBusinessRisks(): boolean {
    const { scan } = this.args;

    return (
      scan.isCompleted && scan.isComprehensive && this.businessRisksTotal > 0
    );
  }

  get isAppExploited(): boolean {
    return this.showsBusinessRisks && this.businessRisksExploited > 0;
  }

  get isAppNotExploited(): boolean {
    return this.showsBusinessRisks && this.businessRisksExploited === 0;
  }

  get resilienceOutcome(): OffsecResilienceOutcomeEnum | null {
    const { scan } = this.args;

    return scan.isCompleted ? scan.resilienceOutcome : null;
  }

  get resilienceTone(): OutcomeTone {
    return this.resilienceOutcome
      ? RESILIENCE_TONE[this.resilienceOutcome]
      : 'neutral';
  }

  get resilienceIcon(): 'shield' | 'shield-outline' {
    return this.resilienceOutcome === OffsecResilienceOutcomeEnum.UNTESTED
      ? 'shield-outline'
      : 'shield';
  }

  get resilienceCount(): number | undefined {
    return this.resilienceOutcome === OffsecResilienceOutcomeEnum.BREACHED
      ? this.protectionsBypassed
      : undefined;
  }

  get businessRisksTooltip(): string {
    return this.isAppExploited
      ? this.intl.t('offensiveSecurity.runOutcome.labelWithCount', {
          label: this.intl.t('offensiveSecurity.runOutcome.appExploited'),
          count: this.businessRisksExploited,
        })
      : this.intl.t('offensiveSecurity.runOutcome.notExploited');
  }

  get resilienceTooltip(): string {
    if (!this.resilienceOutcome) {
      return '';
    }

    const label = this.intl.t(
      `offensiveSecurity.runOutcome.resilience.${this.resilienceOutcome}`
    );

    return this.resilienceCount === undefined
      ? label
      : this.intl.t('offensiveSecurity.runOutcome.labelWithCount', {
          label,
          count: this.resilienceCount,
        });
  }

  get hasOutcome(): boolean {
    return this.showsBusinessRisks || this.resilienceOutcome !== null;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::AttackRuns::Table::Outcome': typeof OffensiveSecurityAttackRunsTableOutcomeComponent;
    'offensive-security/attack-runs/table/outcome': typeof OffensiveSecurityAttackRunsTableOutcomeComponent;
  }
}
