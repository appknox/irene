import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  inlineSummary: '[data-test-sbomComponentInsights-details-inlineSummary]',
  summaryChip: (key) =>
    `[data-test-sbomComponentInsights-details-summaryChip="${key}"]`,
  content: '[data-test-sbomComponentInsights-details-content]',
  toggle: '[data-test-sbomComponentInsights-details-toggle]',
  via: '[data-test-sbomComponentInsights-details-via]',
  summary: '[data-test-sbomScanDetails-componentDetails-summary]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentInsights::Details @sbomComponent={{this.sbomComponent}} />
`;

module(
  'Integration | Component | sbom/component-insights/details',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushComponent = (attrs) => {
        const record = this.server.create('sbom-component', {
          is_dependency: false,
          ...attrs,
        });

        this.sbomComponent = this.store.push(
          this.store.normalize('sbom-component', record.toJSON())
        );

        return record;
      };
    });

    test('it summarises inline when collapsed and expands to the summary', async function (assert) {
      const record = this.pushComponent({
        version: '2.9.1',
        latest_version: '2.17.0',
        licenses: ['Apache-2.0'],
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.summaryChip('dependency'))
        .hasText(t('dependencyTypes.direct'));
      assert
        .dom(selectors.summaryChip('version'))
        .hasText(`v${record.version}`);

      assert
        .dom(selectors.summaryChip('latest'))
        .hasText(
          `${t('sbomModule.componentInsights.latest')} ${record.latest_version}`
        );

      assert.dom(selectors.summaryChip('license')).hasText(record.licenses[0]);
      assert.dom(selectors.content).doesNotExist();
      assert.dom(selectors.toggle).hasAttribute('aria-expanded', 'false');

      await click(selectors.toggle);

      assert.dom(selectors.toggle).hasAttribute('aria-expanded', 'true');
      assert.dom(selectors.inlineSummary).doesNotExist();
      assert.dom(selectors.summary).exists();
    });

    test('it marks a transitive dependency in the summary', async function (assert) {
      this.pushComponent({ is_dependency: true });

      await render(TEMPLATE);

      assert
        .dom(selectors.summaryChip('dependency'))
        .hasText(t('dependencyTypes.transitive'));
    });

    test('it omits the version, latest and license chips when the component has none', async function (assert) {
      this.pushComponent({ version: '', latest_version: '', licenses: [] });

      await render(TEMPLATE);

      assert.dom(selectors.summaryChip('dependency')).exists();
      assert.dom(selectors.summaryChip('version')).doesNotExist();
      assert.dom(selectors.summaryChip('latest')).doesNotExist();
      assert.dom(selectors.summaryChip('license')).doesNotExist();
    });

    test('it collapses again when the toggle is clicked twice', async function (assert) {
      this.pushComponent({});

      await render(TEMPLATE);

      await click(selectors.toggle);
      await click(selectors.toggle);

      assert.dom(selectors.toggle).hasAttribute('aria-expanded', 'false');
      assert.dom(selectors.content).doesNotExist();
      assert.dom(selectors.inlineSummary).exists();
    });

    test('it never shows a via line, collapsed or expanded', async function (assert) {
      const via = 'okhttp';

      this.pushComponent({ is_dependency: true, via });

      await render(TEMPLATE);

      assert.dom(selectors.via).doesNotExist();
      assert.dom(this.element).doesNotIncludeText(`via ${via}`);

      await click(selectors.toggle);

      assert.dom(selectors.via).doesNotExist();
      assert.dom(this.element).doesNotIncludeText(`via ${via}`);
    });
  }
);
