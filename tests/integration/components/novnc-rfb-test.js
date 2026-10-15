import { render, settled } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import {
  RfbStubWebSocket,
  RfbStubResizeObserver,
  rfbReplaceGlobal,
  rfbCaptureInstances,
} from 'irene/tests/helpers/rfb-stubs';

const SEL = {
  container: '[data-test-NovncRfb-canvasContainer]',
  canvas: '[data-test-NovncRfb-canvasContainer] canvas',
};

const TEMPLATE = hbs`
  <NovncRfb
    @deviceFarmURL={{this.deviceFarmURL}}
    @allowInteraction={{this.allowInteraction}}
    @containCanvas={{this.containCanvas}}
    @highQuality={{this.highQuality}}
  />
`;

module('Integration | Component | novnc-rfb', function (hooks) {
  setupRenderingTest(hooks);

  hooks.beforeEach(function () {
    this.setProperties({
      deviceFarmURL: null,
      allowInteraction: false,
      containCanvas: false,
      highQuality: false,
    });
  });

  test('renders the canvas container', async function (assert) {
    await render(TEMPLATE);

    assert.dom(SEL.container).exists();
  });

  test('reflects @containCanvas on data-contain-canvas', async function (assert) {
    this.set('containCanvas', true);

    await render(TEMPLATE);

    assert.dom(SEL.container).hasAttribute('data-contain-canvas', 'true');

    this.set('containCanvas', false);
    await settled();

    assert.dom(SEL.container).hasAttribute('data-contain-canvas', 'false');
  });

  test.each(
    'toggles the no-interaction class with @allowInteraction',
    [
      { allowInteraction: false, hasNoInteraction: true },
      { allowInteraction: true, hasNoInteraction: false },
    ],
    async function (assert, { allowInteraction, hasNoInteraction }) {
      this.set('allowInteraction', allowInteraction);

      await render(TEMPLATE);

      if (hasNoInteraction) {
        assert.dom(SEL.container).hasClass(/no-interaction/);
      } else {
        assert.dom(SEL.container).doesNotHaveClass(/no-interaction/);
      }
    }
  );

  test('does not connect when @deviceFarmURL is null', async function (assert) {
    await render(TEMPLATE);

    assert.dom(SEL.canvas).doesNotExist();
  });

  test.each(
    'passes @highQuality to the connection as the noVNC quality level',
    [
      { highQuality: true, qualityLevel: 9 },
      { highQuality: false, qualityLevel: 6 },
    ],
    async function (assert, { highQuality, qualityLevel }) {
      const rfbInstances = [];
      RfbStubWebSocket.sockets = [];

      const restores = [
        rfbReplaceGlobal('WebSocket', RfbStubWebSocket),
        rfbReplaceGlobal('ResizeObserver', RfbStubResizeObserver),
        rfbCaptureInstances(rfbInstances),
      ];

      this.setProperties({
        deviceFarmURL: 'ws://device-farm.test/socket',
        highQuality,
      });

      await render(TEMPLATE);

      restores.forEach((restore) => restore());

      assert.strictEqual(rfbInstances.length, 1);
      assert.strictEqual(rfbInstances[0].qualityLevel, qualityLevel);
    }
  );
});
