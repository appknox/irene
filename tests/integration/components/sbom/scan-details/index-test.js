import {
  render,
  click,
  fillIn,
  find,
  findAll,
  settled,
} from '@ember/test-helpers';
import Service from '@ember/service';
import dayjs from 'dayjs';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { SbomScanStatus, ReachabilityScanStatus } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  aiBomComponentList: '[data-test-sbomScanDetails-aiBomComponentList]',
  aibomTab: '[data-test-sbomScanDetails-aibomTab]',
  completeTab: '[data-test-sbomScanDetails-completeTab]',
  completeTabDataTestAkTabBadge:
    '[data-test-sbomScanDetails-completeTab] [data-test-ak-tab-badge]',
  componentListContainer: '[data-test-sbomScanDetails-componentList-container]',
  componentSearchInput: '[data-test-sbomScanDetails-componentSearchInput]',
  componentTree: '[data-test-component-tree]',
  container: '[data-test-sbomScanDetails-container]',
  fileScanSummaryContainer: '[data-test-fileScanSummary-container]',
  filterHeaderIconReachability:
    '[data-test-sbom-scanDetails-filterHeader-icon="reachability"]',
  insightsTab: '[data-test-sbomScanDetails-insightsTab]',
  overviewContainer: '[data-test-sbomScanDetails-overview-container]',
  overviewTitle: '[data-test-sbomScanDetails-overview-title]',
  pastSbomAnalysesLink: '[data-test-sbomScanDetails-pastSbomAnalyses-link]',
  sbomComponentEmptySvg: '[data-test-sbomComponent-emptySvg]',
  sbomComponentEmptyTextTitle: '[data-test-sbomComponent-emptyTextTitle]',
  sbomComponentRow: '[data-test-sbomComponent-row]',
  sbomComponentNoReachabilityFindingsSvg:
    '[data-test-sbomComponent-noReachabilityFindingsSvg]',
  sbomComponentInsightsEmptyTitle:
    '[data-test-sbomComponent-insightsEmptyTitle]',
  sbomComponentInsightsEmptyViewComplete:
    '[data-test-sbomComponent-insightsEmptyViewComplete]',
  sbomComponentPurl: '[data-test-sbomComponent-purl]',
  sbomReportDrawerDrawer: '[data-test-sbomReportDrawer-drawer]',
  sbomScanStatus: '[data-test-sbom-scanStatus]',
  sbomSummaryHeaderCollapsibleContent:
    '[data-test-sbomSummaryHeader-collapsibleContent]',
  sbomSummaryHeaderCollapsibleToggleBtn:
    '[data-test-sbomSummaryHeader-collapsibleToggleBtn]',
  sbomTab: '[data-test-sbomScanDetails-sbomTab]',
  scanStatusDescription: '[data-test-sbomScanDetails-scanStatusDescription]',
  scanStatusFailedSvg: '[data-test-sbomScanDetails-scanStatusFailedSvg]',
  scanStatusInProgressSvg:
    '[data-test-sbomScanDetails-scanStatusInProgressSvg]',
  scanStatusTitle: '[data-test-sbomScanDetails-scanStatusTitle]',
  switchHeader: '[data-test-sbomScanDetails-switch-header]',
  switchListViewButton: '[data-test-sbomScanDetails-switch-listViewButton]',
  switchTreeViewButton: '[data-test-sbomScanDetails-switch-treeViewButton]',
  tabs: '[data-test-sbomScanDetails-tabs]',
  viewReportBtn: '[data-test-sbomScanDetails-viewReport-btn]',
  viewSubtitle: '[data-test-sbomScanDetails-viewSubtitle]',
  viewTitle: '[data-test-sbomScanDetails-viewTitle]',
};

const clickTab = (selector) => click(find(selector).firstElementChild);

class RouterStub extends Service {
  currentRouteName = 'authenticated.dashboard.sbom.scan-details';

  transitionTo(routeNameOrQueryParams) {
    this.currentRouteName = routeNameOrQueryParams;
  }
}

