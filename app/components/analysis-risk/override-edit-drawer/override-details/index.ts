import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { isEmpty } from '@ember/utils';
import dayjs from 'dayjs';
import type IntlService from 'ember-intl/services/intl';

import ENUMS from 'irene/enums';
import { riskText } from 'irene/helpers/risk-text';
import type MeService from 'irene/services/me';
import { type ActiveContentComponent } from 'irene/components/analysis-risk/override-edit-drawer/content';

import {
  type AnalysisRiskDataModel,
  type OverrideEditDrawerAppBarData,
} from 'irene/components/analysis-risk/override-edit-drawer';

import type { AkIconVariantType } from 'ak-icons';

type OverrideAuditDetail = {
  label: string;
  icon: AkIconVariantType;
  value: string;
  renderValue?: boolean;
};

export interface AnalysisRiskOverrideEditDrawerOverrideDetailsSignature {
  Args: {
    dataModel: AnalysisRiskDataModel;
    setActiveComponent: (component: ActiveContentComponent) => void;
    setAppBarData: (appBarData: OverrideEditDrawerAppBarData) => void;
  };
}

export default class AnalysisRiskOverrideEditDrawerOverrideDetailsComponent extends Component<AnalysisRiskOverrideEditDrawerOverrideDetailsSignature> {
  @service declare intl: IntlService;
  @service declare me: MeService;

  constructor(
    owner: unknown,
    args: AnalysisRiskOverrideEditDrawerOverrideDetailsSignature['Args']
  ) {
    super(owner, args);

    this.args.setAppBarData({ title: this.intl.t('overrideDetails') });
  }

  get dataModel() {
    return this.args.dataModel;
  }

  get canEditOverride() {
    return this.me.org?.is_owner || this.me.org?.is_admin;
  }

  get overriddenRisk() {
    return this.dataModel.overriddenRisk;
  }

  // a baseline that is pending or reopened has not changed the severity, so
  // only a passed baseline (or a plain override) shows original -> overridden
  get showOriginalAndOverriddenSeverity() {
    return (
      !isEmpty(this.dataModel.risk) &&
      !isEmpty(this.overriddenRisk) &&
      (!this.baselineInfo || this.baselineInfo.passed)
    );
  }

  get baselineInfo() {
    return this.dataModel.ignoreIfUnchanged ?? null;
  }

  /**
   * The baseline is still waiting for a scan, so nothing has been applied yet
   */
  get isBaselinePending() {
    return Boolean(this.baselineInfo?.pending && !this.baselineInfo.passed);
  }

  get overriddenAsTitle() {
    return this.intl.t(
      this.isBaselinePending
        ? 'ignoreIfUnchangedWillBeOverriddenAs'
        : 'editOverrideVulnerability.overriddenAs'
    );
  }

  get pendingNote() {
    const info = this.baselineInfo;

    if (!this.isBaselinePending || !info) {
      return null;
    }

    return this.intl.t('ignoreIfUnchangedPendingNote', {
      scans: this.intl.formatList(
        info.waiting_for.map((it) => this.intl.t(it).toLowerCase())
      ),
      fileId: info.baseline_file,
    });
  }

  get overridenRiskLabel() {
    return this.intl.t(riskText([String(this.overriddenRisk)]) as string);
  }

  get overrideAuditDetails() {
    return [
      {
        label: this.intl.t('editOverrideVulnerability.overriddenOn'),
        icon: 'event',
        value: dayjs(this.dataModel.overriddenOn).format('MMM DD, YYYY'),
      },
      {
        label: this.intl.t('editOverrideVulnerability.overriddenBy'),
        icon: 'account-circle',
        value: this.dataModel.overriddenBy,
      },
      this.dataModel.approvedBy && {
        label: this.intl.t('approvedBy'),
        icon: 'account-circle',
        value: this.dataModel.approvedBy,
      },
      this.showOriginalAndOverriddenSeverity && {
        label: this.intl.t('editOverrideVulnerability.overriddenSeverity'),
        renderValue: true,
      },
    ].filter(Boolean) as OverrideAuditDetail[];
  }

  @action
  overrideCriteriaText(criteria: string | null) {
    switch (criteria) {
      case ENUMS.ANALYSIS_OVERRIDE_CRITERIA.CURRENT_FILE:
        return this.intl.t('currentFileOnly');

      case ENUMS.ANALYSIS_OVERRIDE_CRITERIA.ALL_FUTURE_UPLOAD:
        return this.intl.t('allFutureAnalyses');

      case ENUMS.ANALYSIS_OVERRIDE_CRITERIA.REOPEN_IF_CHANGED:
        return this.intl.t('allFutureAnalysesReopenIfChanged');

      default:
        return '';
    }
  }

  @action
  handleEditOverrideClick() {
    this.args.setActiveComponent(
      'analysis-risk/override-edit-drawer/override-form'
    );
  }

  @action
  handleResetOverrideClick() {
    this.args.setActiveComponent(
      'analysis-risk/override-edit-drawer/reset-confirm'
    );
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'AnalysisRisk::OverrideEditDrawer::OverrideDetails': typeof AnalysisRiskOverrideEditDrawerOverrideDetailsComponent;
    'analysis-risk/override-edit-drawer/override-details': typeof AnalysisRiskOverrideEditDrawerOverrideDetailsComponent;
  }
}
