/** Remediation is always a bump to the first unaffected version. */

export const RemediationEcosystem = {
  MAVEN: 'maven',
  NPM: 'npm',
  COCOAPODS: 'cocoapods',
  SWIFT: 'swift',
  OTHER: 'other',
} as const;

export type RemediationEcosystemValue =
  (typeof RemediationEcosystem)[keyof typeof RemediationEcosystem];

const SUPPORTED: Record<string, RemediationEcosystemValue> = {
  maven: RemediationEcosystem.MAVEN,
  npm: RemediationEcosystem.NPM,
  cocoapods: RemediationEcosystem.COCOAPODS,
  swift: RemediationEcosystem.SWIFT,
};

/** Ecosystem from the bom ref's prefix (`maven::com.adobe.xmp:xmpcore`); unknown ones fall back to a generic block. */
export function ecosystemFromBomRef(
  bomRef?: string | null
): RemediationEcosystemValue {
  const prefix = (bomRef ?? '').split('::')[0]?.toLowerCase() ?? '';

  return SUPPORTED[prefix] ?? RemediationEcosystem.OTHER;
}

export function coordinateFromBomRef(bomRef?: string | null): string {
  const parts = (bomRef ?? '').split('::');

  return (parts.length > 1 ? parts.slice(1).join('::') : parts[0]) || '';
}

/** `via` arrives as `group/name`, which is maven's coordinate with the wrong separator. */
export function parentCoordinate(
  via: string | null | undefined,
  ecosystem: RemediationEcosystemValue
): string | null {
  if (!via) {
    return null;
  }

  return ecosystem === RemediationEcosystem.MAVEN ? via.replace('/', ':') : via;
}

export function isPatchRelease(current?: string | null, fix?: string | null) {
  const left = (current ?? '').split('.');
  const right = (fix ?? '').split('.');

  if (left.length < 2 || right.length < 2) {
    return false;
  }

  return left[0] === right[0] && left[1] === right[1];
}

export function releaseLine(version?: string | null): string | null {
  const parts = (version ?? '').split('.');

  return parts.length >= 2 ? `${parts[0]}.${parts[1]}` : null;
}

export function gradleDeclaredLine(
  coordinate: string,
  version?: string | null
) {
  const versionSuffix = version ? `:${version}` : '';

  return `implementation("${coordinate}${versionSuffix}")`;
}

export function gradleInsightCommand(coordinate: string) {
  return [
    './gradlew :app:dependencyInsight \\',
    `    --dependency ${coordinate} \\`,
    '    --configuration releaseRuntimeClasspath',
  ].join('\n');
}

export function gradleConstraintSnippet(
  coordinate: string,
  fixVersion: string,
  advisoryId: string
) {
  return [
    'dependencies {',
    '    constraints {',
    `        implementation("${coordinate}:${fixVersion}") {`,
    `            because("${advisoryId}")`,
    '        }',
    '    }',
    '}',
  ].join('\n');
}

export function gradleDirectSnippet(coordinate: string, fixVersion: string) {
  return [
    'dependencies {',
    `    implementation("${coordinate}:${fixVersion}")`,
    '}',
  ].join('\n');
}

/** The SBOM does not record the package manager, so all three npm pinning forms are shown. */
export function npmOverridesSnippet(name: string, fixVersion: string) {
  return [
    '// npm 8.3+',
    `"overrides": { "${name}": "${fixVersion}" }`,
    '',
    '// yarn',
    `"resolutions": { "${name}": "${fixVersion}" }`,
    '',
    '// pnpm',
    `"pnpm": { "overrides": { "${name}": "${fixVersion}" } }`,
  ].join('\n');
}

export function npmDirectCommand(name: string, fixVersion: string) {
  return `npm install ${name}@${fixVersion}`;
}

export function podfileSnippet(name: string, fixVersion: string) {
  return [
    `pod '${name}', '~> ${fixVersion}'`,
    '',
    `# then: pod update ${name}`,
  ].join('\n');
}

