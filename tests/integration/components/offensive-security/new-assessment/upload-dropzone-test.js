import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import {
  dragAndDrop,
  dragEnter,
  dragLeave,
  selectFiles,
} from 'ember-file-upload/test-support';

// ─── Selectors ───────────────────────────────────────────────────────────────

const ATTRS = {
  march: 'data-test-offensiveSecurity-newAssessment-dropzoneMarch',
  ringArrow: 'data-test-offensiveSecurity-newAssessment-uploadRingArrow',
  ringProgress: 'data-test-offensiveSecurity-newAssessment-uploadRingProgress',
};

const SELECTORS = {
  dropzone: '[data-test-offensiveSecurity-newAssessment-dropzone]',
  fileInput: '[data-test-offensiveSecurity-newAssessment-fileInput]',
  title: '[data-test-offensiveSecurity-newAssessment-dropzoneTitle]',
  notice: '[data-test-offensiveSecurity-newAssessment-dropzoneNotice]',
  march: '[data-test-offensiveSecurity-newAssessment-dropzoneMarch]',
  progressBar: '[data-test-offensiveSecurity-newAssessment-uploadProgressBar]',
  percentage:
    '[data-test-offensiveSecurity-newAssessment-uploadProgressPercentage]',
  ringPing: '[data-test-offensiveSecurity-newAssessment-uploadRingPing]',
  ringArrow: '[data-test-offensiveSecurity-newAssessment-uploadRingArrow]',
  ringProgress:
    '[data-test-offensiveSecurity-newAssessment-uploadRingProgress]',
  complete: '[data-test-offensiveSecurity-newAssessment-dropzoneComplete]',
};

// ─── Template ────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::NewAssessment::UploadDropzone
  @queueName={{this.queueName}}
  @isUploading={{this.isUploading}}
  @progress={{this.progress}}
  @fileName={{this.fileName}}
  @onFileAdded={{this.onFileAdded}}
/>`;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const FILE_NAME = 'my-app.apk';

function buildApk() {
  return new File(['apk-bytes'], FILE_NAME, {
    type: 'application/vnd.android.package-archive',
  });
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/new-assessment/upload-dropzone',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        queueName: 'offsecDropzoneTest',
        isUploading: false,
        progress: 0,
        fileName: undefined,
        addedFiles: [],
        onFileAdded: (file) =>
          this.set('addedFiles', [...this.addedFiles, file]),
      });
    });

    // ─── Idle ──────────────────────────────────────────────────────────────────

    test.each(
      'it renders the idle prompt when no upload is running',
      [{ progress: 0 }, { progress: 100 }],
      async function (assert, { progress }) {
        this.set('progress', progress);

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.title)
          .hasText(t('offensiveSecurity.dropAppToBrowse'));
        assert
          .dom(SELECTORS.notice)
          .hasText(t('offensiveSecurity.dropAppNotice'));
        assert.dom(SELECTORS.fileInput).hasAttribute('type', 'file');
        assert
          .dom(SELECTORS.fileInput)
          .hasAttribute('accept', '.apk,.ipa,.aab');

        assert.dom(SELECTORS.progressBar).doesNotExist();
        assert.dom(SELECTORS.percentage).doesNotExist();
        assert.dom(SELECTORS.march).doesNotExist();
        assert.dom(SELECTORS.complete).doesNotExist();
        assert.dom(SELECTORS.ringArrow).hasAttribute(ATTRS.ringArrow, 'idle');
      }
    );

    // ─── Uploading ─────────────────────────────────────────────────────────────

    test('it renders the file name, progress bar and marching border while uploading', async function (assert) {
      this.setProperties({
        isUploading: true,
        progress: 45,
        fileName: FILE_NAME,
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(`${t('uploading')} ${FILE_NAME}`);
      assert.dom(SELECTORS.notice).doesNotExist();

      assert.dom(SELECTORS.progressBar).hasAttribute('role', 'progressbar');
      assert.dom(SELECTORS.progressBar).hasAttribute('aria-valuenow', '45');
      assert.dom(SELECTORS.progressBar).hasAttribute('aria-valuemin', '0');
      assert.dom(SELECTORS.progressBar).hasAttribute('aria-valuemax', '100');
      assert.dom(SELECTORS.percentage).hasText('45%');

      assert.dom(SELECTORS.march).hasAttribute(ATTRS.march, 'marching');
      assert
        .dom(SELECTORS.ringProgress)
        .hasAttribute(ATTRS.ringProgress, 'shown');
      assert.dom(SELECTORS.ringArrow).hasAttribute(ATTRS.ringArrow, 'moving');
      assert.dom(SELECTORS.complete).doesNotExist();
    });

    test('it renders only the uploading label when the file name is missing', async function (assert) {
      this.setProperties({ isUploading: true, progress: 10 });

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(t('uploading'));
      assert.dom(SELECTORS.percentage).hasText('10%');
    });

    // ─── Complete ──────────────────────────────────────────────────────────────

    test('it switches to the complete state when the progress reaches 100', async function (assert) {
      this.setProperties({
        isUploading: true,
        progress: 80,
        fileName: FILE_NAME,
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(`${t('uploading')} ${FILE_NAME}`);
      assert.dom(SELECTORS.march).hasAttribute(ATTRS.march, 'marching');
      assert.dom(SELECTORS.complete).doesNotExist();

      this.set('progress', 100);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.uploadComplete'));
      assert.dom(SELECTORS.march).hasAttribute(ATTRS.march, 'stopped');
      assert.dom(SELECTORS.progressBar).hasAttribute('aria-valuenow', '100');
      assert.dom(SELECTORS.percentage).hasText('100%');
      assert.dom(SELECTORS.complete).exists();
      assert.dom(SELECTORS.ringArrow).doesNotExist();
    });

    // ─── Adding a file ─────────────────────────────────────────────────────────

    test('selecting a file passes it to @onFileAdded', async function (assert) {
      await render(TEMPLATE);

      assert.strictEqual(this.addedFiles.length, 0);

      await selectFiles(SELECTORS.fileInput, buildApk());

      assert.strictEqual(this.addedFiles.length, 1);
      assert.strictEqual(this.addedFiles[0].name, FILE_NAME);
      assert.strictEqual(this.addedFiles[0].size, buildApk().size);
    });

    test('dropping a file passes it to @onFileAdded', async function (assert) {
      await render(TEMPLATE);

      assert.strictEqual(this.addedFiles.length, 0);

      await dragAndDrop(SELECTORS.dropzone, buildApk());

      assert.strictEqual(this.addedFiles.length, 1);
      assert.strictEqual(this.addedFiles[0].name, FILE_NAME);
    });

    test('dragging a file over the dropzone wakes the ring until it leaves', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.ringPing).doesNotExist();
      assert.dom(SELECTORS.ringArrow).hasAttribute(ATTRS.ringArrow, 'idle');

      await dragEnter(SELECTORS.dropzone, buildApk());

      assert.dom(SELECTORS.ringPing).exists();
      assert.dom(SELECTORS.ringArrow).hasAttribute(ATTRS.ringArrow, 'moving');

      await dragLeave(SELECTORS.dropzone, buildApk());

      assert.dom(SELECTORS.ringPing).doesNotExist();
      assert.dom(SELECTORS.ringArrow).hasAttribute(ATTRS.ringArrow, 'idle');
      assert.strictEqual(this.addedFiles.length, 0);
    });
  }
);
