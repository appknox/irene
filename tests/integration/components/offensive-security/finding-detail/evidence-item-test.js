import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  evi: '[data-test-offensiveSecurity-findingDetail-evi]',
  identifier: '[data-test-offensiveSecurity-findingDetail-eviId]',
  name: '[data-test-offensiveSecurity-findingDetail-eviName]',
  caption: '[data-test-offensiveSecurity-findingDetail-eviCaption]',
  code: '[data-test-offensiveSecurity-findingDetail-eviCode]',
  extra: '[data-test-findingDetailEvidenceItemTest-extra]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::EvidenceItem
    @identifier={{this.identifier}}
    @name={{this.name}}
    @caption={{this.caption}}
    @code={{this.code}}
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
        caption: 'o.im.p',
        code: 'apktool/smali/o/im.smali',
        extra: null,
      });
    });

    // ─── Content ───────────────────────────────────────────────────────────────

    test('it renders every piece it is given', async function (assert) {
      this.set('extra', 'Stack (3 frames)');

      await render(TEMPLATE);

      assert.dom(SELECTORS.evi).exists({ count: 1 });
      assert.dom(SELECTORS.identifier).hasText('file-exists');
      assert.dom(SELECTORS.name).hasText('/system/xbin/su');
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
  }
);
