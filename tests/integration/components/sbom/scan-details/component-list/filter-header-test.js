import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  container: '[data-test-sbom-scanDetails-filterHeader-container="status"]',
  icon: '[data-test-sbom-scanDetails-filterHeader-icon="status"]',
  text: '[data-test-sbom-scanDetails-filterHeader-text="status"]',
  popover: '[data-test-sbom-scanDetails-filterHeader-popover="status"]',
  popoverHeader:
    '[data-test-sbom-scanDetails-filterHeader-popover-headerText="status"]',
  option: '[data-test-sbom-scanDetails-filterHeader-option="status"]',
  optionText: '[data-test-sbom-scanDetails-filterHeader-option-text="status"]',
  radio: (key) => `[data-test-sbom-scanDetails-filterHeader-radio="${key}"]`,
  clearFilter: '[data-test-sbom-scanDetails-filterHeader-clearFilter="status"]',
  clearFilterText:
    '[data-test-sbom-scanDetails-filterHeader-clearFilter-text="status"]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::FilterHeader
    @name='status'
    @title={{this.title}}
    @popoverTitle={{this.popoverTitle}}
    @options={{this.options}}
    @selected={{this.selected}}
    @onChange={{this.onChange}}
  />
`;

module(
  'Integration | Component | sbom/scan-details/component-list/filter-header',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        title: 'Status',
        popoverTitle: null,
        options: [
          { key: 'All', value: null },
          { key: 'Active', value: 'active' },
          { key: 'Inactive', value: 'inactive' },
        ],
        selected: null,
        changedWith: undefined,
        onChange: (value) => this.set('changedWith', value),
      });
    });

    test('it renders the title with a closed popover', async function (assert) {
      await render(TEMPLATE);

      assert.dom(selectors.text).hasText(this.title);
      assert.dom(selectors.icon).hasAttribute('icon', /filter-list/);
      assert.dom(selectors.popover).doesNotExist();
    });

    test('it opens the popover with the title and every option', async function (assert) {
      await render(TEMPLATE);

      await click(selectors.icon);

      assert.dom(selectors.popoverHeader).hasText(this.title);

      const optionTexts = findAll(selectors.optionText);

      assert.strictEqual(optionTexts.length, this.options.length);

      this.options.forEach((option, i) => {
        assert.dom(optionTexts[i]).hasText(option.key);
      });
    });

    test('it prefers the popover title over the column title', async function (assert) {
      this.set('popoverTitle', 'Pick a status');

      await render(TEMPLATE);

      await click(selectors.icon);

      assert.dom(selectors.popoverHeader).hasText('Pick a status');
      assert.dom(selectors.text).hasText(this.title);
    });

    test('it marks only the selected option as checked and shows clear filter', async function (assert) {
      this.set('selected', 'active');

      await render(TEMPLATE);

      await click(selectors.icon);

      assert.dom(selectors.radio('Active')).isChecked();
      assert.dom(selectors.radio('All')).isNotChecked();
      assert.dom(selectors.radio('Inactive')).isNotChecked();
      assert.dom(selectors.clearFilterText).hasText(t('clearFilter'));
    });

    test('it hides clear filter when nothing is selected', async function (assert) {
      await render(TEMPLATE);

      await click(selectors.icon);

      assert.dom(selectors.radio('All')).isChecked();
      assert.dom(selectors.clearFilter).doesNotExist();
    });

    test('selecting an option calls onChange with its value and closes the popover', async function (assert) {
      await render(TEMPLATE);

      await click(selectors.icon);

      assert.strictEqual(this.changedWith, undefined);

      await click(findAll(selectors.option)[2]);

      assert.strictEqual(this.changedWith, 'inactive');
      assert.dom(selectors.popover).doesNotExist();
    });

    test('clear filter calls onChange with null and closes the popover', async function (assert) {
      this.set('selected', 'active');

      await render(TEMPLATE);

      await click(selectors.icon);

      assert.strictEqual(this.changedWith, undefined);

      await click(selectors.clearFilterText);

      assert.strictEqual(this.changedWith, null);
      assert.dom(selectors.popover).doesNotExist();
    });

    test.each(
      'it passes boolean option values through unchanged',
      [[false], [true]],
      async function (assert, [value]) {
        this.set('options', [
          { key: 'Direct', value: false },
          { key: 'Transitive', value: true },
        ]);

        await render(TEMPLATE);

        await click(selectors.icon);

        await click(findAll(selectors.option)[value ? 1 : 0]);

        assert.strictEqual(this.changedWith, value);
      }
    );
  }
);
