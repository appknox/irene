import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  evi: '[data-test-offensiveSecurity-findingDetail-evi]',
  identifier: '[data-test-offensiveSecurity-findingDetail-eviId]',
  name: '[data-test-offensiveSecurity-findingDetail-eviName]',
  surface: '[data-test-offensiveSecurity-findingDetail-eviSurface]',
  caption: '[data-test-offensiveSecurity-findingDetail-eviCaption]',
  code: '[data-test-offensiveSecurity-findingDetail-eviCode]',
  ok: '[data-test-offensiveSecurity-findingDetail-eviOk]',
  fail: '[data-test-offensiveSecurity-findingDetail-eviFail]',
  extra: '[data-test-findingDetailEvidenceItemTest-extra]',
  shot: '[data-test-offensiveSecurity-findingDetail-eviShot]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::EvidenceItem
    @identifier={{this.identifier}}
    @name={{this.name}}
    @surface={{this.surface}}
    @ok={{this.ok}}
    @caption={{this.caption}}
    @code={{this.code}}
    @image={{this.image}}
  >
    {{#if this.extra}}
      <span data-test-findingDetailEvidenceItemTest-extra>{{this.extra}}</span>
    {{/if}}
  </OffensiveSecurity::FindingDetail::EvidenceItem>
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/evidence-item',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        identifier: 'file-exists',
        name: '/system/xbin/su',
        surface: 'java',
        ok: undefined,
        caption: 'o.im.p',
        code: 'apktool/smali/o/im.smali',
        extra: null,
        image: null,
      });
    });

    // ─── Content ───────────────────────────────────────────────────────────────

    test('it renders every piece it is given', async function (assert) {
      this.set('extra', 'Stack (3 frames)');

      await render(TEMPLATE);

      assert.dom(SELECTORS.evi).exists({ count: 1 });
      assert.dom(SELECTORS.identifier).hasText('file-exists');
      assert.dom(SELECTORS.name).hasText('/system/xbin/su');
      assert.dom(SELECTORS.surface).hasText('java');
      assert.dom(SELECTORS.caption).hasText('o.im.p');
      assert.dom(SELECTORS.code).containsText('apktool/smali/o/im.smali');
      assert
        .dom(`${SELECTORS.evi} ${SELECTORS.extra}`)
        .hasText('Stack (3 frames)');
    });

    test.each(
      'it leaves out a piece that is not given',
      [
        ['identifier', SELECTORS.identifier],
        ['name', SELECTORS.name],
        ['surface', SELECTORS.surface],
        ['caption', SELECTORS.caption],
        ['code', SELECTORS.code],
      ],
      async function (assert, [arg, selector]) {
        this.set(arg, '');

        await render(TEMPLATE);

        assert.dom(selector).doesNotExist();
        assert.dom(SELECTORS.evi).exists();
      }
    );

    // ─── Run result ────────────────────────────────────────────────────────────

    test('a passed run is marked OK', async function (assert) {
      this.set('ok', true);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.ok)
        .hasText(t('offensiveSecurity.findingDetail.evidenceOk'));

      assert.dom(SELECTORS.fail).doesNotExist();
    });

    test('a failed run is marked FAIL', async function (assert) {
      this.set('ok', false);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.fail)
        .hasText(t('offensiveSecurity.findingDetail.evidenceFail'));

      assert.dom(SELECTORS.ok).doesNotExist();
    });

    test('an item with no run result carries no mark', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.ok).doesNotExist();
      assert.dom(SELECTORS.fail).doesNotExist();
    });

    // ─── Proof screen ─────────────────────────────────────────────────────────

    test('it shows the proof screen it is given, under its caption', async function (assert) {
      this.set('image', 'data:image/png;base64,iVBORw0KGgo=');

      await render(TEMPLATE);

      assert.dom(SELECTORS.shot).exists();
      assert
        .dom(`${SELECTORS.shot} img`)
        .hasAttribute('src', 'data:image/png;base64,iVBORw0KGgo=');
      assert
        .dom(`${SELECTORS.shot} figcaption`)
        .hasText(t('offensiveSecurity.findingDetail.proofScreenCaption'));
    });

    test('it shows no proof screen without one', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.shot).doesNotExist();
    });
  }
);
