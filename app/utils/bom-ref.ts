interface BomRefItem {
  bomRef?: string | null;
  name: string;
  version?: string | null;
}

/**
 * Splits a bom-ref (`<ecosystem>::<group>:<name>`) into its ecosystem and group.
 * Swift packages are named by repository: `swift::github.com/<owner>/<name>`.
 */
export function parseBomRef(bomRef?: string | null) {
  const ref = bomRef ?? '';
  const ecosystem = ref.split(':')[0] ?? '';
  const separator = ref.indexOf('::');
  const identity = separator === -1 ? '' : ref.substring(separator + 2);

  if (ecosystem === 'swift' && !identity.includes(':')) {
    const end = Math.max(identity.lastIndexOf('/'), 0);

    return { ecosystem, group: identity.substring(0, end) };
  }

  const parts = identity.split(':');

  return { ecosystem, group: parts.length === 2 ? (parts[0] ?? '') : '' };
}

/** `pkg:maven/com.google.guava/guava@31.1` */
export function purlLabel({ bomRef, name, version }: BomRefItem) {
  const { ecosystem, group } = parseBomRef(bomRef);
  const groupPrefix = group ? `${group}/` : '';
  const versionSuffix = version ? `@${version}` : '';

  return `pkg:${ecosystem || 'generic'}/${groupPrefix}${name}${versionSuffix}`;
}

/** `maven::com.google.guava : guava`, or `cocoapods : Zip` when there is no group. */
export function componentTitle({ bomRef, name }: BomRefItem) {
  const { ecosystem, group } = parseBomRef(bomRef);

  if (!ecosystem) {
    return name;
  }

  return `${group ? `${ecosystem}::${group}` : ecosystem} : ${name}`;
}
