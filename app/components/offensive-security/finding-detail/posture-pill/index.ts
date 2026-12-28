import Component from '@glimmer/component';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import type OffsecFindingModel from 'irene/models/offsec-finding';

type PostureKey =
  | 'neutralized'
  | 'bypassed'
  | 'resisted'
  | 'notEnforced'
  | 'triggered'
  | 'untriggered'
  | 'other';

const POSTURE_TONES: Record<PostureKey, string> = {
  neutralized: 'detected',
  bypassed: 'breach',
  resisted: 'defended',
  notEnforced: 'neutral',
  triggered: 'detected',
  untriggered: 'neutral',
  other: 'neutral',
};

const POSTURE_LABELS: Record<Exclude<PostureKey, 'other'>, string> = {
  neutralized: 'offensiveSecurity.outcome.neutralized',
  bypassed: 'offensiveSecurity.bypassed',
  resisted: 'offensiveSecurity.findingDetail.statusResisted',
  notEnforced: 'offensiveSecurity.outcome.not_enforced',
  triggered: 'offensiveSecurity.outcome.triggered',
  untriggered: 'offensiveSecurity.notTriggered',
};

function postureKeyOf(finding: OffsecFindingModel): PostureKey {
  if (finding.isNeutralized) {
    return 'neutralized';
  }

  if (finding.isExploited) {
    return 'bypassed';
  }

  if (finding.isResisted) {
    return 'resisted';
  }

  if (finding.isNotEnforced) {
    return 'notEnforced';
  }

  if (finding.isTriggered) {
    return 'triggered';
  }

  return finding.isUntriggered ? 'untriggered' : 'other';
}

/** True when two findings show the same pill: the same decided posture, or the same raw outcome. */
export function sharesPosture(
  a: OffsecFindingModel,
  b: OffsecFindingModel
): boolean {
  const key = postureKeyOf(a);

  return (
    key === postureKeyOf(b) && (key !== 'other' || a.outcome === b.outcome)
  );
}

export interface OffensiveSecurityFindingDetailPosturePillSignature {
  Element: HTMLSpanElement;
  Args: {
    finding: OffsecFindingModel;
  };
}

export default class OffensiveSecurityFindingDetailPosturePillComponent extends Component<OffensiveSecurityFindingDetailPosturePillSignature> {
  @service declare intl: IntlService;

  get postureKey(): PostureKey {
    return postureKeyOf(this.args.finding);
  }

  get tone(): string {
    return POSTURE_TONES[this.postureKey];
  }

  get label(): string {
    const key = this.postureKey;

    if (key === 'other') {
      return (
        this.args.finding.outcome ||
        this.intl.t('offensiveSecurity.findingDetail.detected')
      );
    }

    return this.intl.t(POSTURE_LABELS[key]);
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::PosturePill': typeof OffensiveSecurityFindingDetailPosturePillComponent;
    'offensive-security/finding-detail/posture-pill': typeof OffensiveSecurityFindingDetailPosturePillComponent;
  }
}
