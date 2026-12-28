import Component from '@glimmer/component';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';

import type { OffsecFindingEvidence } from 'irene/models/offsec-finding';

export interface OffensiveSecurityFindingDetailEvidenceStepsSignature {
  Element: HTMLElement;
  Args: {
    evidence: OffsecFindingEvidence[];
    /** The step whose screen the run chose as proof. */
    proofEvidenceId?: string | null;
  };
  Blocks: {
    default: [];
  };
}

// Only an inline png or jpeg is shown; any other source (a remote url, `javascript:`) is refused.
const INLINE_IMAGE = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

// Screen keys a step's metadata can carry; none belongs in the step record.
const PROOF_IMAGE_KEYS = [
  'proof_image',
  'before_proof_image',
  'after_proof_image',
];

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

  get proofImage() {
    return this.inlineImage('proof_image');
  }

  get beforeImage() {
    return this.inlineImage('before_proof_image');
  }

  get afterImage() {
    return this.inlineImage('after_proof_image');
  }

  get hasBeforeAfter() {
    return Boolean(this.beforeImage && this.afterImage);
  }

  get hasProofScreen() {
    return this.hasBeforeAfter || Boolean(this.proofImage);
  }

  // Opens on the proof step so the record on the left matches the screen on the right.
  get firstIndex() {
    const proof = this.proofStep;

    return proof && this.hasProofScreen ? this.args.evidence.indexOf(proof) : 0;
  }

  inlineImage(key: string): string | null {
    const raw = this.proofStep?.metadata?.[key];

    return typeof raw === 'string' && INLINE_IMAGE.test(raw) ? raw : null;
  }

  // A step's record as the run wrote it, without the proof screens' base64 text.
  stepRecord(item: OffsecFindingEvidence): string {
    if (item.content) {
      return this.formatPayload(item.content);
    }

    const rest = { ...(item.metadata ?? {}) };

    for (const key of PROOF_IMAGE_KEYS) {
      delete rest[key];
    }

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
