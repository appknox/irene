import Service from '@ember/service';
import { module, test } from 'qunit';
import { setupTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';

import ENV from 'irene/config/environment';

class NotificationsStub extends Service {
  errorMsg = null;
  errorOptions = null;

  error(msg, options) {
    this.errorMsg = msg;
    this.errorOptions = options;
  }

  success() {
    // Unused by these tests.
  }

  info() {
    // Unused by these tests.
  }

  setDefaultAutoClear() {
    // Unused by these tests.
  }
}

module('Unit | Service | sbom-scan-details', function (hooks) {
  setupTest(hooks);
  setupMirage(hooks);

  hooks.beforeEach(function () {
    this.owner.register('service:notifications', NotificationsStub);

    this.notify = this.owner.lookup('service:notifications');
    this.service = this.owner.lookup('service:sbom-scan-details');
  });

  // ─── Defaults ──────────────────────────────────────────────────────────────

  test('it starts in tree view with no filters applied', function (assert) {
    assert.strictEqual(this.service.viewType, 'tree');
    assert.strictEqual(this.service.searchQuery, '');
    assert.strictEqual(this.service.selectedDependencyType, null);
    assert.strictEqual(this.service.selectedComponentType, -1);
    assert.strictEqual(this.service.selectedReachability, null);
    assert.false(this.service.onlyReachable);
    assert.false(this.service.isAnyFilterApplied);
  });

  // ─── Filter flags ──────────────────────────────────────────────────────────

  test.each(
    'isAnyFilterApplied reflects each applicable filter',
    [
      [{ component_query: 'okhttp' }, true],
      [{ component_query: '   ' }, false],
      [{ dependency_type: 'true' }, true],
      [{ dependency_type: 'false' }, true],
      [{ component_type: 0 }, true],
      [{ component_type: -1 }, false],
      [{ reachability: 'CONFIRMED_REACHABLE' }, true],
      [{ reachability: null }, false],
    ],
    function (assert, [query, expected]) {
      this.service.setQueryData(query);

      assert.strictEqual(this.service.isAnyFilterApplied, expected);
    }
  );

  test('isEmptyAndNoFilterApplied is true only with zero components and no filter', function (assert) {
    assert.true(this.service.isEmptyAndNoFilterApplied);

    this.service.setQueryData({ reachability: 'POTENTIAL_REACHABLE' });
    assert.false(this.service.isEmptyAndNoFilterApplied);

    this.service.setQueryData({ reachability: null });
    this.service.sbomComponentsCount = 4;
    assert.false(this.service.isEmptyAndNoFilterApplied);
  });

  // ─── setLimitOffset / setQueryData ─────────────────────────────────────────

  test('setLimitOffset keeps omitted values', function (assert) {
    this.service.setLimitOffset({ limit: 50 });
    assert.strictEqual(this.service.limit, 50);
    assert.strictEqual(this.service.offset, 0);

    this.service.setLimitOffset({ offset: 100 });
    assert.strictEqual(this.service.limit, 50);
    assert.strictEqual(this.service.offset, 100);
  });

  test('setQueryData maps query params to filter state', function (assert) {
    this.service.setQueryData({
      view_type: 'list',
      component_query: 'okhttp',
      component_type: 2,
      dependency_type: 'true',
      is_ai_component: 'false',
      ai_artifact_class: 'model',
      ai_confidence: 'high',
      ordering: '-name',
      reachability: 'CONFIRMED_REACHABLE',
    });

    assert.strictEqual(this.service.viewType, 'list');
    assert.strictEqual(this.service.searchQuery, 'okhttp');
    assert.strictEqual(this.service.selectedComponentType, 2);
    assert.true(this.service.selectedDependencyType);
    assert.false(this.service.isAiComponentFilter);
    assert.strictEqual(this.service.selectedAiArtifactClass, 'model');
    assert.strictEqual(this.service.selectedAiConfidence, 'high');
    assert.strictEqual(this.service.ordering, '-name');
    assert.strictEqual(
      this.service.selectedReachability,
      'CONFIRMED_REACHABLE'
    );
  });

  test('setQueryData leaves omitted keys untouched and clears null ones', function (assert) {
    this.service.setQueryData({
      dependency_type: 'true',
      is_ai_component: 'true',
      reachability: 'UNKNOWN',
    });

    this.service.setQueryData({ is_ai_component: null, reachability: null });

    assert.true(this.service.selectedDependencyType);
    assert.strictEqual(this.service.isAiComponentFilter, null);
    assert.strictEqual(this.service.selectedReachability, null);
  });

  // ─── fetch ─────────────────────────────────────────────────────────────────

  test('reload queries the tree view with only paging params', async function (assert) {
    const sbomFile = this.server.create('sbom-file');
    const requests = [];

    this.server.get('/v2/sb_files/:id/sb_file_components', (_, req) => {
      requests.push(req.queryParams);

      return { count: 0, next: null, previous: null, results: [] };
    });

    this.service.setQueryData({
      sbomFile: { id: sbomFile.id },
      component_query: 'okhttp',
    });

    await this.service.reload();

    assert.strictEqual(requests.length, 1);
    assert.strictEqual(requests[0].type, '1');
    assert.strictEqual(requests[0].limit, '25');
    assert.strictEqual(requests[0].offset, '0');
    assert.strictEqual(requests[0].q, undefined);
    assert.strictEqual(this.service.sbomComponentsCount, 0);
  });

  test('reload in list view sends the applied filters', async function (assert) {
    const sbomFile = this.server.create('sbom-file');
    const requests = [];

    this.server.get('/v2/sb_files/:id/sb_file_components', (_, req) => {
      requests.push(req.queryParams);

      return { count: 0, next: null, previous: null, results: [] };
    });

    this.service.onlyReachable = true;

    this.service.setQueryData({
      sbomFile: { id: sbomFile.id },
      view_type: 'list',
      component_query: ' okhttp ',
      dependency_type: 'true',
      reachability: 'CONFIRMED_REACHABLE',
    });

    await this.service.reload();

    assert.strictEqual(requests[0].type, undefined);
    assert.strictEqual(requests[0].q, 'okhttp');
    assert.strictEqual(requests[0].is_dependency, 'true');
    assert.strictEqual(requests[0].reachability, 'CONFIRMED_REACHABLE');
    assert.strictEqual(requests[0].has_reachability, 'true');
  });

  test('a failed reload clears the list and notifies', async function (assert) {
    const sbomFile = this.server.create('sbom-file');

    this.server.get('/v2/sb_files/:id/sb_file_components', () => ({}), 500);

    this.service.sbomComponentsCount = 7;
    this.service.setQueryData({ sbomFile: { id: sbomFile.id } });

    await this.service.reload();

    assert.strictEqual(this.service.sbomComponentList, undefined);
    assert.strictEqual(this.service.sbomComponentsCount, 0);

    assert.strictEqual(
      this.notify.errorMsg,
      'Failed to load SBOM components. Please try again later.'
    );

    assert.strictEqual(this.notify.errorOptions, ENV.notifications);
  });
});
