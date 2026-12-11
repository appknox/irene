import { find, findAll, render, triggerEvent } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { ReachabilityVerdict } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  root: '[data-test-sbomComponentVulnerabilities-detailReachability]',
  title: '[data-test-sbomComponentVulnerabilities-detailReachabilityTitle]',
  callPath: '[data-test-sbomComponentVulnerabilities-reachabilityCallPath]',
  callPathEdge:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathEdge]',
  callPathStep: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityCallPathStep="${index}"]`,
  blocker: (code) =>
    `[data-test-sbomComponentVulnerabilities-detailReachabilityBlocker="${code}"]`,
  blockers:
    '[data-test-sbomComponentVulnerabilities-detailReachabilityBlockers]',
  explanation:
    '[data-test-sbomComponentVulnerabilities-detailReachabilityExplanation]',
  tooltipContent: '[data-test-ak-tooltip-content]',
  howItWorks:
    '[data-test-sbomComponentVulnerabilities-detailReachabilityHowItWorks]',
  narrative:
    '[data-test-sbomComponentVulnerabilities-reachabilityCallPathNarrative]',
  reasoning:
    '[data-test-sbomComponentVulnerabilities-detailReachabilityReasoning]',
  reasoningText:
    '[data-test-sbomComponentVulnerabilities-detailReachabilityReasoningText]',
  reasoningVerdict:
    '[data-test-sbomComponentVulnerabilities-detailReachabilityReasoningVerdict]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Reachability
    @sbomVulnerabilityAudit={{this.sbomVulnerabilityAudit}}
  />
`;

// ─── Helpers ───
/**
 * Normalize a Mirage audit and push it into the store.
 */
function pushAudit(store, record) {
  return store.push(
    store.normalize('sbom-vulnerability-audit', record.toJSON())
  );
}

