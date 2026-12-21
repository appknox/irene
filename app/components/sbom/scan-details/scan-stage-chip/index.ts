import Component from '@glimmer/component';
import { service } from '@ember/service';

import type IntlService from 'ember-intl/services/intl';

import { ReachabilityScanStatus, SbomScanStatus } from 'irene/models/sbom-file';
import type { AkChipColor } from 'irene/components/ak-chip';

export interface SbomScanDetailsScanStageChipSignature {
  Args: {
    label: string;
    status: number | null;
    error?: string;
  };
}

export default class SbomScanDetailsScanStageChipComponent extends Component<SbomScanDetailsScanStageChipSignature> {
  @service declare intl: IntlService;

  get statusText() {
    switch (this.args.status) {
      case SbomScanStatus.PENDING:
        return this.intl.t('chipStatus.pending');

      case SbomScanStatus.IN_PROGRESS:
        return this.intl.t('chipStatus.inProgress');

      case SbomScanStatus.COMPLETED:
        return this.intl.t('chipStatus.completed');

      case SbomScanStatus.FAILED:
        return this.intl.t('chipStatus.failed');

      case ReachabilityScanStatus.SKIPPED:
        return this.intl.t('chipStatus.skipped');

      case ReachabilityScanStatus.TIMED_OUT:
        return this.intl.t('chipStatus.timedOut');

      default:
        return this.intl.t('notStarted');
    }
  }

  get color(): AkChipColor {
    switch (this.args.status) {
      case SbomScanStatus.COMPLETED:
        return 'success';

      case SbomScanStatus.PENDING:
      case SbomScanStatus.IN_PROGRESS:
        return 'warn';

      case SbomScanStatus.FAILED:
      case ReachabilityScanStatus.TIMED_OUT:
        return 'error';

      default:
        return 'default';
    }
  }

  get hasErrorState() {
    return (
      this.args.status === SbomScanStatus.FAILED ||
      this.args.status === ReachabilityScanStatus.SKIPPED ||
      this.args.status === ReachabilityScanStatus.TIMED_OUT
    );
  }

  get error() {
    return this.hasErrorState ? this.args.error : undefined;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails::ScanStageChip': typeof SbomScanDetailsScanStageChipComponent;
    'sbom/scan-details/scan-stage-chip': typeof SbomScanDetailsScanStageChipComponent;
  }
}
