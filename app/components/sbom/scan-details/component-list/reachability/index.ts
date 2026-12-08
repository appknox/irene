import Component from '@glimmer/component';

import { ReachabilityScanStatus } from 'irene/models/sbom-file';
import type SbomComponentModel from 'irene/models/sbom-component';
import type SbomFileModel from 'irene/models/sbom-file';

export interface SbomScanDetailsComponentListReachabilitySignature {
  Args: {
    sbomComponent: SbomComponentModel;
    sbomFile?: SbomFileModel;
  };
}

export default class SbomScanDetailsComponentListReachabilityComponent extends Component<SbomScanDetailsComponentListReachabilitySignature> {
  get summary() {
    return this.args.sbomComponent.reachability;
  }

  get verdict() {
    return this.summary?.verdict ?? null;
  }

  get exposure() {
    return this.summary?.exposure ?? null;
  }

  get sbFile() {
    return this.args.sbomFile ?? this.args.sbomComponent.loadedSbFile;
  }

  /** Only vulnerable components have anything to analyze. */
  get isSecure() {
    return !this.args.sbomComponent.isVulnerable;
  }

  get notApplicable() {
    return (
      this.isSecure ||
      (this.sbFile?.reachabilityStatus === ReachabilityScanStatus.COMPLETED &&
        !this.summary)
    );
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails::ComponentList::Reachability': typeof SbomScanDetailsComponentListReachabilityComponent;
    'sbom/scan-details/component-list/reachability': typeof SbomScanDetailsComponentListReachabilityComponent;
  }
}
