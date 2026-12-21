import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, fillIn, find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { faker } from '@faker-js/faker';

import { MAX_CREDENTIALS } from 'irene/services/offsec-new-assessment';

// ─── Selectors ───────────────────────────────────────────────────────────────

const SELECTORS = {
  card: '[data-test-offensiveSecurity-newAssessment-credentialsCard]',
  title: '[data-test-offensiveSecurity-newAssessment-credentialsTitle]',
  optionalChip:
    '[data-test-offensiveSecurity-newAssessment-credentialsOptionalChip]',
  subtitle: '[data-test-offensiveSecurity-newAssessment-credentialsSubtitle]',
  count: '[data-test-offensiveSecurity-newAssessment-credentialsCount]',
  empty: '[data-test-offensiveSecurity-newAssessment-credentialsEmpty]',
  emptyText: '[data-test-offensiveSecurity-newAssessment-credentialsEmptyText]',
  addFirstBtn:
    '[data-test-offensiveSecurity-newAssessment-addFirstCredentialBtn]',
  addRoleBtn: '[data-test-offensiveSecurity-newAssessment-addRoleBtn]',
  roleLabel:
    '[data-test-offensiveSecurity-newAssessment-credentialsLabel-role]',
  usernameLabel:
    '[data-test-offensiveSecurity-newAssessment-credentialsLabel-username]',
  passwordLabel:
    '[data-test-offensiveSecurity-newAssessment-credentialsLabel-password]',
  rows: '[data-test-offensiveSecurity-newAssessment-credentialRow]',
  role: (i) => `[data-test-offensiveSecurity-newAssessment-credRole="${i}"]`,
  username: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credUsername="${i}"]`,
  password: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credPassword="${i}"]`,
  showHideBtn: (i) =>
    `[data-test-offensiveSecurity-newAssessment-showHideBtn="${i}"]`,
  removeBtn: (i) =>
    `[data-test-offensiveSecurity-newAssessment-removeCredBtn="${i}"]`,
  rowError: (i) =>
    `[data-test-offensiveSecurity-newAssessment-credentialRowError="${i}"]`,
  anyRowError: '[data-test-offensiveSecurity-newAssessment-credentialRowError]',
};

// ─── Template ────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::NewAssessment::Credentials />`;

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ADMIN = {
  role: 'Admin',
  username: 'admin@example.com',
  password: 'Secret123!',
};

