import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import ENUMS from 'irene/enums';
import { setupFileModelEndpoints } from 'irene/tests/helpers/file-model-utils';
import {
  assertSlaIndicatorRows,
  createSlaAnalyses,
  SLA_INDICATOR_ROW_ASSERTIONS,
} from 'irene/tests/helpers/vulnerability-sla-test-utils';

// ─── Template ──────────────────────────────────────────────────────────────
const TEMPLATE = hbs`<FileDetails::ManualScan::Results @file={{this.file}} />`;

module(
  'Integration | Component | file-details/manual-scan/results',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      setupFileModelEndpoints(this.server);

      this.owner.lookup('service:store').unloadAll('analysis-overview');

      this.server.get('/v3/files/:id/analyses', (schema, req) => {
        const analyses = schema.analysisOverviews.where({
          file: req.params.id,
        }).models;

        return {
          count: analyses.length,
          next: null,
          previous: null,
          results: analyses,
        };
      });

      const store = this.owner.lookup('service:store');
      const file = this.server.create('file', { project: '1' });

      this.file = store.push(store.normalize('file', file.toJSON()));
    });

    // ─── SLA indicator ──────────────────────────────────────────────────────
    test('it shows the SLA indicator next to the name only for analyses with an SLA', async function (assert) {
      assert.expect(SLA_INDICATOR_ROW_ASSERTIONS);

      createSlaAnalyses(
        this.server,
        this.file.id,
        ENUMS.VULNERABILITY_TYPE.MANUAL
      );

      await render(TEMPLATE);

      await assertSlaIndicatorRows(assert);
    });
  }
);
