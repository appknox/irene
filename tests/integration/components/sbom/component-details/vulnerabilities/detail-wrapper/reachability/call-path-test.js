import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { ReachabilityVerdict, WitnessOwnerKind } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  root: '[data-test-sbomComponentVulnerabilities-reachabilityCallPath]',
  title: '[data-test-sbomComponentVulnerabilities-reachabilityCallPathTitle]',
  shortNames:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathShortNames]',
  fullSignatures:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathFullSignatures]',
  narrative:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathNarrative]',
  narrativeToggle:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathNarrativeToggle]',
  analysisToggle:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathAnalysisToggle]',
  analysisDetail:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathAnalysisDetail]',
  step: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityCallPathStep="${index}"]`,
  stepSignature: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityCallPathStepSignature="${index}"]`,
  stepPackage: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityCallPathStepPackage="${index}"]`,
  stepNote: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityCallPathStepNote="${index}"]`,
  groupHeader: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityCallPathGroupHeader="${index}"]`,
  entry: '[data-test-sbomComponentVulnerabilities-reachabilityCallPathEntry]',
  fixHere:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathFixHere]',
  target: '[data-test-sbomComponentVulnerabilities-reachabilityCallPathTarget]',
  toggle: '[data-test-sbomComponentVulnerabilities-reachabilityCallPathToggle]',
  steps: '[data-test-sbomComponentVulnerabilities-reachabilityCallPathSteps]',
};

const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Reachability::CallPath
    @finding={{this.finding}}
    @narrative={{this.narrative}}
  />
`;

const APP_OWNER = {
  kind: WitnessOwnerKind.APP,
  component_ref: null,
  label: 'LeafPic',
};

const LIB_OWNER = {
  kind: WitnessOwnerKind.COMPONENT,
  component_ref: 'pkg:maven/com.fasterxml.jackson.core/jackson-databind@2.9.8',
  label: 'jackson-databind 2.9.8',
};

const ANNOTATED_NODES = [
  {
    signature: 'Lorg/horaapps/leafpic/activities/SettingsActivity;->onCreate()',
    note: 'User opens Settings',
    owner: APP_OWNER,
  },
  {
    signature: 'Lorg/horaapps/leafpic/util/BackupHelper;->restore()',
    note: 'Passes the file stream to Jackson with no depth limit',
    owner: APP_OWNER,
  },
  {
    signature: 'Lcom/fasterxml/jackson/databind/ObjectMapper;->readValue()',
    owner: LIB_OWNER,
  },
  {
    signature:
      'Lcom/fasterxml/jackson/databind/deser/std/UntypedObjectDeserializer$Vanilla;->deserialize()',
    owner: LIB_OWNER,
  },
];

const APP_NODE = { signature: 'Lcom/example/App;->run()', owner: APP_OWNER };

