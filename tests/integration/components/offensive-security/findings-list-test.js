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
  groupBypassed: '[data-test-offensiveSecurity-findingsList-groupBypassed]',
  empty: '[data-test-offensiveSecurity-findingsList-empty]',
  bypassNote: '[data-test-offensiveSecurity-findingsList-bypassNote]',
  legend: (key) => `[data-test-offensiveSecurity-findingsList-legend="${key}"]`,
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

    test('a finished run with no findings says none were found and has no posture card', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.empty).hasText(t('offensiveSecurity.noFindings'));
      assert.dom(SELECTORS.posture).doesNotExist();
      assert.dom(SELECTORS.anyGroup).doesNotExist();
      assert.dom(SELECTORS.updatingLive).doesNotExist();
      assert.dom(SELECTORS.bypassNote).doesNotExist();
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

    test('findings that were neither detected nor attempted are left out', async function (assert) {
      this.set('findings', [
        finding(1, { detected: false, outcome: 'not_attempted' }),
        finding(2, { detected: false, outcome: 'unassessed' }),
        finding(3, { outcome: '' }),
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anyGroup).doesNotExist();
      assert.dom(SELECTORS.empty).exists();
    });

    test('a detected check that was never attempted is kept as untested', async function (assert) {
      this.set('findings', [finding(1, { outcome: 'not_attempted' })]);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.groupOutcome)
        .hasAttribute(
          'data-test-offensiveSecurity-findingsList-groupOutcome',
          'not_attempted'
        );
      assert.dom(SELECTORS.postureSegment('untested')).exists();
    });

    // ─── Groups ────────────────────────────────────────────────────────────────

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
          outcome: 'error',
        }),
      ]);

      await render(TEMPLATE);

      assert.strictEqual(findAll(SELECTORS.anyGroup).length, 3);

      const ssl = SELECTORS.group('ssl-pinning');

      assert.dom(SELECTORS.groupTitle, findAll(ssl)[0]).hasText('SSL Pinning');
      assert
        .dom(SELECTORS.groupSummary, findAll(ssl)[0])
        .hasText('Pin A, Pin B');
      assert.dom(SELECTORS.groupCount, findAll(ssl)[0]).hasText('2/2');
      assert.dom(SELECTORS.groupBypassed, findAll(ssl)[0]).hasText('1');
      assert
        .dom(SELECTORS.groupOutcome, findAll(ssl)[0])
        .hasText(t('offensiveSecurity.outcome.bypassed'));

      const debug = findAll(SELECTORS.group('anti_debug/ptrace'))[0];

      assert.dom(SELECTORS.groupTitle, debug).hasText('Anti Debug Ptrace');
      assert.dom(SELECTORS.groupBypassed, debug).hasText('—');

      const other = findAll(SELECTORS.group('other'))[0];

      assert.dom(SELECTORS.groupTitle, other).hasText('Other');
      assert
        .dom(SELECTORS.groupOutcome, other)
        .hasText(t('offensiveSecurity.outcome.error'));
    });

    test('a group takes the outcome of its worst finding', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'g', outcome: 'resisted', order: 0 }),
        finding(2, { group: 'g', outcome: 'bypassed', order: 1 }),
      ]);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.groupOutcome)
        .hasAttribute(
          'data-test-offensiveSecurity-findingsList-groupOutcome',
          'bypassed'
        );
    });

    test('an unbypassed check that fired at runtime shows as triggered', async function (assert) {
      this.set('findings', [
        finding(1, { outcome: 'not_attempted', triggered: true }),
      ]);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.groupOutcome)
        .hasAttribute(
          'data-test-offensiveSecurity-findingsList-groupOutcome',
          'triggered'
        );
      assert.dom(SELECTORS.groupCount).hasText('1/1');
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

    test('the posture summary counts each group once and lists segments worst first', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'a', outcome: 'bypassed' }),
        finding(2, { group: 'b', outcome: 'resisted' }),
        finding(3, { group: 'c', outcome: 'resisted' }),
        finding(4, { group: 'd', outcome: 'not_attempted', triggered: true }),
        finding(5, { group: 'e', outcome: 'error' }),
      ]);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.legend('bypassed'))
        .hasText(`${t('offensiveSecurity.bypassedHeader')} 1`);
      assert
        .dom(SELECTORS.legend('held'))
        .hasText(`${t('offensiveSecurity.postureHeld')} 2`);
      assert
        .dom(SELECTORS.legend('triggered'))
        .hasText(`${t('offensiveSecurity.postureTriggered')} 1`);
      assert.dom(SELECTORS.legend('untested')).hasText(`${t('untested')} 1`);

      const segments = findAll(SELECTORS.anySegment);

      assert.deepEqual(
        segments.map(
          (el) => el.dataset.testOffensivesecurityFindingslistPosturesegment
        ),
        ['bypassed', 'held', 'triggered', 'untested']
      );
    });

    test('postures with no defenses get no bar segment', async function (assert) {
      this.set('findings', [finding(1, { group: 'a', outcome: 'resisted' })]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.anySegment).exists({ count: 1 });
      assert.dom(SELECTORS.postureSegment('held')).exists();
      assert.dom(SELECTORS.postureSegment('bypassed')).doesNotExist();
    });

    test('a group takes the posture the API gives it ahead of its outcome', async function (assert) {
      this.set('findings', [
        finding(1, {
          group: 'a',
          outcome: 'resisted',
          posture: 'held_inferred',
        }),
        finding(2, {
          group: 'b',
          outcome: 'not_attempted',
          triggered: true,
          posture: 'reaction_cut',
        }),
        finding(3, {
          group: 'c',
          outcome: 'not_attempted',
          triggered: true,
          posture: 'not_enforced',
        }),
        finding(4, {
          group: 'd',
          outcome: 'bypassed',
          posture: 'bypassed_inferred',
        }),
        finding(5, { group: 'e', outcome: 'resisted', posture: 'held' }),
      ]);

      await render(TEMPLATE);

      const statusOf = (key) =>
        this.element.querySelector(
          `${SELECTORS.group(key)} ${SELECTORS.groupOutcome}`
        ).dataset.testOffensivesecurityFindingslistGroupoutcome;

      assert.strictEqual(statusOf('a'), 'held_inferred');
      assert.strictEqual(statusOf('b'), 'reaction_cut');
      assert.strictEqual(statusOf('c'), 'not_enforced');
      assert.strictEqual(statusOf('d'), 'bypassed_inferred');
      assert.strictEqual(statusOf('e'), 'resisted');

      assert.deepEqual(
        findAll(SELECTORS.anySegment).map(
          (el) => el.dataset.testOffensivesecurityFindingslistPosturesegment
        ),
        ['bypassed', 'reaction_cut', 'held', 'held_inferred', 'not_enforced'],
        'an inferred bypass is still a bypass; each new posture gets its own segment'
      );
      ['reaction_cut', 'held_inferred', 'not_enforced'].forEach((key) => {
        const label = t(`offensiveSecurity.outcome.${key}`);

        assert.dom(SELECTORS.legend(key)).hasText(`${label} 1`);
      });
    });

    test('an untested posture falls back to the outcome and trigger', async function (assert) {
      this.set('findings', [
        finding(1, {
          group: 'a',
          outcome: 'not_attempted',
          triggered: true,
          posture: 'untested',
        }),
        finding(2, {
          group: 'b',
          outcome: 'not_attempted',
          triggered: false,
          posture: 'untested',
        }),
      ]);

      await render(TEMPLATE);

      assert
        .dom(`${SELECTORS.group('a')} ${SELECTORS.groupOutcome}`)
        .hasText(t('offensiveSecurity.outcome.triggered'));
      assert
        .dom(`${SELECTORS.group('b')} ${SELECTORS.groupOutcome}`)
        .hasText(t('offensiveSecurity.outcome.not_attempted'));
      assert.dom(SELECTORS.postureSegment('triggered')).exists();
      assert.dom(SELECTORS.postureSegment('untested')).exists();
    });

    // ─── Bypass note ───────────────────────────────────────────────────────────

    test('the note is hidden for checks the app ignored or that run on in a bypassed app', async function (assert) {
      this.set('findings', [
        finding(1, {
          group: 'a',
          outcome: 'not_attempted',
          triggered: true,
          posture: 'not_enforced',
        }),
        finding(2, {
          group: 'b',
          outcome: 'not_attempted',
          triggered: true,
          posture: 'reaction_cut',
        }),
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.bypassNote).doesNotExist();

      this.set('findings', [
        finding(1, {
          outcome: 'not_attempted',
          triggered: true,
          posture: 'active_untested',
        }),
      ]);

      assert.dom(SELECTORS.bypassNote).exists();
    });

    test('a finished run with untested or untriggered defenses shows the note', async function (assert) {
      this.set('findings', [finding(1, { outcome: 'not_attempted' })]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.bypassNote).exists();
    });

    test('the note is hidden when every defense was put to the test, or the run is live', async function (assert) {
      this.set('findings', [
        finding(1, { group: 'a', outcome: 'resisted' }),
        finding(2, { group: 'b', outcome: 'bypassed' }),
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.bypassNote).doesNotExist();

      this.set('findings', [finding(1, { outcome: 'not_attempted' })]);
      this.set('scan', this.pushScan(SCAN_STATUS.RUNNING));

      assert.dom(SELECTORS.bypassNote).doesNotExist();
    });
  }
);
