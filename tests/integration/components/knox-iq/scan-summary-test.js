import { find, findAll, render, waitFor } from '@ember/test-helpers';
import { t } from 'ember-intl/test-support';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';
import Service from '@ember/service';
import { faker } from '@faker-js/faker';

import { setupFileExploitabilityMirageEndpoint } from 'irene/tests/helpers/knoxiq-test-utils';
import { setupFileModelEndpoints } from 'irene/tests/helpers/file-model-utils';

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

module('Integration | Component | knox-iq/scan-summary', function (hooks) {
  setupRenderingTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(async function () {
    this.server.createList('organization', 1);
    this.owner.register('service:notifications', NotificationsStub);

    const store = this.owner.lookup('service:store');
    const project = this.server.create('project', { id: '1' });
    const profile = this.server.create('profile');
    const file = this.server.create('file', { project: project.id });

    this.file = store.push(
      store.normalize('file', {
        ...file.toJSON(),
        project: project.id,
        profile: profile.id,
      })
    );

    const { file_risk_info } = setupFileModelEndpoints(this.server);

    this.file_risk_info = file_risk_info;

    this.server.get('/v3/projects/:id', (schema, req) => ({
      id: req.params.id,
    }));

    await this.owner.lookup('service:organization').load();
  });

  test('shows pending accent when no scan has completed', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server, {
      exploitability_count_high: 3,
      exploitability_count_medium: 1,
      exploitability_count_low: 5,
      exploitability_count_passed: 0,
      exploitability_count_unknown: 0,
    });

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{false}}
      />
    `);

    assert.dom('[data-test-knoxiq-scan-summary]').exists();

    assert.ok(
      find('[data-test-knoxiq-scan-summary-accent]')?.className.includes(
        'pending'
      ),
      'accent bar class should contain "pending"'
    );
  });

  test('shows done accent when at least one scan has completed', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server, {
      exploitability_count_high: 1,
      exploitability_count_medium: 0,
      exploitability_count_low: 0,
      exploitability_count_passed: 0,
      exploitability_count_unknown: 0,
    });

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{true}}
      />
    `);

    assert.ok(
      find('[data-test-knoxiq-scan-summary-accent]')?.className.includes(
        'done'
      ),
      'accent bar class should contain "done"'
    );
  });

  test('displays correct exploitability counts from the API', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server, {
      exploitability_count_high: 4,
      exploitability_count_medium: 2,
      exploitability_count_low: 7,
      exploitability_count_passed: 0,
      exploitability_count_unknown: 0,
    });

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{false}}
      />
    `);

    await waitFor(
      '[data-test-knoxiq-scan-summary-exploitability-count="high"]',
      { timeout: 5000 }
    );

    assert
      .dom('[data-test-knoxiq-scan-summary-exploitability-count="high"]')
      .includesText('04');

    assert
      .dom('[data-test-knoxiq-scan-summary-exploitability-count="medium"]')
      .includesText('02');

    assert
      .dom('[data-test-knoxiq-scan-summary-exploitability-count="low"]')
      .includesText('07');
  });

  // ─── Health score column ─────────────────────────────────────────────────────
  test('shows health score column when a score is available in the store', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server);

    this.server.get('/v3/files/:id/health_score_audit', () => ({
      current_score: {
        knoxiq_enabled: false,
        score: 73,
        score_type: 'severity_based',
        status: 'fair',
      },
      audit_trail: [],
    }));

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{true}}
      />
    `);

    await waitFor('[data-test-fileDetailSeverityLevel-healthScore]', {
      timeout: 3000,
    });

    assert.dom('[data-test-fileDetailSeverityLevel-healthScore]').exists();
    assert.dom('[data-test-knoxiq-scan-summary-exploitability]').exists();
    assert.dom('[data-test-knoxiq-scan-summary-severity]').exists();
  });

  test('requests the health score audit once to decide on and render the score', async function (assert) {
    const score = faker.number.int({ min: 0, max: 100 });
    let requestCount = 0;

    setupFileExploitabilityMirageEndpoint(this.server);

    this.server.get('/v3/files/:id/health_score_audit', () => {
      requestCount += 1;

      return {
        current_score: {
          knoxiq_enabled: true,
          score,
          score_type: 'severity_based',
          status: 'fair',
        },
        audit_trail: [],
      };
    });

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{true}}
      />
    `);

    assert
      .dom('[data-test-fileDetailSeverityLevel-healthScore-score]')
      .hasText(String(score));

    assert.strictEqual(requestCount, 1);
  });

  test('hides health score column and keeps exploitability and severity when no score exists', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server);

    this.server.get('/v3/files/:id/health_score_audit', () => ({
      current_score: null,
      audit_trail: [],
    }));

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{false}}
      />
    `);

    await waitFor('[data-test-knoxiq-scan-summary-exploitability]', {
      timeout: 3000,
    });

    assert
      .dom('[data-test-fileDetailSeverityLevel-healthScore]')
      .doesNotExist();

    const exploitability = findAll(
      '[data-test-knoxiq-scan-summary-exploitability]'
    );
    const severity = findAll('[data-test-knoxiq-scan-summary-severity]');

    assert.strictEqual(
      exploitability.length,
      1,
      'exploitability section renders'
    );
    assert.strictEqual(severity.length, 1, 'severity section renders');
  });

  test('displays severity counts from file-risk data', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server);

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{true}}
      />
    `);

    await waitFor('[data-test-knoxiq-scan-summary-severity-counts]', {
      timeout: 5000,
    });

    const criticalCount = String(
      this.file_risk_info.risk_count_critical
    ).padStart(2, '0');

    assert
      .dom('[data-test-knoxiq-scan-summary-severity-count="critical"]')
      .includesText(criticalCount);
  });

  test('links to autofix details for this file when autofix is enabled', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server);

    const store = this.owner.lookup('service:store');
    const organizationService = this.owner.lookup('service:organization');

    store.push({
      data: {
        id: '1',
        type: 'project',
        relationships: {
          organization: {
            data: {
              id: organizationService.selected?.id,
              type: 'organization',
            },
          },
        },
      },
    });

    organizationService.selected?.set('aiFeatures', { autofix: true });

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{false}}
      />
    `);

    const href = find(
      '[data-test-knoxiq-scan-summary-autofix-link]'
    )?.getAttribute('href');

    assert
      .dom('[data-test-knoxiq-scan-summary-autofix-link]')
      .includesText(t('autofix.detailsTitle'));
    assert.ok(href?.includes('/dashboard/project/1/autofix'), href);
    assert.ok(href?.includes(`file_id=${this.file.id}`), href);
  });

  test('hides the autofix details link when autofix is disabled for the organization', async function (assert) {
    setupFileExploitabilityMirageEndpoint(this.server);

    const organizationService = this.owner.lookup('service:organization');
    const projectRecord = this.file.belongsTo('project').value();

    projectRecord?.set('organization', organizationService.selected);
    organizationService.selected?.set('aiFeatures', { autofix: false });

    await render(hbs`
      <KnoxIq::ScanSummary
        @file={{this.file}}
        @hasAnyKnoxiqScanCompleted={{false}}
      />
    `);

    assert.dom('[data-test-knoxiq-scan-summary-autofix-link]').doesNotExist();
  });
});
