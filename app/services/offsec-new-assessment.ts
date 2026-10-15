import Service from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import type UploadAppModel from 'irene/models/upload-app';
import type OffsecScanModel from 'irene/models/offsec-scan';

export type AssessmentType = 'comprehensive' | 'resilience';

export const MAX_CREDENTIALS = 5;

export class CredentialRow {
  id: string;
  @tracked role: string;
  @tracked username: string;
  @tracked password: string;
  @tracked showPassword: boolean;

  constructor(
    id: string,
    role = '',
    username = '',
    password = '',
    showPassword = false
  ) {
    this.id = id;
    this.role = role;
    this.username = username;
    this.password = password;
    this.showPassword = showPassword;
  }

  get isComplete(): boolean {
    return (
      Boolean(this.role.trim()) &&
      Boolean(this.username.trim()) &&
      Boolean(this.password)
    );
  }

  get isEmpty(): boolean {
    return !this.role.trim() && !this.username.trim() && !this.password;
  }

  /** Started but not finished: needs the remaining fields or removal. */
  get isIncomplete(): boolean {
    return !this.isEmpty && !this.isComplete;
  }
}

// Server and client clocks drift; a scan created slightly "before" Begin is still ours
const STARTED_SCAN_CLOCK_SKEW_MS = 2 * 60 * 1000;

/** Scans created at or after `since`, oldest first. */
function scansCreatedSince(
  scans: OffsecScanModel[],
  since: number
): OffsecScanModel[] {
  return scans
    .filter((scan) => scan.createdAt && scan.createdAt.getTime() >= since)
    .sort(
      (a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0)
    );
}

export interface UploadedAppMeta {
  name: string;
  size: number;
  type?: string;
}

export default class OffsecNewAssessmentService extends Service {
  @tracked uploadItem: UploadAppModel | null = null;
  @tracked uploadedFile: UploadedAppMeta | null = null;
  @tracked assessmentType: AssessmentType = 'comprehensive';
  @tracked credentials: CredentialRow[] = [];

  @tracked assessmentStartedAt: number | null = null;

  nextCredentialId = 0;

  get hasUploadedApp(): boolean {
    return Boolean(this.uploadedFile && this.uploadItem);
  }

  get isComprehensive(): boolean {
    return this.assessmentType === 'comprehensive';
  }

  get isResilience(): boolean {
    return this.assessmentType === 'resilience';
  }

  get completeCredentials(): CredentialRow[] {
    return this.credentials.filter((c) => c.isComplete);
  }

  get hasIncompleteCredential(): boolean {
    return this.credentials.some((c) => c.isIncomplete);
  }

  /** Returns the scan created for the assessment begun on this page, if it has appeared yet. */
  findStartedScan(scans: OffsecScanModel[]): OffsecScanModel | null {
    if (this.assessmentStartedAt === null) {
      return null;
    }

    const startedAt = this.assessmentStartedAt;
    const afterBegin = scansCreatedSince(scans, startedAt);

    if (afterBegin.length > 0) {
      return afterBegin[0] ?? null;
    }

    // Only reach into the skew window when nothing appeared after Begin, and then take the
    // newest so an older run from just before Begin doesn't win
    const inSkewWindow = scansCreatedSince(
      scans,
      startedAt - STARTED_SCAN_CLOCK_SKEW_MS
    );

    return inSkewWindow[inSkewWindow.length - 1] ?? null;
  }

  @action
  markAssessmentStarted() {
    this.assessmentStartedAt = Date.now();
  }

  @action
  clearAssessmentStarted() {
    this.assessmentStartedAt = null;
  }

  @action
  setUploadedApp({
    uploadItem,
    file,
  }: {
    uploadItem: UploadAppModel;
    file: UploadedAppMeta;
  }) {
    this.uploadItem = uploadItem;
    this.uploadedFile = file;
  }

  @action
  clearUploadedApp() {
    this.uploadItem = null;
    this.uploadedFile = null;
  }

  @action
  setAssessmentType(type: AssessmentType) {
    this.assessmentType = type;
  }

  @action
  addCredential() {
    if (this.credentials.length >= MAX_CREDENTIALS) {
      return;
    }

    this.nextCredentialId += 1;

    this.credentials = [
      ...this.credentials,
      new CredentialRow(String(this.nextCredentialId)),
    ];
  }

  @action
  removeCredential(index: number) {
    this.credentials = this.credentials.filter((_, i) => i !== index);
  }

  @action
  updateCredential(
    index: number,
    field: 'role' | 'username' | 'password',
    value: string
  ) {
    const cred = this.credentials[index];
    if (cred) {
      cred[field] = value;
    }
  }

  @action
  toggleShowPassword(index: number) {
    const cred = this.credentials[index];
    if (cred) {
      cred.showPassword = !cred.showPassword;
    }
  }

  @action
  clearCredentials() {
    this.credentials = [];
  }

  @action
  reset() {
    this.uploadItem = null;
    this.uploadedFile = null;
    this.assessmentType = 'comprehensive';
    this.credentials = [];
  }
}

declare module '@ember/service' {
  interface Registry {
    'offsec-new-assessment': OffsecNewAssessmentService;
  }
}
