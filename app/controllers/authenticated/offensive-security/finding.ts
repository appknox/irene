import Controller from '@ember/controller';
import { service } from '@ember/service';
import type IntlService from 'ember-intl/services/intl';

import {
  findProtection,
  protectionTitle,
} from 'irene/utils/offsec-protection-posture';
import type { AkBreadcrumbsItemProps } from 'irene/services/ak-breadcrumbs';
import type OffsecScanModel from 'irene/models/offsec-scan';
import type OffsecFindingModel from 'irene/models/offsec-finding';

export default class AuthenticatedOffensiveSecurityFindingController extends Controller {
  @service declare intl: IntlService;

  declare model: { scan: OffsecScanModel; finding: OffsecFindingModel };

  // The page shows the finding's whole protection, so the crumb names the protection.
  get findingTitle(): string {
    const finding = this.model?.finding;
    const group = finding
      ? findProtection(this.model.scan?.findingList ?? [], String(finding.id))
      : undefined;

    if (group) {
      return protectionTitle(group.key);
    }

    return finding?.name || this.intl.t('offensiveSecurity.finding');
  }

  get breadcrumbs(): AkBreadcrumbsItemProps {
    const scanTitle =
      this.model?.scan?.displayName ||
      this.intl.t('offensiveSecurity.attackRun');
    const findingTitle = this.findingTitle;
    const scanId = this.model?.scan?.id;
    const findingId = this.model?.finding?.id;

    return {
      title: findingTitle,
      route: 'authenticated.offensive-security.finding',
      models: [scanId, findingId],
      routeGroup: 'offensive-security',

      parentCrumb: {
        title: this.intl.t('offensiveSecurity.results'),
        routeGroup: 'offensive-security',
        route: 'authenticated.offensive-security.results',
        models: [scanId],
      },

      fallbackCrumbs: [
        {
          title: this.intl.t('offensiveSecurity.attackRuns'),
          route: 'authenticated.offensive-security.index',
          routeGroup: 'offensive-security',
        },
        {
          title: scanTitle,
          route: 'authenticated.offensive-security.scan',
          models: [scanId],
          routeGroup: 'offensive-security',
        },
        {
          title: this.intl.t('offensiveSecurity.results'),
          route: 'authenticated.offensive-security.results',
          models: [scanId],
          routeGroup: 'offensive-security',
        },
        {
          title: findingTitle,
          route: 'authenticated.offensive-security.finding',
          models: [scanId, findingId],
          routeGroup: 'offensive-security',
        },
      ],
    };
  }
}
