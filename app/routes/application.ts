import Route from '@ember/routing/route';
import { service } from '@ember/service';
import { all } from 'rsvp';
import type IntlService from 'ember-intl/services/intl';
import type RouterService from '@ember/routing/router-service';

import type { SessionService } from 'irene/adapters/auth-base';
import type ConfigurationService from 'irene/services/configuration';
import type WhitelabelService from 'irene/services/whitelabel';
import type AnalyticsService from 'irene/services/analytics';
import type LoggerService from 'irene/services/logger';

interface HeadDataService {
  title: string;
  favicon: string;
}

export default class ApplicationRoute extends Route {
  @service declare headData: HeadDataService;
  @service declare intl: IntlService;
  @service declare whitelabel: WhitelabelService;
  @service declare configuration: ConfigurationService;
  @service declare analytics: AnalyticsService;
  @service declare session: SessionService;
  @service declare logger: LoggerService;
  @service declare router: RouterService;
  @service('browser/window') declare window: Window;

  async beforeModel(): Promise<void> {
    try {
      await this.session.setup();
    } catch (error) {
      this.logger.error('Failed to setup session', error);
    }

    // Fetch server and frontend configuration
    await all([
      this.configuration.serverConfigFetch(),
      this.configuration.getFrontendConfig(),
    ]);

    this.initializePosthogAfterFirstRender();

    return this.intl.setLocale(['en']);
  }

  /**
   * Starts PostHog once the first page has rendered and the browser is idle,
   * so its start-up work does not delay the first paint.
   */
  initializePosthogAfterFirstRender() {
    const initialize = () => {
      // Tests tear the app down before the idle callback can run.
      if (this.isDestroying || this.isDestroyed) {
        return;
      }

      try {
        this.analytics.initializePosthog();
      } catch (error) {
        this.logger.error('Failed to initialize PostHog', error);
      }
    };

    // The first route has rendered by the time routeDidChange fires; the idle
    // callback then runs after the browser paints it.
    const initializeWhenIdle = () => {
      this.router.off('routeDidChange', initializeWhenIdle);

      if (typeof this.window.requestIdleCallback === 'function') {
        this.window.requestIdleCallback(initialize, { timeout: 3000 });
      } else {
        setTimeout(initialize, 0);
      }
    };

    this.router.on('routeDidChange', initializeWhenIdle);
  }

  afterModel(): void {
    this.headData.title = this.whitelabel.name;
    this.headData.favicon = this.whitelabel.favicon;
  }

  model() {
    return {
      body_classes: `theme-${this.whitelabel.theme}`,
    };
  }
}
