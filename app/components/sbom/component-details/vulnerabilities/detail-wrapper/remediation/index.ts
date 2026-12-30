import Component from '@glimmer/component';
import type SbomComponentModel from 'irene/models/sbom-component';
import type SbomVulnerabilityAuditModel from 'irene/models/sbom-vulnerability-audit';
import {
  isReachableOrPotentialFinding,
  reachabilityWitnessPathItems,
} from 'irene/utils/sbom-reachability';
import {
  RemediationEcosystem,
  type RemediationEcosystemValue,
  appCallerIndex,
  applicableFixVersion,
  compareVersions,
  coordinateFromBomRef,
  ecosystemFromBomRef,
  gradleConstraintSnippet,
  gradleDeclaredLine,
  gradleDirectSnippet,
  gradleInsightCommand,
  highestVersion,
  isPatchRelease,
  mavenCentralUrl,
  matchFlavour,
  mavenGroup,
  npmDirectCommand,
  npmOverridesSnippet,
  parentCoordinate,
  podfileSnippet,
  releaseLine,
  swiftPackageSnippet,
  swiftRepositoryPath,
  upgradeCoverage,
  versionCatalogAlias,
} from 'irene/utils/sbom-remediation';

export interface SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationSignature {
  Args: {
    sbomVulnerabilityAudit: SbomVulnerabilityAuditModel;
    sbomComponent?: SbomComponentModel | null;
    componentAudits?: SbomVulnerabilityAuditModel[] | null;
  };
}

const FIND_KEYS: Record<RemediationEcosystemValue, string> = {
  [RemediationEcosystem.MAVEN]: 'sbomModule.remediation.find.maven',
  [RemediationEcosystem.NPM]: 'sbomModule.remediation.find.npm',
  [RemediationEcosystem.COCOAPODS]: 'sbomModule.remediation.find.cocoapods',
  [RemediationEcosystem.SWIFT]: 'sbomModule.remediation.find.swift',
  [RemediationEcosystem.OTHER]: 'sbomModule.remediation.find.other',
};

interface RetestRow {
  entry: string;
  caller: string | null;
  advisories: string[];
}

function advisoryIdOf(audit: SbomVulnerabilityAuditModel): string {
  return audit.sbVulnerability?.get?.('vulnerabilityId') ?? '';
}

function auditFixVersion(
  audit: SbomVulnerabilityAuditModel,
  current: string | null
): string | null {
  const fixes = (audit.parsedVersions ?? [])
    .map((parsed) =>
      parsed.version_range
        ? audit.humanizedVersionRange(parsed.version_range)?.fixedRange
        : null
    )
    .filter(Boolean) as string[];

  return matchFlavour(applicableFixVersion(fixes, current), current);
}

function retestRoute(
  audit: SbomVulnerabilityAuditModel,
  libraryPackage: string | null
): { entry: string; caller: string | null } | null {
  if (!isReachableOrPotentialFinding(audit.reachability)) {
    return null;
  }

  const frames = reachabilityWitnessPathItems(audit.reachability);
  const [entry] = frames;

  if (!entry) {
    return null;
  }

  const callerIndex = appCallerIndex(frames, libraryPackage);

  return {
    entry: entry.shortDisplay,
    caller:
      callerIndex === null ? null : (frames[callerIndex]?.shortDisplay ?? null),
  };
}

export default class SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationComponent extends Component<SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationSignature> {
  get reachability() {
    return this.args.sbomVulnerabilityAudit.reachability;
  }

  get isEligible() {
    return isReachableOrPotentialFinding(this.reachability);
  }

  get ownFixVersion() {
    return auditFixVersion(
      this.args.sbomVulnerabilityAudit,
      this.currentVersion
    );
  }

  get componentAudits() {
    const audit = this.args.sbomVulnerabilityAudit;
    const audits = this.args.componentAudits ?? [];

    return audits.includes(audit) ? audits : [audit, ...audits];
  }

  get coverage() {
    return upgradeCoverage(
      this.componentAudits.map((a) => auditFixVersion(a, this.currentVersion))
    );
  }

  get fixVersion() {
    if (!this.ownFixVersion) {
      return null;
    }

    return highestVersion([this.coverage.version, this.ownFixVersion]);
  }

  get showOwnFixNote() {
    return Boolean(
      this.ownFixVersion && this.ownFixVersion !== this.fixVersion
    );
  }

  get coverageKey() {
    const { fixedCount, total } = this.coverage;

    if (total <= 1) {
      return 'sbomModule.remediation.coverage.single';
    }

    return fixedCount === total
      ? 'sbomModule.remediation.coverage.all'
      : 'sbomModule.remediation.coverage.partial';
  }

  get upgradeVersionUrl() {
    return this.isMaven
      ? mavenCentralUrl(this.coordinate, this.fixVersion)
      : null;
  }

  get shouldShow() {
    return Boolean(
      this.isEligible && this.fixVersion && this.component && this.componentName
    );
  }

  get findKey() {
    if (this.isTransitive) {
      return 'sbomModule.remediation.find.transitive';
    }

    return FIND_KEYS[this.ecosystem];
  }

  get hasDetailedSteps() {
    return Boolean(this.isMaven && this.coordinate && this.searchTarget);
  }

  get hasUpgradeSnippet() {
    if (this.isSwift || this.isFrozenPod) {
      return Boolean(this.swiftRepository);
    }

    return Boolean(this.coordinate);
  }

