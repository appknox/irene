import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, findAll, render, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';
import { Response } from 'miragejs';

class NotificationsStub extends Service {
  errorMsg = null;
  successMsg = null;

  error(msg) {
    this.errorMsg = msg;
  }

  success(msg) {
    this.successMsg = msg;
  }
}

class RouterStub extends Service {
  lastRoute = null;
  lastModels = [];

  transitionTo(route, ...models) {
    this.lastRoute = route;
    this.lastModels = models;
  }
}

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  signature: '[data-test-offensiveSecurity-findingDetail-signature]',
  title: '[data-test-offensiveSecurity-findingDetail-title]',
  posture: '[data-test-offensiveSecurity-findingDetail-pageNav-posture]',
  lede: '[data-test-offensiveSecurity-findingDetail-lede]',
  heroFinding: '[data-test-offensiveSecurity-findingDetail-heroFinding]',
  checkName: '[data-test-offensiveSecurity-findingDetail-checkName]',
  navCounter:
    '[data-test-offensiveSecurity-findingDetail-pageNav-pager] [data-test-offensiveSecurity-goalView-pager-label]',
  navNext:
    '[data-test-offensiveSecurity-findingDetail-pageNav-pager] [data-test-offensiveSecurity-goalView-pager-next]',
  card: (key) => `[data-test-offensiveSecurity-findingDetail-card="${key}"]`,
  cardTitle: '[data-test-offensiveSecurity-findingDetail-cardTitle]',
  cardMeta: '[data-test-offensiveSecurity-findingDetail-cardMeta]',
  evi: '[data-test-offensiveSecurity-findingDetail-evi]',
  eviId: '[data-test-offensiveSecurity-findingDetail-eviId]',
  eviName: '[data-test-offensiveSecurity-findingDetail-eviName]',
  eviCaption: '[data-test-offensiveSecurity-findingDetail-eviCaption]',
  eviCode: '[data-test-offensiveSecurity-findingDetail-eviCode]',
  stack: '[data-test-offensiveSecurity-findingDetail-stack]',
  frame: '[data-test-offensiveSecurity-findingDetail-frame]',
  reproduceStep: '[data-test-offensiveSecurity-findingDetail-reproduceStep]',
  reproduceStepCode:
    '[data-test-offensiveSecurity-findingDetail-reproduceStepCode]',
  noBacktrace: '[data-test-offensiveSecurity-findingDetail-noBacktrace]',
  noEvidence: '[data-test-offensiveSecurity-findingDetail-evidenceSteps-empty]',
  summary: '[data-test-offensiveSecurity-findingDetail-summary]',
  impactPoint: '[data-test-offensiveSecurity-findingDetail-impactPoint]',
  mitreCode: '[data-test-offensiveSecurity-findingDetail-mitreCode]',
  mitreName: '[data-test-offensiveSecurity-findingDetail-mitreName]',
  businessRisk: '[data-test-offensiveSecurity-findingDetail-businessRisk]',
  techPanel: '[data-test-offensiveSecurity-findingDetail-techniques-panel]',
  sectionNote: '[data-test-offensiveSecurity-findingDetail-sectionNote]',
  exploitWhat: '[data-test-offensiveSecurity-findingDetail-exploitWhat]',
  explanation: '[data-test-offensiveSecurity-findingDetail-explanation]',
  exploitLoading: '[data-test-offensiveSecurity-findingDetail-exploitLoading]',
  evidenceProofImage:
    '[data-test-offensiveSecurity-findingDetail-proofScreens-image]',
};

const ARTIFACT_URL_ROUTE =
  '/v2/offsec/scans/:id/artifacts/:artifactName/download_url';

// The script file the download url points at, on the same host as the API request.
const ARTIFACT_FILE_ROUTE = '/v2/offsec/scans/:id/test-artifact';

