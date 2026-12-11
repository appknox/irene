import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { FindingExposure, ReachabilityVerdict } from 'irene/models/sbom-file';

// ─── Selectors ───
const selectors = {
  root: '[data-test-sbomComponentVulnerabilities-reachability]',
  chip: '[data-test-sbomReachability-status]',
  empty: '[data-test-sbomReachability-empty]',
  pill: '[data-test-sbomReachabilityPill-tone]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::Reachability
    @sbomVulnerabilityAudit={{this.audit}}
  />
`;

module(
  'Integration | Component | sbom/component-details/vulnerabilities/reachability',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.pushAudit = (trait, overrides = {}) => {
        const record = this.server.create('sbom-vulnerability-audit', trait);

        record.update({
          reachability: record.reachability && {
            ...record.reachability,
            ...overrides,
          },
        });

        return store.push(
          store.normalize('sbom-vulnerability-audit', record.toJSON())
        );
      };
    });

    test('the list chip follows exposure, matching the detail panel', async function (assert) {
      // The raw verdict says inconclusive, but the engine's exposure is the
      // customer-facing headline the detail panel shows.
      this.audit = this.pushAudit('unknown', {
        exposure: FindingExposure.POTENTIAL,
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.chip)
        .hasText(t('sbomModule.reachability.potential'))
        .hasAttribute('data-test-sbomReachabilityPill-tone', 'potential');
    });

    test('a reachable exposure renders the reachable pill', async function (assert) {
      this.audit = this.pushAudit('confirmedReachable');

      await render(TEMPLATE);

      assert
        .dom(selectors.chip)
        .hasText(t('sbomModule.reachability.pathFound'))
        .hasAttribute('data-test-sbomReachabilityPill-tone', 'reachable');
    });

    test('without exposure it falls back to the verdict', async function (assert) {
      this.audit = this.pushAudit('noPathFound', {
        verdict: ReachabilityVerdict.NO_PATH_FOUND,
        exposure: null,
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.chip)
        .hasText(t('sbomModule.reachability.noPathFound'))
        .hasAttribute('data-test-sbomReachabilityPill-tone', 'no-path');
    });

    test('a missing finding renders a dash', async function (assert) {
      this.audit = this.pushAudit(null);

      await render(TEMPLATE);

      assert.dom(selectors.root).exists();
      assert.dom(selectors.chip).doesNotExist();
      assert.dom(selectors.empty).hasText('-');
    });
  }
);
