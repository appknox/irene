import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { find, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  content: '[data-test-offensiveSecurity-codeBlock-content]',
  copy: '[data-test-offensiveSecurity-codeBlock-copy]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::CodeBlock @code={{this.code}} />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/code-block',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    test('it shows the code exactly as given, with no indent added before it', async function (assert) {
      this.set('code', 'first line\n  second line');

      await render(TEMPLATE);

      assert.strictEqual(
        find(SELECTORS.content).textContent,
        'first line\n  second line'
      );
    });

    test('the copy button copies the code element', async function (assert) {
      this.set('code', 'frida -U -f com.example.app -l bypass.js');

      await render(TEMPLATE);

      assert.dom(SELECTORS.copy).hasText(t('copy'));

      assert.strictEqual(
        find(SELECTORS.copy).dataset.clipboardTarget,
        `#${find(SELECTORS.content).id}`
      );
    });
  }
);
