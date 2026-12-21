import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

module('Unit | Adapter | file', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    const adapter = this.owner.lookup('service:store').adapterFor('file');
    const requests = [];

    // Each call to ajax waits until the test answers it.
    adapter.ajax = (url) =>
      new Promise((resolve) => {
        requests.push({ url, resolve });
      });

    this.setProperties({ adapter, requests });
  });

  test.each(
    'it shares a running request and starts a new one after it settles',
    [
      ['fetchFileRisk', '/files/1/risk'],
      ['getFileLastManualDynamicScan', '/files/1/last_manual_dynamic_scan'],
      [
        'getFileLastAutomatedDynamicScan',
        '/files/1/last_automated_dynamic_scan',
      ],
    ],
    async function (assert, [method, path]) {
      const first = this.adapter[method]('1');
      const second = this.adapter[method]('1');

      assert.strictEqual(this.requests.length, 1);
      assert.true(this.requests[0].url.endsWith(path));

      this.requests[0].resolve(null);

      assert.deepEqual(await first, await second);

      const third = this.adapter[method]('1');

      assert.strictEqual(this.requests.length, 2);

      this.requests[1].resolve(null);
      await third;
    }
  );

  test('it does not share a request between files', async function (assert) {
    const first = this.adapter.fetchFileRisk('1');
    const second = this.adapter.fetchFileRisk('2');

    assert.strictEqual(this.requests.length, 2);

    this.requests.forEach((request) => request.resolve(null));

    await Promise.all([first, second]);
  });

  test('it does not keep a failed request', async function (assert) {
    const first = this.adapter.fetchFileRisk('1');

    this.requests[0].resolve(Promise.reject(new Error('network')));

    await assert.rejects(first, /network/);

    const second = this.adapter.fetchFileRisk('1');

    assert.strictEqual(this.requests.length, 2);

    this.requests[1].resolve(null);
    await second;
  });
});
