import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupIntl } from 'ember-intl/test-support';

import {
  offsecGoalStatusClass,
  offsecGoalStatusLabel,
} from 'irene/utils/offsec-goal-status';

module('Unit | Utility | offsec-goal-status', function (hooks) {
  setupTest(hooks);
  setupIntl(hooks, 'en');

  test.each(
    'it maps the agent status to a display tone',
    {
      budget: ['budget_exhausted', 'budget-exhausted'],
      completed: ['completed', 'completed'],
      success: ['SUCCESS', 'completed'],
      achieved: ['achieved', 'completed'],
      failed: ['failed', 'failed'],
      error: ['error', 'failed'],
      inProgress: ['in_progress', 'in-progress'],
      running: ['running', 'in-progress'],
      unknown: ['something_else', 'neutral'],
      missing: [undefined, 'neutral'],
    },
    function (assert, [status, tone]) {
      assert.strictEqual(offsecGoalStatusClass(status), tone);
    }
  );

  test.each(
    'it labels the status in the user language',
    {
      budget: [
        'budget_exhausted',
        'offensiveSecurity.goalStatusBudgetExhausted',
      ],
      completed: ['completed', 'offensiveSecurity.status.completed'],
      failed: ['failed', 'offensiveSecurity.status.failed'],
      running: ['in_progress', 'offensiveSecurity.status.running'],
      missing: [undefined, 'offensiveSecurity.goalStatusFinished'],
    },
    function (assert, [status, key]) {
      const intl = this.owner.lookup('service:intl');

      assert.strictEqual(offsecGoalStatusLabel(intl, status), intl.t(key));
    }
  );

  test('an unknown status is shown as readable words', function (assert) {
    const intl = this.owner.lookup('service:intl');

    assert.strictEqual(
      offsecGoalStatusLabel(intl, 'waiting_for_agent'),
      'Waiting For Agent'
    );
  });
});
