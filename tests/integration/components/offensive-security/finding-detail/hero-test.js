import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, findAll, render, waitUntil } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  signature: '[data-test-offensiveSecurity-findingDetail-signature]',
  lede: '[data-test-offensiveSecurity-findingDetail-lede]',
  checks: '[data-test-offensiveSecurity-findingDetail-checks]',
  check: '[data-test-offensiveSecurity-findingDetail-heroFinding]',
  checkName: '[data-test-offensiveSecurity-findingDetail-checkName]',
  checkPosture: '[data-test-offensiveSecurity-findingDetail-checkPosture]',
  explanation: '[data-test-offensiveSecurity-findingDetail-explanation]',
  checksBack: '[data-test-offensiveSecurity-findingDetail-checksBack]',
  checksForward: '[data-test-offensiveSecurity-findingDetail-checksForward]',
};

const BYPASS_LEDE =
  'Bypassed by a protection function disabled; the app went on past this check.';

const withPresentation = (presentation) => ({ detail: { presentation } });

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::Hero @findings={{this.findings}} />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/hero',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.pushFinding = (attrs) => {
        const record = this.server.create('offsec-finding', {
          rationale: '',
          ...attrs,
        });

        return store.push(store.normalize('offsec-finding', record.toJSON()));
      };

      this.showFindings = (...attrsList) => {
        this.set('findings', attrsList.map(this.pushFinding));
      };

      this.showFindings({ outcome: 'bypassed' });
    });

    // ─── Cards ─────────────────────────────────────────────────────────────────

    test('it shows each check as its own card with its signature', async function (assert) {
      this.showFindings(
        { signature_id: 'ios-jailbreak-block', outcome: 'bypassed' },
        { signature_id: 'ios-jailbreak-probe', outcome: 'bypassed' }
      );

      await render(TEMPLATE);

      const checks = findAll(`${SELECTORS.checks} ${SELECTORS.check}`);

      assert.strictEqual(checks.length, 2);
      assert.dom(SELECTORS.signature, checks[0]).hasText('ios-jailbreak-block');
      assert.dom(SELECTORS.signature, checks[1]).hasText('ios-jailbreak-probe');
    });

    // ─── Posture ───────────────────────────────────────────────────────────────

    test('only a check whose posture differs from the first shows a pill', async function (assert) {
      this.showFindings(
        { outcome: 'bypassed', posture: 'bypassed' },
        { outcome: 'resisted', posture: 'held' }
      );

      await render(TEMPLATE);

      const checks = findAll(SELECTORS.check);

      assert.dom(SELECTORS.checkPosture).exists({ count: 1 });
      assert.dom(SELECTORS.checkPosture, checks[0]).doesNotExist();

      assert
        .dom(SELECTORS.checkPosture, checks[1])
        .hasText(t('offensiveSecurity.findingDetail.statusResisted'));
    });

    // ─── Lede ──────────────────────────────────────────────────────────────────

    test('it shows the presentation summary as the lede over the rationale', async function (assert) {
      this.showFindings({
        rationale: 'Rationale text.',
        ...withPresentation({ summary: BYPASS_LEDE }),
      });

      await render(TEMPLATE);

      assert.dom(SELECTORS.lede).hasText(BYPASS_LEDE);
    });

    test('it falls back to the rationale for the lede', async function (assert) {
      this.showFindings({ rationale: 'Rationale text.' });

      await render(TEMPLATE);

      assert.dom(SELECTORS.lede).hasText('Rationale text.');
    });

    test('it hides the lede and the explanation when the finding has neither', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.lede).doesNotExist();
      assert.dom(SELECTORS.explanation).doesNotExist();
    });

    test('each check shows its own lede in its card and the header shows none', async function (assert) {
      this.showFindings(withPresentation({ summary: BYPASS_LEDE }), {
        rationale: 'Reads build tags to spot a rooted build.',
      });

      await render(TEMPLATE);

      const checks = findAll(SELECTORS.check);

      assert.dom(SELECTORS.lede).exists({ count: 2 });
      assert.dom(SELECTORS.lede, checks[0]).hasText(BYPASS_LEDE);

      assert
        .dom(SELECTORS.lede, checks[1])
        .hasText('Reads build tags to spot a rooted build.');
    });

    // ─── Checks ────────────────────────────────────────────────────────────────

    test('it lists every finding of the protection as a check, in order, with what it does', async function (assert) {
      this.showFindings(
        {
          name: 'jailbreak block reaction',
          ...withPresentation({
            explanation:
              'When the app decides the device is jailbroken, it shows a screen that stops the user.',
          }),
        },
        {
          name: 'jailbreak file/path detection (15 checks)',
          ...withPresentation({
            explanation:
              'The app looks for signs of a jailbroken device, such as the files and tools a jailbreak installs.',
          }),
        }
      );

      await render(TEMPLATE);

      const checks = findAll(SELECTORS.check);

      assert.strictEqual(checks.length, 2);

      assert
        .dom(SELECTORS.checkName, checks[0])
        .hasText('jailbreak block reaction');

      assert
        .dom(SELECTORS.explanation, checks[0])
        .hasText(
          'When the app decides the device is jailbroken, it shows a screen that stops the user.'
        );

      assert
        .dom(SELECTORS.checkName, checks[1])
        .hasText('jailbreak file/path detection (15 checks)');

      assert
        .dom(SELECTORS.explanation, checks[1])
        .hasText(
          'The app looks for signs of a jailbroken device, such as the files and tools a jailbreak installs.'
        );
    });

    // ─── Scrolling ─────────────────────────────────────────────────────────────

    test('a lone check fills the row and shows no scroll arrows', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.check).exists({ count: 1 });
      assert.dom(SELECTORS.checksBack).doesNotExist();
      assert.dom(SELECTORS.checksForward).doesNotExist();
    });

    test('more checks than fit show an arrow toward the hidden ones', async function (assert) {
      this.showFindings(
        { name: 'Build tags and system properties' },
        { name: 'Native libc path/exec probes' },
        { name: '/proc scanning' }
      );

      await render(TEMPLATE);

      await waitUntil(() => findAll(SELECTORS.checksForward).length > 0);

      assert.dom(SELECTORS.check).exists({ count: 3 });
      assert.dom(SELECTORS.checksBack).doesNotExist();
      assert.dom(SELECTORS.checksForward).hasAria('label', t('next'));

      await click(SELECTORS.checksForward);
      await waitUntil(() => findAll(SELECTORS.checksBack).length > 0);

      assert.dom(SELECTORS.checksBack).hasAria('label', t('previous'));
    });
  }
);
