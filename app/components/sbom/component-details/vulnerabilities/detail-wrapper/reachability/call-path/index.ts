import { action } from '@ember/object';
import { service } from '@ember/service';
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import type IntlService from 'ember-intl/services/intl';
import { WitnessOwnerKind } from 'irene/models/sbom-file';
import {
  fixHereWitnessIndex,
  groupWitnessByOwner,
  isConfirmedFinding,
  reachabilityWitnessPathItems,
  splitWitnessNarrative,
  type SbomReachabilityFinding,
  type SbomReachabilityWitnessGroup,
  type SbomReachabilityWitnessItem,
} from 'irene/utils/sbom-reachability';

export interface SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityCallPathSignature {
  Args: {
    finding?: SbomReachabilityFinding | null;
    narrative?: string | null;
  };
}

type CallPathStep = SbomReachabilityWitnessItem & {
  testIndex: number;
  isEntryPoint: boolean;
  isTarget: boolean;
  isFixHere: boolean;
  isMilestone: boolean;
  edgeLabel: string | null;
};

export default class SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityCallPathComponent extends Component<SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityCallPathSignature> {
  @service declare intl: IntlService;

  @tracked showFullSignatures = false;
  @tracked narrativeExpanded = false;
  @tracked narrativeOverflows = false;
  @tracked analysisDetailExpanded = false;

  get narrative() {
    return splitWitnessNarrative(this.args.narrative);
  }

  get steps(): CallPathStep[] {
    const items = reachabilityWitnessPathItems(this.args.finding);
    const lastIndex = items.length - 1;
    const fixHereIndex = fixHereWitnessIndex(items);

    return items.map((item, index) => {
      const isEntryPoint = index === 0;
      const isTarget = index === lastIndex && items.length > 1;
      const isFixHere = index === fixHereIndex;

      return {
        ...item,
        testIndex: index,
        isEntryPoint,
        isTarget,
        isFixHere,
        isMilestone: isEntryPoint || isTarget || isFixHere,
        edgeLabel: item.edgeType
          ? item.edgeType.replaceAll('_', ' ').toLowerCase()
          : null,
      };
    });
  }

  get hasPath() {
    return this.steps.length > 0;
  }

  get fixHereLabel() {
    return isConfirmedFinding(this.args.finding)
      ? this.intl.t('sbomModule.reachability.fixHere')
      : this.intl.t('sbomModule.reachability.checkHere');
  }

  get fixHereColor() {
    return isConfirmedFinding(this.args.finding) ? 'error' : 'warn';
  }

  get groups() {
    return groupWitnessByOwner(this.steps).map((group, index) => ({
      ...group,
      testKey: index,
      isComponent: group.kind === WitnessOwnerKind.COMPONENT,
      isBoundary:
        group.kind === WitnessOwnerKind.COMPONENT ||
        group.kind === WitnessOwnerKind.PLATFORM,
      headerLabel: this.headerLabel(group),
    }));
  }

  private headerLabel(group: SbomReachabilityWitnessGroup<CallPathStep>) {
    if (group.kind === WitnessOwnerKind.APP) {
      const yourCode = this.intl.t('sbomModule.reachability.yourCode');

      return group.label ? `${yourCode} · ${group.label}` : yourCode;
    }

    if (group.kind === WitnessOwnerKind.COMPONENT) {
      const label = group.label?.trim();

      return label
        ? this.intl.t('sbomModule.reachability.entersComponent', {
            component: label,
          })
        : this.intl.t('sbomModule.reachability.entersThirdPartyCode');
    }

    if (group.kind === WitnessOwnerKind.PLATFORM) {
      return this.intl.t('sbomModule.reachability.entersComponent', {
        component:
          group.label?.trim() ||
          this.intl.t('sbomModule.reachability.platformCode'),
      });
    }

    return null;
  }

  @action
  toggleNarrative() {
    this.narrativeExpanded = !this.narrativeExpanded;
  }

  @action
  toggleAnalysisDetail() {
    this.analysisDetailExpanded = !this.analysisDetailExpanded;
  }

  @action
  measureNarrative(element: HTMLElement) {
    this.narrativeOverflows = element.scrollHeight - element.clientHeight > 1;
  }

  @action
  selectShortNames() {
    this.showFullSignatures = false;
  }

  @action
  selectFullSignatures() {
    this.showFullSignatures = true;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Reachability::CallPath': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityCallPathComponent;
    'sbom/component-details/vulnerabilities/detail-wrapper/reachability/call-path': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityCallPathComponent;
  }
}
