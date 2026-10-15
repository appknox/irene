import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import {
  click,
  fillIn,
  find,
  render,
  settled,
  waitFor,
  waitUntil,
} from '@ember/test-helpers';
import { selectFiles } from 'ember-file-upload/test-support';
import { hbs } from 'ember-cli-htmlbars';
import { Response } from 'miragejs';
import Service from '@ember/service';

// ─── Stubs ───────────────────────────────────────────────────────────────────

class NotificationsStub extends Service {
  errorMsg = null;
  successMsg = null;

  error(msg) {
    this.errorMsg = msg;
  }

  success(msg) {
    this.successMsg = msg;
  }
}

class RouterStub extends Service {
  handlers = new Map();
  transitionedTo = null;
  transitionModels = [];

  listenersFor(name) {
    return this.handlers.get(name) ?? [];
  }

  on(name, handler) {
    this.handlers.set(name, [...this.listenersFor(name), handler]);
  }

  off(name, handler) {
    this.handlers.set(
      name,
      this.listenersFor(name).filter((h) => h !== handler)
    );
  }

  transitionTo(route, ...models) {
    this.transitionedTo = route;
    this.transitionModels = models;
  }

  navigate(transition) {
    this.listenersFor('routeWillChange').forEach((handler) =>
      handler(transition)
    );
  }
}

class FakeTransition {
  isAborted = false;
  isRetried = false;

  abort() {
    this.isAborted = true;
  }

  retry() {
    this.isRetried = true;
  }
}

// ─── Selectors ───────────────────────────────────────────────────────────────

const ATTRS = {
  stepMarker: 'data-test-offensiveSecurity-newAssessment-stepMarker',
  summaryItem: 'data-test-offensiveSecurity-newAssessment-summaryItem',
};

const SELECTORS = {
  title: '[data-test-offensiveSecurity-newAssessment-title]',
  subtitle: '[data-test-offensiveSecurity-newAssessment-subtitle]',
  stepMarker: (step) =>
    `[data-test-offensiveSecurity-newAssessment-step="${step}"] [data-test-offensiveSecurity-newAssessment-stepMarker]`,

  uploadStepTitle:
    '[data-test-offensiveSecurity-newAssessment-uploadStepTitle]',
  uploadStepSubtitle:
    '[data-test-offensiveSecurity-newAssessment-uploadStepSubtitle]',
  dropzoneTitle: '[data-test-offensiveSecurity-newAssessment-dropzoneTitle]',
  fileInput: '[data-test-offensiveSecurity-newAssessment-fileInput]',
  progressBar: '[data-test-offensiveSecurity-newAssessment-uploadProgressBar]',

  uploadedBuildCard:
    '[data-test-offensiveSecurity-newAssessment-uploadedBuildCard]',
  uploadedBuildLabel:
    '[data-test-offensiveSecurity-newAssessment-uploadedBuildLabel]',
  uploadedFilename:
    '[data-test-offensiveSecurity-newAssessment-uploadedFilename]',
  uploadedFileSize:
    '[data-test-offensiveSecurity-newAssessment-uploadedFileSize]',
  changeBuildBtn: '[data-test-offensiveSecurity-newAssessment-changeBuildBtn]',

  typeLocked:
    '[data-test-offensiveSecurity-newAssessment-assessmentTypeLocked]',
  typeLockedTitle:
    '[data-test-offensiveSecurity-newAssessment-assessmentTypeLockedTitle]',
  typeLockedNote:
    '[data-test-offensiveSecurity-newAssessment-assessmentTypeLockedNote]',
  typeCard: '[data-test-offensiveSecurity-newAssessment-assessmentTypeCard]',
  typeOption: (type) =>
    `[data-test-offensiveSecurity-newAssessment-card${type}]`,
  typeRadio: (type) =>
    `[data-test-offensiveSecurity-newAssessment-radio${type}]`,

  credentialsLocked:
    '[data-test-offensiveSecurity-newAssessment-credentialsLocked]',
  credentialsLockedTitle:
    '[data-test-offensiveSecurity-newAssessment-credentialsLockedTitle]',
  credentialsLockedNote:
    '[data-test-offensiveSecurity-newAssessment-credentialsLockedNote]',
  credentialsCard:
    '[data-test-offensiveSecurity-newAssessment-credentialsCard]',
  credentialsOptionalChip:
    '[data-test-offensiveSecurity-newAssessment-credentialsOptionalChip]',
  addFirstCredentialBtn:
    '[data-test-offensiveSecurity-newAssessment-addFirstCredentialBtn]',
  addRoleBtn: '[data-test-offensiveSecurity-newAssessment-addRoleBtn]',
  credRole: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credRole="${i}"]`,
  credUsername: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credUsername="${i}"]`,
  credPassword: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credPassword="${i}"]`,
  removeCredBtn: (i) =>
    `[data-test-offensiveSecurity-newAssessment-removeCredBtn="${i}"]`,
  credentialRowError: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credentialRowError="${i}"]`,
  anyCredentialRowError:
    '[data-test-offensiveSecurity-newAssessment-credentialRowError]',

  summaryBuild: '[data-test-offensiveSecurity-newAssessment-summaryBuild]',
  summaryType: '[data-test-offensiveSecurity-newAssessment-summaryType]',
  summaryCredentials:
    '[data-test-offensiveSecurity-newAssessment-summaryCredentials]',
  summaryItemValue:
    '[data-test-offensiveSecurity-newAssessment-summaryItemValue]',
  summaryItemSub: '[data-test-offensiveSecurity-newAssessment-summaryItemSub]',
  beginBtn: '[data-test-offensiveSecurity-newAssessment-beginAssessmentBtn]',
  beginHelp: '[data-test-offensiveSecurity-newAssessment-beginAssessmentHelp]',

  confirmDescription: '[data-test-confirmbox-description]',
  confirmBtn: '[data-test-confirmbox-confirmBtn]',
  cancelBtn: '[data-test-confirmbox-cancelBtn]',
};

