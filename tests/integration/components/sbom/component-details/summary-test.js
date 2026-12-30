import { find, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';
import { capitalize } from '@ember/string';
import * as semver from 'semver';

import { ReachabilityVerdict } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  row: (label) =>
    `[data-test-sbomScanDetails-componentDetails-summary="${label}"]`,
  countLabel: (key) =>
    `[data-test-sbomScanDetails-componentDetails-reachabilityCountLabel="${key}"]`,
  countValue: (key) =>
    `[data-test-sbomScanDetails-componentDetails-reachabilityCountValue="${key}"]`,
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Summary
    @sbomComponent={{this.sbomComponent}}
    @hideReachability={{this.hideReachability}}
  />
`;

module(
  'Integration | Component | sbom/component-details/summary',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(async function () {
      this.owner.lookup('service:organization').selected = {
        features: { reachability: true },
      };
      // Close handler
      this.onClose = () => {};

      this.open = true;

      const store = this.owner.lookup('service:store');

      const pushStoreData = (modelName, payload) => {
        const normalized = store.normalize(modelName, payload?.toJSON());

        return store.push(normalized);
      };

      this.sbomComponent = pushStoreData(
        'sbom-component',
        this.server.create('sbom-component', {
          id: 1,
          vulnerabilities_count: 22,
        })
      );

      this.setProperties({
        sbomComponent: this.sbomComponent,
      });
    });

    test('it renders overview details', async function (assert) {
      await render(TEMPLATE);

      // Tests for the component details tab
      const componentSummaryList = [
        {
          label: t('sbomModule.componentType'),
          value: capitalize(this.sbomComponent.type),
        },
        {
          label: t('dependencyType'),
          value: this.sbomComponent.isDependency
            ? t('dependencyTypes.transitive')
            : t('dependencyTypes.direct'),
        },
        {
          label: t('version'),
          value: this.sbomComponent.version,
        },
        {
          label: t('sbomModule.latestVersion'),
          value: semver.lt(
            this.sbomComponent.latestVersion,
            this.sbomComponent.version
          )
            ? '-'
            : this.sbomComponent.latestVersion,
        },
        {
          label: t('author'),
          value: this.sbomComponent.author,
        },
        {
          label: t('license'),
          value: this.sbomComponent.licenses.join(', '),
        },
      ];

      componentSummaryList.forEach((summary) => {
        assert
          .dom(selectors.row(summary.label))
          .containsText(summary.label)
          .containsText(summary.value);
      });
    });

    test('it labels a latest version that comes from SwiftPM', async function (assert) {
      const store = this.owner.lookup('service:store');
      const record = this.server.create('sbom-component', {
        id: 5,
        version: '1.0.0',
        latest_version: '2.0.0',
        latest_version_source: 'swiftpm',
      });

      this.sbomComponent = store.push(
        store.normalize('sbom-component', record.toJSON())
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.row(t('sbomModule.latestVersion')))
        .containsText(t('sbomModule.versionViaSwiftpm', { version: '2.0.0' }));
    });

    test('it renders a reachability row when a path was found', async function (assert) {
      const store = this.owner.lookup('service:store');
      const record = this.server.create('sbom-component', {
        id: 4,
        reachability: {
          verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
          path_found_count: 1,
          potential_count: 2,
          no_path_found_count: 1,
          advisory_count: 6,
          unknown_count: 2,
        },
      });

      this.sbomComponent = store.push(
        store.normalize('sbom-component', record.toJSON())
      );

      await render(TEMPLATE);

      const row = find(selectors.row(t('sbomModule.reachability.title')));
      const { reachability } = record;

      assert.dom(row).containsText(t('sbomModule.reachability.title'));

      [
        ['path-found', 'pathFound', reachability.path_found_count],
        ['potential', 'potential', reachability.potential_count],
        ['no-path-found', 'noPathFound', reachability.no_path_found_count],
        ['unknown', 'inconclusive', reachability.unknown_count],
      ].forEach(([key, labelKey, count]) => {
        assert
          .dom(selectors.countLabel(key), row)
          .hasText(t(`sbomModule.reachability.${labelKey}`));

        assert.dom(selectors.countValue(key), row).hasText(`${count}`);
      });
    });

    test('it hides the reachability row when @hideReachability is set', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomComponent = store.push(
        store.normalize(
          'sbom-component',
          this.server
            .create('sbom-component', {
              id: 5,
              reachability: {
                verdict: ReachabilityVerdict.CONFIRMED_REACHABLE,
                path_found_count: 1,
                advisory_count: 1,
                unknown_count: 0,
              },
            })
            .toJSON()
        )
      );
      this.hideReachability = true;

      await render(TEMPLATE);

      assert
        .dom(selectors.row(t('sbomModule.reachability.title')))
        .doesNotExist();
    });

    test('it hides the reachability row when every advisory is unknown', async function (assert) {
      const store = this.owner.lookup('service:store');

      this.sbomComponent = store.push(
        store.normalize(
          'sbom-component',
          this.server
            .create('sbom-component', {
              id: 2,
              reachability: {
                verdict: ReachabilityVerdict.UNKNOWN,
                path_found_count: 0,
                advisory_count: 4,
                unknown_count: 4,
              },
            })
            .toJSON()
        )
      );

      await render(TEMPLATE);

      assert
        .dom(selectors.row(t('sbomModule.reachability.title')))
        .doesNotExist();
    });
  }
);
