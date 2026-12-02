import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

import { MAX_CREDENTIALS } from 'irene/services/offsec-new-assessment';

const MINUTE = 60 * 1000;
const NOW = new Date('2026-01-15T10:00:00Z').getTime();

module('Unit | Service | offsec-new-assessment', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.service = this.owner.lookup('service:offsec-new-assessment');
    this.store = this.owner.lookup('service:store');

    this.scanAt = (id, offsetMs) =>
      this.store.createRecord('offsec-scan', {
        id,
        createdAt: new Date(NOW + offsetMs),
      });

    this.fillCredential = (index, role, username, password) => {
      this.service.updateCredential(index, 'role', role);
      this.service.updateCredential(index, 'username', username);
      this.service.updateCredential(index, 'password', password);
    };
  });

  // ─── findStartedScan ───────────────────────────────────────────────────────

  test('findStartedScan is null until an assessment has been started', function (assert) {
    assert.strictEqual(
      this.service.findStartedScan([this.scanAt('1', 0)]),
      null
    );
  });

  test('findStartedScan is null when no scan has appeared', function (assert) {
    this.service.assessmentStartedAt = NOW;

    assert.strictEqual(this.service.findStartedScan([]), null);
  });

  test('findStartedScan ignores scans created before the clock-skew window', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const tooOld = this.scanAt('1', -3 * MINUTE);

    assert.strictEqual(this.service.findStartedScan([tooOld]), null);
  });

  test('findStartedScan accepts a scan created just inside the clock-skew window', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const skewed = this.scanAt('1', -MINUTE);
    const atBoundary = this.scanAt('2', -2 * MINUTE);

    assert.strictEqual(this.service.findStartedScan([skewed]), skewed);
    assert.strictEqual(
      this.service.findStartedScan([atBoundary]),
      atBoundary,
      'a scan exactly at the threshold still counts'
    );
  });

  test('findStartedScan skips scans without a creation time', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const undated = this.store.createRecord('offsec-scan', { id: '1' });
    const dated = this.scanAt('2', MINUTE);

    assert.strictEqual(this.service.findStartedScan([undated, dated]), dated);
  });

  test('findStartedScan returns the earliest matching scan', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const later = this.scanAt('1', 5 * MINUTE);
    const earliest = this.scanAt('2', MINUTE);
    const old = this.scanAt('3', -10 * MINUTE);

    assert.strictEqual(
      this.service.findStartedScan([later, old, earliest]),
      earliest
    );
  });

  test('markAssessmentStarted records the time and clearAssessmentStarted removes it', function (assert) {
    assert.strictEqual(this.service.assessmentStartedAt, null);

    this.service.markAssessmentStarted();

    assert.strictEqual(typeof this.service.assessmentStartedAt, 'number');

    this.service.clearAssessmentStarted();

    assert.strictEqual(this.service.assessmentStartedAt, null);
  });

  // ─── Uploaded app ──────────────────────────────────────────────────────────

  test('hasUploadedApp needs both the upload item and the file details', function (assert) {
    const uploadItem = this.store.createRecord('upload-app');
    const file = { name: 'app.apk', size: 10 };

    assert.false(this.service.hasUploadedApp);

    this.service.uploadItem = uploadItem;

    assert.false(this.service.hasUploadedApp, 'item alone is not enough');

    this.service.uploadItem = null;
    this.service.uploadedFile = file;

    assert.false(this.service.hasUploadedApp, 'file alone is not enough');

    this.service.setUploadedApp({ uploadItem, file });

    assert.true(this.service.hasUploadedApp);

    this.service.clearUploadedApp();

    assert.false(this.service.hasUploadedApp);
    assert.strictEqual(this.service.uploadItem, null);
    assert.strictEqual(this.service.uploadedFile, null);
  });

  // ─── Assessment type ───────────────────────────────────────────────────────

  test('isComprehensive follows the chosen assessment type', function (assert) {
    assert.strictEqual(this.service.assessmentType, 'comprehensive');
    assert.true(this.service.isComprehensive);

    this.service.setAssessmentType('resilience');

    assert.false(this.service.isComprehensive);

    this.service.setAssessmentType('comprehensive');

    assert.true(this.service.isComprehensive);
  });

  // ─── Credentials ───────────────────────────────────────────────────────────

  test('addCredential appends empty rows up to the maximum', function (assert) {
    assert.strictEqual(this.service.credentials.length, 0);

    for (let i = 0; i < MAX_CREDENTIALS + 2; i++) {
      this.service.addCredential();
    }

    assert.strictEqual(this.service.credentials.length, MAX_CREDENTIALS);

    const ids = new Set(this.service.credentials.map((c) => c.id));

    assert.strictEqual(ids.size, MAX_CREDENTIALS, 'every row has its own id');
    assert.true(this.service.credentials.every((c) => c.isEmpty));
  });

  test('removeCredential drops only the row at that index', function (assert) {
    this.service.addCredential();
    this.service.addCredential();
    this.service.addCredential();

    const [first, second, third] = this.service.credentials;

    this.service.removeCredential(1);

    assert.deepEqual(
      this.service.credentials.map((c) => c.id),
      [first.id, third.id]
    );
    assert.notOk(this.service.credentials.includes(second));
  });

  test('updateCredential edits one field and ignores an unknown index', function (assert) {
    this.service.addCredential();
    this.service.updateCredential(0, 'role', 'admin');

    assert.strictEqual(this.service.credentials[0].role, 'admin');
    assert.strictEqual(this.service.credentials[0].username, '');

    this.service.updateCredential(5, 'role', 'ghost');

    assert.strictEqual(this.service.credentials.length, 1);
  });

  test('toggleShowPassword flips the flag on that row only', function (assert) {
    this.service.addCredential();
    this.service.addCredential();

    assert.false(this.service.credentials[0].showPassword);

    this.service.toggleShowPassword(0);

    assert.true(this.service.credentials[0].showPassword);
    assert.false(this.service.credentials[1].showPassword);

    this.service.toggleShowPassword(0);

    assert.false(this.service.credentials[0].showPassword);

    this.service.toggleShowPassword(9);

    assert.strictEqual(this.service.credentials.length, 2);
  });

  test('a row is empty, incomplete or complete depending on its fields', function (assert) {
    this.service.addCredential();
    this.service.addCredential();
    this.service.addCredential();
    this.service.addCredential();

    this.fillCredential(1, 'admin', '', '');
    this.fillCredential(2, 'admin', 'user@example.com', 'secret');
    this.fillCredential(3, '   ', '   ', '');

    const [empty, started, complete, blanks] = this.service.credentials;

    assert.true(empty.isEmpty);
    assert.false(empty.isIncomplete);
    assert.false(empty.isComplete);

    assert.false(started.isEmpty);
    assert.true(started.isIncomplete);
    assert.false(started.isComplete);

    assert.true(complete.isComplete);
    assert.false(complete.isIncomplete);

    assert.true(blanks.isEmpty, 'whitespace-only fields count as empty');
  });

  test('completeCredentials and hasIncompleteCredential summarise the rows', function (assert) {
    assert.deepEqual(this.service.completeCredentials, []);
    assert.false(this.service.hasIncompleteCredential);

    this.service.addCredential();
    this.service.addCredential();
    this.fillCredential(0, 'admin', 'user@example.com', 'secret');

    assert.strictEqual(this.service.completeCredentials.length, 1);
    assert.false(
      this.service.hasIncompleteCredential,
      'an untouched empty row is not incomplete'
    );

    this.service.updateCredential(1, 'role', 'guest');

    assert.strictEqual(this.service.completeCredentials.length, 1);
    assert.true(this.service.hasIncompleteCredential);
  });

  test('clearCredentials removes the credentials and keeps the uploaded app', function (assert) {
    const uploadItem = this.store.createRecord('upload-app');
    const file = { name: 'app.apk', size: 10 };

    this.service.setUploadedApp({ uploadItem, file });
    this.service.setAssessmentType('resilience');
    this.service.addCredential();
    this.fillCredential(0, 'admin', 'user@example.com', 'secret');

    this.service.clearCredentials();

    assert.deepEqual(this.service.credentials, []);
    assert.true(this.service.hasUploadedApp);
    assert.false(this.service.isComprehensive);
  });

  test('reset returns everything to its starting state', function (assert) {
    const uploadItem = this.store.createRecord('upload-app');

    this.service.setUploadedApp({
      uploadItem,
      file: { name: 'app.apk', size: 10 },
    });
    this.service.setAssessmentType('resilience');
    this.service.addCredential();

    this.service.reset();

    assert.false(this.service.hasUploadedApp);
    assert.true(this.service.isComprehensive);
    assert.deepEqual(this.service.credentials, []);
  });
});
