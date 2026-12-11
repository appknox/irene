import Component from '@glimmer/component';

import type { OffsecStackFrame } from 'irene/utils/offsec-backtrace';

export interface OffensiveSecurityFindingDetailStackFramesSignature {
  Args: {
    frames: OffsecStackFrame[];
  };
}

export default class OffensiveSecurityFindingDetailStackFramesComponent extends Component<OffensiveSecurityFindingDetailStackFramesSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::StackFrames': typeof OffensiveSecurityFindingDetailStackFramesComponent;
    'offensive-security/finding-detail/stack-frames': typeof OffensiveSecurityFindingDetailStackFramesComponent;
  }
}
