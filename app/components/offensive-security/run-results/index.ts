import Component from '@glimmer/component';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';
import type RouterService from '@ember/routing/router-service';

import { scrollDashboardMainContainerTo } from 'irene/utils/scroll-to-top';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { PentestGoalResult } from 'irene/models/offsec-scan';

export interface OffensiveSecurityRunResultsSignature {
  Args: {
    scan: OffsecScanModel;
    activeGoalParam?: string | null;
    onGoalParamChange: (goalId: string | null) => void;
    /** 'others' while the goal's other-techniques page is open. */
    activeViewParam?: string | null;
    onViewParamChange?: (view: string | null) => void;
    /** The tab the page opens on, from the URL. */
    activeTabParam?: RunResultsTabKey | null;
    onTabParamChange?: (tab: RunResultsTabKey) => void;
  };
}

export type RunResultsTabKey = 'business-risks' | 'app-resilience';

export interface RunResultsTab {
  key: RunResultsTabKey;
  labelKey: string;
  isActive: boolean;
}

export default class OffensiveSecurityRunResultsComponent extends Component<OffensiveSecurityRunResultsSignature> {
  @service declare router: RouterService;
  @service('browser/window') declare window: Window;

  @tracked selectedTab: RunResultsTabKey | null = null;

  /** A resilience-only run has no business risks, so it only gets the App Resilience tab. */
  get availableTabKeys(): RunResultsTabKey[] {
    return this.args.scan?.isExplicitlyResilienceOnly
      ? ['app-resilience']
      : ['business-risks', 'app-resilience'];
  }

  get activeTabKey(): RunResultsTabKey {
    const [firstKey] = this.availableTabKeys as [RunResultsTabKey];
    const requested = this.selectedTab ?? this.args.activeTabParam;

    return requested && this.availableTabKeys.includes(requested)
      ? requested
      : firstKey;
  }

  get isBusinessRisksTabActive(): boolean {
    return this.activeTabKey === 'business-risks';
  }

  get tabs(): RunResultsTab[] {
    const labelKeys: Record<RunResultsTabKey, string> = {
      'business-risks': 'offensiveSecurity.resultsTabBusinessRisks',
      'app-resilience': 'offensiveSecurity.resultsTabAppResilience',
    };

    return this.availableTabKeys.map((key) => ({
      key,
      labelKey: labelKeys[key],
      isActive: key === this.activeTabKey,
    }));
  }

  get pentestGoals(): PentestGoalResult[] {
    return this.args.scan?.pentestGoals ?? [];
  }

  get findings() {
    return this.args.scan?.findingList ?? [];
  }

  get activeGoalIndex(): number | null {
    const param = this.args.activeGoalParam;

    if (!param) {
      return null;
    }

    const index = this.pentestGoals.findIndex(
      (goal, i) => goal.goal_id === param || String(i) === param
    );

    return index === -1 ? null : index;
  }

  get activeGoal(): PentestGoalResult | null {
    return this.activeGoalIndex === null
      ? null
      : (this.pentestGoals[this.activeGoalIndex] ?? null);
  }

  get showOtherTechniques(): boolean {
    return this.args.activeViewParam === 'others';
  }

  scrollToTop() {
    scrollDashboardMainContainerTo({ top: 0, left: 0 });
    this.window.scrollTo({ top: 0, left: 0 });
  }

  @action
  selectTab(key: RunResultsTabKey): void {
    this.selectedTab = key;
    this.args.onTabParamChange?.(key);
  }

  @action
  openGoal(index: number): void {
    const goal = this.pentestGoals[index];

    this.args.onGoalParamChange(goal?.goal_id || String(index));
    this.scrollToTop();
  }

  @action
  closeGoal(): void {
    this.args.onGoalParamChange(null);
    this.scrollToTop();
  }

  /** Opens or closes the other-techniques page through the URL, so each one is a history entry. */
  @action
  setOtherTechniques(show: boolean): void {
    this.args.onViewParamChange?.(show ? 'others' : null);
  }

  @action
  handleFindingClick(findingId: number): void {
    this.router.transitionTo(
      'authenticated.offensive-security.finding',
      this.args.scan.id,
      String(findingId)
    );
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::RunResults': typeof OffensiveSecurityRunResultsComponent;
  }
}
