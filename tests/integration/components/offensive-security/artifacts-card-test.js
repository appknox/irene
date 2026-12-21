import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

const SELECTORS = {
  card: '[data-test-offensiveSecurity-artifactsCard]',
  row: '[data-test-offensiveSecurity-artifactsCard-row]',
  title: '[data-test-offensiveSecurity-artifactsCard-title]',
  size: '[data-test-offensiveSecurity-artifactsCard-size]',
  download: '[data-test-offensiveSecurity-artifactsCard-download]',
  empty: '[data-test-offensiveSecurity-artifactsCard-empty]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::ArtifactsCard
  @scan={{this.scan}}
  @artifacts={{this.artifacts}}
  @onDownload={{this.onDownload}}
  @isDownloading={{this.isDownloading}}
  @isInDrawer={{this.isInDrawer}}
/>`;

const KB = 1024;
const MB = 1024 * 1024;

module(
  'Integration | Component | offensive-security/scan-results/artifacts-card',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.store = this.owner.lookup('service:store');

      this.pushScan = (status, artifacts = []) => {
        const scan = this.server.create('offsec-scan', { status, artifacts });

        return this.store.push(
          this.store.normalize('offsec-scan', scan.toJSON())
        );
      };

      this.setProperties({
        scan: this.pushScan(SCAN_STATUS.COMPLETED),
        artifacts: [],
        downloaded: [],
        isDownloading: false,
        isInDrawer: false,
        onDownload: (artifact) => this.downloaded.push(artifact),
      });
    });

    // ─── Empty state ───────────────────────────────────────────────────────────

    test('a finished run with no artifacts says none were generated', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.empty).hasText(t('offensiveSecurity.noArtifacts'));
      assert.dom(SELECTORS.row).doesNotExist();
    });

    test('a run still in progress says artifacts are being generated', async function (assert) {
      this.set('scan', this.pushScan(SCAN_STATUS.RUNNING));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.empty)
        .hasText(t('offensiveSecurity.artifactsGenerating'));
    });

    // ─── Rows ──────────────────────────────────────────────────────────────────

    test('it renders one row per artifact with its description and size', async function (assert) {
      const artifacts = [
        {
          name: 'build.apk',
          size: 2.5 * MB,
          content_type: 'application/octet-stream',
        },
        {
          name: 'app.ipa',
          size: 512,
          content_type: 'application/octet-stream',
        },
        { name: 'exploit_1.js', size: 3 * KB, content_type: 'text/javascript' },
        {
          name: 'resilience_report.json',
          size: 0,
          content_type: 'application/json',
        },
        { name: 'evidence.json', size: KB, content_type: 'application/json' },
        { name: 'loadout.txt', size: KB, content_type: 'text/plain' },
        { name: 'summary.md', size: KB, content_type: 'text/markdown' },
        {
          name: 'notes.bin',
          size: KB,
          content_type: 'application/octet-stream',
        },
      ];

      const expectedTitles = [
        t('offensiveSecurity.artifactDesc.apk'),
        t('offensiveSecurity.artifactDesc.ipa'),
        t('offensiveSecurity.artifactDesc.exploit'),
        t('offensiveSecurity.artifactDesc.resilience'),
        t('offensiveSecurity.artifactDesc.evidence'),
        t('offensiveSecurity.artifactDesc.loadout'),
        t('offensiveSecurity.artifactDesc.summary'),
        t('offensiveSecurity.artifactDesc.default'),
      ];

      const expectedSizes = [
        '2.5 MB',
        '0.5 KB',
        '3.0 KB',
        '0.0 KB',
        '1.0 KB',
        '1.0 KB',
        '1.0 KB',
        '1.0 KB',
      ];

      this.set('artifacts', artifacts);

      await render(TEMPLATE);

      const rows = findAll(SELECTORS.row);

      assert.strictEqual(rows.length, artifacts.length);

      rows.forEach((row, index) => {
        assert
          .dom(SELECTORS.title, row)
          .hasText(expectedTitles[index], artifacts[index].name);
        assert
          .dom(SELECTORS.size, row)
          .hasText(expectedSizes[index], artifacts[index].name);
      });
    });

    test('an explicit description wins over the name-based one', async function (assert) {
      this.set('artifacts', [
        {
          name: 'build.apk',
          size: KB,
          content_type: 'application/vnd.android.package-archive',
          description: '  Hand-written description  ',
        },
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText('Hand-written description');
    });

    test('an artifact is recognised as an APK or IPA by content type as well as by name', async function (assert) {
      this.set('artifacts', [
        {
          name: 'one',
          size: KB,
          content_type: 'application/vnd.android.package-archive',
        },
        { name: 'two', size: KB, content_type: 'application/x-itunes-ipa' },
      ]);

      await render(TEMPLATE);

      const [first, second] = findAll(SELECTORS.title);

      assert.dom(first).hasText(t('offensiveSecurity.artifactDesc.apk'));
      assert.dom(second).hasText(t('offensiveSecurity.artifactDesc.ipa'));
    });

    // ─── Downloads ─────────────────────────────────────────────────────────────

    test('each download button is labelled with the file and hands back that artifact', async function (assert) {
      const artifacts = [
        { name: 'report.json', size: KB, content_type: 'application/json' },
        { name: 'agent.log', size: KB, content_type: 'text/plain' },
      ];

      this.set('artifacts', artifacts);

      await render(TEMPLATE);

      const buttons = findAll(SELECTORS.download);

      assert.strictEqual(buttons.length, artifacts.length);

      artifacts.forEach((artifact, index) => {
        assert.dom(buttons[index]).hasAttribute(
          'aria-label',
          t('offensiveSecurity.findingDetail.downloadFile', {
            name: artifact.name,
          })
        );
        assert.dom(buttons[index]).isNotDisabled();
      });

      assert.strictEqual(this.downloaded.length, 0);

      await click(buttons[1]);

      assert.deepEqual(this.downloaded, [artifacts[1]]);
    });

    test('downloads are disabled while one is in progress', async function (assert) {
      this.set('artifacts', [
        { name: 'report.json', size: KB, content_type: 'application/json' },
      ]);
      this.set('isDownloading', true);

      await render(TEMPLATE);

      // click() refuses disabled buttons, so the disabled state is the guard
      assert.dom(SELECTORS.download).isDisabled();
      assert.strictEqual(this.downloaded.length, 0);
    });

    // ─── Layout variants ───────────────────────────────────────────────────────

    test('in the drawer the card drops its own heading', async function (assert) {
      this.set('artifacts', [
        { name: 'report.json', size: KB, content_type: 'application/json' },
      ]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.card).containsText(t('offensiveSecurity.artifacts'));

      this.set('isInDrawer', true);

      assert
        .dom(SELECTORS.card)
        .doesNotContainText(t('offensiveSecurity.artifacts'));
    });
  }
);
