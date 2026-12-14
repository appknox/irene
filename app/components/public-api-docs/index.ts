import Component from '@glimmer/component';
import { service } from '@ember/service';
import { action } from '@ember/object';
import { task } from 'ember-concurrency';
import { tracked } from 'tracked-built-ins';
import type IntlService from 'ember-intl/services/intl';
import { waitForPromise } from '@ember/test-waiters';

import parseError from 'irene/utils/parse-error';
import loadSwaggerUI from 'irene/utils/load-swagger-ui';
import loadPublicApiDocsStyles from 'irene/utils/load-public-api-docs-styles';
import type MeService from 'irene/services/me';
import type IreneAjaxService from 'irene/services/ajax';

export type SwaggerUIDataProps = Partial<
  Record<
    'components' | 'paths' | 'openapi' | 'info' | 'servers',
    string | object
  >
>;

export default class PublicApiDocsComponent extends Component {
  @service declare ajax: IreneAjaxService;
  @service declare intl: IntlService;
  @service declare me: MeService;
  @service('notifications') declare notify: NotificationService;

  @tracked data: SwaggerUIDataProps = {};
  @tracked selectedTab = 'apis';

  constructor(owner: unknown, args: object) {
    super(owner, args);

    // download the docs library together with the schema
    this.preloadSwaggerUI();
    this.fetchSchemaData.perform();
  }

  get tabItems() {
    return [
      {
        id: 'apis',
        label: 'API Endpoints',
        component: 'public-api-docs/api-endpoints' as const,
      },
      // {
      //   id: 'schemas',
      //   label: 'Schemas',
      //   component: 'public-api-docs/schemas' as const,
      // },
    ];
  }

  get activeTabComponent() {
    return this.tabItems.find((t) => t.id === this.selectedTab)?.component;
  }

  get showServiceAccountBtn() {
    const isOwner = this.me.org?.is_owner;
    const isAdmin = this.me.org?.is_admin;

    return isOwner || isAdmin;
  }

  @action
  handleTabClick(id: string | number) {
    this.selectedTab = id as string;
  }

  @action
  async intializeSwaggerUI(element: HTMLDivElement) {
    try {
      const [SwaggerUI] = await Promise.all([
        loadSwaggerUI(),
        loadPublicApiDocsStyles(),
      ]);

      if (this.isDestroying) {
        return;
      }

      SwaggerUI({
        spec: { ...this.data, paths: {}, components: {} },
        domNode: element,
        presets: [SwaggerUI.presets.apis, SwaggerUI.SwaggerUIStandalonePreset],
      });
    } catch (error) {
      this.notify.error(parseError(error, this.intl.t('pleaseTryAgain')));
    }
  }

  /**
   * Starts downloading the docs library and its styles. Both loaders cache
   * their promise, so intializeSwaggerUI reuses these; any failure is
   * reported there.
   */
  preloadSwaggerUI() {
    loadSwaggerUI().catch(() => {});
    loadPublicApiDocsStyles().catch(() => {});
  }

  fetchSchemaData = task(async () => {
    try {
      this.data = await waitForPromise(
        this.ajax.request<SwaggerUIDataProps>('/api/public_api/schema', {
          headers: { accept: 'application/json, */*' },
        })
      );
    } catch (error) {
      this.notify.error(parseError(error, this.intl.t('pleaseTryAgain')));
    }
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    PublicApiDocs: typeof PublicApiDocsComponent;
  }
}
