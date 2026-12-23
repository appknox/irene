import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  title: '[data-test-offensiveSecurity-summaryCard-title]',
  live: '[data-test-offensiveSecurity-summaryCard-live]',
  artifactsBtn: '[data-test-offensiveSecurity-summaryCard-artifactsBtn]',
  artifactsDrawer: '[data-test-offensiveSecurity-summaryCard-artifactsDrawer]',
  artifactsClose: '[data-test-offensiveSecurity-summaryCard-artifactsClose]',
  status: '[data-test-offensiveSecurity-summaryCard-status]',
  statusChip: (status) =>
    `[data-test-offensiveSecurity-summaryCard-status][data-test-offensiveSecurity-statusChip-${status}]`,
  outcomeGroup: '[data-test-offensiveSecurity-outcomeGroup]',
  outcomeGroupOf: (kind) =>
    `[data-test-offensiveSecurity-outcomeGroup="${kind}"]`,
  outcomeGroupLink: '[data-test-offensiveSecurity-outcomeGroup-link]',
  pending: '[data-test-offensiveSecurity-summaryCard-pending]',
  noOutcome: '[data-test-offensiveSecurity-summaryCard-noOutcome]',
  artifactRow: '[data-test-offensiveSecurity-artifactsCard-row]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::SummaryCard
  @scan={{this.scan}}
  @artifacts={{this.artifacts}}
  @onDownload={{this.onDownload}}
  @onViewResults={{this.onViewResults}}
