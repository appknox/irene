import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

import { FindingExposure } from 'irene/models/sbom-file';

const selectors = {
  toggle: '[data-test-detailWrapper-toggle]',
  detail: '[data-test-sbomComponentVulnerabilities-detail]',
  insightLink: '[data-test-sbomComponentVulnerabilities-insightLink]',
  reachability: '[data-test-sbomComponentVulnerabilities-detailReachability]',
  remediation: '[data-test-sbomRemediation]',
  versions:
    '[data-test-sbomComponentVulnerabilities-affectedFixedVersionTitle]',
  source: '[data-test-sbomComponentVulnerabilities-detailSourceTitle]',
  sourceText: '[data-test-sbomComponentVulnerabilities-detailSourceText]',
  sourceLink: '[data-test-sbomComponentVulnerabilities-detailSourceLink]',
};

const sectionsTemplate = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::DetailWrapper
    @sbomVulnerabilityAudit={{this.sbomVulnerabilityAudit}}
    @sbomComponent={{this.sbomComponent}}
    @expanded={{true}}
    @showAdvisoryMeta={{this.showAdvisoryMeta}}
    @showReachability={{this.showReachability}}
  />
`;

const insightLinkTemplate = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::DetailWrapper
    @sbomVulnerabilityAudit={{this.sbomVulnerabilityAudit}}
    @sbomComponent={{this.sbomComponent}}
    @showInsightLink={{this.showInsightLink}}
    as |dw|
  >
    <button
      data-test-detailWrapper-toggle
      type='button'
      {{on 'click' dw.collapsibleContentHandler}}
    >
      toggle
    </button>
  </Sbom::ComponentDetails::Vulnerabilities::DetailWrapper>
`;

