import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  group: (kind) => `[data-test-offensiveSecurity-outcomeGroup="${kind}"]`,
  verdict: '[data-test-offensiveSecurity-outcomeGroup-verdict]',
  summary: '[data-test-offensiveSecurity-outcomeGroup-summary]',
  bar: '[data-test-offensiveSecurity-outcomeGroup-bar]',
  legend: '[data-test-offensiveSecurity-outcomeGroup-legend]',
  link: '[data-test-offensiveSecurity-outcomeGroup-link]',
  barContent: '[data-test-outcomeGroupTest-barContent]',
  legendContent: '[data-test-outcomeGroupTest-legendContent]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup
  @kind='resilience'
  @verdict={{this.verdict}}
  @summary={{this.summary}}
  @linkLabel={{this.linkLabel}}
  @onLinkClick={{this.onLinkClick}}
>
  <:bar><span data-test-outcomeGroupTest-barContent></span></:bar>
  <:legend><li data-test-outcomeGroupTest-legendContent></li></:legend>
</OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup>`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/scan-results/summary-card/outcome-group',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        verdict: t('offensiveSecurity.runOutcome.resilience.breached'),
        summary: t('offensiveSecurity.runOutcome.resilienceSummary.breached', {
          bypassed: 1,
          total: 4,
        }),
        linkLabel: t('offensiveSecurity.runOutcome.seeDetails.breached'),
        linkClicks: 0,
        onLinkClick: () => this.set('linkClicks', this.linkClicks + 1),
      });
    });

    test('it renders the verdict, the summary and the link label', async function (assert) {
      await render(TEMPLATE);

      const group = SELECTORS.group('resilience');

      assert
        .dom(`${group} ${SELECTORS.verdict}`)
        .hasText(t('offensiveSecurity.runOutcome.resilience.breached'));
      assert.dom(`${group} ${SELECTORS.summary}`).hasText(
        t('offensiveSecurity.runOutcome.resilienceSummary.breached', {
          bypassed: 1,
          total: 4,
        })
      );
      assert
        .dom(`${group} ${SELECTORS.link}`)
        .hasText(t('offensiveSecurity.runOutcome.seeDetails.breached'));
    });

    test('it places the bar block in the bar and the legend block in the legend', async function (assert) {
      await render(TEMPLATE);

      assert.dom(`${SELECTORS.bar} ${SELECTORS.barContent}`).exists();
      assert.dom(`${SELECTORS.legend} ${SELECTORS.legendContent}`).exists();
      assert.dom(`${SELECTORS.bar} ${SELECTORS.legendContent}`).doesNotExist();
    });

    test('clicking the link calls back once per click', async function (assert) {
      await render(TEMPLATE);

      assert.strictEqual(this.linkClicks, 0);

      await click(SELECTORS.link);

      assert.strictEqual(this.linkClicks, 1);
    });
  }
);
