import Component from '@glimmer/component';
import type SbomVulnerabilityModel from 'irene/models/sbom-vulnerability';
import { VulnerabilitySeverity } from 'irene/models/sbom-vulnerability';

export interface SbomComponentDetailsVulnerabilitiesCvssScoreSignature {
  Args: {
    sbomVulnerability: SbomVulnerabilityModel;
  };
}

export default class SbomComponentDetailsVulnerabilitiesCvssScoreComponent extends Component<SbomComponentDetailsVulnerabilitiesCvssScoreSignature> {
  get score() {
    return this.args.sbomVulnerability.score;
  }

  get isUnknownSeverity() {
    return (
      this.args.sbomVulnerability.severity === VulnerabilitySeverity.UNKNOWN
    );
  }

  /** The backend stores -1 when an advisory has no usable CVSS score. */
  get hasScore() {
    const score = Number(this.score);

    return Number.isFinite(score) && score >= 0;
  }

  get showDash() {
    return this.isUnknownSeverity || !this.hasScore;
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'sbom/component-details/vulnerabilities/cvss-score': typeof SbomComponentDetailsVulnerabilitiesCvssScoreComponent;
  }
}
