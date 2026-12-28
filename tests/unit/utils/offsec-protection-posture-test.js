import { module, test } from 'qunit';

import {
  PROTECTION_POSTURES,
  countProtections,
  findProtection,
  groupProtections,
  hasCheckFired,
  protectionTitle,
} from 'irene/utils/offsec-protection-posture';

const finding = (id, overrides) => ({
  id,
  group: `group-${id}`,
  signature_id: `sig-${id}`,
  name: `Check ${id}`,
  category: 'resilience',
  outcome: 'not_attempted',
  detected: true,
  order: 0,
  ...overrides,
});

module('Unit | Utility | offsec-protection-posture', function () {
  test('the reported postures are listed worst first', function (assert) {
    assert.deepEqual(PROTECTION_POSTURES, ['bypassed', 'neutralized', 'held']);
  });

  test.each(
    'each API posture maps to its reported posture, or is left out',
    [
      ['bypassed', 'bypassed'],
      ['reaction_cut', 'neutralized'],
      ['bypassed_inferred', 'neutralized'],
      ['held', 'held'],
      ['held_inferred', 'held'],
      ['active_untested', null],
      ['not_enforced', null],
      ['untested', null],
    ],
    function (assert, [posture, expected]) {
      const groups = groupProtections([finding(1, { posture })]);

      assert.deepEqual(
        groups.map((group) => group.posture),
        expected ? [expected] : []
      );
    }
  );

  test.each(
    'with no posture the outcome and trigger decide',
    [
      [{ outcome: 'bypassed' }, ['bypassed']],
      [{ outcome: 'resisted' }, ['held']],
      [{ outcome: 'not_attempted', triggered: true }, []],
      [{ outcome: 'error' }, []],
    ],
    function (assert, [overrides, expected]) {
      const groups = groupProtections([finding(1, overrides)]);

      assert.deepEqual(
        groups.map((group) => group.posture),
        expected
      );
    }
  );

  test('a group takes the posture of its worst finding and sorts it first', function (assert) {
    const groups = groupProtections([
      finding(1, { group: 'g', posture: 'held', order: 0 }),
      finding(2, { group: 'g', posture: 'untested', order: 1 }),
      finding(3, { group: 'g', posture: 'reaction_cut', order: 2 }),
    ]);

    assert.strictEqual(groups.length, 1);
    assert.strictEqual(groups[0].key, 'g');
    assert.strictEqual(groups[0].posture, 'neutralized');
    assert.deepEqual(
      groups[0].findings.map((item) => item.id),
      [3, 1, 2]
    );
  });

  test('a group whose worst finding is hidden is left out', function (assert) {
    const groups = groupProtections([
      finding(1, { group: 'g', posture: 'active_untested' }),
      finding(2, { group: 'g', posture: 'not_enforced' }),
    ]);

    assert.deepEqual(groups, []);
  });

  test('findings fall back to their signature, category, then "other" for a group key', function (assert) {
    const groups = groupProtections([
      finding(1, { group: undefined, posture: 'held' }),
      finding(2, {
        group: undefined,
        signature_id: undefined,
        category: 'root',
        posture: 'held',
      }),
      finding(3, {
        group: undefined,
        signature_id: undefined,
        category: undefined,
        posture: 'held',
      }),
    ]);

    assert.deepEqual(
      groups.map((group) => group.key),
      ['sig-1', 'root', 'other']
    );
  });

  test('protections are counted once per group in each reported posture', function (assert) {
    assert.deepEqual(
      countProtections([
        finding(1, { group: 'a', posture: 'bypassed' }),
        finding(2, { group: 'a', posture: 'held' }),
        finding(3, { group: 'b', posture: 'bypassed' }),
        finding(4, { group: 'c', posture: 'reaction_cut' }),
        finding(5, { group: 'd', posture: 'bypassed_inferred' }),
        finding(6, { group: 'e', posture: 'held_inferred' }),
        finding(7, { group: 'f', posture: 'active_untested' }),
      ]),
      { bypassed: 2, neutralized: 2, held: 1 }
    );
    assert.deepEqual(countProtections([]), {
      bypassed: 0,
      neutralized: 0,
      held: 0,
    });
  });

  test.each(
    'a check counts as fired when flagged or seen firing in its posture',
    [
      [{ triggered: true, posture: 'untested' }, true],
      [{ posture: 'bypassed' }, true],
      [{ posture: 'held' }, true],
      [{ posture: 'reaction_cut' }, true],
      [{ posture: 'not_enforced' }, true],
      [{ posture: 'active_untested' }, true],
      [{ posture: 'bypassed_inferred' }, false],
      [{ posture: 'held_inferred' }, false],
      [{ posture: 'untested' }, false],
    ],
    function (assert, [overrides, expected]) {
      assert.strictEqual(hasCheckFired(finding(1, overrides)), expected);
    }
  );

  test('a finding is found in the protection it is grouped into, with its siblings', function (assert) {
    const findings = [
      finding(1, { group: 'jailbreak_detection', posture: 'bypassed' }),
      finding(2, { group: 'jailbreak_detection', posture: 'held' }),
      finding(3, { group: 'debugger_detection', posture: 'bypassed' }),
    ];

    const protection = findProtection(findings, '2');

    assert.strictEqual(protection.key, 'jailbreak_detection');

    assert.deepEqual(
      protection.findings.map((item) => item.id),
      [1, 2]
    );
  });

  test('a finding outside every reported protection has none', function (assert) {
    const findings = [finding(1, { posture: 'untested' })];

    assert.strictEqual(findProtection(findings, '1'), undefined);
    assert.strictEqual(findProtection(findings, '99'), undefined);
  });

  test.each(
    'a protection key reads as a title',
    [
      ['jailbreak_detection', 'Jailbreak Detection'],
      ['ssl-pinning', 'SSL Pinning'],
      ['root/su_BINARY', 'Root Su Binary'],
      ['', ''],
    ],
    function (assert, [key, expected]) {
      assert.strictEqual(protectionTitle(key), expected);
    }
  );
});
