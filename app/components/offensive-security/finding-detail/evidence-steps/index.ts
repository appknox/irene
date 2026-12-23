import Component from '@glimmer/component';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

import type { OffsecFindingEvidence } from 'irene/models/offsec-finding';

export interface OffensiveSecurityFindingDetailEvidenceStepsSignature {
  Args: {
    evidence: OffsecFindingEvidence[];
    /** The step whose screen the run chose as proof. */
    proofEvidenceId?: string | null;
  };
}

// Only an inline png or jpeg is shown; any other source (a remote url, `javascript:`) is refused.
const INLINE_IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

export default class OffensiveSecurityFindingDetailEvidenceStepsComponent extends Component<OffensiveSecurityFindingDetailEvidenceStepsSignature> {
  @tracked currentIndex = 0;

  constructor(
    owner: unknown,
    args: OffensiveSecurityFindingDetailEvidenceStepsSignature['Args']
  ) {
    super(owner, args);

    this.currentIndex = this.firstIndex;
  }

  get total() {
    return this.args.evidence.length;
  }

  get hasEvidence() {
    return this.total > 0;
  }

  get hasManySteps() {
    return this.total > 1;
  }

  get currentStep(): OffsecFindingEvidence | undefined {
    return this.args.evidence[Math.min(this.currentIndex, this.total - 1)];
  }

  get currentPosition() {
    return Math.min(this.currentIndex, this.total - 1) + 1;
  }

  get currentRecord(): string {
    return this.currentStep ? this.stepRecord(this.currentStep) : '';
  }

  get proofStep(): OffsecFindingEvidence | undefined {
    const named = this.args.proofEvidenceId;

    return named
      ? this.args.evidence.find((item) => item.evidence_id === named)
      : undefined;
  }

  get proofImage(): string | null {
    const raw = this.proofStep?.metadata?.['proof_image'];

    return typeof raw === 'string' && INLINE_IMAGE.test(raw) ? raw : null;
  }

  // Opens on the proof step so the record on the left matches the screen on the right.
  get firstIndex() {
    const proof = this.proofStep;

    return proof && this.proofImage ? this.args.evidence.indexOf(proof) : 0;
  }

  // A step's record as the run wrote it, without the proof screen's base64 text.
  stepRecord(item: OffsecFindingEvidence): string {
    if (item.content) {
      return this.formatPayload(item.content);
    }

    const rest = { ...(item.metadata ?? {}) };

    delete rest['proof_image'];

    return Object.keys(rest).length > 0 ? this.formatPayload(rest) : '';
  }

  formatPayload(content: unknown): string {
    if (typeof content === 'string') {
      try {
        return JSON.stringify(JSON.parse(content), null, 2);
      } catch {
        return content;
      }
    }

    return JSON.stringify(content, null, 2) ?? '';
  }

  @action
  resetPosition() {
    this.currentIndex = this.firstIndex;
  }

  @action
  goToPrevious() {
    this.currentIndex = Math.max(this.currentPosition - 2, 0);
  }

  @action
  goToNext() {
    this.currentIndex = Math.min(this.currentPosition, this.total - 1);
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::EvidenceSteps': typeof OffensiveSecurityFindingDetailEvidenceStepsComponent;
    'offensive-security/finding-detail/evidence-steps': typeof OffensiveSecurityFindingDetailEvidenceStepsComponent;
  }
}
