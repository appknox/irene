import { find, render, triggerEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import {
  ReachabilityScanStatus,
  ReachabilityVerdict,
} from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  container: '[data-test-sbomComponent-reachabilityCounts]',
  analyzing: '[data-test-sbomComponent-reachabilityCountsAnalyzing]',
  notRun: '[data-test-sbomComponent-reachabilityCountsNotRun]',
  notRunTooltip: '[data-test-sbomComponent-reachabilityCountsNotRunTooltip]',
  count: (key) => `[data-test-sbomComponent-reachabilityCount="${key}"]`,
  anyCount: '[data-test-sbomComponent-reachabilityCount]',
  more: '[data-test-sbomComponent-reachabilityCountMore]',
  empty: '[data-test-sbomComponent-reachabilityCountsEmpty]',
  tooltipContent: '[data-test-ak-tooltip-content]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::ReachabilityCounts
    @sbomComponent={{this.sbomComponent}}
  />
`;

const COUNTS = {
  path_found_count: 0,
  potential_count: 0,
  no_path_found_count: 0,
  unknown_count: 0,
  advisory_count: 0,
};

module(
  'Integration | Component | sbom/scan-details/component-list/reachability-counts',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setupCell = ({ fileAttrs = {}, reachability = null }) => {
        const store = this.owner.lookup('service:store');
        const file = this.server.create('sbom-file', fileAttrs);

        store.push(store.normalize('sbom-file', file.toJSON()));

        const component = this.server.create('sbom-component', {
          sb_file: file.id,
          reachability,
        });

        this.sbomComponent = store.push(
          store.normalize('sbom-component', component.toJSON())
        );
      };
    });

    // ─── Running ──────────────────────────────────────────────────────────
    test.each(
      'it shows an analyzing chip while the scan is running',
      [[ReachabilityScanStatus.PENDING], [ReachabilityScanStatus.IN_PROGRESS]],
      async function (assert, [reachability_status]) {
        this.setupCell({ fileAttrs: { reachability_status } });

        await render(TEMPLATE);

        assert.dom(selectors.analyzing).hasText(t('analyzing'));
        assert.dom(selectors.anyCount).doesNotExist();
        assert.dom(selectors.empty).doesNotExist();
      }
    );

    // ─── Not run ──────────────────────────────────────────────────────────
    test.each(
      'it shows a dash with the reason on hover when the scan did not run',
      [
        [ReachabilityScanStatus.FAILED],
        [ReachabilityScanStatus.SKIPPED],
        [ReachabilityScanStatus.TIMED_OUT],
      ],
      async function (assert, [reachability_status]) {
        const reason = 'scan could not run';

        this.setupCell({
          fileAttrs: { reachability_status, reachability_error: reason },
        });

        await render(TEMPLATE);

        assert.dom(selectors.notRun).hasText('-');
        assert.dom(selectors.analyzing).doesNotExist();

        await triggerEvent(find(selectors.notRunTooltip), 'mouseenter');

        assert.dom(selectors.tooltipContent).hasText(reason);
      }
    );

    // ─── Counts ───────────────────────────────────────────────────────────
    test('it shows a single pill when only one verdict has findings', async function (assert) {
      this.setupCell({
        fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
        reachability: { ...COUNTS, path_found_count: 2 },
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.count('reachable'))
        .hasText(`${t('sbomModule.reachability.pathFound')} 2`);

      assert.dom(selectors.anyCount).exists({ count: 1 });
      assert.dom(selectors.more).doesNotExist();
      assert.dom(selectors.empty).doesNotExist();
    });

    test('it collapses the remaining verdicts into a +N chip with a tooltip', async function (assert) {
      this.setupCell({
        fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
        reachability: {
          ...COUNTS,
          path_found_count: 3,
          potential_count: 2,
          unknown_count: 1,
        },
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.count('reachable'))
        .hasText(`${t('sbomModule.reachability.pathFound')} 3`);

      assert.dom(selectors.anyCount).exists({ count: 1 });
      assert.dom(selectors.more).hasText('+2');

      await triggerEvent(find(selectors.more), 'mouseenter');

      assert
        .dom(selectors.tooltipContent)
        .hasText(
          `${t('sbomModule.reachability.potential')} 2 ${t('sbomModule.reachability.inconclusive')} 1`
        );
    });

    test('it skips verdicts with a zero count', async function (assert) {
      this.setupCell({
        fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
        reachability: { ...COUNTS, unknown_count: 4 },
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.count('inconclusive'))
        .hasText(`${t('sbomModule.reachability.inconclusive')} 4`);

      assert.dom(selectors.count('reachable')).doesNotExist();
    });

    test.each(
      'it labels unsupported findings as not supported, not inconclusive',
      [
        [{ unknown_count: 1, unsupported_count: 1 }],
        // Scans stored before `unsupported_count` existed.
        [{ unknown_count: 1, verdict: ReachabilityVerdict.UNSUPPORTED }],
      ],
      async function (assert, [counts]) {
        this.setupCell({
          fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
          reachability: { ...COUNTS, ...counts },
        });

        await render(TEMPLATE);

        assert
          .dom(selectors.count('unsupported'))
          .hasText(`${t('sbomModule.reachability.unsupported')} 1`);

        assert.dom(selectors.count('inconclusive')).doesNotExist();
      }
    );

    // ─── Empty ────────────────────────────────────────────────────────────
    test.each(
      'it shows a dash when there is nothing to count',
      [[null], [COUNTS]],
      async function (assert, [reachability]) {
        this.setupCell({
          fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
          reachability,
        });

        await render(TEMPLATE);

        assert.dom(selectors.empty).hasText('-');
        assert.dom(selectors.anyCount).doesNotExist();
        assert.dom(selectors.more).doesNotExist();
      }
    );
  }
);
