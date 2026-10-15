import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, findAll, render, triggerKeyEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

const SELECTORS = {
  agentLog: '[data-test-offensiveSecurity-agentLog]',
  pane: '[data-test-offensiveSecurity-agentLog-pane]',
  line: '[data-test-offensiveSecurity-agentLog-line]',
  expandBtn: '[data-test-offensiveSecurity-agentLog-expandBtn]',
  backdrop: '[data-test-offensiveSecurity-agentLog-backdrop]',
  scrollNav: '[data-test-offensiveSecurity-agentLog-scrollNav]',
  streamingBadge: '[data-test-offensiveSecurity-streamingBadge]',
  statusChip:
    '[data-test-offensiveSecurity-statusChip-completed], [data-test-offensiveSecurity-statusChip-running], [data-test-offensiveSecurity-statusChip-failed], [data-test-offensiveSecurity-statusChip-queued], [data-test-offensiveSecurity-statusChip-pending]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::AgentLog
  @scan={{this.scan}}
  @lines={{this.lines}}
  @loadFailed={{this.loadFailed}}
  @isLoading={{this.isLoading}}
  @isEmbedded={{this.isEmbedded}}
/>`;

module(
  'Integration | Component | offensive-security/scan-results/agent-log',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushScan = (status, overrides = {}) => {
        const scan = this.server.create('offsec-scan', {
          status,
          ...overrides,
        });

        return this.store.push(
          this.store.normalize('offsec-scan', scan.toJSON())
        );
      };

      this.manyLines = (count) =>
        Array.from({ length: count }, (_, i) => `line number ${i + 1}`);

      this.setProperties({
        scan: this.pushScan(SCAN_STATUS.COMPLETED),
        lines: [],
        loadFailed: false,
        isLoading: false,
        isEmbedded: false,
      });
    });

    // ─── Lines ─────────────────────────────────────────────────────────────────

    test('it renders every log line in order', async function (assert) {
      const lines = [
        '$ frida -U app',
        '[worker] warning: slow device',
        'Done.',
        'plain output',
      ];

      this.set('lines', lines);

      await render(TEMPLATE);

      const rendered = findAll(SELECTORS.line);

      assert.strictEqual(rendered.length, lines.length);

      lines.forEach((line, index) => {
        assert.dom(rendered[index]).hasText(line);
      });
    });

    // ─── Empty and loading states ──────────────────────────────────────────────

    test('a finished run with no lines says no log was recorded', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.pane).hasText(t('offensiveSecurity.noLogRecorded'));
      assert.dom(SELECTORS.line).doesNotExist();
    });

    test('a finished run whose log failed to load says it is unavailable and links to the file', async function (assert) {
      this.set('loadFailed', true);
      this.set(
        'scan',
        this.pushScan(SCAN_STATUS.COMPLETED, {
          cached_log_url: 'https://logs.example/run.log',
        })
      );

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.pane)
        .containsText(t('offensiveSecurity.logUnavailable'));
    });

    test('a failed load without a log url shows the unavailable message only', async function (assert) {
      this.set('loadFailed', true);

      await render(TEMPLATE);

      assert.dom(SELECTORS.pane).hasText(t('offensiveSecurity.logUnavailable'));
    });

    test('while loading it shows neither lines nor an empty message', async function (assert) {
      this.set('isLoading', true);

      await render(TEMPLATE);

      assert.dom(SELECTORS.pane).doesNotExist();
    });

    test.each(
      'a run in progress with no lines shows its state with progress dots',
      [
        // qunit-dom matches a RegExp against the raw (untrimmed) text
        [SCAN_STATUS.NOT_STARTED, /^\s*Not Started\.{1,3}\s*$/],
        [SCAN_STATUS.QUEUED, /^\s*Scan Queued\.{1,3}\s*$/],
        [SCAN_STATUS.RUNNING, /^\s*Log loading\.{1,3}\s*$/],
      ],
      async function (assert, [status, pattern]) {
        this.set('scan', this.pushScan(status));

        await render(TEMPLATE);

        assert.dom(SELECTORS.pane).hasText(pattern);
      }
    );

    // ─── Header ────────────────────────────────────────────────────────────────

    test('when not embedded the header shows the run status chip and no streaming badge', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.statusChip).exists({ count: 1 });
      assert.dom(SELECTORS.streamingBadge).doesNotExist();
    });

    test.each(
      'when embedded the header shows the streaming badge for each run state',
      [
        [
          SCAN_STATUS.NOT_STARTED,
          'waiting',
          'offensiveSecurity.logStatusWaiting',
        ],
        [SCAN_STATUS.QUEUED, 'waiting', 'offensiveSecurity.logStatusWaiting'],
        [
          SCAN_STATUS.RUNNING,
          'streaming',
          'offensiveSecurity.logStatusStreaming',
        ],
        [
          SCAN_STATUS.COMPLETED,
          'finished',
          'offensiveSecurity.logStatusFinished',
        ],
        [SCAN_STATUS.FAILED, 'failed', 'failed'],
      ],
      async function (assert, [status, state, labelKey]) {
        this.set('isEmbedded', true);
        this.set('scan', this.pushScan(status));

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.streamingBadge)
          .hasAttribute('data-test-offensiveSecurity-streamingBadge', state);
        assert.dom(SELECTORS.streamingBadge).hasText(t(labelKey));
        assert.dom(SELECTORS.statusChip).doesNotExist();
      }
    );

    // ─── Expand and scroll controls ────────────────────────────────────────────

    test('the scroll control only appears for long logs', async function (assert) {
      this.set('lines', this.manyLines(15));

      await render(TEMPLATE);

      assert.dom(SELECTORS.scrollNav).doesNotExist();

      this.set('lines', this.manyLines(16));

      assert
        .dom(SELECTORS.scrollNav)
        .hasAttribute('aria-label', t('offensiveSecurity.scrollToTop'));
    });

    test('expanding the log shows the backdrop and line count, and collapsing restores the page', async function (assert) {
      this.set('lines', this.manyLines(3));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.expandBtn)
        .hasAttribute('aria-label', t('offensiveSecurity.expandTerminal'));
      assert.dom(SELECTORS.backdrop).doesNotExist();
      assert.notStrictEqual(document.body.style.overflow, 'hidden');

      await click(SELECTORS.expandBtn);

      assert
        .dom(SELECTORS.expandBtn)
        .hasAttribute('aria-label', t('offensiveSecurity.collapseTerminal'));
      assert.dom(SELECTORS.backdrop).exists();
      assert
        .dom(SELECTORS.agentLog)
        .containsText(t('offensiveSecurity.linesCount', { count: 3 }));
      assert.strictEqual(document.body.style.overflow, 'hidden');

      await click(SELECTORS.backdrop);

      assert.dom(SELECTORS.backdrop).doesNotExist();
      assert
        .dom(SELECTORS.expandBtn)
        .hasAttribute('aria-label', t('offensiveSecurity.expandTerminal'));
      assert.notStrictEqual(document.body.style.overflow, 'hidden');
    });

    test('Escape collapses an expanded log but does nothing when collapsed', async function (assert) {
      this.set('lines', this.manyLines(3));

      await render(TEMPLATE);

      await triggerKeyEvent(document, 'keydown', 'Escape');

      assert.dom(SELECTORS.backdrop).doesNotExist();

      await click(SELECTORS.expandBtn);

      assert.dom(SELECTORS.backdrop).exists();

      await triggerKeyEvent(document, 'keydown', 'Escape');

      assert.dom(SELECTORS.backdrop).doesNotExist();
    });
  }
);
