import Component from '@glimmer/component';

// Circumference of the ring's r=40 circle; matches stroke-dasharray in ak-svg/upload-progress-ring
const RING_CIRCUMFERENCE = 251.327;

export interface OffensiveSecurityNewAssessmentUploadDropzoneRingSignature {
  Args: {
    isDragActive: boolean;
    isUploading: boolean;
    progress: number;
  };
}

export default class OffensiveSecurityNewAssessmentUploadDropzoneRingComponent extends Component<OffensiveSecurityNewAssessmentUploadDropzoneRingSignature> {
  get isComplete(): boolean {
    return this.args.isUploading && this.args.progress >= 100;
  }

  get isActive(): boolean {
    return this.args.isDragActive || this.args.isUploading;
  }

  get showPing(): boolean {
    return this.isActive && !this.isComplete;
  }

  get hasProgress(): boolean {
    return this.args.progress > 0;
  }

  get dashOffset(): string {
    return String(RING_CIRCUMFERENCE * (1 - this.args.progress / 100));
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::NewAssessment::UploadDropzone::Ring': typeof OffensiveSecurityNewAssessmentUploadDropzoneRingComponent;
  }
}
