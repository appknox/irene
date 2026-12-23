import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  kicker: '[data-test-offensiveSecurity-findingDetail-kicker]',
  signature: '[data-test-offensiveSecurity-findingDetail-signature]',
  title: '[data-test-offensiveSecurity-findingDetail-title]',
  posture: '[data-test-offensiveSecurity-findingDetail-posture]',
  inferred: '[data-test-offensiveSecurity-findingDetail-inferred]',
  verified: '[data-test-offensiveSecurity-findingDetail-verified]',
  exploitAttached:
    '[data-test-offensiveSecurity-findingDetail-exploitAttached]',
  lede: '[data-test-offensiveSecurity-findingDetail-lede]',
  explanation: '[data-test-offensiveSecurity-findingDetail-explanation]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::Hero
    @finding={{this.finding}}
    @isVerified={{this.isVerified}}
    @isExploitAttached={{this.isExploitAttached}}
    @ledeDescription={{this.ledeDescription}}
    @explanation={{this.explanation}}
  />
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
        const record = this.server.create('offsec-finding', attrs);

        return store.push(store.normalize('offsec-finding', record.toJSON()));
      };

      this.setProperties({
        finding: this.pushFinding({ outcome: 'bypassed' }),
        isVerified: false,
        isExploitAttached: false,
        ledeDescription: '',
      });
    });

    // ─── Heading ───────────────────────────────────────────────────────────────

    test('it renders the signature and the finding name', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.kicker)
        .containsText(t('offensiveSecurity.signature'));
      assert.dom(SELECTORS.signature).hasText(this.finding.signatureId);
      assert.dom(SELECTORS.title).hasText(this.finding.name);
    });

    // ─── Posture pill ──────────────────────────────────────────────────────────

    test.each(
      'the posture pill names the decided posture',
      [
        [{ outcome: 'bypassed' }, 'offensiveSecurity.bypassed'],
        [
          { outcome: 'resisted' },
          'offensiveSecurity.findingDetail.statusResisted',
        ],
        [
          {
            outcome: 'not_attempted',
            triggered: true,
            posture: 'reaction_cut',
          },
          'offensiveSecurity.outcome.reaction_cut',
        ],
        [
          {
            outcome: 'not_attempted',
            triggered: true,
            posture: 'not_enforced',
          },
          'offensiveSecurity.outcome.not_enforced',
        ],
        [
          { outcome: 'not_attempted', triggered: true },
          'offensiveSecurity.outcome.triggered',
        ],
        [
          { outcome: 'not_attempted', triggered: false },
          'offensiveSecurity.notTriggered',
        ],
        [
          { outcome: '', triggered: false },
          'offensiveSecurity.findingDetail.detected',
        ],
      ],
      async function (assert, [attrs, key]) {
        this.set('finding', this.pushFinding(attrs));

        await render(TEMPLATE);

        assert.dom(SELECTORS.posture).exists({ count: 1 });
        assert.dom(SELECTORS.posture).hasText(t(key));
      }
    );

    test('the posture pill shows the raw outcome when no posture applies', async function (assert) {
      this.set(
        'finding',
        this.pushFinding({ outcome: 'error', triggered: false })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.posture).hasText('error');
    });

    test('a hold deduced rather than watched says so', async function (assert) {
      this.set(
        'finding',
        this.pushFinding({ outcome: 'resisted', posture: 'held_inferred' })
      );

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.posture)
        .hasText(t('offensiveSecurity.findingDetail.statusResisted'));

      assert
        .dom(SELECTORS.inferred)
        .hasText(t('offensiveSecurity.findingDetail.inferred'));

      this.set(
        'finding',
        this.pushFinding({ outcome: 'resisted', posture: 'held' })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.inferred).doesNotExist();
    });

    // ─── Flags and lede ────────────────────────────────────────────────────────

    test('it shows the verified and exploit-attached pills and the lede when given', async function (assert) {
      this.setProperties({
        isVerified: true,
        isExploitAttached: true,
        ledeDescription:
          'Defeated at runtime. Build.TAGS returns release-keys.',
      });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.verified)
        .hasText(t('offensiveSecurity.findingDetail.verifiedReproducible'));

      assert
        .dom(SELECTORS.exploitAttached)
        .hasText(t('offensiveSecurity.findingDetail.exploitAttached'));

      assert
        .dom(SELECTORS.lede)
        .hasText('Defeated at runtime. Build.TAGS returns release-keys.');
    });

    test('it hides the verified and exploit-attached pills and the lede when absent', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.verified).doesNotExist();
      assert.dom(SELECTORS.exploitAttached).doesNotExist();
      assert.dom(SELECTORS.lede).doesNotExist();
      assert.dom(SELECTORS.inferred).doesNotExist();
    });

    test('it explains the protection under the lede when told what it does', async function (assert) {
      this.setProperties({
        finding: this.server.create('offsec-finding', { outcome: 'bypassed' }),
        isVerified: false,
        isExploitAttached: false,
        ledeDescription: 'Bypassed by a hardware-breakpoint hold.',
        explanation: 'The protection ends the app itself when a check fails.',
      });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.explanation)
        .hasText('The protection ends the app itself when a check fails.');
    });
  }
);
