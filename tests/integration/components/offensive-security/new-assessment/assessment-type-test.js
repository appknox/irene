import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ───────────────────────────────────────────────────────────────

const SELECTORS = {
  card: '[data-test-offensiveSecurity-newAssessment-assessmentTypeCard]',
  title: '[data-test-offensiveSecurity-newAssessment-assessmentTypeTitle]',
  subtitle:
    '[data-test-offensiveSecurity-newAssessment-assessmentTypeSubtitle]',
  option: (type) => `[data-test-offensiveSecurity-newAssessment-card${type}]`,
  radio: (type) => `[data-test-offensiveSecurity-newAssessment-radio${type}]`,
  optionTitle: (type) =>
    `[data-test-offensiveSecurity-newAssessment-optionTitle${type}]`,
  optionTag: (type) =>
    `[data-test-offensiveSecurity-newAssessment-optionTag${type}]`,
  optionDescription: (type) =>
    `[data-test-offensiveSecurity-newAssessment-optionDescription${type}]`,
};

// ─── Template ────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::NewAssessment::AssessmentType />`;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const OPTIONS = [
  {
    type: 'Comprehensive',
    value: 'comprehensive',
    titleKey: 'offensiveSecurity.comprehensiveTitle',
    tagKey: 'offensiveSecurity.fullCoverage',
    descriptionKey: 'offensiveSecurity.comprehensiveDesc',
  },
  {
    type: 'Resilience',
    value: 'resilience',
    titleKey: 'offensiveSecurity.resilienceTitle',
    tagKey: 'offensiveSecurity.focused',
    descriptionKey: 'offensiveSecurity.resilienceDesc',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function assertSelected(assert, service, selected) {
  const other = selected === 'Comprehensive' ? 'Resilience' : 'Comprehensive';

  assert.strictEqual(service.assessmentType, selected.toLowerCase());
  assert.dom(SELECTORS.radio(selected)).isChecked();
  assert.dom(SELECTORS.radio(other)).isNotChecked();
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/new-assessment/assessment-type',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.service = this.owner.lookup('service:offsec-new-assessment');
    });

    // ─── Rendering ─────────────────────────────────────────────────────────────

    test('it renders the card heading', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.card).exists();
      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.assessmentType'));
      assert
        .dom(SELECTORS.subtitle)
        .hasText(t('offensiveSecurity.assessmentTypeSubtitle'));
    });

    test.each(
      'it renders each assessment option with its radio, title, tag and description',
      OPTIONS,
      async function (
        assert,
        { type, value, titleKey, tagKey, descriptionKey }
      ) {
        await render(TEMPLATE);

        assert.dom(SELECTORS.radio(type)).hasAttribute('type', 'radio');
        assert.dom(SELECTORS.radio(type)).hasValue(value);
        assert
          .dom(SELECTORS.radio(type))
          .hasAttribute('name', 'offsec-assessment-type');
        assert.dom(SELECTORS.optionTitle(type)).hasText(t(titleKey));
        assert.dom(SELECTORS.optionTag(type)).hasText(t(tagKey));
        assert
          .dom(SELECTORS.optionDescription(type))
          .hasText(t(descriptionKey));
      }
    );

    // ─── Selection ─────────────────────────────────────────────────────────────

    test('it checks the comprehensive option by default', async function (assert) {
      assert.expect(5);

      await render(TEMPLATE);

      assertSelected(assert, this.service, 'Comprehensive');
      assert.true(this.service.isComprehensive);
      assert.false(this.service.isResilience);
    });

    test('it checks the option already chosen in the service', async function (assert) {
      assert.expect(3);

      this.service.setAssessmentType('resilience');

      await render(TEMPLATE);

      assertSelected(assert, this.service, 'Resilience');
    });

    test('choosing a radio updates the assessment type both ways', async function (assert) {
      assert.expect(11);

      await render(TEMPLATE);

      assertSelected(assert, this.service, 'Comprehensive');

      await click(SELECTORS.radio('Resilience'));

      assertSelected(assert, this.service, 'Resilience');
      assert.true(this.service.isResilience);

      await click(SELECTORS.radio('Comprehensive'));

      assertSelected(assert, this.service, 'Comprehensive');
      assert.true(this.service.isComprehensive);
    });

    test('clicking anywhere on an option card selects it', async function (assert) {
      assert.expect(9);

      await render(TEMPLATE);

      assertSelected(assert, this.service, 'Comprehensive');

      await click(SELECTORS.option('Resilience'));

      assertSelected(assert, this.service, 'Resilience');

      await click(SELECTORS.option('Comprehensive'));

      assertSelected(assert, this.service, 'Comprehensive');
    });
  }
);
