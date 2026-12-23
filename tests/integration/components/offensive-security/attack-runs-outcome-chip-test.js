import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  chip: '[data-test-offensiveSecurity-outcomeChip]',
  chipOf: (tone) => `[data-test-offensiveSecurity-outcomeChip="${tone}"]`,
  icon: '[data-test-offensiveSecurity-outcomeChip-icon]',
  count: '[data-test-offensiveSecurity-outcomeChip-count]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::AttackRuns::OutcomeChip
  @tone={{this.tone}}
  @iconName={{this.iconName}}
  @label={{this.label}}
  @count={{this.count}}
/>`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/attack-runs/outcome-chip',
  function (hooks) {
    setupRenderingTest(hooks);

    hooks.beforeEach(function () {
      this.setProperties({
        tone: 'bad',
        iconName: 'target',
        label: '2 of 3 business risks exploited',
        count: undefined,
      });
    });

    test.each(
      'it shows the tone and icon it is given',
      [
        ['bad', 'target'],
        ['ok', 'shield'],
        ['neutral', 'shield-outline'],
      ],
      async function (assert, [tone, iconName]) {
        this.setProperties({ tone, iconName });

        await render(TEMPLATE);

        assert.dom(SELECTORS.chipOf(tone)).exists();
        assert
          .dom(SELECTORS.icon)
          .hasAttribute('icon', new RegExp(`${iconName}$`));
      }
    );

    test('the label is the tooltip', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.chip).hasAttribute('title', this.label);
    });

    test('without a label the chip carries no tooltip', async function (assert) {
      this.set('label', undefined);

      await render(TEMPLATE);

      assert.dom(SELECTORS.chip).doesNotHaveAttribute('title');
    });

    test.each(
      'the count shows only when one is given, zero included',
      [
        [3, '3'],
        [0, '0'],
      ],
      async function (assert, [count, text]) {
        this.set('count', count);

        await render(TEMPLATE);

        assert.dom(SELECTORS.count).hasText(text);
      }
    );

    test('without a count the chip shows the icon alone', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.icon).exists();
      assert.dom(SELECTORS.count).doesNotExist();
    });
  }
);
