import type { AsyncBelongsTo } from '@ember-data/model';
import Model, { attr, belongsTo } from '@ember-data/model';
import { isEmpty } from '@ember/utils';

import ENUMS from 'irene/enums';
import { OverrideRequestStatus } from './analysis-override-request';
import type FileModel from './file';
import type VulnerabilityModel from './vulnerability';

export interface AnalysisOverviewSla {
  detected_on: string | null;
  remediation_deadline: string;
}

export default class AnalysisOverviewModel extends Model {
  @attr('number')
  declare risk: number;

  @attr('number')
  declare status: number;

  @attr('number')
  declare computedRisk: number;

  @attr('number')
  declare cvssVersion: number;

  @attr('number')
  declare activeCvssVersion: number;

  @attr('number')
  declare exploitabilityLikelihood: number;

  @attr('boolean')
  declare isKnoxiqAllFp: boolean;

  @attr('number', { defaultValue: null })
  declare overriddenRisk: number | null;

  // set when an "All Future Analyses (Reopen if changed)" baseline applies
  @attr({ defaultValue: null })
  declare ignoreIfUnchanged: { passed: boolean } | null;

  @attr('number', { defaultValue: null })
  declare overrideRequestStatus: number | null;

  @attr('number', { defaultValue: null })
  declare overrideRequestedRisk: number | null;

  // Open SLA remediation of the vulnerability; null when none applies
  @attr
  declare sla?: AnalysisOverviewSla | null;

  @attr('date')
  declare updatedOn: Date;

  @attr('date')
  declare createdOn: Date;

  @belongsTo('vulnerability', { async: true, inverse: null })
  declare vulnerability: AsyncBelongsTo<VulnerabilityModel>;

  @belongsTo('file', { inverse: null, async: true })
  declare file: AsyncBelongsTo<FileModel>;

  hasType(type: number) {
    const types = this.vulnerability.get('types');

    if (isEmpty(types)) {
      return false;
    }

    return types?.includes(type);
  }

  get isOverriddenRisk() {
    return !isEmpty(this.overriddenRisk);
  }

  get hasPendingOverrideRequest() {
    return this.overrideRequestStatus === OverrideRequestStatus.PENDING;
  }

  get isNonPassedRiskOverridden() {
    return this.isOverriddenRisk && !this.isRiskPassedBySystem;
  }

  /**
   * Show the overridden icon: risk overridden, or Passed because an "All Future
   * Analyses (Reopen if changed)" baseline applies
   */
  get showOverriddenIcon() {
    return (
      this.isNonPassedRiskOverridden || Boolean(this.ignoreIfUnchanged?.passed)
    );
  }

  /**
   * Risk the overridden tooltip points to: the override, or Passed for a baseline
   */
  get overriddenRiskForTag() {
    if (this.overriddenRisk != null) {
      return this.overriddenRisk;
    }

    return this.ignoreIfUnchanged?.passed ? ENUMS.RISK.NONE : null;
  }

  get isRiskPassedBySystem() {
    return this.risk === ENUMS.RISK.NONE;
  }

  get isRisky() {
    const risk = this.computedRisk;

    return ![ENUMS.RISK.NONE, ENUMS.RISK.UNKNOWN].includes(risk);
  }

  get isOverriddenAsPassed() {
    return (
      this.overriddenRisk === ENUMS.RISK.NONE && !this.isRiskPassedBySystem
    );
  }

  /**
   * Overridden as Passed, or Passed because an "All Future Analyses (Reopen if
   * changed)" baseline applies. Only the file-details pages use this.
   */
  get isOverriddenOrIgnoredAsPassed() {
    return this.isOverriddenAsPassed || Boolean(this.ignoreIfUnchanged?.passed);
  }

  /**
   * KnoxIQ marked every finding under this analysis as a false positive and
   * no one has acted on it yet by overriding the risk as Passed.
   */
  get needsKnoxiqReview() {
    return Boolean(this.isKnoxiqAllFp) && !this.isOverriddenAsPassed;
  }

  get isScanning() {
    const risk = this.computedRisk;

    return risk === ENUMS.RISK.UNKNOWN;
  }

  get vulnerabilityTypes() {
    return this.vulnerability.get('types');
  }
}

declare module 'ember-data/types/registries/model' {
  export default interface ModelRegistry {
    'analysis-overview': AnalysisOverviewModel;
  }
}
