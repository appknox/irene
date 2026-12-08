import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  purl: '[data-test-sbomComponent-purl]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::Purl
    @sbomComponent={{this.sbomComponent}}
  />
`;

module(
  'Integration | Component | sbom/scan-details/component-list/purl',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushComponent = (attrs) => {
        const record = this.server.create('sbom-component', attrs);

        const model = this.store.push(
          this.store.normalize('sbom-component', record.toJSON())
        );

        this.set('sbomComponent', model);

        return { record, model };
      };
    });

    test('it appends the version to the versionless bom-ref', async function (assert) {
      const { record } = this.pushComponent({
        bom_ref: 'maven::com.fasterxml.jackson.core:jackson-databind',
        version: '2.9.8',
      });

      await render(TEMPLATE);

      const expected = `${record.bom_ref}@${record.version}`;

      assert
        .dom(selectors.purl)
        .hasText(expected)
        .hasAttribute('title', expected);
    });

    test('two versions of the same library render differently', async function (assert) {
      const bomRef = 'maven::com.fasterxml.jackson.core:jackson-databind';

      const { record: first } = this.pushComponent({
        bom_ref: bomRef,
        version: '2.9.8',
      });

      await render(TEMPLATE);

      assert.dom(selectors.purl).hasText(`${bomRef}@${first.version}`);

      const { record: second } = this.pushComponent({
        id: '999',
        bom_ref: bomRef,
        version: '2.12.7',
      });

      assert.dom(selectors.purl).hasText(`${bomRef}@${second.version}`);
    });

    test('a quoted version is unquoted before it is appended', async function (assert) {
      const bomRef = 'npm::lodash';

      this.pushComponent({ bom_ref: bomRef, version: '"4.17.21"' });

      await render(TEMPLATE);

      assert.dom(selectors.purl).hasText(`${bomRef}@4.17.21`);
    });

    test('a purl that already has a version is shown as is', async function (assert) {
      const { record } = this.pushComponent({
        bom_ref: 'pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.9.8',
        version: '2.9.8',
      });

      await render(TEMPLATE);

      assert.dom(selectors.purl).hasText(record.bom_ref);
    });

    test('a bom-ref without a version is shown as is', async function (assert) {
      const { record } = this.pushComponent({
        bom_ref: 'maven::com.fasterxml.jackson.core:jackson-databind',
        version: '',
      });

      await render(TEMPLATE);

      assert.dom(selectors.purl).hasText(record.bom_ref);
    });

    test.each(
      'it falls back to the name without a bom-ref',
      ['', '   ', null],
      async function (assert, bomRef) {
        const { record } = this.pushComponent({ bom_ref: bomRef });

        await render(TEMPLATE);

        assert.dom(selectors.purl).hasText(record.name);
      }
    );
  }
);
