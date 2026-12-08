import { findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  root: '[data-test-sbomRemediation-chain]',
  link: '[data-test-sbomRemediation-chainLink]',
  arrow: '[data-test-sbomRemediation-chain] [data-test-ak-icon]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Remediation::Chain
    @links={{this.links}}
  />
`;

module(
  'Integration | Component | sbom/component-details/vulnerabilities/detail-wrapper/remediation/chain',
  function (hooks) {
    setupRenderingTest(hooks);

    test('it renders nothing but the container for an empty chain', async function (assert) {
      this.links = [];

      await render(TEMPLATE);

      assert.dom(selectors.root).exists();
      assert.dom(selectors.link).doesNotExist();
    });

    test('it renders a single link without an arrow', async function (assert) {
      this.links = ['xercesimpl'];

      await render(TEMPLATE);

      assert.dom(selectors.link).exists({ count: 1 }).hasText('xercesimpl');
      assert.dom(selectors.arrow).doesNotExist();
    });

    test('it renders every link in order with an arrow between them', async function (assert) {
      this.links = ['com.adobe.xmp/xmpcore', 'xmpcore-shaded', 'xercesimpl'];

      await render(TEMPLATE);

      const links = findAll(selectors.link);

      assert.strictEqual(links.length, this.links.length);

      this.links.forEach((name, index) => {
        assert.dom(links[index]).hasText(name);
      });

      const arrows = findAll(selectors.arrow);

      assert.strictEqual(arrows.length, this.links.length - 1);

      arrows.forEach((arrow) => {
        assert.dom(arrow).hasAttribute('icon', /arrow-right/);
      });
    });
  }
);
