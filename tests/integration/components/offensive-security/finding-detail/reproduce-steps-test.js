import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  title: '[data-test-offensiveSecurity-findingDetail-reproduceTitle]',
  step: '[data-test-offensiveSecurity-findingDetail-reproduceStep]',
  stepNum: '[data-test-offensiveSecurity-findingDetail-reproduceStepNum]',
  stepText: '[data-test-offensiveSecurity-findingDetail-reproduceStepText]',
  stepCode: '[data-test-offensiveSecurity-findingDetail-reproduceStepCode]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::ReproduceSteps @steps={{this.steps}} />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/reproduce-steps',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    test('it renders each step with its number, text and command when it has one', async function (assert) {
      const steps = [
        {
          step: 1,
          text: t('offensiveSecurity.findingDetail.reproduceAttachHook'),
          code: 'frida -U -f com.example.app -l root_build_props_bypass.js',
        },
        {
          step: 2,
          text: t('offensiveSecurity.findingDetail.reproduceColdStart'),
        },
      ];

      this.set('steps', steps);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.findingDetail.reproduce'));

      const rows = findAll(SELECTORS.step);

      assert.strictEqual(rows.length, steps.length);

      steps.forEach((step, i) => {
        assert.dom(SELECTORS.stepNum, rows[i]).hasText(String(step.step));
        assert.dom(SELECTORS.stepText, rows[i]).hasText(step.text);

        if (step.code) {
          assert.dom(SELECTORS.stepCode, rows[i]).containsText(step.code);
        } else {
          assert.dom(SELECTORS.stepCode, rows[i]).doesNotExist();
        }
      });
    });

    test('it renders only the heading when there are no steps', async function (assert) {
      this.set('steps', []);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.findingDetail.reproduce'));

      assert.dom(SELECTORS.step).doesNotExist();
    });
  }
);
