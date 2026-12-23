import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  legend: '[data-test-offensiveSecurity-outcomeLegend]',
  title: '[data-test-offensiveSecurity-outcomeLegend-title]',
  item: '[data-test-offensiveSecurity-outcomeLegend-item]',
  itemOf: (key) => `[data-test-offensiveSecurity-outcomeLegend-item="${key}"]`,
  label: '[data-test-offensiveSecurity-outcomeLegend-label]',
  chipOf: (tone) => `[data-test-offensiveSecurity-outcomeChip="${tone}"]`,
  chipIcon: '[data-test-offensiveSecurity-outcomeChip-icon]',
  chipCount: '[data-test-offensiveSecurity-outcomeChip-count]',
  count: '[data-test-offensiveSecurity-outcomeLegend-count]',
};

const ITEMS = [
  [
    'appExploited',
    'bad',
    'target',
    'offensiveSecurity.runOutcome.appExploited',
  ],
  ['notExploited', 'ok', 'target', 'offensiveSecurity.runOutcome.notExploited'],
  [
    'breached',
    'bad',
    'shield',
    'offensiveSecurity.runOutcome.resilience.breached',
  ],
  ['held', 'ok', 'shield', 'offensiveSecurity.runOutcome.resilience.held'],
  [
    'untested',
    'neutral',
    'shield-outline',
    'offensiveSecurity.runOutcome.resilience.untested',
  ],
];

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::AttackRuns::OutcomeLegend />`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/attack-runs/outcome-legend',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    test('it titles the key and explains the number', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.runOutcome.legend.title'));
      assert
        .dom(SELECTORS.count)
        .hasText(t('offensiveSecurity.runOutcome.legend.count'));
    });

    test('it explains every mark with its tone, icon and label', async function (assert) {
      assert.expect(1 + ITEMS.length * 5);

      await render(TEMPLATE);

      const items = findAll(SELECTORS.item);

      assert.strictEqual(items.length, ITEMS.length);

      ITEMS.forEach(([key, tone, iconName, labelKey], i) => {
        assert.strictEqual(items[i], find(SELECTORS.itemOf(key)));
        assert.dom(SELECTORS.chipOf(tone), items[i]).hasAria('hidden', 'true');
        assert
          .dom(SELECTORS.chipIcon, items[i])
          .hasAttribute('icon', new RegExp(`${iconName}$`));
        assert.dom(SELECTORS.chipCount, items[i]).doesNotExist();
        assert.dom(SELECTORS.label, items[i]).hasText(t(labelKey));
      });
    });
  }
);
