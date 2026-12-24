import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

const SELECTORS = {
  list: '[data-test-offensiveSecurity-findingsList]',
  updatingLive: '[data-test-offensiveSecurity-findingsList-updatingLive]',
  posture: '[data-test-offensiveSecurity-findingsList-posture]',
  postureSegment: (key) =>
    `[data-test-offensiveSecurity-findingsList-postureSegment="${key}"]`,
  anySegment: '[data-test-offensiveSecurity-findingsList-postureSegment]',
  group: (key) => `[data-test-offensiveSecurity-findingsList-group="${key}"]`,
  anyGroup: '[data-test-offensiveSecurity-findingsList-groupHeader]',
  groupTitle: '[data-test-offensiveSecurity-findingsList-groupTitle]',
  groupSummary: '[data-test-offensiveSecurity-findingsList-groupSummary]',
  groupOutcome: '[data-test-offensiveSecurity-findingsList-groupOutcome]',
  groupCount: '[data-test-offensiveSecurity-findingsList-groupCount]',
  empty: '[data-test-offensiveSecurity-findingsList-empty]',
  legend: (key) => `[data-test-offensiveSecurity-findingsList-legend="${key}"]`,
  anyLegend: '[data-test-offensiveSecurity-findingsList-legend]',
  runOutcome: '[data-test-offensiveSecurity-findingsList-runOutcome]',
  verdict: '[data-test-offensiveSecurity-findingsList-verdict]',
  statusHeader: '[data-test-offensiveSecurity-findingsList-statusHeader]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::FindingsList
  @scan={{this.scan}}
  @findings={{this.findings}}
  @onFindingClick={{this.onFindingClick}}
/>`;

const finding = (id, overrides) => ({
  id,
  signature_id: `sig-${id}`,
  name: `Check ${id}`,
  category: 'root_detection',
  detected: true,
  outcome: 'resisted',
  order: 0,
  ...overrides,
});

module(
  'Integration | Component | offensive-security/scan-results/findings-list',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushScan = (status, attrs = {}) => {
        const scan = this.server.create('offsec-scan', { status, ...attrs });

        return this.store.push(
          this.store.normalize('offsec-scan', scan.toJSON())
        );
      };

      this.setProperties({
        scan: this.pushScan(SCAN_STATUS.COMPLETED),
        findings: [],
        clickedIds: [],
        onFindingClick: (id) => this.clickedIds.push(id),
      });
    });

    // ─── Empty and live states ─────────────────────────────────────────────────

    test('a finished run with nothing to list says so and has no posture card', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.empty)
        .hasText(t('offensiveSecurity.noProtectionsToList'));
      assert.dom(SELECTORS.posture).doesNotExist();
      assert.dom(SELECTORS.anyGroup).doesNotExist();
      assert.dom(SELECTORS.updatingLive).doesNotExist();
    });

    test('a run in progress shows the updating indicator and the recording message', async function (assert) {
      this.set('scan', this.pushScan(SCAN_STATUS.RUNNING));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.updatingLive)
        .hasText(t('offensiveSecurity.updatingLive'));
      assert
        .dom(SELECTORS.empty)
        .hasText(t('offensiveSecurity.findingsRecording'));
    });

    test.each(
      'a protection in a posture the list does not show is left out',
      [
        [{ posture: 'active_untested', outcome: 'not_attempted' }],
        [{ posture: 'not_enforced', outcome: 'not_attempted' }],
        [{ posture: 'untested', outcome: 'resisted' }],
        [{ outcome: 'not_attempted', triggered: true }],
        [{ outcome: 'not_attempted', triggered: false }],
        [{ outcome: 'error' }],
      ],
      async function (assert, [overrides]) {
        this.set('findings', [finding(1, overrides)]);

        await render(TEMPLATE);

        assert.dom(SELECTORS.anyGroup).doesNotExist();
        assert.dom(SELECTORS.posture).doesNotExist();
        assert
          .dom(SELECTORS.empty)
          .hasText(t('offensiveSecurity.noProtectionsToList'));
      }
    );

    // ─── Groups ────────────────────────────────────────────────────────────────

    test.each(
      'each posture maps to the status its group shows',
      [
        ['bypassed', 'bypassed', 'offensiveSecurity.outcome.bypassed'],
        [
          'reaction_cut',
          'neutralized',
          'offensiveSecurity.outcome.neutralized',
        ],
        [
          'bypassed_inferred',
          'neutralized',
          'offensiveSecurity.outcome.neutralized',
        ],
        ['held', 'held', 'offensiveSecurity.postureHeld'],
        ['held_inferred', 'held', 'offensiveSecurity.postureHeld'],
      ],
      async function (assert, [posture, status, labelKey]) {
        this.set('findings', [finding(1, { outcome: 'resisted', posture })]);

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.groupOutcome)
          .hasAttribute(
            'data-test-offensiveSecurity-findingsList-groupOutcome',
            status
          )
          .hasText(t(labelKey));
      }
    );

    test('a scan synced before the API sent a posture falls back to the outcome', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'a', outcome: 'bypassed' }),
        finding(2, { group: 'b', outcome: 'resisted' }),
      ]);

      await render(TEMPLATE);

      assert
        .dom(`${SELECTORS.group('a')} ${SELECTORS.groupOutcome}`)
        .hasText(t('offensiveSecurity.outcome.bypassed'));
      assert
        .dom(`${SELECTORS.group('b')} ${SELECTORS.groupOutcome}`)
        .hasText(t('offensiveSecurity.postureHeld'));
    });

    test('findings are grouped by key with a title-cased name, joined names and counts', async function (assert) {
      this.set('findings', [
        finding(1, {
          group: 'ssl-pinning',
          name: 'Pin A',
          outcome: 'bypassed',
        }),
        finding(2, {
          group: 'ssl-pinning',
          name: 'Pin B',
          outcome: 'resisted',
        }),
        finding(3, {
          group: 'anti_debug/ptrace',
          name: 'Ptrace',
          outcome: 'resisted',
          triggered: true,
        }),
        finding(4, {
          group: undefined,
          signature_id: undefined,
          category: undefined,
          name: 'Loose',
          outcome: 'resisted',
        }),
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anyGroup).exists({ count: 3 });

      const ssl = find(SELECTORS.group('ssl-pinning'));

      assert.dom(SELECTORS.groupTitle, ssl).hasText('SSL Pinning');
      assert.dom(SELECTORS.groupSummary, ssl).hasText('Pin A, Pin B');
      assert.dom(SELECTORS.groupCount, ssl).hasText('2/2');
      assert
        .dom(SELECTORS.groupOutcome, ssl)
        .hasText(t('offensiveSecurity.outcome.bypassed'));

      assert
        .dom(SELECTORS.groupTitle, find(SELECTORS.group('anti_debug/ptrace')))
        .hasText('Anti Debug Ptrace');

      assert
        .dom(SELECTORS.groupTitle, find(SELECTORS.group('other')))
        .hasText('Other');
    });

    test('a group takes the posture of its worst finding and counts its untested checks', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'g', posture: 'held', order: 0 }),
        finding(2, { group: 'g', posture: 'reaction_cut', order: 1 }),
        finding(3, { group: 'g', posture: 'untested', order: 2 }),
        finding(4, { group: 'h', posture: 'held_inferred', order: 0 }),
        finding(5, { group: 'h', posture: 'bypassed', order: 1 }),
      ]);

      await render(TEMPLATE);

      const g = find(SELECTORS.group('g'));

      assert
        .dom(SELECTORS.groupOutcome, g)
        .hasAttribute(
          'data-test-offensiveSecurity-findingsList-groupOutcome',
          'neutralized'
        );
      assert.dom(SELECTORS.groupCount, g).hasText('2/3');

      const h = find(SELECTORS.group('h'));

      assert
        .dom(SELECTORS.groupOutcome, h)
        .hasAttribute(
          'data-test-offensiveSecurity-findingsList-groupOutcome',
          'bypassed'
        );
      assert
        .dom(SELECTORS.groupCount, h)
        .hasText('1/2', 'an inferred hold was deduced, not seen firing');
    });

    test('a check that fired without a bypass counts as triggered in its group', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'g', outcome: 'resisted' }),
        finding(2, { group: 'g', outcome: 'not_attempted', triggered: true }),
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.groupCount).hasText('2/2');
    });

    test('clicking a group hands back the id of its first finding', async function (assert) {
      this.set('findings', [
        finding(11, { group: 'a', outcome: 'resisted', order: 1 }),
        finding(12, { group: 'a', outcome: 'bypassed', order: 0 }),
        finding(21, { group: 'b', outcome: 'resisted' }),
      ]);

      await render(TEMPLATE);

      assert.deepEqual(this.clickedIds, []);

      await click(SELECTORS.group('a'));

      assert.deepEqual(this.clickedIds, [12], 'the worst finding sorts first');

      await click(SELECTORS.group('b'));

      assert.deepEqual(this.clickedIds, [12, 21]);
    });

    test('the table has a Status column for each group outcome', async function (assert) {
      this.set('findings', [finding(1, { group: 'a', outcome: 'bypassed' })]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.statusHeader).hasText(t('status'));
      assert
        .dom(SELECTORS.groupOutcome, find(SELECTORS.group('a')))
        .hasText(t('offensiveSecurity.outcome.bypassed'));
    });

    // ─── Run outcome ───────────────────────────────────────────────────────────

    test('a finished run states its verdict and outcome line', async function (assert) {
      this.set(
        'scan',
        this.pushScan(SCAN_STATUS.COMPLETED, {
          summary: {
            verdict: 'resisted',
            outcome_line:
              'Outcome: the app was still blocked after every technique applied.',
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.verdict).hasText('Resisted.');
      assert
        .dom(SELECTORS.runOutcome)
        .hasText(
          'Resisted. The app was still blocked after every technique applied.'
        );

      this.set(
        'scan',
        this.pushScan(SCAN_STATUS.COMPLETED, {
          summary: {
            verdict: '',
            outcome_line:
              'Outcome: the app was still blocked when the run stopped.',
          },
        })
      );

      assert.dom(SELECTORS.verdict).hasText('No verdict.');

      // Synced before the API stated the verdict: the line alone, no verdict it never gave.
      this.set(
        'scan',
        this.pushScan(SCAN_STATUS.COMPLETED, {
          summary: {
            outcome_line:
              'Outcome: the app was still blocked when the run stopped.',
          },
        })
      );

      assert.dom(SELECTORS.verdict).doesNotExist();
      assert
        .dom(SELECTORS.runOutcome)
        .hasText('The app was still blocked when the run stopped.');
    });

    test('a summary sent as a JSON string still states the outcome', async function (assert) {
      this.set(
        'scan',
        this.pushScan(SCAN_STATUS.COMPLETED, {
          summary: JSON.stringify({
            verdict: 'bypassed',
            outcome_line: 'Outcome: the app ran unblocked.',
          }),
        })
      );

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.verdict)
        .hasText(t('offensiveSecurity.runVerdict.bypassed'));
      assert
        .dom(SELECTORS.runOutcome)
        .hasText(
          `${t('offensiveSecurity.runVerdict.bypassed')} The app ran unblocked.`
        );
    });

    test('no outcome is stated for a live run or one synced before the API stated it', async function (assert) {
      this.set(
        'scan',
        this.pushScan(SCAN_STATUS.RUNNING, {
          summary: { verdict: 'bypassed', outcome_line: 'Outcome: unblocked.' },
        })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.runOutcome).doesNotExist();

      this.set('scan', this.pushScan(SCAN_STATUS.COMPLETED, { summary: {} }));

      assert.dom(SELECTORS.runOutcome).doesNotExist();
    });

    // ─── Posture ───────────────────────────────────────────────────────────────

    test('the posture summary counts each shown group once and lists segments worst first', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'a', posture: 'bypassed' }),
        finding(2, { group: 'b', posture: 'reaction_cut' }),
        finding(3, { group: 'c', posture: 'bypassed_inferred' }),
        finding(4, { group: 'd', posture: 'held' }),
        finding(5, { group: 'e', posture: 'active_untested' }),
        finding(6, { group: 'f', posture: 'not_enforced' }),
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anyLegend).exists({ count: 3 });
      assert
        .dom(SELECTORS.legend('bypassed'))
        .hasText(`${t('offensiveSecurity.outcome.bypassed')} 1`);
      assert
        .dom(SELECTORS.legend('neutralized'))
        .hasText(`${t('offensiveSecurity.outcome.neutralized')} 2`);
      assert
        .dom(SELECTORS.legend('held'))
        .hasText(`${t('offensiveSecurity.postureHeld')} 1`);

      assert.deepEqual(
        findAll(SELECTORS.anySegment).map(
          (el) => el.dataset.testOffensivesecurityFindingslistPosturesegment
        ),
        ['bypassed', 'neutralized', 'held']
      );
    });

    test('a posture with no protections keeps its legend entry but gets no bar segment', async function (assert) {
      this.set('findings', [finding(1, { group: 'a', outcome: 'resisted' })]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anySegment).exists({ count: 1 });
      assert.dom(SELECTORS.postureSegment('held')).exists();
      assert
        .dom(SELECTORS.legend('bypassed'))
        .hasText(`${t('offensiveSecurity.outcome.bypassed')} 0`);
      assert
        .dom(SELECTORS.legend('neutralized'))
        .hasText(`${t('offensiveSecurity.outcome.neutralized')} 0`);
    });
  }
);