// ─── Template ────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  {{#if this.isPageShown}}
    <OffensiveSecurity::NewAssessment />
  {{/if}}
`;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const UPLOAD_APP_URL = '/organizations/:id/offsec/upload_app';
const SIGNED_UPLOAD_URL = '/:fileKey/s3_upload_file';
const SCANS_URL = '/v2/offsec/scans';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;
const TEN_MB = 10 * 1024 * 1024;

const FILE_NAME = 'my-app.apk';
const SERVER_DETAIL = 'Upload limit reached for this organization';

const AUDITOR = {
  role: '  Security Auditor ',
  username: ' audit@example.com ',
  password: ' SuperSecret123 ',
};

const ADMIN = {
  role: 'Admin',
  username: 'admin@example.com',
  password: 'Secret123!',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function createGate() {
  const gate = {};

  gate.promise = new Promise((resolve) => {
    gate.open = resolve;
  });

  return gate;
}

function buildApk(name = FILE_NAME) {
  return new File(['apk-bytes'], name, {
    type: 'application/vnd.android.package-archive',
  });
}

function seedUploadedApp(context, { name = FILE_NAME, size = TEN_MB } = {}) {
  const store = context.owner.lookup('service:store');
  const uploadItem = store.push(
    store.normalize('upload-app', context.uploadApp)
  );

  context.service.setUploadedApp({ uploadItem, file: { name, size } });
}

function serveScans(schema) {
  const results = schema.offsecScans.all().models.map((scan) => scan.toJSON());

  return { count: results.length, next: null, previous: null, results };
}

async function fillCredential(index, { role, username, password }) {
  await fillIn(SELECTORS.credRole(index), role);
  await fillIn(SELECTORS.credUsername(index), username);
  await fillIn(SELECTORS.credPassword(index), password);
}

function assertStepMarkers(assert, states) {
  states.forEach((state, index) => {
    assert
      .dom(SELECTORS.stepMarker(index + 1))
      .hasAttribute(ATTRS.stepMarker, state);
  });
}

function assertSummaryItem(assert, selector, { state, value }) {
  assert.dom(selector).hasAttribute(ATTRS.summaryItem, state);
  assert.dom(SELECTORS.summaryItemValue, find(selector)).hasText(value);
}

function dispatchBeforeUnload(context) {
  const event = new Event('beforeunload', { cancelable: true });

  context.owner.lookup('service:browser/window').dispatchEvent(event);

  return event;
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/new-assessment',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(async function () {
      this.owner.register('service:notifications', NotificationsStub);
      this.owner.unregister('service:router');
      this.owner.register('service:router', RouterStub);

      this.server.createList('organization', 1);

      await this.owner.lookup('service:organization').load();

      const uploadApp = this.server.create('upload-app').toJSON();

      this.server.create('offsec-scan', {
        created_at: new Date(Date.now() - DAY).toISOString(),
      });

      const startedScan = this.server.create('offsec-scan', {
        created_at: new Date(Date.now() + MINUTE).toISOString(),
      });

      const uploadAppQueries = [];
      const binaryUploads = [];
      const beginBodies = [];

      this.server.get('/submissions', () => []);
      this.server.get(SCANS_URL, serveScans);

      this.server.get(UPLOAD_APP_URL, (schema, request) => {
        uploadAppQueries.push(request.queryParams);

        return uploadApp;
      });

      this.server.put(SIGNED_UPLOAD_URL, (schema, request) => {
        binaryUploads.push(request.url);

        return new Response(200);
      });

      this.server.post(UPLOAD_APP_URL, (schema, request) => {
        beginBodies.push(JSON.parse(request.requestBody));

        return uploadApp;
      });

      this.setProperties({
        isPageShown: true,
        uploadApp,
        startedScan,
        uploadAppQueries,
        binaryUploads,
        beginBodies,
        service: this.owner.lookup('service:offsec-new-assessment'),
        router: this.owner.lookup('service:router'),
        notify: this.owner.lookup('service:notifications'),
        realtime: this.owner.lookup('service:realtime'),
      });
    });

    // ─── Before a build is uploaded ────────────────────────────────────────────

    test('it renders the upload step with the later steps locked when no build is uploaded', async function (assert) {
      assert.expect(23);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.startNewAssessment'));
      assert
        .dom(SELECTORS.subtitle)
        .hasText(t('offensiveSecurity.startNewAssessmentSubtitle'));

      assert
        .dom(SELECTORS.uploadStepTitle)
        .hasText(t('offensiveSecurity.uploadBuild'));
      assert
        .dom(SELECTORS.uploadStepSubtitle)
        .hasText(t('offensiveSecurity.uploadBuildSubtitle'));
      assert
        .dom(SELECTORS.dropzoneTitle)
        .hasText(t('offensiveSecurity.dropAppToBrowse'));
      assert.dom(SELECTORS.uploadedBuildCard).doesNotExist();

      assertStepMarkers(assert, ['current', 'upcoming', 'upcoming']);
      assert.dom(SELECTORS.stepMarker(1)).hasText('1');
      assert.dom(SELECTORS.stepMarker(2)).hasText('2');
      assert.dom(SELECTORS.stepMarker(3)).hasText('3');

      assert
        .dom(SELECTORS.typeLockedTitle)
        .hasText(t('offensiveSecurity.assessmentType'));
      assert
        .dom(SELECTORS.typeLockedNote)
        .hasText(t('offensiveSecurity.assessmentTypeLockedNote'));
      assert
        .dom(SELECTORS.credentialsLockedTitle)
        .hasText(t('offensiveSecurity.testCredentials'));
      assert
        .dom(SELECTORS.credentialsLockedNote)
        .hasText(t('offensiveSecurity.testCredentialsLockedNote'));
      assert.dom(SELECTORS.typeCard).doesNotExist();
      assert.dom(SELECTORS.credentialsCard).doesNotExist();

      assertSummaryItem(assert, SELECTORS.summaryBuild, {
        state: 'locked',
        value: t('offensiveSecurity.noBuildYet'),
      });
      assert.dom(SELECTORS.beginBtn).isDisabled();
      assert
        .dom(SELECTORS.beginHelp)
        .hasText(t('offensiveSecurity.uploadBuildToContinue'));
      assert.dom(SELECTORS.confirmDescription).doesNotExist();
    });

    // ─── After a build is uploaded ─────────────────────────────────────────────

    test('it shows the uploaded build and unlocks the type and credentials steps', async function (assert) {
      assert.expect(19);

      seedUploadedApp(this);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.subtitle)
        .hasText(t('offensiveSecurity.startNewAssessmentReadySubtitle'));

      assert
        .dom(SELECTORS.uploadedBuildLabel)
        .hasText(t('offensiveSecurity.uploadBuild'));
      assert.dom(SELECTORS.uploadedFilename).hasText(FILE_NAME);
      assert.dom(SELECTORS.uploadedFilename).hasAttribute('title', FILE_NAME);
      assert.dom(SELECTORS.uploadedFileSize).hasText('10.0 MB');
      assert
        .dom(SELECTORS.changeBuildBtn)
        .hasText(t('offensiveSecurity.changeBuild'));
      assert.dom(SELECTORS.dropzoneTitle).doesNotExist();
      assert.dom(SELECTORS.uploadStepTitle).doesNotExist();

      assertStepMarkers(assert, ['done', 'done', 'upcoming']);

      assert.dom(SELECTORS.typeCard).exists();
      assert.dom(SELECTORS.credentialsCard).exists();
      assert.dom(SELECTORS.typeLocked).doesNotExist();
      assert.dom(SELECTORS.credentialsLocked).doesNotExist();

      assertSummaryItem(assert, SELECTORS.summaryBuild, {
        state: 'done',
        value: FILE_NAME,
      });
      assert.dom(SELECTORS.beginBtn).isNotDisabled();
      assert
        .dom(SELECTORS.beginHelp)
        .hasText(t('offensiveSecurity.beginAssessmentHelp'));
    });

    test.each(
      'it formats the uploaded build size',
      [
        { size: 0, text: '0 B' },
        { size: 512, text: '512.0 B' },
        { size: 5000, text: '4.9 KB' },
        { size: TEN_MB, text: '10.0 MB' },
        { size: 2 * 1024 * 1024 * 1024, text: '2.0 GB' },
      ],
      async function (assert, { size, text }) {
        seedUploadedApp(this, { size });

        await render(TEMPLATE);

        assert.dom(SELECTORS.uploadedFileSize).hasText(text);
      }
    );

    test.each(
      'it tells iOS builds from Android builds by the .ipa extension',
      [
        { name: 'bank.ipa', platformKey: 'ios' },
        { name: 'BANK.IPA', platformKey: 'ios' },
        { name: 'app.apk', platformKey: 'android' },
        { name: 'app.aab', platformKey: 'android' },
        { name: 'ipa-viewer.apk', platformKey: 'android' },
      ],
      async function (assert, { name, platformKey }) {
        seedUploadedApp(this, { name });

        await render(TEMPLATE);

        assertSummaryItem(assert, SELECTORS.summaryBuild, {
          state: 'done',
          value: name,
        });
        assert
          .dom(SELECTORS.summaryItemSub, find(SELECTORS.summaryBuild))
          .hasText(
            t('offensiveSecurity.uploadedBuildMeta', {
              size: '10.0 MB',
              platform: t(platformKey),
            })
          );
      }
    );

    test('Change build clears the build and its credential rows and returns to the dropzone', async function (assert) {
      assert.expect(15);

      seedUploadedApp(this);
      this.service.addCredential();
      this.service.updateCredential(0, 'role', 'Admin');

      await render(TEMPLATE);

      assert.true(this.service.hasIncompleteCredential);
      assert.dom(SELECTORS.uploadedFilename).hasText(FILE_NAME);
      assertStepMarkers(assert, ['done', 'done', 'current']);

      await click(SELECTORS.changeBuildBtn);

      assert.false(this.service.hasUploadedApp);
      assert.strictEqual(this.service.credentials.length, 0);
      assert.dom(SELECTORS.uploadedBuildCard).doesNotExist();
      assert
        .dom(SELECTORS.dropzoneTitle)
        .hasText(t('offensiveSecurity.dropAppToBrowse'));
      assert.dom(SELECTORS.typeLocked).exists();
      assert.dom(SELECTORS.credentialsLocked).exists();
      assertStepMarkers(assert, ['current', 'upcoming', 'upcoming']);
      assert.dom(SELECTORS.beginBtn).isDisabled();
    });

    // ─── Steps working together ────────────────────────────────────────────────

    test('the summary follows the type and credentials chosen in the steps', async function (assert) {
      assert.expect(15);

      seedUploadedApp(this, { name: 'bank.ipa' });

      await render(TEMPLATE);

      assertSummaryItem(assert, SELECTORS.summaryBuild, {
        state: 'done',
        value: 'bank.ipa',
      });
      assert
        .dom(SELECTORS.summaryItemSub, find(SELECTORS.summaryBuild))
        .hasText(
          t('offensiveSecurity.uploadedBuildMeta', {
            size: '10.0 MB',
            platform: t('ios'),
          })
        );
      assertSummaryItem(assert, SELECTORS.summaryType, {
        state: 'done',
        value: t('offensiveSecurity.comprehensiveTitle'),
      });

      await click(SELECTORS.typeRadio('Resilience'));

      assertSummaryItem(assert, SELECTORS.summaryType, {
        state: 'done',
        value: t('offensiveSecurity.resilienceTitle'),
      });
      assertSummaryItem(assert, SELECTORS.summaryCredentials, {
        state: 'optional',
        value: t('offensiveSecurity.noneAdded'),
      });

      await click(SELECTORS.addFirstCredentialBtn);
      await fillCredential(0, ADMIN);

      assertSummaryItem(assert, SELECTORS.summaryCredentials, {
        state: 'done',
        value: t('offensiveSecurity.credentialsAdded', { count: 1 }),
      });
      assert
        .dom(SELECTORS.summaryItemSub, find(SELECTORS.summaryCredentials))
        .hasText(ADMIN.role);
      assertStepMarkers(assert, ['done', 'done', 'done']);
    });

    test('credentials stay optional when switching between assessment types', async function (assert) {
      seedUploadedApp(this);

      await render(TEMPLATE);

      assert.dom(SELECTORS.credentialsOptionalChip).hasText(t('optional'));
      assert.dom(SELECTORS.beginBtn).isNotDisabled();

      await click(SELECTORS.typeOption('Resilience'));

      assert.strictEqual(this.service.assessmentType, 'resilience');
      assert.dom(SELECTORS.credentialsOptionalChip).hasText(t('optional'));
      assert.dom(SELECTORS.beginBtn).isNotDisabled();

      await click(SELECTORS.typeOption('Comprehensive'));

      assert.strictEqual(this.service.assessmentType, 'comprehensive');
      assert.dom(SELECTORS.credentialsOptionalChip).hasText(t('optional'));
      assert.dom(SELECTORS.beginBtn).isNotDisabled();
    });

    test('the credentials step is current for a partly filled row and done once it is complete', async function (assert) {
      assert.expect(16);

      seedUploadedApp(this);

      await render(TEMPLATE);
      await click(SELECTORS.addFirstCredentialBtn);

      assertStepMarkers(assert, ['done', 'done', 'upcoming']);
      assert.dom(SELECTORS.beginBtn).isNotDisabled();

      await fillIn(SELECTORS.credUsername(0), ADMIN.username);

      assertStepMarkers(assert, ['done', 'done', 'current']);
      assert
        .dom(SELECTORS.credentialRowError(0))
        .hasText(t('offensiveSecurity.credentialRowIncomplete'));
      assert.dom(SELECTORS.beginBtn).isDisabled();
      assert
        .dom(SELECTORS.summaryCredentials)
        .hasAttribute(ATTRS.summaryItem, 'todo');

      await fillIn(SELECTORS.credRole(0), ADMIN.role);
      await fillIn(SELECTORS.credPassword(0), ADMIN.password);

      assertStepMarkers(assert, ['done', 'done', 'done']);
      assert.dom(SELECTORS.anyCredentialRowError).doesNotExist();
      assert.dom(SELECTORS.beginBtn).isNotDisabled();
      assert
        .dom(SELECTORS.summaryCredentials)
        .hasAttribute(ATTRS.summaryItem, 'done');
    });

    test('removing a partly filled row unblocks Begin', async function (assert) {
      assert.expect(9);

      seedUploadedApp(this);

      await render(TEMPLATE);
      await click(SELECTORS.addFirstCredentialBtn);
      await fillIn(SELECTORS.credUsername(0), ADMIN.username);

      assert.dom(SELECTORS.beginBtn).isDisabled();
      assertStepMarkers(assert, ['done', 'done', 'current']);

      await click(SELECTORS.removeCredBtn(0));

      assert.dom(SELECTORS.anyCredentialRowError).doesNotExist();
      assert.dom(SELECTORS.beginBtn).isNotDisabled();
      assertStepMarkers(assert, ['done', 'done', 'upcoming']);
    });

    // ─── Uploading a build ─────────────────────────────────────────────────────

    test('selecting a build uploads it to the signed URL and unlocks the next steps', async function (assert) {
      assert.expect(16);

      const file = buildApk();

      await render(TEMPLATE);

      assert.strictEqual(this.uploadAppQueries.length, 0);
      assert.dom(SELECTORS.uploadedBuildCard).doesNotExist();

      await selectFiles(SELECTORS.fileInput, file);

      assert.strictEqual(this.uploadAppQueries.length, 1);
      assert.strictEqual(this.uploadAppQueries[0].offsec, 'true');
      assert.strictEqual(this.binaryUploads.length, 1);
      assert.true(this.binaryUploads[0].endsWith(this.uploadApp.url));

      assert.strictEqual(this.notify.successMsg, t('fileUploadedSuccessfully'));
      assert.strictEqual(this.notify.errorMsg, null);

      assert.strictEqual(this.service.uploadItem.id, this.uploadApp.file_key);
      assert.deepEqual(this.service.uploadedFile, {
        name: FILE_NAME,
        size: file.size,
        type: file.type,
      });
      assert.dom(SELECTORS.uploadedFilename).hasText(FILE_NAME);
      assert.dom(SELECTORS.uploadedFileSize).hasText('9.0 B');
      assert.dom(SELECTORS.progressBar).doesNotExist();
      assertStepMarkers(assert, ['done', 'done', 'upcoming']);
    });

    test('a failed upload to the signed URL shows the upload error and keeps the dropzone', async function (assert) {
      this.server.put(SIGNED_UPLOAD_URL, () => new Response(500));

      await render(TEMPLATE);
      await selectFiles(SELECTORS.fileInput, buildApk());

      assert.strictEqual(this.notify.errorMsg, t('errorWhileUploading'));
      assert.strictEqual(this.notify.successMsg, null);
      assert.false(this.service.hasUploadedApp);
      assert.dom(SELECTORS.uploadedBuildCard).doesNotExist();
      assert.dom(SELECTORS.progressBar).doesNotExist();
      assert
        .dom(SELECTORS.dropzoneTitle)
        .hasText(t('offensiveSecurity.dropAppToBrowse'));
    });

    test('a rejected upload request shows the server message and never uploads the binary', async function (assert) {
      this.server.get(
        UPLOAD_APP_URL,
        () => new Response(403, {}, { detail: SERVER_DETAIL })
      );

      await render(TEMPLATE);
      await selectFiles(SELECTORS.fileInput, buildApk());

      assert.strictEqual(this.notify.errorMsg, SERVER_DETAIL);
      assert.strictEqual(this.notify.successMsg, null);
      assert.strictEqual(this.binaryUploads.length, 0);
      assert.false(this.service.hasUploadedApp);
      assert
        .dom(SELECTORS.dropzoneTitle)
        .hasText(t('offensiveSecurity.dropAppToBrowse'));
    });

    test.each(
      'it rejects a build with a wrong extension or over the size limit before uploading',
      [
        { name: 'notes.txt', size: null, messageKey: 'invalidFileType' },
        { name: 'no-extension', size: null, messageKey: 'invalidFileType' },
        {
          name: 'huge.apk',
          size: 600 * 1024 * 1024,
          messageKey: 'offensiveSecurity.maxFileSizeExceeded',
        },
      ],
      async function (assert, { name, size, messageKey }) {
        const file = buildApk(name);

        if (size) {
          Object.defineProperty(file, 'size', { value: size });
        }

        await render(TEMPLATE);
        await selectFiles(SELECTORS.fileInput, file);

        assert.strictEqual(this.notify.errorMsg, t(messageKey));
        assert.strictEqual(this.uploadAppQueries.length, 0);
        assert.strictEqual(this.binaryUploads.length, 0);
        assert.false(this.service.hasUploadedApp);
        assert.dom(SELECTORS.progressBar).doesNotExist();
        assert
          .dom(SELECTORS.dropzoneTitle)
          .hasText(t('offensiveSecurity.dropAppToBrowse'));
      }
    );

    test('navigation is not held when no upload is running', async function (assert) {
      const transition = new FakeTransition();

      await render(TEMPLATE);

      this.router.navigate(transition);

      assert.false(transition.isAborted);
      assert.dom(SELECTORS.confirmDescription).doesNotExist();
    });

    test('closing the tab is not interrupted when no upload is running', async function (assert) {
      await render(TEMPLATE);

      assert.false(dispatchBeforeUnload(this).defaultPrevented);
    });

    module('while a build is uploading', function (uploadingHooks) {
      uploadingHooks.beforeEach(async function () {
        const gate = createGate();

        this.server.get(UPLOAD_APP_URL, (schema, request) => {
          this.uploadAppQueries.push(request.queryParams);

          return gate.promise;
        });

        this.set('uploadAppGate', gate);

        await render(TEMPLATE);

        // Not awaited: it settles only once the gated upload request is answered
        selectFiles(SELECTORS.fileInput, buildApk());

        await waitFor(SELECTORS.progressBar);
      });

      uploadingHooks.afterEach(function () {
        this.uploadAppGate.open(this.uploadApp);
      });

      test('the dropzone and summary show the upload, then the uploaded build', async function (assert) {
        assert.expect(19);

        assert.strictEqual(this.uploadAppQueries.length, 1);
        assert
          .dom(SELECTORS.dropzoneTitle)
          .hasText(`${t('uploading')} ${FILE_NAME}`);
        assert.dom(SELECTORS.progressBar).hasAttribute('aria-valuenow', '0');
        assertSummaryItem(assert, SELECTORS.summaryBuild, {
          state: 'active',
          value: FILE_NAME,
        });
        assert
          .dom(SELECTORS.summaryItemSub, find(SELECTORS.summaryBuild))
          .hasText(t('offensiveSecurity.uploadedPercent', { percent: 0 }));
        assertStepMarkers(assert, ['current', 'upcoming', 'upcoming']);
        assert.dom(SELECTORS.beginBtn).isDisabled();
        assert.strictEqual(this.notify.successMsg, null);

        this.uploadAppGate.open(this.uploadApp);
        await settled();

        assert.strictEqual(
          this.notify.successMsg,
          t('fileUploadedSuccessfully')
        );
        assert.dom(SELECTORS.progressBar).doesNotExist();
        assert.dom(SELECTORS.uploadedFilename).hasText(FILE_NAME);
        assertSummaryItem(assert, SELECTORS.summaryBuild, {
          state: 'done',
          value: FILE_NAME,
        });
        assertStepMarkers(assert, ['done', 'done', 'upcoming']);
      });

      test('closing the tab asks the browser to confirm', async function (assert) {
        assert.true(dispatchBeforeUnload(this).defaultPrevented);
      });

      test('leaving holds the navigation and asks first', async function (assert) {
        const transition = new FakeTransition();

        assert.dom(SELECTORS.confirmDescription).doesNotExist();

        this.router.navigate(transition);

        await waitFor(SELECTORS.confirmDescription);

        assert.true(transition.isAborted);
        assert.false(transition.isRetried);
        assert
          .dom(SELECTORS.confirmDescription)
          .hasText(t('offensiveSecurity.leaveUploadDescription'));
        assert
          .dom(SELECTORS.confirmBtn)
          .hasText(t('offensiveSecurity.leaveAndCancelUpload'));
        assert
          .dom(SELECTORS.cancelBtn)
          .hasText(t('offensiveSecurity.stayOnPage'));
      });

      test('Stay on this page keeps the upload running and drops the navigation', async function (assert) {
        const transition = new FakeTransition();

        this.router.navigate(transition);

        await waitFor(SELECTORS.confirmDescription);

        // click() waits for settled, which the gated upload request never reaches
        find(SELECTORS.cancelBtn).click();

        await waitUntil(() => !find(SELECTORS.confirmDescription));

        assert.false(transition.isRetried);
        assert.dom(SELECTORS.progressBar).exists();

        this.uploadAppGate.open(this.uploadApp);
        await settled();

        assert.strictEqual(
          this.notify.successMsg,
          t('fileUploadedSuccessfully')
        );
        assert.dom(SELECTORS.uploadedFilename).hasText(FILE_NAME);

        const laterTransition = new FakeTransition();

        this.router.navigate(laterTransition);

        assert.false(laterTransition.isAborted);
      });

      test('Leave and cancel upload lets the navigation continue without an upload error', async function (assert) {
        const transition = new FakeTransition();

        this.server.put(SIGNED_UPLOAD_URL, () => new Response(500));
        this.router.navigate(transition);

        await waitFor(SELECTORS.confirmDescription);

        // click() waits for settled, which the gated upload request never reaches
        find(SELECTORS.confirmBtn).click();

        await waitUntil(() => !find(SELECTORS.confirmDescription));

        assert.true(transition.isRetried);

        const laterTransition = new FakeTransition();

        this.router.navigate(laterTransition);

        assert.false(laterTransition.isAborted);

        this.uploadAppGate.open(this.uploadApp);
        await settled();

        assert.strictEqual(this.notify.errorMsg, null);
        assert.strictEqual(this.notify.successMsg, null);
        assert.false(this.service.hasUploadedApp);
      });
    });

    // ─── Beginning the assessment ──────────────────────────────────────────────

    test.each(
      'Begin sends the chosen type with the complete credentials trimmed, then opens the started scan',
      [
        { option: 'Comprehensive', type: 'comprehensive' },
        { option: 'Resilience', type: 'resilience' },
      ],
      async function (assert, { option, type }) {
        seedUploadedApp(this);

        await render(TEMPLATE);
        await click(SELECTORS.typeRadio(option));
        await click(SELECTORS.addFirstCredentialBtn);
        await fillCredential(0, AUDITOR);
        await click(SELECTORS.addRoleBtn);

        assert.strictEqual(this.beginBodies.length, 0);
        assert.strictEqual(this.realtime.SubmissionCounter, 0);
        assert.strictEqual(this.router.transitionedTo, null);

        await click(SELECTORS.beginBtn);

        assert.strictEqual(this.beginBodies.length, 1);

        const [body] = this.beginBodies;

        assert.strictEqual(body.assessment_type, type);
        assert.deepEqual(body.credentials, [
          {
            role: 'Security Auditor',
            role_label: 'Security Auditor',
            username: 'audit@example.com',
            email: 'audit@example.com',
            password: AUDITOR.password,
          },
        ]);
        assert.false('offsec' in body, 'the routing flag is not sent');

        assert.strictEqual(
          this.notify.successMsg,
          t('offensiveSecurity.assessmentStarted')
        );
        assert.strictEqual(this.notify.errorMsg, null);
        assert.strictEqual(this.realtime.SubmissionCounter, 1);

        assert.strictEqual(
          this.router.transitionedTo,
          'authenticated.offensive-security.scan'
        );
        assert.deepEqual(this.router.transitionModels, [
          String(this.startedScan.id),
        ]);
        assert.strictEqual(this.service.assessmentStartedAt, null);

        assert.false(this.service.hasUploadedApp);
        assert.strictEqual(this.service.assessmentType, 'comprehensive');
        assert.strictEqual(this.service.credentials.length, 0);
        assert.dom(SELECTORS.uploadedBuildCard).doesNotExist();
        assert
          .dom(SELECTORS.dropzoneTitle)
          .hasText(t('offensiveSecurity.dropAppToBrowse'));
      }
    );

    test.each(
      'Begin sends no credentials when the added rows are left empty',
      [
        { option: 'Comprehensive', type: 'comprehensive' },
        { option: 'Resilience', type: 'resilience' },
      ],
      async function (assert, { option, type }) {
        seedUploadedApp(this);

        await render(TEMPLATE);
        await click(SELECTORS.typeRadio(option));
        await click(SELECTORS.addFirstCredentialBtn);

        assert.dom(SELECTORS.beginBtn).isNotDisabled();

        await click(SELECTORS.beginBtn);

        assert.strictEqual(this.beginBodies.length, 1);
        assert.strictEqual(this.beginBodies[0].assessment_type, type);
        assert.deepEqual(this.beginBodies[0].credentials, []);
        assert.strictEqual(
          this.notify.successMsg,
          t('offensiveSecurity.assessmentStarted')
        );
      }
    );

    test('Begin is disabled while the assessment is starting', async function (assert) {
      const gate = createGate();

      this.server.post(UPLOAD_APP_URL, (schema, request) => {
        this.beginBodies.push(JSON.parse(request.requestBody));

        return gate.promise;
      });

      seedUploadedApp(this);

      await render(TEMPLATE);

      assert.dom(SELECTORS.beginBtn).isNotDisabled();

      // click() waits for settled, which the gated Begin request never reaches
      find(SELECTORS.beginBtn).click();

      await waitUntil(() => find(SELECTORS.beginBtn).disabled);

      assert.dom(SELECTORS.beginBtn).isDisabled();
      assert.strictEqual(this.notify.successMsg, null);

      gate.open(this.uploadApp);
      await settled();

      assert.strictEqual(this.beginBodies.length, 1);
      assert.strictEqual(
        this.notify.successMsg,
        t('offensiveSecurity.assessmentStarted')
      );
    });

    test.each(
      'a failed Begin shows the error and keeps the build',
      [
        {
          payload: { detail: SERVER_DETAIL },
          message: () => SERVER_DETAIL,
        },
        {
          payload: { errors: [{}] },
          message: () => t('pleaseTryAgain'),
        },
      ],
      async function (assert, { payload, message }) {
        this.server.post(UPLOAD_APP_URL, () => new Response(403, {}, payload));

        seedUploadedApp(this);

        await render(TEMPLATE);
        await click(SELECTORS.beginBtn);

        assert.strictEqual(this.notify.errorMsg, message());
        assert.strictEqual(this.notify.successMsg, null);
        assert.strictEqual(this.realtime.SubmissionCounter, 0);
        assert.strictEqual(this.router.transitionedTo, null);
        assert.true(this.service.hasUploadedApp);
        assert.dom(SELECTORS.uploadedFilename).hasText(FILE_NAME);
        assert.dom(SELECTORS.beginBtn).isNotDisabled();
      }
    );

    // ─── Leaving the page ──────────────────────────────────────────────────────

    test('removing the page stops listening for navigation and clears the credentials', async function (assert) {
      seedUploadedApp(this);

      await render(TEMPLATE);
      await click(SELECTORS.addFirstCredentialBtn);
      await fillCredential(0, ADMIN);

      assert.strictEqual(this.router.listenersFor('routeWillChange').length, 1);
      assert.strictEqual(this.service.credentials.length, 1);

      this.set('isPageShown', false);
      await settled();

      assert.strictEqual(this.router.listenersFor('routeWillChange').length, 0);
      assert.strictEqual(this.service.credentials.length, 0);
      assert.true(this.service.hasUploadedApp);
    });
  }
);
