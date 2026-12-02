import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { faker } from '@faker-js/faker';

module('Unit | Service | analytics', function (hooks) {
  setupTest(hooks);

  hooks.beforeEach(function () {
    const calls = [];

    this.analytics = this.owner.lookup('service:analytics');

    this.analytics.registerProvider({
      identify: (userId) => calls.push(['identify', userId]),
      track: (name, props) => calls.push(['track', name, props.timestamp]),
      page: (name) => calls.push(['page', name]),
    });

    this.calls = calls;
  });

  test('it holds calls made before PostHog starts and sends them in order once it has', function (assert) {
    const userId = String(faker.number.int());
    const routeName = faker.lorem.word();

    this.analytics.track({ name: 'LOGIN_EVENT' });
    this.analytics.page(routeName);
    this.analytics.identify(userId);

    assert.deepEqual(this.calls, [], 'nothing is sent before PostHog starts');

    this.analytics.initializePosthog();

    assert.deepEqual(
      this.calls.map(([kind, name]) => [kind, name]),
      [
        ['track', 'LOGIN_EVENT'],
        ['page', routeName],
        ['identify', userId],
      ]
    );
  });

  test('it sends a held event with the time it happened, not the time it was replayed', function (assert) {
    const happenedAt = faker.date.past();

    this.analytics.track({ name: 'LOGOUT_EVENT', timestamp: happenedAt });
    this.analytics.initializePosthog();

    assert.strictEqual(this.calls[0][2], happenedAt.toISOString());
  });

  test('it sends calls straight away once PostHog has started', function (assert) {
    const routeName = faker.lorem.word();

    this.analytics.initializePosthog();
    this.analytics.page(routeName);

    assert.deepEqual(this.calls, [['page', routeName]]);
  });
});
