import Component from '@glimmer/component';
import type { UploadFile } from 'ember-file-upload';

export interface OffensiveSecurityNewAssessmentUploadDropzoneSignature {
  Args: {
    queueName: string;
    isUploading: boolean;
    progress: number;
    fileName?: string;
    onFileAdded: (file: UploadFile) => void;
  };
}

export default class OffensiveSecurityNewAssessmentUploadDropzoneComponent extends Component<OffensiveSecurityNewAssessmentUploadDropzoneSignature> {
  get isUploadComplete(): boolean {
    return this.args.isUploading && this.args.progress >= 100;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::NewAssessment::UploadDropzone': typeof OffensiveSecurityNewAssessmentUploadDropzoneComponent;
  }
}
