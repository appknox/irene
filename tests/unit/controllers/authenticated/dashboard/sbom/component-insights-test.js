import { setupIntl, t } from 'ember-intl/test-support';
import { setupTest } from 'ember-qunit';
import { module, test } from 'qunit';

module(
  'Unit | Controller | authenticated/dashboard/sbom/component-insights',
  function (hooks) {
    setupTest(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.controller = this.owner.lookup(
        'controller:authenticated/dashboard/sbom/component-insights'
      );

      this.controller.model = {
        sbomProject: { id: '1' },
        sbomFile: { id: '2' },
        sbomComponent: { id: '3' },
        projectLastFile: { get: () => 'app.apk' },
        queryParams: { sbom_component_parent_id: '0' },
      };
    });

    test('vuln query param defaults to null', function (assert) {
      assert.deepEqual(this.controller.queryParams, ['vuln']);
      assert.strictEqual(this.controller.vuln, null);
    });

    test('breadcrumb points at the component insights route', function (assert) {
      const { route, routeGroup, title, models } = this.controller.breadcrumbs;

      assert.strictEqual(
        route,
        'authenticated.dashboard.sbom.component-insights'
      );

      assert.strictEqual(routeGroup, 'sbom');
      assert.strictEqual(title, t('sbomModule.componentInsights.title'));
      assert.deepEqual(models, ['1', '2', '3', '0']);
    });

    test('parent crumb returns to the scan details page', function (assert) {
      const { parentCrumb } = this.controller.breadcrumbs;

      assert.strictEqual(
        parentCrumb.route,
        'authenticated.dashboard.sbom.scan-details'
      );

      assert.deepEqual(parentCrumb.models, ['1', '2']);
      assert.deepEqual(parentCrumb.query, { tab: 'complete' });
      assert.strictEqual(
        parentCrumb.title,
        `${t('sbomModule.allComponentsAndVulnerabilities')} (app.apk)`
      );
    });

    test('fallback crumbs start at the SCA root crumb', function (assert) {
      const { fallbackCrumbs, parentCrumb, route } =
        this.controller.breadcrumbs;

      assert.strictEqual(fallbackCrumbs.length, 3);

      assert.strictEqual(
        fallbackCrumbs[0].title,
        t('sbomModule.scaBreadcrumbTitle')
      );

      assert.strictEqual(
        fallbackCrumbs[0].route,
        'authenticated.dashboard.sbom.apps'
      );

      assert.true(fallbackCrumbs[0].isRootCrumb);
      assert.true(fallbackCrumbs[0].stopCrumbGeneration);
      assert.deepEqual(fallbackCrumbs[1], parentCrumb);
      assert.strictEqual(fallbackCrumbs[2].route, route);
    });
  }
);
