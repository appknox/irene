import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ───────────────────────────────────────────────────────────────

const ATTRS = {
  progress: 'data-test-offensiveSecurity-newAssessment-uploadRingProgress',
  arrow: 'data-test-offensiveSecurity-newAssessment-uploadRingArrow',
};

const SELECTORS = {
  ring: '[data-test-offensiveSecurity-newAssessment-uploadRing]',
  ping: '[data-test-offensiveSecurity-newAssessment-uploadRingPing]',
  progress: '[data-test-offensiveSecurity-newAssessment-uploadRingProgress]',
  arrow: '[data-test-offensiveSecurity-newAssessment-uploadRingArrow]',
  complete: '[data-test-offensiveSecurity-newAssessment-dropzoneComplete]',
};

// ─── Template ────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::NewAssessment::UploadDropzone::Ring
  @isDragActive={{this.isDragActive}}
  @isUploading={{this.isUploading}}
  @progress={{this.progress}}
/>`;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const RING_STATES = [
  {
    isDragActive: false,
    isUploading: false,
    progress: 0,
    ping: false,
    progressState: 'hidden',
    arrow: 'idle',
  },
  {
    isDragActive: true,
    isUploading: false,
    progress: 0,
    ping: true,
    progressState: 'hidden',
    arrow: 'moving',
  },
  {
    isDragActive: false,
    isUploading: true,
    progress: 0,
    ping: true,
    progressState: 'hidden',
    arrow: 'moving',
  },
  {
    isDragActive: false,
    isUploading: true,
    progress: 40,
    ping: true,
    progressState: 'shown',
    arrow: 'moving',
  },
  {
    isDragActive: false,
    isUploading: true,
    progress: 100,
    ping: false,
    progressState: 'shown',
    arrow: null,
  },
  {
    isDragActive: true,
    isUploading: true,
    progress: 100,
    ping: false,
    progressState: 'shown',
    arrow: null,
  },
  {
    isDragActive: false,
    isUploading: false,
    progress: 100,
    ping: false,
    progressState: 'shown',
    arrow: 'idle',
  },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function assertArrow(assert, state) {
  if (state) {
    assert.dom(SELECTORS.arrow).hasAttribute(ATTRS.arrow, state);
    assert.dom(SELECTORS.complete).doesNotExist();
  } else {
    assert.dom(SELECTORS.arrow).doesNotExist();
    assert.dom(SELECTORS.complete).exists();
  }
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/new-assessment/upload-dropzone/ring',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        isDragActive: false,
        isUploading: false,
        progress: 0,
      });
    });

    // ─── Ring states ───────────────────────────────────────────────────────────

    test.each(
      'it renders the ping, progress arc and centre icon for each drag and upload state',
      RING_STATES,
      async function (
        assert,
        { isDragActive, isUploading, progress, ping, progressState, arrow }
      ) {
        this.setProperties({ isDragActive, isUploading, progress });

        await render(TEMPLATE);

        assert.dom(SELECTORS.ring).hasAttribute('aria-hidden', 'true');
        assert.dom(SELECTORS.ping)[ping ? 'exists' : 'doesNotExist']();
        assert
          .dom(SELECTORS.progress)
          .hasAttribute(ATTRS.progress, progressState);

        assertArrow(assert, arrow);
      }
    );

    // ─── Progress updates ──────────────────────────────────────────────────────

    test('it moves from idle to uploading to complete as the args change', async function (assert) {
      assert.expect(12);

      await render(TEMPLATE);

      assert.dom(SELECTORS.ping).doesNotExist();
      assert.dom(SELECTORS.progress).hasAttribute(ATTRS.progress, 'hidden');
      assertArrow(assert, 'idle');

      this.setProperties({ isUploading: true, progress: 60 });

      assert.dom(SELECTORS.ping).exists();
      assert.dom(SELECTORS.progress).hasAttribute(ATTRS.progress, 'shown');
      assertArrow(assert, 'moving');

      this.set('progress', 100);

      assert.dom(SELECTORS.ping).doesNotExist();
      assert.dom(SELECTORS.progress).hasAttribute(ATTRS.progress, 'shown');
      assertArrow(assert, null);
    });
  }
);
