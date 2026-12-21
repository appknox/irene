import Component from '@glimmer/component';
import { task } from 'ember-concurrency';

import type { AkChipColor } from 'irene/components/ak-chip';
import type CapturedApiModel from 'irene/models/capturedapi';

const METHOD_CHIP_COLORS: Record<string, AkChipColor> = {
  GET: 'info',
  POST: 'success',
  PUT: 'warn',
  PATCH: 'secondary',
  DELETE: 'error',
};

export interface FileDetailsApiScanCapturedApiOverviewSignature {
  Args: {
    capturedApi: CapturedApiModel;
    toggleApi: () => Promise<void>;
    disableToggleApi: boolean;
  };
}

export default class FileDetailsApiScanCapturedApiOverviewComponent extends Component<FileDetailsApiScanCapturedApiOverviewSignature> {
  // Chip color for the captured API's HTTP method; unknown methods use the default color
  get methodChipColor(): AkChipColor {
    const method = this.args.capturedApi.request?.method ?? '';

    return METHOD_CHIP_COLORS[method.toUpperCase()] ?? 'default';
  }

  get disableToggleApi() {
    return this.args.disableToggleApi || this.handleToggleApi.isRunning;
  }

  handleToggleApi = task(async () => {
    await this.args.toggleApi();
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'FileDetails::ApiScan::CapturedApis::Overview': typeof FileDetailsApiScanCapturedApiOverviewComponent;
  }
}
