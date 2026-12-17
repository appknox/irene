import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  pill: '[data-test-sbomReachabilityPill-tone]',
  customAttribute: '[data-test-reachabilityPill-custom]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ReachabilityPill
    @label={{this.label}}
    @tone={{this.tone}}
    data-test-reachabilityPill-custom
  />
`;

module('Integration | Component | sbom/reachability-pill', function (hooks) {
  setupRenderingTest(hooks);

  test.each(
    'it renders the label and exposes the tone',
    [
      ['Path found', 'reachable'],
      ['Potential', 'potential'],
      ['Inconclusive', 'inconclusive'],
      ['No path found', 'no-path'],
      ['Unsupported', 'unsupported'],
    ],
    async function (assert, [label, tone]) {
      this.setProperties({ label, tone });

      await render(TEMPLATE);

      assert
        .dom(selectors.pill)
        .hasText(label)
        .hasAttribute('data-test-sbomReachabilityPill-tone', tone);
    }
  );

  test('it re-renders when the label and tone change', async function (assert) {
    this.setProperties({ label: 'Potential', tone: 'potential' });

    await render(TEMPLATE);

    assert
      .dom(selectors.pill)
      .hasText('Potential')
      .hasAttribute('data-test-sbomReachabilityPill-tone', 'potential');

    this.setProperties({ label: 'Path found', tone: 'reachable' });

    assert
      .dom(selectors.pill)
      .hasText('Path found')
      .hasAttribute('data-test-sbomReachabilityPill-tone', 'reachable');
  });

  test('it forwards attributes to the pill element', async function (assert) {
    this.setProperties({ label: 'Potential', tone: 'potential' });

    await render(TEMPLATE);

    assert.dom(selectors.customAttribute).hasText('Potential');
    assert
      .dom(selectors.customAttribute)
      .hasAttribute('data-test-sbomReachabilityPill-tone', 'potential');
  });
});
