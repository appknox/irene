import { ScrollToTop } from 'irene/utils/scroll-to-top';
import AkBreadcrumbsRoute from 'irene/utils/ak-breadcrumbs-route';

import type {
  PlatformFilter,
  ResilienceFilter,
  ScanTypeFilter,
  SortColumn,
  SortDirection,
  StatusFilter,
} from 'irene/components/offensive-security/attack-runs';

export interface OffensiveSecurityIndexRouteQueryParams {
  scan_limit: number;
  scan_offset: number;
  scan_query: string;
  scan_platform: PlatformFilter;
  scan_resilience: ResilienceFilter;
  scan_status: StatusFilter;
  scan_type: ScanTypeFilter;
  scan_sort: SortDirection;
  scan_sort_by: SortColumn;
}

export default class AuthenticatedOffensiveSecurityIndexRoute extends ScrollToTop(
  AkBreadcrumbsRoute
) {
  queryParams = {
    scan_limit: { refreshModel: true },
    scan_offset: { refreshModel: true },
    scan_query: { refreshModel: true },
    scan_platform: { refreshModel: true },
    scan_resilience: { refreshModel: true },
    scan_status: { refreshModel: true },
    scan_type: { refreshModel: true },
    scan_sort: { refreshModel: true },
    scan_sort_by: { refreshModel: true },
  };

  model(params: Partial<OffensiveSecurityIndexRouteQueryParams>) {
    const {
      scan_limit,
      scan_offset,
      scan_query,
      scan_platform,
      scan_resilience,
      scan_status,
      scan_type,
      scan_sort,
      scan_sort_by,
    } = params;

    return {
      queryParams: {
        scan_limit,
        scan_offset,
        scan_query,
        scan_platform,
        scan_resilience,
        scan_status,
        scan_type,
        scan_sort,
        scan_sort_by,
      },
    };
  }
}
