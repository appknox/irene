import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import Service from '@ember/service';
import { setupMirage } from 'ember-cli-mirage/test-support';

class OrganizationStub extends Service {
  selected = { id: '1' };
}

class RouterStub extends Service {
  currentRouteName = 'authenticated.dashboard.projects';
}

module('Unit | Adapter | upload app', function (hooks) {
  setupTest(hooks);
  setupMirage(hooks);

  hooks.beforeEach(function () {
    this.owner.register('service:organization', OrganizationStub);
    this.owner.unregister('service:router');
    this.owner.register('service:router', RouterStub);

    this.adapter = this.owner.lookup('adapter:upload-app');
    this.store = this.owner.lookup('service:store');
    this.requests = [];

    this.adapter.ajax = (url, method, options) => {
      this.requests.push({ url, method, options });

      return Promise.resolve({ id: '9' });
    };
  });

  test('offsec uploads go to the offsec endpoint when adapterOptions says so', function (assert) {
    const snapshot = { adapterOptions: { offsec: true } };

    assert.true(
      this.adapter
        .urlForUpdateRecord('', 'upload-app', snapshot)
        .endsWith('/organizations/1/offsec/upload_app')
    );
  });

  test('regular uploads keep the upload_app endpoint', function (assert) {
    const snapshot = { adapterOptions: { offsec: false } };

    assert.true(
      this.adapter
        .urlForUpdateRecord('', 'upload-app', snapshot)
        .endsWith('/organizations/1/upload_app')
    );
  });

  test('being on an offensive-security route also selects the offsec endpoint', function (assert) {
    this.owner.lookup('service:router').currentRouteName =
      'authenticated.offensive-security.new-assessment';

    assert.true(this.adapter.getIsOffsec({ adapterOptions: {} }));
    assert.true(this.adapter.getIsOffsec(null));
  });

  test('getIsOffsec is false off the offsec routes without the flag', function (assert) {
    assert.false(this.adapter.getIsOffsec({ adapterOptions: {} }));
    assert.false(this.adapter.getIsOffsec(null));
    assert.true(this.adapter.getIsOffsec({ offsec: true }));
  });

  test('saving merges adapterOptions into the body except the offsec flag', async function (assert) {
    const credentials = [{ email: 'user@example.com', role: 'admin' }];
    const uploadItem = this.store.createRecord('upload-app');

    await uploadItem.save({
      adapterOptions: {
        offsec: true,
        assessment_type: 'comprehensive',
        credentials,
      },
    });

    assert.strictEqual(this.requests.length, 1);
    assert.strictEqual(this.requests[0].method, 'POST');
    assert.true(this.requests[0].url.endsWith('/offsec/upload_app'));

    const { data } = this.requests[0].options;

    assert.strictEqual(data.assessment_type, 'comprehensive');
    assert.deepEqual(data.credentials, credentials);
    assert.false('offsec' in data, 'the routing flag is not sent to the API');
  });

  test('saving without adapterOptions sends only the serialized model', async function (assert) {
    const uploadItem = this.store.createRecord('upload-app');

    await uploadItem.save();

    const { data } = this.requests[0].options;

    assert.false('offsec' in data);
    assert.false('credentials' in data);
    assert.true(this.requests[0].url.endsWith('/organizations/1/upload_app'));
  });
});