module(
  'Integration | Component | sbom/component-details/vulnerabilities/detail-wrapper/reachability',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    // ─── Path found ───────────────────────────────────────────────────────────
    test('it renders the call path', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
                has_witness: true,
              },
            ],
            witness_path: [
              {
                caller: 'MainActivity.onCreate',
                callee: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.title)
        .hasText(t('sbomModule.reachability.detailsTitle'));
      assert.dom(selectors.callPath).exists();
      assert
        .dom(selectors.callPathStep(0))
        .includesText('MainActivity.onCreate');
      assert
        .dom(selectors.callPathStep(0))
        .includesText(t('sbomModule.reachability.entryPoint'));
      assert.dom(selectors.callPathStep(1)).includesText('Parser.parse()');
      assert
        .dom(selectors.callPathStep(1))
        .includesText(t('sbomModule.reachability.vulnerableFunction'));
      assert.dom(selectors.blockers).doesNotExist();
    });

    // ─── Target explanation ──────────────────────────────────────────────────
    test('it renders the witness explanation above the call path', async function (assert) {
      const store = this.owner.lookup('service:store');
      // The engine emits the two parts separated by a blank line; the panel
      // reads the behavior half inline and tucks the analyst half away.
      const explanation =
        'App behavior: The confirmed prefix starts in onCreate.\n\n' +
        'Analyst assessment: The receiver type was inferred but not proven.';
      const behavior = 'The confirmed prefix starts in onCreate.';

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            witness_path: [
              { caller: 'MainActivity.onCreate', callee: 'Parser.parse' },
            ],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
                explanation,
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.narrative).hasText(behavior);
    });

    test('it renders the explanation of the witness-bearing target, not only the first', async function (assert) {
      const store = this.owner.lookup('service:store');
      // The engine emits the two parts separated by a blank line; the panel
      // reads the behavior half inline and tucks the analyst half away.
      const explanation =
        'App behavior: The confirmed prefix starts in onCreate.\n\n' +
        'Analyst assessment: The receiver type was inferred but not proven.';
      const behavior = 'The confirmed prefix starts in onCreate.';

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            witness_path: [
              { caller: 'MainActivity.onCreate', callee: 'Parser.parse' },
            ],
            targets: [
              {
                label: 'Lcom/example/Headline;->notWitness()V',
                explanation: null,
              },
              {
                label: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
                explanation,
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.narrative).hasText(behavior);
    });

    test('it hides the witness explanation when the target has none', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            witness_path: [
              { caller: 'MainActivity.onCreate', callee: 'Parser.parse' },
            ],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
                explanation: null,
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.narrative).doesNotExist();
    });

    // ─── Non-direct witness edge ─────────────────────────────────────────────
    test('it marks framework and dynamic edges in the call path', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            witness_path: [
              {
                caller: 'MainActivity.onCreate',
                callee: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
                edge_type: 'XML_CALLBACK',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.callPathEdge).exists().hasText('xml callback');
      assert.dom(selectors.callPathStep(1)).includesText('Parser.parse()');
    });

    // ─── Unknown ──────────────────────────────────────────────────────────────
    test('it shows the panel but not the chip for unknown target-data-missing', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target_presence: '',
            target: null,
            blockers: ['TARGET_DATA_MISSING'],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      // The explanation line already carries the whole story, so the empty
      // target box and the redundant blocker chip stay hidden.
      assert.dom(selectors.root).exists();
      assert
        .dom(selectors.explanation)
        .hasText(t('sbomModule.reachability.explanation.inconclusive'));
      assert.dom(selectors.blockers).doesNotExist();
      assert.dom(selectors.blocker('TARGET_DATA_MISSING')).doesNotExist();
    });

    // ─── No path found ────────────────────────────────────────────────────────
    test('it hides witness path when no path was found', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.NO_PATH_FOUND,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.callPath).doesNotExist();
      assert.dom(selectors.blockers).doesNotExist();
    });

    // ─── Uncategorised blocker ────────────────────────────────────────────────
    test('it falls back to a generic blocker category for unknown codes', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Native;->decode()V',
            blockers: ['SOME_ENGINE_CODE'],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.blocker('SOME_ENGINE_CODE'))
        .hasText(t('sbomModule.reachability.blockerCategories.other'));
    });

    test('it renders one chip when blockers share a category', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target_presence: 'PRESENT',
            target:
              'Source/FramePublish.swift::FramePublish::initializer::init',
            blockers: [
              'IOS_DIRECT_CALL_PATH_NOT_FOUND',
              'IOS_INDIRECT_DISPATCH_UNMODELED',
            ],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.blocker('IOS_DIRECT_CALL_PATH_NOT_FOUND'))
        .exists({ count: 1 })
        .hasText(
          t('sbomModule.reachability.blockerCategories.iosIndirectCalls')
        );
      assert
        .dom(selectors.blocker('IOS_INDIRECT_DISPATCH_UNMODELED'))
        .doesNotExist();
    });

    // ─── Conclusive verdict ───────────────────────────────────────────────────
    test('it hides inconclusive reasons for conclusive verdicts', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: ['TARGET_NOT_OBSERVED'],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.blockers).doesNotExist();
      assert.dom(selectors.blocker('TARGET_NOT_OBSERVED')).doesNotExist();
    });

    // ─── Potential verdict ───────────────────────────────────────────────────
    test('it hides inconclusive reasons for potential verdicts', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: ['TARGET_NOT_OBSERVED', 'TARGET_CAPABILITY_X'],
            witness_path: [
              {
                caller: 'MainActivity.onCreate',
                callee: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
                edge_type: 'REFLECTION',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      // The call path still renders — only the inconclusive blockers hide.
      assert.dom(selectors.callPath).exists();
      assert.dom(selectors.blockers).doesNotExist();
    });

    // ─── Server summary ─────────────────────────────────────────────────────
    test('it leads with the server summary as the explanation', async function (assert) {
      const store = this.owner.lookup('service:store');
      const summary =
        'We found no call path, but a call may cross into native (C/C++) code that we cannot trace.';

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            summary,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Native;->decode()V',
            blockers: ['JNI_BOUNDARY'],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.explanation).hasText(summary);
    });

    // ─── Help tooltip ────────────────────────────────────────────────────────
    test('it explains how reachability works in a tooltip', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse(Ljava/lang/String;)V',
            blockers: [],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      await triggerEvent(find(selectors.howItWorks), 'mouseenter');

      assert
        .dom(selectors.tooltipContent)
        .hasText(t('sbomModule.reachability.howItWorks'));
    });

    // ─── Empty payload ────────────────────────────────────────────────────────
    test('it hides the section when the audit has no reachability payload', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: null,
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.root).doesNotExist();
    });
    // ─── Sections ─────────────────────────────────────────────────────────────
    test('it renders the narrative and the reasoning sections', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [
              {
                caller: 'Lcom/example/MainActivity;->onCreate()',
                callee: 'Lcom/example/Parser;->parse()',
              },
            ],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse()',
                has_witness: true,
                narrative: 'On startup, Synth passes a YAML string to load.',
                reasoning:
                  'REACHABLE. The path resolved statically, and no step ' +
                  'depended on a modeled dispatch.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.narrative)
        .hasText('On startup, Synth passes a YAML string to load.');

      // The raw verdict token becomes the same chip used elsewhere rather
      // than being printed as prose.
      assert
        .dom(selectors.reasoningVerdict)
        .hasText(t('sbomModule.reachability.pathFound'));

      // The neutral pill carries the verdict hue on its dot.
      assert
        .dom(selectors.reasoningVerdict)
        .hasAttribute('data-test-sbomReachabilityPill-tone', 'reachable');

      assert
        .dom(selectors.reasoningText)
        .includesText(
          'The path resolved statically, and no step depended on a modeled ' +
            'dispatch.'
        );

      assert.dom(selectors.reasoningText).doesNotIncludeText('REACHABLE.');
    });

    test('it keeps reasoning prose whole when it has no verdict prefix', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse()',
                reasoning: 'The path resolved statically end to end.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.reasoningVerdict).doesNotExist();
      assert
        .dom(selectors.reasoningText)
        .hasText('The path resolved statically end to end.');
    });

    test('it falls back to the legacy blob when sections are absent', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [
              {
                caller: 'Lcom/example/MainActivity;->onCreate()',
                callee: 'Lcom/example/Parser;->parse()',
              },
            ],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse()',
                explanation: 'App behavior: The confirmed prefix starts here.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.narrative)
        .hasText('The confirmed prefix starts here.');
      assert.dom(selectors.reasoning).doesNotExist();
    });

    test('it does not repeat the reasoning as the legacy blob above the call path', async function (assert) {
      const store = this.owner.lookup('service:store');
      const paragraph =
        'Enola found a call path, so the finding is POTENTIALLY_REACHABLE.';

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [
              {
                caller: 'Lcom/example/MainActivity;->onCreate()',
                callee: 'Lcom/example/Parser;->parse()',
              },
            ],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse()',
                has_witness: true,
                explanation: paragraph,
                reasoning: paragraph,
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.narrative).doesNotExist();
      assert.dom(selectors.reasoningText).exists();
      assert.dom(this.element).doesNotIncludeText('POTENTIALLY_REACHABLE');
    });

    test('it renders reasoning when the target has no call path', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse()',
                has_witness: false,
                reasoning: 'The engine found no route from app code.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.reasoningText)
        .hasText('The engine found no route from app code.');
    });

    test('it explains the target that carries the finding verdict when no target has a path', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
            target_presence: 'AMBIGUOUS',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
            targets: [
              {
                label: 'Lcom/example/A;->a()',
                verdict: ReachabilityVerdict.UNKNOWN,
                has_witness: false,
                reasoning: 'First target, undecided.',
              },
              {
                label: 'Lcom/example/B;->b()',
                verdict: ReachabilityVerdict.POTENTIALLY_REACHABLE,
                has_witness: false,
                reasoning: 'Second target, matches the finding.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.reasoningText)
        .hasText('Second target, matches the finding.');
    });

    test('it keeps the first reasoning target when none matches the finding verdict', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
            targets: [
              {
                label: 'Lcom/example/A;->a()',
                verdict: ReachabilityVerdict.NO_PATH_FOUND,
                has_witness: false,
                reasoning: 'First target wins.',
              },
              {
                label: 'Lcom/example/B;->b()',
                verdict: ReachabilityVerdict.NO_PATH_FOUND,
                has_witness: false,
                reasoning: 'Second target.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.reasoningText).hasText('First target wins.');
    });

    test('it shows the witness target reasoning and narrative, not an earlier witness-free target', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.REACHABLE,
            target_presence: 'PRESENT',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [
              {
                caller: 'Lcom/example/MainActivity;->onCreate()',
                callee: 'Lcom/example/Parser;->parse()',
              },
            ],
            targets: [
              {
                label: 'Lcom/example/Other;->run()',
                has_witness: false,
                reasoning: 'UNKNOWN. This target could not be analysed.',
              },
              {
                label: 'Lcom/example/Parser;->parse()',
                has_witness: true,
                narrative: 'On startup, Synth parses a document.',
                reasoning: 'REACHABLE. The path resolved statically.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.narrative)
        .hasText('On startup, Synth parses a document.');
      assert
        .dom(selectors.reasoningText)
        .includesText('The path resolved statically.');
    });

    // ─── Explanation line ────────────────────────────────────────────────────
    test('it hides the explanation line for a decided verdict', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', 'confirmedReachable', {
          reachability: {
            verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.explanation).doesNotExist();
    });

    test('it hides the explanation line for a no-path verdict', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.NO_PATH_FOUND,
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert.dom(selectors.explanation).doesNotExist();
    });

    test('it shows the unsupported fallback explanation when the server sends no summary', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNSUPPORTED,
            summary: '',
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.explanation)
        .hasText(t('sbomModule.reachability.explanation.unsupported'));
    });

    test('it explains an inconclusive verdict in terms of the function call', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target: 'Lorg/junit/rules/TemporaryFolder;->create()',
            blockers: [],
            witness_path: [],
          },
        })
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.explanation)
        .hasText(t('sbomModule.reachability.explanation.inconclusive'));
    });

    // ─── Inline verdict chips ────────────────────────────────────────────────
    test('it renders every verdict in the reasoning as an inline chip', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomVulnerabilityAudit = pushAudit(
        store,
        this.server.create('sbom-vulnerability-audit', {
          reachability: {
            verdict: ReachabilityVerdict.UNKNOWN,
            target: 'Lcom/example/Parser;->parse()',
            blockers: [],
            witness_path: [],
            targets: [
              {
                label: 'Lcom/example/Parser;->parse()',
                reasoning:
                  'Reflection hides the class. The result is INCONCLUSIVE. ' +
                  'It would be Potentially Reachable with a <b>trace</b>.',
              },
            ],
          },
        })
      );

      await render(TEMPLATE);

      const chips = findAll(selectors.reasoningVerdict);

      assert.strictEqual(chips.length, 2);
      assert.dom(chips[0]).hasText(t('sbomModule.reachability.inconclusive'));
      assert.dom(chips[1]).hasText(t('sbomModule.reachability.potential'));

      assert
        .dom(selectors.reasoningText)
        .includesText('Reflection hides the class. The result is');
      assert.dom(selectors.reasoningText).doesNotIncludeText('INCONCLUSIVE');

      // Model text is never interpreted as markup.
      assert.dom(selectors.reasoningText).includesText('with a <b>trace</b>.');
    });
  }
);
