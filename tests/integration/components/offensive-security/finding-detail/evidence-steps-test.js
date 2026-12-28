import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, find, render, settled } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const NAV = '[data-test-offensiveSecurity-findingDetail-evidenceSteps-nav]';

const SELECTORS = {
  card: '[data-test-offensiveSecurity-findingDetail-card="evidence"]',
  cardTitle: '[data-test-offensiveSecurity-findingDetail-cardTitle]',
  cardMeta: '[data-test-offensiveSecurity-findingDetail-cardMeta]',
  cardHeaderNav: `[data-test-offensiveSecurity-findingDetail-cardMeta] + ${NAV}`,
  note: '[data-test-findingDetailEvidenceStepsTest-note]',
  steps: '[data-test-offensiveSecurity-findingDetail-evidenceSteps]',
  empty: '[data-test-offensiveSecurity-findingDetail-evidenceSteps-empty]',
  nav: NAV,
  prev: `${NAV} [data-test-offensiveSecurity-goalView-pager-prev]`,
  next: `${NAV} [data-test-offensiveSecurity-goalView-pager-next]`,
  pagerLabel: `${NAV} [data-test-offensiveSecurity-goalView-pager-label]`,
  proof: '[data-test-offensiveSecurity-findingDetail-proofScreens]',
  proofCaption:
    '[data-test-offensiveSecurity-findingDetail-proofScreens-caption]',
  proofImage: '[data-test-offensiveSecurity-findingDetail-proofScreens-image]',
  proofShot: (key) =>
    `[data-test-offensiveSecurity-findingDetail-proofScreens-shot="${key}"]`,
  evi: '[data-test-offensiveSecurity-findingDetail-evi]',
  eviId: '[data-test-offensiveSecurity-findingDetail-eviId]',
  eviName: '[data-test-offensiveSecurity-findingDetail-eviName]',
  eviCaption: '[data-test-offensiveSecurity-findingDetail-eviCaption]',
  eviCode: '[data-test-offensiveSecurity-findingDetail-eviCode]',
};

const IMAGE = 'data:image/png;base64,iVBORw0KGgo=';
const BEFORE_IMAGE = 'data:image/png;base64,QkVGT1JF';
const AFTER_IMAGE = 'data:image/jpeg;base64,QUZURVI=';

const proofStepWith = (metadata) => ({
  evidence_id: 'E1',
  tool: 'hold_kill_site',
  ok: true,
  summary: 'cleared',
  content: '',
  metadata,
});

const STEPS = [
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
    summary: 'Guard!0x100: bypassed',
    content: 'effect=running',
    ok: true,
    metadata: { proof_image: IMAGE },
  },
  {
    evidence_id: 'E3',
    tool: '',
    source: 'frida',
    summary: 'confirmed',
    content: '',
    ok: true,
    metadata: { check: 'hold_kill_site:Guard#1' },
  },
];

const pagerOf = (current, total) =>
  t('offensiveSecurity.goalView.pagerOf', { current, total });

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::EvidenceSteps
    @evidence={{this.evidence}}
    @proofEvidenceId={{this.proofEvidenceId}}
  />