module(
  'Integration | Component | sbom/component-details/vulnerabilities/detail-wrapper',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.owner.lookup('service:organization').selected = {
        features: { reachability: true },
      };
    });

    module('reachability insight link', function (nestedHooks) {
      nestedHooks.beforeEach(function () {
        const store = this.owner.lookup('service:store');

        const sbProject = this.server.create('sbom-project');
        const sbFile = this.server.create('sbom-file', {
          sb_project: sbProject.id,
        });
        const component = this.server.create('sbom-component', {
          sb_file: sbFile.id,
        });

        store.push({
          data: [
            store.normalize('sbom-project', sbProject.toJSON()).data,
            store.normalize('sbom-file', sbFile.toJSON()).data,
          ],
        });

        this.sbomComponent = store.push(
          store.normalize('sbom-component', component.toJSON())
        );
        this.projectId = sbProject.id;
        this.fileId = sbFile.id;

        this.pushAudit = (trait, overrides = {}) => {
          const audit = this.server.create('sbom-vulnerability-audit', trait);

          audit.update({
            reachability: audit.reachability && {
              ...audit.reachability,
              ...overrides,
            },
          });

          this.vulnerabilityId = audit.sb_vulnerability.vulnerability_id;

          this.sbomVulnerabilityAudit = store.push(
            store.normalize('sbom-vulnerability-audit', audit.toJSON())
          );
        };

        this.showInsightLink = true;
      });

      test('it links to the insight with the same segments and the vulnerability id', async function (assert) {
        this.pushAudit('confirmedReachable');

        await render(insightLinkTemplate);
        await click(selectors.toggle);

        assert
          .dom(selectors.insightLink)
          .hasText(t('sbomModule.reachability.viewInsight'))
          .hasAttribute(
            'href',
            new RegExp(
              String.raw`/sbom/apps/${this.projectId}/scans/${this.fileId}/components/${this.sbomComponent.id}/0/insights\?vuln=${this.vulnerabilityId}$`
            )
          );
      });

      test('it reuses the parent id of the current component-details route', async function (assert) {
        const router = this.owner.lookup('service:router');
        const params = {
          sbom_project_id: this.projectId,
          sbom_file_id: this.fileId,
          sbom_component_id: this.sbomComponent.id,
          sbom_component_parent_id: '44',
        };

        Object.defineProperty(router, 'currentRoute', {
          configurable: true,
          value: {
            find: (predicate) => {
              const info = {
                name: 'authenticated.dashboard.sbom.component-details',
                params,
              };

              return predicate(info) ? info : undefined;
            },
          },
        });

        this.pushAudit('unknown');

        await render(insightLinkTemplate);
        await click(selectors.toggle);

        assert
          .dom(selectors.insightLink)
          .hasAttribute(
            'href',
            new RegExp(
              String.raw`/components/${this.sbomComponent.id}/44/insights\?vuln=${this.vulnerabilityId}$`
            )
          );
      });

      test('it shows the link for an exposure without a verdict', async function (assert) {
        this.pushAudit('potential', {
          verdict: null,
          exposure: FindingExposure.POTENTIAL,
        });

        await render(insightLinkTemplate);
        await click(selectors.toggle);

        assert
          .dom(selectors.insightLink)
          .hasText(t('sbomModule.reachability.viewInsight'));
      });

      test('it hides the link when the advisory has no reachability result', async function (assert) {
        this.pushAudit(null);

        await render(insightLinkTemplate);
        await click(selectors.toggle);

        assert.dom(selectors.detail).exists();
        assert.dom(selectors.insightLink).doesNotExist();
      });

      test('it hides the link unless @showInsightLink is set', async function (assert) {
        this.pushAudit('confirmedReachable');

        this.showInsightLink = undefined;

        await render(insightLinkTemplate);
        await click(selectors.toggle);

        assert.dom(selectors.detail).exists();
        assert.dom(selectors.insightLink).doesNotExist();
      });
    });

    module('section args', function (nestedHooks) {
      nestedHooks.beforeEach(function () {
        const store = this.owner.lookup('service:store');

        const audit = this.server.create(
          'sbom-vulnerability-audit',
          'confirmedReachable',
          {
            versions: [
              {
                version: null,
                version_range: JSON.stringify({
                  version: '0',
                  less_than: '2.12.2',
                }),
              },
            ],
          }
        );
        const component = this.server.create('sbom-component', {
          name: 'xercesimpl',
          version: '2.12.0',
          bom_ref: 'maven::xerces:xercesimpl',
          is_dependency: false,
        });

        this.sbomVulnerabilityAudit = store.push(
          store.normalize('sbom-vulnerability-audit', audit.toJSON())
        );

        this.sbomComponent = store.push(
          store.normalize('sbom-component', component.toJSON())
        );
      });

      test('it renders every section by default', async function (assert) {
        await render(sectionsTemplate);

        assert.dom(selectors.reachability).exists();
        assert.dom(selectors.remediation).exists();
        assert.dom(selectors.versions).exists();
        assert.dom(selectors.source).exists();
      });

      test('it hides reachability and remediation when @showReachability is false', async function (assert) {
        this.showReachability = false;

        await render(sectionsTemplate);

        assert.dom(selectors.reachability).doesNotExist();
        assert.dom(selectors.remediation).doesNotExist();
        assert.dom(selectors.versions).exists();
        assert.dom(selectors.source).exists();
      });

      test('it hides versions and source when @showAdvisoryMeta is false', async function (assert) {
        this.showAdvisoryMeta = false;

        await render(sectionsTemplate);

        assert.dom(selectors.versions).doesNotExist();
        assert.dom(selectors.source).doesNotExist();
        assert.dom(selectors.reachability).exists();
      });
    });

    module('source links', function (nestedHooks) {
      nestedHooks.beforeEach(function () {
        const store = this.owner.lookup('service:store');

        this.showReachability = false;

        this.pushVulnerability = (overrides) => {
          const audit = this.server.create('sbom-vulnerability-audit');

          audit.update({
            sb_vulnerability: { ...audit.sb_vulnerability, ...overrides },
          });

          this.sbomVulnerabilityAudit = store.push(
            store.normalize('sbom-vulnerability-audit', audit.toJSON())
          );
        };
      });

      test('it links to both GitHub and NVD when the advisory is in both', async function (assert) {
        this.pushVulnerability({
          vulnerability_id: 'GHSA-qr3x-v97p-42xw',
          source_name: 'GitHub Security Advisory',
          source_url: 'https://github.com/advisories',
          advisories: [
            { title: 'CVE: CVE-2013-4437', url: 'CVE: CVE-2013-4437' },
          ],
        });

        await render(sectionsTemplate);

        assert.dom(selectors.sourceLink).exists({ count: 2 });

        const texts = this.element.querySelectorAll(selectors.sourceText);
        const links = this.element.querySelectorAll(selectors.sourceLink);

        assert
          .dom(texts[0])
          .hasText('GitHub Security Advisory - GHSA-qr3x-v97p-42xw');

        assert
          .dom(links[0])
          .hasAttribute(
            'href',
            'https://github.com/advisories/GHSA-qr3x-v97p-42xw'
          );

        assert.dom(texts[1]).hasText('NVD - CVE-2013-4437');

        assert
          .dom(links[1])
          .hasAttribute(
            'href',
            'https://nvd.nist.gov/vuln/detail/CVE-2013-4437'
          );
      });

      test('it links only to NVD for an NVD-only advisory', async function (assert) {
        this.pushVulnerability({
          vulnerability_id: 'CVE-2012-2969',
          source_name: 'NVD',
          source_url: 'https://nvd.nist.gov',
          advisories: [],
        });

        await render(sectionsTemplate);

        assert.dom(selectors.sourceLink).exists({ count: 1 });
        assert.dom(selectors.sourceText).hasText('NVD - CVE-2012-2969');

        assert
          .dom(selectors.sourceLink)
          .hasAttribute(
            'href',
            'https://nvd.nist.gov/vuln/detail/CVE-2012-2969'
          );
      });
    });
  }
);
