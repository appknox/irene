import { action } from '@ember/object';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import {
  formatDexSignature,
  isTargetCallStatusUnknown,
  splitFindingTargets,
  type SbomReachabilityFinding,
  type SbomReachabilityTarget,
} from 'irene/utils/sbom-reachability';

export interface SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityTargetsSignature {
  Args: {
    finding?: SbomReachabilityFinding | null;
  };
}

type TargetRow = {
  testIndex: number;
  display: string;
  signature: string;
};

function toRows(targets: SbomReachabilityTarget[]): TargetRow[] {
  return targets
    .filter((target) => target.label)
    .map((target, index) => ({
      testIndex: index,
      signature: target.label as string,
      display: formatDexSignature(target.label as string),
    }));
}

export default class SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityTargetsComponent extends Component<SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityTargetsSignature> {
  @tracked showAlsoAffected = false;
  @tracked showUnknownStatus = true;

  @action
  toggleAlsoAffected() {
    this.showAlsoAffected = !this.showAlsoAffected;
  }

  @action
  toggleUnknownStatus() {
    this.showUnknownStatus = !this.showUnknownStatus;
  }

  get isCallStatusUnknown() {
    return isTargetCallStatusUnknown(this.args.finding);
  }

  get unknownStatusTargets() {
    return this.isCallStatusUnknown
      ? toRows(this.args.finding?.targets ?? [])
      : [];
  }

  get split() {
    return splitFindingTargets(this.args.finding);
  }

  get alsoAffectedTargets() {
    return this.isCallStatusUnknown ? [] : toRows(this.split.alsoAffected);
  }

  get sections() {
    return [
      {
        key: 'unknown',
        labelKey: 'sbomModule.reachability.callStatusUnknown',
        rows: this.unknownStatusTargets,
        expanded: this.showUnknownStatus,
        toggle: this.toggleUnknownStatus,
      },
      {
        key: 'alsoAffected',
        labelKey: 'sbomModule.reachability.alsoAffectedNotCalled',
        rows: this.alsoAffectedTargets,
        expanded: this.showAlsoAffected,
        toggle: this.toggleAlsoAffected,
      },
    ].filter((section) => section.rows.length > 0);
  }

  get shouldShow() {
    return this.sections.length > 0;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Reachability::Targets': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityTargetsComponent;
    'sbom/component-details/vulnerabilities/detail-wrapper/reachability/targets': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityTargetsComponent;
  }
}
