import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupBrowserFakes } from 'ember-browser-services/test-support';
import {
  render,
  click,
  fillIn,
  find,
  findAll,
  triggerEvent,
} from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import { Response } from 'miragejs';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

// ─── Stubs ───────────────────────────────────────────────────────────────────

class NotificationsStub extends Service {
  errorMsg = null;

  error(msg) {
    this.errorMsg = msg;
  }

  success() {
    // Mock success notification for tests
  }
}

class RouterStub extends Service {
  lastRoute = null;
  lastModels = [];

  // The component pushes filter/search/sort state into the URL. The test binds
  // this back onto `this.queryParams` so the round trip actually re-renders.
  onQueryParamsChange = null;

  transitionTo(routeOrOptions, ...models) {
    if (
      typeof routeOrOptions === 'object' &&
      routeOrOptions !== null &&
      routeOrOptions.queryParams
    ) {
      this.onQueryParamsChange?.(routeOrOptions.queryParams);

      return;
    }

    this.lastRoute = routeOrOptions;
    this.lastModels = models;
  }

  // Ak* components consult the router service while rendering; without these the
  // stub throws before the assertion runs.
  hasRoute() {
    return true;
  }

  urlFor() {
    return '';
  }

  isActive() {
    return false;
  }
}

// ─── Selectors ───────────────────────────────────────────────────────────────

