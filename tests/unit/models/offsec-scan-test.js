import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

import ENUMS from 'irene/enums';

const SCAN_STATUS = ENUMS.OFFSEC_SCAN_STATUS;

module('Unit | Model | offsec-scan', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.store = this.owner.lookup('service:store');
  });

  // ─── displayName ───────────────────────────────────────────────────────────

  test('displayName prefers the friendly app name', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      appName: 'Consumer Banking App',
      packageName: 'com.example.banking',
    });

    assert.strictEqual(scan.displayName, 'Consumer Banking App');
  });

  test('displayName falls back to the package name', function (assert) {
    // The API does not embed app_name yet, so the fallback is the live path.
    const scan = this.store.createRecord('offsec-scan', {
      packageName: 'com.example.banking',
    });

    assert.strictEqual(scan.displayName, 'com.example.banking');
  });

  test('displayName falls back to the scan id when nothing else is set', function (assert) {
    const scan = this.store.createRecord('offsec-scan', { id: '42' });

    assert.strictEqual(scan.displayName, 'scan 42');
  });

  // ─── resilienceClass boundaries ────────────────────────────────────────────

  test('resilienceClass buckets the score at each boundary', function (assert) {
    const cases = [
      { score: 0, expected: 'weak' },
      { score: 39, expected: 'weak' },
      { score: 40, expected: 'medium' },
      { score: 67, expected: 'medium' },
      { score: 79, expected: 'medium' },
      { score: 80, expected: 'strong' },
      { score: 91, expected: 'strong' },
      { score: 94, expected: 'strong' },
      { score: 95, expected: 'very-strong' },
      { score: 100, expected: 'very-strong' },
    ];

    assert.expect(cases.length);

    cases.forEach(({ score, expected }) => {
      const scan = this.store.createRecord('offsec-scan', {
        overallResilience: score,
      });

      assert.strictEqual(
        scan.resilienceClass,
        expected,
        `${score} is ${expected}`
      );
    });
  });

  test('resilienceClass is unknown without a score', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      overallResilience: null,
    });

    assert.strictEqual(scan.resilienceClass, 'unknown');
  });

  test('resilienceClass ignores the API band', function (assert) {
    // The band vocabulary (very_strong) does not match the derived one, so the
    // score must win or the pill's number and word could disagree.
    const scan = this.store.createRecord('offsec-scan', {
      overallResilience: 40,
      resilienceBand: 'very_strong',
    });

    assert.strictEqual(scan.resilienceClass, 'medium');
  });

  // ─── protectionsResisted ───────────────────────────────────────────────────

  test('protectionsResisted is what was assessed but not bypassed', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      protectionsDetected: 10,
      protectionsBypassed: 2,
      findingsAssessed: 6,
      findingsUnassessed: 4,
    });

    assert.strictEqual(scan.protectionsResisted, 4);
  });

  test('protectionsResisted is zero when everything was bypassed', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      protectionsBypassed: 6,
      findingsAssessed: 6,
    });

    assert.strictEqual(scan.protectionsResisted, 0);
  });

  test('protectionsResisted clamps instead of going negative', function (assert) {
    // A half-synced run can report more bypasses than it has assessed findings.
    const scan = this.store.createRecord('offsec-scan', {
      protectionsBypassed: 4,
      findingsAssessed: 1,
    });

    assert.strictEqual(scan.protectionsResisted, 0);
  });

  test('protectionsResisted is zero when the counters are absent', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {});

    assert.strictEqual(scan.protectionsResisted, 0);
  });

  // ─── hasResilience ─────────────────────────────────────────────────────────

  test('hasResilience is true only for a completed scoring run', function (assert) {
    const completed = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.COMPLETED,
      overallResilience: 67,
    });

    const running = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.RUNNING,
      overallResilience: 67,
    });

    const unscored = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.COMPLETED,
      overallResilience: null,
    });

    assert.true(completed.hasResilience);
    assert.false(running.hasResilience);
    assert.false(unscored.hasResilience);
  });

  // ─── Date ──────────────────────────────────────────────────────────────────

  test('scannedOn is when the run started, even after it completes', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      createdAt: new Date('2026-06-18T09:00:00Z'),
      completedAt: new Date('2026-07-02T10:00:00Z'),
    });

    assert.strictEqual(scan.scannedOn.getTime(), scan.createdAt.getTime());
    assert.strictEqual(scan.scannedOnLabel, '18-06-2026');
  });

  test('scannedOn uses createdAt while the run has not completed', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      createdAt: new Date('2026-06-18T09:00:00Z'),
      completedAt: null,
    });

    assert.strictEqual(scan.scannedOn.getTime(), scan.createdAt.getTime());
    assert.strictEqual(scan.scannedOnLabel, '18-06-2026');
  });

  test('scannedOnLabel is a dash with no dates at all', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      createdAt: null,
      completedAt: null,
    });

    assert.strictEqual(scan.scannedOnLabel, '-');
  });

  // ─── findingList ───────────────────────────────────────────────────────────

  test('findingList keeps detected protections and drops undetected noise', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      findings: [
        { id: 1, outcome: 'bypassed', detected: true, name: 'Exploited' },
        // Detected but never triggered — belongs in the list with its unassessed badge.
        {
          id: 2,
          outcome: 'not_attempted',
          detected: true,
          name: 'Untriggered',
        },
        { id: 3, outcome: 'resisted', detected: true, name: 'Resisted' },
        // Neither detected nor attempted — dropped as noise.
        { id: 4, outcome: 'not_attempted', detected: false, name: 'Noise' },
        { id: 5, outcome: 'unassessed', detected: false, name: 'Noise 2' },
      ],
    });

    assert.deepEqual(
      scan.findingList.map((f) => f.id),
      [1, 2, 3]
    );
  });

  test('findingList keeps undetected findings the API placed in a decided posture', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      findings: [
        {
          id: 1,
          outcome: 'not_attempted',
          detected: false,
          posture: 'not_enforced',
          name: 'Not enforced',
        },
        {
          id: 2,
          outcome: 'unassessed',
          detected: false,
          posture: 'held_inferred',
          name: 'Held inferred',
        },
        // Untested is not a decided posture, so the outcome rule still applies.
        {
          id: 3,
          outcome: 'not_attempted',
          detected: false,
          posture: 'untested',
          name: 'Untested',
        },
        {
          id: 4,
          outcome: '',
          detected: false,
          posture: 'held',
          name: 'No outcome',
        },
      ],
    });

    assert.deepEqual(
      scan.findingList.map((f) => f.id),
      [1, 2]
    );
  });

  // ─── displayErrorMessage ──────────────────────────────────────────────────

  test('displayErrorMessage returns statusReason', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      statusReason: 'Device connection timeout',
    });

    assert.strictEqual(scan.displayErrorMessage, 'Device connection timeout');
  });

  test('displayErrorMessage returns null when statusReason is empty', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      statusReason: '',
    });

    assert.strictEqual(scan.displayErrorMessage, null);
  });

  // ─── riskClass ─────────────────────────────────────────────────────────────

  test('riskClass returns lowercase rating when valid', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.COMPLETED,
      riskRating: 'HIGH',
    });

    assert.strictEqual(scan.riskClass, 'high');
  });

  test('riskClass returns not_assessed for completed scan with empty riskRating', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.COMPLETED,
      riskRating: '',
    });

    assert.strictEqual(scan.riskClass, 'not_assessed');
  });

  test('riskClass returns not_assessed for failed scan with empty riskRating', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.FAILED,
      riskRating: '',
    });

    assert.strictEqual(scan.riskClass, 'not_assessed');
  });

  test('riskClass returns unknown for running scan with empty riskRating', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.RUNNING,
      riskRating: '',
    });

    assert.strictEqual(scan.riskClass, 'unknown');
  });

  test('riskClass returns rating for failed scan when riskRating is provided', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      status: SCAN_STATUS.FAILED,
      riskRating: 'LOW',
    });

    assert.strictEqual(scan.riskClass, 'low');
  });

  // ─── pentestGoals & hasPentestResult ──────────────────────────────────────

  test('hasPentestResult is false when no pentest data exists', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {});

    assert.false(scan.hasPentestResult);
    assert.deepEqual(scan.pentestGoals, []);
  });

  test('pentestGoals normalizes a single pentestResult dict into an array', function (assert) {
    const goalData = {
      goal_id: 'find-secrets',
      goal_name: 'Find every secret this app holds or hands out',
      package: 'owasp.mstg.uncrackable2',
      status: 'budget_exhausted',
      findings: [{ pattern: 'credential_assignment', value: 'secret123' }],
    };

    const scan = this.store.createRecord('offsec-scan', {
      pentestResult: goalData,
    });

    assert.true(scan.hasPentestResult);
    assert.strictEqual(scan.pentestGoals.length, 1);
    assert.strictEqual(scan.pentestGoals[0].goal_id, 'find-secrets');
  });

  test('pentestGoals normalizes an array of goals from pentestResults', function (assert) {
    const goalsData = [
      {
        goal_id: 'goal-1',
        goal_name: 'Goal One',
      },
      {
        goal_id: 'goal-2',
        goal_name: 'Goal Two',
      },
    ];

    const scan = this.store.createRecord('offsec-scan', {
      pentestResults: goalsData,
    });

    assert.true(scan.hasPentestResult);
    assert.strictEqual(scan.pentestGoals.length, 2);
    assert.strictEqual(scan.pentestGoals[0].goal_id, 'goal-1');
    assert.strictEqual(scan.pentestGoals[1].goal_id, 'goal-2');
  });

  test('pentestGoals reads pentestGoalResults ahead of an empty pentestResults', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      pentestResults: [],
      pentestGoalResults: [
        { goal_id: 'login-bypass', goal_name: 'Login bypass' },
        { goal_id: 'find-secrets', goal_name: 'Find secrets' },
      ],
    });

    assert.true(scan.hasPentestResult);

    assert.deepEqual(
      scan.pentestGoals.map((goal) => goal.goal_id),
      ['login-bypass', 'find-secrets']
    );
  });

  test('pentestGoals falls back to pentestResults when pentestGoalResults is empty', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      pentestGoalResults: [],
      pentestResults: [{ goal_id: 'legacy-goal', goal_name: 'Legacy goal' }],
    });

    assert.strictEqual(scan.pentestGoals.length, 1);
    assert.strictEqual(scan.pentestGoals[0].goal_id, 'legacy-goal');
  });

  test('isLoadedTerminal only holds for a finished scan whose detail is loaded', function (assert) {
    const { COMPLETED, RUNNING } = ENUMS.OFFSEC_SCAN_STATUS;

    const detailed = this.store.createRecord('offsec-scan', {
      status: COMPLETED,
      findings: [],
    });

    const listOnly = this.store.createRecord('offsec-scan', {
      status: COMPLETED,
    });

    const running = this.store.createRecord('offsec-scan', {
      status: RUNNING,
      findings: [],
    });

    assert.true(detailed.isLoadedTerminal);
    assert.false(
      listOnly.isLoadedTerminal,
      'a list payload carries no findings'
    );
    assert.false(running.isLoadedTerminal, 'a live scan is always refetched');
  });

  // ─── Assessment type ───────────────────────────────────────────────────────

  test.each(
    'assessment type getters read the type from either attribute',
    [
      [{ assessmentType: 'comprehensive' }, true, false, false],
      [{ assessment_type: 'Comprehensive' }, true, false, false],
      [{ assessmentType: 'resilience' }, false, true, true],
      [{ assessment_type: 'Resilience_Only' }, false, true, true],
    ],
    function (assert, [attrs, comprehensive, resilienceOnly, explicit]) {
      const scan = this.store.createRecord('offsec-scan', attrs);

      assert.strictEqual(scan.isComprehensive, comprehensive);
      assert.strictEqual(scan.isResilienceOnly, resilienceOnly);
      assert.strictEqual(scan.isExplicitlyResilienceOnly, explicit);
    }
  );

  test('without a stated type, goals decide: none means resilience only, but not explicitly', function (assert) {
    const scan = this.store.createRecord('offsec-scan', { id: '1' });

    assert.false(scan.isComprehensive);
    assert.true(scan.isResilienceOnly);
    assert.false(
      scan.isExplicitlyResilienceOnly,
      'it never guesses from missing data'
    );
  });

  test('without a stated type, a scan with pentest goals is comprehensive', function (assert) {
    const scan = this.store.createRecord('offsec-scan', {
      id: '1',
      pentestGoalResults: [{ goal_id: 'g1', goal_name: 'Goal' }],
    });

    assert.true(scan.hasPentestResult);
    assert.true(scan.isComprehensive);
    assert.false(scan.isResilienceOnly);
    assert.false(scan.isExplicitlyResilienceOnly);
  });

  // ─── summaryObject ─────────────────────────────────────────────────────────

  test.each(
    'summaryObject reads the summary as an object whatever shape it arrives in',
    [
      [{ verdict: 'resisted' }, { verdict: 'resisted' }],
      ['{"verdict":"bypassed"}', { verdict: 'bypassed' }],
      ['not json', {}],
      ['null', {}],
      [null, {}],
      [undefined, {}],
    ],
    function (assert, [summary, expected]) {
      const scan = this.store.createRecord('offsec-scan', { summary });

      assert.deepEqual(scan.summaryObject, expected);
    }
  );
});
