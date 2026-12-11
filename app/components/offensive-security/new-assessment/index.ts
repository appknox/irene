import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { waitForPromise } from '@ember/test-waiters';
import { task, timeout } from 'ember-concurrency';
import parseError from 'irene/utils/parse-error';
import type Store from '@ember-data/store';
import type RouterService from '@ember/routing/router-service';
import type Transition from '@ember/routing/transition';
import type IntlService from 'ember-intl/services/intl';
import type RealtimeService from 'irene/services/realtime';
import type FileQueueService from 'ember-file-upload/services/file-queue';
import type { UploadFile } from 'ember-file-upload';
import type UploadAppModel from 'irene/models/upload-app';
import type OffsecNewAssessmentService from 'irene/services/offsec-new-assessment';
import type { NewAssessmentStepState } from './step';

const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500 MB
const ALLOWED_EXTENSIONS = new Set(['apk', 'ipa', 'aab']);
const STARTED_SCAN_POLL_INTERVAL_MS = 3000;
const STARTED_SCAN_POLL_MAX_ATTEMPTS = 100;

// ember-file-upload's upload promise carries cancel(), which aborts the request
type UploadRequest = Promise<unknown> & { cancel?: () => unknown };

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const size = (bytes / Math.pow(1024, i)).toFixed(1);

  return `${size} ${units[i]}`;
}

export default class OffensiveSecurityNewAssessmentComponent extends Component {
  @service declare store: Store;
  @service declare intl: IntlService;
  @service declare router: RouterService;
  @service declare realtime: RealtimeService;
  @service declare fileQueue: FileQueueService;
  @service declare offsecNewAssessment: OffsecNewAssessmentService;
  @service('browser/window') declare window: Window;
  @service('notifications') declare notify: NotificationService;

  pendingTransition: Transition | null = null;
  isLeaveConfirmed = false;
  uploadRequest: UploadRequest | null = null;
  fileQueueName = 'offsecAssessmentUpload';

  @tracked currentFile: UploadFile | null = null;
  @tracked isStartingAssessment = false;
  @tracked showLeaveConfirm = false;

  constructor(owner: unknown, args: object) {
    super(owner, args);

    this.router.on('routeWillChange', this.handleRouteWillChange);
    this.window.addEventListener('beforeunload', this.handleBeforeUnload);
  }

  get progress(): number {
    const queue = this.fileQueue.find(this.fileQueueName);
    const prog = this.currentFile?.progress ?? queue?.progress ?? 0;

    return Math.min(100, Math.max(0, Math.round(prog)));
  }

  get formattedFileSize(): string {
    return formatFileSize(this.offsecNewAssessment.uploadedFile?.size);
  }

  get hasValidCredentials(): boolean {
    return this.offsecNewAssessment.completeCredentials.length > 0;
  }

  get isIosBuild(): boolean {
    const name = this.offsecNewAssessment.uploadedFile?.name ?? '';

    return name.toLowerCase().endsWith('.ipa');
  }

  get uploadStepState(): NewAssessmentStepState {
    return this.offsecNewAssessment.hasUploadedApp ? 'done' : 'current';
  }

  get typeStepState(): NewAssessmentStepState {
    return this.offsecNewAssessment.hasUploadedApp ? 'done' : 'upcoming';
  }

  get credentialsStepState(): NewAssessmentStepState {
    if (!this.offsecNewAssessment.hasUploadedApp) {
      return 'upcoming';
    }

    if (this.offsecNewAssessment.hasIncompleteCredential) {
      return 'current';
    }

    return this.hasValidCredentials ? 'done' : 'upcoming';
  }

  get isBeginDisabled(): boolean {
    if (this.isStartingAssessment) {
      return true;
    }

    if (!this.offsecNewAssessment.hasUploadedApp) {
      return true;
    }

    return this.offsecNewAssessment.hasIncompleteCredential;
  }

  /** Holds navigation while a build is uploading and asks the user first. */
  handleRouteWillChange = (transition: Transition) => {
    if (!this.uploadFile.isRunning || this.isLeaveConfirmed) {
      return;
    }

    transition.abort();
    this.pendingTransition = transition;
    this.showLeaveConfirm = true;
  };

  handleBeforeUnload = (event: BeforeUnloadEvent) => {
    if (this.uploadFile.isRunning) {
      event.preventDefault();
    }
  };

