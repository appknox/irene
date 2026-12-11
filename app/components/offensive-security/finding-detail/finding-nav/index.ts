import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import type RouterService from '@ember/routing/router-service';

import type OffsecFindingModel from 'irene/models/offsec-finding';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecScanEmbeddedFinding } from 'irene/models/offsec-scan';

export interface OffensiveSecurityFindingDetailFindingNavSignature {
  Args: {
    scan?: OffsecScanModel | null;
    finding?: OffsecFindingModel | null;
    findingId: string;
    scanId?: string;
    onNavigate: (findingId: string) => void;
  };
}

export default class OffensiveSecurityFindingDetailFindingNavComponent extends Component<OffensiveSecurityFindingDetailFindingNavSignature> {
  @service declare router: RouterService;

  get currentGroupKey(): string | null {
    const findingId = String(
      this.args.finding?.id || this.args.findingId || ''
    );
    const allFindings = this.args.scan?.findingList ?? [];

    if (findingId && allFindings.length > 0) {
      const matched = allFindings.find((f) => String(f.id) === findingId);
      if (matched) {
        const matchedRecord = matched as unknown as Record<string, unknown>;
        const group =
          matched.group ||
          (matchedRecord['check_type'] as string) ||
          (matchedRecord['checkType'] as string) ||
          matched.signature_id;
        if (group) {
          return group;
        }
      }
    }

    const findingRecord = this.args.finding as unknown as Record<
      string,
      unknown
    >;

    return (
      (findingRecord?.['group'] as string) ||
      this.args.finding?.checkType ||
      (findingRecord?.['check_type'] as string) ||
      null
    );
  }

  get findingList(): OffsecScanEmbeddedFinding[] {
    const allFindings = this.args.scan?.findingList ?? [];
    const groupKey = this.currentGroupKey;
    if (!groupKey) {
      return allFindings;
    }

    const scopedFindings = allFindings.filter((f) => {
      const fRecord = f as unknown as Record<string, unknown>;
      const fGroup =
        f.group ||
        (fRecord['check_type'] as string) ||
        (fRecord['checkType'] as string) ||
        f.signature_id;
      const fCheckType =
        (fRecord['check_type'] as string) ||
        (fRecord['checkType'] as string) ||
        f.check_type;

      return (
        fGroup === groupKey ||
        fCheckType === groupKey ||
        f.signature_id === groupKey
      );
    });

    return scopedFindings.length > 0 ? scopedFindings : allFindings;
  }

  get currentFindingIndex(): number {
    const currentId = String(
      this.args.finding?.id || this.args.findingId || ''
    );
    if (!currentId) {
      return -1;
    }

    return this.findingList.findIndex((f) => String(f.id) === currentId);
  }

  get isFirstFinding(): boolean {
    return this.currentFindingIndex <= 0;
  }

  get isLastFinding(): boolean {
    if (this.currentFindingIndex === -1 || this.findingList.length === 0) {
      return true;
    }

    return this.currentFindingIndex >= this.findingList.length - 1;
  }

  get totalFindingsCount(): number {
    return this.findingList.length;
  }

  get findingPositionOptions(): { value: number; label: string }[] {
    return this.findingList.map((_, index) => ({
      value: index,
      label: String(index + 1).padStart(2, '0'),
    }));
  }

  get selectedFindingPosition() {
    return this.findingPositionOptions.find(
      (option) => option.value === this.currentFindingIndex
    );
  }

  get totalFindingsLabel(): string {
    return String(this.totalFindingsCount).padStart(2, '0');
  }

  goToFindingAt(index: number): void {
    const target = this.findingList[index];

    if (!target?.id || !this.args.scanId) {
      return;
    }

    const targetId = String(target.id);
    this.args.onNavigate(targetId);
    this.router.transitionTo(
      'authenticated.offensive-security.finding',
      this.args.scanId,
      targetId
    );
  }

  @action
  goToPreviousFinding(): void {
    if (this.isFirstFinding) {
      return;
    }

    this.goToFindingAt(this.currentFindingIndex - 1);
  }

  @action
  goToNextFinding(): void {
    if (this.isLastFinding) {
      return;
    }

    this.goToFindingAt(this.currentFindingIndex + 1);
  }

  @action
  handleFindingJump(option: { value: number; label: string }): void {
    if (option.value !== this.currentFindingIndex) {
      this.goToFindingAt(option.value);
    }
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail::FindingNav': typeof OffensiveSecurityFindingDetailFindingNavComponent;
    'offensive-security/finding-detail/finding-nav': typeof OffensiveSecurityFindingDetailFindingNavComponent;
  }
}
