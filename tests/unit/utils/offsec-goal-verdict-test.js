import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupIntl } from 'ember-intl/test-support';

import {
  goalDescriptionText,
  goalPathName,
  goalTechniqueMetrics,
  humanize,
  isFalsePositive,
  keptFindings,
  normalizeGoalVerdict,
  parseGoalDetail,
  readableAgentText,
  resolveGoalView,
  secretText,
  techniqueTone,
  techniqueVerdict,
  verbName,
} from 'irene/utils/offsec-goal-verdict';

const PLAN = {
  number: 1,
  status: 'succeeded',
  hypothesis: 'Hooking native strncmp bypasses the check.',
  steps: ['frida_attach', 'hook_native'],
  reasoning: 'libfoo.so compares strings.',
  expected: 'App runs without exit.',
  reason: 'Hook succeeded.',
  observations: [7],
};

const SPENT_PLAN = {
  number: 2,
  status: 'spent',
  hypothesis: 'Launching shows a UI.',
  steps: ['app_launch'],
  reasoning: 'MainActivity is exported.',
  expected: 'Interactive elements.',
  reason: 'The hypothesis did not hold.',
};

const ABANDONED_PLAN = { ...SPENT_PLAN, number: 3, status: 'abandoned' };

const FINDING = {
  pattern: 'credential_assignment',
  kind: 'credential',
  where: 'inspect_strings',
  quote: '; password:',
  severity_because: ['it ships in the APK', 'no root needed'],
  exploitability: 'unproven',
  exploitability_because: 'no check has run',
};

function goal(overrides = {}) {
  return {
    goal_id: 'find-data',
    goal_name: 'Find data',
    status: 'completed',
    reason: 'root check defeated',
    plans: [],
    findings: [],
    observations: [],
    ...overrides,
  };
}

const resolve = (context, goalResult) =>
  resolveGoalView(goalResult, context.intl);

