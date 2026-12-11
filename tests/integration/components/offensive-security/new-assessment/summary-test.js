import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { faker } from '@faker-js/faker';
import Service from '@ember/service';

import ENUMS from 'irene/enums';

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

// ─── Selectors ───────────────────────────────────────────────────────────────

const ITEM_STATE_ATTR = 'data-test-offensiveSecurity-newAssessment-summaryItem';

const SELECTORS = {
  summary: '[data-test-offensiveSecurity-newAssessment-summary]',
  title: '[data-test-offensiveSecurity-newAssessment-summaryTitle]',
  build: '[data-test-offensiveSecurity-newAssessment-summaryBuild]',
  type: '[data-test-offensiveSecurity-newAssessment-summaryType]',
  credentials: '[data-test-offensiveSecurity-newAssessment-summaryCredentials]',
  itemLabel: '[data-test-offensiveSecurity-newAssessment-summaryItemLabel]',
  itemValue: '[data-test-offensiveSecurity-newAssessment-summaryItemValue]',
  itemSub: '[data-test-offensiveSecurity-newAssessment-summaryItemSub]',
  optionalChip: '[data-test-offensiveSecurity-newAssessment-summaryOptional]',
  beginBtn: '[data-test-offensiveSecurity-newAssessment-beginAssessmentBtn]',
  beginHelp: '[data-test-offensiveSecurity-newAssessment-beginAssessmentHelp]',
};

// ─── Template ────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::NewAssessment::Summary
  @isUploading={{this.isUploading}}
  @uploadProgress={{this.uploadProgress}}
  @uploadingFileName={{this.uploadingFileName}}
  @isIosBuild={{this.isIosBuild}}
  @formattedFileSize={{this.formattedFileSize}}
  @isStartingAssessment={{this.isStartingAssessment}}
  @isBeginDisabled={{this.isBeginDisabled}}
  @onBegin={{this.onBegin}}
