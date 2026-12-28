import type OffsecFindingModel from 'irene/models/offsec-finding';

/** `detail` keys whose values fill the finding page below its header. */
const CONTENT_DETAIL_KEYS = [
  'detection_backtrace',
  'static_evidence',
  'smali_patch',
  'patched_apk',
  'frida_script',
  'script',
  'exploit_script',
  'exploit',
  'impact',
  'business_risk',
  'bypass_attempted',
];

/** `detail.presentation` keys shown below the header; its summary and explanation belong to the header. */
const CONTENT_PRESENTATION_KEYS = [
  'detected',
  'exploit',
  'reproduce',
  'section_notes',
  'proof_evidence_id',
];

function pick(
  source: Record<string, unknown>,
  keys: string[]
): Record<string, unknown> {
  return Object.fromEntries(keys.map((key) => [key, source[key] ?? null]));
}

// Objects with the same entries in a different order compare equal.
function sortObjectKeys(_key: string, value: unknown): unknown {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
        a.localeCompare(b)
      )
    );
  }

  return value;
}

/**
 * Everything a finding shows below its header (signature, name, lede and posture), as one
 * comparable string. Two findings with the same key render the same page body.
 */
export function findingContentKey(finding: OffsecFindingModel): string {
  const detail = finding.detail ?? {};
  const presentation = detail['presentation'];

  return JSON.stringify(
    {
      evidence: finding.evidence ?? null,
      fridaScript: finding.fridaScript ?? null,
      impact: finding.impact ?? null,
      businessRisk: finding.businessRisk ?? null,
      detail: pick(detail, CONTENT_DETAIL_KEYS),
      presentation:
        presentation && typeof presentation === 'object'
          ? pick(
              presentation as Record<string, unknown>,
              CONTENT_PRESENTATION_KEYS
            )
          : null,
    },
    sortObjectKeys
  );
}

/**
 * Splits a protection's findings into pages: findings whose page body is the same share a page,
 * the rest get one each. Pages keep the order their first finding had.
 */
export function pageFindingsByContent(
  findings: OffsecFindingModel[]
): OffsecFindingModel[][] {
  const pages = new Map<string, OffsecFindingModel[]>();

  for (const finding of findings) {
    const key = findingContentKey(finding);

    pages.set(key, [...(pages.get(key) ?? []), finding]);
  }

  return [...pages.values()];
}