const VIEWER = {
  role: 'Viewer',
  username: 'viewer@example.com',
  password: faker.internet.password(),
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function fillRow(index, { role, username, password }) {
  await fillIn(SELECTORS.role(index), role);
  await fillIn(SELECTORS.username(index), username);
  await fillIn(SELECTORS.password(index), password);
}

function countText(count) {
  return t('offensiveSecurity.credentialsCount', {
    count,
    max: MAX_CREDENTIALS,
  });
}

// ─── Test suite ──────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/new-assessment/credentials',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.service = this.owner.lookup('service:offsec-new-assessment');
    });

    // ─── Empty state ───────────────────────────────────────────────────────────

    test('it renders the heading and empty state when no credential is added', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.title)
        .hasText(t('offensiveSecurity.testCredentials'));
      assert.dom(SELECTORS.optionalChip).hasText(t('optional'));
      assert
        .dom(SELECTORS.subtitle)
        .hasText(t('offensiveSecurity.testCredentialsSubtitle'));

      assert
        .dom(SELECTORS.emptyText)
        .hasText(t('offensiveSecurity.noCredentialsAdded'));
      assert
        .dom(SELECTORS.addFirstBtn)
        .hasText(t('offensiveSecurity.addCredential'));
      assert.dom(SELECTORS.addFirstBtn).isNotDisabled();

      assert.dom(SELECTORS.count).doesNotExist();
      assert.dom(SELECTORS.rows).doesNotExist();
      assert.dom(SELECTORS.roleLabel).doesNotExist();
      assert.dom(SELECTORS.addRoleBtn).doesNotExist();
    });

    // ─── Adding rows ───────────────────────────────────────────────────────────

    test('adding the first credential renders one empty row with its column labels', async function (assert) {
      await render(TEMPLATE);

      assert.strictEqual(this.service.credentials.length, 0);

      await click(SELECTORS.addFirstBtn);

      assert.strictEqual(this.service.credentials.length, 1);
      assert.strictEqual(findAll(SELECTORS.rows).length, 1);
      assert.dom(SELECTORS.empty).doesNotExist();
      assert.dom(SELECTORS.count).hasText(countText(1));

      assert.dom(SELECTORS.roleLabel).hasText(t('offensiveSecurity.roleLabel'));
      assert
        .dom(SELECTORS.usernameLabel)
        .hasText(t('offensiveSecurity.usernameEmail'));
      assert.dom(SELECTORS.passwordLabel).hasText(t('password'));

      assert.dom(SELECTORS.role(0)).hasNoValue();
      assert
        .dom(SELECTORS.role(0))
        .hasAttribute('placeholder', t('offensiveSecurity.rolePlaceholder'));
      assert
        .dom(SELECTORS.role(0))
        .hasAttribute('aria-label', t('offensiveSecurity.roleLabel'));

      assert.dom(SELECTORS.username(0)).hasNoValue();
      assert
        .dom(SELECTORS.username(0))
        .hasAttribute(
          'placeholder',
          t('offensiveSecurity.usernamePlaceholder')
        );
      assert
        .dom(SELECTORS.username(0))
        .hasAttribute('aria-label', t('offensiveSecurity.usernameEmail'));

      assert.dom(SELECTORS.password(0)).hasNoValue();
      assert.dom(SELECTORS.password(0)).hasAttribute('type', 'password');
      assert
        .dom(SELECTORS.password(0))
        .hasAttribute('placeholder', t('password'));
      assert
        .dom(SELECTORS.password(0))
        .hasAttribute('aria-label', t('password'));

      assert
        .dom(SELECTORS.removeBtn(0))
        .hasAttribute('aria-label', t('offensiveSecurity.removeCredential'));
      assert.dom(SELECTORS.anyRowError).doesNotExist();

      assert
        .dom(SELECTORS.addRoleBtn)
        .hasText(t('offensiveSecurity.addAnotherCredential'));
      assert.dom(SELECTORS.addRoleBtn).isNotDisabled();
    });

    test('adding rows up to the maximum disables the add button', async function (assert) {
      for (let i = 0; i < MAX_CREDENTIALS - 1; i++) {
        this.service.addCredential();
      }

      await render(TEMPLATE);

      assert.strictEqual(findAll(SELECTORS.rows).length, MAX_CREDENTIALS - 1);
      assert.dom(SELECTORS.count).hasText(countText(MAX_CREDENTIALS - 1));
      assert.dom(SELECTORS.addRoleBtn).isNotDisabled();

      await click(SELECTORS.addRoleBtn);

      assert.strictEqual(findAll(SELECTORS.rows).length, MAX_CREDENTIALS);
      assert.dom(SELECTORS.count).hasText(countText(MAX_CREDENTIALS));
      assert.dom(SELECTORS.addRoleBtn).isDisabled();
    });

    // ─── Editing rows ──────────────────────────────────────────────────────────

    test('typing in a row stores the values in the service', async function (assert) {
      await render(TEMPLATE);
      await click(SELECTORS.addFirstBtn);

      await fillRow(0, ADMIN);

      const [credential] = this.service.credentials;

      assert.strictEqual(credential.role, ADMIN.role);
      assert.strictEqual(credential.username, ADMIN.username);
      assert.strictEqual(credential.password, ADMIN.password);
      assert.dom(SELECTORS.role(0)).hasValue(ADMIN.role);
      assert.dom(SELECTORS.username(0)).hasValue(ADMIN.username);
      assert.dom(SELECTORS.password(0)).hasValue(ADMIN.password);
    });

    test('the eye button shows and hides the password', async function (assert) {
      await render(TEMPLATE);
      await click(SELECTORS.addFirstBtn);
      await fillIn(SELECTORS.password(0), ADMIN.password);

      assert.dom(SELECTORS.password(0)).hasAttribute('type', 'password');
      assert
        .dom(SELECTORS.showHideBtn(0))
        .hasAttribute('aria-label', t('offensiveSecurity.show'));
      assert
        .dom(SELECTORS.showHideBtn(0))
        .hasAttribute('title', t('offensiveSecurity.show'));

      await click(SELECTORS.showHideBtn(0));

      assert.dom(SELECTORS.password(0)).hasAttribute('type', 'text');
      assert.dom(SELECTORS.password(0)).hasValue(ADMIN.password);
      assert
        .dom(SELECTORS.showHideBtn(0))
        .hasAttribute('aria-label', t('offensiveSecurity.hide'));
      assert
        .dom(SELECTORS.showHideBtn(0))
        .hasAttribute('title', t('offensiveSecurity.hide'));

      await click(SELECTORS.showHideBtn(0));

      assert.dom(SELECTORS.password(0)).hasAttribute('type', 'password');
      assert
        .dom(SELECTORS.showHideBtn(0))
        .hasAttribute('aria-label', t('offensiveSecurity.show'));
    });

    test('a partly filled row shows an error until all three fields are filled', async function (assert) {
      await render(TEMPLATE);
      await click(SELECTORS.addFirstBtn);

      assert.dom(SELECTORS.anyRowError).doesNotExist();

      await fillIn(SELECTORS.username(0), ADMIN.username);

      assert
        .dom(SELECTORS.rowError(0))
        .hasText(t('offensiveSecurity.credentialRowIncomplete'));
      assert.dom(SELECTORS.rowError(0)).hasAttribute('role', 'alert');

      await fillIn(SELECTORS.role(0), ADMIN.role);

      assert
        .dom(SELECTORS.rowError(0))
        .hasText(t('offensiveSecurity.credentialRowIncomplete'));

      await fillIn(SELECTORS.password(0), ADMIN.password);

      assert.dom(SELECTORS.anyRowError).doesNotExist();
    });

    // ─── Removing rows ─────────────────────────────────────────────────────────

    test('removing a row keeps the others and the last removal brings back the empty state', async function (assert) {
      await render(TEMPLATE);
      await click(SELECTORS.addFirstBtn);
      await click(SELECTORS.addRoleBtn);
      await fillRow(0, ADMIN);
      await fillRow(1, VIEWER);

      assert.strictEqual(findAll(SELECTORS.rows).length, 2);
      assert.dom(SELECTORS.count).hasText(countText(2));

      await click(SELECTORS.removeBtn(0));

      assert.strictEqual(findAll(SELECTORS.rows).length, 1);
      assert.dom(SELECTORS.count).hasText(countText(1));
      assert.dom(SELECTORS.role(0)).hasValue(VIEWER.role);
      assert.dom(SELECTORS.username(0)).hasValue(VIEWER.username);
      assert.dom(SELECTORS.password(0)).hasValue(VIEWER.password);
      assert.deepEqual(
        this.service.credentials.map((c) => c.role),
        [VIEWER.role]
      );

      await click(SELECTORS.removeBtn(0));

      assert.dom(SELECTORS.rows).doesNotExist();
      assert.dom(SELECTORS.count).doesNotExist();
      assert
        .dom(SELECTORS.emptyText)
        .hasText(t('offensiveSecurity.noCredentialsAdded'));
      assert.strictEqual(this.service.credentials.length, 0);
    });

    // ─── Form submit ───────────────────────────────────────────────────────────

    test('submitting the form is prevented and keeps the rows', async function (assert) {
      await render(TEMPLATE);
      await click(SELECTORS.addFirstBtn);
      await fillRow(0, ADMIN);

      const submitEvent = new Event('submit', { cancelable: true });

      find(SELECTORS.card).dispatchEvent(submitEvent);

      assert.true(submitEvent.defaultPrevented);
      assert.strictEqual(findAll(SELECTORS.rows).length, 1);
      assert.dom(SELECTORS.role(0)).hasValue(ADMIN.role);
    });
  }
);
