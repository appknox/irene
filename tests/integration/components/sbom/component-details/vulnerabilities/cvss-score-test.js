import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { VulnerabilitySeverity } from 'irene/models/sbom-vulnerability';

// ─── Selectors ───
const selectors = {
  score: '[data-test-sbomComponentVulnerabilities-cvssScore]',
};

// ─── Template ───
const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::CvssScore
    @sbomVulnerability={{this.sbomVulnerability}}
  />
`;

module(
  'Integration | Component | sbom/component-details/vulnerabilities/cvss-score',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.pushVulnerability = (severity, score) => {
        const audit = this.server.create('sbom-vulnerability-audit');

        audit.update({
          sb_vulnerability: { ...audit.sb_vulnerability, severity, score },
        });

        return store.push(
          store.normalize('sbom-vulnerability-audit', audit.toJSON())
        ).sbVulnerability;
      };
    });

    test.each(
      'it renders the score or a dash',
      [
        [VulnerabilitySeverity.HIGH, '8.3', '8.3'],
        [VulnerabilitySeverity.CRITICAL, '0', '0'],
        [VulnerabilitySeverity.UNKNOWN, '8.3', '-'],
        [VulnerabilitySeverity.HIGH, '-1.0', '-'],
      ],
      async function (assert, [severity, score, expected]) {
        this.sbomVulnerability = this.pushVulnerability(severity, score);

        await render(TEMPLATE);

        assert.dom(selectors.score).hasText(expected);
      }
    );
  }
);
