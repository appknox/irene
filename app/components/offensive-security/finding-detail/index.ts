import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { task } from 'ember-concurrency';
import type Store from '@ember-data/store';
import type IntlService from 'ember-intl/services/intl';
import type RouterService from '@ember/routing/router-service';

import parseError from 'irene/utils/parse-error';
import { findProtection } from 'irene/utils/offsec-protection-posture';
import { pageFindingsByContent } from 'irene/utils/offsec-finding-content';
import { parseOffsecStack } from 'irene/utils/offsec-backtrace';
import type OffsecFindingModel from 'irene/models/offsec-finding';
import type {
  OffsecDetectionTrigger,
  OffsecFindingEvidence,
} from 'irene/models/offsec-finding';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type { OffsecStackFrame } from 'irene/utils/offsec-backtrace';
import type OffsecScanAdapter from 'irene/adapters/offsec-scan';

import type { ReproduceStep } from './reproduce-steps';
import type { PresentationPanel } from './techniques';

/** A `detection_backtrace` entry with its `stack` parsed into frames. */
export interface DetectionTriggerView extends OffsecDetectionTrigger {
  frames: OffsecStackFrame[];
}

/** One `detail.static_evidence[]` entry. */
export interface OffsecStaticEvidence {
  id?: string;
  kind?: string;
  summary?: string;
  detail?: string;
}

interface PresentationExploit {
  what_it_does?: string;
  artifact?: string;
  language?: string;
  sha256?: string;
}

interface FindingPresentation {
  detected?: PresentationPanel | null;
  exploit?: PresentationExploit | null;
  reproduce?: string[];
  section_notes?: Record<string, string>;
  proof_evidence_id?: string | null;
}

export interface OffensiveSecurityFindingDetailSignature {
  Args: {
    scanId?: string;
    findingId: string;
    scan?: OffsecScanModel | null;
  };
}

export default class OffensiveSecurityFindingDetailComponent extends Component<OffensiveSecurityFindingDetailSignature> {
  @service declare store: Store;
  @service declare intl: IntlService;
  @service declare router: RouterService;
  @service('browser/window') declare window: Window;
  @service('notifications') declare notify: NotificationService;

  @tracked finding: OffsecFindingModel | null = null;
  // The opened finding and the rest of its protection, worst first as the protection list orders them.
  @tracked groupFindings: OffsecFindingModel[] = [];
  @tracked scan: OffsecScanModel | null = null;
  // The exploit script read from the scan artifact the exploit names.
  @tracked artifactScript = '';

  constructor(
    owner: unknown,
    args: OffensiveSecurityFindingDetailSignature['Args']
  ) {
    super(owner, args);

    if (args.scan) {
      this.scan = args.scan;
    } else if (args.scanId) {
      this.scan = this.store.peekRecord('offsec-scan', args.scanId);
    }

    this.loadFinding.perform(args.findingId);
  }

  get isLoading() {
    return this.loadFinding.isRunning;
  }

  get evidence(): OffsecFindingEvidence[] {
    const raw = this.finding?.evidence;
    let list: OffsecFindingEvidence[];
    if (Array.isArray(raw)) {
      list = raw;
    } else if (raw && typeof raw === 'object') {
      list = Object.values(raw) as OffsecFindingEvidence[];
    } else {
      list = this.finding?.evidenceList ?? [];
    }

    // On-device navigation and housekeeping steps show how the agent drove the screen, not whether
    // a protection is present. Nebula already drops these, but old scans may still carry them.
    const navigationTools = new Set([
      'android',
      'android:ui_click',
      'android:ui_get_text',
      'android:app_start',
      'app_logcat',
      'workspace_prepare',
      'completion_gate',
    ]);

    return list.filter(
      (item) =>
        !navigationTools.has(item?.tool || '') &&
        (item?.source || '').toLowerCase() !== 'ui'
    );
  }

  get staticEvidence(): OffsecStaticEvidence[] {
    const raw = this.finding?.detail?.['static_evidence'];

    return Array.isArray(raw) ? (raw as OffsecStaticEvidence[]) : [];
  }

  get hasStaticEvidence() {
    return this.staticEvidence.length > 0;
  }

