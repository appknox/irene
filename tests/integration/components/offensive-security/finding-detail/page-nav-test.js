import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const PAGER = '[data-test-offensiveSecurity-findingDetail-pageNav-pager]';

const SELECTORS = {
  nav: '[data-test-offensiveSecurity-findingDetail-pageNav]',
  posture: '[data-test-offensiveSecurity-findingDetail-pageNav-posture]',
  pager: PAGER,
  pagerLabel: `${PAGER} [data-test-offensiveSecurity-goalView-pager-label]`,
  prev: `${PAGER} [data-test-offensiveSecurity-goalView-pager-prev]`,
  next: `${PAGER} [data-test-offensiveSecurity-goalView-pager-next]`,
};

const pagerOf = (current, total) =>
  t('offensiveSecurity.goalView.pagerOf', { current, total });

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::PageNav
    @lead={{this.lead}}
    @position={{this.position}}
    @total={{this.total}}
    @onPrevious={{this.onPrevious}}
    @onNext={{this.onNext}}
  />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/page-nav',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');
      const record = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        posture: 'bypassed',
      });

      this.setProperties({
        lead: store.push(store.normalize('offsec-finding', record.toJSON())),
        position: 1,
        total: 1,
        calls: [],
      });

      this.set('onPrevious', () => this.calls.push('previous'));
      this.set('onNext', () => this.calls.push('next'));
    });

    // ─── Posture ───────────────────────────────────────────────────────────────

    test('it shows the lead finding posture', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.nav).exists();
      assert.dom(SELECTORS.posture).hasText(t('offensiveSecurity.bypassed'));
    });

    test('it shows no posture without a lead finding', async function (assert) {
      this.set('lead', undefined);

      await render(TEMPLATE);

      assert.dom(SELECTORS.posture).doesNotExist();
    });

    // ─── Pager ─────────────────────────────────────────────────────────────────

    test('a single page shows no pager', async function (assert) {
      await render(TEMPLATE);

      assert.dom(SELECTORS.pager).doesNotExist();
    });

    test('several pages show the pager and its buttons call back', async function (assert) {
      this.setProperties({ position: 2, total: 3 });

      await render(TEMPLATE);

      assert.dom(SELECTORS.pagerLabel).hasText(pagerOf(2, 3));

      assert
        .dom(SELECTORS.prev)
        .hasAria('label', t('offensiveSecurity.previousFinding'));

      assert
        .dom(SELECTORS.next)
        .hasAria('label', t('offensiveSecurity.nextFinding'));

      assert.deepEqual(this.calls, []);

      await click(SELECTORS.next);

      assert.deepEqual(this.calls, ['next']);

      await click(SELECTORS.prev);

      assert.deepEqual(this.calls, ['next', 'previous']);
    });
  }
);
