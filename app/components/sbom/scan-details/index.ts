import Component from '@glimmer/component';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';
import { debounceTask, runTask } from 'ember-lifeline';
import type IntlService from 'ember-intl/services/intl';
import type RouterService from '@ember/routing/router-service';

import { SbomScanStatus, ReachabilityScanStatus } from 'irene/models/sbom-file';
import type SbomFileModel from 'irene/models/sbom-file';
import type SbomComponentModel from 'irene/models/sbom-component';
import type SbomProjectModel from 'irene/models/sbom-project';
import type SbomScanSummaryModel from 'irene/models/sbom-scan-summary';
import type SbomScanDetailsService from 'irene/services/sbom-scan-details';
import type { SbomScanDetailParam } from 'irene/routes/authenticated/dashboard/sbom/scan-details';

import styles from './index.scss';

interface TreeNodeDataObject {
  name: string;
  bomRef: string;
  version: string;
  latestVersion: string;
  vulnerabilitiesCount: number;
  hasChildren: boolean;
  hasNextSibling: boolean;
  isDependency: boolean;
  isHighlighted: boolean;
  count: number;
  originalComponent: SbomComponentModel;
}

export type AkTreeNodeProps = {
  key: string;
  label: string;
  dataObject: TreeNodeDataObject;
  children: AkTreeNodeProps[];
};

/** `?tab=complete` selects the unfiltered SBOM (tree); no param means insights. */
export type SbomScanDetailsView = 'complete' | 'insights';

export interface SbomScanDetailsSignature {
  Args: {
    sbomProject: SbomProjectModel;
    sbomFile: SbomFileModel;
    sbomScanSummary: SbomScanSummaryModel | null;
    queryParams: SbomScanDetailParam;
    /** Live `tab` param; `queryParams` is a snapshot that misses Back/Forward. */
    tab?: string | null;
  };
}

export default class SbomScanDetailsComponent extends Component<SbomScanDetailsSignature> {
  @service declare intl: IntlService;
  @service declare router: RouterService;

  @service('sbom-scan-details')
  declare sbomScanDetailsService: SbomScanDetailsService;

  @tracked openViewReportDrawer = false;
  @tracked expandedNodes: string[] = [];
  @tracked treeNodes: AkTreeNodeProps[] = [];
  @tracked activeTab: 'sbom' | 'aibom' = 'sbom';
  @tracked activeView: SbomScanDetailsView = 'insights';

  @tracked sbomViewType: 'tree' | 'list' = 'tree';

  constructor(owner: unknown, args: SbomScanDetailsSignature['Args']) {
    super(owner, args);

    const {
      view_type,
      component_query,
      is_dependency,
      component_type,
      component_limit,
      component_offset,
      is_ai_component,
      ai_artifact_class,
      ai_confidence,
      ordering,
      reachability,
      tab,
    } = args.queryParams;

    // Always set is_ai_component explicitly; outdated files stay pinned to SBOM since they have no tab bar.
    const resolvedIsAiComponent = this.isNotOutdated
      ? (is_ai_component ?? 'false')
      : 'false';

    this.activeTab = resolvedIsAiComponent === 'true' ? 'aibom' : 'sbom';
    this.activeView = this.viewForTab(tab);

    // Drop a stale `?tab=complete` that would linger without reachability.
    if (tab === 'complete' && !this.hasReachability) {
      runTask(this, () =>
        this.router.replaceWith(this.router.currentRouteName ?? '', {
          queryParams: { tab: null },
        })
      );
    }

    this.sbomViewType = this.isNotOutdated ? (view_type ?? 'tree') : 'list';

    // Insights, AI-BOM and outdated files always use the list.
    const resolvedViewType =
      this.isInsightsView ||
      resolvedIsAiComponent === 'true' ||
      this.args.sbomFile.isOutdated
        ? 'list'
        : this.sbomViewType;

    this.sbomScanDetailsService.onlyReachable = this.isInsightsView;

    this.sbomScanDetailsService
      .setQueryData({
        sbomFile: this.args.sbomFile,
        view_type: resolvedViewType,
        component_query: component_query,
        dependency_type: is_dependency,
        component_type: Number(component_type),
        is_ai_component: resolvedIsAiComponent,
        ai_artifact_class,
        ai_confidence,
        ordering,
        reachability,
      })
      .setLimitOffset({
        limit: Number(component_limit),
        offset: Number(component_offset),
      })
      .reload();
  }

