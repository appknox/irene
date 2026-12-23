import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupIntl, t } from 'ember-intl/test-support';
import { find, findAll, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  card: '[data-test-offensiveSecurity-findingDetail-card="techniques"]',
  cardTitle: '[data-test-offensiveSecurity-findingDetail-cardTitle]',
  intro: '[data-test-offensiveSecurity-findingDetail-techniques-intro]',
  panel: '[data-test-offensiveSecurity-findingDetail-techniques-panel]',
  kicker: '[data-test-offensiveSecurity-findingDetail-techniques-kicker]',
  title: '[data-test-offensiveSecurity-findingDetail-techniques-title]',
  subtitle: '[data-test-offensiveSecurity-findingDetail-techniques-subtitle]',
  listLabel: '[data-test-offensiveSecurity-findingDetail-techniques-listLabel]',
  item: '[data-test-offensiveSecurity-findingDetail-techniques-item]',
  itemName: '[data-test-offensiveSecurity-findingDetail-techniques-itemName]',
  itemDescription:
    '[data-test-offensiveSecurity-findingDetail-techniques-itemDescription]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::Techniques @panel={{this.panel}} />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/techniques',
  function (hooks) {
    setupRenderingTest(hooks);
    setupIntl(hooks, 'en');

    test('it renders the detected protection with every technique it implements', async function (assert) {
      const panel = {
        title: 'EFRSDK / PureLiveSDK family',
        subtitle: "Named by the agent from the run's evidence.",
        techniques: [
          {
            name: 'Self-termination on threat',
            description: 'Ends the app when the device looks compromised.',
          },
          { name: 'Root detection' },
        ],
      };

      this.set('panel', panel);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.cardTitle, find(SELECTORS.card))
        .hasText(t('offensiveSecurity.findingDetail.toolsTechniques'));

      assert
        .dom(SELECTORS.intro)
        .hasText(t('offensiveSecurity.findingDetail.toolsTechniquesIntro'));

      assert.strictEqual(findAll(SELECTORS.panel).length, 1);

      assert
        .dom(SELECTORS.kicker)
        .hasText(t('offensiveSecurity.findingDetail.detectedPanel'));

      assert.dom(SELECTORS.title).hasText(panel.title);
      assert.dom(SELECTORS.subtitle).hasText(panel.subtitle);

      assert
        .dom(SELECTORS.listLabel)
        .hasText(t('offensiveSecurity.findingDetail.techniquesImplemented'));

      const items = findAll(SELECTORS.item);

      assert.strictEqual(items.length, 2);

      assert
        .dom(SELECTORS.itemName, items[0])
        .hasText(panel.techniques[0].name);

      assert
        .dom(SELECTORS.itemDescription, items[0])
        .hasText(panel.techniques[0].description);

      assert
        .dom(SELECTORS.itemName, items[1])
        .hasText(panel.techniques[1].name);
      assert.dom(SELECTORS.itemDescription, items[1]).doesNotExist();
    });

    test('it renders only the protection when it lists no techniques', async function (assert) {
      this.set('panel', { title: 'Runtime protection' });

      await render(TEMPLATE);

      assert.dom(SELECTORS.title).hasText('Runtime protection');
      assert.dom(SELECTORS.subtitle).doesNotExist();
      assert.dom(SELECTORS.listLabel).doesNotExist();
      assert.dom(SELECTORS.item).doesNotExist();
    });

    test('it wraps a long class name inside the panel', async function (assert) {
      const name = `reaction-activity ${'com.example.app.ui.common.overlays.'.repeat(6)}ErrorActivity`;

      this.set('panel', {
        title: 'Runtime protection',
        subtitle: `Watched running at ${name}.`,
        techniques: [{ name, description: name }],
      });

      await render(TEMPLATE);

      const panel = find(SELECTORS.panel);

      assert.ok(
        panel.scrollWidth <= panel.clientWidth,
        `the panel's content (${panel.scrollWidth}px) fits its width (${panel.clientWidth}px)`
      );
    });
  }
);