/>`;

const GOALS_ONE_EXPLOITED = [
  { goal_id: 'login', goal_name: 'Login', verdict: 'exploited' },
  { goal_id: 'leaks', goal_name: 'Leaks', verdict: 'held' },
];

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/scan-results/summary-card',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushScan = (overrides = {}) => {
        const scan = this.server.create('offsec-scan', {
          status: SCAN_STATUS.COMPLETED,
          assessment_type: 'resilience',
          protections_detected: 7,
          protections_bypassed: 2,
          findings_assessed: 5,
          findings_unassessed: 2,
          pentest_goal_results: [],
          ...overrides,
        });

        return this.store.push(
          this.store.normalize('offsec-scan', scan.toJSON())
        );
      };

      this.setProperties({
        scan: this.pushScan(),
        artifacts: [],
        viewResultsCalls: [],
        onDownload: () => {},
        onViewResults: (tab) =>
          this.set('viewResultsCalls', [...this.viewResultsCalls, tab]),
      });
    });

    // ─── Header ──────────────────────────────────────────────────────────────────

    test('a resilience-only run is titled Resilience Assessment Outcome', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.runOutcome.resilienceTitle'));
    });

    test('a comprehensive run is titled Comprehensive Assessment Outcome', async function (assert) {
      this.set('scan', this.pushScan({ assessment_type: 'comprehensive' }));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.runOutcome.comprehensiveTitle'));
    });

    test('a completed scan shows its Completed chip and the artifacts button', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.statusChip('completed'))
        .hasText(t('offensiveSecurity.status.completed'));
      assert
        .dom(SELECTORS.artifactsBtn)
        .hasText(t('offensiveSecurity.artifactsCount', { count: 0 }));
    });

    test('a running scan shows its Running chip, the live indicator and no artifacts button', async function (assert) {
      this.set('scan', this.pushScan({ status: SCAN_STATUS.RUNNING }));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.statusChip('running'))
        .hasText(t('offensiveSecurity.status.running'));
      assert.dom(SELECTORS.live).hasText(t('offensiveSecurity.live'));
      assert.dom(SELECTORS.artifactsBtn).doesNotExist();
    });

    test.each(
      'a scan that is not running has no live indicator',
      [SCAN_STATUS.QUEUED, SCAN_STATUS.COMPLETED, SCAN_STATUS.FAILED],
      async function (assert, status) {
        this.set('scan', this.pushScan({ status }));

        await render(TEMPLATE);

        assert.dom(SELECTORS.live).doesNotExist();
      }
    );

    // ─── Artifacts drawer ────────────────────────────────────────────────────────

    test('a completed scan opens and closes the artifacts drawer with its count', async function (assert) {
      const artifacts = this.server.create('offsec-scan').artifacts;

      this.set('artifacts', artifacts);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.artifactsBtn)
        .hasText(
          t('offensiveSecurity.artifactsCount', { count: artifacts.length })
        );
      assert.dom(SELECTORS.artifactsDrawer).doesNotExist();

      await click(SELECTORS.artifactsBtn);

      assert.dom(SELECTORS.artifactsDrawer).containsText(
        t('offensiveSecurity.artifactsDrawerSubtitle', {
          app: this.scan.displayName,
        })
      );
      assert.strictEqual(
        findAll(SELECTORS.artifactRow).length,
        artifacts.length
      );

      await click(SELECTORS.artifactsClose);

      assert.dom(SELECTORS.artifactsDrawer).doesNotExist();
    });

    // ─── Outcome ─────────────────────────────────────────────────────────────────

    test('a completed comprehensive run with goals shows both outcome cards', async function (assert) {
      this.set(
        'scan',
        this.pushScan({
          assessment_type: 'comprehensive',
          pentest_goal_results: GOALS_ONE_EXPLOITED,
        })
      );

      await render(TEMPLATE);

      assert.strictEqual(findAll(SELECTORS.outcomeGroup).length, 2);
      assert.dom(SELECTORS.outcomeGroupOf('businessRisks')).exists();
      assert.dom(SELECTORS.outcomeGroupOf('resilience')).exists();
      assert.dom(SELECTORS.pending).doesNotExist();
      assert.dom(SELECTORS.noOutcome).doesNotExist();
    });

    test('each card link opens the results on its own tab', async function (assert) {
      this.set(
        'scan',
        this.pushScan({
          assessment_type: 'comprehensive',
          pentest_goal_results: GOALS_ONE_EXPLOITED,
        })
      );

      await render(TEMPLATE);

      assert.deepEqual(this.viewResultsCalls, []);

      await click(
        `${SELECTORS.outcomeGroupOf('businessRisks')} ${SELECTORS.outcomeGroupLink}`
      );

      assert.deepEqual(this.viewResultsCalls, ['business-risks']);

      await click(
        `${SELECTORS.outcomeGroupOf('resilience')} ${SELECTORS.outcomeGroupLink}`
      );

      assert.deepEqual(this.viewResultsCalls, [
        'business-risks',
        'app-resilience',
      ]);
    });

    test.each(
      'only the resilience card shows when the run has no business risks to report',
      [
        ['a resilience-only run', { assessment_type: 'resilience' }],
        [
          'a comprehensive run whose goals never synced',
          { assessment_type: 'comprehensive', pentest_goal_results: [] },
        ],
      ],
      async function (assert, [, overrides]) {
        this.set('scan', this.pushScan(overrides));

        await render(TEMPLATE);

        assert.strictEqual(findAll(SELECTORS.outcomeGroup).length, 1);
        assert.dom(SELECTORS.outcomeGroupOf('resilience')).exists();
      }
    );

    test('a completed comprehensive run with no protections found shows only the business-risk card', async function (assert) {
      this.set(
        'scan',
        this.pushScan({
          assessment_type: 'comprehensive',
          pentest_goal_results: GOALS_ONE_EXPLOITED,
          protections_detected: 0,
          protections_bypassed: 0,
          findings_assessed: 0,
          findings_unassessed: 0,
        })
      );

      await render(TEMPLATE);

      assert.strictEqual(findAll(SELECTORS.outcomeGroup).length, 1);
      assert.dom(SELECTORS.outcomeGroupOf('businessRisks')).exists();
    });

    test('a completed run with nothing to assess says so instead of showing cards', async function (assert) {
      this.set(
        'scan',
        this.pushScan({
          protections_detected: 0,
          protections_bypassed: 0,
          findings_assessed: 0,
          findings_unassessed: 0,
        })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.outcomeGroup).doesNotExist();
      assert
        .dom(SELECTORS.noOutcome)
        .hasText(t('offensiveSecurity.runOutcome.noOutcome'));
      assert.dom(SELECTORS.pending).doesNotExist();
    });

    test('a running scan shows the pending message instead of cards', async function (assert) {
      this.set(
        'scan',
        this.pushScan({
          status: SCAN_STATUS.RUNNING,
          assessment_type: 'comprehensive',
          pentest_goal_results: GOALS_ONE_EXPLOITED,
        })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.outcomeGroup).doesNotExist();
      assert
        .dom(SELECTORS.pending)
        .hasText(t('offensiveSecurity.runOutcome.pending'));
      assert.dom(SELECTORS.noOutcome).doesNotExist();
    });
  }
);