  get classes() {
    return {
      akLinkBtn: styles['ak-link-btn'],
    };
  }

  get switchViewJustifyContent() {
    return this.showSearch ? 'space-between' : 'flex-end';
  }

  get packageName() {
    return this.args.sbomProject.project.get('packageName');
  }

  get scanStatusText() {
    if (this.args.sbomFile.status === SbomScanStatus.FAILED) {
      return {
        title: this.intl.t('sbomModule.sbomScanStatusError.title'),
        description: this.intl.t('sbomModule.sbomScanStatusError.description'),
      };
    }

    return {
      title: this.intl.t('sbomModule.sbomScanStatusProgress.title'),
      description: this.intl.t('sbomModule.sbomScanStatusProgress.description'),
    };
  }

  get scanStatusCompleted() {
    return this.args.sbomFile.status === SbomScanStatus.COMPLETED;
  }

  get scanStatusFailed() {
    return this.args.sbomFile.status === SbomScanStatus.FAILED;
  }

  get isTreeExpanded() {
    return this.expandedNodes.length > 0;
  }

  get isNotOutdated() {
    return !this.args.sbomFile.isOutdated;
  }

  get isInsightsView() {
    return this.activeView === 'insights';
  }

  viewForTab(tab?: string | null): SbomScanDetailsView {
    return this.hasReachability && tab !== 'complete' ? 'insights' : 'complete';
  }

  /** The scan has a reachability record, whatever the org toggle says now. */
  get hasReachabilityScan() {
    const status = this.args.sbomFile.reachabilityStatus;

    return status !== null && status !== undefined;
  }

  /** False without a scan record or after a skipped run. */
  get hasReachability() {
    return (
      this.hasReachabilityScan &&
      this.args.sbomFile.reachabilityStatus !== ReachabilityScanStatus.SKIPPED
    );
  }

  get reachabilityCompleted() {
    return (
      this.hasReachability &&
      this.args.sbomFile.reachabilityStatus === ReachabilityScanStatus.COMPLETED
    );
  }

  get showSearch() {
    return (
      (!this.isInsightsView || !this.isInsightsEmpty) && this.showSearchBase
    );
  }

  private get showSearchBase() {
    return this.isInsightsView || !this.isTreeView;
  }

  get isInsightsEmpty() {
    const svc = this.sbomScanDetailsService;

    return (
      this.isInsightsView &&
      (!this.reachabilityCompleted ||
        (!svc.isFetchingSbomComponentList && svc.isEmptyAndNoFilterApplied))
    );
  }

  get showToolbar() {
    return this.isNotOutdated && (this.showSearch || this.showViewToggle);
  }

  get showViewToggle() {
    return !this.isInsightsView;
  }

  get totalComponentCount() {
    return this.args.sbomScanSummary?.componentCount ?? 0;
  }

  get isTreeView() {
    return (
      this.showViewToggle && this.sbomScanDetailsService.viewType !== 'list'
    );
  }

  private viewTypeFor(tab: SbomScanDetailsView) {
    return tab === 'insights' ? 'list' : this.sbomViewType;
  }

  private applyView(tab: SbomScanDetailsView) {
    this.activeView = tab;

    if (this.activeTab !== 'sbom') {
      return;
    }

    this.sbomScanDetailsService.onlyReachable = tab === 'insights';

    void this.sbomScanDetailsService
      .setQueryData({
        view_type: this.viewTypeFor(tab),
        component_query: '',
        component_type: -1,
        dependency_type: null,
        reachability: null,
      })
      .setLimitOffset({ offset: 0 })
      .reload();
  }

