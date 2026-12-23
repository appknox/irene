const GHSA_ID = /^GHSA(-[0-9a-z]{4}){3}$/i;
const CVE_ID = /\bCVE-\d{4}-\d{4,}\b/i;

export interface SbomAdvisory {
  title?: string | null;
  url?: string | null;
}

export interface SbomAdvisoryLink {
  name: string;
  label: string;
  url: string;
}

interface AdvisorySource {
  vulnerabilityId?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  advisories?: SbomAdvisory[] | null;
}

function cveIdOf({ vulnerabilityId, advisories }: AdvisorySource) {
  const candidates = [
    vulnerabilityId,
    ...(advisories ?? []).flatMap(({ title, url }) => [title, url]),
  ];

  for (const candidate of candidates) {
    const match = CVE_ID.exec(candidate ?? '');

    if (match) {
      return match[0].toUpperCase();
    }
  }

  return null;
}

/**
 * Exact advisory pages for a vulnerability: GitHub for a GHSA id, NVD for a
 * CVE id, both when it has both. The CVE id of a GitHub advisory is only sent
 * in `advisories` ("CVE: CVE-2013-4437"). Ids from any other source keep the
 * general source link sent by the backend.
 */
export function sbomAdvisoryLinks(source: AdvisorySource): SbomAdvisoryLink[] {
  const id = source.vulnerabilityId?.trim() ?? '';
  const cveId = cveIdOf(source);
  const links: SbomAdvisoryLink[] = [];

  if (GHSA_ID.test(id)) {
    links.push({
      name: 'GitHub Security Advisory',
      label: id,
      url: `https://github.com/advisories/${id}`,
    });
  } else if (source.sourceUrl && id.toUpperCase() !== cveId) {
    links.push({
      name: source.sourceName ?? '',
      label: source.sourceUrl,
      url: source.sourceUrl,
    });
  }

  if (cveId) {
    links.push({
      name: 'NVD',
      label: cveId,
      url: `https://nvd.nist.gov/vuln/detail/${cveId}`,
    });
  }

  return links;
}
