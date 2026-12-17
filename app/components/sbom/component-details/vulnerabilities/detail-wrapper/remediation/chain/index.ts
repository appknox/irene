import Component from '@glimmer/component';

export interface SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationChainSignature {
  Args: {
    links: string[];
  };
}

export default class SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationChainComponent extends Component<SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationChainSignature> {
  get links() {
    const lastIndex = this.args.links.length - 1;

    return this.args.links.map((name, index) => ({
      name,
      isLast: index === lastIndex,
    }));
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Remediation::Chain': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationChainComponent;
    'sbom/component-details/vulnerabilities/detail-wrapper/remediation/chain': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationChainComponent;
  }
}
