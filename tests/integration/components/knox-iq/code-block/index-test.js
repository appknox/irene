import { click, find, render, waitUntil } from '@ember/test-helpers';
import { faker } from '@faker-js/faker';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  container: '[data-test-knoxIq-codeBlock]',
  header: '[data-test-knoxIq-codeBlock-header]',
  copyButton: '[data-test-knoxIq-codeBlock] [data-test-ak-button]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <KnoxIq::CodeBlock
    data-test-knoxIq-codeBlock
    @code={{this.code}}
    @header={{this.header}}
    @maxHeight={{this.maxHeight}}
  />
`;

module('Integration | Component | knox-iq/code-block', function (hooks) {
  setupRenderingTest(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(function () {
    this.setProperties({
      code: faker.lorem.lines(3),
      header: faker.lorem.word(),
      maxHeight: undefined,
    });
  });

  test('it renders the header and the code', async function (assert) {
    await render(TEMPLATE);

    assert.dom(selectors.header).hasText(this.header);

    const target = find(selectors.copyButton).dataset.clipboardTarget;

    assert.dom(target).hasText(this.code.replace(/\s+/g, ' '));
  });

  test('it renders no header when none is given', async function (assert) {
    this.set('header', undefined);

    await render(TEMPLATE);

    assert.dom(selectors.header).doesNotExist();
    assert.dom(selectors.container).exists();
  });

  test('the copy button targets the code element', async function (assert) {
    await render(TEMPLATE);

    assert
      .dom(selectors.copyButton)
      .hasText(t('copy'))
      .hasAttribute('data-clipboard-target', /^#knox-iq-code-block-/);
  });

  test('copying shows the copied label and then resets it', async function (assert) {
    await render(TEMPLATE);

    assert.dom(selectors.copyButton).hasText(t('copy'));

    await click(selectors.copyButton);

    assert.dom(selectors.copyButton).hasText(t('copied'));

    await waitUntil(
      () => find(selectors.copyButton).textContent.trim() === t('copy'),
      {
        timeout: 3000,
      }
    );

    assert.dom(selectors.copyButton).hasText(t('copy'));
  });
});
