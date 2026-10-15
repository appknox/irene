import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

const SELECTORS = {
  pager: '[data-test-offensiveSecurity-goalView-pager]',
  label: '[data-test-offensiveSecurity-goalView-pager-label]',
  prev: '[data-test-offensiveSecurity-goalView-pager-prev]',
  next: '[data-test-offensiveSecurity-goalView-pager-next]',
};

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::GoalVerdictView::Pager
  @current={{this.current}}
  @total={{this.total}}
  @previousLabel={{this.previousLabel}}
  @nextLabel={{this.nextLabel}}
  @singleLabel={{this.singleLabel}}
  @alwaysShow={{this.alwaysShow}}
  @onPrevious={{this.onPrevious}}
  @onNext={{this.onNext}}
/>`;

module(
  'Integration | Component | offensive-security/scan-results/goal-verdict-view/pager',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.setProperties({
        current: 2,
        total: 3,
        previousLabel: 'Previous path',
        nextLabel: 'Next path',
        singleLabel: 'Only path',
        alwaysShow: false,
        calls: [],
        onPrevious: () => this.calls.push('previous'),
        onNext: () => this.calls.push('next'),
      });
    });

    test('it shows the position and labelled buttons that call back', async function (assert) {
      await render(TEMPLATE);

      assert
        .dom(SELECTORS.label)
        .hasText(
          t('offensiveSecurity.goalView.pagerOf', { current: 2, total: 3 })
        );
      assert.dom(SELECTORS.prev).hasAttribute('aria-label', 'Previous path');
      assert.dom(SELECTORS.next).hasAttribute('aria-label', 'Next path');
      assert.dom(SELECTORS.prev).isNotDisabled();
      assert.dom(SELECTORS.next).isNotDisabled();
      assert.deepEqual(this.calls, []);

      await click(SELECTORS.prev);
      await click(SELECTORS.next);

      assert.deepEqual(this.calls, ['previous', 'next']);
    });

    test('on the first page previous is disabled and does nothing', async function (assert) {
      this.set('current', 1);

      await render(TEMPLATE);

      // click() refuses disabled buttons, so the disabled state is the guard
      assert.dom(SELECTORS.prev).isDisabled();
      assert.dom(SELECTORS.next).isNotDisabled();
      assert.deepEqual(this.calls, []);
    });

    test('on the last page next is disabled and does nothing', async function (assert) {
      this.set('current', 3);

      await render(TEMPLATE);

      // click() refuses disabled buttons, so the disabled state is the guard
      assert.dom(SELECTORS.next).isDisabled();
      assert.dom(SELECTORS.prev).isNotDisabled();
      assert.deepEqual(this.calls, []);
    });

    test('with one page it shows only the single label', async function (assert) {
      this.setProperties({ current: 1, total: 1 });

      await render(TEMPLATE);

      assert.dom(SELECTORS.pager).doesNotExist();
      assert.dom(this.element).containsText('Only path');
    });

    test('with one page and alwaysShow it shows 1 of 1 with both buttons off', async function (assert) {
      this.setProperties({ current: 1, total: 1, alwaysShow: true });

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.label)
        .hasText(
          t('offensiveSecurity.goalView.pagerOf', { current: 1, total: 1 })
        );
      assert.dom(SELECTORS.prev).isDisabled();
      assert.dom(SELECTORS.next).isDisabled();
      assert.dom(this.element).doesNotContainText('Only path');
    });

    test('with no pages it renders nothing, even with alwaysShow', async function (assert) {
      this.setProperties({ current: 0, total: 0, alwaysShow: true });

      await render(TEMPLATE);

      assert.dom(SELECTORS.pager).doesNotExist();
      assert.dom(this.element).doesNotContainText('Only path');
    });
  }
);