module('Integration | Component | sbom/scan-details', function (hooks) {
  setupRenderingTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(async function () {
    this.owner.lookup('service:organization').selected = {
      features: { reachability: true },
    };
    this.owner.unregister('service:router');
    this.owner.register('service:router', RouterStub);

    const store = this.owner.lookup('service:store');

    const file = this.server.create('file', 1);
    const project = this.server.create('project', 1, { last_file: file });
    const sbomScanSummary = this.server.create('sbom-scan-summary', 1);

    this.server.createList('sbom-component', 10);

    const sbomProject = this.server.create('sbom-project', 1, {
      project: project.id,
    });

    const sbomFile = this.server.create('sbom-file', 1, {
      file: file.id,
      sb_project: sbomProject.id,
    });

    sbomProject.latest_sb_file = sbomFile.id;

    const sbomProjectNormalized = store.normalize(
      'sbom-project',
      sbomProject.toJSON()
    );
    const sbomFileNormalized = store.normalize('sbom-file', sbomFile.toJSON());

    const sbomScanSummaryNormalized = store.normalize(
      'sbom-scan-summary',
      sbomScanSummary.toJSON()
    );

    this.setProperties({
      sbomProject: store.push(sbomProjectNormalized),
      sbomFile: store.push(sbomFileNormalized),
      sbomScanSummary: store.push(sbomScanSummaryNormalized),
      queryParams: {
        component_limit: 10,
        component_offset: 0,
        component_query: '',
        view_type: 'tree',
        component_type: -1,
        is_dependency: null,
      },
    });

    // Server mock
    this.server.get('/v3/projects/:id', (schema, req) => {
      return schema.projects.find(`${req.params.id}`)?.toJSON();
    });

    this.server.get('/v3/files/:id', (schema, req) => {
      return schema.files.find(`${req.params.id}`)?.toJSON();
    });
  });

  test.each(
    'it renders sbom scan details',
    [
      SbomScanStatus.PENDING,
      SbomScanStatus.IN_PROGRESS,
      SbomScanStatus.COMPLETED,
      SbomScanStatus.FAILED,
    ],
    async function (assert, status) {
      this.sbomFile.status = status;

      this.server.get('/v2/sb_files/:id/sb_file_components', (schema) => {
        const results = schema.sbomComponents.all().models;

        return {
          count: results.length,
          next: null,
          previous: null,
          results: results,
        };
      });

      await render(hbs`
        <Sbom::ScanDetails
          @sbomProject={{this.sbomProject}}
          @sbomFile={{this.sbomFile}}
          @sbomScanSummary={{this.sbomScanSummary}}
          @queryParams={{this.queryParams}}
        />
      `);

      // assert.dom(selectors.componentSearchInput).hasNoValue();

      assert.dom(selectors.container).exists();

      assert
        .dom(selectors.pastSbomAnalysesLink)
        .exists()
        .hasText(t('sbomModule.pastSbomAnalyses'));

      if (status === SbomScanStatus.COMPLETED) {
        assert
          .dom(selectors.viewReportBtn)
          .exists()
          .containsText(t('sbomModule.viewReport'));
      } else {
        assert.dom(selectors.viewReportBtn).doesNotExist();
      }

      // By default the content is collapsed"
      assert
        .dom(selectors.sbomSummaryHeaderCollapsibleToggleBtn)
        .isNotDisabled();

      assert.dom(selectors.sbomSummaryHeaderCollapsibleContent).doesNotExist();

      assert.dom(selectors.fileScanSummaryContainer).doesNotExist();

      if (status === SbomScanStatus.COMPLETED) {
        assert.dom(selectors.componentTree).exists();

        // a current file has a tab bar naming the section, so no heading
        assert.dom(selectors.sbomTab).exists();
        assert.dom(selectors.overviewTitle).doesNotExist();
      } else {
        if (status === SbomScanStatus.FAILED) {
          assert.dom(selectors.scanStatusFailedSvg).exists();

          assert
            .dom(selectors.scanStatusTitle)
            .hasText(t('sbomModule.sbomScanStatusError.title'));

          assert
            .dom(selectors.scanStatusDescription)
            .hasText(t('sbomModule.sbomScanStatusError.description'));
        }

        if (
          status === SbomScanStatus.PENDING ||
          status === SbomScanStatus.IN_PROGRESS
        ) {
          assert.dom(selectors.scanStatusInProgressSvg).exists();

          assert
            .dom(selectors.scanStatusTitle)
            .hasText(t('sbomModule.sbomScanStatusProgress.title'));

          assert
            .dom(selectors.scanStatusDescription)
            .hasText(t('sbomModule.sbomScanStatusProgress.description'));
        }
      }

      assert.dom(selectors.sbomReportDrawerDrawer).doesNotExist();
    }
  );

  test.each(
    'it shows the reachability scan stage chip only when the scan has a reachability record, whatever the org toggle',
    [true, false],
    async function (assert, enabled) {
      this.owner.lookup('service:organization').selected = {
        features: { reachability: false },
      };

      this.sbomFile.status = SbomScanStatus.IN_PROGRESS;

      this.sbomFile.reachabilityStatus = enabled
        ? ReachabilityScanStatus.COMPLETED
        : null;

      await render(hbs`
        <Sbom::ScanDetails
          @sbomProject={{this.sbomProject}}
          @sbomFile={{this.sbomFile}}
          @sbomScanSummary={{this.sbomScanSummary}}
          @queryParams={{this.queryParams}}
        />
      `);

      assert
        .dom('[data-test-sbomScanDetails-scanStageChip]')
        .exists({ count: enabled ? 3 : 2 });
    }
  );

  test('it toggles file and scan summary on header toggle collapse button click', async function (assert) {
    this.server.get('/v2/sb_files/:id/sb_file_components', (schema) => {
      const results = schema.sbomComponents.all().models;

      return {
        count: results.length,
        next: null,
        previous: null,
        results: results,
      };
    });

    this.sbomFile.status = SbomScanStatus.COMPLETED;

    await render(hbs`
    <Sbom::ScanDetails
      @sbomProject={{this.sbomProject}}
      @sbomFile={{this.sbomFile}}
      @sbomScanSummary={{this.sbomScanSummary}}
      @queryParams={{this.queryParams}}
    />
  `);

    assert.dom(selectors.fileScanSummaryContainer).doesNotExist();

    assert.dom(selectors.sbomSummaryHeaderCollapsibleToggleBtn).isNotDisabled();

    assert.dom(selectors.sbomSummaryHeaderCollapsibleContent).doesNotExist();

    // Show file and scan summary
    await click(selectors.sbomSummaryHeaderCollapsibleToggleBtn);

    assert.dom(selectors.sbomSummaryHeaderCollapsibleContent).exists();

    assert.dom(selectors.fileScanSummaryContainer).exists();

    // File summary tests
    const fileSummaryDetailsList = [
      {
        label: t('status'),
        isComponent: true,
        assertValue: () => assert.dom(selectors.sbomScanStatus).hasAnyText(),
      },
      {
        label: t('sbomModule.generatedDate'),
        value: dayjs(this.sbomFile.completedAt).format('MMM DD, YYYY'),
      },
      {
        label: t('version'),
        value: this.sbomFile.get('file').get('version'),
      },
      {
        label: t('sbomModule.versionCode'),
        value: this.sbomFile.get('file').get('versionCode'),
      },
      {
        label: t('file'),
        value: this.sbomFile.get('file').get('id'),
        link: true,
      },
    ];

    for (const fileSummary of fileSummaryDetailsList) {
      assert
        .dom(
          `[data-test-sbomScanDetails-fileSummaryGroup="${fileSummary.label}"]`
        )
        .exists();

      assert
        .dom(
          `[data-test-sbomScanDetails-fileSummaryGroup="${fileSummary.label}"] [data-test-sbomScanDetails-fileSummaryGroup-label]`
        )
        .exists()
        .hasText(fileSummary.label);

      if (fileSummary.isComponent && fileSummary.assertValue) {
        fileSummary.assertValue();
      } else if (fileSummary.link) {
        assert
          .dom(
            `[data-test-sbomScanDetails-fileSummaryGroup="${fileSummary.label}"] [data-test-sbomScanDetails-fileSummaryGroup-link]`
          )
          .exists()
          .hasText(fileSummary.value);
      } else {
        assert
          .dom(
            `[data-test-sbomScanDetails-fileSummaryGroup="${fileSummary.label}"] [data-test-sbomScanDetails-fileSummaryGroup-value]`
          )
          .exists()
          .hasText(fileSummary.value);
      }
    }

    // Collapse file and scan summary
    await click(selectors.sbomSummaryHeaderCollapsibleToggleBtn);

    assert.dom(selectors.fileScanSummaryContainer).doesNotExist();
  });

  test('it launches download report drawer on download report button click', async function (assert) {
    this.sbomFile.status = SbomScanStatus.COMPLETED;

    this.server.get('/v2/sb_files/:id/sb_file_components', (schema) => {
      const results = schema.sbomComponents.all().models;

      return {
        count: results.length,
        next: null,
        previous: null,
        results: results,
      };
    });

    await render(hbs`
      <Sbom::ScanDetails
        @sbomProject={{this.sbomProject}}
        @sbomFile={{this.sbomFile}}
        @sbomScanSummary={{this.sbomScanSummary}}
        @queryParams={{this.queryParams}}
      />
    `);

    assert.dom(selectors.sbomReportDrawerDrawer).doesNotExist();

    await click(selectors.viewReportBtn);

    assert.dom(selectors.sbomReportDrawerDrawer).exists();
  });

  test('it fetches an outdated file in list mode, not tree mode', async function (assert) {
    this.sbomFile.status = SbomScanStatus.COMPLETED;
    this.sbomFile.isOutdated = true;

    let componentsQuery = null;

    this.server.get(
      '/v2/sb_files/:id/sb_file_components',
      (schema, request) => {
        componentsQuery = request.queryParams;

        const results = schema.sbomComponents.all().models;

        return { count: results.length, next: null, previous: null, results };
      }
    );

    // queryParams still carries the controller's view_type: 'tree' default
    await render(hbs`
      <Sbom::ScanDetails
        @sbomProject={{this.sbomProject}}
        @sbomFile={{this.sbomFile}}
        @sbomScanSummary={{this.sbomScanSummary}}
        @queryParams={{this.queryParams}}
      />
    `);

    // the tree is gated on isNotOutdated, so an outdated file always renders
    // the flat list...
    assert.dom(selectors.componentListContainer).exists();
    assert.dom(selectors.componentTree).doesNotExist();

    // ...so the fetch has to match it. type=1 is the tree-mode marker, and
    // tree mode drops every list filter server-side.
    assert.strictEqual(
      componentsQuery.type,
      undefined,
      'no tree-mode marker in the request'
    );
  });

  test('it pins an outdated file to the SBOM tab when the url asks for AI BoM', async function (assert) {
    this.sbomFile.status = SbomScanStatus.COMPLETED;
    this.sbomFile.isOutdated = true;

    this.server.get('/v2/sb_files/:id/sb_file_components', (schema) => {
      const results = schema.sbomComponents.all().models;

      return { count: results.length, next: null, previous: null, results };
    });

    this.server.get('/v2/sb_files/:id/sb_file_components/ai_summary', () => ({
      total: 0,
      by_type: {},
      aibom_supported: true,
    }));

    // a bookmarked/shared link straight to the AI BoM tab
    this.set('queryParams', { ...this.queryParams, is_ai_component: 'true' });

    await render(hbs`
      <Sbom::ScanDetails
        @sbomProject={{this.sbomProject}}
        @sbomFile={{this.sbomFile}}
        @sbomScanSummary={{this.sbomScanSummary}}
        @queryParams={{this.queryParams}}
      />
    `);

    // an outdated scan renders no tab bar at all...
    assert.dom(selectors.sbomTab).doesNotExist();
    assert.dom(selectors.aibomTab).doesNotExist();

    // ...so the AI BoM list must not render either -- there would be no way
    // back to the SBOM tab without hand-editing the URL.
    assert.dom(selectors.aiBomComponentList).doesNotExist();

    // the SBOM tab's own content is unaffected by the pin -- an outdated
    // scan still shows its overview and component list, only the view-switch
    // header is withheld.
    assert.dom(selectors.overviewContainer).exists();
    assert.dom(selectors.componentListContainer).exists();

    // with no tab bar to label the section, the overview gets a heading
    assert.dom(selectors.overviewTitle).exists().hasText(t('overview'));
    assert.dom(selectors.switchHeader).doesNotExist();
  });

  test('it still opens the AI BoM tab from the url for a current file', async function (assert) {
    this.sbomFile.status = SbomScanStatus.COMPLETED;
    this.sbomFile.isOutdated = false;

    this.server.get('/v2/sb_files/:id/sb_file_components', (schema) => {
      const results = schema.sbomComponents.all().models;

      return { count: results.length, next: null, previous: null, results };
    });

    this.server.get('/v2/sb_files/:id/sb_file_components/ai_summary', () => ({
      total: 0,
      by_type: {},
      aibom_supported: true,
    }));

    this.set('queryParams', { ...this.queryParams, is_ai_component: 'true' });

    await render(hbs`
      <Sbom::ScanDetails
        @sbomProject={{this.sbomProject}}
        @sbomFile={{this.sbomFile}}
        @sbomScanSummary={{this.sbomScanSummary}}
        @queryParams={{this.queryParams}}
      />
    `);

    assert.dom(selectors.aibomTab).exists();

    assert.dom(selectors.aiBomComponentList).exists();
  });

  test('it resets AI BoM-only and SBOM-only filters when switching tabs', async function (assert) {
    this.sbomFile.status = SbomScanStatus.COMPLETED;

    this.server.get('/v2/sb_files/:id/sb_file_components', (schema) => {
      const results = schema.sbomComponents.all().models;

      return {
        count: results.length,
        next: null,
        previous: null,
        results: results,
      };
    });

    this.server.get('/v2/sb_files/:id/sb_file_components/ai_summary', () => ({
      total: 0,
      by_type: {},
      aibom_supported: true,
    }));

    await render(hbs`
      <Sbom::ScanDetails
        @sbomProject={{this.sbomProject}}
        @sbomFile={{this.sbomFile}}
        @sbomScanSummary={{this.sbomScanSummary}}
        @queryParams={{this.queryParams}}
      />
    `);

    const sbomService = this.owner.lookup('service:sbom-scan-details');

    // Simulates a filter having been applied on the AI BoM tab -- these
    // properties only ever mean anything for AI components, and must not
    // leak into the SBOM tab's request (plain SBOM components don't have
    // an ai_artifact_class/ai_confidence, so any non-null value here would
    // silently zero out every SBOM tab result).
    await clickTab(selectors.aibomTab);
    sbomService.setQueryData({
      ai_artifact_class: 'model',
      ai_confidence: 'high',
    });

    await clickTab(selectors.sbomTab);

    assert.strictEqual(sbomService.selectedAiArtifactClass, null);
    assert.strictEqual(sbomService.selectedAiConfidence, null);

    // Simulates a filter having been applied on the SBOM tab -- these only
    // ever mean anything for plain SBOM components, and must not leak into
    // the AI BoM tab's request the same way.
    sbomService.setQueryData({ component_type: 1, dependency_type: 'true' });

    await clickTab(selectors.aibomTab);

    assert.strictEqual(sbomService.selectedComponentType, -1);
    assert.strictEqual(sbomService.selectedDependencyType, null);
  });

  module('reachability tabs', function (nestedHooks) {
    const TEMPLATE = hbs`
      <Sbom::ScanDetails
        @sbomProject={{this.sbomProject}}
        @sbomFile={{this.sbomFile}}
        @sbomScanSummary={{this.sbomScanSummary}}
        @queryParams={{this.queryParams}}
        @tab={{this.tab}}
      />
    `;

    nestedHooks.beforeEach(function () {
      const transitions = [];
      const requests = [];

      this.transitions = transitions;
      this.requests = requests;

      const replacements = [];

      this.replacements = replacements;

      const router = this.owner.lookup('service:router');

      router.transitionTo = (arg) => {
        transitions.push(arg?.queryParams);
      };

      router.replaceWith = (...args) => {
        replacements.push(args.at(-1)?.queryParams);
      };

      this.sbomFile.status = SbomScanStatus.COMPLETED;
      this.sbomFile.reachabilityStatus = ReachabilityScanStatus.COMPLETED;

      this.server.get('/v2/sb_files/:id/sb_file_components', (schema, req) => {
        requests.push(req.queryParams);

        const results = schema.sbomComponents.all().models;

        return { count: results.length, next: null, previous: null, results };
      });
    });

    const headerTexts = () =>
      findAll('[data-test-sbomComponent-thead] th').map((th) =>
        th.textContent.trim()
      );

    test('it lands on Reachability insights, the first tab, by default', async function (assert) {
      await render(TEMPLATE);

      assert.dom(selectors.tabs).exists();

      const insightsTab = find(selectors.insightsTab);
      const completeTab = find(selectors.completeTab);

      assert.strictEqual(
        insightsTab.compareDocumentPosition(completeTab) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        Node.DOCUMENT_POSITION_FOLLOWING,
        'insights is the first tab'
      );

      assert.strictEqual(this.requests[0].has_reachability, 'true');
      assert.dom(selectors.viewTitle).doesNotExist();

      assert
        .dom(selectors.componentSearchInput)
        .exists('search shows on insights when there are findings');

      assert.dom(selectors.switchTreeViewButton).doesNotExist();
    });

    test('it opens Complete analysis from ?tab=complete with the component count', async function (assert) {
      this.queryParams = {
        ...this.queryParams,
        view_type: 'list',
        tab: 'complete',
      };

      await render(TEMPLATE);

      assert.dom(selectors.tabs).exists();

      assert
        .dom(selectors.completeTab)
        .containsText(t('sbomModule.reachabilityInsights.completeTab'));

      assert
        .dom(selectors.completeTabDataTestAkTabBadge)
        .hasText(String(this.sbomScanSummary.componentCount));

      assert
        .dom(selectors.insightsTab)
        .hasText(t('sbomModule.reachabilityInsights.tab'));

      assert.dom(selectors.viewTitle).doesNotExist();
      assert.dom(selectors.viewSubtitle).doesNotExist();

      assert.strictEqual(this.requests[0].has_reachability, undefined);

      // Complete tab keeps the type column and the tree/list toggle.
      assert.deepEqual(headerTexts(), [
        t('sbomModule.componentName'),
        t('sbomModule.componentType'),
        t('dependencyType'),
        t('status'),
        t('sbomModule.reachability.title'),
      ]);

      assert.dom(selectors.switchTreeViewButton).exists();
    });

    test('it opens Reachability insights from the tab deep link', async function (assert) {
      this.queryParams = { ...this.queryParams, tab: 'insights' };

      await render(TEMPLATE);

      assert.dom(selectors.viewTitle).doesNotExist();
      assert.dom(selectors.viewSubtitle).doesNotExist();

      assert.strictEqual(this.requests[0].has_reachability, 'true');

      assert.deepEqual(headerTexts(), [
        t('sbomModule.componentName'),
        t('status'),
        t('sbomModule.reachability.title'),
        t('dependencyType'),
      ]);

      assert.dom(selectors.filterHeaderIconReachability).doesNotExist();

      assert.dom(selectors.switchTreeViewButton).doesNotExist();

      const component = this.server.db.sbomComponents[0];

      assert
        .dom(selectors.sbomComponentPurl)
        .exists()
        .hasText(`${component.bom_ref}@${component.version}`);
    });

    test('it switches tabs and resets the list query', async function (assert) {
      this.queryParams = { ...this.queryParams, view_type: 'list' };

      await render(TEMPLATE);

      await clickTab(selectors.completeTab);

      const toComplete = this.transitions.at(-1);

      assert.strictEqual(toComplete.tab, 'complete');
      assert.strictEqual(toComplete.view_type, 'list', 'restores list mode');
      assert.strictEqual(toComplete.component_offset, 0);
      assert.strictEqual(this.requests.at(-1).has_reachability, undefined);

      await clickTab(selectors.insightsTab);

      const toInsights = this.transitions.at(-1);

      assert.strictEqual(toInsights.tab, null, 'insights is the default');
      assert.strictEqual(toInsights.view_type, 'list');
      assert.strictEqual(this.requests.at(-1).has_reachability, 'true');
    });

    test('it echoes the search term when nothing matches', async function (assert) {
      // search is hidden on an empty insights tab, so search on Complete
      this.queryParams = {
        ...this.queryParams,
        tab: 'complete',
        view_type: 'list',
      };

      this.server.get('/v2/sb_files/:id/sb_file_components', () => ({
        count: 0,
        next: null,
        previous: null,
        results: [],
      }));

      await render(TEMPLATE);

      await fillIn(selectors.componentSearchInput, 'zzz');

      assert
        .dom(selectors.sbomComponentEmptyTextTitle)
        .hasText(t('sbomModule.noComponentsMatch', { query: 'zzz' }));

      assert.dom(selectors.sbomComponentEmptySvg).exists();
    });

    test('it hides the search and toolbar on an empty insights tab', async function (assert) {
      this.server.get('/v2/sb_files/:id/sb_file_components', () => ({
        count: 0,
        next: null,
        previous: null,
        results: [],
      }));

      this.queryParams = { ...this.queryParams, tab: 'insights' };

      await render(TEMPLATE);

      assert.dom(selectors.componentSearchInput).doesNotExist();

      assert.dom(selectors.switchHeader).doesNotExist();
    });

    test('it keeps the search on insights when a query matches nothing', async function (assert) {
      this.queryParams = { ...this.queryParams, tab: 'insights' };

      await render(TEMPLATE);

      this.server.get('/v2/sb_files/:id/sb_file_components', () => ({
        count: 0,
        next: null,
        previous: null,
        results: [],
      }));

      await fillIn(selectors.componentSearchInput, 'zzz');

      assert.dom(selectors.componentSearchInput).exists().hasValue('zzz');
    });

    test('View complete analysis on the empty insights list opens the Complete tab', async function (assert) {
      this.server.get('/v2/sb_files/:id/sb_file_components', (schema, req) => {
        this.requests.push(req.queryParams);

        return { count: 0, next: null, previous: null, results: [] };
      });

      this.queryParams = { ...this.queryParams, tab: 'insights' };

      await render(TEMPLATE);

      await click(selectors.sbomComponentInsightsEmptyViewComplete);

      assert.strictEqual(this.transitions.at(-1).tab, 'complete');
      assert.strictEqual(this.requests.at(-1).has_reachability, undefined);
    });

    test.each(
      'it lands on insights with the run state and a link to Complete until the run completes',
      [
        ['PENDING', 'inProgressTitle'],
        ['IN_PROGRESS', 'inProgressTitle'],
        ['FAILED', 'failedTitle'],
        ['TIMED_OUT', 'failedTitle'],
      ],
      async function (assert, [status, title]) {
        this.sbomFile.reachabilityStatus = ReachabilityScanStatus[status];

        await render(TEMPLATE);

        // The API returns components here: none may show for an unfinished run.
        assert.dom(selectors.sbomComponentRow).doesNotExist();
        assert.dom(selectors.componentSearchInput).doesNotExist();

        assert
          .dom(selectors.sbomComponentNoReachabilityFindingsSvg)
          .doesNotExist();

        assert.dom(selectors.sbomComponentEmptySvg).exists();

        assert
          .dom(selectors.sbomComponentInsightsEmptyTitle)
          .hasText(t(`sbomModule.reachabilityInsights.${title}`));

        await click(selectors.sbomComponentInsightsEmptyViewComplete);

        assert.strictEqual(this.transitions.at(-1).tab, 'complete');
        assert.dom(selectors.switchTreeViewButton).exists();
      }
    );

    test('insights asks for reachable components first, Complete keeps the default order', async function (assert) {
      this.queryParams = { ...this.queryParams, view_type: 'list' };

      await render(TEMPLATE);

      assert.strictEqual(
        this.requests.at(-1).ordering,
        'reachability_rank,-vulnerabilities_count'
      );

      await clickTab(selectors.completeTab);

      assert.strictEqual(this.requests.at(-1).ordering, undefined);
    });

    test('it hides the tabs when reachability did not run', async function (assert) {
      this.sbomFile.reachabilityStatus = null;
      this.queryParams = { ...this.queryParams, tab: 'complete' };

      await render(TEMPLATE);

      assert.dom(selectors.tabs).doesNotExist();
      assert.dom(selectors.viewTitle).doesNotExist();
      assert.strictEqual(this.requests[0].has_reachability, undefined);

      // The stale `complete` tab is dropped from the URL.
      assert.deepEqual(this.replacements, [{ tab: null }]);
    });

    test('it follows the tab query param when it changes after render', async function (assert) {
      this.queryParams = { ...this.queryParams, view_type: 'list' };
      this.tab = null;

      await render(TEMPLATE);

      assert.strictEqual(this.requests.at(-1).has_reachability, 'true');

      // e.g. browser Forward to `?tab=complete`.
      this.set('tab', 'complete');
      await settled();

      assert.strictEqual(this.requests.at(-1).has_reachability, undefined);
      assert.strictEqual(this.transitions.length, 0, 'the URL is not pushed');

      // e.g. browser Back to the bare URL.
      this.set('tab', null);
      await settled();

      assert.strictEqual(this.requests.at(-1).has_reachability, 'true');
    });

    test('search sits left of the toolbar and hides in the complete tree view', async function (assert) {
      this.queryParams = {
        ...this.queryParams,
        view_type: 'tree',
        tab: 'complete',
      };

      await render(TEMPLATE);

      assert
        .dom(selectors.componentSearchInput)
        .doesNotExist('no search in tree view');

      assert.dom(selectors.switchTreeViewButton).exists();

      await click(selectors.switchListViewButton);

      const search = find(selectors.componentSearchInput);
      const toggle = find(selectors.switchListViewButton);

      assert.dom(search).exists('search shows in list view');

      assert.strictEqual(
        search.compareDocumentPosition(toggle) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        Node.DOCUMENT_POSITION_FOLLOWING,
        'search is left of the view toggle'
      );
    });

    const stubAiSummary = (context) =>
      context.server.get(
        '/v2/sb_files/:id/sb_file_components/ai_summary',
        () => ({
          total: 0,
          by_type: {},
          aibom_supported: true,
        })
      );

    test('returning from AI BoM restores the reachability-only insights list', async function (assert) {
      stubAiSummary(this);

      await render(TEMPLATE);

      await clickTab(selectors.aibomTab);

      assert.strictEqual(this.requests.at(-1).has_reachability, undefined);

      await clickTab(selectors.sbomTab);

      const back = this.requests.at(-1);

      assert.strictEqual(
        back.has_reachability,
        'true',
        'insights stays reachability-only, not the whole SBOM'
      );
      assert.strictEqual(back.type, undefined);
      assert.strictEqual(this.transitions.at(-1).view_type, 'list');
    });

    test('returning from AI BoM restores the complete tab as it was left', async function (assert) {
      stubAiSummary(this);
      this.queryParams = {
        ...this.queryParams,
        view_type: 'tree',
        tab: 'complete',
      };
      this.tab = 'complete';

      await render(TEMPLATE);

      await clickTab(selectors.aibomTab);
      await clickTab(selectors.sbomTab);

      const back = this.requests.at(-1);

      assert.strictEqual(back.has_reachability, undefined);
      assert.strictEqual(back.type, '1', 'complete keeps its tree view');
      assert.strictEqual(this.transitions.at(-1).view_type, 'tree');
    });

    test('a reachability filter does not survive a trip to AI BoM', async function (assert) {
      stubAiSummary(this);

      await render(TEMPLATE);

      const service = this.owner.lookup('service:sbom-scan-details');

      service.setQueryData({ reachability: 'CONFIRMED_EXPOSURE' });

      await clickTab(selectors.aibomTab);

      assert.strictEqual(service.selectedReachability, null);
      assert.strictEqual(this.requests.at(-1).reachability, undefined);
    });

    test('switching tabs clears the search field', async function (assert) {
      this.queryParams = { ...this.queryParams, view_type: 'list' };

      await render(TEMPLATE);

      await fillIn(selectors.componentSearchInput, 'jack');

      assert.dom(selectors.componentSearchInput).hasValue('jack');

      await clickTab(selectors.completeTab);

      assert.dom(selectors.componentSearchInput).hasValue('');
      assert.strictEqual(this.requests.at(-1).q, undefined);
    });
  });
});
