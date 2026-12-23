import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  item: (key) =>
    `[data-test-offensiveSecurity-outcomeGroupLegendItem="${key}"]`,
  label: '[data-test-offensiveSecurity-outcomeGroupLegendItem-label]',
  count: '[data-test-offensiveSecurity-outcomeGroupLegendItem-count]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<ul>
  <OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup::LegendItem
    @key='held'
    @tone='ok'
    @label={{this.label}}
    @count={{this.count}}
  />
</ul>`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/scan-results/summary-card/outcome-group/legend-item',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    test.each(
      'it shows the label and the count, zero included',
      [3, 0],
      async function (assert, count) {
        this.setProperties({
          label: t('offensiveSecurity.postureHeld'),
          count,
        });

        await render(TEMPLATE);

        const item = SELECTORS.item('held');

        assert
          .dom(`${item} ${SELECTORS.label}`)
          .hasText(t('offensiveSecurity.postureHeld'));
        assert.dom(`${item} ${SELECTORS.count}`).hasText(String(count));
      }
    );
  }
);
