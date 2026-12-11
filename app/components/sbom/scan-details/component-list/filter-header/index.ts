import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';

export type SbomFilterHeaderOptionValue = string | boolean | null;

export interface SbomFilterHeaderOption<
  T extends SbomFilterHeaderOptionValue = SbomFilterHeaderOptionValue,
> {
  key: string;
  value: T;
}

export interface SbomScanDetailsComponentListFilterHeaderSignature {
  Args: {
    name: string;
    title: string;
    popoverTitle?: string;
    width?: string;
    options: SbomFilterHeaderOption[];
    selected: SbomFilterHeaderOptionValue | undefined;
    onChange: (value: SbomFilterHeaderOptionValue) => void;
  };
}

export default class SbomScanDetailsComponentListFilterHeaderComponent extends Component<SbomScanDetailsComponentListFilterHeaderSignature> {
  @tracked anchorRef: HTMLElement | null = null;

  get filterApplied() {
    return (this.args.selected ?? null) !== null;
  }

  @action handleClick(event: MouseEvent) {
    this.anchorRef = event.currentTarget as HTMLElement;
  }

  @action handleOptionsClose() {
    this.anchorRef = null;
  }

  @action select(value: SbomFilterHeaderOptionValue) {
    this.anchorRef = null;

    this.args.onChange(value);
  }

  @action clearFilter() {
    this.anchorRef = null;

    this.args.onChange(null);
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails::ComponentList::FilterHeader': typeof SbomScanDetailsComponentListFilterHeaderComponent;
    'sbom/scan-details/component-list/filter-header': typeof SbomScanDetailsComponentListFilterHeaderComponent;
  }
}