`;

const TEMPLATE_WITH_NOTE = hbs`
  <OffensiveSecurity::FindingDetail::EvidenceSteps @evidence={{this.evidence}}>
    <p data-test-findingDetailEvidenceStepsTest-note>Run note</p>
  </OffensiveSecurity::FindingDetail::EvidenceSteps>
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/evidence-steps',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({ evidence: STEPS, proofEvidenceId: null });
    });

    // ─── Card ──────────────────────────────────────────────────────────────────

    test('it renders the evidence card with the run count and the pager after it in the header', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.card).exists({ count: 1 });

      assert
        .dom(SELECTORS.cardTitle, find(SELECTORS.card))
        .hasText(t('offensiveSecurity.evidence'));

      assert
        .dom(SELECTORS.cardMeta)
        .hasText(t('offensiveSecurity.verifierRunsCount', { count: 3 }));

      assert.dom(SELECTORS.cardHeaderNav).exists({ count: 1 });
      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(1, 3));
    });

    test('it shows what it is given above the steps', async function (assert) {
      await render(TEMPLATE_WITH_NOTE);

      assert.dom(`${SELECTORS.card} ${SELECTORS.note}`).hasText('Run note');
      assert.dom(SELECTORS.steps).exists();
    });

    // ─── Empty and single ──────────────────────────────────────────────────────

    test('it says no verifier ran when there is no evidence', async function (assert) {
      this.set('evidence', []);

      await render(TEMPLATE);

      assert.dom(SELECTORS.steps).doesNotExist();

      assert
        .dom(SELECTORS.empty)
        .hasText(t('offensiveSecurity.findingDetail.noVerifierRuns'));
    });

    test('a single step shows without the pager', async function (assert) {
      this.set('evidence', [STEPS[0]]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.nav).doesNotExist();
      assert.dom(SELECTORS.evi).exists({ count: 1 });
      assert.dom(SELECTORS.eviId).doesNotExist();
      assert.dom(SELECTORS.eviName).hasText('frida_script');
      assert.dom(SELECTORS.eviCaption).hasText('frida_script:1: unresolved');
      assert.dom(SELECTORS.eviCode).containsText('block held');
    });

    // ─── Paging ────────────────────────────────────────────────────────────────

    test('the pager moves through every step one at a time', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(1, 3));
      assert.dom(SELECTORS.prev).isDisabled();
      assert.dom(SELECTORS.next).isNotDisabled();
      assert.dom(SELECTORS.evi).exists({ count: 1 });
      assert.dom(SELECTORS.eviCaption).hasText('frida_script:1: unresolved');

      await click(SELECTORS.next);

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(2, 3));
      assert.dom(SELECTORS.eviCaption).hasText('Guard!0x100: bypassed');
      assert.dom(SELECTORS.eviCode).containsText('effect=running');

      await click(SELECTORS.next);

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(3, 3));
      assert.dom(SELECTORS.next).isDisabled();
      assert.dom(SELECTORS.eviCaption).hasText('confirmed');

      await click(SELECTORS.prev);

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(2, 3));
      assert.dom(SELECTORS.eviCaption).hasText('Guard!0x100: bypassed');
    });

    test('a step without a tool shows no name and never its internal id', async function (assert) {
      this.set('evidence', [STEPS[2]]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.eviName).doesNotExist();
      assert.dom(SELECTORS.eviId).doesNotExist();
      assert.dom(SELECTORS.evi).doesNotContainText('E3');
    });

    test('a new set of evidence starts again from its first step', async function (assert) {
      await render(TEMPLATE);

      await click(SELECTORS.next);
      await click(SELECTORS.next);

      assert.dom(SELECTORS.eviCaption).hasText('confirmed');

      this.set('evidence', [STEPS[1], STEPS[2]]);

      await settled();

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(1, 2));
      assert.dom(SELECTORS.eviCaption).hasText('Guard!0x100: bypassed');
    });

    // ─── Proof screen ──────────────────────────────────────────────────────────

    test('it opens on the named proof step with its screen beside the record', async function (assert) {
      this.set('proofEvidenceId', 'E2');

      await render(TEMPLATE);

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(2, 3));
      assert.dom(SELECTORS.eviCaption).hasText('Guard!0x100: bypassed');
      assert.dom(SELECTORS.proof).exists({ count: 1 });
      assert.dom(SELECTORS.proofImage).hasAttribute('src', IMAGE);

      assert
        .dom(SELECTORS.proofImage)
        .hasAttribute(
          'alt',
          t('offensiveSecurity.findingDetail.proofScreenCaption')
        );

      assert
        .dom(SELECTORS.proofCaption)
        .hasText(t('offensiveSecurity.findingDetail.proofScreenCaption'));
      assert.dom(SELECTORS.proof).doesNotContainText('E2');

      // The screen stays while another step's record shows.
      await click(SELECTORS.prev);

      assert.dom(SELECTORS.eviCaption).hasText('frida_script:1: unresolved');
      assert.dom(SELECTORS.proofImage).hasAttribute('src', IMAGE);
    });

    test('it shows no screen when the finding names no proof step', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.proof).doesNotExist();
      assert.dom(SELECTORS.eviCaption).hasText('frida_script:1: unresolved');
    });

    test('it refuses a proof screen that is not an inline png or jpeg', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          { ...STEPS[0], metadata: { proof_image: 'javascript:alert(1)' } },
          STEPS[1],
        ],
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.proof).doesNotExist();
      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(1, 2));
    });

    test('a step record leaves out the proof screen text', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          {
            evidence_id: 'E1',
            tool: 'hold_kill_site',
            ok: true,
            summary: 'cleared',
            content: '',
            metadata: { check: 'hold_kill_site:Guard#1', proof_image: IMAGE },
          },
        ],
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.eviCode).containsText('hold_kill_site:Guard#1');
      assert.dom(SELECTORS.eviCode).doesNotContainText('base64');
    });

    test('a step with only the proof screen has no record', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          {
            evidence_id: 'E1',
            tool: 'frida_hook',
            ok: true,
            summary: 'cleared',
            content: '',
            metadata: { proof_image: IMAGE },
          },
        ],
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.eviCode).doesNotExist();
      assert.dom(SELECTORS.proofImage).hasAttribute('src', IMAGE);
    });

    test('it shows the before and after screens side by side when the step has both', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          proofStepWith({
            proof_image: IMAGE,
            before_proof_image: BEFORE_IMAGE,
            after_proof_image: AFTER_IMAGE,
          }),
        ],
      });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.proofCaption)
        .hasText(t('offensiveSecurity.findingDetail.proofScreensCaption'));
      assert.dom(SELECTORS.proofImage).exists({ count: 2 });
      assert
        .dom(`${SELECTORS.proofShot('before')} ${SELECTORS.proofImage}`)
        .hasAttribute('src', BEFORE_IMAGE);
      assert
        .dom(`${SELECTORS.proofShot('after')} ${SELECTORS.proofImage}`)
        .hasAttribute('src', AFTER_IMAGE);
      assert.dom(SELECTORS.proofShot('proof')).doesNotExist();
    });

    test('it falls back to the single proof screen when the pair is incomplete', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          proofStepWith({
            proof_image: IMAGE,
            before_proof_image: BEFORE_IMAGE,
          }),
        ],
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.proofImage).exists({ count: 1 });
      assert
        .dom(`${SELECTORS.proofShot('proof')} ${SELECTORS.proofImage}`)
        .hasAttribute('src', IMAGE);
      assert.dom(SELECTORS.proofShot('before')).doesNotExist();
    });

    test('it shows the pair without a single proof screen and refuses a pair image that is not inline', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          proofStepWith({
            before_proof_image: BEFORE_IMAGE,
            after_proof_image: AFTER_IMAGE,
          }),
        ],
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.proofImage).exists({ count: 2 });

      this.set('evidence', [
        proofStepWith({
          before_proof_image: BEFORE_IMAGE,
          after_proof_image: 'https://example.com/after.png',
        }),
      ]);

      await settled();

      assert.dom(SELECTORS.proof).doesNotExist();
    });

    test('a step record leaves out the before and after screen text', async function (assert) {
      this.setProperties({
        proofEvidenceId: 'E1',
        evidence: [
          proofStepWith({
            check: 'hold_kill_site:Guard#1',
            before_proof_image: BEFORE_IMAGE,
            after_proof_image: AFTER_IMAGE,
          }),
        ],
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.eviCode).containsText('hold_kill_site:Guard#1');
      assert.dom(SELECTORS.eviCode).doesNotContainText('before_proof_image');
      assert.dom(SELECTORS.eviCode).doesNotContainText('after_proof_image');
    });
  }
);
