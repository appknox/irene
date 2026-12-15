import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';

import { MAX_CREDENTIALS } from 'irene/services/offsec-new-assessment';

// ─── Fixtures ────────────────────────────────────────────────────────────────

const MINUTE = 60 * 1000;
const NOW = new Date('2026-01-15T10:00:00Z').getTime();

const FILE = { name: 'app.apk', size: 10 };

// ─── Helpers ─────────────────────────────────────────────────────────────────

function pushRecord(context, modelName, attrs) {
  const record = context.server.create(modelName, attrs);

  return context.store.push(
    context.store.normalize(modelName, record.toJSON())
  );
}

function scanAt(context, offsetMs) {
  return pushRecord(context, 'offsec-scan', {
    created_at: new Date(NOW + offsetMs).toISOString(),
  });
}

function uploadItemFor(context) {
  return pushRecord(context, 'upload-app');
}

function fillCredential(service, index, { role, username, password }) {
  service.updateCredential(index, 'role', role);
  service.updateCredential(index, 'username', username);
  service.updateCredential(index, 'password', password);
}

function addCredentials(service, count) {
  for (let i = 0; i < count; i++) {
    service.addCredential();
  }
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module('Unit | Service | offsec-new-assessment', function (hooks) {
  setupTest(hooks);
  setupMirage(hooks);

  hooks.beforeEach(function () {
    this.service = this.owner.lookup('service:offsec-new-assessment');
    this.store = this.owner.lookup('service:store');
  });

  // ─── findStartedScan ───────────────────────────────────────────────────────

  test('findStartedScan is null until an assessment has been started', function (assert) {
    assert.strictEqual(this.service.findStartedScan([scanAt(this, 0)]), null);
  });

  test('findStartedScan is null when no scan has appeared', function (assert) {
    this.service.assessmentStartedAt = NOW;

    assert.strictEqual(this.service.findStartedScan([]), null);
  });

  test('findStartedScan ignores scans created before the clock-skew window', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const tooOld = scanAt(this, -3 * MINUTE);

    assert.strictEqual(this.service.findStartedScan([tooOld]), null);
  });

  test('findStartedScan accepts a scan created just inside the clock-skew window', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const skewed = scanAt(this, -MINUTE);
    const atBoundary = scanAt(this, -2 * MINUTE);

    assert.strictEqual(this.service.findStartedScan([skewed]), skewed);
    assert.strictEqual(
      this.service.findStartedScan([atBoundary]),
      atBoundary,
      'a scan exactly at the threshold still counts'
    );
  });

  test('findStartedScan skips scans without a creation time', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const undated = pushRecord(this, 'offsec-scan', { created_at: null });
    const dated = scanAt(this, MINUTE);

    assert.strictEqual(this.service.findStartedScan([undated, dated]), dated);
  });

  test('findStartedScan returns the earliest matching scan', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const later = scanAt(this, 5 * MINUTE);
    const earliest = scanAt(this, MINUTE);
    const old = scanAt(this, -10 * MINUTE);

    assert.strictEqual(
      this.service.findStartedScan([later, old, earliest]),
      earliest
    );
  });

  test('findStartedScan prefers a scan created after Begin over one in the clock-skew window', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const beforeBegin = scanAt(this, -MINUTE);
    const afterBegin = scanAt(this, MINUTE);

    assert.strictEqual(
      this.service.findStartedScan([beforeBegin, afterBegin]),
      afterBegin
    );
  });

  test('findStartedScan returns the newest scan when only the clock-skew window matches', function (assert) {
    this.service.assessmentStartedAt = NOW;

    const older = scanAt(this, -90 * 1000);
    const newer = scanAt(this, -30 * 1000);

    assert.strictEqual(this.service.findStartedScan([newer, older]), newer);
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
    const uploadItem = uploadItemFor(this);

    assert.false(this.service.hasUploadedApp);

    this.service.uploadItem = uploadItem;

    assert.false(this.service.hasUploadedApp, 'item alone is not enough');

    this.service.uploadItem = null;
    this.service.uploadedFile = FILE;

    assert.false(this.service.hasUploadedApp, 'file alone is not enough');

    this.service.setUploadedApp({ uploadItem, file: FILE });

    assert.true(this.service.hasUploadedApp);
    assert.strictEqual(this.service.uploadItem, uploadItem);
    assert.deepEqual(this.service.uploadedFile, FILE);

    this.service.clearUploadedApp();

    assert.false(this.service.hasUploadedApp);
    assert.strictEqual(this.service.uploadItem, null);
    assert.strictEqual(this.service.uploadedFile, null);
  });

  // ─── Assessment type ───────────────────────────────────────────────────────

  test('isComprehensive and isResilience follow the chosen assessment type', function (assert) {
    assert.strictEqual(this.service.assessmentType, 'comprehensive');
    assert.true(this.service.isComprehensive);
    assert.false(this.service.isResilience);

    this.service.setAssessmentType('resilience');

    assert.strictEqual(this.service.assessmentType, 'resilience');
    assert.false(this.service.isComprehensive);
    assert.true(this.service.isResilience);

    this.service.setAssessmentType('comprehensive');

    assert.true(this.service.isComprehensive);
    assert.false(this.service.isResilience);
  });

  // ─── Credentials ───────────────────────────────────────────────────────────

  test('addCredential appends empty rows with sequential ids up to the maximum', function (assert) {
    assert.strictEqual(this.service.credentials.length, 0);

    addCredentials(this.service, MAX_CREDENTIALS + 2);

    assert.strictEqual(this.service.credentials.length, MAX_CREDENTIALS);
    assert.deepEqual(
      this.service.credentials.map((c) => c.id),
      ['1', '2', '3', '4', '5']
    );
    assert.true(this.service.credentials.every((c) => c.isEmpty));
    assert.true(this.service.credentials.every((c) => !c.showPassword));
  });

  test('credential ids are never reused after a removal or a reset', function (assert) {
    addCredentials(this.service, 2);
    this.service.removeCredential(1);
    this.service.addCredential();

    assert.deepEqual(
      this.service.credentials.map((c) => c.id),
      ['1', '3']
    );

    this.service.reset();
    this.service.addCredential();

    assert.deepEqual(
      this.service.credentials.map((c) => c.id),
      ['4']
    );
  });

  test('removeCredential drops only the row at that index', function (assert) {
    addCredentials(this.service, 3);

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
    assert.strictEqual(this.service.credentials[0].role, 'admin');
  });

  test('toggleShowPassword flips the flag on that row only', function (assert) {
    addCredentials(this.service, 2);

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
    addCredentials(this.service, 4);

    fillCredential(this.service, 1, {
      role: 'admin',
      username: '',
      password: '',
    });
    fillCredential(this.service, 2, {
      role: 'admin',
      username: 'user@example.com',
      password: 'secret',
    });
    fillCredential(this.service, 3, {
      role: '   ',
      username: '   ',
      password: '',
    });

    const [empty, started, complete, blanks] = this.service.credentials;

    assert.true(empty.isEmpty);
    assert.false(empty.isIncomplete);
    assert.false(empty.isComplete);

    assert.false(started.isEmpty);
    assert.true(started.isIncomplete);
    assert.false(started.isComplete);

    assert.true(complete.isComplete);
    assert.false(complete.isIncomplete);
    assert.false(complete.isEmpty);

    assert.true(blanks.isEmpty, 'whitespace-only fields count as empty');
    assert.false(blanks.isIncomplete);
  });

  test('completeCredentials and hasIncompleteCredential summarise the rows', function (assert) {
    assert.deepEqual(this.service.completeCredentials, []);
    assert.false(this.service.hasIncompleteCredential);

    addCredentials(this.service, 2);
    fillCredential(this.service, 0, {
      role: 'admin',
      username: 'user@example.com',
      password: 'secret',
    });

    assert.deepEqual(this.service.completeCredentials, [
      this.service.credentials[0],
    ]);
    assert.false(
      this.service.hasIncompleteCredential,
      'an untouched empty row is not incomplete'
    );

    this.service.updateCredential(1, 'role', 'guest');

    assert.deepEqual(this.service.completeCredentials, [
      this.service.credentials[0],
    ]);
    assert.true(this.service.hasIncompleteCredential);
  });

  test('clearCredentials removes the credentials and keeps the uploaded app and type', function (assert) {
    this.service.setUploadedApp({
      uploadItem: uploadItemFor(this),
      file: FILE,
    });
    this.service.setAssessmentType('resilience');
    this.service.addCredential();
    fillCredential(this.service, 0, {
      role: 'admin',
      username: 'user@example.com',
      password: 'secret',
    });

    this.service.clearCredentials();

    assert.deepEqual(this.service.credentials, []);
    assert.true(this.service.hasUploadedApp);
    assert.true(this.service.isResilience);
  });

  test('reset returns everything to its starting state', function (assert) {
    this.service.setUploadedApp({
      uploadItem: uploadItemFor(this),
      file: FILE,
    });
    this.service.setAssessmentType('resilience');
    this.service.addCredential();

    this.service.reset();

    assert.false(this.service.hasUploadedApp);
    assert.strictEqual(this.service.uploadItem, null);
    assert.strictEqual(this.service.uploadedFile, null);
    assert.true(this.service.isComprehensive);
    assert.deepEqual(this.service.credentials, []);
  });
});
