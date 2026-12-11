import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { module, test } from 'qunit';

// ─── Selectors ───
const selectors = {
  root: '[data-test-sbomComponentVulnerabilities-reachabilityTargets]',
  alsoAffectedToggle:
    '[data-test-sbomComponentVulnerabilities-reachabilityTargetsToggle="alsoAffected"]',
  alsoAffected: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityTargetsRow="alsoAffected-${index}"]`,
  unknownToggle:
    '[data-test-sbomComponentVulnerabilities-reachabilityTargetsToggle="unknown"]',
  unknown: (index) =>
    `[data-test-sbomComponentVulnerabilities-reachabilityTargetsRow="unknown-${index}"]`,
};

const TEMPLATE = hbs`
  <Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Reachability::Targets
    @finding={{this.finding}}
  />
`;

module(
  'Integration | Component | sbom/component-details/vulnerabilities/detail-wrapper/reachability/targets',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      const store = this.owner.lookup('service:store');

      this.buildFinding = (trait, overrides = {}) => {
        const audit = this.server.create('sbom-vulnerability-audit', trait);

        audit.update({ reachability: { ...audit.reachability, ...overrides } });

        return store.push(
          store.normalize('sbom-vulnerability-audit', audit.toJSON())
        ).reachability;
      };
    });

    // ─── Empty ────────────────────────────────────────────────────────────────
    test('it renders nothing without targets', async function (assert) {
      this.finding = this.buildFinding('unknown', { targets: [] });

      await render(TEMPLATE);

      assert.dom(selectors.root).doesNotExist();
    });

    // ─── Path found ───────────────────────────────────────────────────────────
    test('it splits targets on has_witness and collapses the uncalled ones', async function (assert) {
      this.finding = this.buildFinding('confirmedReachable', {
        targets: [
          { label: 'Lcom/example/Parser;->parse()', has_witness: true },
          { label: 'Lcom/example/Parser;->mapObject()', has_witness: false },
          { label: 'Lcom/example/Parser;->readTree()', has_witness: false },
        ],
      });

      await render(TEMPLATE);

      // The called target is already the vulnerable step in the call path.
      assert.dom(selectors.root).doesNotIncludeText('Parser.parse()');

      assert
        .dom(selectors.alsoAffectedToggle)
        .hasText(
          t('sbomModule.reachability.alsoAffectedNotCalled', { count: 2 })
        )
        .hasAttribute('aria-expanded', 'false');

      assert.dom(selectors.alsoAffected(0)).doesNotExist();

      await click(selectors.alsoAffectedToggle);

      assert
        .dom(selectors.alsoAffectedToggle)
        .hasAttribute('aria-expanded', 'true');
      assert
        .dom(selectors.alsoAffected(0))
        .hasText('com.example.Parser.mapObject()');
      assert
        .dom(selectors.alsoAffected(1))
        .hasText('com.example.Parser.readTree()');
      assert.dom(selectors.alsoAffected(2)).doesNotExist();

      await click(selectors.alsoAffectedToggle);

      assert.dom(selectors.alsoAffected(0)).doesNotExist();
    });

    test('it keeps the headline target out of the uncalled list when has_witness is absent', async function (assert) {
      this.finding = this.buildFinding('confirmedReachable', {
        witness_path: [
          {
            caller: 'Lcom/example/MainActivity;->onCreate()',
            callee: 'Lcom/example/Parser;->parse()',
          },
        ],
        targets: [
          { label: 'Lcom/example/Parser;->parse()' },
          { label: 'Lcom/example/Parser;->mapObject()' },
        ],
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.alsoAffectedToggle)
        .hasText(
          t('sbomModule.reachability.alsoAffectedNotCalled', { count: 1 })
        );

      await click(selectors.alsoAffectedToggle);

      assert
        .dom(selectors.alsoAffected(0))
        .hasText('com.example.Parser.mapObject()');
      assert.dom(selectors.alsoAffected(1)).doesNotExist();
    });

    // ─── No path found ────────────────────────────────────────────────────────
    test('it calls nothing out when the payload has no path and no flags', async function (assert) {
      this.finding = this.buildFinding('noPathFound', {
        witness_path: [],
        targets: [{ label: 'Lcom/example/Parser;->parse()' }],
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.alsoAffectedToggle)
        .hasText(
          t('sbomModule.reachability.alsoAffectedNotCalled', { count: 1 })
        );
      assert.dom(selectors.unknownToggle).doesNotExist();
    });

    // ─── Unknown call status ──────────────────────────────────────────────────
    test('it lists inconclusive targets once, with an unknown call status', async function (assert) {
      this.finding = this.buildFinding('unknown', {
        witness_path: [],
        targets: [
          { label: 'Lorg/apache/commons/io/input/XmlStreamReader;-><init>()' },
          { label: 'Lcom/example/Parser;->parse()', has_witness: true },
        ],
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.unknownToggle)
        .hasText(t('sbomModule.reachability.callStatusUnknown', { count: 2 }))
        .hasAttribute('aria-expanded', 'true');

      assert
        .dom(selectors.unknown(0))
        .hasText(
          'org.apache.commons.io.input.XmlStreamReader.XmlStreamReader()'
        );
      assert.dom(selectors.unknown(1)).hasText('com.example.Parser.parse()');

      assert.dom(selectors.alsoAffectedToggle).doesNotExist();

      await click(selectors.unknownToggle);

      assert.dom(selectors.unknown(0)).doesNotExist();
    });

    test('it lists untraced potential targets with an unknown call status', async function (assert) {
      this.finding = this.buildFinding('potential', {
        witness_path: [],
        targets: [{ label: 'Lcom/example/Parser;->parse()' }],
      });

      await render(TEMPLATE);

      assert.dom(selectors.unknown(0)).hasText('com.example.Parser.parse()');
      assert.dom(selectors.alsoAffectedToggle).doesNotExist();
    });
  }
);
