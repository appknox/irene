import Component from '@glimmer/component';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

import type OffsecScanModel from 'irene/models/offsec-scan';
import type {
  OffsecResilienceOutcomeEnum,
  OffsecScanArtifact,
} from 'irene/models/offsec-scan';
import type { RunResultsTabKey } from 'irene/components/offensive-security/run-results';

export interface OffensiveSecurityScanResultsSummaryCardSignature {
  Args: {
    scan: OffsecScanModel;
    artifacts: OffsecScanArtifact[];
    onDownload: (artifact: OffsecScanArtifact | string) => void;
    /** Opens the results page on the given tab. */
    onViewResults: (tab: RunResultsTabKey) => void;
    isDownloading?: boolean;
  };
}

export default class OffensiveSecurityScanResultsSummaryCardComponent extends Component<OffensiveSecurityScanResultsSummaryCardSignature> {
  @tracked isArtifactsOpen = false;

  get artifactsCount(): number {
    return this.args.artifacts?.length ?? 0;
  }

  get titleKey(): string {
    return this.args.scan.isComprehensive
      ? 'offensiveSecurity.runOutcome.comprehensiveTitle'
      : 'offensiveSecurity.runOutcome.resilienceTitle';
  }

  /** Only a finished comprehensive run has business risks; one whose goals never synced has none to report. */
  get showsBusinessRisks(): boolean {
    const { scan } = this.args;

    return (
      scan.isCompleted && scan.isComprehensive && scan.pentestGoals.length > 0
    );
  }

  get resilienceOutcome(): OffsecResilienceOutcomeEnum | null {
    const { scan } = this.args;

    return scan.isCompleted ? scan.resilienceOutcome : null;
  }

  get showsBothOutcomes(): boolean {
    return this.showsBusinessRisks && this.resilienceOutcome !== null;
  }

  get hasOutcome(): boolean {
    return this.showsBusinessRisks || this.resilienceOutcome !== null;
  }

  @action
  openArtifacts(): void {
    this.isArtifactsOpen = true;
  }

  @action
  closeArtifacts(): void {
    this.isArtifactsOpen = false;
  }

  @action
  viewBusinessRisks(): void {
    this.args.onViewResults('business-risks');
  }

  @action
  viewResilience(): void {
    this.args.onViewResults('app-resilience');
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::SummaryCard': typeof OffensiveSecurityScanResultsSummaryCardComponent;
  }
}
