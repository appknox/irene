import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { render, click, find, findAll } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import ENUMS from 'irene/enums';

import Service from '@ember/service';
import dayjs from 'dayjs';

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

// ─── Selectors ───
const SELECTORS = {
  inline: '[data-test-uploadAppStatus-inline]',
  inlineTitle: '[data-test-uploadAppStatus-inlineTitle]',
  inlineState: (state) => `[data-test-uploadAppStatus-inline="${state}"]`,
  isActive: '[data-test-isActive]',
  loaderIcon: '[data-test-uploadAppStatus-icon]',
  popover: '[data-test-uploadAppStatusPopover-container]',
  anySubmission: '[data-test-uploadAppStatus-submission]',
  submission: (id) => `[data-test-uploadAppStatus-submission="${id}"]`,
  submissionCount: (status) =>
    `[data-test-uploadAppStatus-submissionCount="${status}"]`,
};

// ─── Templates ───
const VAPT_TEMPLATE = hbs`<UploadApp::Status />`;

const OFFSEC_INLINE_TEMPLATE = hbs`
  <UploadApp::Status @inline={{true}} @isOffsec={{true}} as |status|>
    <span data-test-isActive>{{status.isActive}}</span>
  </UploadApp::Status>
`;

// ─── Mirage handlers ───
function submissionsIgnoringScope(schema, request) {
  return schema.submissions
    .all()
    .models.filter((sub) => sub.status === Number(request.queryParams.status));
}

function submissionsByScope(schema, request) {
  const isOffsec = request.queryParams.offsec === 'true';

  return submissionsIgnoringScope(schema, request).filter(
    (sub) => Boolean(sub.offsec) === isOffsec
  );
}

