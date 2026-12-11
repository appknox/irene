import { find, render, triggerEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { ReachabilityScanStatus, SbomScanStatus } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  chip: '[data-test-sbomScanDetails-scanStageChip]',
  tooltip: '[data-test-sbomScanDetails-scanStageErrorTooltip]',
  tooltipContent: '[data-test-ak-tooltip-content]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ScanStageChip
    @label={{this.label}}
    @status={{this.status}}
    @error={{this.error}}
  />
`;

module(
  'Integration | Component | sbom/scan-details/scan-stage-chip',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        label: 'Reachability',
        status: SbomScanStatus.PENDING,
        error: 'stage failed',
      });
    });

    test.each(
      'it renders the label with the status text',
      [
        [SbomScanStatus.PENDING, 'chipStatus.pending'],
        [SbomScanStatus.IN_PROGRESS, 'chipStatus.inProgress'],
        [SbomScanStatus.COMPLETED, 'chipStatus.completed'],
        [SbomScanStatus.FAILED, 'chipStatus.failed'],
        [ReachabilityScanStatus.SKIPPED, 'chipStatus.skipped'],
        [ReachabilityScanStatus.TIMED_OUT, 'chipStatus.timedOut'],
        [null, 'notStarted'],
      ],
      async function (assert, [status, key]) {
        this.set('status', status);

        await render(TEMPLATE);

        assert.dom(selectors.chip).hasText(`${this.label}: ${t(key)}`);
      }
    );

    test.each(
      'it shows the error on hover for failed, skipped and timed out stages',
      [
        [SbomScanStatus.FAILED],
        [ReachabilityScanStatus.SKIPPED],
        [ReachabilityScanStatus.TIMED_OUT],
      ],
      async function (assert, [status]) {
        this.set('status', status);

        await render(TEMPLATE);

        await triggerEvent(find(selectors.tooltip), 'mouseenter');

        assert.dom(selectors.tooltipContent).hasText(this.error);
      }
    );

    test.each(
      'it shows no error tooltip for stages that are not in an error state',
      [
        [SbomScanStatus.PENDING],
        [SbomScanStatus.IN_PROGRESS],
        [SbomScanStatus.COMPLETED],
        [null],
      ],
      async function (assert, [status]) {
        this.set('status', status);

        await render(TEMPLATE);

        await triggerEvent(find(selectors.tooltip), 'mouseenter');

        assert.dom(selectors.tooltipContent).doesNotExist();
      }
    );
  }
);
