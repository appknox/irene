import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { ReachabilityVerdict } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  root: '[data-test-sbomScanDetails-componentDetails-reachabilityValue]',
  item: (key) =>
    `[data-test-sbomScanDetails-componentDetails-reachabilityCount="${key}"]`,
  label: (key) =>
    `[data-test-sbomScanDetails-componentDetails-reachabilityCountLabel="${key}"]`,
  value: (key) =>
    `[data-test-sbomScanDetails-componentDetails-reachabilityCountValue="${key}"]`,
};

const ITEMS = [
  { key: 'path-found', labelKey: 'pathFound', tone: 'reachable' },
  { key: 'potential', labelKey: 'potential', tone: 'potential' },
  { key: 'unknown', labelKey: 'inconclusive', tone: 'inconclusive' },
  { key: 'no-path-found', labelKey: 'noPathFound', tone: 'no-path' },
];

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Summary::Reachability
    @sbomComponent={{this.sbomComponent}}
  />
`;

module(
  'Integration | Component | sbom/component-details/summary/reachability',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.pushComponent = (reachability) => {
        const record = this.server.create('sbom-component', { reachability });

        this.sbomComponent = store.push(
          store.normalize('sbom-component', record.toJSON())
        );

        return record;
      };
    });

    test('it renders a pill and count for every bucket in order', async function (assert) {
      const record = this.pushComponent({
        verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
        path_found_count: 3,
        potential_count: 2,
        no_path_found_count: 5,
        advisory_count: 11,
        unknown_count: 1,
      });

      const counts = {
        'path-found': record.reachability.path_found_count,
        potential: record.reachability.potential_count,
        unknown: record.reachability.unknown_count,
        'no-path-found': record.reachability.no_path_found_count,
      };

      await render(TEMPLATE);

      assert.dom(selectors.root).exists();

      ITEMS.forEach(({ key, labelKey, tone }) => {
        assert
          .dom(selectors.label(key))
          .hasText(t(`sbomModule.reachability.${labelKey}`))
          .hasAttribute('data-test-sbomReachabilityPill-tone', tone);

        assert.dom(selectors.value(key)).hasText(`${counts[key]}`);
      });
    });

    test('it splits unsupported findings out of the inconclusive bucket', async function (assert) {
      this.pushComponent({
        verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
        path_found_count: 1,
        advisory_count: 4,
        unknown_count: 3,
        unsupported_count: 2,
      });

      await render(TEMPLATE);

      assert.dom(selectors.value('unknown')).hasText('1');
      assert.dom(selectors.value('unsupported')).hasText('2');

      assert
        .dom(selectors.label('unsupported'))
        .hasText(t('sbomModule.reachability.unsupported'));
    });

    test('it shows zero for buckets missing from the payload', async function (assert) {
      this.pushComponent({
        verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
        path_found_count: 4,
        advisory_count: 4,
        unknown_count: 0,
      });

      await render(TEMPLATE);

      assert.dom(selectors.value('path-found')).hasText('4');
      assert.dom(selectors.value('potential')).hasText('0');
      assert.dom(selectors.value('no-path-found')).hasText('0');
      assert.dom(selectors.value('unknown')).hasText('0');
    });

    test('it shows every bucket as zero without a reachability payload', async function (assert) {
      this.pushComponent(null);

      await render(TEMPLATE);

      ITEMS.forEach(({ key, labelKey }) => {
        assert
          .dom(selectors.label(key))
          .hasText(t(`sbomModule.reachability.${labelKey}`));
        assert.dom(selectors.value(key)).hasText('0');
      });
    });
  }
);
