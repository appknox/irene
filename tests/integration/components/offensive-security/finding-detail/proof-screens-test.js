import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render, settled } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const PREFIX = 'data-test-offensiveSecurity-findingDetail-proofScreens';

const SELECTORS = {
  root: `[${PREFIX}]`,
  caption: `[${PREFIX}-caption]`,
  shot: (key) => `[${PREFIX}-shot="${key}"]`,
  anyShot: `[${PREFIX}-shot]`,
  shotLabel: `[${PREFIX}-shotLabel]`,
  shotCaption: `[${PREFIX}-shotCaption]`,
  image: `[${PREFIX}-image]`,
  expandBtn: `[${PREFIX}-expandBtn]`,
  backdrop: `[${PREFIX}-backdrop]`,
};

const PROOF_IMAGE = 'data:image/png;base64,UFJPT0Y=';
const BEFORE_IMAGE = 'data:image/png;base64,QkVGT1JF';
const AFTER_IMAGE = 'data:image/jpeg;base64,QUZURVI=';

const pressEscape = () =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::EvidenceSteps::ProofScreens
    @proofImage={{this.proofImage}}
    @beforeImage={{this.beforeImage}}
    @afterImage={{this.afterImage}}
  />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/evidence-steps/proof-screens',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        proofImage: PROOF_IMAGE,
        beforeImage: null,
        afterImage: null,
      });
    });

    // ─── Layout ────────────────────────────────────────────────────────────────

    test('it shows the single proof screen when there is no before/after pair', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.caption)
        .hasText(t('offensiveSecurity.findingDetail.proofScreenCaption'));
      assert.dom(SELECTORS.anyShot).exists({ count: 1 });
      assert
        .dom(`${SELECTORS.shot('proof')} ${SELECTORS.image}`)
        .hasAttribute('src', PROOF_IMAGE)
        .hasAttribute(
          'alt',
          t('offensiveSecurity.findingDetail.proofScreenCaption')
        );
      assert.dom(SELECTORS.shotLabel).doesNotExist();
    });

    test('it shows the before and after screens side by side with their labels', async function (assert) {
      this.setProperties({
        beforeImage: BEFORE_IMAGE,
        afterImage: AFTER_IMAGE,
      });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.caption)
        .hasText(t('offensiveSecurity.findingDetail.proofScreensCaption'));
      assert.dom(SELECTORS.anyShot).exists({ count: 2 });
      assert.dom(SELECTORS.shot('proof')).doesNotExist();

      const before = SELECTORS.shot('before');

      assert
        .dom(`${before} ${SELECTORS.shotLabel}`)
        .hasText(t('offensiveSecurity.findingDetail.proofBefore'));
      assert
        .dom(`${before} ${SELECTORS.image}`)
        .hasAttribute('src', BEFORE_IMAGE)
        .hasAttribute(
          'alt',
          t('offensiveSecurity.findingDetail.proofBeforeCaption')
        );
      assert
        .dom(`${before} ${SELECTORS.shotCaption}`)
        .hasText(t('offensiveSecurity.findingDetail.proofBeforeCaption'));

      const after = SELECTORS.shot('after');

      assert
        .dom(`${after} ${SELECTORS.shotLabel}`)
        .hasText(t('offensiveSecurity.findingDetail.proofAfter'));
      assert
        .dom(`${after} ${SELECTORS.image}`)
        .hasAttribute('src', AFTER_IMAGE)
        .hasAttribute(
          'alt',
          t('offensiveSecurity.findingDetail.proofAfterCaption')
        );
      assert
        .dom(`${after} ${SELECTORS.shotCaption}`)
        .hasText(t('offensiveSecurity.findingDetail.proofAfterCaption'));
    });

    test('it keeps the single screen when only one half of the pair is given', async function (assert) {
      this.set('beforeImage', BEFORE_IMAGE);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anyShot).exists({ count: 1 });
      assert
        .dom(`${SELECTORS.shot('proof')} ${SELECTORS.image}`)
        .hasAttribute('src', PROOF_IMAGE);
    });

    // ─── Expand ────────────────────────────────────────────────────────────────

    test('the expand button opens the screens over the page and closes them again', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.backdrop).doesNotExist();
      assert
        .dom(SELECTORS.expandBtn)
        .hasAria('label', t('offensiveSecurity.expandPreview'))
        .hasAttribute('title', t('offensiveSecurity.expandPreview'));

      await click(SELECTORS.expandBtn);

      assert.dom(SELECTORS.backdrop).exists().hasAria('label', t('close'));
      assert
        .dom(SELECTORS.expandBtn)
        .hasAria('label', t('offensiveSecurity.collapsePreview'))
        .hasAttribute('title', t('offensiveSecurity.collapsePreview'));

      await click(SELECTORS.expandBtn);

      assert.dom(SELECTORS.backdrop).doesNotExist();
      assert
        .dom(SELECTORS.expandBtn)
        .hasAria('label', t('offensiveSecurity.expandPreview'));
    });

    test('clicking the backdrop closes the expanded screens', async function (assert) {
      await render(TEMPLATE);

      await click(SELECTORS.expandBtn);

      assert.dom(SELECTORS.backdrop).exists();

      await click(SELECTORS.backdrop);

      assert.dom(SELECTORS.backdrop).doesNotExist();
    });

    test('Escape closes the expanded screens and does nothing while collapsed', async function (assert) {
      await render(TEMPLATE);

      pressEscape();
      await settled();

      assert.dom(SELECTORS.backdrop).doesNotExist();

      await click(SELECTORS.expandBtn);

      assert.dom(SELECTORS.backdrop).exists();

      pressEscape();
      await settled();

      assert.dom(SELECTORS.backdrop).doesNotExist();
      assert
        .dom(SELECTORS.expandBtn)
        .hasAria('label', t('offensiveSecurity.expandPreview'));
    });
  }
);
