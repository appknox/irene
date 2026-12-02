/* eslint-disable prettier/prettier, qunit/require-expect, qunit/no-assert-equal, qunit/no-assert-equal-boolean */
import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';

module('Unit | Model | file', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    // set the locale and the config
    this.owner.lookup('service:intl').setLocale('en');
  });

  test('it passes', function (assert) {
    const file = this.owner.lookup('service:store').createRecord('file', {
      id: '1',
    });

    assert.equal(file.get('isManualRequested'), true, 'Manual Requested');

    assert.equal(file.get('isRunningApiScan'), false, 'API Scan');

    file.set('apiScanProgress', 100);

    assert.equal(file.get('isRunningApiScan'), false, 'API Scan not done');

    assert.equal(file.scanProgressClass(), false, 'Scan Progress Class');

    assert.equal(file.scanProgressClass(true), true, 'Scan Progress Class');

    assert.equal(file.get('isStaticCompleted'), false, 'Static Scan');
  });

  // ─── In-flight request sharing ────────────────────────────────────────────────
  test.each(
    'shares a request that is still running and starts a new one after it completes',
    ['fetchFileRisk', 'getFileLastManualDynamicScan', 'getFileLastAutomatedDynamicScan'],
    async function (assert, method) {
      const store = this.owner.lookup('service:store');
      const file = store.createRecord('file', { id: '1' });
      const adapter = store.adapterFor('file');
      const pending = [];

      adapter[method] = () =>
        new Promise((resolve) => {
          pending.push(resolve);
        });

      const first = file[method]();
      const second = file[method]();

      assert.strictEqual(pending.length, 1, 'concurrent calls share one request');

      const answer = { id: '1' };
      pending[0](answer);

      assert.strictEqual(await first, answer);
      assert.strictEqual(await second, answer);

      const third = file[method]();

      assert.strictEqual(pending.length, 2, 'a later call sends a new request');

      pending[1](answer);
      await third;
    }
  );
});