  @action
  updateExpandedNodes(nodes: string[]) {
    this.expandedNodes = nodes;
  }

  @action
  updateTreeNodes(nodes: AkTreeNodeProps[]) {
    this.treeNodes = nodes;
  }

  @action
  handleViewReportDrawerOpen() {
    this.openViewReportDrawer = true;
  }

  @action
  handleViewReportDrawerClose() {
    this.openViewReportDrawer = false;
  }

  @action
  selectViewTab(id: string | number) {
    const tab: SbomScanDetailsView =
      id === 'insights' ? 'insights' : 'complete';

    if (tab === this.activeView) {
      return;
    }

    this.applyView(tab);

    this.router.transitionTo({
      queryParams: {
        tab: tab === 'complete' ? 'complete' : null,
        view_type: this.viewTypeFor(tab),
        component_query: '',
        component_type: -1,
        is_dependency: null,
        reachability: null,
        component_offset: 0,
      },
    });
  }

  @action
  viewCompleteAnalysis() {
    this.selectViewTab('complete');
  }

  @action
  syncTabFromUrl() {
    const tab = this.viewForTab(this.args.tab);

    if (tab !== this.activeView) {
      this.applyView(tab);
    }
  }

  @action
  handleTreeViewClick() {
    this.sbomViewType = 'tree';

    const queryParams = {
      view_type: 'tree' as const,
      component_type: -1,
      is_dependency: null,
      is_ai_component: 'false',
      component_query: '',
    };

    this.router.transitionTo({ queryParams });
    this.sbomScanDetailsService.setQueryData({ ...queryParams }).reload();
  }

  @action
  selectTab(tab: 'sbom' | 'aibom') {
    this.activeTab = tab;
    const is_ai_component = tab === 'aibom' ? 'true' : 'false';
    const view_type =
      tab === 'aibom' ? 'list' : this.viewTypeFor(this.activeView);

    this.sbomScanDetailsService.onlyReachable =
      tab === 'sbom' && this.isInsightsView;

    const queryParams = {
      is_ai_component,
      component_query: '',
      ai_artifact_class: null,
      ai_confidence: null,
      component_type: -1,
      is_dependency: null,
      reachability: null,
      ordering: null,
      component_offset: 0,
      view_type: view_type as 'list' | 'tree',
    };

    this.router.transitionTo({ queryParams });
    this.sbomScanDetailsService
      .setQueryData({
        is_ai_component: queryParams.is_ai_component,
        component_query: queryParams.component_query,
        ai_artifact_class: queryParams.ai_artifact_class,
        ai_confidence: queryParams.ai_confidence,
        component_type: queryParams.component_type,
        dependency_type: queryParams.is_dependency,
        reachability: queryParams.reachability,
        ordering: queryParams.ordering,
        view_type: queryParams.view_type,
      })
      .setLimitOffset({ offset: 0 })
      .reload();
  }

  @action
  handleListViewClick() {
    this.sbomViewType = 'list';
    const queryParams = { view_type: 'list' as const };

    this.router.transitionTo({ queryParams });
    this.sbomScanDetailsService.setQueryData(queryParams).reload();
  }

  @action
  collapseAll() {
    this.expandedNodes = [];

    this.treeNodes = this.treeNodes.map((node) => ({
      ...node,
      children: [],
    }));
  }

  @action
  handleSearchInput(event: Event) {
    const query = (event.target as HTMLInputElement).value;

    debounceTask(this, 'setSearchQuery', query, 500);
  }

  @action
  setSearchQuery(query: string) {
    this.router.transitionTo({
      queryParams: {
        component_query: query,
        component_offset: 0,
      },
    });

    this.sbomScanDetailsService
      .setQueryData({ component_query: query })
      .setLimitOffset({ offset: 0 })
      .reload();
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ScanDetails': typeof SbomScanDetailsComponent;
  }
}