module('Unit | Utility | offsec-goal-verdict', function (hooks) {
  setupTest(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(function () {
    this.intl = this.owner.lookup('service:intl');
  });

  test('the API verdict and the login goal are left alone', function (assert) {
    const withVerdict = goal({ verdict: 'held' });

    assert.strictEqual(resolve(this, withVerdict), withVerdict);

    const login = goal({ goal_id: 'login' });

    assert.strictEqual(resolve(this, login), login);
  });

  test('a succeeded plan becomes an exploited technique with a path to it', function (assert) {
    const resolved = resolve(
      this,
      goal({
        plans: [PLAN],
        observations: [{ id: 7, verb: 'frida_attach', note: 'attached' }],
      })
    );

    assert.strictEqual(resolved.verdict, 'exploited');
    assert.strictEqual(resolved.paths.length, 1);
    assert.strictEqual(resolved.paths[0].type, 'chain');
    assert.strictEqual(resolved.paths[0].steps[0].label, 'plan-1');
    assert.strictEqual(resolved.paths[0].outcome, 'App runs without exit.');

    const [technique] = resolved.techniques;

    assert.strictEqual(technique.id, 'plan-1');
    assert.strictEqual(technique.status, 'exploited');
    assert.strictEqual(technique.category, 'Frida attach');
    assert.deepEqual(technique.repro, ['Frida attach', 'Hook native']);
    assert.strictEqual(technique.evidence, 'frida_attach: attached');
  });

  test('the same plan on an unfinished goal is only partly exploited', function (assert) {
    const resolved = resolve(
      this,
      goal({ status: 'budget_exhausted', plans: [PLAN] })
    );

    assert.strictEqual(resolved.verdict, 'partial');
  });

  test('findings with no proven exploit read as a weakness', function (assert) {
    const resolved = resolve(this, goal({ findings: [FINDING] }));

    assert.strictEqual(resolved.verdict, 'weakness');

    const [technique] = resolved.techniques;

    assert.strictEqual(technique.status, 'confirmed');
    assert.strictEqual(technique.category, 'Credential');
    assert.strictEqual(technique.name, 'Credential assignment');
    assert.strictEqual(technique.flaw, 'it ships in the APK');
    assert.strictEqual(technique.tried, 'no root needed');
    assert.strictEqual(technique.location, 'inspect_strings');
    assert.strictEqual(technique.evidence, '; password:');
  });

  test('demonstrated findings are exploited, grouped into one path per file, with each secret quoted alongside its reasons', function (assert) {
    const demonstrated = {
      ...FINDING,
      exploitability: 'demonstrated',
      exploitability_because: 'the running app was made to hand it over',
      verb: 'read_file',
      where: 'read_file files/data.json',
      value: 'SuperSecretValue1234',
      redacted: 'Supe************1234',
      quote: '"key": "SuperSecretValue1234"',
    };

    const resolved = resolve(
      this,
      goal({
        status: 'budget_exhausted',
        findings: [
          demonstrated,
          { ...demonstrated, pattern: 'other' },
          { ...demonstrated, where: 'read_file shared_prefs/p.xml' },
        ],
      })
    );

    assert.strictEqual(resolved.verdict, 'partial');
    assert.strictEqual(resolved.paths.length, 2, 'one path per file');
    assert.strictEqual(resolved.paths[0].steps.length, 2);
    assert.strictEqual(
      resolved.paths[0].outcome,
      '2 secrets recovered from files/data.json'
    );
    assert.strictEqual(
      resolved.paths[1].outcome,
      'Secret recovered from shared_prefs/p.xml'
    );

    const [technique] = resolved.techniques;

    assert.strictEqual(technique.status, 'exploited');
    assert.strictEqual(
      resolved.paths[0].steps[0].text,
      'Credential assignment — "key": "SuperSecretValue1234"'
    );
    assert.strictEqual(technique.evidence, '"key": "SuperSecretValue1234"');
    assert.deepEqual(technique.credentials, [
      {
        quote: '"key": "SuperSecretValue1234"',
        exploitability_because: 'The running app was made to hand it over.',
        severity_because: ['It ships in the APK.', 'No root needed.'],
      },
    ]);
    assert.strictEqual(
      technique.description,
      'It ships in the APK. The running app was made to hand it over.'
    );
    assert.deepEqual(technique.repro, [
      'Ran read_file against files/data.json.',
      'The running app was made to hand it over.',
    ]);
  });

  test('techniques the API sent get the credentials of the findings their evidence shows', function (assert) {
    const finding = {
      ...FINDING,
      redacted: '0758****d8db',
      quote: '> Authorization: 0758abcdd8db',
      exploitability_because: 'it was sent over the network',
    };

    const resolved = resolve(
      this,
      goal({
        verdict: 'exploited',
        findings: [finding, { ...finding, redacted: '********' }],
        techniques: [
          {
            id: 't-1',
            category: 'credential-runtime',
            name: 'high entropy assignment',
            flaw: 'a credential exposed at runtime',
            status: 'exploited',
            evidence: '0758****d8db — network_sent com.example',
          },
        ],
      })
    );

    assert.deepEqual(resolved.techniques[0].credentials, [
      {
        quote: '> Authorization: 0758abcdd8db',
        exploitability_because: 'It was sent over the network.',
        severity_because: ['It ships in the APK.', 'No root needed.'],
      },
    ]);
  });

  test('a technique the API sent is matched to the finding its id names, even when its redaction is all stars', function (assert) {
    const resolved = resolve(
      this,
      goal({
        verdict: 'exploited',
        findings: [
          { ...FINDING, pattern: 'google_api_key', quote: 'MAPS = AIza' },
          { ...FINDING, redacted: '*******', quote: 'ACCOUNTTOKEN = bca' },
        ],
        techniques: [
          {
            id: 'credential_assignment-2',
            category: 'credential-runtime',
            name: 'credential assignment',
            flaw: 'a credential exposed at runtime',
            status: 'exploited',
            evidence: '******* — shell dumpsys package',
          },
        ],
      })
    );

    assert.strictEqual(
      resolved.techniques[0].credentials[0].quote,
      'ACCOUNTTOKEN = bca'
    );
  });

  test('a goal with a verdict but no techniques builds them, and its paths, from its findings', function (assert) {
    const resolved = resolve(
      this,
      goal({
        verdict: 'exploited',
        detail: 'Ruled out: the deep link needs a session.',
        findings: [
          {
            ...FINDING,
            exploitability: 'demonstrated',
            where: 'read_file shared_prefs/p.xml',
          },
        ],
      })
    );

    assert.strictEqual(resolved.verdict, 'exploited');
    assert.strictEqual(resolved.techniques[0].status, 'exploited');
    assert.strictEqual(
      resolved.paths[0].outcome,
      'Secret recovered from shared_prefs/p.xml'
    );
  });

  test('a credential shows its quote when the value is in it, and the value when it is not', function (assert) {
    const inQuote = {
      ...FINDING,
      value: '1dbc1c23',
      quote: '> Authorization: 1dbc1c23',
    };

    const garbled = {
      ...FINDING,
      value: 'eyJhbGciOiJFUzI1NiJ9.e30.sig',
      quote: 'X$versionY$archiverT$top authToken fheVjfxB …',
    };

    const { techniques } = resolve(
      this,
      goal({ findings: [inQuote, garbled] })
    );

    assert.strictEqual(
      techniques[0].credentials[0].quote,
      '> Authorization: 1dbc1c23'
    );
    assert.strictEqual(
      techniques[1].credentials[0].quote,
      'eyJhbGciOiJFUzI1NiJ9.e30.sig'
    );
  });

  test('with nothing found, a finished goal is held and an unfinished one untested', function (assert) {
    assert.strictEqual(
      resolve(this, goal({ plans: [SPENT_PLAN] })).verdict,
      'held'
    );

    assert.strictEqual(
      resolve(this, goal({ status: 'budget_exhausted' })).verdict,
      'untested'
    );
  });

  test('plans that did not succeed become safe or untested techniques', function (assert) {
    const { techniques } = resolve(
      this,
      goal({ plans: [SPENT_PLAN, ABANDONED_PLAN] })
    );

    assert.deepEqual(
      techniques.map((t) => t.status),
      ['safe', 'not_tested']
    );
    assert.strictEqual(
      techniques[0].safe_result,
      'The hypothesis did not hold.'
    );
  });

  test('technique metrics and tones', function (assert) {
    const metrics = goalTechniqueMetrics([
      { status: 'exploited' },
      { status: 'confirmed' },
      { status: 'safe' },
      { status: 'not_tested' },
    ]);

    assert.deepEqual(metrics, {
      exploited: 1,
      tested: 3,
      testedUnexploited: 2,
      safe: 1,
      notTested: 1,
      total: 4,
    });

    assert.strictEqual(
      techniqueTone('confirmed'),
      'partial',
      'a confirmed weakness is amber on a technique'
    );
  });

  test('agent prose drops the observation ids it cites', function (assert) {
    assert.strictEqual(
      readableAgentText('1 finding: basic auth (inspect_strings, obs:8).'),
      '1 finding: basic auth (Inspect strings).'
    );

    assert.strictEqual(
      readableAgentText('A public key (obs:51) — not a secret; see (obs #29).'),
      'A public key — not a secret; see.'
    );
  });

  test('a path is named by its steps, each repeated step once', function (assert) {
    const path = {
      type: 'chain',
      number: 4,
      outcome: 'Nothing returned',
      steps: [
        { verb: 'read_defaults', text: 'target=app' },
        { verb: 'read_defaults', text: 'target=app, uri=x' },
        { verb: 'list_files', text: '' },
      ],
    };

    assert.strictEqual(goalPathName(path), 'Read defaults → List files');

    assert.strictEqual(
      goalPathName({ ...path, steps: [] }),
      'Nothing returned',
      'a path without steps falls back to its outcome'
    );
  });

  test('an agent technique keeps its findings and full hypotheses, dropping bare hypothesis ids', function (assert) {
    const finding = { id: 'F1', kind: 'credential', pattern: 'api_key' };
    const hypothesis = { id: 'H1', text: 'The key works.', status: 'refuted' };

    const resolved = resolve(this, {
      goal_id: 'find-secrets',
      goal_name: 'Find secrets',
      verdict: 'weakness',
      findings: [finding],
      techniques: [
        {
          id: 'T1',
          name: 'Static sweep',
          category: 'hardcoded-secret',
          status: 'worked',
          how: 'swept the bundle strings',
          findings: [finding],
          hypotheses: [hypothesis, 'H2'],
        },
      ],
    });

    const [technique] = resolved.techniques;

    assert.strictEqual(technique.status, 'confirmed');
    assert.deepEqual(technique.findings, [finding]);
    assert.deepEqual(technique.hypotheses, [hypothesis]);
    assert.deepEqual(technique.repro, ['Swept the bundle strings.']);
    assert.strictEqual(
      technique.credentials,
      undefined,
      'its findings are listed instead of matched credentials'
    );
  });

  test('a technique the agent left as "..." reads as having no text', function (assert) {
    const resolved = resolve(this, {
      goal_id: 'exposed-data',
      goal_name: 'Exposed data',
      verdict: 'exploited',
      techniques: [
        {
          id: 'T1',
          name: 'Enumerate cross-app doors',
          category: 'os-surface',
          status: 'worked',
          how: '...',
          impact: '...',
          fix: '…',
          why_failed: '...',
        },
      ],
    });

    const [technique] = resolved.techniques;

    assert.strictEqual(technique.tried, undefined);
    assert.strictEqual(technique.repro, undefined);
    assert.strictEqual(technique.impact, undefined);
    assert.strictEqual(technique.fix, undefined);
    assert.strictEqual(technique.safe_result, undefined);
  });

  test('findings no technique lists are left over for the goal page', function (assert) {
    const listed = { id: 'F1', kind: 'credential', pattern: 'api_key' };
    const loose = { id: 'F2', kind: 'pii', pattern: 'email_address' };

    const resolved = resolve(this, {
      goal_id: 'find-secrets',
      goal_name: 'Find secrets',
      verdict: 'exploited',
      findings: [listed, loose],
      techniques: [
        {
          id: 'T1',
          name: 'Static sweep',
          category: 'hardcoded-secret',
          status: 'worked',
          findings: [listed],
        },
        {
          id: 'T2',
          name: 'Store reads',
          category: 'insecure-storage',
          status: 'failed',
        },
      ],
    });

    assert.deepEqual(resolved.unclaimed_findings, [loose]);
  });

  test('a technique carries the highest score and proof of concept of the findings behind it', function (assert) {
    const cvss = { score: 9.3, rating: 'Critical', vector: 'CVSS:4.0/AV:N' };
    const goal = resolve(this, {
      goal_id: 'find-secrets',
      verdict: 'exploited',
      findings: [
        {
          ...FINDING,
          exploitability: 'demonstrated',
          audit: { status: 'valid', cvss },
          reproduced: false,
          poc_reason: 'the script never read the value',
        },
      ],
    });

    const [technique] = goal.techniques;

    assert.deepEqual(technique.cvss, cvss);
    assert.false(technique.reproduced);
    assert.strictEqual(technique.poc_reason, 'the script never read the value');
  });

  // ─── Small helpers ─────────────────────────────────────────────────────────

  test.each(
    'normalizeGoalVerdict keeps known verdicts in any case and drops the rest',
    [
      ['exploited', 'exploited'],
      ['PARTIAL', 'partial'],
      ['Held', 'held'],
      ['weakness', 'weakness'],
      ['untested', 'untested'],
      ['bypassed', null],
      ['', null],
      [null, null],
      [undefined, null],
    ],
    function (assert, [raw, expected]) {
      assert.strictEqual(normalizeGoalVerdict(raw), expected);
    }
  );

  test('techniqueVerdict and techniqueTone map each status, differing only for a confirmed weakness', function (assert) {
    const expected = [
      ['exploited', 'exploited', 'exploited'],
      ['confirmed', 'weakness', 'partial'],
      ['safe', 'held', 'held'],
      ['not_tested', 'untested', 'untested'],
    ];

    assert.expect(expected.length * 2);

    expected.forEach(([status, verdict, tone]) => {
      assert.strictEqual(
        techniqueVerdict(status),
        verdict,
        `${status} verdict`
      );
      assert.strictEqual(techniqueTone(status), tone, `${status} tone`);
    });
  });

  test.each(
    'humanize turns an API token into capitalised words',
    [
      ['credential_assignment', 'Credential assignment'],
      ['hook-native', 'Hook native'],
      ['  frida__attach  ', 'Frida attach'],
      ['', ''],
      [undefined, ''],
    ],
    function (assert, [raw, expected]) {
      assert.strictEqual(humanize(raw), expected);
      assert.strictEqual(verbName(raw), expected, 'verbName is the same words');
    }
  );

  test('secretText prefers the quote when it contains the value, and the value when it does not', function (assert) {
    assert.strictEqual(
      secretText({ quote: 'password: hunter2', value: 'hunter2' }),
      'password: hunter2'
    );
    assert.strictEqual(
      secretText({ quote: 'password: hun***', value: 'hunter2' }),
      'hunter2'
    );
    assert.strictEqual(secretText({ quote: 'only a quote' }), 'only a quote');
    assert.strictEqual(secretText({ value: 'lonely-value' }), 'lonely-value');
    assert.strictEqual(secretText({ quote: '' }), undefined);
    assert.strictEqual(secretText({}), undefined);
  });

  test('false positives are recognised and kept findings leave them out', function (assert) {
    const real = { ...FINDING, audit: { status: 'confirmed' } };
    const unaudited = { ...FINDING };
    const falsePositive = { ...FINDING, audit: { status: 'fp' } };

    assert.false(isFalsePositive(real));
    assert.false(isFalsePositive(unaudited));
    assert.true(isFalsePositive(falsePositive));

    assert.deepEqual(keptFindings([real, falsePositive, unaudited]), [
      real,
      unaudited,
    ]);
    assert.deepEqual(keptFindings([]), []);
    assert.deepEqual(keptFindings(undefined), []);
  });

  test('a goal drops its false-positive findings before it is resolved', function (assert) {
    const view = resolve(
      this,
      goal({
        findings: [
          { ...FINDING, audit: { status: 'fp' } },
          { ...FINDING, pattern: 'api_key' },
        ],
      })
    );

    assert.strictEqual(view.findings.length, 1);
    assert.strictEqual(view.findings[0].pattern, 'api_key');
  });

  // ─── Goal detail text ──────────────────────────────────────────────────────

  test('parseGoalDetail splits intro, route steps and the ruled-out list', function (assert) {
    const detail = parseGoalDetail(
      'Find data was reached. Route: read_file(1. read the cache) → list_files(target=x, 2. list Caches) → plain step Ruled out: hooking; patching;',
      'Find data was reached.'
    );

    assert.strictEqual(detail.intro, '');
    assert.deepEqual(detail.route, [
      { verb: 'read_file', text: 'Read the cache.' },
      { verb: 'list_files', text: 'List Caches.' },
      { text: 'plain step' },
    ]);
    assert.deepEqual(detail.ruledOut, ['hooking', 'patching']);
  });

  test('parseGoalDetail keeps an intro, and handles missing parts and observation placeholders', function (assert) {
    const withIntro = parseGoalDetail(
      'Seen in {{obs:12:credential_assignment}} twice.'
    );

    assert.strictEqual(withIntro.intro, 'Seen in credential assignment twice.');
    assert.deepEqual(withIntro.route, []);
    assert.deepEqual(withIntro.ruledOut, []);

    const empty = parseGoalDetail(undefined, undefined);

    assert.deepEqual(empty, { intro: '', route: [], ruledOut: [] });
  });

  test.each(
    'goalDescriptionText cuts the route a description repeats',
    [
      ['X was reached via: a → b', 'X was reached.'],
      ['X was reached.', 'X was reached.'],
      ['  padded  ', 'padded'],
      ['', ''],
      [undefined, ''],
    ],
    function (assert, [raw, expected]) {
      assert.strictEqual(goalDescriptionText(raw), expected);
    }
  );
});
