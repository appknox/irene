import Component from '@glimmer/component';
import { service } from '@ember/service';

import type IntlService from 'ember-intl/services/intl';

import {
  reachabilityChipColor,
  reachabilityChipVariant,
  reachabilityExplanationKey,
  reachabilityLabelKey,
  reachabilityTone,
  verdictForExposure,
} from 'irene/utils/sbom-reachability';
import type { AkChipColor } from 'irene/components/ak-chip';

export interface SbomReachabilityStatusSignature {
  Args: {
    verdict?: string | null;
    exposure?: string | null;
    compact?: boolean;
    tooltip?: string | null;
    pill?: boolean;
  };
  Element: HTMLElement;
}

export default class SbomReachabilityStatusComponent extends Component<SbomReachabilityStatusSignature> {
  @service declare intl: IntlService;

  get verdict() {
    return verdictForExposure(this.args.exposure) ?? this.args.verdict ?? null;
  }

  get showChip() {
    if (this.args.compact) {
      return Boolean(this.verdict);
    }

    return true;
  }

  get label() {
    return this.intl.t(reachabilityLabelKey(this.verdict));
  }

  get explanation() {
    return (
      this.args.tooltip || this.intl.t(reachabilityExplanationKey(this.verdict))
    );
  }

  get tone() {
    return reachabilityTone(this.verdict);
  }

  get color(): AkChipColor {
    return reachabilityChipColor(this.verdict);
  }

  get variant() {
    return reachabilityChipVariant(this.verdict);
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ReachabilityStatus': typeof SbomReachabilityStatusComponent;
    'sbom/reachability-status': typeof SbomReachabilityStatusComponent;
  }
}
