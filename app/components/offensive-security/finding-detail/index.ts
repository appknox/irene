import Component from '@glimmer/component';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { task } from 'ember-concurrency';
import type Store from '@ember-data/store';
import type IntlService from 'ember-intl/services/intl';
import type RouterService from '@ember/routing/router-service';

import parseError from 'irene/utils/parse-error';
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

interface PresentationTechnique {
  name: string;
  description?: string;
}

interface PresentationPanel {
  title: string;
  subtitle?: string;
  techniques?: PresentationTechnique[];
}

interface PresentationExploit {
  what_it_does?: string;
  artifact?: string;
  language?: string;
  sha256?: string;
}

interface FindingPresentation {
  summary?: string;
  explanation?: string;
  detected?: PresentationPanel | null;
  bypassed?: PresentationPanel | null;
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
  @service('browser/document') declare document: Document;
  @service('notifications') declare notify: NotificationService;

  @tracked finding: OffsecFindingModel | null = null;
  @tracked scan: OffsecScanModel | null = null;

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

  get isVerified() {
    if (!this.finding) {
      return false;
    }
    if (
      this.effectiveAttempt?.['state'] === 'verified_effective' ||
      this.effectiveAttempt?.['state'] === 'verified'
    ) {
      return true;
    }

    return this.attemptsList.some(
      (a) => a['state'] === 'verified_effective' || a['state'] === 'verified'
    );
  }

