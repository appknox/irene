import Component from '@glimmer/component';
import { service } from '@ember/service';

import type IntlService from 'ember-intl/services/intl';

interface SbomScanDetailsComponentListDependencyTypeHeaderComponentSignature {
  Args: {
    onDependencyTypeChange: (type: boolean | null) => void;
    selectedDependencyType?: boolean | string | null;
  };
}

export default class SbomScanDetailsComponentListDependencyTypeHeaderComponent extends Component<SbomScanDetailsComponentListDependencyTypeHeaderComponentSignature> {
  @service declare intl: IntlService;

  get typeOptions() {
    return [
      { key: this.intl.t('all'), value: null },
      {
        key: this.intl.t('dependencyTypes.direct'),
        value: false,
      },
      {
        key: this.intl.t('dependencyTypes.transitive'),
        value: true,
      },
    ];
  }

  get selectedDependencyType() {
    return this.args.selectedDependencyType ?? null;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails::ComponentList::DependencyTypeHeader': typeof SbomScanDetailsComponentListDependencyTypeHeaderComponent;
  }
}
