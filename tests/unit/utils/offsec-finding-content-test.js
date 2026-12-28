import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';

import {
  findingContentKey,
  pageFindingsByContent,
} from 'irene/utils/offsec-finding-content';

const EVIDENCE = [{ evidence_id: 'E1', tool: 'frida_script', summary: 'ran' }];

const BACKTRACE = { detection_backtrace: [{ stack: 'a.b(c:1)' }] };

const namesOf = (pages) => pages.map((page) => page.map((item) => item.name));

module('Unit | Utility | offsec-finding-content', function (hooks) {
  setupTest(hooks);
  setupMirage(hooks);

  hooks.beforeEach(function () {
    const store = this.owner.lookup('service:store');

    this.finding = (attrs = {}) => {
      const record = this.server.create('offsec-finding', {
        outcome: 'bypassed',
        posture: 'bypassed',
        evidence: EVIDENCE,
        detail: {},
        ...attrs,
      });

      return store.push(store.normalize('offsec-finding', record.toJSON()));
    };
  });

  test('findings that differ only in their header share a content key', function (assert) {
    const first = this.finding({
      detail: { presentation: { summary: 'One lede', explanation: 'One' } },
    });

    const second = this.finding({
      outcome: 'resisted',
      posture: 'held',
      detail: { presentation: { summary: 'Other lede', explanation: 'Two' } },
    });

    assert.strictEqual(findingContentKey(first), findingContentKey(second));
  });

  test.each(
    'a difference below the header gives a different content key',
    [
      [{ evidence: [] }],
      [{ detail: BACKTRACE }],
      [{ detail: { static_evidence: [{ id: 'S1' }] } }],
      [{ detail: { frida_script: 'Java.perform(() => {});' } }],
      [{ detail: { patched_apk: 'app-patched.apk' } }],
      [{ detail: { presentation: { reproduce: ['Open the app'] } } }],
      [{ frida_script: 'Interceptor.attach();' }],
      [{ impact: { summary: 'Data exposed' } }],
    ],
    function (assert, [attrs]) {
      assert.notStrictEqual(
        findingContentKey(this.finding()),
        findingContentKey(this.finding(attrs))
      );
    }
  );

  test('the order of keys inside the details does not matter', function (assert) {
    const first = this.finding({
      detail: { smali_patch: { path: 'a.smali', diff: '+x' } },
    });

    const second = this.finding({
      detail: { smali_patch: { diff: '+x', path: 'a.smali' } },
    });

    assert.strictEqual(findingContentKey(first), findingContentKey(second));
  });

  test('findings with the same body share a page and the rest get one each, in first-seen order', function (assert) {
    const pages = pageFindingsByContent([
      this.finding({ name: 'build-props' }),
      this.finding({ name: 'command-exec', detail: BACKTRACE }),
      this.finding({ name: 'native-libc' }),
      this.finding({ name: 'file-probe', evidence: [] }),
      this.finding({ name: 'proc-scan' }),
    ]);

    assert.deepEqual(namesOf(pages), [
      ['build-props', 'native-libc', 'proc-scan'],
      ['command-exec'],
      ['file-probe'],
    ]);
  });

  test('a protection without findings has no pages', function (assert) {
    assert.deepEqual(pageFindingsByContent([]), []);
  });
});
