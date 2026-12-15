import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

const SELECTORS = {
  card: '[data-test-offensiveSecurity-summaryCard]',
  title: '[data-test-offensiveSecurity-summaryCard-title]',
  live: '[data-test-offensiveSecurity-summaryCard-live]',
  artifactsBtn: '[data-test-offensiveSecurity-summaryCard-artifactsBtn]',
  artifactsDrawer: '[data-test-offensiveSecurity-summaryCard-artifactsDrawer]',
  artifactsClose: '[data-test-offensiveSecurity-summaryCard-artifactsClose]',
  viewResultsBtn: '[data-test-offensiveSecurity-scanResults-viewResultsBtn]',
  stat: '[data-test-offensiveSecurity-summaryCard-stat]',
  statLabel: '[data-test-offensiveSecurity-summaryCard-statLabel]',
  statValue: '[data-test-offensiveSecurity-summaryCard-statValue]',
  breakdown: '[data-test-offensiveSecurity-summaryCard-breakdown]',
  band: (band) => `[data-test-offensiveSecurity-summaryCard-band="${band}"]`,
  anyBand: '[data-test-offensiveSecurity-summaryCard-band]',
  caption: '[data-test-offensiveSecurity-summaryCard-caption]',
  artifactRow: '[data-test-offensiveSecurity-artifactsCard-row]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::SummaryCard
  @scan={{this.scan}}
  @artifacts={{this.artifacts}}
  @onDownload={{this.onDownload}}
  @onViewResults={{this.onViewResults}}
/>`;

module(
  'Integration | Component | offensive-security/scan-results/summary-card',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushScan = (traits, overrides = {}) => {
        const scan = this.server.create('offsec-scan', ...traits, {
          status: SCAN_STATUS.COMPLETED,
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
        scan: this.pushScan([]),
        artifacts: [],
        viewResultsCalls: 0,
        onDownload: () => {},
        onViewResults: () =>
          this.set('viewResultsCalls', this.viewResultsCalls + 1),
      });
    });

    // ─── Header ────────────────────────────────────────────────────────────────

    test('it renders the title and the view results button, which calls back once per click', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(t('offensiveSecurity.scanSummary'));
      assert
        .dom(SELECTORS.viewResultsBtn)
        .hasText(t('offensiveSecurity.viewResults'));
      assert.strictEqual(this.viewResultsCalls, 0);

      await click(SELECTORS.viewResultsBtn);

      assert.strictEqual(this.viewResultsCalls, 1);
    });

    test('a running scan shows the live indicator and no artifacts button', async function (assert) {
      this.set('scan', this.pushScan([], { status: SCAN_STATUS.RUNNING }));

      await render(TEMPLATE);

      assert.dom(SELECTORS.live).hasText(t('offensiveSecurity.live'));
      assert.dom(SELECTORS.artifactsBtn).doesNotExist();
    });

    test.each(
      'a scan that is not running has no live indicator',
      [SCAN_STATUS.QUEUED, SCAN_STATUS.COMPLETED, SCAN_STATUS.FAILED],
      async function (assert, status) {
        this.set('scan', this.pushScan([], { status }));

        await render(TEMPLATE);

        assert.dom(SELECTORS.live).doesNotExist();
      }
    );

    // ─── Artifacts drawer ──────────────────────────────────────────────────────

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

    test('a completed scan with no artifacts shows a zero count', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.artifactsBtn)
        .hasText(t('offensiveSecurity.artifactsCount', { count: 0 }));
    });

    // ─── Stats ─────────────────────────────────────────────────────────────────

    test('an unscored scan shows detected, exploited, resisted and business risks counts', async function (assert) {
      this.set(
        'scan',
        this.pushScan([], {
          pentest_goal_results: [
            {
              goal_id: 'a',
              goal_name: 'A',
              findings: [
                { pattern: 'kept', kind: 'credential' },
                {
                  pattern: 'dropped',
                  kind: 'credential',
                  audit: { status: 'fp' },
                },
              ],
            },
            { goal_id: 'b', goal_name: 'B', findings_count: 3 },
          ],
        })
      );

      await render(TEMPLATE);

      const labels = findAll(SELECTORS.statLabel).map((el) =>
        el.textContent.trim()
      );
      const values = findAll(SELECTORS.statValue).map((el) =>
        el.textContent.trim()
      );

      assert.deepEqual(labels, [
        t('offensiveSecurity.summary.defensesDetected'),
        t('offensiveSecurity.summary.defensesExploited'),
        t('offensiveSecurity.summary.defensesResisted'),
        t('offensiveSecurity.summary.businessRisksConfirmed'),
      ]);
      assert.deepEqual(values, ['7', '2', '3', '4']);
      assert.dom(SELECTORS.breakdown).doesNotExist();
      assert.dom(SELECTORS.caption).doesNotExist();
    });

    test('a stat with no source value shows a dash instead of zero', async function (assert) {
      this.set(
        'scan',
        this.pushScan([], {
          protections_detected: null,
          protections_bypassed: null,
          findings_assessed: null,
        })
      );

      await render(TEMPLATE);

      const [detected, exploited] = findAll(SELECTORS.statValue);

      assert.dom(detected).hasText('—');
      assert.dom(exploited).hasText('—');
    });

    test('a real zero stays zero', async function (assert) {
      this.set(
        'scan',
        this.pushScan([], {
          protections_detected: 0,
          protections_bypassed: 0,
          findings_assessed: 0,
        })
      );

      await render(TEMPLATE);

      const [detected, exploited, resisted] = findAll(SELECTORS.statValue);

      assert.dom(detected).hasText('0');
      assert.dom(exploited).hasText('0');
      assert.dom(resisted).hasText('0');
    });

    test('a scored scan shows the distinct finding count with a severity breakdown', async function (assert) {
      this.set('scan', this.pushScan(['scored']));

      await render(TEMPLATE);

      const stats = findAll(SELECTORS.stat);
      const findings = stats[3];

      assert.strictEqual(stats.length, 4);
      assert.dom(SELECTORS.statLabel, findings).hasText(t('findings'));
      assert.dom(SELECTORS.statValue, findings).hasText('6');

      assert
        .dom(SELECTORS.band('critical'), findings)
        .hasText(`1 ${t('critical')}`);
      assert.dom(SELECTORS.band('high'), findings).hasText(`2 ${t('high')}`);
      assert.dom(SELECTORS.band('low'), findings).hasText(`3 ${t('low')}`);
      assert
        .dom(SELECTORS.band('medium'))
        .doesNotExist('empty bands are hidden');
      assert.strictEqual(findAll(SELECTORS.anyBand).length, 3);
      assert.dom(SELECTORS.caption).doesNotExist();
    });

    test('a scored scan whose findings were not all audited says so', async function (assert) {
      this.set(
        'scan',
        this.pushScan(['scored'], {
          cvss_scoring: {
            distinct_scored_findings: 4,
            count_by_cvss_severity: { Critical: 0, High: 4, Medium: 0, Low: 0 },
            all_findings_audited: false,
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.caption)
        .hasText(t('offensiveSecurity.summary.auditIncomplete'));
      assert.strictEqual(findAll(SELECTORS.anyBand).length, 1);
      assert.ok(find(SELECTORS.band('high')));
    });
  }
);
