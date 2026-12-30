import Component from '@glimmer/component';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import { service } from '@ember/service';
import { task } from 'ember-concurrency';
import type Store from 'ember-data/store';
import type IntlService from 'ember-intl/services/intl';

import type LoggerService from 'irene/services/logger';
import { isOutdatedVersion } from 'irene/utils/sbom-version';
import type SbomComponentModel from 'irene/models/sbom-component';
import type SbomVulnerabilityAuditModel from 'irene/models/sbom-vulnerability-audit';

export interface SbomComponentInsightsVulnerabilitiesSignature {
  Element: HTMLElement;
  Args: {
    sbomComponent: SbomComponentModel;
    selectedId?: string | null;
    onSelect: (displayId: string) => void;
  };
}

function cveFromSourceUrl(url?: string | null) {
  const cve = /CVE-\d{4}-\d{4,}/i.exec(url ?? '');

  return cve ? cve[0].toUpperCase() : null;
}

const FIRST_PAGE_LIMIT = 100;

const MAX_VULNERABILITIES = 500;

export default class SbomComponentInsightsVulnerabilitiesComponent extends Component<SbomComponentInsightsVulnerabilitiesSignature> {
  @service declare store: Store;
  @service declare intl: IntlService;
  @service declare logger: LoggerService;

  @tracked audits: SbomVulnerabilityAuditModel[] = [];
  @tracked loadFailed = false;

  constructor(
    owner: unknown,
    args: SbomComponentInsightsVulnerabilitiesSignature['Args']
  ) {
    super(owner, args);

    this.fetchVulnerabilities.perform();
  }

  get total() {
    return this.audits.length;
  }

  get showHeadingOutside() {
    return (
      this.fetchVulnerabilities.isRunning ||
      this.loadFailed ||
      this.hasNoVulnerabilities
    );
  }

  get hasNoVulnerabilities() {
    return this.total === 0;
  }

  get currentIndex() {
    const wanted = this.args.selectedId?.trim().toLowerCase();

    if (!wanted) {
      return 0;
    }

    const index = this.audits.findIndex(
      (audit) =>
        audit.sbVulnerability?.vulnerabilityId?.toLowerCase() === wanted ||
        cveFromSourceUrl(audit.sbVulnerability?.sourceUrl)?.toLowerCase() ===
          wanted
    );

    return index === -1 ? 0 : index;
  }

  get current() {
    return this.audits[this.currentIndex];
  }

  get reachability() {
    return this.current?.reachability ?? null;
  }

  get displayId() {
    const vulnerability = this.current?.sbVulnerability;
    const id = vulnerability?.vulnerabilityId ?? '';

    if (/^CVE-/i.test(id)) {
      return id;
    }

    return cveFromSourceUrl(vulnerability?.sourceUrl) ?? id;
  }

  get advisoryUrl() {
    const url = this.current?.sbVulnerability?.sourceUrl;

    if (url) {
      try {
        const { protocol, pathname } = new URL(url);
        const isHttp = protocol === 'https:' || protocol === 'http:';
        const isSpecific = /(GHSA-|CVE-)/i.test(pathname);

        if (isHttp && isSpecific) {
          return url;
        }
      } catch {
        // fall through to the id based URL
      }
    }

    const id = this.current?.sbVulnerability?.vulnerabilityId ?? '';

    if (/^GHSA(-[0-9a-z]{4}){3}$/i.test(id)) {
      return `https://github.com/advisories/${id}`;
    }

    if (/^CVE-\d{4}-\d{4,}$/i.test(id)) {
      return `https://nvd.nist.gov/vuln/detail/${id}`;
    }

    return null;
  }

  get advisoryTooltip() {
    const isGithub = /^https?:\/\/(www\.)?github\.com\//i.test(
      this.advisoryUrl ?? ''
    );

    return this.intl.t(
      isGithub
        ? 'sbomModule.componentInsights.openGithubAdvisory'
        : 'sbomModule.componentInsights.openAdvisory'
    );
  }

  get severityText() {
    return this.current?.sbVulnerability?.severityDisplayValue ?? '';
  }

  get outdatedText() {
    const { cleanVersion, cleanLatestVersion } = this.args.sbomComponent;

    if (!isOutdatedVersion(cleanVersion, cleanLatestVersion)) {
      return null;
    }

    return this.intl.t('sbomModule.componentInsights.outdated', {
      current: cleanVersion,
      latest: this.args.sbomComponent.isLatestVersionFromSwiftpm
        ? this.intl.t('sbomModule.versionViaSwiftpm', {
            version: cleanLatestVersion,
          })
        : cleanLatestVersion,
    });
  }

  get position() {
    return this.currentIndex + 1;
  }

  get isFirst() {
    return this.currentIndex <= 0;
  }

  get isLast() {
    return this.currentIndex >= this.total - 1;
  }

  get formattedTotal() {
    return String(this.total).padStart(2, '0');
  }

  @action
  goToPrevious() {
    this.handlePagerChange(this.currentIndex - 1);
  }

  @action
  goToNext() {
    this.handlePagerChange(this.currentIndex + 1);
  }

  @action
  goToPosition(position: number) {
    this.handlePagerChange(position - 1);
  }

  @action
  handlePagerChange(index: number) {
    const displayId = this.audits[index]?.sbVulnerability?.vulnerabilityId;

    if (displayId) {
      this.args.onSelect(displayId);
    }
  }

  @action
  retry() {
    this.fetchVulnerabilities.perform();
  }

  fetchVulnerabilities = task(async () => {
    this.loadFailed = false;

    try {
      const sbomComponentId = this.args.sbomComponent.id;

      const response = await this.store.query('sbom-vulnerability-audit', {
        limit: FIRST_PAGE_LIMIT,
        offset: 0,
        sbomComponentId,
      });

      const count = (response as unknown as { meta?: { count?: number } }).meta
        ?.count;

      // Pager must cover every vulnerability, so fetch the remainder at once.
      const firstPage = response.slice();
      const wanted = Math.min(count ?? 0, MAX_VULNERABILITIES);

      if (wanted > firstPage.length) {
        const rest = await this.store.query('sbom-vulnerability-audit', {
          limit: wanted - firstPage.length,
          offset: firstPage.length,
          sbomComponentId,
        });

        this.audits = [...firstPage, ...rest.slice()];
      } else {
        this.audits = firstPage;
      }
    } catch (error) {
      this.logger.debug('Could not load component vulnerabilities:', error);
      this.loadFailed = true;
    }
  });
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ComponentInsights::Vulnerabilities': typeof SbomComponentInsightsVulnerabilitiesComponent;
    'sbom/component-insights/vulnerabilities': typeof SbomComponentInsightsVulnerabilitiesComponent;
  }
}
