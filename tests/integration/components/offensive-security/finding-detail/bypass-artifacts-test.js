import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, render, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import { Response } from 'miragejs';

class NotificationsStub extends Service {
  errorMsg = null;

  error(msg) {
    this.errorMsg = msg;
  }
}

class DocumentStub extends Service {
  links = [];

  body = { appendChild: (link) => this.links.push(link) };

  createElement(tag) {
    return {
      tag,
      style: {},
      clicks: 0,
      removed: false,
      click() {
        this.clicks += 1;
      },
      remove() {
        this.removed = true;
      },
    };
  }
}

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  card: '[data-test-offensiveSecurity-findingDetail-card="bypassArtifacts"]',
  cardTitle: '[data-test-offensiveSecurity-findingDetail-cardTitle]',
  evi: '[data-test-offensiveSecurity-findingDetail-evi]',
  eviName: '[data-test-offensiveSecurity-findingDetail-eviName]',
  eviCode: '[data-test-offensiveSecurity-findingDetail-eviCode]',
  downloadApk: '[data-test-offensiveSecurity-findingDetail-downloadApk]',
  patchedApkAvailable:
    '[data-test-offensiveSecurity-findingDetail-patchedApkAvailable]',
};

const DOWNLOAD_URL_ROUTE =
  '/v2/offsec/scans/:id/artifacts/:artifactName/download_url';

const APK_FILE_ROUTE = '/v2/offsec/scans/:id/test-apk';

const apkFileUrl = (request) =>
  `${request.url.split('/artifacts/')[0]}/test-apk`;

const SMALI_PATCH = {
  path: 'apktool/smali/o/im.smali',
  diff: '- if-eqz v0, :cond_0\n+ goto :cond_0',
};

