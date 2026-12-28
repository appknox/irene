import { module, test } from 'qunit';
import { setupRenderingTest } from 'ember-qunit';
import { setupMirage } from 'ember-cli-mirage/test-support';
import { setupIntl, t } from 'ember-intl/test-support';
import { click, fillIn, render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';

import ENUMS from 'irene/enums';
import { riskText } from 'irene/helpers/risk-text';
import { chooseAkSelectOption } from 'irene/tests/helpers/mirage-utils';

// ─── Selectors ─────────────────────────────────────────────────────────────────
const selectors = {
  pendingBanner:
    '[data-test-analysisRisk-overrideEditDrawer-pendingRequestDetails-banner]',
  pendingRequestedDetailsTitle:
    '[data-test-analysisRisk-overrideEditDrawer-pendingRequestDetails-requestedDetailsTitle]',
  pendingApproveBtn:
    '[data-test-analysisRisk-overrideEditDrawer-pendingRequestDetails-approveBtn]',
  detailsOverriddenAsTitle:
    '[data-test-analysisRisk-overrideEditDrawer-overrideDetails-overriddenAsTitle]',
  formOverrideToLabel:
    '[data-test-analysisRisk-overrideEditDrawer-overrideForm-overrideToLabel]',
  formSaveBtn:
    '[data-test-analysisRisk-overrideEditDrawer-overrideForm-saveBtn]',
  slaNote: '[data-test-analysisRisk-overrideEditDrawer-slaNote]',
  formOverrideToSelect:
    '[data-test-analysisRisk-overrideEditDrawer-overrideForm-overrideToSelect]',
  formCommentInput:
    '[data-test-analysisRisk-overrideEditDrawer-overrideForm-commentInput]',
  formSuccessMsg:
    '[data-test-analysisRisk-overrideEditDrawer-overrideForm-successMsg]',
  detailsResetBtn:
    '[data-test-analysisRisk-overrideEditDrawer-overrideDetails-resetBtn]',
  resetConfirmTitle:
    '[data-test-analysisDetails-editAnalysis-resetConfirm-confirmTitle]',
  resetSuccessMsg:
    '[data-test-analysisDetails-editAnalysis-resetConfirm-successMsg]',
  resetAction: (label) =>
    `[data-test-analysisDetails-editAnalysis-resetConfirm-resetAction="${label}"]`,
};

// ─── Template ──────────────────────────────────────────────────────────────────
const TEMPLATE = hbs`<AnalysisRisk::OverrideEditDrawer::Content
  @dataModel={{this.dataModel}}
  @setAppBarData={{this.setAppBarData}}
  @drawerCloseHandler={{this.drawerCloseHandler}}
/>`;

const RESET_CONFIRM_COMPONENT =
  'file-details/vulnerability-analysis-details/edit-analysis-button/reset-confirm';

module(
  'Integration | Component | analysis-risk/override-edit-drawer/content',
  function (hooks) {
    setupRenderingTest(hooks);
    setupMirage(hooks);
    setupIntl(hooks, 'en');

    hooks.beforeEach(async function () {
      this.server.createList('organization', 1);

      this.server.createList('organization-me', 1, {
        is_owner: true,
        is_admin: true,
      });

      this.server.get('/organizations/:id/me', (schema, req) =>
        schema.organizationMes.find(`${req.params.id}`)?.toJSON()
      );

      // The nested risk tag resolves the viewer's role against the org.
      await this.owner.lookup('service:organization').load();

      const store = this.owner.lookup('service:store');

      const pushOverrideRequest = (trait = 'pending') => {
        const record = this.server.create('analysis-override-request', trait);

        return store.push(
          store.normalize('analysis-override-request', record.toJSON())
        );
      };

      const buildDataModel = (extra = {}) => ({
        vulnerabilityName: 'Insecure Data Storage',
        computedRisk: ENUMS.RISK.CRITICAL,
        risk: ENUMS.RISK.CRITICAL,
        status: ENUMS.ANALYSIS.COMPLETED,
        overrideCriteriaOptions: [
          { label: t('currentFileOnly'), value: 'current_file' },
        ],
        ...extra,
      });

      this.server.create('organization-vulnerability-sla', 'withEnabled', {
        id: '1',
      });

      this.server.get('/organizations/:id/vulnerability-sla', (schema) =>
        schema.organizationVulnerabilitySlas.find('1').toJSON()
      );

      const pushAnalysis = () => {
        const vulnerabilityRecord = this.server.create('vulnerability');

        const vulnerability = store.push(
          store.normalize('vulnerability', {
            attributes: vulnerabilityRecord.toJSON(),
            id: vulnerabilityRecord.id,
            type: 'vulnerability',
          })
        );

        const analysisRecord = this.server.create('analysis', {
          vulnerability: vulnerability.id,
        });

        return store.push(store.normalize('analysis', analysisRecord.toJSON()));
      };

      this.setProperties({
        pushOverrideRequest,
        pushAnalysis,
        buildDataModel,
        setAppBarData: () => {},
        drawerCloseHandler: () => {},
        saveCalledWith: null,
        resetCalledWith: null,
      });
    });

    // ─── Active component selection ──────────────────────────────────────────
    test('a pending override request renders the pending request details', async function (assert) {
      this.dataModel = this.buildDataModel({
        pendingOverrideRequest: this.pushOverrideRequest(),
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.pendingRequestedDetailsTitle)
        .hasText(t('editAnalysisRequest.requestedDetails'));

      assert.dom(selectors.detailsOverriddenAsTitle).doesNotExist();
      assert.dom(selectors.formOverrideToLabel).doesNotExist();
    });

    test('an overridden analysis without a pending request renders the override details', async function (assert) {
      this.dataModel = this.buildDataModel({
        isOverridden: true,
        overriddenRisk: ENUMS.RISK.LOW,
        overriddenRiskComment: 'Accepted risk',
        overrideCriteria: 'current_file',
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.detailsOverriddenAsTitle)
        .hasText(t('editOverrideVulnerability.overriddenAs'));

      assert.dom(selectors.formOverrideToLabel).doesNotExist();
      assert.dom(selectors.pendingRequestedDetailsTitle).doesNotExist();
    });

    test('a non-overridden analysis without a pending request renders the override form', async function (assert) {
      this.dataModel = this.buildDataModel({ isOverridden: false });

      await render(TEMPLATE);

      assert
        .dom(selectors.formOverrideToLabel)
        .hasText(t('editOverrideVulnerability.overrideTo'));

      assert.dom(selectors.detailsOverriddenAsTitle).doesNotExist();
      assert.dom(selectors.pendingRequestedDetailsTitle).doesNotExist();
    });

    // ─── Pending banner ──────────────────────────────────────────────────────
    test('a pending request without an approve handler shows the pending banner', async function (assert) {
      this.dataModel = this.buildDataModel({
        pendingOverrideRequest: this.pushOverrideRequest(),
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.pendingBanner)
        .hasText(t('editAnalysisRequest.pendingStatus'));
    });

    test('a pending request in the approval view hides the pending banner', async function (assert) {
      this.dataModel = this.buildDataModel({
        pendingOverrideRequest: this.pushOverrideRequest(),
        approveOverrideHandler: () => {},
        rejectOverrideHandler: () => {},
      });

      await render(TEMPLATE);

      assert.dom(selectors.pendingBanner).doesNotExist();
      assert.dom(selectors.pendingApproveBtn).hasText(t('approve'));
    });

    test('an approved override request hides the pending banner', async function (assert) {
      this.dataModel = this.buildDataModel({
        pendingOverrideRequest: this.pushOverrideRequest('approved'),
        isOverridden: true,
        overriddenRisk: ENUMS.RISK.LOW,
        overriddenRiskComment: 'Accepted risk',
        overrideCriteria: 'current_file',
      });

      await render(TEMPLATE);

      assert.dom(selectors.pendingBanner).doesNotExist();

      assert
        .dom(selectors.detailsOverriddenAsTitle)
        .hasText(t('editOverrideVulnerability.overriddenAs'));
    });

    // ─── SLA note ────────────────────────────────────────────────────────────
    test('the SLA note renders below the override form', async function (assert) {
      this.dataModel = this.buildDataModel({ isOverridden: false });

      await render(TEMPLATE);

      assert
        .dom(selectors.slaNote)
        .hasText(`${t('note')} - ${t('editOverrideVulnerability.slaNote')}`);

      const saveBtn = document.querySelector(selectors.formSaveBtn);
      const note = document.querySelector(selectors.slaNote);

      assert.true(
        Boolean(
          saveBtn.compareDocumentPosition(note) &
          Node.DOCUMENT_POSITION_FOLLOWING
        ),
        'the note is rendered after the form actions'
      );
    });

    test('the SLA note is hidden outside the override form', async function (assert) {
      this.dataModel = this.buildDataModel({
        isOverridden: true,
        overriddenRisk: ENUMS.RISK.LOW,
        overriddenRiskComment: 'Accepted risk',
        overrideCriteria: 'current_file',
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.detailsOverriddenAsTitle)
        .hasText(t('editOverrideVulnerability.overriddenAs'));

      assert.dom(selectors.slaNote).doesNotExist();
    });

    test('the SLA note is hidden on the override success screen', async function (assert) {
      this.dataModel = this.buildDataModel({
        isOverridden: false,
        model: this.pushAnalysis(),
        overrideSuccessMessage: 'Severity overridden',
        editSaveOverrideHandler: (...args) => this.set('saveCalledWith', args),
      });

      await render(TEMPLATE);

      assert
        .dom(selectors.slaNote)
        .hasText(`${t('note')} - ${t('editOverrideVulnerability.slaNote')}`);

      assert.strictEqual(this.saveCalledWith, null);

      await chooseAkSelectOption({
        selectTriggerClass: selectors.formOverrideToSelect,
        labelToSelect: t(riskText([ENUMS.RISK.LOW])),
      });

      await fillIn(selectors.formCommentInput, 'Accepted risk');
      await click(selectors.formSaveBtn);

      assert.deepEqual(this.saveCalledWith, [
        ENUMS.RISK.LOW,
        'Accepted risk',
        false,
        false,
      ]);

      assert.dom(selectors.formSuccessMsg).hasText('Severity overridden');
      assert.dom(selectors.slaNote).doesNotExist();
    });

    test('the SLA note warns on the reset override confirmation, not after it', async function (assert) {
      this.dataModel = this.buildDataModel({
        isOverridden: true,
        overriddenRisk: ENUMS.RISK.LOW,
        overriddenRiskComment: 'Accepted risk',
        overrideCriteria: 'current_file',
        model: this.pushAnalysis(),
        resetConfirmComponent: RESET_CONFIRM_COMPONENT,
        resetOverrideHandler: (all) => this.set('resetCalledWith', all),
      });

      await render(TEMPLATE);

      assert.dom(selectors.slaNote).doesNotExist();

      await click(selectors.detailsResetBtn);

      assert
        .dom(selectors.resetConfirmTitle)
        .hasText(t('fileAnalysisDetails.currentFileResetConfirmTitle'));

      assert
        .dom(selectors.slaNote)
        .hasText(`${t('note')} - ${t('editOverrideVulnerability.slaNote')}`);

      assert.strictEqual(this.resetCalledWith, null);

      await click(selectors.resetAction(t('yes')));

      assert.false(this.resetCalledWith);

      assert
        .dom(selectors.resetSuccessMsg)
        .hasText(t('fileAnalysisDetails.currentFileResetSuccessMessage'));

      assert.dom(selectors.slaNote).doesNotExist();
    });
  }
);
