import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  container: '[data-test-sbom-emptyLoadingView]',
  emptyText: '[data-test-sbom-emptyText]',
  emptySvg: '[data-test-sbom-emptySvg]',
  skeleton: '[data-test-component-list-skeleton-loader]',
  loader: '[data-test-sbom-loader]',
  loadingText: '[data-test-sbom-loadingText]',
  content: '[data-test-real-content]',
};

module('Integration | Component | sbom/empty-loading-view', function (hooks) {
  setupRenderingTest(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(function () {
    this.setProperties({
      emptyText: 'Nothing here',
      columns: [{ name: 'Component Name', width: 150 }, { name: 'Purpose' }],
    });
  });

  test('it shows the empty text even when skeleton loading is enabled', async function (assert) {
    await render(hbs`
      <Sbom::EmptyLoadingView
        @empty={{true}}
        @loading={{false}}
        @skeleton={{true}}
        @emptyText={{this.emptyText}}
      />
    `);

    assert.dom(selectors.emptyText).hasText(this.emptyText);
    assert.dom(selectors.emptySvg).exists();
    assert.dom(selectors.skeleton).doesNotExist();
  });

  test('it shows the skeleton table while loading', async function (assert) {
    await render(hbs`
      <Sbom::EmptyLoadingView
        @empty={{false}}
        @loading={{true}}
        @skeleton={{true}}
        @skeletonColumns={{this.columns}}
      />
    `);

    assert.dom(selectors.skeleton).exists();
    assert.dom(selectors.loader).doesNotExist();
    assert.dom(selectors.emptyText).doesNotExist();
  });

  test('it shows the loader and text for the non-skeleton loading state', async function (assert) {
    await render(hbs`
      <Sbom::EmptyLoadingView @empty={{false}} @loading={{true}} />
    `);

    assert.dom(selectors.loader).exists();
    assert.dom(selectors.loadingText).hasText(`${t('loading')}...`);
    assert.dom(selectors.skeleton).doesNotExist();
  });

  test('loading takes precedence over empty', async function (assert) {
    await render(hbs`
      <Sbom::EmptyLoadingView
        @empty={{true}}
        @loading={{true}}
        @emptyText={{this.emptyText}}
      />
    `);

    assert.dom(selectors.loader).exists();
    assert.dom(selectors.emptyText).doesNotExist();
  });

  test('it yields its default block when neither empty nor loading', async function (assert) {
    await render(hbs`
      <Sbom::EmptyLoadingView @empty={{false}} @loading={{false}}>
        <span data-test-real-content>content</span>
      </Sbom::EmptyLoadingView>
    `);

    assert.dom(selectors.content).hasText('content');
    assert.dom(selectors.container).doesNotExist();
  });
});