const availableText = (name) =>
  t('offensiveSecurity.findingDetail.patchedApkAvailable', { name });

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::BypassArtifacts
    @finding={{this.finding}}
    @scan={{this.scan}}
    @scanId={{this.scanId}}
    @packageName={{this.packageName}}
  />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/bypass-artifacts',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.owner.register('service:notifications', NotificationsStub);
      this.owner.unregister('service:browser/document');
      this.owner.register('service:browser/document', DocumentStub);

      const store = this.owner.lookup('service:store');

      this.pushFinding = (detail) => {
        const record = this.server.create('offsec-finding', { detail });

        return store.push(store.normalize('offsec-finding', record.toJSON()));
      };

      const scan = this.server.create('offsec-scan', {
        id: '9',
        app_name: 'Netflix',
      });

      this.setProperties({
        scan: store.push(store.normalize('offsec-scan', scan.toJSON())),
        scanId: '9',
        packageName: 'com.example.app',
        notify: this.owner.lookup('service:notifications'),
        document: this.owner.lookup('service:browser/document'),
      });
    });

    // ─── Card ──────────────────────────────────────────────────────────────────

    test('it renders nothing without a smali patch or a patched APK', async function (assert) {
      this.set('finding', this.pushFinding({}));

      await render(TEMPLATE);

      assert.dom(SELECTORS.card).doesNotExist();
    });

    test('it renders the smali patch and the patched APK download', async function (assert) {
      this.set(
        'finding',
        this.pushFinding({
          smali_patch: SMALI_PATCH,
          patched_apk: { name: 'patched.apk' },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.cardTitle, find(SELECTORS.card))
        .hasText(t('offensiveSecurity.findingDetail.bypassArtifacts'));

      assert.dom(SELECTORS.eviName).hasText('apktool/smali/o/im.smali');
      assert.dom(SELECTORS.eviCode).containsText('goto :cond_0');

      assert
        .dom(SELECTORS.downloadApk)
        .hasText(t('offensiveSecurity.findingDetail.downloadPatchedApk'))
        .hasAttribute(
          'title',
          t('offensiveSecurity.findingDetail.downloadFile', {
            name: 'netflix_patch.apk',
          })
        )
        .isNotDisabled();

      assert.dom(SELECTORS.patchedApkAvailable).doesNotExist();
    });

    test('it offers the patched APK alone when there is no smali patch', async function (assert) {
      this.set('finding', this.pushFinding({ patched_apk: { name: 'x.apk' } }));

      await render(TEMPLATE);

      assert.dom(SELECTORS.evi).doesNotExist();

      assert
        .dom(SELECTORS.patchedApkAvailable)
        .hasText(availableText('netflix_patch.apk'));

      assert
        .dom(SELECTORS.downloadApk)
        .hasText(t('offensiveSecurity.findingDetail.downloadPatchedApk'));
    });

    test('without a scan id there is no download, and a patched APK alone shows no card', async function (assert) {
      this.setProperties({
        scanId: undefined,
        finding: this.pushFinding({ patched_apk: { name: 'x.apk' } }),
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.card).doesNotExist();

      this.set(
        'finding',
        this.pushFinding({
          smali_patch: SMALI_PATCH,
          patched_apk: { name: 'x.apk' },
        })
      );

      assert.dom(SELECTORS.eviName).hasText('apktool/smali/o/im.smali');
      assert.dom(SELECTORS.downloadApk).doesNotExist();
    });

    // ─── File name ─────────────────────────────────────────────────────────────

    test.each(
      'the download is named from the scan, then the package, then the server name',
      [
        [
          { scan: true, packageName: 'com.example.app' },
          'x.apk',
          'netflix_patch.apk',
        ],
        [
          { scan: false, packageName: 'com.example.app' },
          'x.apk',
          'com_example_app_patch.apk',
        ],
        [{ scan: false, packageName: '' }, 'custom.apk', 'custom.apk'],
        [{ scan: false, packageName: '' }, 'patched.apk', 'patch.apk'],
      ],
      async function (assert, [context, serverName, expected]) {
        this.setProperties({
          scan: context.scan ? this.scan : null,
          packageName: context.packageName,
          finding: this.pushFinding({ patched_apk: { name: serverName } }),
        });

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.patchedApkAvailable)
          .hasText(availableText(expected));
      }
    );

    // ─── Download ──────────────────────────────────────────────────────────────

    test('it downloads the file the endpoint points at under the shown name', async function (assert) {
      this.server.get(DOWNLOAD_URL_ROUTE, (schema, request) => ({
        url: apkFileUrl(request),
      }));

      this.server.get(APK_FILE_ROUTE, () => new Response(200, {}, 'APK'));

      this.set('finding', this.pushFinding({ patched_apk: { name: 'x.apk' } }));

      await render(TEMPLATE);

      assert.deepEqual(this.document.links, []);

      await click(SELECTORS.downloadApk);
      await waitUntil(() => this.document.links.length > 0);

      const [link] = this.document.links;

      assert.strictEqual(link.download, 'netflix_patch.apk');
      assert.true(link.href.startsWith('blob:'));
      assert.strictEqual(link.clicks, 1);
      assert.strictEqual(this.notify.errorMsg, null);
    });

    test('it falls back to the url on the finding when the endpoint fails', async function (assert) {
      this.server.get(DOWNLOAD_URL_ROUTE, () => new Response(500, {}, ''));

      this.set(
        'finding',
        this.pushFinding({
          patched_apk: {
            name: 'x.apk',
            download_url: 'data:application/octet-stream;base64,QVBL',
          },
        })
      );

      await render(TEMPLATE);

      await click(SELECTORS.downloadApk);
      await waitUntil(() => this.document.links.length > 0);

      const [link] = this.document.links;

      assert.strictEqual(link.download, 'netflix_patch.apk');
      assert.strictEqual(link.clicks, 1);
      assert.strictEqual(this.notify.errorMsg, null);
    });

    test('it tells the user when no download url can be found', async function (assert) {
      this.server.get(DOWNLOAD_URL_ROUTE, () => ({}));

      this.set('finding', this.pushFinding({ patched_apk: { name: 'x.apk' } }));

      await render(TEMPLATE);

      assert.strictEqual(this.notify.errorMsg, null);

      await click(SELECTORS.downloadApk);
      await waitUntil(() => this.notify.errorMsg);

      assert.strictEqual(this.notify.errorMsg, 'No download URL returned');
      assert.deepEqual(this.document.links, []);
    });

    test('the button shows it is preparing while the url is fetched', async function (assert) {
      this.server.get(DOWNLOAD_URL_ROUTE, () => ({}), { timing: 300 });

      this.set('finding', this.pushFinding({ patched_apk: { name: 'x.apk' } }));

      await render(TEMPLATE);

      const pending = click(SELECTORS.downloadApk);

      await waitUntil(() => find(SELECTORS.downloadApk)?.disabled);

      assert
        .dom(SELECTORS.downloadApk)
        .hasText(t('offensiveSecurity.findingDetail.preparing'))
        .isDisabled();

      await pending;
      await waitUntil(() => !find(SELECTORS.downloadApk).disabled);

      assert
        .dom(SELECTORS.downloadApk)
        .hasText(t('offensiveSecurity.findingDetail.downloadPatchedApk'))
        .isNotDisabled();
    });
  }
);
