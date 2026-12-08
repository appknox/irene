import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  name: '[data-test-sbomComponent-name]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::Name
    @sbomComponent={{this.sbomComponent}}
  />
`;

module(
  'Integration | Component | sbom/scan-details/component-list/name',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');
    });

    test('it renders the component name and exposes it as the title', async function (assert) {
      const component = this.server.create('sbom-component');

      this.sbomComponent = this.store.push(
        this.store.normalize('sbom-component', component.toJSON())
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.name)
        .hasText(component.name)
        .hasAttribute('title', component.name);
    });

    test('it falls back to a dash when the component has no name', async function (assert) {
      const component = this.server.create('sbom-component', { name: null });

      this.sbomComponent = this.store.push(
        this.store.normalize('sbom-component', component.toJSON())
      );

      await render(TEMPLATE);

      assert.dom(selectors.name).hasText('-').hasAttribute('title', '-');
    });
  }
);
