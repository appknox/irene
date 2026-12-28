import { OffsecFindingPostureEnum } from 'irene/models/offsec-finding';
import type { OffsecScanEmbeddedFinding } from 'irene/models/offsec-scan';

/** The three postures a protection is reported in; every other posture is left out. */
export type ProtectionPosture = 'bypassed' | 'neutralized' | 'held';

export interface ProtectionGroup {
  key: string;
  posture: ProtectionPosture;
  /** Worst first, so the lead finding carries the group's posture. */
  findings: OffsecScanEmbeddedFinding[];
}

const POSTURE = OffsecFindingPostureEnum;

/** Worst first. */
export const PROTECTION_POSTURES: ProtectionPosture[] = [
  'bypassed',
  'neutralized',
  'held',
];

/** Bypassed directly, bypassed indirectly (neutralized), or held; active_untested, not_enforced and untested are hidden. */
const POSTURE_BY_API: Record<string, ProtectionPosture> = {
  [POSTURE.BYPASSED]: 'bypassed',
  [POSTURE.REACTION_CUT]: 'neutralized',
  [POSTURE.BYPASSED_INFERRED]: 'neutralized',
  [POSTURE.HELD]: 'held',
  [POSTURE.HELD_INFERRED]: 'held',
};

/** Postures that mean the check was seen firing; inferred ones were deduced, not watched. */
const FIRED_POSTURES = new Set<string>([
  POSTURE.BYPASSED,
  POSTURE.HELD,
  POSTURE.REACTION_CUT,
  POSTURE.NOT_ENFORCED,
  POSTURE.ACTIVE_UNTESTED,
]);

/** The API's posture; scans synced before it sent one fall back to the outcome and trigger. */
function apiPostureOf(finding: OffsecScanEmbeddedFinding): string {
  if (finding.posture) {
    return finding.posture;
  }

  if (finding.outcome === 'bypassed') {
    return POSTURE.BYPASSED;
  }

  if (finding.outcome === 'resisted') {
    return POSTURE.HELD;
  }

  return finding.triggered ? POSTURE.ACTIVE_UNTESTED : POSTURE.UNTESTED;
}

function postureRank(finding: OffsecScanEmbeddedFinding): number {
  const posture = POSTURE_BY_API[apiPostureOf(finding)];

  return posture
    ? PROTECTION_POSTURES.indexOf(posture)
    : PROTECTION_POSTURES.length;
}

/** True when the check fired at runtime; a bypassed or held check must have, even without a backtrace flag. */
export function hasCheckFired(finding: OffsecScanEmbeddedFinding): boolean {
  return (
    Boolean(finding.triggered) || FIRED_POSTURES.has(apiPostureOf(finding))
  );
}

/**
 * Groups findings into protections by their key. A protection takes the posture of its worst
 * finding and is left out when that posture is not one that is reported.
 */
export function groupProtections(
  findings: OffsecScanEmbeddedFinding[]
): ProtectionGroup[] {
  const groupMap = new Map<string, OffsecScanEmbeddedFinding[]>();

  for (const finding of findings) {
    const key =
      finding.group || finding.signature_id || finding.category || 'other';

    groupMap.set(key, [...(groupMap.get(key) ?? []), finding]);
  }

  const groups: ProtectionGroup[] = [];

  for (const [key, list] of groupMap.entries()) {
    list.sort(
      (a, b) =>
        postureRank(a) - postureRank(b) || (a.order ?? 0) - (b.order ?? 0)
    );

    const posture =
      POSTURE_BY_API[apiPostureOf(list[0] as OffsecScanEmbeddedFinding)];

    if (posture) {
      groups.push({ key, posture, findings: list });
    }
  }

  return groups;
}

/** The protection a finding belongs to, grouped as the protection list groups them. */
export function findProtection(
  findings: OffsecScanEmbeddedFinding[],
  findingId: string
): ProtectionGroup | undefined {
  return groupProtections(findings).find((group) =>
    group.findings.some((finding) => String(finding.id) === findingId)
  );
}

const TITLE_ACRONYMS: Record<string, string> = {
  ssl: 'SSL',
  tls: 'TLS',
  usb: 'USB',
  sdk: 'SDK',
  ocr: 'OCR',
  api: 'API',
  cwe: 'CWE',
  cve: 'CVE',
  apk: 'APK',
  ipa: 'IPA',
};

/** A protection key such as `jailbreak_detection` as a title: `Jailbreak Detection`. */
export function protectionTitle(key: string): string {
  return key
    .split(/[-_/]+/)
    .filter(Boolean)
    .map((word) => {
      const lower = word.toLowerCase();

      return (
        TITLE_ACRONYMS[lower] ?? word.charAt(0).toUpperCase() + lower.slice(1)
      );
    })
    .join(' ');
}

/** How many protections sit in each reported posture, counted the way the protection list groups them. */
export function countProtections(
  findings: OffsecScanEmbeddedFinding[]
): Record<ProtectionPosture, number> {
  const counts: Record<ProtectionPosture, number> = {
    bypassed: 0,
    neutralized: 0,
    held: 0,
  };

  for (const group of groupProtections(findings)) {
    counts[group.posture]++;
  }

  return counts;
}
