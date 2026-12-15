import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  card: (key) => `[data-test-offensiveSecurity-findingDetail-card="${key}"]`,
  title: '[data-test-offensiveSecurity-findingDetail-cardTitle]',
  meta: '[data-test-offensiveSecurity-findingDetail-cardMeta]',
  glyph: '[data-test-findingDetailCardTest-glyph]',
  action: '[data-test-findingDetailCardTest-action]',
  body: '[data-test-findingDetailCardTest-body]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::Card
    @title={{this.title}}
    @meta={{this.meta}}
    @testKey={{this.testKey}}
  >
    <:glyph><AkIcon @iconName='check' data-test-findingDetailCardTest-glyph /></:glyph>

    <:actions>
      {{#if this.showAction}}
        <button type='button' data-test-findingDetailCardTest-action>
          {{this.actionLabel}}
        </button>
      {{/if}}
    </:actions>

    <:default>
      <p data-test-findingDetailCardTest-body>{{this.body}}</p>
    </:default>
  </OffensiveSecurity::FindingDetail::Card>
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/card',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        title: t('offensiveSecurity.evidence'),
        meta: t('offensiveSecurity.verifierRunsCount', { count: 2 }),
        testKey: 'evidence',
        showAction: false,
        actionLabel: t('offensiveSecurity.findingDetail.downloadPatchedApk'),
        body: t('offensiveSecurity.findingDetail.noVerifierRuns'),
      });
    });

    test('it renders the title, meta, glyph and body under the test key', async function (assert) {
      await render(TEMPLATE);

      const card = SELECTORS.card('evidence');

      assert.dom(card).exists();

      assert
        .dom(`${card} ${SELECTORS.title}`)
        .hasText(t('offensiveSecurity.evidence'));

      assert
        .dom(`${card} ${SELECTORS.meta}`)
        .hasText(t('offensiveSecurity.verifierRunsCount', { count: 2 }));

      assert.dom(`${card} ${SELECTORS.glyph}`).exists();

      assert
        .dom(`${card} ${SELECTORS.body}`)
        .hasText(t('offensiveSecurity.findingDetail.noVerifierRuns'));
    });

    test('it leaves out the meta when none is given', async function (assert) {
      this.set('meta', undefined);

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(t('offensiveSecurity.evidence'));

      assert.dom(SELECTORS.meta).doesNotExist();
    });

    test('it renders the header actions the caller passes', async function (assert) {
      this.set('showAction', true);

      await render(TEMPLATE);

      assert
        .dom(`${SELECTORS.card('evidence')} ${SELECTORS.action}`)
        .hasText(t('offensiveSecurity.findingDetail.downloadPatchedApk'));
    });

    test('it renders no header actions when the caller passes none', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.action).doesNotExist();
    });
  }
);