const artifactFileUrl = (request) =>
  `${request.url.split('/artifacts/')[0]}/test-artifact`;

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail
    @scanId={{this.scanId}}
    @findingId={{this.findingId}}
  />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.owner.register('service:notifications', NotificationsStub);
      this.owner.unregister('service:router');
      this.owner.register('service:router', RouterStub);

      this.server.create('offsec-scan', {
        id: '9',
        app_name: 'Netflix',
        package_name: 'com.example.app',
        findings: [],
      });

      this.setProperties({
        scanId: '9',
        router: this.owner.lookup('service:router'),
      });
    });

    // ─── Composition ───────────────────────────────────────────────────────────

    test('it renders the hero and the always-present cards for the loaded finding', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        signature_id: 'root-build-props',
        name: 'Build tags and system properties',
        outcome: 'bypassed',
        rationale: 'Defeated at runtime. Build.TAGS returns release-keys.',
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.signature).hasText('root-build-props');
      assert
        .dom(SELECTORS.checkName)
        .hasText('Build tags and system properties');
      assert.dom(SELECTORS.posture).hasText(t('offensiveSecurity.bypassed'));
      assert
        .dom(SELECTORS.lede)
        .hasText('Defeated at runtime. Build.TAGS returns release-keys.');

      assert
        .dom(SELECTORS.cardTitle, find(SELECTORS.card('backtrace')))
        .hasText(t('offensiveSecurity.findingDetail.detectionBacktrace'));

      assert
        .dom(SELECTORS.cardTitle, find(SELECTORS.card('evidence')))
        .hasText(t('offensiveSecurity.evidence'));

      assert.dom(SELECTORS.heroFinding).exists({ count: 1 });
    });

    test('it names the protection and lists every finding of it as a check, without a finding pager', async function (assert) {
      const findings = [
        this.server.create('offsec-finding', {
          group: 'jailbreak_detection',
          name: 'jailbreak block reaction',
          outcome: 'bypassed',
          posture: 'bypassed',
          detected: true,
          evidence: [],
        }),
        this.server.create('offsec-finding', {
          group: 'jailbreak_detection',
          name: 'jailbreak file/path detection',
          outcome: 'bypassed',
          posture: 'bypassed',
          detected: true,
          evidence: [],
        }),
        this.server.create('offsec-finding', {
          group: 'debugger_detection',
          name: 'ptrace probe',
          outcome: 'bypassed',
          posture: 'bypassed',
          detected: true,
          evidence: [],
        }),
      ];

      this.server.create('offsec-scan', {
        id: '30',
        findings: findings.map((record) => record.toJSON()),
      });

      this.setProperties({
        scanId: '30',
        findingId: String(findings[0].id),
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).doesNotExist();

      const checks = findAll(SELECTORS.heroFinding);

      assert.strictEqual(checks.length, 2);

      assert
        .dom(SELECTORS.checkName, checks[0])
        .hasText('jailbreak block reaction');

      assert
        .dom(SELECTORS.checkName, checks[1])
        .hasText('jailbreak file/path detection');

      assert.dom(SELECTORS.navCounter).doesNotExist();
      assert.strictEqual(this.router.lastRoute, null);
    });

    test('findings of a protection whose details differ get a page each, with the finding pager', async function (assert) {
      const shared = {
        group: 'root_detection',
        outcome: 'bypassed',
        posture: 'bypassed',
        detected: true,
        evidence: [],
      };

      const findings = [
        this.server.create('offsec-finding', {
          ...shared,
          name: 'Build tags and system properties',
        }),
        this.server.create('offsec-finding', {
          ...shared,
          name: 'Native libc path/exec probes',
        }),
        this.server.create('offsec-finding', {
          ...shared,
          name: 'su/busybox command execution',
          detail: {
            detection_backtrace: [
              { stack: 'com.app.RootCheck.run(RootCheck.java:12)' },
            ],
          },
        }),
      ];

      this.server.create('offsec-scan', {
        id: '31',
        findings: findings.map((record) => record.toJSON()),
      });

      this.setProperties({
        scanId: '31',
        findingId: String(findings[0].id),
      });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.navCounter)
        .hasText(
          t('offensiveSecurity.goalView.pagerOf', { current: 1, total: 2 })
        );

      assert.dom(SELECTORS.heroFinding).exists({ count: 2 });

      assert
        .dom(SELECTORS.checkName, findAll(SELECTORS.heroFinding)[0])
        .hasText('Build tags and system properties');

      assert
        .dom(SELECTORS.checkName, findAll(SELECTORS.heroFinding)[1])
        .hasText('Native libc path/exec probes');

      assert.strictEqual(this.router.lastRoute, null);

      await click(SELECTORS.navNext);

      assert
        .dom(SELECTORS.navCounter)
        .hasText(
          t('offensiveSecurity.goalView.pagerOf', { current: 2, total: 2 })
        );

      assert.dom(SELECTORS.heroFinding).exists({ count: 1 });
      assert.dom(SELECTORS.checkName).hasText('su/busybox command execution');

      assert.strictEqual(
        this.router.lastRoute,
        'authenticated.offensive-security.finding'
      );

      assert.deepEqual(this.router.lastModels, ['31', String(findings[2].id)]);
    });

    test('it renders a cached finding again on a second visit', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        name: 'Native libc path/exec probes',
        outcome: 'bypassed',
        detail: {
          attempts: [
            { attempt_no: 1, state: 'failed' },
            { attempt_no: 2, state: 'verified_effective' },
          ],
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.checkName).hasText('Native libc path/exec probes');

      await render(TEMPLATE);

      assert.dom(SELECTORS.checkName).hasText('Native libc path/exec probes');
    });

    // ─── Working exploit ───────────────────────────────────────────────────────

    test('it renders the working exploit with reproduce steps a current Frida accepts', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        signature_id: 'root-build-props',
        outcome: 'bypassed',
        frida_script: 'console.log("custom frida script from API");',
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('exploit'));

      assert
        .dom(SELECTORS.cardTitle, card)
        .hasText(t('offensiveSecurity.findingDetail.workingExploit'));

      assert.dom(SELECTORS.eviName, card).hasText('root_build_props_bypass.js');

      assert
        .dom(SELECTORS.eviCode, card)
        .containsText('console.log("custom frida script from API");');

      assert.strictEqual(findAll(SELECTORS.reproduceStep).length, 3);

      assert
        .dom(SELECTORS.reproduceStepCode)
        .containsText(
          'frida -U -f com.example.app -l root_build_props_bypass.js'
        )
        .doesNotIncludeText('--no-pause');
    });

    test('the reproduce command falls back to the finding package when the scan has none', async function (assert) {
      this.server.create('offsec-scan', { id: '21', package_name: '' });

      const finding = this.server.create('offsec-finding', {
        signature_id: 'root-build-props',
        outcome: 'bypassed',
        frida_script: 'Java.perform(function() {});',
        detail: { package_name: 'com.fallback.fromdetail' },
      });

      this.setProperties({ scanId: '21', findingId: String(finding.id) });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.reproduceStepCode)
        .containsText('frida -U -f com.fallback.fromdetail -l');
    });

    test('it reads the exploit script from the scan artifact the finding names', async function (assert) {
      const requested = [];

      this.server.get(ARTIFACT_URL_ROUTE, (schema, request) => {
        requested.push(request.params);

        return { url: artifactFileUrl(request) };
      });

      this.server.get(
        ARTIFACT_FILE_ROUTE,
        () =>
          new Response(
            200,
            { 'Content-Type': 'application/javascript' },
            'Interceptor.attach(ptr(1), {});'
          )
      );

      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        frida_script: null,
        detail: { presentation: { exploit: { artifact: 'frida-bypass.js' } } },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      // The artifact is read after the finding loads, outside the test waiters.
      await waitUntil(() =>
        find(`${SELECTORS.card('exploit')} ${SELECTORS.eviCode}`)
      );

      assert.deepEqual(requested, [
        { id: '9', artifactName: 'frida-bypass.js' },
      ]);

      const card = find(SELECTORS.card('exploit'));

      assert.dom(SELECTORS.eviName, card).hasText('frida-bypass.js');

      assert
        .dom(SELECTORS.eviCode, card)
        .containsText('Interceptor.attach(ptr(1), {});');

      assert.dom(SELECTORS.exploitLoading).doesNotExist();
    });

    test('it does not fetch the artifact when the finding carries its script', async function (assert) {
      const requested = [];

      this.server.get(ARTIFACT_URL_ROUTE, (schema, request) => {
        requested.push(request.params);

        return {};
      });

      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        frida_script: 'Java.perform(function() {});',
        detail: { presentation: { exploit: { artifact: 'frida-bypass.js' } } },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.strictEqual(requested.length, 0);

      assert
        .dom(SELECTORS.eviCode, find(SELECTORS.card('exploit')))
        .containsText('Java.perform(function() {});');
    });

    test('a failed artifact read shows an error and leaves the exploit without code', async function (assert) {
      this.server.get(ARTIFACT_URL_ROUTE, (schema, request) => ({
        url: artifactFileUrl(request),
      }));

      this.server.get(ARTIFACT_FILE_ROUTE, () => new Response(500, {}, ''));

      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        frida_script: null,
        detail: { presentation: { exploit: { artifact: 'frida-bypass.js' } } },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const notify = this.owner.lookup('service:notifications');

      await waitUntil(() => notify.errorMsg);

      assert.strictEqual(notify.errorMsg, t('pleaseTryAgain'));

      assert
        .dom(SELECTORS.eviCode, find(SELECTORS.card('exploit')))
        .doesNotExist();
    });

    test('it renders no working exploit or exploit-attached pill without a script or exploit evidence', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        frida_script: null,
        evidence: [],
        detail: { attempts: [] },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.card('exploit')).doesNotExist();
    });

    // ─── Impact and business risk ──────────────────────────────────────────────

    test('it renders impact and business risk from the API', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        impact: {
          summary: 'Custom technical impact from API.',
          points: ['Custom impact bullet 1', 'Custom impact bullet 2'],
          mitre_attack: { code: 'T1999', name: 'Custom ATT&CK Tech' },
        },
        business_risk: {
          summary: 'Custom business risk summary from API.',
          points: ['Custom business risk bullet 1'],
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const impact = find(SELECTORS.card('impact'));

      assert.dom(SELECTORS.cardTitle, impact).hasText(t('impact'));

      assert
        .dom(SELECTORS.summary, impact)
        .hasText('Custom technical impact from API.');

      const points = impact.querySelectorAll(SELECTORS.impactPoint);

      assert.strictEqual(points.length, 2);
      assert.dom(points[0]).hasText('Custom impact bullet 1');
      assert.dom(points[1]).hasText('Custom impact bullet 2');

      assert.dom(SELECTORS.mitreCode, impact).hasText('T1999');
      assert.dom(SELECTORS.mitreName, impact).hasText('Custom ATT&CK Tech');

      const risk = find(SELECTORS.card('businessRisk'));

      assert
        .dom(SELECTORS.cardTitle, risk)
        .hasText(t('offensiveSecurity.findingDetail.businessRisk'));

      assert
        .dom(SELECTORS.summary, risk)
        .hasText('Custom business risk summary from API.');

      assert
        .dom(SELECTORS.businessRisk, risk)
        .hasText('Custom business risk bullet 1');
    });

    test('it renders no impact, business risk or lede when the API leaves them empty', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        frida_script: '',
        impact: null,
        business_risk: '',
        rationale: '',
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.card('impact')).doesNotExist();
      assert.dom(SELECTORS.card('businessRisk')).doesNotExist();
      assert.dom(SELECTORS.card('exploit')).doesNotExist();
      assert.dom(SELECTORS.lede).doesNotExist();
    });

    // ─── Detection backtrace ───────────────────────────────────────────────────

    test('it renders an Android trigger as evidence of presence', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {
          detection_backtrace: [
            {
              kind: 'file-exists',
              arg: '/system/xbin/su',
              layer: 'java',
              app_frame: 'o.im.p',
              smali_path: 'apktool/smali/o/im.smali',
            },
          ],
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('backtrace'));

      assert
        .dom(SELECTORS.cardMeta, card)
        .hasText(t('offensiveSecurity.triggeredChecksCount', { count: 1 }));

      assert.strictEqual(card.querySelectorAll(SELECTORS.evi).length, 1);
      assert.dom(SELECTORS.eviId, card).hasText('file-exists');
      assert.dom(SELECTORS.eviName, card).hasText('/system/xbin/su');
      assert.dom(SELECTORS.eviCaption, card).hasText('o.im.p');

      assert
        .dom(SELECTORS.eviCode, card)
        .containsText('apktool/smali/o/im.smali');

      assert.dom(SELECTORS.stack, card).doesNotExist();
      assert.dom(SELECTORS.noBacktrace).doesNotExist();
    });

    test('it renders the stack of an iOS trigger inside its evidence', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {
          detection_backtrace: [
            {
              kind: 'jb-probe',
              app_frame: 'Agrivita!0xea8cc',
              stack: [
                'Foundation!-[NSFileManager fileExistsAtPath:]',
                'Agrivita!0xea8cc',
                'Agrivita!0xea9f0',
              ],
            },
          ],
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const evi = find(`${SELECTORS.card('backtrace')} ${SELECTORS.evi}`);

      assert.dom(SELECTORS.stack, evi).exists();
      assert.strictEqual(evi.querySelectorAll(SELECTORS.frame).length, 3);
    });

    test('it says the signature did not trigger when there is no backtrace', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'resisted',
        detail: {},
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('backtrace'));

      assert
        .dom(SELECTORS.cardMeta, card)
        .hasText(t('offensiveSecurity.triggeredChecksCount', { count: 0 }));

      assert
        .dom(SELECTORS.noBacktrace, card)
        .hasText(t('offensiveSecurity.noBacktrace'));

      assert.dom(SELECTORS.evi, card).doesNotExist();
    });

    // ─── Static evidence ───────────────────────────────────────────────────────

    test('it renders static evidence of presence', async function (assert) {
      const staticEvidence = [
        {
          id: 'E0_rasp',
          kind: 'rasp_scan',
          summary: 'Protection families detected by APKiD',
          detail: 'anti_vm: Build.MODEL check; root_detection: su path',
        },
        {
          id: 'E18',
          kind: 'native_inspect',
          summary: 'Inspected native library libhnb.so',
          detail: 'ELF arm64 libhnb.so exports',
        },
      ];

      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { static_evidence: staticEvidence },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('staticEvidence'));

      assert
        .dom(SELECTORS.cardTitle, card)
        .hasText(t('offensiveSecurity.findingDetail.staticEvidence'));

      assert
        .dom(SELECTORS.cardMeta, card)
        .hasText(t('offensiveSecurity.staticEvidenceCount', { count: 2 }));

      const items = card.querySelectorAll(SELECTORS.evi);

      assert.strictEqual(items.length, staticEvidence.length);

      staticEvidence.forEach((item, i) => {
        assert.dom(SELECTORS.eviId, items[i]).hasText(item.kind);
        assert.dom(SELECTORS.eviName, items[i]).hasText(item.summary);
        assert.dom(SELECTORS.eviCode, items[i]).containsText(item.detail);
      });
    });

    test('it renders no static evidence card without static evidence', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {},
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.card('staticEvidence')).doesNotExist();
    });

    // ─── Bypass artifacts ──────────────────────────────────────────────────────

    test('it renders the bypass artifacts card when the finding carries a patch', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {
          smali_patch: { path: 'apktool/smali/o/im.smali', diff: '+ goto' },
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.cardTitle, find(SELECTORS.card('bypassArtifacts')))
        .hasText(t('offensiveSecurity.findingDetail.bypassArtifacts'));
    });

    test('it renders no bypass artifacts card without a patch or patched APK', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {},
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.card('bypassArtifacts')).doesNotExist();
    });

    // ─── Evidence ──────────────────────────────────────────────────────────────

    test('it drops on-device navigation and UI dumps from the evidence card', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        evidence: [
          {
            evidence_id: 'E11',
            tool: 'android:ui_get_text',
            source: 'ui',
            summary: 'POST_BYPASS_SCREEN_DUMP',
            ok: true,
          },
          {
            evidence_id: 'E27',
            tool: 'android:ui_click',
            summary: 'CLICK_START_SETUP_DUMP',
            ok: true,
          },
          {
            evidence_id: 'E0',
            tool: 'frida_diagnose',
            source: 'frida_diagnostic',
            summary: 'DIAGNOSTIC_KEEP',
            ok: true,
          },
        ],
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('evidence'));

      assert
        .dom(SELECTORS.cardMeta, card)
        .hasText(t('offensiveSecurity.verifierRunsCount', { count: 1 }));

      assert.strictEqual(card.querySelectorAll(SELECTORS.evi).length, 1);
      assert.dom(SELECTORS.eviId, card).doesNotExist();
      assert.dom(SELECTORS.eviName, card).hasText('frida_diagnose');
      assert.dom(SELECTORS.eviCaption, card).hasText('DIAGNOSTIC_KEEP');
    });

    test('it says no verifier ran when the finding has no evidence', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        evidence: [],
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('evidence'));

      assert.dom(SELECTORS.evi, card).doesNotExist();

      assert
        .dom(SELECTORS.noEvidence, card)
        .hasText(t('offensiveSecurity.findingDetail.noVerifierRuns'));
    });

    test('the evidence card opens on the proof step the finding names, beside its screen', async function (assert) {
      const image = 'data:image/png;base64,iVBORw0KGgo=';
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { presentation: { proof_evidence_id: 'E2' } },
        evidence: [
          {
            evidence_id: 'E1',
            tool: 'frida_diagnose',
            ok: true,
            summary: 'baseline',
          },
          {
            evidence_id: 'E2',
            tool: 'hold_kill_site',
            ok: true,
            summary: 'cleared',
            metadata: { proof_image: image },
          },
        ],
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('evidence'));

      assert.dom(SELECTORS.eviCaption, card).hasText('cleared');
      assert.dom(SELECTORS.evidenceProofImage, card).hasAttribute('src', image);
    });

    // ─── Presentation from the run ─────────────────────────────────────────────

    test('it renders the finding as the run explained it', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        signature_id: 'ios-self-termination-kill',
        outcome: 'bypassed',
        detail: {
          presentation: {
            summary: 'Bypassed by a hardware-breakpoint hold.',
            explanation: 'The protection ends the app itself.',
            detected: {
              title: 'Acme Shield',
              subtitle: 'Named by the agent.',
              techniques: [
                { name: 'Self-termination', description: 'Ends the app.' },
              ],
            },
            bypassed: {
              title: 'Frida gadget',
              subtitle: 'This check fell to hold_kill_site:Guard#1.',
              techniques: [
                {
                  name: 'Hardware-breakpoint hold',
                  description: 'Returns early.',
                },
              ],
            },
            exploit: {
              what_it_does: 'The script holds the kill routine in Guard.',
              artifact: 'frida-bypass.js',
              language: 'Frida · JavaScript',
              sha256: 'ab12',
            },
            reproduce: [
              'Install the app.',
              'Load frida-bypass.js.',
              'Cold-launch the app.',
            ],
            section_notes: {
              backtrace: 'No call stack: held by breakpoint.',
              evidence: 'One step per entry.',
            },
          },
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.lede)
        .hasText('Bypassed by a hardware-breakpoint hold.');
      assert
        .dom(SELECTORS.explanation)
        .hasText('The protection ends the app itself.');

      const panels = findAll(SELECTORS.techPanel);
      assert.strictEqual(panels.length, 1);
      assert.dom(panels[0]).containsText('Acme Shield');
      assert
        .dom(SELECTORS.card('techniques'))
        .doesNotContainText('hold_kill_site:Guard#1');

      const exploit = find(SELECTORS.card('exploit'));
      assert
        .dom(SELECTORS.exploitWhat, exploit)
        .containsText('holds the kill routine in Guard');
      assert.dom(SELECTORS.eviName, exploit).hasText('frida-bypass.js');
      assert.dom(SELECTORS.eviCaption, exploit).hasText('sha256 ab12');

      const steps = findAll(SELECTORS.reproduceStep);
      assert.strictEqual(steps.length, 3);
      assert.dom(steps[2]).containsText('Cold-launch the app.');
      assert.dom(SELECTORS.reproduceStepCode).doesNotExist();

      const notes = findAll(SELECTORS.sectionNote).map((n) =>
        n.textContent.trim()
      );
      assert.ok(notes.includes('No call stack: held by breakpoint.'));
      assert.ok(notes.includes('One step per entry.'));
    });
  }
);
