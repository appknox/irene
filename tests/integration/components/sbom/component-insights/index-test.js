import { click, find, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { ReachabilityVerdict } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  coordinate: '[data-test-sbomComponentInsights-coordinate]',
  nextFinding: '[data-test-knoxiq-validatedFindings-nav-next]',
  detail: '[data-test-sbomComponentVulnerabilities-detail]',
  affectedFixedVersionTitle:
    '[data-test-sbomComponentVulnerabilities-affectedFixedVersionTitle]',
  detailSourceTitle:
    '[data-test-sbomComponentVulnerabilities-detailSourceTitle]',
  reachabilityOverview:
    '[data-test-sbomComponentInsights-reachabilityOverview]',
  reachabilityCount: (key) =>
    `[data-test-sbomScanDetails-componentDetails-reachabilityCountValue="${key}"]`,
  detailsToggle: '[data-test-sbomComponentInsights-details-toggle]',
  detailsContent: '[data-test-sbomComponentInsights-details-content]',
  detailsReachabilityValue:
    '[data-test-sbomScanDetails-componentDetails-reachabilityValue]',
};

// ─── Template ───
const TEMPLATE = hbs`<Sbom::ComponentInsights @sbomComponent={{this.sbomComponent}} />`;

module('Integration | Component | sbom/component-insights', function (hooks) {
  setupRenderingTest(hooks);
  setupMirage(hooks);
  setupIntl(hooks, 'en');

  hooks.beforeEach(function () {
    this.owner.lookup('service:organization').selected = {
      features: { reachability: true },
    };
    this.store = this.owner.lookup('service:store');

    this.pushComponent = (attrs) => {
      const record = this.server.create('sbom-component', attrs);

      this.sbomComponent = this.store.push(
        this.store.normalize('sbom-component', record.toJSON())
      );

      return record;
    };

    this.serveAudits = () => {
      this.server.get(
        '/v2/sb_file_component/:comp_id/sb_vulnerability_audits',
        (schema) => {
          const all = schema.sbomVulnerabilityAudits.all().models;

          return {
            count: all.length,
            next: null,
            previous: null,
            results: all,
          };
        }
      );
    };
  });

  test('it shows the coordinate and replaces the vuln query param on paging', async function (assert) {
    const group = 'com.fasterxml.jackson.core';
    const leaf = 'jackson-databind';

    this.pushComponent({
      bom_ref: `maven::${group}:${leaf}:2.9.1`,
      version: '2.9.1',
      latest_version: '2.17.0',
      name: leaf,
    });

    const audits = this.server.createList('sbom-vulnerability-audit', 2);

    this.serveAudits();

    const calls = [];

    this.owner.lookup('service:router').replaceWith = (...args) => {
      calls.push(args.at(-1));
    };

    await render(TEMPLATE);

    assert.dom(selectors.coordinate).hasText(`maven::${group} : ${leaf}`);

    assert.strictEqual(calls.length, 0);

    await click(selectors.nextFinding);

    assert.deepEqual(calls, [
      { queryParams: { vuln: audits[1].sb_vulnerability.vulnerability_id } },
    ]);

    // Advisory meta lives on the component-details tab, not on the insights page.
    assert.dom(selectors.detail).exists();
    assert.dom(selectors.affectedFixedVersionTitle).doesNotExist();
    assert.dom(selectors.detailSourceTitle).doesNotExist();
  });

  test('it shows the reachability counts in their own card, outside the details accordion', async function (assert) {
    const reachability = {
      verdict: ReachabilityVerdict.REACHABLE,
      path_found_count: 7,
      potential_count: 0,
      no_path_found_count: 0,
      unknown_count: 0,
    };

    this.pushComponent({ reachability });
    this.serveAudits();

    await render(TEMPLATE);

    assert
      .dom(
        selectors.reachabilityCount('path-found'),
        find(selectors.reachabilityOverview)
      )
      .hasText(String(reachability.path_found_count));

    await click(selectors.detailsToggle);

    assert.dom(selectors.detailsContent).exists();
    assert
      .dom(selectors.detailsReachabilityValue, find(selectors.detailsContent))
      .doesNotExist();
  });

  test('it omits the reachability card when the component has no reachability summary', async function (assert) {
    this.pushComponent({ reachability: null });
    this.serveAudits();

    await render(TEMPLATE);

    assert.dom(selectors.reachabilityOverview).doesNotExist();
  });

  test('it omits the dangling separator when the group is empty', async function (assert) {
    const name = 'CocoaMQTT';

    this.pushComponent({ bom_ref: `cocoapods::${name}`, name });
    this.serveAudits();

    await render(TEMPLATE);

    assert.dom(selectors.coordinate).hasText(`cocoapods : ${name}`);
  });

  test('it falls back to the name when the component has no bom-ref', async function (assert) {
    const record = this.pushComponent({ bom_ref: '' });

    this.serveAudits();

    await render(TEMPLATE);

    assert.dom(selectors.coordinate).hasText(record.name);
  });
});