  get isExploitAttached(): boolean {
    if (!this.finding) {
      return false;
    }

    // 1. Check if an exploit script is present
    if (this.hasExploit) {
      return true;
    }

    // 2. Exploit evidence explicitly attached on finding or detail
    const detail = this.finding.detail;
    const exploitEv =
      this.finding.exploitEvidence ||
      detail?.['exploit_evidence'] ||
      (this.finding as unknown as Record<string, unknown>)?.[
        'exploit_evidence'
      ];
    if (
      (Array.isArray(exploitEv) && exploitEv.length > 0) ||
      (typeof exploitEv === 'object' &&
        exploitEv !== null &&
        Object.keys(exploitEv).length > 0)
    ) {
      return true;
    }

    // 3. Evidence list has an item associated with the exploit tool or source
    return this.evidence.some(
      (ev) =>
        ev.source === 'exploit' || ev.tool === 'frida' || ev.tool === 'exploit'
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

  get presentationExploit(): PresentationExploit | null {
    return this.presentation?.exploit ?? null;
  }

  get detectedPanel(): PresentationPanel | null {
    return this.presentation?.detected ?? null;
  }

  get bypassedPanel(): PresentationPanel | null {
    return this.presentation?.bypassed ?? null;
  }

  get hasTechniques() {
    return this.detectedPanel !== null || this.bypassedPanel !== null;
  }

  get explanation(): string {
    return this.presentation?.explanation ?? '';
  }

  sectionNote = (key: string): string => {
    return this.presentation?.section_notes?.[key] ?? '';
  };

  // The proof screen, only on the step the finding names, and only as an inline PNG or JPEG.
  proofImage = (item: OffsecFindingEvidence): string | null => {
    const raw = item.metadata?.['proof_image'];
    const named = this.presentation?.proof_evidence_id;

    if (typeof raw !== 'string' || !named || item.evidence_id !== named) {
      return null;
    }

    return /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(raw)
      ? raw
      : null;
  };

  // A step's record as the run wrote it, without the proof screen's base64 text.
  stepRecord = (item: OffsecFindingEvidence): string => {
    if (item.content) {
      return this.formatPayload(item.content);
    }

    const rest = { ...(item.metadata ?? {}) };

    delete rest['proof_image'];

    return Object.keys(rest).length > 0 ? this.formatPayload(rest) : '';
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

  get smaliPatch(): Record<string, unknown> | null {
    const raw = this.finding?.detail?.['smali_patch'];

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
    const raw = this.finding?.detail?.['patched_apk'];
    const name =
      raw && typeof raw === 'object'
        ? (raw as Record<string, unknown>)['name']
        : undefined;

    return typeof name === 'string' && name ? name : 'patched.apk';
  }

  get patchedApkBaseName(): string {
    let candidate =
      this.scan?.appName ||
      this.scan?.displayName ||
      this.scan?.fileName ||
      this.targetPackage ||
      '';

    if (!candidate && this.scanName && !this.scanName.startsWith('Scan')) {
      candidate = this.scanName;
    }

    if (!candidate) {
      return '';
    }

    const clean = candidate.replace(/\.(apk|ipa|aab|zip)$/i, '');

    return clean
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
    if (serverName && serverName !== 'patched.apk') {
      return serverName;
    }

    return 'patch.apk';
  }

  get hasPatchedApk() {
    const raw = this.finding?.detail?.['patched_apk'];

    return Boolean(raw) && Boolean(this.scanId);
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

  get ledeDescription(): string {
    if (this.presentation?.summary) {
      return this.presentation.summary;
    }

    if (this.finding?.rationale) {
      return this.finding.rationale;
    }

    return '';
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

  get scanName(): string {
    return (
      this.scan?.displayName || (this.scanId ? `Scan ${this.scanId}` : 'Scan')
    );
  }

  async triggerFileDownload(url: string, fileName: string): Promise<void> {
    try {
      const response = await fetch(url);
      if (response.ok) {
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = this.document.createElement('a');
        link.style.display = 'none';
        link.href = blobUrl;
        link.download = fileName;
        this.document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          link.remove();
          URL.revokeObjectURL(blobUrl);
        }, 100);

        return;
      }
    } catch {
      // Direct fetch failed (e.g. CORS restriction)
    }

    const link = this.document.createElement('a');
    link.style.display = 'none';
    link.href = url;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    this.document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      link.remove();
    }, 100);
  }

  @action
  triggerApkDownload(): void {
    this.downloadPatchedApk.perform();
  }

  formatPayload(content: unknown): string {
    if (!content) {
      return '';
    }

    if (typeof content === 'string') {
      try {
        const parsed = JSON.parse(content);

        return JSON.stringify(parsed, null, 2);
      } catch {
        return content;
      }
    }

    try {
      return JSON.stringify(content, null, 2);
    } catch {
      if (typeof content === 'number' || typeof content === 'boolean') {
        return String(content);
      }

      return '';
    }
  }

  @action
  handleNavigate(findingId: string): void {
    this.loadFinding.perform(findingId);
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

  downloadPatchedApk = task({ drop: true }, async () => {
    const serverName = this.patchedApkServerName;
    const fileName = this.patchedApkName;
    const scanId = this.scanId;
    if (!fileName || !scanId) {
      return;
    }
    try {
      let url: string | undefined;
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
        url = details?.download_url || details?.url;
      } catch {
        // Fallback to embedded URL if adapter fails
      }

      if (!url) {
        const raw = this.finding?.detail?.['patched_apk'];
        if (raw && typeof raw === 'object') {
          url =
            ((raw as Record<string, unknown>)['download_url'] as string) ||
            ((raw as Record<string, unknown>)['url'] as string);
        }
      }

      if (!url && this.scan?.artifacts) {
        const matched = this.scan.artifacts.find(
          (a) =>
            a.name === serverName ||
            a.name === fileName ||
            a.name === 'patched.apk'
        );
        url = matched?.download_url;
      }

      if (url) {
        await this.triggerFileDownload(url, fileName);
      } else {
        throw new Error('No download URL returned');
      }
    } catch (error) {
      this.notify?.error?.(parseError(error, this.intl.t('pleaseTryAgain')));
    }
  });

  loadFinding = task(
    { drop: true },
    async (findingId: string, options?: { reload?: boolean }) => {
      try {
        const cachedFinding = !options?.reload
          ? (this.store.peekRecord(
              'offsec-finding',
              findingId
            ) as OffsecFindingModel | null)
          : null;

        if (cachedFinding) {
          this.finding = cachedFinding;
        } else {
          this.finding = (await this.store.findRecord(
            'offsec-finding',
            findingId,
            options?.reload ? { reload: true } : undefined
          )) as OffsecFindingModel;
        }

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