const SELECTORS = {
  table: '[data-test-offensiveSecurity-attackRuns-table]',
  row: '[data-test-offensiveSecurity-attackRuns-row]',
  // AkTextField splats ...attributes onto the <Input> itself.
  search: 'input[data-test-offensiveSecurity-attackRuns-search]',
  targetCell: '[data-test-offensiveSecurity-attackRuns-targetCell]',
  targetIcon: '[data-test-offensiveSecurity-attackRuns-targetIcon]',
  targetIconImg:
    '[data-test-offensiveSecurity-attackRuns-targetIcon] [data-test-appLogo-img]',
  outcome: '[data-test-offensiveSecurity-attackRuns-outcome]',
  outcomeEmpty: '[data-test-offensiveSecurity-attackRuns-outcome-empty]',
  outcomeBusinessRisks:
    '[data-test-offensiveSecurity-attackRuns-outcome-businessRisks]',
  outcomeBusinessRisksOf: (value) =>
    `[data-test-offensiveSecurity-attackRuns-outcome-businessRisks='${value}']`,
  outcomeBusinessRisksCount:
    '[data-test-offensiveSecurity-attackRuns-outcome-businessRisks] [data-test-offensiveSecurity-outcomeChip-count]',
  outcomeBusinessRisksIcon:
    '[data-test-offensiveSecurity-attackRuns-outcome-businessRisks] [data-test-offensiveSecurity-outcomeChip-icon]',
  outcomeResilienceOf: (value) =>
    `[data-test-offensiveSecurity-attackRuns-outcome-resilience='${value}']`,
  outcomeResilienceCount:
    '[data-test-offensiveSecurity-attackRuns-outcome-resilience] [data-test-offensiveSecurity-outcomeChip-count]',
  outcomeResilienceIcon:
    '[data-test-offensiveSecurity-attackRuns-outcome-resilience] [data-test-offensiveSecurity-outcomeChip-icon]',
  outcomeChipTone: (tone) =>
    `[data-test-offensiveSecurity-outcomeChip='${tone}']`,
  outcomeLegend: '[data-test-offensiveSecurity-outcomeLegend]',
  outcomeHeaderLabel:
    '[data-test-offensiveSecurity-attackRuns-outcomeHeader-label]',
  outcomeHeaderTooltip:
    '[data-test-offensiveSecurity-attackRuns-outcomeHeader-tooltip]',
  outcomeHeaderTooltipIcon:
    '[data-test-offensiveSecurity-attackRuns-outcomeHeader-tooltipIcon]',
  columnHeader: '[data-test-offensiveSecurity-attackRuns-columnHeader]',
  emptyState: '[data-test-offensiveSecurity-attackRuns-emptyState]',
  noMatches: '[data-test-offensiveSecurity-attackRuns-noMatches]',
  sortToggle: '[data-test-offensiveSecurity-attackRuns-dateHeader-sortToggle]',
  platformFilterIcon:
    '[data-test-offensiveSecurity-attackRuns-platformHeader-icon]',
  platformOption: (value) =>
    `[data-test-offensiveSecurity-attackRuns-platformHeader-option='${value}']`,
  totalRuns: '[data-test-offensiveSecurity-attackRuns-totalRuns]',
  runningCount: '[data-test-offensiveSecurity-attackRuns-runningCount]',
  completedCount: '[data-test-offensiveSecurity-attackRuns-completedCount]',
  failedCount: '[data-test-offensiveSecurity-attackRuns-failedCount]',
  scanType: '[data-test-offensiveSecurity-attackRuns-scanType]',
  scanTypeOf: (value) =>
    `[data-test-offensiveSecurity-attackRuns-scanType='${value}']`,
  packageCell: '[data-test-offensiveSecurity-attackRuns-packageCell]',
  statusFilterIcon:
    '[data-test-offensiveSecurity-attackRuns-statusHeader-icon]',
  statusOption: (value) =>
    `[data-test-offensiveSecurity-attackRuns-statusHeader-option='${value}']`,
  metricCard: (key) =>
    `[data-test-offensiveSecurity-attackRuns-metricCard='${key}']`,
  metricLabel: '[data-test-offensiveSecurity-attackRuns-metricLabel]',
  metricSubtext: '[data-test-offensiveSecurity-attackRuns-metricSubtext]',
  title: '[data-test-offensiveSecurity-attackRuns-title]',
  subtitle: '[data-test-offensiveSecurity-attackRuns-subtitle]',
  emptyStateTitle: '[data-test-offensiveSecurity-attackRuns-emptyStateTitle]',
  emptyStateSubtitle:
    '[data-test-offensiveSecurity-attackRuns-emptyStateSubtitle]',
  noMatchesText: '[data-test-offensiveSecurity-attackRuns-noMatchesText]',
  scanTypeFilterIcon:
    '[data-test-offensiveSecurity-attackRuns-scanTypeHeader-icon]',
  scanTypeOption: (value) =>
    `[data-test-offensiveSecurity-attackRuns-scanTypeHeader-option='${value}']`,
  scanTypeClearFilter:
    '[data-test-offensiveSecurity-attackRuns-scanTypeHeader-clearFilter]',
};

const TEMPLATE = hbs`<OffensiveSecurity::AttackRuns
  @queryParams={{this.queryParams}}
/>`;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function serveScans(test, scans) {
  test.server.get('/v2/offsec/scans', () => ({
    count: scans.length,
    next: null,
    previous: null,
    results: scans,
  }));
  test.server.get('/submissions', () => []);
}

function captureScanQueries(test, scans) {
  const queries = [];

  test.server.get('/v2/offsec/scans', (schema, request) => {
    queries.push(request.queryParams);

    return { count: scans.length, next: null, previous: null, results: scans };
  });
  test.server.get('/submissions', () => []);

  return queries;
}

function buildScan(test, overrides = {}) {
  return test.server
    .create('offsec-scan', {
      package_name: 'com.example.app',
      app_name: 'Example App',
      version: '1.0.0',
      platform: 'android',
      status: SCAN_STATUS.COMPLETED,
      status_reason: '',
      risk_rating: 'HIGH',
      overall_resilience: 40,
      resilience_band: 'weak',
      protections_detected: 5,
      protections_bypassed: 3,
      findings_assessed: 5,
      findings_unassessed: 0,
      completed_at: '2026-08-01T10:00:00Z',
      created_at: '2026-08-01T09:00:00Z',
      updated_at: '2026-08-01T10:00:00Z',
      ...overrides,
    })
    .toJSON();
}

