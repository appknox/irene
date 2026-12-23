import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import Service from '@ember/service';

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
  posture: '[data-test-offensiveSecurity-findingDetail-posture]',
  lede: '[data-test-offensiveSecurity-findingDetail-lede]',
  verified: '[data-test-offensiveSecurity-findingDetail-verified]',
  exploitAttached:
    '[data-test-offensiveSecurity-findingDetail-exploitAttached]',
  nav: '[data-test-offensiveSecurity-findingNav]',
  navCounter:
    '[data-test-offensiveSecurity-findingNav] [data-test-offensiveSecurity-goalView-pager-label]',
  navNext:
    '[data-test-offensiveSecurity-findingNav] [data-test-offensiveSecurity-goalView-pager-next]',
  card: (key) => `[data-test-offensiveSecurity-findingDetail-card="${key}"]`,
  cardTitle: '[data-test-offensiveSecurity-findingDetail-cardTitle]',
  cardMeta: '[data-test-offensiveSecurity-findingDetail-cardMeta]',
  evi: '[data-test-offensiveSecurity-findingDetail-evi]',
  eviId: '[data-test-offensiveSecurity-findingDetail-eviId]',
  eviName: '[data-test-offensiveSecurity-findingDetail-eviName]',
  eviSurface: '[data-test-offensiveSecurity-findingDetail-eviSurface]',
  eviCaption: '[data-test-offensiveSecurity-findingDetail-eviCaption]',
  eviCode: '[data-test-offensiveSecurity-findingDetail-eviCode]',
  eviOk: '[data-test-offensiveSecurity-findingDetail-eviOk]',
  eviFail: '[data-test-offensiveSecurity-findingDetail-eviFail]',
  stack: '[data-test-offensiveSecurity-findingDetail-stack]',
  frame: '[data-test-offensiveSecurity-findingDetail-frame]',
  reproduceStep: '[data-test-offensiveSecurity-findingDetail-reproduceStep]',
  reproduceStepCode:
    '[data-test-offensiveSecurity-findingDetail-reproduceStepCode]',
  noBacktrace: '[data-test-offensiveSecurity-findingDetail-noBacktrace]',
  noEvidence: '[data-test-offensiveSecurity-findingDetail-noEvidence]',
  downloadApk: '[data-test-offensiveSecurity-findingDetail-downloadApk]',
  patchedApkAvailable:
    '[data-test-offensiveSecurity-findingDetail-patchedApkAvailable]',
  summary: '[data-test-offensiveSecurity-findingDetail-summary]',
  impactPoint: '[data-test-offensiveSecurity-findingDetail-impactPoint]',
  mitreCode: '[data-test-offensiveSecurity-findingDetail-mitreCode]',
  mitreName: '[data-test-offensiveSecurity-findingDetail-mitreName]',
  businessRisk: '[data-test-offensiveSecurity-findingDetail-businessRisk]',
  techPanel: '[data-test-offensiveSecurity-findingDetail-techPanel]',
  sectionNote: '[data-test-offensiveSecurity-findingDetail-sectionNote]',
  exploitWhat: '[data-test-offensiveSecurity-findingDetail-exploitWhat]',
  explanation: '[data-test-offensiveSecurity-findingDetail-explanation]',
  eviShot: '[data-test-offensiveSecurity-findingDetail-eviShot]',
};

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
      assert.dom(SELECTORS.title).hasText('Build tags and system properties');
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

      assert.dom(SELECTORS.nav).doesNotExist();
    });

    test('moving to the next finding loads it and changes the route', async function (assert) {
      const findings = this.server.createList('offsec-finding', 2, {
        check_type: 'root_detection',
        outcome: 'bypassed',
        detected: true,
      });

      this.server.create('offsec-scan', {
        id: '30',
        findings: findings.map((record) => record.toJSON()),
      });

      this.setProperties({
        scanId: '30',
        findingId: String(findings[0].id),
      });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.navCounter)
        .hasText(
          t('offensiveSecurity.goalView.pagerOf', { current: 1, total: 2 })
        );

      assert.dom(SELECTORS.title).hasText(findings[0].name);
      assert.strictEqual(this.router.lastRoute, null);

      await click(SELECTORS.navNext);

      assert.dom(SELECTORS.title).hasText(findings[1].name);

      assert.strictEqual(
        this.router.lastRoute,
        'authenticated.offensive-security.finding'
      );

      assert.deepEqual(this.router.lastModels, ['30', String(findings[1].id)]);
    });

    test('it renders a cached finding again on a second visit and shows a verified attempt', async function (assert) {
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

      assert.dom(SELECTORS.title).hasText('Native libc path/exec probes');

      assert
        .dom(SELECTORS.verified)
        .hasText(t('offensiveSecurity.findingDetail.verifiedReproducible'));

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText('Native libc path/exec probes');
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
        .dom(SELECTORS.eviSurface, card)
        .hasText(t('offensiveSecurity.findingDetail.fridaJavascript'));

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

      assert
        .dom(SELECTORS.exploitAttached)
        .hasText(t('offensiveSecurity.findingDetail.exploitAttached'));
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
      assert.dom(SELECTORS.exploitAttached).doesNotExist();
      assert.dom(SELECTORS.verified).doesNotExist();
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
      assert.dom(SELECTORS.eviSurface, card).hasText('java');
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

    test('it renders the smali patch and the patched APK download', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {
          smali_patch: {
            path: 'apktool/smali/o/im.smali',
            diff: '- if-eqz v0, :cond_0\n+ goto :cond_0',
          },
          patched_apk: { name: 'patched.apk' },
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('bypassArtifacts'));

      assert
        .dom(SELECTORS.cardTitle, card)
        .hasText(t('offensiveSecurity.findingDetail.bypassArtifacts'));

      assert.dom(SELECTORS.eviName, card).hasText('apktool/smali/o/im.smali');

      assert
        .dom(SELECTORS.eviSurface, card)
        .hasText(t('offensiveSecurity.findingDetail.smaliPatch'));

      assert.dom(SELECTORS.eviCode, card).containsText('goto :cond_0');

      assert
        .dom(SELECTORS.downloadApk, card)
        .hasText(t('offensiveSecurity.findingDetail.downloadPatchedApk'))
        .isNotDisabled();

      assert.dom(SELECTORS.patchedApkAvailable).doesNotExist();
    });

    test('it offers the patched APK alone when there is no smali patch', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { patched_apk: { name: 'patched.apk' } },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const card = find(SELECTORS.card('bypassArtifacts'));

      assert.dom(SELECTORS.evi, card).doesNotExist();

      assert.dom(SELECTORS.patchedApkAvailable, card).hasText(
        t('offensiveSecurity.findingDetail.patchedApkAvailable', {
          name: 'netflix_patch.apk',
        })
      );

      assert
        .dom(SELECTORS.downloadApk, card)
        .hasText(t('offensiveSecurity.findingDetail.downloadPatchedApk'));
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
      assert.dom(SELECTORS.eviId, card).hasText('E0');
      assert.dom(SELECTORS.eviName, card).hasText('frida_diagnose');
      assert.dom(SELECTORS.eviSurface, card).hasText('frida_diagnostic');
      assert.dom(SELECTORS.eviCaption, card).hasText('DIAGNOSTIC_KEEP');
    });

    test('it marks each verifier run as passed or failed', async function (assert) {
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        evidence: [
          {
            evidence_id: 'E1',
            tool: 'frida_script',
            source: 'frida',
            summary: 'frida_script:1: unresolved',
            content: 'block held',
            ok: false,
          },
          {
            evidence_id: 'E2',
            tool: 'disable_function',
            source: 'frida',
            summary: 'Guard!0x100: bypassed; proof: screen_cleared',
            content: 'effect=running',
            ok: true,
          },
        ],
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const items = findAll(`${SELECTORS.card('evidence')} ${SELECTORS.evi}`);

      assert.strictEqual(items.length, 2);

      assert
        .dom(SELECTORS.eviFail, items[0])
        .hasText(t('offensiveSecurity.findingDetail.evidenceFail'));

      assert.dom(SELECTORS.eviOk, items[0]).doesNotExist();

      assert
        .dom(SELECTORS.eviCaption, items[0])
        .hasText('frida_script:1: unresolved');

      assert.dom(SELECTORS.eviCode, items[0]).containsText('block held');

      assert
        .dom(SELECTORS.eviOk, items[1])
        .hasText(t('offensiveSecurity.findingDetail.evidenceOk'));

      assert.dom(SELECTORS.eviFail, items[1]).doesNotExist();
      assert.dom(SELECTORS.eviCode, items[1]).containsText('effect=running');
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
      assert.strictEqual(panels.length, 2);
      assert.dom(panels[0]).containsText('Acme Shield');
      assert.dom(panels[1]).containsText('hold_kill_site:Guard#1');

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

    test('it shows an inline proof image and refuses any other source', async function (assert) {
      const evidence = [
        {
          evidence_id: 'E1',
          tool: 'hold_kill_site',
          ok: true,
          summary: 'cleared',
          metadata: { proof_image: 'data:image/png;base64,iVBORw0KGgo=' },
        },
        {
          evidence_id: 'E2',
          tool: 'frida_script',
          ok: true,
          summary: 'cleared',
          metadata: { proof_image: 'javascript:alert(1)' },
        },
      ];

      const inline = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { presentation: { proof_evidence_id: 'E1' } },
        evidence,
      });

      this.set('findingId', String(inline.id));

      await render(TEMPLATE);

      assert.strictEqual(findAll(SELECTORS.eviShot).length, 1);
      assert
        .dom(`${SELECTORS.eviShot} img`)
        .hasAttribute('src', 'data:image/png;base64,iVBORw0KGgo=');

      const other = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { presentation: { proof_evidence_id: 'E2' } },
        evidence,
      });

      this.set('findingId', String(other.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.eviShot).doesNotExist();
    });

    test('it wraps a long class name inside its techniques panel', async function (assert) {
      const name = `reaction-activity ${'com.example.app.ui.common.overlays.'.repeat(6)}ErrorActivity`;
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: {
          presentation: {
            detected: {
              title: 'Runtime protection',
              subtitle: `Watched running at ${name}.`,
              techniques: [{ name, description: name }],
            },
          },
        },
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const [panel] = findAll(SELECTORS.techPanel);

      assert.ok(
        panel.scrollWidth <= panel.clientWidth,
        `the panel's content (${panel.scrollWidth}px) fits its width (${panel.clientWidth}px)`
      );
    });

    test('it keeps the proof image out of the step record', async function (assert) {
      const image = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const finding = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { presentation: { proof_evidence_id: 'E1' } },
        evidence: [
          {
            evidence_id: 'E1',
            tool: 'hold_kill_site',
            ok: true,
            summary: 'cleared',
            content: '',
            metadata: { check: 'hold_kill_site:Guard#1', proof_image: image },
          },
          {
            evidence_id: 'E2',
            tool: 'frida_hook',
            ok: true,
            summary: 'cleared',
            content: '',
            metadata: { proof_image: image },
          },
        ],
      });

      this.set('findingId', String(finding.id));

      await render(TEMPLATE);

      const codes = findAll(SELECTORS.eviCode);

      assert.strictEqual(codes.length, 1);
      assert.dom(codes[0]).containsText('hold_kill_site:Guard#1');
      assert.dom(codes[0]).doesNotContainText('base64');
    });

    test('it shows the proof screen only on the step the finding names', async function (assert) {
      const shot = (id) => ({
        evidence_id: id,
        tool: 'hold_kill_site',
        ok: true,
        summary: 'cleared',
        metadata: { proof_image: `data:image/png;base64,${id}AAAA` },
      });

      const named = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { presentation: { proof_evidence_id: 'E2' } },
        evidence: [shot('E1'), shot('E2')],
      });

      this.set('findingId', String(named.id));

      await render(TEMPLATE);

      const shots = findAll(SELECTORS.eviShot);

      assert.strictEqual(shots.length, 1);
      assert
        .dom(
          SELECTORS.eviId,
          shots[0].closest('[data-test-offensiveSecurity-findingDetail-evi]')
        )
        .hasText('E2');

      // A finding that names no proof, such as a check the app ignored, shows none.
      const unnamed = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        detail: { presentation: { summary: 'The check ran.' } },
        evidence: [shot('E1')],
      });

      this.set('findingId', String(unnamed.id));

      await render(TEMPLATE);

      assert.dom(SELECTORS.eviShot).doesNotExist();
    });
  }
);
