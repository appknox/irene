import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupBrowserFakes } from 'ember-browser-services/test-support';
import { render, click, fillIn, find, findAll } from '@ember/test-helpers';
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
  riskBadge: '[data-test-offensiveSecurity-attackRuns-riskBadge]',
  resilienceEmpty: '[data-test-offensiveSecurity-attackRuns-resilienceEmpty]',
  emptyState: '[data-test-offensiveSecurity-attackRuns-emptyState]',
  noMatches: '[data-test-offensiveSecurity-attackRuns-noMatches]',
  sortToggle: '[data-test-offensiveSecurity-attackRuns-dateHeader-sortToggle]',
  platformFilterIcon:
    '[data-test-offensiveSecurity-attackRuns-platformHeader-icon]',
  platformOption: (value) =>
    `[data-test-offensiveSecurity-attackRuns-platformHeader-option='${value}']`,
  resilienceFilterIcon:
    '[data-test-offensiveSecurity-attackRuns-resilienceHeader-icon]',
  resilienceOption: (value) =>
    `[data-test-offensiveSecurity-attackRuns-resilienceHeader-option='${value}']`,
  resilienceClearFilter:
    '[data-test-offensiveSecurity-attackRuns-resilienceHeader-clearFilter]',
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
      scan_resilience: 'all',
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

  test('the defenses bypassed column renders protections_bypassed count', async function (assert) {
    serveScans(this, [buildScan(this, { protections_bypassed: 3 })]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.table).containsText(t('offensiveSecurity.bypassed'));
    assert.dom(SELECTORS.row).containsText('3');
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

  // ─── Risk pill ─────────────────────────────────────────────────────────────

  test('a completed scan shows the risk rating badge', async function (assert) {
    serveScans(this, [
      buildScan(this, { status: SCAN_STATUS.COMPLETED, risk_rating: 'HIGH' }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.riskBadge)
      .containsText(t('offensiveSecurity.riskLevel.high'));
  });

  test('a critical risk rating reads as Critical', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        status: SCAN_STATUS.COMPLETED,
        risk_rating: 'CRITICAL',
      }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.riskBadge)
      .containsText(t('offensiveSecurity.riskLevel.critical'));
  });

  test('a low risk rating reads as Low', async function (assert) {
    serveScans(this, [
      buildScan(this, { status: SCAN_STATUS.COMPLETED, risk_rating: 'LOW' }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.riskBadge)
      .containsText(t('offensiveSecurity.riskLevel.low'));
  });

  test('a running scan shows no risk pill', async function (assert) {
    serveScans(this, [
      buildScan(this, { status: SCAN_STATUS.RUNNING, risk_rating: '' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.riskBadge).doesNotExist();
    assert.dom(SELECTORS.resilienceEmpty).exists();
    assert.dom('[data-test-offensiveSecurity-statusChip-running]').exists();
  });

  test('a completed scan with empty risk rating shows No Rating', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        status: SCAN_STATUS.COMPLETED,
        risk_rating: '',
        resilience_band: '',
        overall_resilience: null,
      }),
    ]);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.riskBadge)
      .containsText(t('offensiveSecurity.riskLevel.not_assessed'));
  });

  test('scans without risk_rating derive risk rating from resilience_band', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, risk_rating: '', resilience_band: 'weak' }),
      buildScan(this, { id: 2, risk_rating: '', resilience_band: 'moderate' }),
      buildScan(this, { id: 3, risk_rating: '', resilience_band: 'strong' }),
      buildScan(this, {
        id: 4,
        risk_rating: '',
        resilience_band: 'very_strong',
      }),
    ]);

    await render(TEMPLATE);

    const riskBadges = findAll(SELECTORS.riskBadge);
    assert.strictEqual(riskBadges.length, 4);
    assert
      .dom(riskBadges[0])
      .containsText(t('offensiveSecurity.riskLevel.low'));
    assert
      .dom(riskBadges[1])
      .containsText(t('offensiveSecurity.riskLevel.medium'));
    assert
      .dom(riskBadges[2])
      .containsText(t('offensiveSecurity.riskLevel.high'));
    assert
      .dom(riskBadges[3])
      .containsText(t('offensiveSecurity.riskLevel.critical'));
  });

  test('a failed or completed scan with empty risk rating shows No Rating', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        id: 1,
        status: SCAN_STATUS.FAILED,
        risk_rating: '',
        resilience_band: '',
        overall_resilience: null,
      }),
      buildScan(this, {
        id: 2,
        status: SCAN_STATUS.COMPLETED,
        risk_rating: '',
        resilience_band: '',
        overall_resilience: null,
      }),
    ]);

    await render(TEMPLATE);

    const riskBadges = findAll(SELECTORS.riskBadge);
    assert.strictEqual(riskBadges.length, 2);
    assert
      .dom(riskBadges[0])
      .containsText(t('offensiveSecurity.riskLevel.not_assessed'));
    assert
      .dom(riskBadges[1])
      .containsText(t('offensiveSecurity.riskLevel.not_assessed'));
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

  test('the risk header filter narrows by risk level', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        id: 1,
        app_name: 'Weak App',
        risk_rating: 'CRITICAL',
        overall_resilience: 20,
      }),
      buildScan(this, {
        id: 2,
        app_name: 'Strong App',
        risk_rating: 'LOW',
        overall_resilience: 91,
      }),
    ]);

    await render(TEMPLATE);

    assert.strictEqual(findAll(SELECTORS.row).length, 2);

    await click(SELECTORS.resilienceFilterIcon);
    await click(SELECTORS.resilienceOption('low'));

    assert.strictEqual(findAll(SELECTORS.row).length, 1);
    assert.dom(SELECTORS.row).containsText('Strong App');
  });

  test('selecting a risk filter calls the API with risk_rating parameter and without resilience parameter', async function (assert) {
    let capturedParams = null;
    this.server.get('/v2/offsec/scans', (schema, request) => {
      capturedParams = request.queryParams;

      return {
        count: 1,
        next: null,
        previous: null,
        results: [buildScan(this)],
      };
    });
    this.server.get('/submissions', () => []);

    await render(TEMPLATE);

    await click(SELECTORS.resilienceFilterIcon);
    await click(SELECTORS.resilienceOption('high'));

    assert.strictEqual(capturedParams.risk_rating, 'HIGH');
    assert.strictEqual(capturedParams.resilience, undefined);
  });

  test('a filter matching nothing keeps the table and shows the no-matches state', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, app_name: 'High App', risk_rating: 'HIGH' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.table).exists();

    await click(SELECTORS.resilienceFilterIcon);
    await click(SELECTORS.resilienceOption('critical'));

    assert.dom(SELECTORS.table).exists();
    assert.dom(SELECTORS.emptyState).doesNotExist();
    assert.dom(SELECTORS.noMatches).exists();
    assert.strictEqual(findAll(SELECTORS.row).length, 0);
  });

  test('clicking clear filter restores all scans', async function (assert) {
    const scans = [
      buildScan(this, { id: 1, app_name: 'Low App', risk_rating: 'LOW' }),
      buildScan(this, { id: 2, app_name: 'High App', risk_rating: 'HIGH' }),
    ];

    this.server.get('/v2/offsec/scans', (schema, request) => {
      const risk = request.queryParams.risk_rating;
      const results = risk
        ? scans.filter((s) => s.risk_rating === risk)
        : scans;

      return { count: results.length, next: null, previous: null, results };
    });
    this.server.get('/submissions', () => []);

    await render(TEMPLATE);

    assert.strictEqual(findAll(SELECTORS.row).length, 2);

    await click(SELECTORS.resilienceFilterIcon);
    await click(SELECTORS.resilienceOption('low'));

    assert.strictEqual(findAll(SELECTORS.row).length, 1);
    assert.dom(SELECTORS.row).containsText('Low App');

    await click(SELECTORS.resilienceFilterIcon);
    await click(SELECTORS.resilienceClearFilter);

    assert.strictEqual(findAll(SELECTORS.row).length, 2);
    assert.dom(SELECTORS.noMatches).doesNotExist();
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

  test('it renders the scan type column badge matching assessment_type', async function (assert) {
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