/** `github.com/owner/repo` from the backend or a `swift::` coordinate; null when it is only a package name. */
export function swiftRepositoryPath(value?: string | null): string | null {
  const path = (value ?? '').replace(/^https?:\/\//, '').replace(/\/+$/, '');

  return /^[^/\s]+\.[^/\s]+\/[^\s]+$/.test(path) ? path : null;
}

export function swiftPackageSnippet(repository: string, fixVersion: string) {
  return `.package(url: "https://${repository}", from: "${fixVersion}")`;
}

const VERSION_SEGMENT = /\d+|[a-z]+/gi;

function compareSegment(left = '0', right = '0') {
  const aNum = /^\d+$/.test(left);
  const bNum = /^\d+$/.test(right);

  if (aNum && bNum) {
    return Math.sign(Number(left) - Number(right));
  }

  if (aNum !== bNum) {
    return aNum ? 1 : -1;
  }

  return Math.sign(left.localeCompare(right));
}

/** `semver` cannot be used: maven versions often carry a fourth segment (`2.12.7.1`) that semver rejects. */
export function compareVersions(
  left?: string | null,
  right?: string | null
): number {
  const a = (left ?? '').match(VERSION_SEGMENT) ?? [];
  const b = (right ?? '').match(VERSION_SEGMENT) ?? [];
  const length = Math.max(a.length, b.length);

  for (let index = 0; index < length; index++) {
    const order = compareSegment(a[index], b[index]);

    if (order !== 0) {
      return order;
    }
  }

  return 0;
}

export function highestVersion(
  versions: Array<string | null | undefined>
): string | null {
  return versions.reduce<string | null>((best, version) => {
    if (!version) {
      return best;
    }

    return !best || compareVersions(version, best) > 0 ? version : best;
  }, null);
}

/** One fix per release line may be listed: pick the lowest above `current`, null if none (that would be a downgrade). */
export function applicableFixVersion(
  fixes: string[],
  current?: string | null
): string | null {
  if (!current) {
    return highestVersion(fixes);
  }

  const above = fixes
    .filter((fix) => compareVersions(fix, current) > 0)
    .sort(compareVersions);

  return above[0] ?? null;
}

const FLAVOURS = ['jre', 'android'] as const;

/** Guava ships `-jre` and `-android` builds; keep the flavour in use so the app does not swap library builds. */
export function matchFlavour(
  fix: string | null,
  current?: string | null
): string | null {
  const installed = FLAVOURS.find((flavour) =>
    (current ?? '').endsWith(`-${flavour}`)
  );
  const advised = FLAVOURS.find((flavour) =>
    (fix ?? '').endsWith(`-${flavour}`)
  );

  if (!fix || !installed || !advised || installed === advised) {
    return fix;
  }

  return `${fix.slice(0, -advised.length)}${installed}`;
}

export interface UpgradeCoverage {
  version: string | null;
  fixedCount: number;
  total: number;
}

/** The highest per-vulnerability fix and how many vulnerabilities it resolves. */
export function upgradeCoverage(
  fixes: Array<string | null | undefined>
): UpgradeCoverage {
  return {
    version: highestVersion(fixes),
    fixedCount: fixes.filter(Boolean).length,
    total: fixes.length,
  };
}

export function mavenCentralUrl(
  coordinate?: string | null,
  version?: string | null
): string | null {
  const [group, artifact, ...rest] = (coordinate ?? '').split(':');

  if (!group || !artifact || rest.length || !version) {
    return null;
  }

  return [
    'https://central.sonatype.com/artifact',
    encodeURIComponent(group),
    encodeURIComponent(artifact),
    encodeURIComponent(version),
  ].join('/');
}

export function mavenGroup(coordinate?: string | null): string | null {
  const [group, artifact] = (coordinate ?? '').split(':');

  return group && artifact ? group : null;
}

export function versionCatalogAlias(artifact?: string | null): string {
  return `libs.${(artifact ?? '').replace(/[-_]/g, '.')}`;
}

export interface RetestFrame {
  packageName: string | null;
  owner?: { kind?: string | null } | null;
}

function isLibraryFrame(frame: RetestFrame, libraryPackage: string | null) {
  if (frame.owner?.kind) {
    return frame.owner.kind === 'COMPONENT';
  }

  return Boolean(
    libraryPackage &&
    frame.packageName &&
    (frame.packageName === libraryPackage ||
      frame.packageName.startsWith(`${libraryPackage}.`))
  );
}

/** -1 when no frame can be attributed to the library. */
export function libraryEntryIndex(
  frames: RetestFrame[],
  libraryPackage: string | null
): number {
  return frames.findIndex((frame) => isLibraryFrame(frame, libraryPackage));
}

/** Null when ownership cannot be established: guessing would label a library-internal method as app code. */
export function appCallerIndex(
  frames: RetestFrame[],
  libraryPackage: string | null
): number | null {
  const libIndex = libraryEntryIndex(frames, libraryPackage);

  if (libIndex === -1) {
    return null;
  }

  const before = frames.slice(0, libIndex);
  const lastApp = before.map((f) => f.owner?.kind).lastIndexOf('APP');
  const index = lastApp === -1 ? libIndex - 1 : lastApp;

  return index > 0 ? index : null;
}