  get attemptsList(): Array<Record<string, unknown>> {
    const rawAttempts = this.finding?.attempts;
    if (Array.isArray(rawAttempts)) {
      return rawAttempts.filter(
        (a): a is Record<string, unknown> => Boolean(a) && typeof a === 'object'
      );
    }
    if (rawAttempts && typeof rawAttempts === 'object') {
      return (Object.values(rawAttempts) as unknown[]).filter(
        (a): a is Record<string, unknown> => Boolean(a) && typeof a === 'object'
      );
    }

    return [];
  }

  get effectiveAttempt(): Record<string, unknown> | null {
    const attempts = this.attemptsList;
    if (!attempts.length) {
      return null;
    }

    return (
      attempts.find(
        (a) => a['state'] === 'verified_effective' || a['state'] === 'verified'
      ) ||
      attempts[attempts.length - 1] ||
      null
    );
  }

  get targetPackage(): string {
    // 1. Scan record carries the authoritative application package name
    const scan =
      this.scan ||
      (this.scanId
        ? (this.store.peekRecord(
            'offsec-scan',
            this.scanId
          ) as OffsecScanModel | null)
        : null);

    const scanPkg =
      scan?.packageName ||
      ((scan as unknown as Record<string, unknown>)?.['package_name'] as
        string | undefined) ||
      ((scan as unknown as Record<string, unknown>)?.['package'] as
        string | undefined);

    if (typeof scanPkg === 'string' && scanPkg.trim()) {
      return scanPkg.trim();
    }

    // 2. Finding detail or finding attributes
    const findingRecord = this.finding as unknown as Record<string, unknown>;
    const detail = this.finding?.detail as Record<string, unknown> | undefined;

    const findingPkg =
      (typeof detail?.['package_name'] === 'string' &&
        detail['package_name']) ||
      (typeof detail?.['packageName'] === 'string' && detail['packageName']) ||
      (typeof detail?.['package'] === 'string' && detail['package']) ||
      (typeof detail?.['target_package'] === 'string' &&
        detail['target_package']) ||
      (typeof detail?.['targetPackage'] === 'string' &&
        detail['targetPackage']) ||
      (typeof findingRecord?.['package_name'] === 'string' &&
        findingRecord['package_name']) ||
      (typeof findingRecord?.['packageName'] === 'string' &&
        findingRecord['packageName']) ||
      (typeof findingRecord?.['package'] === 'string' &&
        findingRecord['package']);

    if (typeof findingPkg === 'string' && findingPkg.trim()) {
      return findingPkg.trim();
    }

    // 3. Finding attempts or bypass attempt
    const attemptPkg =
      (typeof this.effectiveAttempt?.['package_name'] === 'string' &&
        this.effectiveAttempt['package_name']) ||
      (typeof this.effectiveAttempt?.['package'] === 'string' &&
        this.effectiveAttempt['package']) ||
      (typeof this.effectiveAttempt?.['target_package'] === 'string' &&
        this.effectiveAttempt['target_package']) ||
      (typeof this.finding?.bypassAttempted?.['package_name'] === 'string' &&
        this.finding.bypassAttempted['package_name']) ||
      (typeof this.finding?.bypassAttempted?.['package'] === 'string' &&
        this.finding.bypassAttempted['package']);

    if (typeof attemptPkg === 'string' && attemptPkg.trim()) {
      return attemptPkg.trim();
    }

    // 4. Try to find package from all evidence (including raw navigation/UI evidence)
    const rawEvidenceList: OffsecFindingEvidence[] =
      (Array.isArray(this.finding?.evidence) ? this.finding.evidence : null) ||
      (this.finding?.evidenceList?.length ? this.finding.evidenceList : null) ||
      this.evidence;

    for (const ev of rawEvidenceList) {
      const content = ev.content || ev.metadata;
      if (typeof content === 'object' && content !== null) {
        const obj = content as Record<string, unknown>;
        const currentApp = obj['current_app'] as
          Record<string, unknown> | undefined;
        const clicked = obj['clicked'] as Record<string, unknown> | undefined;
        const pkg =
          (typeof obj['package'] === 'string' && obj['package']) ||
          (typeof obj['package_name'] === 'string' && obj['package_name']) ||
          (typeof currentApp?.['package'] === 'string' &&
            currentApp['package']) ||
          (typeof currentApp?.['package_name'] === 'string' &&
            currentApp['package_name']) ||
          (typeof clicked?.['package'] === 'string' && clicked['package']) ||
          (typeof clicked?.['package_name'] === 'string' &&
            clicked['package_name']);
        if (pkg && pkg.trim()) {
          return pkg.trim();
        }
      } else if (typeof content === 'string') {
        const match = /"(?:package|package_name)":\s*"([^"]+)"/.exec(content);
        if (match?.[1] && match[1].trim()) {
          return match[1].trim();
        }
      }
    }

    return 'com.target.app';
  }

  get exploitFileName(): string {
    const sig = this.finding?.signatureId || 'exploit';
    const sanitized = sig
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+/, '')
      .replace(/_+$/, '');

    return `${sanitized}_bypass.js`;
  }

  get exploitScript(): string {
    const fridaScriptCandidate =
      this.finding?.fridaScript ||
      (this.finding?.detail?.['frida_script'] as string | undefined) ||
      ((this.finding as unknown as Record<string, unknown>)?.[
        'frida_script'
      ] as string | undefined) ||
      (this.finding?.bypassAttempted?.['frida_script'] as string | undefined);

    if (
      typeof fridaScriptCandidate === 'string' &&
      fridaScriptCandidate.trim().length > 0
    ) {
      return fridaScriptCandidate.trim();
    }

    const detail = this.finding?.detail;
    if (detail?.['script'] && typeof detail['script'] === 'string') {
      return detail['script'].trim();
    }
    if (
      detail?.['exploit_script'] &&
      typeof detail['exploit_script'] === 'string'
    ) {
      return detail['exploit_script'].trim();
    }
    if (detail?.['exploit'] && typeof detail['exploit'] === 'string') {
      return detail['exploit'].trim();
    }
    if (
      this.finding?.bypassAttempted?.['script'] &&
      typeof this.finding.bypassAttempted['script'] === 'string'
    ) {
      return (this.finding.bypassAttempted['script'] as string).trim();
    }

    return '';
  }

  get hasExploit() {
    return (
      this.exploitScript.trim().length > 0 || this.presentationExploit !== null
    );
  }

  // The finding told for a client, written by the run; rendered as given.
  get presentation(): FindingPresentation | null {
    const raw = this.finding?.detail?.['presentation'];

    return raw && typeof raw === 'object' ? (raw as FindingPresentation) : null;
  }

  // Findings of the protection that show the same page body share a page; the rest are paged.
  get pages(): OffsecFindingModel[][] {
    return pageFindingsByContent(this.groupFindings);
  }

  get pageIndex(): number {
    const id = String(this.finding?.id ?? '');

    return this.pages.findIndex((page) =>
      page.some((finding) => String(finding.id) === id)
    );
  }

  get pagePosition(): number {
    return this.pageIndex + 1;
  }

  get pageFindings(): OffsecFindingModel[] {
    return this.pages[this.pageIndex] ?? (this.finding ? [this.finding] : []);
  }

  // The page's worst finding, whose posture the page shows beside the pager.
  get pageLead(): OffsecFindingModel | undefined {
    return this.pageFindings[0];
  }

  get presentationExploit(): PresentationExploit | null {
    return this.presentation?.exploit ?? null;
  }

  get exploitArtifactName(): string {
    return this.presentationExploit?.artifact ?? '';
  }

  get exploitCode(): string {
    return this.exploitScript || this.artifactScript;
  }

  get detectedPanel(): PresentationPanel | null {
    return this.presentation?.detected ?? null;
  }

  sectionNote = (key: string): string => {
    return this.presentation?.section_notes?.[key] ?? '';
  };

  get detectionBacktrace(): DetectionTriggerView[] {
    const raw = this.finding?.detail?.['detection_backtrace'];

    if (!Array.isArray(raw)) {
      return [];
    }

    return (raw as OffsecDetectionTrigger[]).map((trigger) => ({
      ...trigger,
      frames: parseOffsecStack(trigger.stack, trigger.app_frame),
    }));
  }

  get hasBacktrace() {
    return this.detectionBacktrace.length > 0;
  }

  get reproduceSteps(): ReproduceStep[] {
    const told = this.presentation?.reproduce ?? [];

    if (told.length > 0) {
      return told.map((text, index) => ({ step: index + 1, text }));
    }

    const pkg = this.targetPackage;
    const file = this.exploitFileName;

    return [
      {
        step: 1,
        text: this.intl.t(
          'offensiveSecurity.findingDetail.reproduceAttachHook'
        ),
        // Frida 16 resumes a spawned app by default and rejects the old --no-pause flag.
        code: `frida -U -f ${pkg} -l ${file}`,
      },
      {
        step: 2,
        text: this.intl.t('offensiveSecurity.findingDetail.reproduceColdStart'),
      },
      {
        step: 3,
        text: this.intl.t('offensiveSecurity.findingDetail.reproduceConfirm'),
      },
    ];
  }

  get rawImpact(): unknown {
    return (
      this.finding?.impact ||
      this.finding?.detail?.['impact'] ||
      (this.finding as unknown as Record<string, unknown>)?.['impact']
    );
  }

  get hasImpact() {
    const raw = this.rawImpact;
    if (!raw) {
      return false;
    }
    if (typeof raw === 'string') {
      return raw.trim().length > 0;
    }
    if (typeof raw === 'object') {
      if (Array.isArray(raw)) {
        return raw.length > 0;
      }

      return Object.keys(raw).length > 0;
    }

    return false;
  }

  get impactSummary(): string {
    const raw = this.rawImpact;
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const summary = obj['summary'] || obj['description'];
      if (typeof summary === 'string' && summary.trim().length > 0) {
        return summary.trim();
      }
    }

    return '';
  }

  get impactPoints(): string[] {
    return extractStringList(this.rawImpact, ['points', 'bullets', 'unlocks']);
  }

  get mitreAttack(): { code: string; name: string } | null {
    const raw = this.rawImpact;
    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const attack = (obj['mitre_attack'] ||
        obj['mitreAttack'] ||
        obj['mitre']) as Record<string, unknown> | undefined;
      if (
        attack &&
        typeof attack['code'] === 'string' &&
        typeof attack['name'] === 'string'
      ) {
        return {
          code: attack['code'].trim(),
          name: attack['name'].trim(),
        };
      }
    }

    return null;
  }

  get rawBusinessRisk(): unknown {
    return (
      this.finding?.businessRisk ||
      this.finding?.detail?.['business_risk'] ||
      (this.finding as unknown as Record<string, unknown>)?.['business_risk']
    );
  }

  get hasBusinessRisk() {
    const raw = this.rawBusinessRisk;
    if (!raw) {
      return false;
    }
    if (typeof raw === 'string') {
      return raw.trim().length > 0;
    }
    if (typeof raw === 'object') {
      if (Array.isArray(raw)) {
        return raw.length > 0;
      }

      return Object.keys(raw).length > 0;
    }

    return false;
  }

  get businessRiskSummary(): string {
    const raw = this.rawBusinessRisk;
    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      const obj = raw as Record<string, unknown>;
      const summary = obj['summary'] || obj['description'];
      if (typeof summary === 'string' && summary.trim().length > 0) {
        return summary.trim();
      }
    } else if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }

    return '';
  }

  get businessRisks(): string[] {
    return extractStringList(this.rawBusinessRisk, [
      'points',
      'risks',
      'bullets',
    ]);
  }

  get scanId(): string | undefined {
    const findingRecord = this.finding as unknown as Record<string, unknown>;

    return (
      this.args.scanId ||
      (this.args.scan?.id ? String(this.args.scan.id) : undefined) ||
      (typeof findingRecord?.['scan_id'] === 'string'
        ? findingRecord['scan_id']
        : undefined) ||
      (typeof findingRecord?.['scanId'] === 'string'
        ? findingRecord['scanId']
        : undefined)
    );
  }

  async findFinding(
    findingId: string,
    reload = false
  ): Promise<OffsecFindingModel> {
    const cached = reload
      ? null
      : (this.store.peekRecord(
          'offsec-finding',
          findingId
        ) as OffsecFindingModel | null);

    return (
      cached ??
      ((await this.store.findRecord(
        'offsec-finding',
        findingId,
        reload ? { reload: true } : undefined
      )) as OffsecFindingModel)
    );
  }

  // Ids of every finding in the protection the opened finding belongs to; just its own when the scan doesn't list it.
  protectionFindingIds(findingId: string): string[] {
    const group = findProtection(this.scan?.findingList ?? [], findingId);

    return group ? group.findings.map((f) => String(f.id)) : [findingId];
  }

  // Shows the page's first finding in place and points the url at it; its siblings are loaded already.
  showPage(index: number): void {
    const target = this.pages[index]?.[0];

    if (!target || !this.scanId) {
      return;
    }

    this.finding = target;
    this.loadExploitScript.perform();

    this.router.transitionTo(
      'authenticated.offensive-security.finding',
      this.scanId,
      String(target.id)
    );
  }

  @action
  handlePreviousPage(): void {
    this.showPage(this.pageIndex - 1);
  }

  @action
  handleNextPage(): void {
    this.showPage(this.pageIndex + 1);
  }

  @action
  handleFindingIdChange(): void {
    if (
      this.args.findingId &&
      String(this.finding?.id) !== String(this.args.findingId)
    ) {
      this.loadFinding.perform(this.args.findingId);
    }
  }

  @action
  goBackToScan(): void {
    const scanId = this.scanId;
    if (scanId) {
      this.router.transitionTo('authenticated.offensive-security.scan', scanId);
    } else {
      this.window.history.back();
    }
  }

  // A finding can name its script (`frida-bypass.js`) without carrying it; the text is a run artifact.
  loadExploitScript = task({ restartable: true }, async () => {
    this.artifactScript = '';

    const name = this.exploitArtifactName;
    const scanId = this.scanId;

    if (this.exploitScript || !name || !scanId) {
      return;
    }

    try {
      const adapter = this.store.adapterFor(
        'offsec-scan'
      ) as unknown as OffsecScanAdapter;

      const details = await adapter.fetchArtifactDownloadUrl(
        'offsec-scan',
        scanId,
        name
      );

      const url = details?.download_url || details?.url;

      if (!url) {
        return;
      }

      const response = await this.window.fetch(url);

      // The storage server's status text is not for the user; show the app's own message.
      if (!response.ok) {
        this.notify.error(this.intl.t('pleaseTryAgain'));

        return;
      }

      this.artifactScript = await response.text();
    } catch (error) {
      this.notify.error(parseError(error, this.intl.t('pleaseTryAgain')));
    }
  });

  loadFinding = task(
    { drop: true },
    async (findingId: string, options?: { reload?: boolean }) => {
      try {
        const finding = await this.findFinding(findingId, options?.reload);

        this.finding = finding;

        if (!this.scan && this.scanId) {
          this.scan =
            (this.store.peekRecord(
              'offsec-scan',
              this.scanId
            ) as OffsecScanModel | null) ||
            ((await this.store.findRecord(
              'offsec-scan',
              this.scanId
            )) as OffsecScanModel);
        }

        const siblingIds = this.protectionFindingIds(findingId);

        this.groupFindings = await Promise.all(
          siblingIds.map((id) =>
            id === String(finding.id) ? finding : this.findFinding(id)
          )
        );

        this.loadExploitScript.perform();
      } catch (error) {
        this.notify?.error?.(parseError(error, this.intl.t('pleaseTryAgain')));
        this.goBackToScan();
      }
    }
  );
}

function extractStringList(
  raw: unknown,
  candidateKeys: string[] = []
): string[] {
  if (!raw || typeof raw !== 'object') {
    return [];
  }

  let candidates: unknown[] = [];
  if (Array.isArray(raw)) {
    candidates = raw;
  } else {
    const obj = raw as Record<string, unknown>;
    for (const key of candidateKeys) {
      if (Array.isArray(obj[key])) {
        candidates = obj[key] as unknown[];
        break;
      }
    }
  }

  return candidates
    .filter(
      (item): item is string =>
        typeof item === 'string' && item.trim().length > 0
    )
    .map((item) => item.trim());
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::FindingDetail': typeof OffensiveSecurityFindingDetailComponent;
    'offensive-security/finding-detail': typeof OffensiveSecurityFindingDetailComponent;
  }
}
