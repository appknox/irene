import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { VulnerabilitySeverity } from 'irene/models/sbom-vulnerability';

module(
  'Integration | Component | sbom/component-details/vulnerabilities/cvss-score',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);

    test('it renders the right vulnerability cvss score data', async function (assert) {
      const modelName = 'sbom-vulnerability-audit';
      const store = this.owner.lookup('service:store');

      const normalized = store.normalize(
        modelName,
        this.server.create(modelName).toJSON()
      );

      this.sbomVulnerabilityAudit = store.push(normalized);

      await render(hbs`
        <Sbom::ComponentDetails::Vulnerabilities::CvssScore
          @sbomVulnerability={{this.sbomVulnerabilityAudit.sbVulnerability}}
        />
      `);

      const isUnknown =
        this.sbomVulnerabilityAudit.sbVulnerability.severity ===
        VulnerabilitySeverity.UNKNOWN;

      assert
        .dom('[data-test-sbomComponentVulnerabilities-cvssScore]')
        .exists()
        .hasText(
          isUnknown
            ? '-'
            : `${this.sbomVulnerabilityAudit.sbVulnerability.score}`
        );
    });

    test('it shows a dash instead of -1 when the score is missing', async function (assert) {
      this.vulnerability = {
        score: '-1.0',
        severity: VulnerabilitySeverity.HIGH,
      };

      await render(hbs`
        <Sbom::ComponentDetails::Vulnerabilities::CvssScore
          @sbomVulnerability={{this.vulnerability}}
        />
      `);

      assert
        .dom('[data-test-sbomComponentVulnerabilities-cvssScore]')
        .hasText('-');
    });

    test('it shows a real score when the severity is known', async function (assert) {
      this.vulnerability = {
        score: '8.3',
        severity: VulnerabilitySeverity.HIGH,
      };

      await render(hbs`
        <Sbom::ComponentDetails::Vulnerabilities::CvssScore
          @sbomVulnerability={{this.vulnerability}}
        />
      `);

      assert
        .dom('[data-test-sbomComponentVulnerabilities-cvssScore]')
        .hasText('8.3');
    });
  }
);
