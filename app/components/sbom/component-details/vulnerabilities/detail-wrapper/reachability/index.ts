import { service } from '@ember/service';
import Component from '@glimmer/component';
import type IntlService from 'ember-intl/services/intl';
import type SbomVulnerabilityAuditModel from 'irene/models/sbom-vulnerability-audit';
import { ReachabilityVerdict } from 'irene/models/sbom-file';
import {
  blockerCategoryKey,
  reachabilityExplanationKey,
  reachabilityLabelKey,
  reachabilityTone,
  shouldShowReachabilityDetail,
  tokenizeReasoning,
  type ReachabilityTone,
} from 'irene/utils/sbom-reachability';

export interface SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilitySignature {
  Args: {
    sbomVulnerabilityAudit: SbomVulnerabilityAuditModel;
  };
}

type ReasoningSegmentView = {
  isVerdict: boolean;
  text: string;
  tone: ReachabilityTone;
};

type ReachabilityBlocker = {
  code: string;
  label: string;
};

export default class SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityComponent extends Component<SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilitySignature> {
  @service declare intl: IntlService;

  get reachability() {
    return this.args.sbomVulnerabilityAudit.reachability;
  }

  get shouldShow() {
    return shouldShowReachabilityDetail(this.reachability);
  }

  get explanation() {
    // Prefer the server summary; the translated key is the fallback.
    return (
      this.reachability?.summary ||
      this.intl.t(reachabilityExplanationKey(this.reachability?.verdict))
    );
  }

  get showExplanation() {
    const verdict = this.reachability?.verdict;

    return (
      verdict === ReachabilityVerdict.UNKNOWN ||
      verdict === ReachabilityVerdict.UNSUPPORTED
    );
  }

  // Prefer the witness-bearing target, then one matching the finding's verdict.
  get explainedTarget() {
    const targets = this.reachability?.targets ?? [];
    const findingVerdict = this.reachability?.verdict;

    return (
      targets.find(
        (target) => target.has_witness && (target.narrative || target.reasoning)
      ) ??
      targets.find(
        (target) => target.reasoning && target.verdict === findingVerdict
      ) ??
      targets.find((target) => target.reasoning) ??
      targets.find((target) => target.explanation) ??
      null
    );
  }

  get pathExplanation() {
    const target = this.explainedTarget;

    if (target?.narrative) {
      return target.narrative;
    }

    return target?.reasoning ? null : target?.explanation || null;
  }

  get reasoning() {
    return this.explainedTarget?.reasoning || null;
  }

  get reasoningSegments(): ReasoningSegmentView[] {
    const segments = tokenizeReasoning(this.reasoning).map((segment) => {
      if (segment.kind !== 'verdict') {
        return {
          isVerdict: false,
          text: segment.text,
          tone: 'inconclusive',
        };
      }

      return {
        isVerdict: true,
        text: this.intl.t(reachabilityLabelKey(segment.verdict)),
        tone: reachabilityTone(segment.verdict),
      };
    });

    const last = segments.at(-1);

    if (
      last &&
      !last.isVerdict &&
      last.text.trim() === '.' &&
      segments.at(-2)?.isVerdict
    ) {
      segments.pop();
    }

    return segments;
  }

  get blockers(): ReachabilityBlocker[] {
    const blockersByCategory = new Map<string, ReachabilityBlocker>();

    for (const code of this.reachability?.blockers ?? []) {
      const categoryKey = blockerCategoryKey(code);

      if (!blockersByCategory.has(categoryKey)) {
        blockersByCategory.set(categoryKey, {
          code,
          label: this.intl.t(categoryKey),
        });
      }
    }

    return [...blockersByCategory.values()];
  }

  get onlyTargetDataMissing() {
    const blockers = this.reachability?.blockers ?? [];

    return blockers.length === 1 && blockers[0] === 'TARGET_DATA_MISSING';
  }

  get hasBlockers() {
    // Decided verdicts (incl. Potential) keep blockers for support only.
    return (
      this.blockers.length > 0 &&
      !this.onlyTargetDataMissing &&
      this.reachability?.verdict === ReachabilityVerdict.UNKNOWN
    );
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Reachability': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityComponent;
    'sbom/component-details/vulnerabilities/detail-wrapper/reachability': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperReachabilityComponent;
  }
}
