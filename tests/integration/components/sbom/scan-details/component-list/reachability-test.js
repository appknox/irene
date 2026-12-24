import { find, render, triggerEvent } from '@ember/test-helpers';
import { faker } from '@faker-js/faker';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import {
  FindingExposure,
  ReachabilityScanStatus,
  ReachabilityVerdict,
} from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  analyzing: '[data-test-sbomComponent-reachabilityAnalyzing]',
  notRun: '[data-test-sbomComponent-reachabilityNotRun]',
  notRunTooltip: '[data-test-sbomComponent-reachabilityNotRunTooltip]',
  notApplicable: '[data-test-sbomComponent-reachabilityNotApplicable]',
  chip: '[data-test-sbomReachability-status]',
  chipTooltip: '[data-test-sbomReachability-tooltip]',
  tooltipContent: '[data-test-ak-tooltip-content]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ScanDetails::ComponentList::Reachability
    @sbomComponent={{this.sbomComponent}}
  />
`;

// ─── Helpers ───
/**
 * Create a mirage sbom-file + sbom-component pair and push both into the store
 * so the cell can read the scan status through the component's sbFile relation.
 */
function setupCell(context, { fileAttrs = {}, componentAttrs = {} }) {
  const store = context.owner.lookup('service:store');

  const file = context.server.create('sbom-file', fileAttrs);

  store.push(store.normalize('sbom-file', file.toJSON()));

  const component = context.server.create('sbom-component', {
    sb_file: file.id,
    vulnerabilities_count: 1,
    ...componentAttrs,
  });

  context.sbomComponent = store.push(
    store.normalize('sbom-component', component.toJSON())
  );

  return { file, component };
}

module(
  'Integration | Component | sbom/scan-details/component-list/reachability',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    // ─── Running ────────────────────────────────────────────────────────────
    test.each(
      'it shows an analyzing chip while the scan is running',
      [[ReachabilityScanStatus.PENDING], [ReachabilityScanStatus.IN_PROGRESS]],
      async function (assert, [scanStatus]) {
        setupCell(this, {
          fileAttrs: { reachability_status: scanStatus },
        });

        await render(TEMPLATE);

        assert.dom(selectors.analyzing).hasText(t('analyzing'));
        assert.dom(selectors.chip).doesNotExist();
      }
    );

    // ─── Not run ────────────────────────────────────────────────────────────
    test.each(
      'it shows a muted dash with the reason on hover when the scan did not run',
      [
        [ReachabilityScanStatus.FAILED, faker.lorem.sentence()],
        [ReachabilityScanStatus.SKIPPED, faker.lorem.sentence()],
        [ReachabilityScanStatus.TIMED_OUT, faker.lorem.sentence()],
      ],
      async function (assert, [scanStatus, reason]) {
        setupCell(this, {
          fileAttrs: {
            reachability_status: scanStatus,
            reachability_error: reason,
          },
        });

        await render(TEMPLATE);

        assert.dom(selectors.notRun).hasText('-');
        assert.dom(selectors.analyzing).doesNotExist();

        await triggerEvent(find(selectors.notRunTooltip), 'mouseenter');

        assert.dom(selectors.tooltipContent).hasText(reason);
      }
    );

    test('it shows a dash without a tooltip when the scan did not run and has no reason', async function (assert) {
      setupCell(this, {
        fileAttrs: {
          reachability_status: ReachabilityScanStatus.FAILED,
          reachability_error: '',
        },
      });

      await render(TEMPLATE);

      assert.dom(selectors.notRun).hasText('-');
      assert.dom(selectors.notRunTooltip).doesNotExist();
    });

    // ─── Not applicable ─────────────────────────────────────────────────────
    test('it shows a dash for a completed scan with no vulnerable findings', async function (assert) {
      setupCell(this, {
        fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
      });

      await render(TEMPLATE);

      assert.dom(selectors.notApplicable).hasText('–');
      assert.dom(selectors.chip).doesNotExist();
    });

    // ─── Findings ───────────────────────────────────────────────────────────
    test.each(
      'it shows the chip for the component exposure',
      [
        [
          ReachabilityVerdict.CONFIRMED_REACHABLE,
          FindingExposure.CONFIRMED,
          'sbomModule.reachability.pathFound',
        ],
        [
          ReachabilityVerdict.POTENTIALLY_REACHABLE,
          FindingExposure.POTENTIAL,
          'sbomModule.reachability.potential',
        ],
        [
          ReachabilityVerdict.NO_PATH_FOUND,
          FindingExposure.NONE_OBSERVED,
          'sbomModule.reachability.noPathFound',
        ],
        [
          ReachabilityVerdict.UNKNOWN,
          FindingExposure.UNKNOWN,
          'sbomModule.reachability.inconclusive',
        ],
      ],
      async function (assert, [verdict, exposure, labelKey]) {
        setupCell(this, {
          fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
          componentAttrs: {
            reachability: {
              verdict,
              exposure,
              path_found_count: 0,
              potential_count: 0,
              no_path_found_count: 0,
              unknown_count: 0,
              advisory_count: 1,
            },
          },
        });

        await render(TEMPLATE);

        assert.dom(selectors.chip).hasText(t(labelKey));
        assert.dom(selectors.notApplicable).doesNotExist();
      }
    );

    test('it shows the reason on hover for an unsupported component', async function (assert) {
      const summary = 'This app build is encrypted.';

      setupCell(this, {
        fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
        componentAttrs: {
          reachability: {
            verdict: ReachabilityVerdict.UNSUPPORTED,
            exposure: FindingExposure.UNSUPPORTED,
            path_found_count: 0,
            unknown_count: 1,
            unsupported_count: 1,
            advisory_count: 1,
            summary,
          },
        },
      });

      await render(TEMPLATE);
      await triggerEvent(find(selectors.chipTooltip), 'mouseenter');

      assert.dom(selectors.tooltipContent).hasText(summary);
    });

    test('it shows a dash instead of analyzing for secure components', async function (assert) {
      setupCell(this, {
        fileAttrs: { reachability_status: ReachabilityScanStatus.IN_PROGRESS },
        componentAttrs: { vulnerabilities_count: 0 },
      });

      await render(TEMPLATE);

      assert.dom(selectors.notApplicable).exists();
      assert.dom(selectors.analyzing).doesNotExist();
    });

    test('an explicit sbomFile arg takes precedence over the component file', async function (assert) {
      setupCell(this, {
        fileAttrs: { reachability_status: ReachabilityScanStatus.COMPLETED },
      });

      const store = this.owner.lookup('service:store');

      const runningFile = this.server.create('sbom-file', {
        reachability_status: ReachabilityScanStatus.IN_PROGRESS,
      });

      this.sbomFile = store.push(
        store.normalize('sbom-file', runningFile.toJSON())
      );

      await render(hbs`
        <Sbom::ScanDetails::ComponentList::Reachability
          @sbomComponent={{this.sbomComponent}}
          @sbomFile={{this.sbomFile}}
        />
      `);

      assert.dom(selectors.analyzing).hasText(t('analyzing'));
    });
  }
);
