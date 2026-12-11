import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecScanArtifact } from 'irene/models/offsec-scan';

export interface OffensiveSecurityScanResultsArtifactsCardSignature {
  Args: {
    scan?: OffsecScanModel | null;
    artifacts: OffsecScanArtifact[];
    onDownload: (artifact: OffsecScanArtifact | string) => void;
    isDownloading?: boolean;
    isInDrawer?: boolean;
  };
}

type ArtifactLike = Partial<OffsecScanArtifact>;

function toArtifact(artifactOrName: OffsecScanArtifact | string): ArtifactLike {
  return typeof artifactOrName === 'object' && artifactOrName !== null
    ? artifactOrName
    : { name: artifactOrName };
}

function isApk(artifact: ArtifactLike): boolean {
  const contentType = (artifact.content_type || '').toLowerCase();

  return (
    (artifact.name || '').toLowerCase().endsWith('.apk') ||
    contentType.includes('android') ||
    contentType.includes('package-archive')
  );
}

function isIpa(artifact: ArtifactLike): boolean {
  const contentType = (artifact.content_type || '').toLowerCase();

  return (
    (artifact.name || '').toLowerCase().endsWith('.ipa') ||
    ['iphone', 'apple', 'ios', 'x-itunes-ipa'].some((type) =>
      contentType.includes(type)
    )
  );
}

export default class OffensiveSecurityScanResultsArtifactsCardComponent extends Component<OffensiveSecurityScanResultsArtifactsCardSignature> {
  @service declare intl: IntlService;

  get hasArtifacts() {
    return (this.args.artifacts || []).length > 0;
  }

  sizeLabel(bytes: number) {
    if (!bytes && bytes !== 0) {
      return '—';
    }

    if (bytes >= 1024 * 1024) {
      return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  getArtifactIcon(artifactOrName: OffsecScanArtifact | string) {
    const artifact = toArtifact(artifactOrName);
    const lowerName = (artifact.name || '').toLowerCase();
    const contentType = (artifact.content_type || '').toLowerCase();

    if (isApk(artifact)) {
      return 'android';
    }

    if (isIpa(artifact)) {
      return 'apple';
    }

    if (
      lowerName.includes('risk') ||
      lowerName.includes('rating') ||
      lowerName.includes('resilience')
    ) {
      return 'shield';
    }

    if (
      lowerName.includes('exploit') ||
      lowerName.includes('script') ||
      lowerName.endsWith('.js') ||
      lowerName.endsWith('.py')
    ) {
      return 'code';
    }

    if (
      lowerName.includes('evidence') ||
      lowerName.includes('log') ||
      lowerName.endsWith('.json') ||
      contentType.includes('json')
    ) {
      return 'text-snippet-outline';
    }

    if (
      lowerName.endsWith('.png') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      contentType.startsWith('image/')
    ) {
      return 'image';
    }

    return 'folder-outline';
  }

  getArtifactIconClass(artifactOrName: OffsecScanArtifact | string) {
    const artifact = toArtifact(artifactOrName);
    const lowerName = (artifact.name || '').toLowerCase();
    const contentType = (artifact.content_type || '').toLowerCase();

    if (isApk(artifact)) {
      return 'icon-green';
    }

    if (isIpa(artifact)) {
      return 'icon-blue';
    }

    if (
      lowerName.includes('risk') ||
      lowerName.includes('rating') ||
      lowerName.includes('resilience')
    ) {
      return 'icon-purple';
    }

    if (
      lowerName.includes('exploit') ||
      lowerName.includes('script') ||
      lowerName.endsWith('.js')
    ) {
      return 'icon-orange';
    }

    if (
      lowerName.includes('evidence') ||
      lowerName.endsWith('.json') ||
      contentType.includes('json')
    ) {
      return 'icon-green';
    }

    return 'icon-blue';
  }

  @action
  getArtifactDescription(artifactOrName: OffsecScanArtifact | string) {
    const artifact = toArtifact(artifactOrName);
    const explicitDesc = artifact.description || artifact.desc;

    if (typeof explicitDesc === 'string' && explicitDesc.trim().length > 0) {
      return explicitDesc.trim();
    }

    const lowerName = (artifact.name || '').toLowerCase();

    if (isApk(artifact)) {
      return this.intl.t('offensiveSecurity.artifactDesc.apk');
    }

    if (isIpa(artifact)) {
      return this.intl.t('offensiveSecurity.artifactDesc.ipa');
    }

    if (lowerName.includes('exploit')) {
      return this.intl.t('offensiveSecurity.artifactDesc.exploit');
    }
    if (lowerName.includes('resilience')) {
      return this.intl.t('offensiveSecurity.artifactDesc.resilience');
    }
    if (lowerName.includes('evidence') || lowerName.includes('investigation')) {
      return this.intl.t('offensiveSecurity.artifactDesc.evidence');
    }
    if (lowerName.includes('loadout')) {
      return this.intl.t('offensiveSecurity.artifactDesc.loadout');
    }
    if (lowerName.includes('summary')) {
      return this.intl.t('offensiveSecurity.artifactDesc.summary');
    }

    return this.intl.t('offensiveSecurity.artifactDesc.default');
  }

  @action
  handleDownload(artifact: OffsecScanArtifact | string, event?: Event): void {
    event?.stopPropagation?.();
    event?.preventDefault?.();
    this.args.onDownload(artifact);
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::ScanResults::ArtifactsCard': typeof OffensiveSecurityScanResultsArtifactsCardComponent;
  }
}
