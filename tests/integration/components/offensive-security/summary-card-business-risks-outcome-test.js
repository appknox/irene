import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  verdict: '[data-test-offensiveSecurity-outcomeGroup-verdict]',
  summary: '[data-test-offensiveSecurity-outcomeGroup-summary]',
  link: '[data-test-offensiveSecurity-outcomeGroup-link]',
  segment: '[data-test-offensiveSecurity-outcomeGroupBarSegment]',
  legendItem: '[data-test-offensiveSecurity-outcomeGroupLegendItem]',
  legendLabel: '[data-test-offensiveSecurity-outcomeGroupLegendItem-label]',
  legendCount: '[data-test-offensiveSecurity-outcomeGroupLegendItem-count]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::SummaryCard::BusinessRisksOutcome
  @scan={{this.scan}}
  @onSeeDetails={{this.onSeeDetails}}
/>`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/scan-results/summary-card/business-risks-outcome',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.pushScan = (goals) => {
        const scan = this.server.create('offsec-scan', {
          status: ENUMS.OFFSEC_SCAN_STATUS.COMPLETED,
          assessment_type: 'comprehensive',
          pentest_goal_results: goals,
        });

        return store.push(store.normalize('offsec-scan', scan.toJSON()));
      };

      this.setProperties({
        seeDetailsClicks: 0,
        onSeeDetails: () =>
          this.set('seeDetailsClicks', this.seeDetailsClicks + 1),
      });
    });

    test.each(
      'it states how many business risks were exploited',
      [
        [
          'some exploited',
          [
            { goal_id: 'login', verdict: 'exploited' },
            { goal_id: 'secrets', verdict: 'held' },
            { goal_id: 'leaks', verdict: 'partial' },
          ],
          {
            verdictKey: 'offensiveSecurity.runOutcome.appExploited',
            linkKey: 'offensiveSecurity.runOutcome.seeDetails.exploited',
            exploited: 1,
            notExploited: 2,
            segments: ['exploited', 'notExploited'],
          },
        ],
        [
          'all exploited',
          [
            { goal_id: 'login', verdict: 'exploited' },
            { goal_id: 'secrets', verdict: 'exploited' },
          ],
          {
            verdictKey: 'offensiveSecurity.runOutcome.appExploited',
            linkKey: 'offensiveSecurity.runOutcome.seeDetails.exploited',
            exploited: 2,
            notExploited: 0,
            segments: ['exploited'],
          },
        ],
        [
          'none exploited',
          [
            { goal_id: 'login', verdict: 'held' },
            { goal_id: 'secrets', verdict: 'weakness' },
          ],
          {
            verdictKey: 'offensiveSecurity.runOutcome.notExploited',
            linkKey: 'offensiveSecurity.runOutcome.seeDetails.tested',
            exploited: 0,
            notExploited: 2,
            segments: ['notExploited'],
          },
        ],
      ],
      async function (assert, [, goals, expected]) {
        this.set('scan', this.pushScan(goals));

        await render(TEMPLATE);

        assert.dom(SELECTORS.verdict).hasText(t(expected.verdictKey));
        assert.dom(SELECTORS.summary).hasText(
          t('offensiveSecurity.runOutcome.businessRisksSummary', {
            exploited: expected.exploited,
            total: goals.length,
          })
        );
        assert.dom(SELECTORS.link).hasText(t(expected.linkKey));

        assert.deepEqual(
          findAll(SELECTORS.segment).map(
            (el) => el.dataset.testOffensivesecurityOutcomegroupbarsegment
          ),
          expected.segments
        );

        const items = findAll(SELECTORS.legendItem);

        assert.strictEqual(items.length, 2);
        assert
          .dom(SELECTORS.legendLabel, items[0])
          .hasText(t('offensiveSecurity.verdict.exploited'));
        assert
          .dom(SELECTORS.legendCount, items[0])
          .hasText(String(expected.exploited));
        assert
          .dom(SELECTORS.legendLabel, items[1])
          .hasText(t('offensiveSecurity.runOutcome.notExploited'));
        assert
          .dom(SELECTORS.legendCount, items[1])
          .hasText(String(expected.notExploited));
      }
    );

    test('clicking the link asks to see the details', async function (assert) {
      this.set(
        'scan',
        this.pushScan([{ goal_id: 'login', verdict: 'exploited' }])
      );

      await render(TEMPLATE);

      assert.strictEqual(this.seeDetailsClicks, 0);

      await click(SELECTORS.link);

      assert.strictEqual(this.seeDetailsClicks, 1);
    });
  }
);
