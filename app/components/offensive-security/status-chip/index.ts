import Component from '@glimmer/component';

import type OffsecScanModel from 'irene/models/offsec-scan';

export interface OffensiveSecurityStatusChipSignature {
  Element: HTMLDivElement;
  Args: {
    scan?: OffsecScanModel | null;
    bordered?: boolean;
  };
}

export default class OffensiveSecurityStatusChipComponent extends Component<OffensiveSecurityStatusChipSignature> {}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::StatusChip': typeof OffensiveSecurityStatusChipComponent;
    'offensive-security/status-chip': typeof OffensiveSecurityStatusChipComponent;
  }
}
