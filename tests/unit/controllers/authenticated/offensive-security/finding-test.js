import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';

module(
  'Unit | Controller | authenticated/offensive-security/finding',
  function (hooks) {
    setupTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.push = (type, record) =>
        store.push(store.normalize(type, record.toJSON()));

      this.controller = this.owner.lookup(
        'controller:authenticated/offensive-security/finding'
      );
    });

    test('the crumb names the protection the finding belongs to', function (assert) {
      const finding = this.server.create('offsec-finding', {
        group: 'root_detection',
        name: 'Build tags and system properties',
        outcome: 'bypassed',
        posture: 'bypassed',
        detected: true,
      });

      const scan = this.server.create('offsec-scan', {
        id: '31',
        findings: [finding.toJSON()],
      });

      this.controller.model = {
        scan: this.push('offsec-scan', scan),
        finding: this.push('offsec-finding', finding),
      };

      const { title, models, fallbackCrumbs } = this.controller.breadcrumbs;

      assert.strictEqual(title, 'Root Detection');
      assert.deepEqual(models, ['31', String(finding.id)]);
      assert.strictEqual(fallbackCrumbs.at(-1).title, 'Root Detection');
    });

    test('the crumb falls back to the finding name when the scan does not list it', function (assert) {
      const finding = this.server.create('offsec-finding', {
        name: 'Build tags and system properties',
      });

      const scan = this.server.create('offsec-scan', {
        id: '32',
        findings: [],
      });

      this.controller.model = {
        scan: this.push('offsec-scan', scan),
        finding: this.push('offsec-finding', finding),
      };

      assert.strictEqual(
        this.controller.breadcrumbs.title,
        'Build tags and system properties'
      );
    });

    test('the crumb uses the generic label without a finding', function (assert) {
      const scan = this.server.create('offsec-scan', {
        id: '33',
        findings: [],
      });

      this.controller.model = { scan: this.push('offsec-scan', scan) };

      assert.strictEqual(
        this.controller.breadcrumbs.title,
        t('offensiveSecurity.finding')
      );
    });
  }
);
