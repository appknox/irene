import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

import { OffsecFindingPostureEnum } from 'irene/models/offsec-finding';

const POSTURE = OffsecFindingPostureEnum;

module('Unit | Model | offsec-finding', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.store = this.owner.lookup('service:store');
  });

  // ─── Posture from the API ──────────────────────────────────────────────────

  test.each(
    'each posture the API sends decides the finding state over its outcome',
    [
      [
        POSTURE.BYPASSED,
        'resisted',
        [true, false, false, false, false, false, false],
      ],
      [
        POSTURE.BYPASSED_INFERRED,
        'resisted',
        [true, false, true, false, false, false, false],
      ],
      [
        POSTURE.HELD,
        'bypassed',
        [false, true, false, false, false, false, false],
      ],
      [
        POSTURE.HELD_INFERRED,
        'bypassed',
        [false, true, true, false, false, false, false],
      ],
      [
        POSTURE.REACTION_CUT,
        'not_attempted',
        [false, false, false, true, false, false, false],
      ],
      [
        POSTURE.NOT_ENFORCED,
        'not_attempted',
        [false, false, false, false, true, false, false],
      ],
      [
        POSTURE.ACTIVE_UNTESTED,
        'not_attempted',
        [false, false, false, false, false, true, false],
      ],
    ],
    function (assert, [posture, outcome, expected]) {
      const finding = this.store.createRecord('offsec-finding', {
        posture,
        outcome,
        triggered: false,
      });

      assert.deepEqual(
        [
          finding.isExploited,
          finding.isResisted,
          finding.isInferred,
          finding.isReactionCut,
          finding.isNotEnforced,
          finding.isTriggered,
          finding.isUntriggered,
        ],
        expected
      );
    }
  );

  // ─── Older scans ───────────────────────────────────────────────────────────

  test.each(
    'with no posture, or untested, the outcome and trigger decide as before',
    [
      [undefined, 'bypassed', false, [true, false, false, false]],
      ['', 'resisted', false, [false, true, false, false]],
      [POSTURE.UNTESTED, 'not_attempted', true, [false, false, true, false]],
      [POSTURE.UNTESTED, 'not_attempted', false, [false, false, false, true]],
    ],
    function (assert, [posture, outcome, triggered, expected]) {
      const finding = this.store.createRecord('offsec-finding', {
        posture,
        outcome,
        triggered,
      });

      assert.deepEqual(
        [
          finding.isExploited,
          finding.isResisted,
          finding.isTriggered,
          finding.isUntriggered,
        ],
        expected
      );
      assert.false(finding.isInferred);
      assert.false(finding.isReactionCut);
      assert.false(finding.isNotEnforced);
    }
  );
});
