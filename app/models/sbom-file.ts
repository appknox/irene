import type { AsyncBelongsTo } from '@ember-data/model';
import Model, { belongsTo, attr } from '@ember-data/model';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import type FileModel from './file';
import type SbomProjectModel from './sbom-project';

export enum SbomScanStatus {
  PENDING = 1,
  IN_PROGRESS = 2,
  COMPLETED = 3,
  FAILED = 4,
}

export const ReachabilityVerdict = {
  REACHABLE: 'REACHABLE',
  CONFIRMED_REACHABLE: 'CONFIRMED_REACHABLE',
  POTENTIALLY_REACHABLE: 'POTENTIALLY_REACHABLE',
  NO_PATH_FOUND: 'NO_PATH_FOUND',
  CONDITION_MET: 'CONDITION_MET',
  CONDITION_POSSIBLY_MET: 'CONDITION_POSSIBLY_MET',
  CONDITION_NOT_MET: 'CONDITION_NOT_MET',
  UNKNOWN: 'UNKNOWN',
  UNSUPPORTED: 'UNSUPPORTED',
} as const;

export type ReachabilityVerdictValue =
  (typeof ReachabilityVerdict)[keyof typeof ReachabilityVerdict];

export const ReachabilityScanStatus = {
  PENDING: 1,
  IN_PROGRESS: 2,
  COMPLETED: 3,
  FAILED: 4,
  SKIPPED: 5,
  TIMED_OUT: 6,
} as const;

export type ReachabilityScanStatusValue =
  (typeof ReachabilityScanStatus)[keyof typeof ReachabilityScanStatus];

/** Enola's own run state, for the only case the UI words differently. */
export const ReachabilityRunState = {
  NOT_APPLICABLE: 'NOT_APPLICABLE',
} as const;

export const FindingExposure = {
  CONFIRMED: 'CONFIRMED_EXPOSURE',
  POTENTIAL: 'POTENTIAL_EXPOSURE',
  NONE_OBSERVED: 'NO_EXPOSURE_OBSERVED',
  UNKNOWN: 'UNKNOWN',
  UNSUPPORTED: 'UNSUPPORTED',
} as const;

/** Resolved by the engine: package prefixes break on shaded dependencies and multi-module apps. */
export const WitnessOwnerKind = {
  APP: 'APP',
  COMPONENT: 'COMPONENT',
  PLATFORM: 'PLATFORM',
} as const;

export type WitnessOwnerKindValue =
  (typeof WitnessOwnerKind)[keyof typeof WitnessOwnerKind];

export default class SbomFileModel extends Model {
  @service declare intl: IntlService;

  @belongsTo('file', { async: true, inverse: null })
  declare file: AsyncBelongsTo<FileModel>;

  @belongsTo('sbom-project', { async: true, inverse: null })
  declare sbProject: AsyncBelongsTo<SbomProjectModel>;

  @attr('number')
  declare status: SbomScanStatus;

  @attr('date')
  declare createdAt: Date;

  @attr('date')
  declare completedAt: Date;

  @attr('boolean')
  declare isOutdated: boolean;

  // Server-side aggregate: true if any component in this file has stale vuln/version data.
  @attr('boolean')
  declare isStale: boolean;

  @attr('number')
  declare compositionStatus: SbomScanStatus | null;

  @attr('number')
  declare reachabilityStatus: ReachabilityScanStatusValue | null;

  @attr('string')
  declare reachabilityError: string;

  @attr('string')
  declare reachabilityRunState: string;

  get isReachabilityRunning() {
    return (
      this.reachabilityStatus === ReachabilityScanStatus.PENDING ||
      this.reachabilityStatus === ReachabilityScanStatus.IN_PROGRESS
    );
  }

  get isReachabilityNotRun() {
    return (
      this.reachabilityStatus === ReachabilityScanStatus.FAILED ||
      this.reachabilityStatus === ReachabilityScanStatus.SKIPPED ||
      this.reachabilityStatus === ReachabilityScanStatus.TIMED_OUT
    );
  }

  /** Completed without a run, because the app has no vulnerable components. */
  get hasNothingToTrace() {
    return (
      this.reachabilityStatus === ReachabilityScanStatus.COMPLETED &&
      this.reachabilityRunState === ReachabilityRunState.NOT_APPLICABLE
    );
  }

  /** The SBOM itself is done but its reachability run did not finish. */
  get isPartiallyCompleted() {
    return (
      this.status === SbomScanStatus.COMPLETED &&
      (this.reachabilityStatus === ReachabilityScanStatus.FAILED ||
        this.reachabilityStatus === ReachabilityScanStatus.TIMED_OUT)
    );
  }

  /** `status` covers only the SBOM, so a scan awaiting reachability is still running. */
  private get overallStatus() {
    return this.status === SbomScanStatus.COMPLETED &&
      this.isReachabilityRunning
      ? SbomScanStatus.IN_PROGRESS
      : this.status;
  }

  get statusValue() {
    if (this.isPartiallyCompleted) {
      return this.intl.t('chipStatus.partial');
    }

    switch (this.overallStatus) {
      case SbomScanStatus.PENDING:
        return this.intl.t('chipStatus.pending');

      case SbomScanStatus.IN_PROGRESS:
        return this.intl.t('chipStatus.inProgress');

      case SbomScanStatus.COMPLETED:
        return this.intl.t('chipStatus.completed');

      case SbomScanStatus.FAILED:
        return this.intl.t('chipStatus.failed');

      default:
        return this.intl.t('chipStatus.pending');
    }
  }

  get statusColor() {
    if (this.isPartiallyCompleted) {
      return 'warn';
    }

    switch (this.overallStatus) {
      case SbomScanStatus.PENDING:
        return 'warn';

      case SbomScanStatus.IN_PROGRESS:
        return 'warn';

      case SbomScanStatus.COMPLETED:
        return 'success';

      case SbomScanStatus.FAILED:
        return 'error';

      default:
        return 'warn';
    }
  }
}

declare module 'ember-data/types/registries/model' {
  export default interface ModelRegistry {
    'sbom-file': SbomFileModel;
  }
}
