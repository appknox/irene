import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import { sharesPosture } from 'irene/components/offensive-security/finding-detail/posture-pill';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  pill: '[data-test-findingDetailPosturePillTest-pill]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::PosturePill
    @finding={{this.finding}}
    data-test-findingDetailPosturePillTest-pill
  />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/posture-pill',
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
    });

    // ─── Label ─────────────────────────────────────────────────────────────────

    test.each(
      'the pill names the decided posture',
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
          'offensiveSecurity.outcome.neutralized',
        ],
        [
          { outcome: 'bypassed', posture: 'bypassed_inferred' },
          'offensiveSecurity.outcome.neutralized',
        ],
        [
          { outcome: 'bypassed', posture: 'bypassed' },
          'offensiveSecurity.bypassed',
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
          {
            outcome: 'not_attempted',
            triggered: true,
            posture: 'active_untested',
          },
          'offensiveSecurity.outcome.triggered',
        ],
        [
          { outcome: 'not_attempted', triggered: false },
          'offensiveSecurity.notTriggered',
        ],
        [
          { outcome: 'resisted', posture: 'held_inferred' },
          'offensiveSecurity.findingDetail.statusResisted',
        ],
        [
          { outcome: '', triggered: false },
          'offensiveSecurity.findingDetail.detected',
        ],
      ],
      async function (assert, [attrs, key]) {
        this.set('finding', this.pushFinding(attrs));

        await render(TEMPLATE);

        assert.dom(SELECTORS.pill).exists({ count: 1 });
        assert.dom(SELECTORS.pill).hasText(t(key));
      }
    );

    test('the pill shows the raw outcome when no posture applies', async function (assert) {
      this.set(
        'finding',
        this.pushFinding({ outcome: 'error', triggered: false })
      );

      await render(TEMPLATE);

      assert.dom(SELECTORS.pill).hasText('error');
    });

    // ─── Shared posture ────────────────────────────────────────────────────────

    test('findings share a posture when they would show the same pill', function (assert) {
      const bypassed = this.pushFinding({
        outcome: 'bypassed',
        posture: 'bypassed',
      });

      const alsoBypassed = this.pushFinding({
        outcome: 'bypassed',
        posture: 'bypassed',
      });

      const held = this.pushFinding({ outcome: 'resisted', posture: 'held' });

      const errored = this.pushFinding({ outcome: 'error', triggered: false });

      const timedOut = this.pushFinding({
        outcome: 'timeout',
        triggered: false,
      });

      assert.true(sharesPosture(bypassed, alsoBypassed));
      assert.false(sharesPosture(bypassed, held));
      assert.false(sharesPosture(errored, timedOut));
    });
  }
);
