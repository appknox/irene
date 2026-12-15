import Controller from '@ember/controller';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import type { AkBreadcrumbsItemProps } from 'irene/services/ak-breadcrumbs';

export default class AuthenticatedOffensiveSecurityIndexController extends Controller {
  @service declare intl: IntlService;

  queryParams = [
    {
      scan_limit: { type: 'number' as const },
    },
    {
      scan_offset: { type: 'number' as const },
    },
    {
      scan_query: { type: 'string' as const },
    },
    {
      scan_platform: { type: 'string' as const },
    },
    {
      scan_resilience: { type: 'string' as const },
    },
    {
      scan_status: { type: 'string' as const },
    },
    {
      scan_type: { type: 'string' as const },
    },
    {
      scan_sort: { type: 'string' as const },
    },
    {
      scan_sort_by: { type: 'string' as const },
    },
  ];

  scan_limit = 25;
  scan_offset = 0;
  scan_query = '';
  scan_platform = 'all';
  scan_resilience = 'all';
  scan_status = 'all';
  scan_type = 'all';
  scan_sort = 'desc';
  scan_sort_by = 'target';

  get breadcrumbs(): AkBreadcrumbsItemProps {
    return {
      title: this.intl.t('offensiveSecurity.attackRuns'),
      route: 'authenticated.offensive-security.index',
      routeGroup: 'offensive-security',
    };
  }
}
