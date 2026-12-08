import { find, render, triggerEvent } from '@ember/test-helpers';
import { faker } from '@faker-js/faker';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { FindingExposure, ReachabilityVerdict } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  chip: '[data-test-sbomReachability-status]',
  empty: '[data-test-sbomReachability-empty]',
  tooltip: '[data-test-sbomReachability-tooltip]',
  tooltipContent: '[data-test-ak-tooltip-content]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ReachabilityStatus
    @verdict={{this.verdict}}
    @compact={{this.compact}}
    @exposure={{this.exposure}}
    @tooltip={{this.tooltip}}
  />
`;

module('Integration | Component | sbom/reachability-status', function (hooks) {
  setupRenderingTest(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(function () {
    this.setProperties({
      verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
      compact: false,
      exposure: null,
      tooltip: null,
    });
  });

  test.each(
    'it renders the chip for each verdict',
    [
      [
        ReachabilityVerdict.CONFIRMED_REACHABLE,
        'sbomModule.reachability.pathFound',
      ],
      [ReachabilityVerdict.REACHABLE, 'sbomModule.reachability.pathFound'],
      [ReachabilityVerdict.CONDITION_MET, 'sbomModule.reachability.pathFound'],
      [
        ReachabilityVerdict.POTENTIALLY_REACHABLE,
        'sbomModule.reachability.potential',
      ],
      [
        ReachabilityVerdict.CONDITION_POSSIBLY_MET,
        'sbomModule.reachability.potential',
      ],
      [
        ReachabilityVerdict.NO_PATH_FOUND,
        'sbomModule.reachability.noPathFound',
      ],
      [
        ReachabilityVerdict.CONDITION_NOT_MET,
        'sbomModule.reachability.noPathFound',
      ],
      [ReachabilityVerdict.UNKNOWN, 'sbomModule.reachability.inconclusive'],
      [ReachabilityVerdict.UNSUPPORTED, 'sbomModule.reachability.unsupported'],
    ],
    async function (assert, [verdict, labelKey]) {
      this.set('verdict', verdict);

      await render(TEMPLATE);

      assert.dom(selectors.chip).hasText(t(labelKey));
      assert.dom(selectors.empty).doesNotExist();
    }
  );

  test('exposure overrides the verdict for the chip state', async function (assert) {
    this.setProperties({
      verdict: ReachabilityVerdict.UNKNOWN,
      exposure: FindingExposure.CONFIRMED,
    });

    await render(TEMPLATE);

    assert.dom(selectors.chip).hasText(t('sbomModule.reachability.pathFound'));
  });

  test('compact mode shows unknown as inconclusive', async function (assert) {
    this.setProperties({
      verdict: ReachabilityVerdict.UNKNOWN,
      compact: true,
    });

    await render(TEMPLATE);

    assert
      .dom(selectors.chip)
      .hasText(t('sbomModule.reachability.inconclusive'));
    assert.dom(selectors.empty).doesNotExist();
  });

  test('compact mode still shows path found', async function (assert) {
    this.setProperties({
      verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
      compact: true,
    });

    await render(TEMPLATE);

    assert.dom(selectors.chip).hasText(t('sbomModule.reachability.pathFound'));
    assert.dom(selectors.empty).doesNotExist();
  });

  test('compact mode hides a missing verdict as a dash', async function (assert) {
    this.setProperties({
      verdict: null,
      compact: true,
    });

    await render(TEMPLATE);

    assert.dom(selectors.chip).doesNotExist();
    assert.dom(selectors.empty).hasText('-');
  });

  test('a server tooltip replaces the generic explanation on hover', async function (assert) {
    this.setProperties({
      verdict: ReachabilityVerdict.UNKNOWN,
      tooltip: faker.lorem.sentence(),
    });

    await render(TEMPLATE);

    assert
      .dom(selectors.chip)
      .hasText(t('sbomModule.reachability.inconclusive'));

    await triggerEvent(find(selectors.tooltip), 'mouseenter');

    assert.dom(selectors.tooltipContent).hasText(this.tooltip);
  });

  test('hover without a server tooltip shows the generic explanation', async function (assert) {
    this.setProperties({
      verdict: ReachabilityVerdict.UNKNOWN,
      tooltip: null,
    });

    await render(TEMPLATE);

    await triggerEvent(find(selectors.tooltip), 'mouseenter');

    assert
      .dom(selectors.tooltipContent)
      .hasText(t('sbomModule.reachability.explanation.inconclusive'));
  });

  test('a missing verdict renders the inconclusive chip when not compact', async function (assert) {
    this.set('verdict', null);

    await render(TEMPLATE);

    assert.dom(selectors.empty).doesNotExist();
    assert.dom(selectors.chip).exists();
  });

  test('pill mode renders the pill with the verdict label', async function (assert) {
    await render(hbs`
      <Sbom::ReachabilityStatus @verdict={{this.verdict}} @pill={{true}} />
    `);

    assert.dom(selectors.chip).hasText(t('sbomModule.reachability.pathFound'));
  });
});
