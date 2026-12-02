import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

const SELECTORS = {
  chip: (key) => `[data-test-offensiveSecurity-statusChip-${key}]`,
  anyChip:
    '[data-test-offensiveSecurity-statusChip-failed], [data-test-offensiveSecurity-statusChip-completed], [data-test-offensiveSecurity-statusChip-pending], [data-test-offensiveSecurity-statusChip-queued], [data-test-offensiveSecurity-statusChip-running]',
  extra: '[data-test-extra-attribute]',
};

const TEMPLATE = hbs`<OffensiveSecurity::StatusChip
  @scan={{this.scan}}
  @bordered={{this.bordered}}
  data-test-extra-attribute
/>`;

const CASES = [
  [SCAN_STATUS.FAILED, 'failed', 'offensiveSecurity.status.failed', /error/],
  [
    SCAN_STATUS.COMPLETED,
    'completed',
    'offensiveSecurity.status.completed',
    /check-circle/,
  ],
  [
    SCAN_STATUS.NOT_STARTED,
    'pending',
    'offensiveSecurity.status.notStarted',
    null,
  ],
  [SCAN_STATUS.QUEUED, 'queued', 'offensiveSecurity.status.queued', null],
  [SCAN_STATUS.RUNNING, 'running', 'offensiveSecurity.status.running', null],
];

module(
  'Integration | Component | offensive-security/status-chip',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushScan = (status) => {
        const scan = this.server.create('offsec-scan', { status });

        return this.store.push(
          this.store.normalize('offsec-scan', scan.toJSON())
        );
      };

      this.setProperties({ scan: null, bordered: false });
    });

    test.each(
      'renders exactly one chip for each scan status, with its label',
      CASES,
      async function (assert, [status, key, labelKey, iconName]) {
        this.set('scan', this.pushScan(status));

        await render(TEMPLATE);

        assert.strictEqual(
          document.querySelectorAll(SELECTORS.anyChip).length,
          1,
          'only one chip is rendered'
        );

        assert.dom(SELECTORS.chip(key)).hasText(t(labelKey));

        if (iconName) {
          assert
            .dom(`${SELECTORS.chip(key)} [data-test-ak-icon]`)
            .hasAttribute('icon', iconName);
        } else {
          assert
            .dom(`${SELECTORS.chip(key)} [data-test-ak-icon]`)
            .doesNotExist();
        }
      }
    );

    test.each(
      'spreads extra attributes onto the chip',
      CASES,
      async function (assert, [status, key]) {
        this.set('scan', this.pushScan(status));

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.chip(key))
          .hasAttribute('data-test-extra-attribute');
        assert.dom(SELECTORS.extra).exists({ count: 1 });
      }
    );

    test('bordered scans render the same chip and label', async function (assert) {
      this.set('scan', this.pushScan(SCAN_STATUS.COMPLETED));
      this.set('bordered', true);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.chip('completed'))
        .hasText(t('offensiveSecurity.status.completed'));
    });
  }
);
