import Component from '@glimmer/component';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import type OffsecNewAssessmentService from 'irene/services/offsec-new-assessment';
import type { NewAssessmentSummaryItemState } from './item';

export interface OffensiveSecurityNewAssessmentSummarySignature {
  Args: {
    isUploading: boolean;
    uploadProgress: number;
    uploadingFileName?: string;
    isIosBuild: boolean;
    formattedFileSize: string;
    isStartingAssessment: boolean;
    isBeginDisabled: boolean;
    onBegin: () => void;
  };
}

export default class OffensiveSecurityNewAssessmentSummaryComponent extends Component<OffensiveSecurityNewAssessmentSummarySignature> {
  @service declare intl: IntlService;
  @service declare offsecNewAssessment: OffsecNewAssessmentService;

  get buildState(): NewAssessmentSummaryItemState {
    if (this.offsecNewAssessment.hasUploadedApp) {
      return 'done';
    }

    return this.args.isUploading ? 'active' : 'locked';
  }

  get buildValue(): string {
    if (this.offsecNewAssessment.hasUploadedApp) {
      return this.offsecNewAssessment.uploadedFile?.name ?? '';
    }

    if (this.args.isUploading) {
      return this.args.uploadingFileName ?? '';
    }

    return this.intl.t('offensiveSecurity.noBuildYet');
  }

  get buildSub(): string {
    if (this.offsecNewAssessment.hasUploadedApp) {
      return this.intl.t('offensiveSecurity.uploadedBuildMeta', {
        size: this.args.formattedFileSize,
        platform: this.intl.t(this.args.isIosBuild ? 'ios' : 'android'),
      });
    }

    if (this.args.isUploading) {
      return this.intl.t('offensiveSecurity.uploadedPercent', {
        percent: this.args.uploadProgress,
      });
    }

    return this.intl.t('offensiveSecurity.uploadBuildHint');
  }

  get typeState(): NewAssessmentSummaryItemState {
    return this.offsecNewAssessment.hasUploadedApp ? 'done' : 'locked';
  }

  get typeValue(): string {
    return this.intl.t(
      this.offsecNewAssessment.isComprehensive
        ? 'offensiveSecurity.comprehensiveTitle'
        : 'offensiveSecurity.resilienceTitle'
    );
  }

  get typeSub(): string {
    if (!this.offsecNewAssessment.hasUploadedApp) {
      return this.intl.t('offensiveSecurity.availableAfterUpload');
    }

    return this.intl.t(
      this.offsecNewAssessment.isComprehensive
        ? 'offensiveSecurity.comprehensiveNote'
        : 'offensiveSecurity.resilienceNote'
    );
  }

  get credentialsState(): NewAssessmentSummaryItemState {
    if (!this.offsecNewAssessment.hasUploadedApp) {
      return 'locked';
    }

    if (this.offsecNewAssessment.hasIncompleteCredential) {
      return 'todo';
    }

    return this.offsecNewAssessment.completeCredentials.length > 0
      ? 'done'
      : 'optional';
  }

  get credentialsValue(): string {
    if (this.offsecNewAssessment.hasIncompleteCredential) {
      return this.intl.t('offensiveSecurity.incompleteRow');
    }

    const count = this.offsecNewAssessment.completeCredentials.length;

    return count > 0
      ? this.intl.t('offensiveSecurity.credentialsAdded', { count })
      : this.intl.t('offensiveSecurity.noneAdded');
  }

  get credentialsSub(): string {
    if (!this.offsecNewAssessment.hasUploadedApp) {
      return this.intl.t('offensiveSecurity.availableAfterUpload');
    }

    if (this.offsecNewAssessment.hasIncompleteCredential) {
      return this.intl.t('offensiveSecurity.finishOrRemoveRow');
    }

    const roles = this.offsecNewAssessment.completeCredentials
      .map((c) => c.role.trim())
      .join(', ');

    return roles || this.intl.t('offensiveSecurity.addCredentialHint');
  }

  get beginHelpText(): string {
    if (this.offsecNewAssessment.hasIncompleteCredential) {
      return this.intl.t('offensiveSecurity.finishIncompleteCredential');
    }

    return this.intl.t(
      this.offsecNewAssessment.hasUploadedApp
        ? 'offensiveSecurity.beginAssessmentHelp'
        : 'offensiveSecurity.uploadBuildToContinue'
    );
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::NewAssessment::Summary': typeof OffensiveSecurityNewAssessmentSummaryComponent;
  }
}
