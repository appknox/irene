import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { FindingExposure } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  icon: '[data-test-sbom-scanDetails-filterHeader-icon="reachability"]',
  text: '[data-test-sbom-scanDetails-filterHeader-text="reachability"]',
  popoverHeader:
    '[data-test-sbom-scanDetails-filterHeader-popover-headerText="reachability"]',
  option: '[data-test-sbom-scanDetails-filterHeader-option="reachability"]',
  optionText:
    '[data-test-sbom-scanDetails-filterHeader-option-text="reachability"]',
  radio: (key) => `[data-test-sbom-scanDetails-filterHeader-radio="${key}"]`,
  clearFilterText:
    '[data-test-sbom-scanDetails-filterHeader-clearFilter-text="reachability"]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::ReachabilityHeader
    @title={{this.title}}
    @selectedReachability={{this.selectedReachability}}
    @onReachabilityChange={{this.onReachabilityChange}}
  />
`;

const OPTIONS = [
  ['all', null],
  ['sbomModule.reachability.pathFound', FindingExposure.CONFIRMED],
  ['sbomModule.reachability.potential', FindingExposure.POTENTIAL],
  ['sbomModule.reachability.noPathFound', FindingExposure.NONE_OBSERVED],
  ['sbomModule.reachability.inconclusive', FindingExposure.UNKNOWN],
  ['sbomModule.reachability.unsupported', FindingExposure.UNSUPPORTED],
];

module(
  'Integration | Component | sbom/scan-details/component-list/reachability-header',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        title: undefined,
        selectedReachability: undefined,
        changedWith: undefined,
        onReachabilityChange: (value) => this.set('changedWith', value),
      });
    });

    test('it renders the default title', async function (assert) {
      await render(TEMPLATE);

      assert.dom(selectors.text).hasText(t('sbomModule.reachability.title'));
    });

    test('it renders a custom title but keeps the default popover title', async function (assert) {
      this.set('title', 'Exposure');

      await render(TEMPLATE);

      assert.dom(selectors.text).hasText('Exposure');

      await click(selectors.icon);

      assert
        .dom(selectors.popoverHeader)
        .hasText(t('sbomModule.reachability.title'));
    });

    test('it lists every reachability option', async function (assert) {
      await render(TEMPLATE);

      await click(selectors.icon);

      const optionTexts = findAll(selectors.optionText);

      assert.strictEqual(optionTexts.length, OPTIONS.length);

      OPTIONS.forEach(([labelKey], i) => {
        assert.dom(optionTexts[i]).hasText(t(labelKey));
      });
    });

    test('it checks All when no reachability is selected', async function (assert) {
      await render(TEMPLATE);

      await click(selectors.icon);

      assert.dom(selectors.radio(t('all'))).isChecked();
    });

    test('it checks the selected reachability option', async function (assert) {
      this.set('selectedReachability', FindingExposure.POTENTIAL);

      await render(TEMPLATE);

      await click(selectors.icon);

      assert
        .dom(selectors.radio(t('sbomModule.reachability.potential')))
        .isChecked();

      assert.dom(selectors.radio(t('all'))).isNotChecked();
      assert.dom(selectors.clearFilterText).hasText(t('clearFilter'));
    });

    test.each(
      'selecting an option calls onReachabilityChange with its exposure',
      OPTIONS.map(([labelKey, value], i) => [i, labelKey, value]),
      async function (assert, [index, , value]) {
        await render(TEMPLATE);

        await click(selectors.icon);

        assert.strictEqual(this.changedWith, undefined);

        await click(findAll(selectors.option)[index]);

        assert.strictEqual(this.changedWith, value);
      }
    );

    test('clear filter resets the reachability filter', async function (assert) {
      this.set('selectedReachability', FindingExposure.CONFIRMED);

      await render(TEMPLATE);

      await click(selectors.icon);
      await click(selectors.clearFilterText);

      assert.strictEqual(this.changedWith, null);
    });
  }
);
