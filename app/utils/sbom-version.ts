import * as semver from 'semver';

const TWO_PART_VERSION = /^\d+\.\d+(?=$|[-+])/;

/** `1.30` becomes `1.30.0`; anything else semver rejects stays unusable. */
function parseVersion(version?: string | null) {
  const text = version ?? '';

  return (
    semver.parse(text) ?? semver.parse(text.replace(TWO_PART_VERSION, '$&.0'))
  );
}

/**
 * True only when `version` is certainly older than `latest`. Versions that
 * cannot be compared (dates, hashes, four segments) are never called outdated.
 */
export function isOutdatedVersion(
  version?: string | null,
  latest?: string | null
): boolean {
  if (semver.valid(version) && semver.valid(latest)) {
    return semver.lt(version as string, latest as string);
  }

  const current = parseVersion(version);
  const newest = parseVersion(latest);

  // Suffixes such as `-jre` are not pre-releases, so for padded versions only
  // the numbers decide.
  return Boolean(current && newest && current.compareMain(newest) < 0);
}
