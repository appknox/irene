import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupBrowserFakes } from 'ember-browser-services/test-support';
import { render, click, fillIn, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';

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
    // app_name is not on the API payload yet, so the fallback is the live path.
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

    assert.dom(SELECTORS.table).containsText('Bypassed');
    assert.dom(SELECTORS.row).containsText('3');
  });

  test('it shows an empty state when no scans exist', async function (assert) {
    serveScans(this, []);

    await render(TEMPLATE);

    assert
      .dom(SELECTORS.emptyState)
      .containsText(t('offensiveSecurity.noTargetsYet'));
  });

  // ─── Risk pill ─────────────────────────────────────────────────────────────

  test('a completed scan shows the risk rating badge', async function (assert) {
    serveScans(this, [
      buildScan(this, { status: SCAN_STATUS.COMPLETED, risk_rating: 'HIGH' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.riskBadge).containsText('High');
  });

  test('a critical risk rating reads as Critical', async function (assert) {
    serveScans(this, [
      buildScan(this, {
        status: SCAN_STATUS.COMPLETED,
        risk_rating: 'CRITICAL',
      }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.riskBadge).containsText('Critical');
  });

  test('a low risk rating reads as Low', async function (assert) {
    serveScans(this, [
      buildScan(this, { status: SCAN_STATUS.COMPLETED, risk_rating: 'LOW' }),
    ]);

    await render(TEMPLATE);

    assert.dom(SELECTORS.riskBadge).containsText('Low');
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

    assert.dom(SELECTORS.riskBadge).containsText('No Rating');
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
    // Rows come highest target ID first, so ids 4..1 read Low to Critical
    assert.dom(riskBadges[0]).containsText('Low');
    assert.dom(riskBadges[1]).containsText('Medium');
    assert.dom(riskBadges[2]).containsText('High');
    assert.dom(riskBadges[3]).containsText('Critical');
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
    assert.dom(riskBadges[0]).containsText('No Rating');
    assert.dom(riskBadges[1]).containsText('No Rating');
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

    // Filter by low
    await click(SELECTORS.resilienceFilterIcon);
    await click(SELECTORS.resilienceOption('low'));

    assert.strictEqual(findAll(SELECTORS.row).length, 1);
    assert.dom(SELECTORS.row).containsText('Low App');

    // Clear filter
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

    // Defaults to highest target ID first.
    assert.dom(findAll(SELECTORS.row)[0]).containsText('Newer App');

    // First click switches to Run on, newest first.
    await click(SELECTORS.sortToggle);
    assert.dom(findAll(SELECTORS.row)[0]).containsText('Newer App');

    // Second click reverses it.
    await click(SELECTORS.sortToggle);
    assert.dom(findAll(SELECTORS.row)[0]).containsText('Older App');
  });

  test('the Run on sort orders by date across months, not by the DD-MM-YYYY label', async function (assert) {
    // As strings "30-10-2026" > "10-11-2026", so a label sort gets this wrong.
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
      results: [buildScan(this, { id: 1, status: 3 })],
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
  });

  test('it renders the scan type column badge matching assessment_type', async function (assert) {
    serveScans(this, [
      buildScan(this, { id: 1, assessment_type: 'comprehensive' }),
      buildScan(this, { id: 2, assessment_type: 'resilience' }),
    ]);

    await render(TEMPLATE);

    const badges = findAll(SELECTORS.scanType);
    assert.strictEqual(badges.length, 2);
    // Highest target ID first: the resilience scan (id 2) leads
    assert.dom(badges[0]).hasText('Resilience Only');
    assert
      .dom(badges[0])
      .hasAttribute(
        'data-test-offensiveSecurity-attackRuns-scanType',
        'resilience'
      );
    assert.dom(badges[1]).hasText('Comprehensive');
    assert
      .dom(badges[1])
      .hasAttribute(
        'data-test-offensiveSecurity-attackRuns-scanType',
        'comprehensive'
      );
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
    assert.dom(badges[0]).hasText('Comprehensive');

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
      .dom(SELECTORS.noMatches)
      .containsText(t('offensiveSecurity.noMatchingTargets'))
      .doesNotContainText(t('offensiveSecurity.noTargetsYet'));
  });
});