  get isSwift() {
    return this.ecosystem === RemediationEcosystem.SWIFT;
  }

  /** The fix was released after the pod stopped being published, so no `pod` line can reach it. */
  get isFrozenPod() {
    const lastPodVersion = this.component?.cocoapodsLatestVersion;

    return Boolean(
      this.isCocoapods &&
      lastPodVersion &&
      compareVersions(this.fixVersion, lastPodVersion) > 0
    );
  }

  get swiftRepository() {
    return (
      swiftRepositoryPath(this.component?.swiftRepository) ??
      (this.isSwift ? swiftRepositoryPath(this.coordinate) : null)
    );
  }

  get usesSwiftPackageManager() {
    return this.hasUpgradeSnippet && (this.isSwift || this.isFrozenPod);
  }

  get component() {
    return this.args.sbomComponent ?? null;
  }

  get componentName() {
    return this.component?.name ?? '';
  }

  get currentVersion() {
    return this.component?.version ? this.component.cleanVersion : null;
  }

  get coordinate() {
    return coordinateFromBomRef(this.component?.bomRef);
  }

  get ecosystem() {
    return ecosystemFromBomRef(this.component?.bomRef);
  }

  get isMaven() {
    return this.ecosystem === RemediationEcosystem.MAVEN;
  }

  get isNpm() {
    return this.ecosystem === RemediationEcosystem.NPM;
  }

  get isCocoapods() {
    return this.ecosystem === RemediationEcosystem.COCOAPODS;
  }

  get isTransitive() {
    return Boolean(this.component?.isDependency && this.parentName);
  }

  /** A frozen pod has no version to pin, so the pinning advice does not apply to it. */
  get showTransitiveUpgrade() {
    return this.isTransitive && !this.isFrozenPod;
  }

  get parentName() {
    return this.component?.via || null;
  }

  get parentVersion() {
    return this.component?.viaVersion || null;
  }

  get parentCoordinate() {
    return parentCoordinate(this.parentName, this.ecosystem);
  }

  get advisoryId() {
    return advisoryIdOf(this.args.sbomVulnerabilityAudit);
  }

  get fixedAdvisoryIds() {
    const ids = this.componentAudits
      .filter((a) => auditFixVersion(a, this.currentVersion))
      .map(advisoryIdOf)
      .filter(Boolean);

    return ids.length ? ids.join(', ') : this.advisoryId;
  }

  get parentArtifact() {
    return this.parentName?.split(/[/:]/).pop() ?? null;
  }

  get searchTarget() {
    return this.isTransitive ? this.parentArtifact : this.componentName;
  }

  get catalogAlias() {
    return versionCatalogAlias(this.searchTarget);
  }

  get importPackage() {
    return mavenGroup(this.coordinate) ?? this.componentName;
  }

  get dependencyChain() {
    return [this.parentName as string, this.componentName].filter(
      Boolean
    ) as string[];
  }

  get isPatchBump() {
    return isPatchRelease(this.currentVersion, this.fixVersion);
  }

  get fixReleaseLine() {
    return releaseLine(this.fixVersion);
  }

  get declaredLine() {
    return gradleDeclaredLine(
      this.parentCoordinate ?? this.coordinate,
      this.isTransitive ? this.parentVersion : this.currentVersion
    );
  }

  get insightCommand() {
    return gradleInsightCommand(this.coordinate);
  }

  get upgradeSnippet() {
    const fix = this.fixVersion as string;

    if (this.usesSwiftPackageManager) {
      return swiftPackageSnippet(this.swiftRepository as string, fix);
    }

    if (this.isNpm) {
      return this.isTransitive
        ? npmOverridesSnippet(this.coordinate, fix)
        : npmDirectCommand(this.coordinate, fix);
    }

    if (this.isCocoapods) {
      return podfileSnippet(this.coordinate, fix);
    }

    return this.isTransitive
      ? gradleConstraintSnippet(this.coordinate, fix, this.fixedAdvisoryIds)
      : gradleDirectSnippet(this.coordinate, fix);
  }

  get upgradeFileLabel() {
    if (this.isNpm) {
      return 'package.json';
    }

    if (this.usesSwiftPackageManager) {
      return 'Package.swift';
    }

    if (this.isCocoapods) {
      return 'Podfile';
    }

    return 'app/build.gradle.kts';
  }

  get retestRows() {
    const libraryPackage = this.isMaven ? mavenGroup(this.coordinate) : null;
    const rows = new Map<string, RetestRow>();

    for (const audit of this.componentAudits) {
      const route = retestRoute(audit, libraryPackage);

      if (!route) {
        continue;
      }

      const key = `${route.entry}|${route.caller ?? ''}`;
      const row = rows.get(key) ?? { ...route, advisories: [] };

      row.advisories.push(advisoryIdOf(audit));
      rows.set(key, row);
    }

    return [...rows.values()].map((row) => ({
      ...row,
      advisories: row.advisories.filter(Boolean).join(', '),
    }));
  }

  get libraryLabel() {
    return [this.componentName, this.currentVersion].filter(Boolean).join(' ');
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'Sbom::ComponentDetails::Vulnerabilities::DetailWrapper::Remediation': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationComponent;
    'sbom/component-details/vulnerabilities/detail-wrapper/remediation': typeof SbomComponentDetailsVulnerabilitiesDetailWrapperRemediationComponent;
  }
}
