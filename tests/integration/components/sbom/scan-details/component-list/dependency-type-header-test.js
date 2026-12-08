import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  icon: '[data-test-sbom-scanDetails-filterHeader-icon="dependencyType"]',
  text: '[data-test-sbom-scanDetails-filterHeader-text="dependencyType"]',
  option: '[data-test-sbom-scanDetails-filterHeader-option="dependencyType"]',
  optionText:
    '[data-test-sbom-scanDetails-filterHeader-option-text="dependencyType"]',
  radio: (key) => `[data-test-sbom-scanDetails-filterHeader-radio="${key}"]`,
  clearFilterText:
    '[data-test-sbom-scanDetails-filterHeader-clearFilter-text="dependencyType"]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::DependencyTypeHeader
    @selectedDependencyType={{this.selectedDependencyType}}
    @onDependencyTypeChange={{this.onDependencyTypeChange}}
  />
`;

const OPTIONS = [
  ['all', null],
  ['dependencyTypes.direct', false],
  ['dependencyTypes.transitive', true],
];

module(
  'Integration | Component | sbom/scan-details/component-list/dependency-type-header',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        selectedDependencyType: undefined,
        changedWith: undefined,
        onDependencyTypeChange: (value) => this.set('changedWith', value),
      });
    });

    test('it renders the title', async function (assert) {
      await render(TEMPLATE);

      assert.dom(selectors.text).hasText(t('dependencyType'));
    });

    test('it lists all, direct and transitive options', async function (assert) {
      await render(TEMPLATE);

      await click(selectors.icon);

      const optionTexts = findAll(selectors.optionText);

      assert.strictEqual(optionTexts.length, OPTIONS.length);

      OPTIONS.forEach(([labelKey], i) => {
        assert.dom(optionTexts[i]).hasText(t(labelKey));
      });
    });

    test.each(
      'it checks the option matching the selected dependency type',
      [
        [undefined, 'all'],
        [null, 'all'],
        [false, 'dependencyTypes.direct'],
        [true, 'dependencyTypes.transitive'],
      ],
      async function (assert, [selected, labelKey]) {
        this.set('selectedDependencyType', selected);

        await render(TEMPLATE);

        await click(selectors.icon);

        assert.dom(selectors.radio(t(labelKey))).isChecked();
      }
    );

    test.each(
      'selecting an option calls onDependencyTypeChange with its value',
      OPTIONS.map(([labelKey, value], i) => [i, labelKey, value]),
      async function (assert, [index, , value]) {
        await render(TEMPLATE);

        await click(selectors.icon);

        assert.strictEqual(this.changedWith, undefined);

        await click(findAll(selectors.option)[index]);

        assert.strictEqual(this.changedWith, value);
      }
    );

    test('clear filter resets the dependency type', async function (assert) {
      this.set('selectedDependencyType', true);

      await render(TEMPLATE);

      await click(selectors.icon);
      await click(selectors.clearFilterText);

      assert.strictEqual(this.changedWith, null);
    });
  }
);
