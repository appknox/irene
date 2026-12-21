import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import Service from '@ember/service';

class OidcStub extends Service {
  calls = [];

  authorizeOidcAppPermissions = {
    perform: (...args) => {
      this.calls.push(args);
    },
  };
}

const LONG_SCOPE =
  'Read your projects, app builds and vulnerability findings, including every file, every scan and every report across all of your organizations';

const UNBROKEN_SCOPE = 'mcp:' + 'x'.repeat(200);

module('Integration | Component | oidc-authorize', function (hooks) {
  setupRenderingTest(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(function () {
    this.owner.register('service:oidc', OidcStub);
    this.oidc = this.owner.lookup('service:oidc');

    this.setProperties({
      token: 'test-token',
      data: {
        form_data: {
          authorization_needed: true,
          application_name: 'Claude',
          scopes_descriptions: ['User Email', LONG_SCOPE, UNBROKEN_SCOPE],
        },
      },
    });
  });

  test('it shows every permission in full', async function (assert) {
    await render(
      hbs`<OidcAuthorize @token={{this.token}} @data={{this.data}} />`
    );

    assert
      .dom('[data-test-oidcAuthorize-heading]')
      .hasText(
        t('oidcModule.permissionHeading', { applicationName: 'Claude' })
      );

    assert.dom('[data-test-oidcAuthorize-scopeText]').exists({ count: 3 });

    for (const sd of this.data.form_data.scopes_descriptions) {
      assert
        .dom(
          `[data-test-oidcAuthorize-scopeDescription="${sd}"] [data-test-oidcAuthorize-scopeText]`
        )
        .hasText(sd);
    }

    assert.strictEqual(
      this.oidc.calls.length,
      0,
      'nothing is authorized before the user chooses'
    );
  });

  test('long permissions wrap inside the card instead of being cut off', async function (assert) {
    assert.expect(10);

    await render(hbs`
      <div {{style width='320px'}}>
        <OidcAuthorize @token={{this.token}} @data={{this.data}} />
      </div>
    `);

    const texts = findAll('[data-test-oidcAuthorize-scopeText]');

    for (const el of texts) {
      const style = window.getComputedStyle(el);

      assert.strictEqual(style.whiteSpace, 'normal', 'text may wrap');
      assert.notStrictEqual(
        style.textOverflow,
        'ellipsis',
        'text is not cut off'
      );
      assert.ok(
        el.scrollWidth <= el.clientWidth,
        'text does not overflow its line'
      );
    }

    const short = find(
      '[data-test-oidcAuthorize-scopeDescription="User Email"] [data-test-oidcAuthorize-scopeText]'
    );
    const long = find(
      `[data-test-oidcAuthorize-scopeDescription="${LONG_SCOPE}"] [data-test-oidcAuthorize-scopeText]`
    );

    assert.ok(
      long.getBoundingClientRect().height >
        short.getBoundingClientRect().height,
      'the long permission takes more than one line'
    );
  });

  test('it renders nothing and authorizes when no consent is needed', async function (assert) {
    this.set('data', {
      form_data: { ...this.data.form_data, authorization_needed: false },
    });

    await render(
      hbs`<OidcAuthorize @token={{this.token}} @data={{this.data}} />`
    );

    assert.dom('[data-test-oidcAuthorize-heading]').doesNotExist();
    assert.dom('[data-test-oidcAuthorize-scopeText]').doesNotExist();
    assert.deepEqual(this.oidc.calls, [['test-token']]);
  });
});
