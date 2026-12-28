import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { animationFrame, task } from 'ember-concurrency';

import type OffsecFindingModel from 'irene/models/offsec-finding';

import { sharesPosture } from '../posture-pill';

interface HeroPresentation {
  summary?: string;
  explanation?: string;
}

export interface OffensiveSecurityFindingDetailHeroSignature {
  Element: HTMLElement;
  Args: {
    /** The findings shown on this page, worst first; a card shows its posture when it differs from the first. */
    findings: OffsecFindingModel[];
  };
}

export default class OffensiveSecurityFindingDetailHeroComponent extends Component<OffensiveSecurityFindingDetailHeroSignature> {
  @service('browser/window') declare window: Window;

  checksElement: HTMLElement | null = null;

  // Whether cards are hidden past either edge of the row, so the arrows show only where there is more.
  @tracked canScrollBack = false;
  @tracked canScrollForward = false;

  get lead(): OffsecFindingModel | undefined {
    return this.args.findings[0];
  }

  presentationOf(finding: OffsecFindingModel): HeroPresentation | null {
    const raw = finding.detail?.['presentation'];

    return raw && typeof raw === 'object' ? (raw as HeroPresentation) : null;
  }

  // A check shows its own posture only when it isn't the protection's.
  differsFromLead = (finding: OffsecFindingModel): boolean => {
    return Boolean(this.lead && !sharesPosture(finding, this.lead));
  };

  // Each check's own account of its outcome; the header names only the protection.
  ledeOf = (finding: OffsecFindingModel): string => {
    return this.presentationOf(finding)?.summary || finding.rationale || '';
  };

  explanationOf = (finding: OffsecFindingModel): string => {
    return this.presentationOf(finding)?.explanation ?? '';
  };

  // One card's width, so a click brings the next card into view and the snap lines it up.
  scrollChecks(direction: number): void {
    const element = this.checksElement;

    element?.scrollBy({
      left: direction * (element.clientWidth / 2),
      behavior: 'smooth',
    });
  }

  @action
  setupChecks(element: HTMLElement): void {
    this.checksElement = element;
    this.window.addEventListener('resize', this.updateScrollState);
    this.updateScrollState();
  }

  @action
  updateScrollState(): void {
    this.measureScroll.perform();
  }

  @action
  handleScrollBack(): void {
    this.scrollChecks(-1);
  }

  @action
  handleScrollForward(): void {
    this.scrollChecks(1);
  }

  // Measured on the next frame so the row has its final width.
  measureScroll = task({ restartable: true }, async () => {
    await animationFrame();

    const element = this.checksElement;

    if (!element) {
      return;
    }

    this.canScrollBack = element.scrollLeft > 1;
    this.canScrollForward =
      element.scrollLeft + element.clientWidth < element.scrollWidth - 1;
  });

  willDestroy(): void {
    super.willDestroy();

    this.window.removeEventListener('resize', this.updateScrollState);
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::Hero': typeof OffensiveSecurityFindingDetailHeroComponent;
    'offensive-security/finding-detail/hero': typeof OffensiveSecurityFindingDetailHeroComponent;
  }
}
