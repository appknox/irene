import Component from '@glimmer/component';
import { service } from '@ember/service';
import { task } from 'ember-concurrency';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { isEmpty } from '@ember/utils';

import ENV from 'irene/config/environment';
import ENUMS from 'irene/enums';
import parseError from 'irene/utils/parse-error';
import { getIOSManualDeviceVersionParams } from 'irene/utils/dynamic-scan-device';

import type IntlService from 'ember-intl/services/intl';
import type Store from 'ember-data/store';

import type { DsPreferenceContext } from 'irene/components/ds-preference-provider';
import type FileModel from 'irene/models/file';
import type AvailableManualDeviceModel from 'irene/models/available-manual-device';
import type IreneAjaxService from 'irene/services/ajax';
import type DynamicScanService from 'irene/services/dynamic-scan';
import type AnalyticsService from 'irene/services/analytics';
import type OrganizationService from 'irene/services/organization';
import type LoggerService from 'irene/services/logger';

export interface FileDetailsDynamicScanActionDrawerSignature {
  Args: {
    dpContext: DsPreferenceContext;
    onClose: () => void;
    file: FileModel;
    isAutomatedScan?: boolean;
    reloadLatestDsScan?: () => void;
  };
}

export default class FileDetailsDynamicScanActionDrawerComponent extends Component<FileDetailsDynamicScanActionDrawerSignature> {
  @service declare intl: IntlService;
  @service declare ajax: IreneAjaxService;
  @service declare store: Store;
  @service declare analytics: AnalyticsService;
  @service declare organization: OrganizationService;
  @service declare logger: LoggerService;
  @service('dynamic-scan') declare dynamicScanService: DynamicScanService;
  @service('notifications') declare notify: NotificationService;

  @tracked isApiCaptureEnabled = false;
  @tracked isApiCaptureLocked = false;
  @tracked availableManualDevices: AvailableManualDeviceModel[] = [];
  @tracked selectedAvailableManualDeviceIdentifier: string | null = null;

  constructor(
    owner: unknown,
    args: FileDetailsDynamicScanActionDrawerSignature['Args']
  ) {
    super(owner, args);

    if (!this.args.isAutomatedScan) {
      this.fetchAvailableManualDevices.perform();
      this.fetchApiScanAutomationPreference.perform();
    }
  }

  get file() {
    return this.args.file;
  }

  get tStartingScan() {
    return this.intl.t('startingScan');
  }

  get tPleaseTryAgain() {
    return this.intl.t('pleaseTryAgain');
  }

  get hasApiScanFeature() {
    return Boolean(this.organization.selected?.features?.automated_apiscan);
  }

  get disableCloseDastModal() {
    return this.startDynamicScan.isRunning;
  }

  get dsManualDeviceIdentifier() {
    return this.args.dpContext.dsManualDevicePreference
      ?.dsManualDeviceIdentifier;
  }

  get selectedManualDeviceIsInAvailableDeviceList() {
    return (
      this.availableManualDevices?.findIndex(
        (d) => d.deviceIdentifier === this.dsManualDeviceIdentifier
      ) !== -1
    );
  }

  get selectedManualDeviceIsFromAvailableDeviceTable() {
    return (
      this.selectedAvailableManualDeviceIdentifier ===
      this.dsManualDeviceIdentifier
    );
  }

  get enableStartDynamicScanBtn() {
    const { isAutomatedScan, dpContext } = this.args;

    if (!isAutomatedScan) {
      const anyDeviceSelection = ENUMS.DS_MANUAL_DEVICE_SELECTION.ANY_DEVICE;

      const specificDeviceSelection =
        ENUMS.DS_MANUAL_DEVICE_SELECTION.SPECIFIC_DEVICE;

      const dsManualDeviceSelection =
        dpContext.dsManualDevicePreference?.dsManualDeviceSelection;

      return (
        dsManualDeviceSelection === anyDeviceSelection ||
        (specificDeviceSelection === dsManualDeviceSelection &&
          !isEmpty(this.dsManualDeviceIdentifier) &&
          (this.selectedManualDeviceIsInAvailableDeviceList ||
            this.selectedManualDeviceIsFromAvailableDeviceTable))
      );
    }

    return true;
  }

