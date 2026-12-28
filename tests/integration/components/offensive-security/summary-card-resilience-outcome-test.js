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
  link: '[data-test-offensiveSecurity-outcomeGroup-link]',
  segment: '[data-test-offensiveSecurity-outcomeGroupBarSegment]',
  legendItem: '[data-test-offensiveSecurity-outcomeGroupLegendItem]',
  legendLabel: '[data-test-offensiveSecurity-outcomeGroupLegendItem-label]',
  legendCount: '[data-test-offensiveSecurity-outcomeGroupLegendItem-count]',
};

const protection = (id, group, posture) => ({
  id,
  group,
  signature_id: `sig-${id}`,
  name: `Check ${id}`,
  category: group,
  outcome: 'not_attempted',
  detected: true,
  posture,
  order: id,
});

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

      this.pushScan = (findings) => {
        const scan = this.server.create('offsec-scan', {
          status: ENUMS.OFFSEC_SCAN_STATUS.COMPLETED,
          assessment_type: 'resilience',
          findings,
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
      'it counts the protections the way the App Resilience list shows them',
      [
        [
          OffsecResilienceOutcomeEnum.BREACHED,
          [
            protection(1, 'root', 'bypassed'),
            protection(2, 'root', 'held'),
            protection(3, 'ssl', 'bypassed'),
            protection(4, 'hook', 'reaction_cut'),
            protection(5, 'frida', 'bypassed_inferred'),
            protection(6, 'emulator', 'reaction_cut'),
            protection(7, 'debugger', 'held_inferred'),
            protection(8, 'tamper', 'active_untested'),
            protection(9, 'usb', 'not_enforced'),
            protection(10, 'dev-options', 'untested'),
          ],
          {
            legend: [
              ['offensiveSecurity.bypassed', 2],
              ['offensiveSecurity.outcome.neutralized', 3],
              ['offensiveSecurity.postureHeld', 1],
            ],
            segments: ['bypassed', 'neutralized', 'held'],
          },
        ],
        [
          OffsecResilienceOutcomeEnum.HELD,
          [protection(1, 'root', 'held'), protection(2, 'ssl', 'held')],
          {
            legend: [
              ['offensiveSecurity.bypassed', 0],
              ['offensiveSecurity.outcome.neutralized', 0],
              ['offensiveSecurity.postureHeld', 2],
            ],
            segments: ['held'],
          },
        ],
        [
          OffsecResilienceOutcomeEnum.UNTESTED,
          [
            protection(1, 'root', 'active_untested'),
            protection(2, 'ssl', 'untested'),
          ],
          {
            legend: [
              ['offensiveSecurity.bypassed', 0],
              ['offensiveSecurity.outcome.neutralized', 0],
              ['offensiveSecurity.postureHeld', 0],
            ],
            segments: [],
          },
        ],
      ],
      async function (assert, [outcome, findings, expected]) {
        this.setProperties({ scan: this.pushScan(findings), outcome });

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.verdict)
          .hasText(t(`offensiveSecurity.runOutcome.resilience.${outcome}`));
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
        scan: this.pushScan([protection(1, 'root', 'bypassed')]),
        outcome: OffsecResilienceOutcomeEnum.BREACHED,
      });

      await render(TEMPLATE);

      assert.strictEqual(this.seeDetailsClicks, 0);

      await click(SELECTORS.link);

      assert.strictEqual(this.seeDetailsClicks, 1);
    });
  }
);
