import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import { tracked } from '@glimmer/tracking';

const SELECTORS = {
  toggle: '[data-test-offensiveSecurity-themeToggle]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ThemeToggle />`;

class OffsecThemeStub extends Service {
  @tracked isDark = false;
  toggleCalls = 0;

  toggle = () => {
    this.toggleCalls += 1;
    this.isDark = !this.isDark;
  };
}

module(
  'Integration | Component | offensive-security/theme-toggle',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.owner.register('service:offsec-theme', OffsecThemeStub);

      this.theme = this.owner.lookup('service:offsec-theme');
    });

    test('it labels the toggle and shows the light theme as not pressed', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.toggle)
        .hasAttribute('aria-label', t('offensiveSecurity.toggleTheme'));
      assert.dom(SELECTORS.toggle).hasAttribute('aria-pressed', 'false');
    });

    test('it shows the dark theme as pressed', async function (assert) {
      this.theme.isDark = true;

      await render(TEMPLATE);

      assert.dom(SELECTORS.toggle).hasAttribute('aria-pressed', 'true');
    });

    test('clicking toggles the theme and flips the pressed state both ways', async function (assert) {
      await render(TEMPLATE);

      assert.strictEqual(this.theme.toggleCalls, 0);
      assert.dom(SELECTORS.toggle).hasAttribute('aria-pressed', 'false');

      await click(SELECTORS.toggle);

      assert.strictEqual(this.theme.toggleCalls, 1);
      assert.dom(SELECTORS.toggle).hasAttribute('aria-pressed', 'true');

      await click(SELECTORS.toggle);

      assert.strictEqual(this.theme.toggleCalls, 2);
      assert.dom(SELECTORS.toggle).hasAttribute('aria-pressed', 'false');
    });
  }
);