module('Integration | Component | offensive-security/attack-runs', (hooks) => {
  setupRenderingTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks, 'en');
  setupBrowserFakes(hooks, { window: true });

  hooks.beforeEach(function () {
    this.owner.register('service:notifications', NotificationsStub);
    // Ember pre-registers the real router service; it must be removed or the
    // component keeps resolving it and transitionTo throws.
    this.owner.unregister('service:router');
    this.owner.register('service:router', RouterStub);

    this.set('queryParams', {
      scan_limit: 25,
      scan_offset: 0,
      scan_query: '',
      scan_platform: 'all',
      scan_sort: 'desc',
    });

    this.owner.lookup('service:router').onQueryParamsChange = (queryParams) => {
      this.set('queryParams', { ...queryParams });
    };
  });

  // ─── Rendering ─────────────────────────────────────────────────────────────

  test('it lists the scans returned by the API', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, app_name: 'Alpha App' }),
      buildScan(this, { id: 2, app_name: 'Beta App' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.table).exists();
    assert.strictEqual(findAll(SELECTORS.row).length, 2);
  });

  test('the target ID column shows target_id from the API payload and falls back to id', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, target_id: 79 }),
      buildScan(this, { id: 2 }),
    ]);

    await render(TEMPLATE);

    const rows = findAll(SELECTORS.row);
    assert.dom(rows[0]).includesText('79');
    assert.dom(rows[1]).includesText('2');
  });

  test('the target column shows the friendly app name', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        app_name: 'Consumer Banking App',
        package_name: 'com.cb.app',
      }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.targetCell).hasText('Consumer Banking App');
  });

  test('the target column shows the app icon when the API sends icon_url', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        app_name: 'Best Buy',
        icon_url: 'https://cdn.example.com/icons/bestbuy.png',
      }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.targetIconImg)
      .hasAttribute('src', 'https://cdn.example.com/icons/bestbuy.png');
    assert.dom(SELECTORS.targetCell).hasText('Best Buy');
  });

  test('the target column shows only the name when icon_url is missing', async function (assert) {
    serveScans(this, [
      buildScan(this, { app_name: 'Best Buy', icon_url: null }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.targetIcon).doesNotExist();
    assert.dom(SELECTORS.targetCell).hasText('Best Buy');
  });

  test('the target column falls back to the package name', async function (assert) {
    serveScans(this, [
      buildScan(this, { app_name: '', package_name: 'com.example.app' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.targetCell).hasText('com.example.app');
  });

  test('the version column renders the build version', async function (assert) {
    serveScans(this, [buildScan(this, { version: '4.12.0' })]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.row).containsText('4.12.0');
  });

  test('it shows an empty state when no scans exist', async function (assert) {
    serveScans(this, []);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.emptyStateTitle)
      .hasText(t('offensiveSecurity.noTargetsYet'));
    assert
      .dom(SELECTORS.emptyStateSubtitle)
      .hasText(t('offensiveSecurity.noTargetsYetSubtitle'));
    assert.dom(SELECTORS.table).doesNotExist();
    assert.dom(SELECTORS.outcomeLegend).doesNotExist();
  });

  test('it shows the page title and subtitle', async function (assert) {
    serveScans(this, []);

    await render(TEMPLATE);

    assert.dom(SELECTORS.title).hasText(t('offensiveSecurity.allTargets'));
    assert
      .dom(SELECTORS.subtitle)
      .hasText(t('offensiveSecurity.allTargetsSubtitle'));
  });

  test('the target column shows the package name under a different app name', async function (assert) {
    serveScans(this, [
      buildScan(this, { app_name: 'Example App', package_name: 'com.ex.app' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.packageCell).hasText('com.ex.app');
  });

  test('the target column hides the package name when it is the displayed name', async function (assert) {
    serveScans(this, [
      buildScan(this, { app_name: '', package_name: 'com.ex.app' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.targetCell).hasText('com.ex.app');
    assert.dom(SELECTORS.packageCell).doesNotExist();
  });

  test('it shows the load error when the scans request fails', async function (assert) {
    this.server.get('/v2/offsec/scans', () => new Response(500));
    this.server.get('/submissions', () => []);

    await render(TEMPLATE);

    assert.strictEqual(
      this.owner.lookup('service:notifications').errorMsg,
      'The backend responded with an error'
    );
  });

  // ─── Outcome ───────────────────────────────────────────────────────────────

  test('the plain column headers no longer include Risk or Bypassed', async function (assert) {
    serveScans(this, [buildScan(this)]);

    await render(TEMPLATE);

    assert.deepEqual(
      findAll(SELECTORS.columnHeader).map((el) => el.textContent.trim()),
      [
        t('targetID'),
        t('offensiveSecurity.application'),
        t('version'),
        t('offensiveSecurity.runOn'),
      ]
    );
  });

  test('the outcome key opens from the info icon beside the Outcome header', async function (assert) {
    serveScans(this, [buildScan(this)]);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.outcomeHeaderLabel)
      .hasText(t('offensiveSecurity.runOutcome.title'));
    assert.dom(SELECTORS.outcomeHeaderTooltipIcon).exists();
    assert.dom(SELECTORS.outcomeLegend).doesNotExist();

    await triggerEvent(SELECTORS.outcomeHeaderTooltip, 'mouseenter');

    assert.dom(SELECTORS.outcomeLegend).exists();
  });

  test('an exploited comprehensive run shows the red target and red shield with their counts', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        assessment_type: 'comprehensive',
        business_risks_total: 3,
        business_risks_exploited: 2,
        protections_detected: 5,
        protections_bypassed: 3,
        findings_assessed: 5,
      }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(
        `${SELECTORS.outcomeBusinessRisksOf('exploited')}${SELECTORS.outcomeChipTone('bad')}`
      )
      .exists();
    assert
      .dom(SELECTORS.outcomeBusinessRisksIcon)
      .hasAttribute('icon', /target$/);
    assert.dom(SELECTORS.outcomeBusinessRisksOf('exploited')).hasAttribute(
      'title',
      t('offensiveSecurity.runOutcome.labelWithCount', {
        label: t('offensiveSecurity.runOutcome.appExploited'),
        count: 2,
      })
    );
    assert.dom(SELECTORS.outcomeBusinessRisksCount).hasText('2');

    assert
      .dom(
        `${SELECTORS.outcomeResilienceOf('breached')}${SELECTORS.outcomeChipTone('bad')}`
      )
      .exists();
    assert.dom(SELECTORS.outcomeResilienceIcon).hasAttribute('icon', /shield$/);
    assert.dom(SELECTORS.outcomeResilienceOf('breached')).hasAttribute(
      'title',
      t('offensiveSecurity.runOutcome.labelWithCount', {
        label: t('offensiveSecurity.runOutcome.resilience.breached'),
        count: 3,
      })
    );
    assert.dom(SELECTORS.outcomeResilienceCount).hasText('3');
    assert.dom(SELECTORS.outcomeEmpty).doesNotExist();
  });

  test('a comprehensive run nothing got through shows the green target and green shield without counts', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        assessment_type: 'comprehensive',
        business_risks_total: 3,
        business_risks_exploited: 0,
        protections_detected: 4,
        protections_bypassed: 0,
        findings_assessed: 4,
      }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(
        `${SELECTORS.outcomeBusinessRisksOf('notExploited')}${SELECTORS.outcomeChipTone('ok')}`
      )
      .exists();
    assert
      .dom(SELECTORS.outcomeBusinessRisksIcon)
      .hasAttribute('icon', /target$/);
    assert
      .dom(SELECTORS.outcomeBusinessRisksOf('notExploited'))
      .hasAttribute('title', t('offensiveSecurity.runOutcome.notExploited'));
    assert.dom(SELECTORS.outcomeBusinessRisksCount).doesNotExist();

    assert
      .dom(
        `${SELECTORS.outcomeResilienceOf('held')}${SELECTORS.outcomeChipTone('ok')}`
      )
      .exists();
    assert.dom(SELECTORS.outcomeResilienceIcon).hasAttribute('icon', /shield$/);
    assert
      .dom(SELECTORS.outcomeResilienceOf('held'))
      .hasAttribute('title', t('offensiveSecurity.runOutcome.resilience.held'));
    assert.dom(SELECTORS.outcomeResilienceCount).doesNotExist();
  });

  test('a resilience-only run shows no business-risk chip', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        assessment_type: 'resilience',
        business_risks_total: 0,
        business_risks_exploited: 0,
        protections_bypassed: 1,
      }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.outcomeBusinessRisks).doesNotExist();
    assert.dom(SELECTORS.outcomeResilienceOf('breached')).exists();
    assert.dom(SELECTORS.outcomeResilienceCount).hasText('1');
  });

  test('a comprehensive run whose goals are missing shows no business-risk chip', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        assessment_type: 'comprehensive',
        business_risks_total: 0,
        business_risks_exploited: 0,
      }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.outcomeBusinessRisks).doesNotExist();
    assert.dom(SELECTORS.outcomeResilienceOf('breached')).exists();
  });

  test('protections found but never attacked show the grey outlined shield', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        assessment_type: 'resilience',
        protections_detected: 3,
        protections_bypassed: 0,
        findings_assessed: 0,
        findings_unassessed: 3,
      }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(
        `${SELECTORS.outcomeResilienceOf('untested')}${SELECTORS.outcomeChipTone('neutral')}`
      )
      .exists();
    assert
      .dom(SELECTORS.outcomeResilienceIcon)
      .hasAttribute('icon', /shield-outline$/);
    assert
      .dom(SELECTORS.outcomeResilienceOf('untested'))
      .hasAttribute(
        'title',
        t('offensiveSecurity.runOutcome.resilience.untested')
      );
    assert.dom(SELECTORS.outcomeResilienceCount).doesNotExist();
  });

  test('a completed run with nothing detected or assessed shows a dash', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        assessment_type: 'resilience',
        protections_detected: 0,
        protections_bypassed: 0,
        findings_assessed: 0,
        findings_unassessed: 0,
      }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.outcome).doesNotExist();
    assert.dom(SELECTORS.outcomeEmpty).hasText('—');
  });

  test('a run that has not completed shows a dash instead of an outcome', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        id: 1,
        assessment_type: 'comprehensive',
        status: SCAN_STATUS.RUNNING,
        business_risks_total: 3,
        business_risks_exploited: 1,
      }),
      buildScan(this, {
        id: 2,
        assessment_type: 'comprehensive',
        status: SCAN_STATUS.FAILED,
        business_risks_total: 3,
        business_risks_exploited: 1,
      }),
    ]);

    await render(TEMPLATE);

    const empties = findAll(SELECTORS.outcomeEmpty);

    assert.strictEqual(empties.length, 2);
    empties.forEach((el) => assert.dom(el).hasText('—'));
    assert.dom(SELECTORS.outcome).doesNotExist();
  });

  // ─── Filtering ─────────────────────────────────────────────────────────────

  test('searching narrows the rows by target name', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, app_name: 'Alpha App' }),
      buildScan(this, { id: 2, app_name: 'Beta App' }),
    ]);

    await render(TEMPLATE);
    await fillIn(SELECTORS.search, 'alpha');

    assert.strictEqual(findAll(SELECTORS.row).length, 1);
    assert.dom(SELECTORS.row).containsText('Alpha App');
  });

  test('a search matching nothing shows the no-matches state', async function (assert) {
    serveScans(this, [buildScan(this, { app_name: 'Alpha App' })]);

    await render(TEMPLATE);
    await fillIn(SELECTORS.search, 'nothing-matches-this');

    assert.dom(SELECTORS.noMatches).exists();
    assert.strictEqual(findAll(SELECTORS.row).length, 0);
  });

  test('the platform header filter narrows to one platform', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, app_name: 'Droid App', platform: 'android' }),
      buildScan(this, { id: 2, app_name: 'Fruit App', platform: 'ios' }),
    ]);

    await render(TEMPLATE);

    assert.strictEqual(findAll(SELECTORS.row).length, 2);

    await click(SELECTORS.platformFilterIcon);
    await click(SELECTORS.platformOption('ios'));

    assert.strictEqual(findAll(SELECTORS.row).length, 1);
    assert.dom(SELECTORS.row).containsText('Fruit App');
  });

  test('a filter matching nothing keeps the table and shows the no-matches state', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, app_name: 'Droid App', platform: 'android' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.table).exists();

    await click(SELECTORS.platformFilterIcon);
    await click(SELECTORS.platformOption('ios'));

    assert.dom(SELECTORS.table).exists();
    assert.dom(SELECTORS.emptyState).doesNotExist();
    assert.dom(SELECTORS.noMatches).exists();
    assert.strictEqual(findAll(SELECTORS.row).length, 0);
  });

  // ─── Sorting ───────────────────────────────────────────────────────────────

  test('the Run on sort starts newest first and reverses on the next click', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        id: 1,
        app_name: 'Older App',
        created_at: '2026-07-01T09:00:00Z',
        completed_at: '2026-07-01T10:00:00Z',
      }),
      buildScan(this, {
        id: 2,
        app_name: 'Newer App',
        created_at: '2026-08-01T09:00:00Z',
        completed_at: '2026-08-01T10:00:00Z',
      }),
    ]);

    await render(TEMPLATE);

    assert.dom(findAll(SELECTORS.row)[0]).containsText('Newer App');

    await click(SELECTORS.sortToggle);
    assert.dom(findAll(SELECTORS.row)[0]).containsText('Newer App');

    await click(SELECTORS.sortToggle);
    assert.dom(findAll(SELECTORS.row)[0]).containsText('Older App');
  });

  test('the Run on sort orders by date across months, not by the DD-MM-YYYY label', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        id: 1,
        app_name: 'October App',
        created_at: '2026-10-30T09:00:00Z',
      }),
      buildScan(this, {
        id: 2,
        app_name: 'November App',
        created_at: '2026-11-10T09:00:00Z',
      }),
    ]);

    await render(TEMPLATE);

    await click(SELECTORS.sortToggle);
    assert.dom(findAll(SELECTORS.row)[0]).containsText('November App');

    await click(SELECTORS.sortToggle);
    assert.dom(findAll(SELECTORS.row)[0]).containsText('October App');
  });

  // ─── Interaction ───────────────────────────────────────────────────────────

  test('highest target ID comes first by default, regardless of finish time', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        id: 1,
        app_name: 'Started first, failed late',
        status: SCAN_STATUS.FAILED,
        created_at: '2026-08-01T09:00:00Z',
        completed_at: '2026-08-01T12:00:00Z',
      }),
      buildScan(this, {
        id: 2,
        app_name: 'Started second',
        created_at: '2026-08-01T10:00:00Z',
        completed_at: '2026-08-01T10:30:00Z',
      }),
    ]);

    await render(TEMPLATE);

    const names = findAll(SELECTORS.targetCell).map((el) =>
      el.textContent.trim()
    );

    assert.deepEqual(names, ['Started second', 'Started first, failed late']);
  });

  test('clicking a row transitions to that scan', async function (assert) {
    serveScans(this, [buildScan(this, { id: 7 })]);

    await render(TEMPLATE);
    await click(SELECTORS.row);

    const router = this.owner.lookup('service:router');

    assert.strictEqual(
      router.lastRoute,
      'authenticated.offensive-security.scan'
    );

    assert.deepEqual(router.lastModels, ['7']);
  });

  test('it opens the scan for an assessment just begun once it appears in the list', async function (assert) {
    const startedAt = Date.parse('2026-08-01T10:00:00Z');

    serveScans(this, [
      buildScan(this, { id: 12, created_at: '2026-08-01T10:03:00Z' }),
      buildScan(this, { id: 11, created_at: '2026-08-01T10:01:00Z' }),
      buildScan(this, { id: 3, created_at: '2026-07-30T09:00:00Z' }),
    ]);

    const offsecNewAssessment = this.owner.lookup(
      'service:offsec-new-assessment'
    );

    offsecNewAssessment.assessmentStartedAt = startedAt;

    await render(TEMPLATE);

    const router = this.owner.lookup('service:router');

    assert.strictEqual(
      router.lastRoute,
      'authenticated.offensive-security.scan'
    );

    assert.deepEqual(router.lastModels, ['11']);
    assert.strictEqual(offsecNewAssessment.assessmentStartedAt, null);
  });

  test('it stays on the list while the begun assessment has not produced a scan yet', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 3, created_at: '2026-07-30T09:00:00Z' }),
    ]);

    const offsecNewAssessment = this.owner.lookup(
      'service:offsec-new-assessment'
    );

    offsecNewAssessment.assessmentStartedAt = Date.parse(
      '2026-08-01T10:00:00Z'
    );

    await render(TEMPLATE);

    const router = this.owner.lookup('service:router');

    assert.strictEqual(router.lastRoute, null);
    assert.strictEqual(findAll(SELECTORS.row).length, 1);
    assert.notStrictEqual(offsecNewAssessment.assessmentStartedAt, null);
  });

  test('it uses status_counts from the API for the summary metric cards', async function (assert) {
    this.server.get('/v2/offsec/scans', () => ({
      count: 9,
      next: null,
      previous: null,
      results: [buildScan(this, { id: 1, status: SCAN_STATUS.COMPLETED })],
      status_counts: {
        completed: 4,
        in_processing: 0,
        failed: 5,
      },
    }));
    this.server.get('/submissions', () => []);

    await render(TEMPLATE);

    assert.dom(SELECTORS.totalRuns).hasText('9');
    assert.dom(SELECTORS.runningCount).hasText('0');
    assert.dom(SELECTORS.completedCount).hasText('4');
    assert.dom(SELECTORS.failedCount).hasText('5');

    const failedCard = find(SELECTORS.metricCard('failed'));

    assert
      .dom(SELECTORS.metricLabel, failedCard)
      .hasText(t('offensiveSecurity.status.failed'));
    assert
      .dom(SELECTORS.metricSubtext, failedCard)
      .hasText(t('offensiveSecurity.withErrors'));
  });

  test('without status_counts the metric cards count the loaded runs', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, status: SCAN_STATUS.RUNNING }),
      buildScan(this, { id: 2, status: SCAN_STATUS.COMPLETED }),
      buildScan(this, { id: 3, status: SCAN_STATUS.COMPLETED }),
      buildScan(this, { id: 4, status: SCAN_STATUS.FAILED }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.totalRuns).hasText('4');
    assert.dom(SELECTORS.runningCount).hasText('1');
    assert.dom(SELECTORS.completedCount).hasText('2');
    assert.dom(SELECTORS.failedCount).hasText('1');
  });

  test('a running count sent as in_progress fills the running card', async function (assert) {
    this.server.get('/v2/offsec/scans', () => ({
      count: 3,
      next: null,
      previous: null,
      results: [buildScan(this, { id: 1 })],
      status_counts: { completed: 1, in_progress: 2, failed: 0 },
    }));
    this.server.get('/submissions', () => []);

    await render(TEMPLATE);

    assert.dom(SELECTORS.runningCount).hasText('2');
  });

  test('it renders the scan type column label matching assessment_type', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, assessment_type: 'comprehensive' }),
      buildScan(this, { id: 2, assessment_type: 'resilience' }),
    ]);

    await render(TEMPLATE);

    const badges = findAll(SELECTORS.scanType);
    assert.strictEqual(badges.length, 2);
    assert.strictEqual(badges[0], find(SELECTORS.scanTypeOf('resilience')));
    assert.dom(badges[0]).hasText(t('offensiveSecurity.resilienceOnly'));
    assert.strictEqual(badges[1], find(SELECTORS.scanTypeOf('comprehensive')));
    assert.dom(badges[1]).hasText(t('comprehensive'));
  });

  test('it filters runs by scan type header dropdown', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, assessment_type: 'comprehensive' }),
      buildScan(this, { id: 2, assessment_type: 'resilience' }),
    ]);

    await render(TEMPLATE);

    assert.strictEqual(findAll(SELECTORS.scanType).length, 2);

    await click(SELECTORS.scanTypeFilterIcon);
    await click(SELECTORS.scanTypeOption('comprehensive'));

    const badges = findAll(SELECTORS.scanType);
    assert.strictEqual(badges.length, 1);
    assert.dom(badges[0]).hasText(t('comprehensive'));

    await click(SELECTORS.scanTypeFilterIcon);
    await click(SELECTORS.scanTypeClearFilter);

    assert.strictEqual(findAll(SELECTORS.scanType).length, 2);
  });

  test('a scan type filter that hides every run shows the no-matches message', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, assessment_type: 'comprehensive' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.noMatches).doesNotExist();

    await click(SELECTORS.scanTypeFilterIcon);
    await click(SELECTORS.scanTypeOption('resilience'));

    assert.strictEqual(findAll(SELECTORS.row).length, 0);

    assert
      .dom(SELECTORS.noMatchesText)
      .hasText(t('offensiveSecurity.noMatchingTargets'));
    assert.dom(SELECTORS.emptyStateTitle).doesNotExist();
  });

  // ─── API query ─────────────────────────────────────────────────────────────

  test.each(
    'the status header filter asks the API for the matching statuses',
    [
      [
        'running',
        [SCAN_STATUS.NOT_STARTED, SCAN_STATUS.QUEUED, SCAN_STATUS.RUNNING].join(
          ','
        ),
      ],
      ['queued', String(SCAN_STATUS.QUEUED)],
      ['completed', String(SCAN_STATUS.COMPLETED)],
      ['failed', String(SCAN_STATUS.FAILED)],
      ['not_started', String(SCAN_STATUS.NOT_STARTED)],
    ],
    async function (assert, [option, statusParam]) {
      const queries = captureScanQueries(this, [buildScan(this)]);

      await render(TEMPLATE);

      assert.strictEqual(queries.at(-1).status, undefined);

      await click(SELECTORS.statusFilterIcon);
      await click(SELECTORS.statusOption(option));

      assert.strictEqual(queries.at(-1).status, statusParam);
      assert.strictEqual(queries.at(-1).offset, '0');
    }
  );

  test('the scan type header filter asks the API for that assessment type', async function (assert) {
    const queries = captureScanQueries(this, [buildScan(this)]);

    await render(TEMPLATE);

    assert.strictEqual(queries.at(-1).assessment_type, undefined);

    await click(SELECTORS.scanTypeFilterIcon);
    await click(SELECTORS.scanTypeOption('resilience'));

    assert.strictEqual(queries.at(-1).assessment_type, 'resilience');
  });

  test('searching asks the API for the typed text once typing pauses', async function (assert) {
    const queries = captureScanQueries(this, [
      buildScan(this, { app_name: 'Alpha App' }),
    ]);

    await render(TEMPLATE);

    assert.strictEqual(queries.at(-1).search, undefined);

    await fillIn(SELECTORS.search, 'alpha');

    assert.strictEqual(queries.at(-1).search, 'alpha');
    assert.strictEqual(this.queryParams.scan_query, 'alpha');
  });
});
