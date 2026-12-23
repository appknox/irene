/* eslint-disable ember/use-ember-data-rfc-395-imports */
import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { task } from 'ember-concurrency';
import type Store from 'ember-data/store';
import type IntlService from 'ember-intl/services/intl';
import type RouterService from '@ember/routing/router-service';
import type { DS } from 'ember-data';

import parseError from 'irene/utils/parse-error';
import { isOverdueVulnerabilitiesOrdering } from 'irene/components/overdue-vulnerabilities/table';
import { organizationVulnerabilitySlaUrl } from 'irene/utils/vulnerability-sla';
import type IreneAjaxService from 'irene/services/ajax';
import type OrganizationService from 'irene/services/organization';
import type FileModel from 'irene/models/file';
import type ProjectOverdueVulnerabilityModel from 'irene/models/project-overdue-vulnerability';
import type { FileOverdueVulnerabilitiesQueryParams } from 'irene/routes/authenticated/dashboard/file/overdue-vulnerabilities';
import type { OrganizationVulnerabilitySlaResponse } from 'irene/utils/vulnerability-sla';

type OverdueVulnerabilitiesResponse =
  DS.AdapterPopulatedRecordArray<ProjectOverdueVulnerabilityModel> & {
    meta: { count: number };
  };

export interface OverdueVulnerabilitiesSignature {
  Args: {
    file: FileModel;
    queryParams: Partial<FileOverdueVulnerabilitiesQueryParams>;
  };
}

export const DEFAULT_OVERDUE_VULNERABILITIES_ORDERING = '-severity';
export const OVERDUE_VULNERABILITIES_PAGE_SIZES = [10, 25, 50];

export default class OverdueVulnerabilitiesComponent extends Component<OverdueVulnerabilitiesSignature> {
  @service declare intl: IntlService;
  @service declare store: Store;
  @service declare router: RouterService;
  @service declare ajax: IreneAjaxService;
  @service declare organization: OrganizationService;
  @service('notifications') declare notify: NotificationService;

  @tracked response: OverdueVulnerabilitiesResponse | null = null;
  @tracked limit: number;
  @tracked offset: number;
  @tracked ordering: string;
  @tracked showSlaPolicy = false;
  @tracked hasLoadError = false;
  @tracked isSlaEnabled: boolean | null = null;

  constructor(owner: unknown, args: OverdueVulnerabilitiesSignature['Args']) {
    super(owner, args);

    const { ordering } = args.queryParams;
    const limit = Number(args.queryParams.limit);
    const offset = Number(args.queryParams.offset);

    this.limit = OVERDUE_VULNERABILITIES_PAGE_SIZES.includes(limit)
      ? limit
      : (OVERDUE_VULNERABILITIES_PAGE_SIZES[0] as number);

    this.offset = Number.isInteger(offset) && offset >= 0 ? offset : 0;

    this.ordering =
      ordering && isOverdueVulnerabilitiesOrdering(ordering)
        ? ordering
        : DEFAULT_OVERDUE_VULNERABILITIES_ORDERING;

    this.fetchOverdueVulnerabilities.perform();
  }

  get overdueVulnerabilities() {
    return this.response?.slice() ?? [];
  }

  get totalCount() {
    return this.response?.meta?.count ?? 0;
  }

  get hasNoOverdueVulnerabilities() {
    return this.totalCount === 0;
  }

  get isSlaOff() {
    return this.isSlaEnabled === false;
  }

  get itemPerPageOptions() {
    return OVERDUE_VULNERABILITIES_PAGE_SIZES;
  }

  async queryOverdueVulnerabilities(projectId: string) {
    return (await this.store.query('project-overdue-vulnerability', {
      projectId,
      limit: this.limit,
      offset: this.offset,
      ordering: this.ordering,
    })) as OverdueVulnerabilitiesResponse;
  }

  setRouteQueryParams() {
    this.router.transitionTo({
      queryParams: {
        limit: this.limit,
        offset: this.offset,
        ordering: this.ordering,
      },
    });
  }

  @action
  handlePageChange({ limit, offset }: { limit: number; offset: number }) {
    this.limit = limit;
    this.offset = offset;
    this.reload();
  }

  @action
  handleItemPerPageChange({ limit }: { limit: number }) {
    this.limit = limit;
    this.offset = 0;
    this.reload();
  }

  @action
  handleOrderingChange(ordering: string) {
    this.ordering = ordering;
    this.offset = 0;
    this.reload();
  }

  @action
  openSlaPolicy() {
    this.showSlaPolicy = true;
  }

  @action
  closeSlaPolicy() {
    this.showSlaPolicy = false;
  }

  @action
  handleRetry() {
    this.fetchOverdueVulnerabilities.perform();
  }

  reload() {
    this.setRouteQueryParams();
    this.fetchOverdueVulnerabilities.perform();
  }

  fetchOverdueVulnerabilities = task({ restartable: true }, async () => {
    this.hasLoadError = false;

    try {
      if (this.isSlaEnabled === null) {
        const sla =
          await this.ajax.request<OrganizationVulnerabilitySlaResponse>(
            organizationVulnerabilitySlaUrl(this.organization.selected?.id)
          );

        this.isSlaEnabled = sla.enabled;
      }

      if (this.isSlaOff) {
        return;
      }

      const project = await this.args.file.project;

      let response = await this.queryOverdueVulnerabilities(project.id);

      // An offset past the last row (outdated link) falls back to the first page
      if (response.length === 0 && this.offset > 0) {
        this.offset = 0;
        this.setRouteQueryParams();

        response = await this.queryOverdueVulnerabilities(project.id);
      }

      this.response = response;
    } catch (error) {
      this.response = null;
      this.hasLoadError = true;

      this.notify.error(parseError(error, this.intl.t('pleaseTryAgain')));
    }
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    OverdueVulnerabilities: typeof OverdueVulnerabilitiesComponent;
  }
}