  @action
  handleStayOnPage() {
    this.showLeaveConfirm = false;
    this.pendingTransition = null;
  }

  @action
  handleLeaveAndCancelUpload() {
    const transition = this.pendingTransition;

    this.isLeaveConfirmed = true;
    this.showLeaveConfirm = false;
    this.pendingTransition = null;
    this.uploadRequest?.cancel?.();

    transition?.retry();
  }

  @action
  handleChangeBuild() {
    this.offsecNewAssessment.clearUploadedApp();
    this.offsecNewAssessment.clearCredentials();
  }

  @action
  validateFile(file: UploadFile): boolean {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
      this.notify.error(this.intl.t('invalidFileType'));

      return false;
    }

    if (file.size > MAX_FILE_SIZE) {
      this.notify.error(this.intl.t('offensiveSecurity.maxFileSizeExceeded'));

      return false;
    }

    return true;
  }

  // An action, not a task: leaving the page mid-save must still confirm the start and reset the form
  @action
  async beginAssessment() {
    const uploadItem = this.offsecNewAssessment.uploadItem;

    if (!uploadItem) {
      return;
    }

    this.isStartingAssessment = true;

    try {
      const credentialsPayload =
        this.offsecNewAssessment.completeCredentials.map((c) => ({
          role: c.role.trim(),
          role_label: c.role.trim(),
          username: c.username.trim(),
          email: c.username.trim(),
          password: c.password,
        }));

      await waitForPromise(
        uploadItem.save({
          adapterOptions: {
            offsec: true,
            assessment_type: this.offsecNewAssessment.assessmentType,
            credentials: credentialsPayload,
          },
        })
      );

      this.realtime.incrementProperty('SubmissionCounter');
      this.notify.success(this.intl.t('offensiveSecurity.assessmentStarted'));
      this.offsecNewAssessment.reset();
      this.offsecNewAssessment.markAssessmentStarted();
      this.waitForStartedScan.perform();
    } catch (error) {
      this.notify.error(parseError(error, this.intl.t('pleaseTryAgain')));
    } finally {
      this.isStartingAssessment = false;
    }
  }

  uploadFile = task(async (file: UploadFile) => {
    if (!this.validateFile(file)) {
      this.fileQueue.find(this.fileQueueName)?.remove(file);

      return;
    }

    this.currentFile = file;

    try {
      const uploadItem = (await waitForPromise(
        this.store.queryRecord('upload-app', { offsec: true })
      )) as UploadAppModel;

      this.uploadRequest = file.uploadBinary(uploadItem.url, {
        method: 'PUT',
        withCredentials: false,
      });

      await waitForPromise(this.uploadRequest);

      this.offsecNewAssessment.setUploadedApp({
        uploadItem,
        file: {
          name: file.name,
          size: file.size,
          type: file.type,
        },
      });

      this.notify.success(this.intl.t('fileUploadedSuccessfully'));
    } catch (error) {
      if (!this.isLeaveConfirmed) {
        this.notify.error(
          parseError(error, this.intl.t('errorWhileUploading'))
        );
      }
    } finally {
      this.currentFile = null;
      this.uploadRequest = null;
    }
  });

  /** Opens the scan the submission started once the list shows it; tries again later until it does. */
  waitForStartedScan = task({ restartable: true }, async (attempt = 1) => {
    try {
      const scans = await waitForPromise(
        this.store.query('offsec-scan', { limit: 50, offset: 0 })
      );

      const startedScan = this.offsecNewAssessment.findStartedScan(
        scans.slice()
      );

      if (startedScan) {
        this.offsecNewAssessment.clearAssessmentStarted();

        this.router.transitionTo(
          'authenticated.offensive-security.scan',
          startedScan.id
        );

        return;
      }
    } catch {
      // transient failure, keep polling
    }

    if (attempt < STARTED_SCAN_POLL_MAX_ATTEMPTS) {
      await timeout(STARTED_SCAN_POLL_INTERVAL_MS);

      this.waitForStartedScan.perform(attempt + 1);
    }
  });

  willDestroy() {
    super.willDestroy();

    this.router.off('routeWillChange', this.handleRouteWillChange);
    this.window.removeEventListener('beforeunload', this.handleBeforeUnload);
    this.offsecNewAssessment.clearCredentials();
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::NewAssessment': typeof OffensiveSecurityNewAssessmentComponent;
  }
}
