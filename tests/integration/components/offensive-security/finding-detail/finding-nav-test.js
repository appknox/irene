import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import { selectChoose } from 'ember-power-select/test-support';
import Service from '@ember/service';

import { getAllAkSelectOptions } from 'irene/tests/helpers/mirage-utils';

class RouterStub extends Service {
  lastRoute = null;
  lastModels = [];

  transitionTo(route, ...models) {
    this.lastRoute = route;
    this.lastModels = models;
  }
}

// ─── Selectors ─────────────────────────────────────────────────────────────────

const SELECTORS = {
  nav: '[data-test-offensiveSecurity-findingNav]',
  prev: '[data-test-offensiveSecurity-findingNav-prev]',
  next: '[data-test-offensiveSecurity-findingNav-next]',
  label: '[data-test-offensiveSecurity-findingNav-label]',
  select: '[data-test-offensiveSecurity-findingNav-select]',
  option: (value) =>
    `[data-test-offensiveSecurity-findingNav-option="${value}"]`,
  counter: '[data-test-offensiveSecurity-findingNav-counter]',
};

// ─── Template ──────────────────────────────────────────────────────────────────

const TEMPLATE = hbs`
  <OffensiveSecurity::FindingDetail::FindingNav
    @scan={{this.scan}}
    @finding={{this.finding}}
    @findingId={{this.findingId}}
    @scanId={{this.scanId}}
    @onNavigate={{this.onNavigate}}
  />
`;

// ─── Test suite ────────────────────────────────────────────────────────────────

module(
  'Integration | Component | offensive-security/finding-detail/finding-nav',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(function () {
      this.owner.unregister('service:router');
      this.owner.register('service:router', RouterStub);

      const store = this.owner.lookup('service:store');

      const records = this.server.createList('offsec-finding', 3, {
        check_type: 'root_detection',
        outcome: 'bypassed',
        detected: true,
      });

      const otherGroup = this.server.create('offsec-finding', {
        check_type: 'ssl_pinning',
        outcome: 'bypassed',
        detected: true,
      });

      const scan = this.server.create('offsec-scan', {
        findings: [...records, otherGroup].map((record) => record.toJSON()),
      });

      this.pushFinding = (record) =>
        store.push(store.normalize('offsec-finding', record.toJSON()));

      this.useFinding = (record) =>
        this.setProperties({
          finding: this.pushFinding(record),
          findingId: String(record.id),
        });

      this.setProperties({
        records,
        otherGroup,
        router: this.owner.lookup('service:router'),
        scan: store.push(store.normalize('offsec-scan', scan.toJSON())),
        scanId: String(scan.id),
        navigatedTo: null,
        onNavigate: (findingId) => this.set('navigatedTo', findingId),
      });
    });

    // ─── Visibility ────────────────────────────────────────────────────────────

    test('it hides the pager when there is no scan to page through', async function (assert) {
      this.useFinding(this.records[0]);
      this.set('scan', null);

      await render(TEMPLATE);

      assert.dom(SELECTORS.nav).doesNotExist();
    });

    // ─── Position ──────────────────────────────────────────────────────────────

    test('it shows the position and total for a finding in the middle of its group', async function (assert) {
      this.useFinding(this.records[1]);

      await render(TEMPLATE);

      assert.dom(SELECTORS.label).hasText(t('offensiveSecurity.finding'));

      assert
        .dom(SELECTORS.counter)
        .hasText(t('offensiveSecurity.findingNavOf', { total: '03' }));

      assert.dom(`${SELECTORS.select} ${SELECTORS.option(1)}`).hasText('02');

      assert
        .dom(SELECTORS.prev)
        .hasAria('label', t('offensiveSecurity.previousFinding'))
        .isNotDisabled();

      assert
        .dom(SELECTORS.next)
        .hasAria('label', t('offensiveSecurity.nextFinding'))
        .isNotDisabled();
    });

    test.each(
      'it disables the button past either end of the group',
      [
        [0, true, false],
        [2, false, true],
      ],
      async function (assert, [index, prevDisabled, nextDisabled]) {
        this.useFinding(this.records[index]);

        await render(TEMPLATE);

        assert
          .dom(SELECTORS.prev)
          [prevDisabled ? 'isDisabled' : 'isNotDisabled']();

        assert
          .dom(SELECTORS.next)
          [nextDisabled ? 'isDisabled' : 'isNotDisabled']();
      }
    );

    test('it scopes the pager to the group of the current finding', async function (assert) {
      this.useFinding(this.otherGroup);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.counter)
        .hasText(t('offensiveSecurity.findingNavOf', { total: '01' }));

      assert.dom(SELECTORS.prev).isDisabled();
      assert.dom(SELECTORS.next).isDisabled();
    });

    test('it pages through every finding when the current group has none in the scan', async function (assert) {
      const outside = this.server.create('offsec-finding', {
        check_type: 'debugger_detection',
      });

      this.useFinding(outside);

      await render(TEMPLATE);

      assert
        .dom(SELECTORS.counter)
        .hasText(t('offensiveSecurity.findingNavOf', { total: '04' }));

      assert.dom(SELECTORS.prev).isDisabled();
      assert.dom(SELECTORS.next).isDisabled();
    });

    // ─── Navigation ────────────────────────────────────────────────────────────

    test('next and previous hand the target to onNavigate and change the route', async function (assert) {
      this.useFinding(this.records[1]);

      await render(TEMPLATE);

      assert.strictEqual(this.navigatedTo, null);
      assert.strictEqual(this.router.lastRoute, null);

      await click(SELECTORS.next);

      const nextId = String(this.records[2].id);

      assert.strictEqual(this.navigatedTo, nextId);

      assert.strictEqual(
        this.router.lastRoute,
        'authenticated.offensive-security.finding'
      );

      assert.deepEqual(this.router.lastModels, [this.scanId, nextId]);

      await click(SELECTORS.prev);

      const prevId = String(this.records[0].id);

      assert.strictEqual(this.navigatedTo, prevId);
      assert.deepEqual(this.router.lastModels, [this.scanId, prevId]);
    });

    test('it does not navigate without a scan id', async function (assert) {
      this.useFinding(this.records[1]);
      this.set('scanId', undefined);

      await render(TEMPLATE);

      await click(SELECTORS.next);

      assert.strictEqual(this.navigatedTo, null);
      assert.strictEqual(this.router.lastRoute, null);
    });

    test('the jump select lists every position and moves to the chosen one', async function (assert) {
      this.useFinding(this.records[0]);

      await render(TEMPLATE);

      const options = await getAllAkSelectOptions(SELECTORS.select);

      assert.strictEqual(options.length, this.records.length);

      ['01', '02', '03'].forEach((label, i) => {
        assert.dom(options[i]).hasText(label);
      });

      assert.strictEqual(this.navigatedTo, null);

      await selectChoose(SELECTORS.select, '03');

      const targetId = String(this.records[2].id);

      assert.strictEqual(this.navigatedTo, targetId);
      assert.deepEqual(this.router.lastModels, [this.scanId, targetId]);
    });

    test('choosing the current position does not navigate', async function (assert) {
      this.useFinding(this.records[1]);

      await render(TEMPLATE);

      await selectChoose(SELECTORS.select, '02');

      assert.strictEqual(this.navigatedTo, null);
      assert.strictEqual(this.router.lastRoute, null);
    });
  }
);
