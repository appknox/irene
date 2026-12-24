import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import type IntlService from 'ember-intl/services/intl';

export interface OffensiveSecurityFindingDetailEvidenceStepsProofScreensSignature {
  Element: HTMLDivElement;
  Args: {
    /** The single proof screen, shown when the run sent no before/after pair. */
    proofImage?: string | null;
    beforeImage?: string | null;
    afterImage?: string | null;
  };
}

export default class OffensiveSecurityFindingDetailEvidenceStepsProofScreensComponent extends Component<OffensiveSecurityFindingDetailEvidenceStepsProofScreensSignature> {
  @service declare intl: IntlService;
  @service('browser/window') declare window: Window;
  @service('browser/document') declare document: Document;

  @tracked isExpanded = false;

  get isPair() {
    return Boolean(this.args.beforeImage && this.args.afterImage);
  }

  get toggleLabel() {
    return this.isExpanded
      ? this.intl.t('offensiveSecurity.collapsePreview')
      : this.intl.t('offensiveSecurity.expandPreview');
  }

  @action
  toggleExpand() {
    this.isExpanded = !this.isExpanded;

    if (this.isExpanded) {
      this.document.body.style.overflow = 'hidden';
      this.window.addEventListener('keydown', this.handleKeyDown);
    } else {
      this.document.body.style.overflow = '';
      this.window.removeEventListener('keydown', this.handleKeyDown);
    }
  }

  @action
  handleKeyDown(event: KeyboardEvent) {
    if (event.key === 'Escape' && this.isExpanded) {
      event.preventDefault();
      this.toggleExpand();
    }
  }

  willDestroy() {
    super.willDestroy();

    this.window.removeEventListener('keydown', this.handleKeyDown);

    if (this.isExpanded) {
      this.document.body.style.overflow = '';
    }
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::EvidenceSteps::ProofScreens': typeof OffensiveSecurityFindingDetailEvidenceStepsProofScreensComponent;
    'offensive-security/finding-detail/evidence-steps/proof-screens': typeof OffensiveSecurityFindingDetailEvidenceStepsProofScreensComponent;
  }
}
