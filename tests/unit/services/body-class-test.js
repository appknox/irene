import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { settled } from '@ember/test-helpers';

module('Unit | Service | body-class', function (hooks) {
  setupTest(hooks);
  test('it exists', function (assert) {
    const service = this.owner.lookup('service:body-class');
    assert.ok(service);
  });

  test('should add class', function (assert) {
    const service = this.owner.lookup('service:body-class');
    service.push({
      id: '23',
      clazzes: 'test1 test2',
    });
    assert.deepEqual(service.classes, ['test1', 'test2']);
  });

  test('should remmove class', function (assert) {
    const service = this.owner.lookup('service:body-class');
    service.push({
      id: '23',
      clazzes: 'test1 test2',
    });
    assert.deepEqual(service.classes, ['test1', 'test2']);
    service.remove('23');
    assert.deepEqual(service.classes, []);
  });

  test('it removes its classes from the body when destroyed', async function (assert) {
    const service = this.owner.lookup('service:body-class');

    service.push({ id: '23', clazzes: 'test1 test2' });
    service._updateClass();

    assert.dom(document.body).hasClass('test1');
    assert.dom(document.body).hasClass('test2');

    service.destroy();
    await settled();

    assert.dom(document.body).doesNotHaveClass('test1');
    assert.dom(document.body).doesNotHaveClass('test2');
  });

  test('should handle adding empty class', function (assert) {
    const service = this.owner.lookup('service:body-class');
    service.push({
      id: '23',
      clazzes: ' ',
    });
    assert.deepEqual(service.classes, []);
  });
});