  @action
  handleSelectedManualDeviceAvailable(deviceIdentifier: string) {
    this.selectedAvailableManualDeviceIdentifier = deviceIdentifier || null;
  }

  @action
  handleApiCaptureChange(_: Event, checked: boolean) {
    if (this.isApiCaptureLocked) {
      return;
    }

    this.isApiCaptureEnabled = !!checked;
  }

  @action
  runDynamicScan() {
    this.startDynamicScan.perform();
  }

  fetchAvailableManualDevices = task(async () => {
    try {
      const adapter = this.store.adapterFor('available-manual-device');

      adapter.setNestedUrlNamespace(
        this.args.file.project?.get('id') as string
      );

      const devices = await this.store.query('available-manual-device', {
        ...getIOSManualDeviceVersionParams(this.file),
      });

      this.availableManualDevices = devices.slice();

      if (
        this.selectedAvailableManualDeviceIdentifier &&
        !this.availableManualDevices.some(
          (device) =>
            device.deviceIdentifier ===
            this.selectedAvailableManualDeviceIdentifier
        )
      ) {
        this.selectedAvailableManualDeviceIdentifier = null;
      }
    } catch (error) {
      const err = error as AdapterError;
      const errorStatus = err.errors?.[0]?.status;
      const isRateLimitError = Number(errorStatus) === 429;

      if (!isRateLimitError) {
        this.notify.error(this.intl.t('errorFetchingAvailableDevices'));
      }
    }
  });

  // API Scan Automation scans the APIs a DAST captures, so capture stays on
  fetchApiScanAutomationPreference = task(async () => {
    const profileId = this.file.project?.get('activeProfileId');

    if (!this.hasApiScanFeature || !profileId) {
      return;
    }

    try {
      const adapter = this.store.adapterFor('apiscan-automation-preference');
      adapter.setNestedUrlNamespace(String(profileId));

      const preference = await this.store.queryRecord(
        'apiscan-automation-preference',
        {}
      );

      if (preference.apiScanAutomationEnabled) {
        this.isApiCaptureEnabled = true;
        this.isApiCaptureLocked = true;
      }
    } catch (error) {
      // Without the preference the toggle stays editable, as before
      this.logger.error(parseError(error));
    }
  });

  startDynamicScan = task(async () => {
    try {
      const mode = this.args.isAutomatedScan
        ? ENUMS.DYNAMIC_MODE.AUTOMATED
        : ENUMS.DYNAMIC_MODE.MANUAL;

      const data = {
        mode,
        enable_api_capture: this.isApiCaptureEnabled,
      };

      const dynamicUrl = [
        ENV.endpoints['files'],
        this.file.id,
        ENV.endpoints['dynamicscans'],
      ].join('/');

      await this.ajax.post(dynamicUrl, {
        namespace: ENV.namespace_v2,
        data,
      });

      this.args.reloadLatestDsScan?.();
      this.args.onClose();
      this.notify.success(this.tStartingScan);

      this.analytics.track({
        name: 'DYNAMIC_SCAN_START_EVENT',
        properties: {
          feature: 'start_dynamic_scan',
          fileId: this.file.id,
          projectId: this.file.project?.get('id'),
          scanMode: this.args.isAutomatedScan
            ? ENUMS.DYNAMIC_MODE.AUTOMATED
            : ENUMS.DYNAMIC_MODE.MANUAL,
          apiCaptureEnabled: this.isApiCaptureEnabled,
        },
      });

      // Poll the dynamic scan status if the project org is different from the selected org
      // Only necessary for the case where the file is being accessed by a superuser
      await this.dynamicScanService.pollDynamicScanStatusForSuperUser({
        file: this.file,
        isAutomatedScan: this.args.isAutomatedScan,
      });
    } catch (error) {
      this.notify.error(parseError(error, this.tPleaseTryAgain));
    }
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'FileDetails::DynamicScan::Action::Drawer': typeof FileDetailsDynamicScanActionDrawerComponent;
  }
}