/>`;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const FILE_NAME = 'bank.ipa';
const FILE_SIZE_TEXT = '10.0 MB';

const ADMIN = {
  role: ' Admin ',
  username: 'admin@example.com',
  password: 'Secret123!',
};

const VIEWER = {
  role: 'Viewer',
  username: 'viewer@example.com',
  password: faker.internet.password(),
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function seedUploadedApp(context) {
  const store = context.owner.lookup('service:store');
  const uploadItem = store.push(
    store.normalize('upload-app', context.uploadApp)
  );

  context.service.setUploadedApp({
    uploadItem,
    file: { name: FILE_NAME, size: 10485760 },
  });
}

function addCredential(service, { role, username, password }) {
  service.addCredential();

  const index = service.credentials.length - 1;

  service.updateCredential(index, 'role', role);
  service.updateCredential(index, 'username', username);
  service.updateCredential(index, 'password', password);
}

function addIncompleteCredential(service) {
  service.addCredential();
  service.updateCredential(service.credentials.length - 1, 'role', 'Guest');
}

function assertItem(assert, selector, { state, value, sub }) {
  assert.dom(selector).hasAttribute(ITEM_STATE_ATTR, state);
  assert.dom(SELECTORS.itemValue, find(selector)).hasText(value);
  assert.dom(SELECTORS.itemSub, find(selector)).hasText(sub);
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/new-assessment/summary',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(async function () {
      this.owner.register('service:notifications', NotificationsStub);

      this.server.createList('organization', 1);
      this.server.get('/submissions', () => []);

      await this.owner.lookup('service:organization').load();

      this.setProperties({
        service: this.owner.lookup('service:offsec-new-assessment'),
        uploadApp: this.server.create('upload-app').toJSON(),
        isUploading: false,
        uploadProgress: 0,
        uploadingFileName: undefined,
        isIosBuild: true,
        formattedFileSize: FILE_SIZE_TEXT,
        isStartingAssessment: false,
        isBeginDisabled: true,
        beginCalls: 0,
        onBegin: () => this.set('beginCalls', this.beginCalls + 1),
      });
    });

    // ─── Layout ────────────────────────────────────────────────────────────────

    test('it renders the title, item labels and Begin button', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText(t('offensiveSecurity.readyToBegin'));
      assert
        .dom(SELECTORS.itemLabel, find(SELECTORS.build))
        .hasText(t('offensiveSecurity.uploadBuild'));
      assert
        .dom(SELECTORS.itemLabel, find(SELECTORS.type))
        .hasText(t('offensiveSecurity.assessmentType'));
      assert
        .dom(SELECTORS.itemLabel, find(SELECTORS.credentials))
        .hasText(t('offensiveSecurity.testCredentials'));
      assert.dom(SELECTORS.optionalChip).hasText(t('optional'));
      assert
        .dom(SELECTORS.beginBtn)
        .hasText(t('offensiveSecurity.beginAssessment'));
    });

    // ─── Build item ────────────────────────────────────────────────────────────

    test('it locks every item and asks for a build when nothing is uploaded', async function (assert) {
      assert.expect(10);

      await render(TEMPLATE);

      assertItem(assert, SELECTORS.build, {
        state: 'locked',
        value: t('offensiveSecurity.noBuildYet'),
        sub: t('offensiveSecurity.uploadBuildHint'),
      });
      assertItem(assert, SELECTORS.type, {
        state: 'locked',
        value: t('offensiveSecurity.comprehensiveTitle'),
        sub: t('offensiveSecurity.availableAfterUpload'),
      });
      assertItem(assert, SELECTORS.credentials, {
        state: 'locked',
        value: t('offensiveSecurity.noneAdded'),
        sub: t('offensiveSecurity.availableAfterUpload'),
      });
      assert
        .dom(SELECTORS.beginHelp)
        .hasText(t('offensiveSecurity.uploadBuildToContinue'));
    });

    test('it shows the uploading file and its progress while uploading', async function (assert) {
      assert.expect(3);

      this.setProperties({
        isUploading: true,
        uploadProgress: 42,
        uploadingFileName: 'my-app.apk',
      });

      await render(TEMPLATE);

      assertItem(assert, SELECTORS.build, {
        state: 'active',
        value: 'my-app.apk',
        sub: t('offensiveSecurity.uploadedPercent', { percent: 42 }),
      });
    });

    test('it leaves the build value empty while uploading without a file name', async function (assert) {
      this.setProperties({ isUploading: true, uploadProgress: 0 });

      await render(TEMPLATE);

      assert.dom(SELECTORS.build).hasAttribute(ITEM_STATE_ATTR, 'active');
      assert.dom(SELECTORS.itemValue, find(SELECTORS.build)).hasNoText();
    });

    test.each(
      'it shows the uploaded build with its size and platform',
      [
        { isIosBuild: true, platformKey: 'ios' },
        { isIosBuild: false, platformKey: 'android' },
      ],
      async function (assert, { isIosBuild, platformKey }) {
        seedUploadedApp(this);
        this.setProperties({ isIosBuild, isUploading: true });

        await render(TEMPLATE);

        assertItem(assert, SELECTORS.build, {
          state: 'done',
          value: FILE_NAME,
          sub: t('offensiveSecurity.uploadedBuildMeta', {
            size: FILE_SIZE_TEXT,
            platform: t(platformKey),
          }),
        });
        assert
          .dom(SELECTORS.beginHelp)
          .hasText(t('offensiveSecurity.beginAssessmentHelp'));
      }
    );

    // ─── Assessment type item ──────────────────────────────────────────────────

    test.each(
      'it shows the chosen assessment type once a build is uploaded',
      [
        {
          type: 'comprehensive',
          valueKey: 'offensiveSecurity.comprehensiveTitle',
          subKey: 'offensiveSecurity.comprehensiveNote',
        },
        {
          type: 'resilience',
          valueKey: 'offensiveSecurity.resilienceTitle',
          subKey: 'offensiveSecurity.resilienceNote',
        },
      ],
      async function (assert, { type, valueKey, subKey }) {
        seedUploadedApp(this);
        this.service.setAssessmentType(type);

        await render(TEMPLATE);

        assertItem(assert, SELECTORS.type, {
          state: 'done',
          value: t(valueKey),
          sub: t(subKey),
        });
      }
    );

    // ─── Credentials item ──────────────────────────────────────────────────────

    test('it marks credentials optional when none are added', async function (assert) {
      assert.expect(3);

      seedUploadedApp(this);

      await render(TEMPLATE);

      assertItem(assert, SELECTORS.credentials, {
        state: 'optional',
        value: t('offensiveSecurity.noneAdded'),
        sub: t('offensiveSecurity.addCredentialHint'),
      });
    });

    test('it ignores an untouched empty credential row', async function (assert) {
      assert.expect(3);

      seedUploadedApp(this);
      this.service.addCredential();

      await render(TEMPLATE);

      assertItem(assert, SELECTORS.credentials, {
        state: 'optional',
        value: t('offensiveSecurity.noneAdded'),
        sub: t('offensiveSecurity.addCredentialHint'),
      });
    });

    test.each(
      'it counts the complete credentials and lists their trimmed roles',
      [
        { credentials: [ADMIN], roles: 'Admin' },
        { credentials: [ADMIN, VIEWER], roles: 'Admin, Viewer' },
      ],
      async function (assert, { credentials, roles }) {
        seedUploadedApp(this);
        credentials.forEach((credential) =>
          addCredential(this.service, credential)
        );

        await render(TEMPLATE);

        assertItem(assert, SELECTORS.credentials, {
          state: 'done',
          value: t('offensiveSecurity.credentialsAdded', {
            count: credentials.length,
          }),
          sub: roles,
        });
      }
    );

    test('it flags an incomplete credential and asks to finish it', async function (assert) {
      assert.expect(4);

      seedUploadedApp(this);
      addCredential(this.service, ADMIN);
      addIncompleteCredential(this.service);

      await render(TEMPLATE);

      assertItem(assert, SELECTORS.credentials, {
        state: 'todo',
        value: t('offensiveSecurity.incompleteRow'),
        sub: t('offensiveSecurity.finishOrRemoveRow'),
      });
      assert
        .dom(SELECTORS.beginHelp)
        .hasText(t('offensiveSecurity.finishIncompleteCredential'));
    });

    // ─── Begin button ──────────────────────────────────────────────────────────

    test('Begin is disabled while @isBeginDisabled is true', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.beginBtn).isDisabled();

      this.set('isBeginDisabled', false);

      assert.dom(SELECTORS.beginBtn).isNotDisabled();
    });

    test('Begin is disabled while the assessment is starting', async function (assert) {
      this.set('isBeginDisabled', false);

      await render(TEMPLATE);

      assert.dom(SELECTORS.beginBtn).isNotDisabled();

      this.set('isStartingAssessment', true);

      assert.dom(SELECTORS.beginBtn).isDisabled();
    });

    test('clicking Begin calls @onBegin', async function (assert) {
      this.set('isBeginDisabled', false);

      await render(TEMPLATE);

      assert.strictEqual(this.beginCalls, 0);

      await click(SELECTORS.beginBtn);

      assert.strictEqual(this.beginCalls, 1);
    });

    // ─── Upload status ─────────────────────────────────────────────────────────

    test('it hides the Begin help while an offsec submission is in progress', async function (assert) {
      this.server.create('submission', {
        status: ENUMS.SUBMISSION_STATUS.VALIDATING,
      });
      this.server.get(
        '/submissions',
        (schema) => schema.submissions.all().models
      );

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.beginBtn)
        .hasText(t('offensiveSecurity.beginAssessment'));
      assert.dom(SELECTORS.beginHelp).doesNotExist();
    });
  }
);
