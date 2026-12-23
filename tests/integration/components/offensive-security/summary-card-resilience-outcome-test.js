import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';
import { OffsecResilienceOutcomeEnum } from 'irene/models/offsec-scan';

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

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::SummaryCard::ResilienceOutcome
  @scan={{this.scan}}
  @outcome={{this.outcome}}
  @onSeeDetails={{this.onSeeDetails}}
/>`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/scan-results/summary-card/resilience-outcome',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.pushScan = (counts) => {
        const scan = this.server.create('offsec-scan', {
          status: ENUMS.OFFSEC_SCAN_STATUS.COMPLETED,
          assessment_type: 'resilience',
          ...counts,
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
      'it states the outcome with each protection count',
      [
        [
          OffsecResilienceOutcomeEnum.BREACHED,
          {
            protections_detected: 7,
            protections_bypassed: 2,
            findings_assessed: 5,
            findings_unassessed: 2,
          },
          {
            legend: [
              ['offensiveSecurity.bypassed', 2],
              ['offensiveSecurity.postureHeld', 3],
              ['untested', 2],
            ],
            segments: ['bypassed', 'held', 'untested'],
          },
        ],
        [
          OffsecResilienceOutcomeEnum.HELD,
          {
            protections_detected: 4,
            protections_bypassed: 0,
            findings_assessed: 4,
            findings_unassessed: 0,
          },
          {
            legend: [
              ['offensiveSecurity.bypassed', 0],
              ['offensiveSecurity.postureHeld', 4],
            ],
            segments: ['held'],
          },
        ],
        [
          OffsecResilienceOutcomeEnum.UNTESTED,
          {
            protections_detected: 3,
            protections_bypassed: 0,
            findings_assessed: 0,
            findings_unassessed: 3,
          },
          {
            legend: [
              ['offensiveSecurity.bypassed', 0],
              ['offensiveSecurity.postureHeld', 0],
              ['untested', 3],
            ],
            segments: ['untested'],
          },
        ],
      ],
      async function (assert, [outcome, counts, expected]) {
        this.setProperties({ scan: this.pushScan(counts), outcome });

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.verdict)
          .hasText(t(`offensiveSecurity.runOutcome.resilience.${outcome}`));
        assert.dom(SELECTORS.summary).hasText(
          t(`offensiveSecurity.runOutcome.resilienceSummary.${outcome}`, {
            bypassed: counts.protections_bypassed,
            total: counts.protections_detected,
          })
        );
        assert
          .dom(SELECTORS.link)
          .hasText(t(`offensiveSecurity.runOutcome.seeDetails.${outcome}`));

        assert.deepEqual(
          findAll(SELECTORS.segment).map(
            (el) => el.dataset.testOffensivesecurityOutcomegroupbarsegment
          ),
          expected.segments
        );

        const items = findAll(SELECTORS.legendItem);

        assert.strictEqual(items.length, expected.legend.length);

        expected.legend.forEach(([labelKey, count], i) => {
          assert.dom(SELECTORS.legendLabel, items[i]).hasText(t(labelKey));
          assert.dom(SELECTORS.legendCount, items[i]).hasText(String(count));
        });
      }
    );

    test('clicking the link asks to see the details', async function (assert) {
      this.setProperties({
        scan: this.pushScan({
          protections_detected: 2,
          protections_bypassed: 1,
          findings_assessed: 2,
        }),
        outcome: OffsecResilienceOutcomeEnum.BREACHED,
      });

      await render(TEMPLATE);

      assert.strictEqual(this.seeDetailsClicks, 0);

      await click(SELECTORS.link);

      assert.strictEqual(this.seeDetailsClicks, 1);
    });
  }
);
