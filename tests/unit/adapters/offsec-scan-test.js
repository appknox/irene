import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

module('Unit | Adapter | offsec scan', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    this.adapter = this.owner.lookup('adapter:offsec-scan');
    this.calls = [];

    this.adapter.ajax = (url, method) => {
      this.calls.push({ url, method });

      return Promise.resolve(this.response);
    };
  });

  test('fetchScreenStream requests the scan screen endpoint with GET and returns the details', async function (assert) {
    this.response = { url: 'wss://stream.example', token: 'abc' };

    const result = await this.adapter.fetchScreenStream('offsec-scan', '42');

    assert.strictEqual(this.calls.length, 1);
    assert.strictEqual(this.calls[0].method, 'GET');
    assert.true(
      this.calls[0].url.endsWith('/offsec/scans/42/screen/'),
      `unexpected url ${this.calls[0].url}`
    );
    assert.deepEqual(result, this.response);
  });

  test('fetchScreenStream encodes the scan id', async function (assert) {
    this.response = {};

    await this.adapter.fetchScreenStream('offsec-scan', 'a/b');

    assert.true(this.calls[0].url.includes('/offsec/scans/a%2Fb/screen/'));
  });

  test('fetchLogUrl and fetchLogStream use their own endpoints', async function (assert) {
    this.response = {};

    await this.adapter.fetchLogUrl('offsec-scan', '7');
    await this.adapter.fetchLogStream('offsec-scan', '7');

    assert.true(this.calls[0].url.endsWith('/offsec/scans/7/log_url'));
    assert.true(this.calls[1].url.endsWith('/offsec/scans/7/logstream'));
  });

  test('fetchScreenStream surfaces a failing request', async function (assert) {
    assert.expect(1);

    this.adapter.ajax = () => Promise.reject(new Error('screen unavailable'));

    try {
      await this.adapter.fetchScreenStream('offsec-scan', '42');
    } catch (error) {
      assert.strictEqual(error.message, 'screen unavailable');
    }
  });
});
