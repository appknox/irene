import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import { parseOffsecStack } from 'irene/utils/offsec-backtrace';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  stack: '[data-test-offensiveSecurity-findingDetail-stack]',
  title: '[data-test-offensiveSecurity-findingDetail-stackTitle]',
  frame: '[data-test-offensiveSecurity-findingDetail-frame]',
  location: '[data-test-offensiveSecurity-findingDetail-frameLocation]',
  appFrame: '[data-test-offensiveSecurity-findingDetail-appFrame]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::StackFrames @frames={{this.frames}} />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/stack-frames',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    test('it renders nothing for a trigger without a stack', async function (assert) {
      this.set('frames', []);

      await render(TEMPLATE);

      assert.dom(SELECTORS.stack).doesNotExist();
    });

    test('it lists every frame with its owner and marks the app frame', async function (assert) {
      const frames = parseOffsecStack(
        [
          'Foundation!-[NSFileManager fileExistsAtPath:]',
          'Agrivita!0xea8cc',
          'Agrivita!0xea9f0',
        ],
        'Agrivita!0xea8cc'
      );

      this.set('frames', frames);

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(
        t('offensiveSecurity.findingDetail.stackFrames', {
          count: frames.length,
        })
      );

      const rows = findAll(SELECTORS.frame);

      assert.strictEqual(rows.length, frames.length);

      frames.forEach((frame, i) => {
        assert
          .dom(rows[i])
          .hasAttribute(
            'data-test-offensiveSecurity-findingDetail-frame',
            frame.owner
          )
          .containsText(`${frame.module}${frame.separator}${frame.location}`);

        assert.dom(SELECTORS.location, rows[i]).hasText(frame.location);

        if (frame.isAppFrame) {
          assert
            .dom(SELECTORS.appFrame, rows[i])
            .hasText(t('offensiveSecurity.findingDetail.appFrame'));
        } else {
          assert.dom(SELECTORS.appFrame, rows[i]).doesNotExist();
        }
      });

      assert.dom(SELECTORS.appFrame).exists({ count: 1 });
    });
  }
);
