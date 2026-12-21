import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

import { setupMirage } from 'ember-cli-mirage/test-support';
import { ReachabilityScanStatus } from 'irene/models/sbom-file';

module('Unit | Model | sbom file', function (hooks) {
  setupTest(hooks);
  setupMirage(hooks);

  hooks.beforeEach(function () {
    this.store = this.owner.lookup('service:store');

    this.pushFile = (attrs) => {
      const record = this.server.create('sbom-file', attrs);

      return this.store.push(
        this.store.normalize('sbom-file', record.toJSON())
      );
    };
  });

  test('reachabilityStatus is stored independently of scan status', function (assert) {
    const record = this.server.create('sbom-file', {
      status: 3,
      reachability_status: ReachabilityScanStatus.IN_PROGRESS,
    });

    const model = this.store.push(
      this.store.normalize('sbom-file', record.toJSON())
    );

    assert.strictEqual(model.status, record.status);
    assert.strictEqual(model.reachabilityStatus, record.reachability_status);
  });

  test.each(
    'isReachabilityRunning is true only while the reachability scan is queued or running',
    [
      [ReachabilityScanStatus.PENDING, true],
      [ReachabilityScanStatus.IN_PROGRESS, true],
      [ReachabilityScanStatus.COMPLETED, false],
      [ReachabilityScanStatus.FAILED, false],
      [ReachabilityScanStatus.SKIPPED, false],
      [ReachabilityScanStatus.TIMED_OUT, false],
      [null, false],
    ],
    function (assert, [status, expected]) {
      const model = this.pushFile({ reachability_status: status });

      assert.strictEqual(model.isReachabilityRunning, expected);
    }
  );

  test.each(
    'isReachabilityNotRun is true only when the reachability scan failed, was skipped or timed out',
    [
      [ReachabilityScanStatus.FAILED, true],
      [ReachabilityScanStatus.SKIPPED, true],
      [ReachabilityScanStatus.TIMED_OUT, true],
      [ReachabilityScanStatus.PENDING, false],
      [ReachabilityScanStatus.IN_PROGRESS, false],
      [ReachabilityScanStatus.COMPLETED, false],
      [null, false],
    ],
    function (assert, [status, expected]) {
      const model = this.pushFile({ reachability_status: status });

      assert.strictEqual(model.isReachabilityNotRun, expected);
    }
  );
});