module('Integration | Component | upload-app/status', function (hooks) {
  setupRenderingTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(async function () {
    this.server.createList('organization', 1);

    const submissions = this.server.createList('submission', 2, {
      status: ENUMS.SUBMISSION_STATUS.VALIDATING,
    });

    const store = this.owner.lookup('service:store');

    await this.owner.lookup('service:organization').load();

    this.owner.register('service:notifications', NotificationsStub);

    this.setProperties({
      submissions,
      store,
    });
  });

  test('it renders', async function (assert) {
    this.server.get('/submissions', (schema) => {
      return schema.submissions.all().models;
    });

    await render(hbs`<UploadApp::Status />`);

    assert.dom('[data-test-uploadAppStatus-loader]').exists();
    assert.dom('[data-test-uploadAppStatus-icon]').exists();
  });

  test.each(
    'test loader color',
    [
      { running: 2, completed: 0, failed: 0 },
      { running: 0, completed: 0, failed: 2 },
      { running: 2, completed: 0, failed: 1 },
      { running: 0, completed: 2, failed: 1 },
      { running: 2, completed: 2, failed: 1 },
    ],
    async function (assert, { running, completed, failed }) {
      const runningSubmissions = this.server.createList('submission', running, {
        status: ENUMS.SUBMISSION_STATUS.VALIDATING,
      });

      const completedSubmissions = this.server.createList(
        'submission',
        completed,
        {
          status: ENUMS.SUBMISSION_STATUS.ANALYZING,
        }
      );

      const failedSubmissions = this.server.createList('submission', failed, {
        status: ENUMS.SUBMISSION_STATUS.DOWNLOAD_FAILED,
      });

      this.server.get('/submissions', () => {
        return [
          ...runningSubmissions,
          ...completedSubmissions,
          ...failedSubmissions,
        ];
      });

      await render(hbs`<UploadApp::Status />`);

      // default color is red so should have no class in case of failed
      assert
        .dom('[data-test-uploadAppStatus-loader]')
        [failed > 0 ? 'hasNoClass' : 'hasClass'](/green-loader/);

      assert.dom('[data-test-uploadAppStatus-icon]').exists();
    }
  );

  test('it renders submission list popup', async function (assert) {
    this.server.get('/submissions', (schema) => {
      return schema.submissions.all().models;
    });

    await render(hbs`<UploadApp::Status />`);

    assert.dom('[data-test-uploadAppStatus-loader]').exists();
    assert.dom('[data-test-uploadAppStatus-icon]').exists();

    await click('[data-test-uploadAppStatus-icon]');

    assert.dom('[data-test-uploadAppStatusPopover-container]').exists();

    await click('[data-test-uploadAppStatus-loader]');

    assert.dom('[data-test-uploadAppStatusPopover-container]').exists();

    const popoverContainer = find(
      '[data-test-uploadAppStatusPopover-container]'
    );

    assert
      .dom('[data-test-uploadAppStatusPopover-title]', popoverContainer)
      .hasText(t('uploadStatus'));

    // default 2 in progress submissions created
    assert
      .dom('[data-test-uploadAppStatus-submissionCount="running"]')
      .hasText('02');

    assert
      .dom('[data-test-uploadAppStatus-submissionCount="completed"]')
      .hasText('00');

    assert
      .dom('[data-test-uploadAppStatus-submissionCount="failed"]')
      .hasText('00');

    const submissionDetails = findAll('[data-test-uploadAppStatus-submission]');

    assert.strictEqual(submissionDetails.length, this.submissions.length);

    // sorting submission in descending order
    const sortedSubmissions = [...this.submissions];

    sortedSubmissions.sort((a, b) =>
      dayjs(b.created_on).diff(dayjs(a.created_on))
    );

    const submission = this.store.peekRecord(
      'submission',
      sortedSubmissions[0].id
    );

    // assert first submission detail
    if (submission.viaLink) {
      assert
        .dom(
          '[data-test-uploadAppStatusDetails-uploadSourceIcon]',
          submissionDetails[0]
        )
        .exists();

      assert
        .dom(
          '[data-test-uploadAppStatusDetails-uploadSourceTitle]',
          submissionDetails[0]
        )
        .hasText(t('viaLink'));
    } else {
      assert
        .dom(
          '[data-test-uploadAppStatusDetails-uploadSourceIcon]',
          submissionDetails[0]
        )
        .exists();

      assert
        .dom(
          '[data-test-uploadAppStatusDetails-uploadSourceTitle]',
          submissionDetails[0]
        )
        .hasText(t('viaSystem'));
    }

    // default submission is in progress
    assert
      .dom(
        '[data-test-uploadAppStatusDetails-statusIcon]',
        submissionDetails[0]
      )
      .exists();

    assert
      .dom(
        '[data-test-uploadAppStatusDetails-statusLabel]',
        submissionDetails[0]
      )
      .hasText(t('inProgress'));

    assert
      .dom('[data-test-uploadAppStatusDetails-appIcon]', submissionDetails[0])
      .exists()
      .hasAttribute('src', submission.appData.icon_url);

    assert
      .dom('[data-test-uploadAppStatusDetails-appName]', submissionDetails[0])
      .hasText(submission.appData.name);

    assert
      .dom(
        '[data-test-uploadAppStatusDetails-appPackageName]',
        submissionDetails[0]
      )
      .hasText(submission.appData.package_name);

    // in progress so loader should be present
    assert
      .dom(
        '[data-test-uploadAppStatusDetails-statusHumanized]',
        submissionDetails[0]
      )
      .hasText(`${submission.statusHumanized}...`);

    assert
      .dom('[data-test-uploadAppStatusDetails-progress]', submissionDetails[0])
      .hasAnyText();

    assert
      .dom(
        '[data-test-uploadAppStatusDetails-linearLoader]',
        submissionDetails[0]
      )
      .exists();

    assert
      .dom('[data-test-uploadAppStatusDetails-createdOn]', submissionDetails[0])
      .hasText(dayjs(submission.createdOn).fromNow());

    if (submission.viaLink) {
      if (submission.isIos) {
        assert
          .dom(
            '[data-test-uploadAppStatusDetails-appStoreLogo]',
            submissionDetails[0]
          )
          .exists();
      }

      if (submission.isAndroid) {
        assert
          .dom(
            '[data-test-uploadAppStatusDetails-playStoreLogo]',
            submissionDetails[0]
          )
          .exists();
      }

      assert
        .dom(
          '[data-test-uploadAppStatusDetails-storeLink]',
          submissionDetails[0]
        )
        .hasAttribute('href', submission.url)
        .hasText(t('viewStoreLink'));
    } else {
      assert
        .dom(
          '[data-test-uploadAppStatusDetails-appStoreLogo]',
          submissionDetails[0]
        )
        .doesNotExist();

      assert
        .dom(
          '[data-test-uploadAppStatusDetails-playStoreLogo]',
          submissionDetails[0]
        )
        .doesNotExist();

      assert
        .dom(
          '[data-test-uploadAppStatusDetails-storeLink]',
          submissionDetails[0]
        )
        .doesNotExist();
    }
  });

  test('shows a submission that failed before ever reaching VALIDATING (e.g. store/URL upload)', async function (assert) {
    // Simulate the real backend: only submissions currently in the queried
    // status are returned - unlike the other tests' mock which returns everything.
    this.server.get('/submissions', (schema, request) => {
      const status = Number(request.queryParams.status);

      return schema.submissions
        .all()
        .models.filter((submission) => submission.status === status);
    });

    const failedUrlUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.STORE_URL_VALIDATION_FAILED,
    });

    const uploadApp = this.owner.lookup('service:upload-app');

    // Mimic upload-app/via-link adding the id as soon as the upload is created,
    // before this submission ever reaches the VALIDATING status being queried.
    uploadApp.submissionSet.add(String(failedUrlUpload.id));

    // Mimic websocket#onModelNotification pushing the submission's latest
    // state straight into the store (this happens regardless of the query above).
    this.store.push(
      this.store.normalize('submission', {
        id: failedUrlUpload.id,
        status: failedUrlUpload.status,
        created_on: failedUrlUpload.created_on,
      })
    );

    await render(hbs`<UploadApp::Status />`);

    await click('[data-test-uploadAppStatus-icon]');

    // the 2 default (still-VALIDATING) submissions from beforeEach are running;
    // only the store/URL upload is failed
    assert
      .dom('[data-test-uploadAppStatus-submissionCount="running"]')
      .hasText('02');

    assert
      .dom('[data-test-uploadAppStatus-submissionCount="failed"]')
      .hasText('01');

    assert
      .dom(`[data-test-uploadAppStatus-submission="${failedUrlUpload.id}"]`)
      .exists('the failed store/URL submission is rendered in the popover');
  });

  // ─── VAPT and offsec isolation ─────────────────────────────────────────────────

  test('the offsec inline status lists only offsec uploads, never VAPT ones', async function (assert) {
    this.server.get('/submissions', submissionsByScope);

    const offsecUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.VALIDATING,
      offsec: true,
    });

    const failedVaptUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.DOWNLOAD_FAILED,
    });

    const uploadApp = this.owner.lookup('service:upload-app');

    this.store.push(
      this.store.normalize('submission', failedVaptUpload.toJSON())
    );

    [...this.submissions, failedVaptUpload].forEach((sub) =>
      uploadApp.trackSubmission(String(sub.id))
    );

    uploadApp.updateSystemFileQueue({
      files: [{ name: 'vapt-build.apk', progress: 40 }],
    });

    await render(OFFSEC_INLINE_TEMPLATE);

    assert.dom(SELECTORS.inlineTitle).hasText(t('uploadStatus'));
    assert.dom(SELECTORS.anySubmission).exists({ count: 1 });
    assert.dom(SELECTORS.submission(offsecUpload.id)).exists();
    assert.dom(SELECTORS.inlineState('inProgress')).exists();
    assert.dom(SELECTORS.isActive).hasText('true');

    assert.true(uploadApp.offsecSubmissionIds.has(String(offsecUpload.id)));
    assert.false(uploadApp.submissionSet.has(String(offsecUpload.id)));
  });

  test('the offsec inline status shows a failed offsec upload as failed', async function (assert) {
    this.server.get('/submissions', submissionsByScope);

    const failedOffsecUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.VALIDATE_FAILED,
      offsec: true,
    });

    this.store.push(
      this.store.normalize('submission', failedOffsecUpload.toJSON())
    );

    this.owner
      .lookup('service:upload-app')
      .trackSubmission(String(failedOffsecUpload.id), true);

    await render(OFFSEC_INLINE_TEMPLATE);

    assert.dom(SELECTORS.anySubmission).exists({ count: 1 });
    assert.dom(SELECTORS.submission(failedOffsecUpload.id)).exists();
    assert.dom(SELECTORS.inlineState('failed')).exists();
    assert.dom(SELECTORS.isActive).hasText('true');
  });

  test('the offsec inline status leaves out finished offsec uploads', async function (assert) {
    this.server.get('/submissions', submissionsByScope);

    const finishedOffsecUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.ANALYZING,
      offsec: true,
    });

    this.store.push(
      this.store.normalize('submission', finishedOffsecUpload.toJSON())
    );

    this.owner
      .lookup('service:upload-app')
      .trackSubmission(String(finishedOffsecUpload.id), true);

    await render(OFFSEC_INLINE_TEMPLATE);

    assert.dom(SELECTORS.inline).doesNotExist();
    assert.dom(SELECTORS.isActive).hasText('false');
  });

  test('the offsec inline status stays empty when only VAPT uploads exist', async function (assert) {
    this.server.get('/submissions', submissionsByScope);

    const uploadApp = this.owner.lookup('service:upload-app');

    this.submissions.forEach((sub) =>
      uploadApp.trackSubmission(String(sub.id))
    );

    uploadApp.updateSystemFileQueue({
      files: [{ name: 'vapt-build.apk', progress: 40 }],
    });

    await render(OFFSEC_INLINE_TEMPLATE);

    assert.dom(SELECTORS.inline).doesNotExist();
    assert.dom(SELECTORS.isActive).hasText('false');
  });

  test('the VAPT status lists only VAPT uploads, never offsec ones', async function (assert) {
    this.server.get('/submissions', submissionsIgnoringScope);

    const runningOffsecUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.VALIDATING,
      offsec: true,
    });

    const failedOffsecUpload = this.server.create('submission', {
      status: ENUMS.SUBMISSION_STATUS.DOWNLOAD_FAILED,
      offsec: true,
    });

    const uploadApp = this.owner.lookup('service:upload-app');

    this.store.push(
      this.store.normalize('submission', failedOffsecUpload.toJSON())
    );

    [runningOffsecUpload, failedOffsecUpload].forEach((sub) =>
      uploadApp.trackSubmission(String(sub.id), true)
    );

    uploadApp.trackSubmission(String(failedOffsecUpload.id));

    await render(VAPT_TEMPLATE);

    assert.dom(SELECTORS.popover).doesNotExist();

    await click(SELECTORS.loaderIcon);

    assert.dom(SELECTORS.popover).exists();
    assert.dom(SELECTORS.anySubmission).exists({ count: 2 });

    this.submissions.forEach((sub) =>
      assert.dom(SELECTORS.submission(sub.id)).exists()
    );

    [runningOffsecUpload, failedOffsecUpload].forEach((sub) =>
      assert.dom(SELECTORS.submission(sub.id)).doesNotExist()
    );

    assert.dom(SELECTORS.submissionCount('running')).hasText('02');
    assert.dom(SELECTORS.submissionCount('failed')).hasText('00');
    assert.false(uploadApp.submissionSet.has(String(failedOffsecUpload.id)));
  });

  test('test submission list popup status counts', async function (assert) {
    // create failed submissions
    const failedSubmissions = [
      ENUMS.SUBMISSION_STATUS.DOWNLOAD_FAILED,
      ENUMS.SUBMISSION_STATUS.VALIDATE_FAILED,
      ENUMS.SUBMISSION_STATUS.STORE_URL_VALIDATION_FAILED,
      ENUMS.SUBMISSION_STATUS.STORE_DOWNLOAD_FAILED,
      ENUMS.SUBMISSION_STATUS.STORE_UPLOAD_FAILED,
    ].map((status) => this.server.create('submission', { status }));

    this.server.get('/submissions', (schema) => {
      return schema.submissions.all().models;
    });

    await render(hbs`<UploadApp::Status />`);

    assert.dom('[data-test-uploadAppStatus-loader]').exists();
    assert.dom('[data-test-uploadAppStatus-icon]').exists();

    await click('[data-test-uploadAppStatus-icon]');

    assert.dom('[data-test-uploadAppStatusPopover-container]').exists();

    await click('[data-test-uploadAppStatus-loader]');

    assert.dom('[data-test-uploadAppStatusPopover-container]').exists();

    const popoverContainer = find(
      '[data-test-uploadAppStatusPopover-container]'
    );

    assert
      .dom('[data-test-uploadAppStatusPopover-title]', popoverContainer)
      .hasText(t('uploadStatus'));

    // default 2 in progress submissions created
    assert
      .dom('[data-test-uploadAppStatus-submissionCount="running"]')
      .hasText('02');

    assert
      .dom('[data-test-uploadAppStatus-submissionCount="completed"]')
      .hasText('00');

    assert
      .dom('[data-test-uploadAppStatus-submissionCount="failed"]')
      .hasText('0' + failedSubmissions.length);

    const submissionDetails = findAll('[data-test-uploadAppStatus-submission]');

    assert.strictEqual(
      submissionDetails.length,
      [...this.submissions, ...failedSubmissions].length
    );
  });
});
