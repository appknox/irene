import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { task } from 'ember-concurrency';
import type Store from '@ember-data/store';
import type IntlService from 'ember-intl/services/intl';

import parseError from 'irene/utils/parse-error';
import type OffsecFindingModel from 'irene/models/offsec-finding';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type OffsecScanAdapter from 'irene/adapters/offsec-scan';

export interface OffensiveSecurityFindingDetailBypassArtifactsSignature {
  Element: HTMLElement;
  Args: {
    finding: OffsecFindingModel;
    scan?: OffsecScanModel | null;
    scanId?: string;
    /** The target app's package, used to name the download when the scan has no app name. */
    packageName: string;
  };
}

const DEFAULT_PATCHED_APK = 'patched.apk';

export default class OffensiveSecurityFindingDetailBypassArtifactsComponent extends Component<OffensiveSecurityFindingDetailBypassArtifactsSignature> {
  @service declare store: Store;
  @service declare intl: IntlService;
  @service('browser/window') declare window: Window;
  @service('browser/document') declare document: Document;
  @service('notifications') declare notify: NotificationService;

  get smaliPatch(): Record<string, unknown> | null {
    const raw = this.args.finding.detail?.['smali_patch'];

    return raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : null;
  }

  get smaliPatchText(): string {
    const patch = this.smaliPatch;
    const diff = patch?.['diff'] ?? patch?.['new_body'];

    return typeof diff === 'string' ? diff : '';
  }

  get smaliPatchPath(): string {
    const path = this.smaliPatch?.['path'];

    return typeof path === 'string' ? path : '';
  }

  get patchedApkServerName(): string {
    const raw = this.args.finding.detail?.['patched_apk'];
    const name =
      raw && typeof raw === 'object'
        ? (raw as Record<string, unknown>)['name']
        : undefined;

    return typeof name === 'string' && name ? name : DEFAULT_PATCHED_APK;
  }

  get patchedApkBaseName(): string {
    const { scan } = this.args;
    const candidate =
      scan?.appName ||
      scan?.displayName ||
      scan?.fileName ||
      this.args.packageName ||
      '';

    return candidate
      .replace(/\.(apk|ipa|aab|zip)$/i, '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+/, '')
      .replace(/_+$/, '');
  }

  get patchedApkName(): string {
    const base = this.patchedApkBaseName;

    if (base) {
      return `${base}_patch.apk`;
    }

    const serverName = this.patchedApkServerName;

    return serverName === DEFAULT_PATCHED_APK ? 'patch.apk' : serverName;
  }

  get hasPatchedApk() {
    return (
      Boolean(this.args.finding.detail?.['patched_apk']) &&
      Boolean(this.args.scanId)
    );
  }

  get hasArtifacts() {
    return Boolean(this.smaliPatch) || this.hasPatchedApk;
  }

  // The finding's own url, then the scan's artifact list, when the download-url endpoint gives none.
  fallbackDownloadUrl(serverName: string, fileName: string): string {
    const raw = this.args.finding.detail?.['patched_apk'];

    if (raw && typeof raw === 'object') {
      const record = raw as Record<string, unknown>;
      const url = record['download_url'] || record['url'];

      if (typeof url === 'string' && url) {
        return url;
      }
    }

    const matched = this.args.scan?.artifacts?.find(
      (artifact) =>
        artifact.name === serverName ||
        artifact.name === fileName ||
        artifact.name === DEFAULT_PATCHED_APK
    );

    return matched?.download_url ?? '';
  }

  clickDownloadLink(href: string, fileName: string): HTMLAnchorElement {
    const link = this.document.createElement('a');

    link.style.display = 'none';
    link.href = href;
    link.download = fileName;
    this.document.body.appendChild(link);
    link.click();

    return link;
  }

  // Fetched as a blob so the browser keeps the file name; a cross-origin url it cannot fetch opens directly.
  async triggerFileDownload(url: string, fileName: string): Promise<void> {
    try {
      const response = await this.window.fetch(url);

      if (response.ok) {
        const blobUrl = URL.createObjectURL(await response.blob());
        const link = this.clickDownloadLink(blobUrl, fileName);

        this.window.setTimeout(() => {
          link.remove();
          URL.revokeObjectURL(blobUrl);
        }, 100);

        return;
      }
    } catch {
      // Storage hosts without CORS reject the fetch; the plain link below still downloads.
    }

    const link = this.clickDownloadLink(url, fileName);

    link.rel = 'noopener noreferrer';
    this.window.setTimeout(() => link.remove(), 100);
  }

  @action
  handleApkDownload(): void {
    this.downloadPatchedApk.perform();
  }

  downloadPatchedApk = task({ drop: true }, async () => {
    const serverName = this.patchedApkServerName;
    const fileName = this.patchedApkName;
    const { scanId } = this.args;

    if (!scanId) {
      return;
    }

    try {
      let url = '';

      try {
        const adapter = this.store.adapterFor(
          'offsec-scan'
        ) as unknown as OffsecScanAdapter;

        const details = await adapter.fetchArtifactDownloadUrl(
          'offsec-scan',
          scanId,
          serverName,
          fileName
        );

        url = details?.download_url || details?.url || '';
      } catch {
        // The endpoint fails for older scans; the finding or scan may still carry a url.
      }

      url ||= this.fallbackDownloadUrl(serverName, fileName);

      if (!url) {
        throw new Error('No download URL returned');
      }

      await this.triggerFileDownload(url, fileName);
    } catch (error) {
      this.notify.error(parseError(error, this.intl.t('pleaseTryAgain')));
    }
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::BypassArtifacts': typeof OffensiveSecurityFindingDetailBypassArtifactsComponent;
    'offensive-security/finding-detail/bypass-artifacts': typeof OffensiveSecurityFindingDetailBypassArtifactsComponent;
  }
}
