import { service } from '@ember/service';
import type Store from '@ember-data/store';

import { ScrollToTop } from 'irene/utils/scroll-to-top';
import AkBreadcrumbsRoute from 'irene/utils/ak-breadcrumbs-route';
import type AuthenticatedOffensiveSecurityResultsController from 'irene/controllers/authenticated/offensive-security/results';

export default class AuthenticatedOffensiveSecurityResultsRoute extends ScrollToTop(
  AkBreadcrumbsRoute
) {
  @service declare store: Store;

  queryParams = {
    goal: { replace: false },
    view: { replace: false },
    tab: { replace: true },
  };

  // Coming from the scan page the finished scan's detail is already loaded; only a live or list-only record is refetched
  model({ scan_id }: { scan_id: string }) {
    const cached = this.store.peekRecord('offsec-scan', scan_id);

    if (cached?.isLoadedTerminal) {
      return cached;
    }

    return this.store.findRecord('offsec-scan', scan_id, { reload: true });
  }

  resetController(
    controller: AuthenticatedOffensiveSecurityResultsController,
    isExiting: boolean
  ) {
    if (isExiting) {
      controller.set('goal', null);
      controller.set('view', null);
      controller.set('tab', null);
    }
  }
}
