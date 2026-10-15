import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

const SELECTORS = {
  credentials: '[data-test-offensiveSecurity-goalView-credentials]',
  credential: (index) =>
    `[data-test-offensiveSecurity-goalView-credential="${index}"]`,
  anyCredential: '[data-test-offensiveSecurity-goalView-credential]',
  exploitability:
    '[data-test-offensiveSecurity-goalView-credential-exploitability]',
  severity: '[data-test-offensiveSecurity-goalView-credential-severity]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::GoalVerdictView::Credentials
  @credentials={{this.credentials}}
  @evidence={{this.evidence}}
  @isSafe={{this.isSafe}}
/>`;

module(
  'Integration | Component | offensive-security/scan-results/goal-verdict-view/credentials',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        credentials: [],
        evidence: undefined,
        isSafe: false,
      });
    });

    test('credentials with the same reasons are clubbed into one card with all quotes', async function (assert) {
      this.set('credentials', [
        {
          quote: 'password: one',
          exploitability_because: 'the login accepted it',
          severity_because: ['it ships in the APK', 'no root needed'],
        },
        {
          quote: 'password: two',
          exploitability_because: 'the login accepted it',
          severity_because: ['it ships in the APK', 'no root needed'],
        },
        {
          quote: 'api_key: three',
          exploitability_because: 'a different reason',
          severity_because: ['it is long lived'],
        },
      ]);

      await render(TEMPLATE);

      const cards = findAll(SELECTORS.anyCredential);

      assert.strictEqual(cards.length, 2);

      assert.dom(cards[0]).containsText('password: one');
      assert.dom(cards[0]).containsText('password: two');
      assert
        .dom(SELECTORS.exploitability, cards[0])
        .hasText('the login accepted it');
      assert
        .dom(SELECTORS.severity, cards[0])
        .hasText('it ships in the APK no root needed');

      assert.dom(cards[1]).containsText('api_key: three');
      assert.dom(cards[1]).doesNotContainText('password');
      assert
        .dom(SELECTORS.exploitability, cards[1])
        .hasText('a different reason');
      assert.dom(SELECTORS.severity, cards[1]).hasText('it is long lived');
    });

    test('a repeated quote with the same reasons shows once', async function (assert) {
      const credential = {
        quote: 'token: abc',
        severity_because: ['reason'],
      };

      this.set('credentials', [credential, credential]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anyCredential).exists({ count: 1 });
      assert.strictEqual(
        this.element.textContent.split('token: abc').length - 1,
        1
      );
    });

    test('a credential labels its reasons for an exploited card', async function (assert) {
      this.set('credentials', [
        {
          quote: 'password: one',
          exploitability_because: 'works',
          severity_because: ['bad'],
        },
      ]);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.credential(0))
        .containsText(t('offensiveSecurity.goalView.whyExploitable'));
      assert
        .dom(SELECTORS.credential(0))
        .containsText(t('offensiveSecurity.goalView.whySevere'));
      assert
        .dom(SELECTORS.credential(0))
        .doesNotContainText(t('offensiveSecurity.goalView.checkFound'));
    });

    test('a not-vulnerable card says what the check found and leaves severity out', async function (assert) {
      this.set('isSafe', true);
      this.set('credentials', [
        {
          quote: 'password: one',
          exploitability_because: 'nothing was reachable',
          severity_because: ['bad'],
        },
      ]);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.credential(0))
        .containsText(t('offensiveSecurity.goalView.checkFound'));
      assert
        .dom(SELECTORS.credential(0))
        .doesNotContainText(t('offensiveSecurity.goalView.whyExploitable'));
      assert.dom(SELECTORS.exploitability).hasText('nothing was reachable');
      assert.dom(SELECTORS.severity).doesNotExist();
    });

    test('a credential without reasons or severity shows only its quote', async function (assert) {
      this.set('credentials', [{ quote: 'bare quote', severity_because: [] }]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.credential(0)).containsText('bare quote');
      assert.dom(SELECTORS.exploitability).doesNotExist();
      assert.dom(SELECTORS.severity).doesNotExist();
    });

    test('with no credentials the plain evidence is shown as a code block', async function (assert) {
      this.set('evidence', 'raw evidence text');

      await render(TEMPLATE);

      assert.dom(SELECTORS.credentials).doesNotExist();
      assert.dom(this.element).containsText('raw evidence text');
    });

    test('with neither credentials nor evidence nothing is rendered', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.credentials).doesNotExist();
      assert.strictEqual(this.element.textContent.trim(), '');
    });
  }
);
