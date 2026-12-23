import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  segment: '[data-test-offensiveSecurity-outcomeGroupBarSegment]',
  segmentOf: (key) =>
    `[data-test-offensiveSecurity-outcomeGroupBarSegment="${key}"]`,
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`<OffensiveSecurity::ScanResults::SummaryCard::OutcomeGroup::BarSegment
  @key='bypassed'
  @tone='bad'
  @count={{this.count}}
/>`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/scan-results/summary-card/outcome-group/bar-segment',
  function (hooks) {
    setupRenderingTest(hooks);

    test.each(
      'a segment is drawn only when its count is above zero',
      [
        [3, true],
        [1, true],
        [0, false],
      ],
      async function (assert, [count, drawn]) {
        this.set('count', count);

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.segmentOf('bypassed'))
          [drawn ? 'exists' : 'doesNotExist']();
        assert.dom(SELECTORS.segment).exists({ count: drawn ? 1 : 0 });
      }
    );
  }
);