module(
  'Integration | Component | sbom/component-details/vulnerabilities/detail-wrapper/reachability/call-path',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.buildFinding = (trait, overrides = {}) => {
        const audit = this.server.create('sbom-vulnerability-audit', trait);

        audit.update({ reachability: { ...audit.reachability, ...overrides } });

        return store.push(
          store.normalize('sbom-vulnerability-audit', audit.toJSON())
        ).reachability;
      };

      this.annotatedFinding = (trait = 'confirmedReachable') =>
        this.buildFinding(trait, {
          witness_nodes: ANNOTATED_NODES,
        });
    });

    // ─── Empty states ─────────────────────────────────────────────────────────
    test('it renders nothing without a path', async function (assert) {
      this.finding = this.buildFinding('noPathFound');

      await render(TEMPLATE);

      assert.dom(selectors.root).doesNotExist();
    });

    test('it renders nothing when targets exist but no path was traced', async function (assert) {
      this.finding = this.buildFinding('withTargets', {
        verdict: ReachabilityVerdict.UNKNOWN,
        target: null,
        witness_path: [],
        witness_nodes: [],
      });
      this.narrative = 'Should not show.';

      await render(TEMPLATE);

      assert.dom(selectors.root).doesNotExist();
    });

    // ─── Grouped path ─────────────────────────────────────────────────────────
    test('it groups frames by owner and labels the library boundary', async function (assert) {
      this.finding = this.annotatedFinding();

      await render(TEMPLATE);

      assert
        .dom(selectors.title)
        .hasText(t('sbomModule.reachability.howYourAppReachesIt'));

      assert
        .dom(selectors.groupHeader(0))
        .hasText(
          `${t('sbomModule.reachability.yourCode')} · ${APP_OWNER.label}`
        );

      assert.dom(selectors.groupHeader(1)).hasText(
        t('sbomModule.reachability.entersComponent', {
          component: LIB_OWNER.label,
        })
      );

      assert.dom(selectors.groupHeader(2)).doesNotExist();
    });

    test('it renders short names, packages and notes per frame', async function (assert) {
      this.finding = this.annotatedFinding();

      await render(TEMPLATE);

      assert
        .dom(selectors.stepSignature(0))
        .hasText('SettingsActivity.onCreate()');

      assert
        .dom(selectors.stepPackage(0))
        .hasText('org.horaapps.leafpic.activities');

      assert.dom(selectors.stepNote(0)).hasText(ANNOTATED_NODES[0].note);
      assert.dom(selectors.stepNote(1)).hasText(ANNOTATED_NODES[1].note);

      // Nested classes keep their `$` marker in short form.
      assert
        .dom(selectors.stepSignature(3))
        .hasText('UntypedObjectDeserializer$Vanilla.deserialize()');

      assert.dom(selectors.stepNote(2)).doesNotExist();
    });

    test('it swaps short names for full signatures and hides the package line', async function (assert) {
      this.finding = this.annotatedFinding();

      await render(TEMPLATE);

      assert.dom(selectors.shortNames).hasAttribute('aria-pressed', 'true');
      assert
        .dom(selectors.fullSignatures)
        .hasAttribute('aria-pressed', 'false');

      await click(selectors.fullSignatures);

      assert.dom(selectors.fullSignatures).hasAttribute('aria-pressed', 'true');
      assert
        .dom(selectors.stepSignature(0))
        .hasText('org.horaapps.leafpic.activities.SettingsActivity.onCreate()');

      assert.dom(selectors.stepPackage(0)).doesNotExist();

      await click(selectors.shortNames);

      assert.dom(selectors.shortNames).hasAttribute('aria-pressed', 'true');
      assert
        .dom(selectors.stepSignature(0))
        .hasText('SettingsActivity.onCreate()');

      assert.dom(selectors.stepPackage(0)).exists();
    });

    test('it marks the entry point, the last app frame and the target', async function (assert) {
      this.finding = this.annotatedFinding();

      await render(TEMPLATE);

      assert
        .dom(`${selectors.step(0)} ${selectors.entry}`)
        .hasText(t('sbomModule.reachability.entryPoint'));

      assert
        .dom(`${selectors.step(1)} ${selectors.fixHere}`)
        .hasText(t('sbomModule.reachability.fixHere'));
      assert.dom(`${selectors.step(0)} ${selectors.fixHere}`).doesNotExist();

      assert
        .dom(`${selectors.step(3)} ${selectors.target}`)
        .hasText(t('sbomModule.reachability.vulnerableFunction'));
      assert.dom(`${selectors.step(2)} ${selectors.target}`).doesNotExist();
    });

    test('a component group with an empty label falls back to third-party code', async function (assert) {
      this.finding = this.buildFinding('confirmedReachable', {
        witness_nodes: [
          APP_NODE,
          {
            signature: 'Lcom/lib/Parser;->parse()',
            owner: {
              kind: WitnessOwnerKind.COMPONENT,
              component_ref: null,
              label: '',
            },
          },
        ],
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.groupHeader(1))
        .hasText(t('sbomModule.reachability.entersThirdPartyCode'));
    });

    test('a platform group with an empty label falls back to platform code', async function (assert) {
      this.finding = this.buildFinding('confirmedReachable', {
        witness_nodes: [
          APP_NODE,
          {
            signature: 'Landroid/os/Handler;->post()',
            owner: {
              kind: WitnessOwnerKind.PLATFORM,
              component_ref: null,
              label: '',
            },
          },
        ],
      });

      await render(TEMPLATE);

      assert.dom(selectors.groupHeader(1)).hasText(
        t('sbomModule.reachability.entersComponent', {
          component: t('sbomModule.reachability.platformCode'),
        })
      );
    });

    test('a labelled platform group renders as a boundary header', async function (assert) {
      const label = 'android framework';

      this.finding = this.buildFinding('confirmedReachable', {
        witness_nodes: [
          APP_NODE,
          {
            signature: 'Landroidx/fragment/app/FragmentActivity;->onStart()',
            owner: {
              kind: WitnessOwnerKind.PLATFORM,
              component_ref: null,
              label,
            },
          },
        ],
      });

      await render(TEMPLATE);

      assert.dom(selectors.groupHeader(1)).hasText(
        t('sbomModule.reachability.entersComponent', {
          component: label,
        })
      );
    });

    test('it falls back to a flat ungrouped path without ownership', async function (assert) {
      this.finding = this.buildFinding('confirmedReachable', {
        witness_nodes: [],
        witness_path: [
          {
            caller: 'Lcom/example/MainActivity;->onCreate()',
            callee: 'Lcom/example/Parser;->parse()',
          },
        ],
      });

      await render(TEMPLATE);

      assert.dom(selectors.root).exists();
      assert.dom(selectors.groupHeader(0)).doesNotExist();
      assert.dom(selectors.stepSignature(0)).hasText('MainActivity.onCreate()');
      assert.dom(selectors.stepSignature(1)).hasText('Parser.parse()');

      assert.dom(selectors.fixHere).doesNotExist();
    });

    // ─── Narrative ────────────────────────────────────────────────────────────
    test('it renders the narrative above the path', async function (assert) {
      this.finding = this.annotatedFinding();
      this.narrative = 'When a user imports a backup from Settings…';

      await render(TEMPLATE);

      assert.dom(selectors.narrative).hasText(this.narrative);
    });

    test('it keeps the analyst half out of the reading flow', async function (assert) {
      const detail = 'Lcom/a/B;->c()V -> Lcom/d/E;->f()V.';

      this.finding = this.annotatedFinding();
      this.narrative =
        'App behavior: The witness starts at onCreate.\n\n' +
        `Analyst assessment: The first uncertain transition is ${detail}`;

      await render(TEMPLATE);

      assert
        .dom(selectors.narrative)
        .hasText('The witness starts at onCreate.');
      assert.dom(selectors.analysisDetail).doesNotExist();
      assert
        .dom(selectors.analysisToggle)
        .hasText(t('sbomModule.reachability.analysisDetail'))
        .hasAttribute('aria-expanded', 'false');

      await click(selectors.analysisToggle);

      assert
        .dom(selectors.analysisToggle)
        .hasAttribute('aria-expanded', 'true');
      assert
        .dom(selectors.analysisDetail)
        .hasText(`The first uncertain transition is ${detail}`);

      await click(selectors.analysisToggle);

      assert.dom(selectors.analysisDetail).doesNotExist();
    });

    test('it clamps a long narrative behind Show more', async function (assert) {
      this.finding = this.annotatedFinding();
      this.narrative = `App behavior: ${'The witness continues onward. '.repeat(60)}`;

      await render(TEMPLATE);

      assert
        .dom(selectors.narrativeToggle)
        .hasText(t('showMore'))
        .hasAttribute('aria-expanded', 'false');

      await click(selectors.narrativeToggle);

      assert
        .dom(selectors.narrativeToggle)
        .hasText(t('showLess'))
        .hasAttribute('aria-expanded', 'true');
    });

    test('a short narrative shows no toggle even when it is wordy', async function (assert) {
      this.finding = this.annotatedFinding();
      this.narrative =
        'When a user imports a backup from Settings, the app passes the ' +
        'file straight to the parser, which fails on deeply nested input.';

      await render(TEMPLATE);

      assert.dom(selectors.narrative).hasText(this.narrative);
      assert.dom(selectors.narrativeToggle).doesNotExist();
      assert.dom(selectors.analysisToggle).doesNotExist();
    });

    // ─── Fix-here label ───────────────────────────────────────────────────────
    test.each(
      'it labels the fix frame "Check here" when the path is not proven',
      [['potential'], ['unknown']],
      async function (assert, [trait]) {
        this.finding = this.annotatedFinding(trait);

        await render(TEMPLATE);

        assert
          .dom(`${selectors.step(1)} ${selectors.fixHere}`)
          .hasText(t('sbomModule.reachability.checkHere'));
      }
    );

    test('a confirmed fix point is labelled "Fix here"', async function (assert) {
      this.finding = this.annotatedFinding('confirmedReachable');

      await render(TEMPLATE);

      assert
        .dom(`${selectors.step(1)} ${selectors.fixHere}`)
        .hasText(t('sbomModule.reachability.fixHere'));
    });
  }
);
