import type { AkChipColor } from 'irene/components/ak-chip';
import {
  FindingExposure,
  ReachabilityVerdict,
  WitnessOwnerKind,
  type ReachabilityVerdictValue,
  type WitnessOwnerKindValue,
} from 'irene/models/sbom-file';

export interface SbomReachabilityWitnessEdge {
  caller: string;
  callee: string;
  edge_type?: string;
}

export interface SbomReachabilityWitnessOwner {
  kind: WitnessOwnerKindValue;
  component_ref?: string | null;
  label?: string | null;
}

/** Carried beside `witness_path`: the entry point has no incoming edge to hold annotations. */
export interface SbomReachabilityWitnessNode {
  signature: string;
  note?: string | null;
  owner?: SbomReachabilityWitnessOwner | null;
  edge_type?: string;
}

export interface SbomReachabilityTarget {
  label?: string | null;
  presence?: string;
  verdict?: string;
  match_technique?: string;
  capability_tier?: string;
  explanation?: string | null;
  narrative?: string | null;
  reasoning?: string | null;
  has_witness?: boolean;
}

export interface SbomReachabilityFinding {
  verdict: string;
  exposure?: string;
  target_presence?: string;
  summary?: string;
  target?: string | null;
  targets?: SbomReachabilityTarget[];
  targets_count?: number;
  blockers?: string[];
  witness_path?: SbomReachabilityWitnessEdge[];
  witness_nodes?: SbomReachabilityWitnessNode[];
}

export interface SbomComponentReachability {
  verdict: string;
  exposure?: string;
  code_presence?: string;
  path_found_count: number;
  potential_count?: number;
  no_path_found_count?: number;
  advisory_count: number;
  /** Every finding without a conclusion, including the unsupported ones. */
  unknown_count: number;
  unsupported_count?: number;
  /** Why the component is "Not supported"; absent for other verdicts. */
  summary?: string;
}

/** Splits `unknown_count` so "Not supported" is never shown as "Inconclusive". */
export function unresolvedReachabilityCounts(
  reachability?: SbomComponentReachability | null
): { inconclusive: number; unsupported: number } {
  const total = reachability?.unknown_count ?? 0;

  // Older scans have no `unsupported_count`. Inconclusive outranks unsupported
  // in the rollup, so an unsupported component has only unsupported findings.
  const unsupported =
    reachability?.unsupported_count ??
    (reachability?.verdict === ReachabilityVerdict.UNSUPPORTED ? total : 0);

  return { inconclusive: total - unsupported, unsupported };
}

const QUIET_VERDICTS = new Set<string>([
  ReachabilityVerdict.UNKNOWN,
  ReachabilityVerdict.UNSUPPORTED,
]);

const PATH_FOUND_VERDICTS = new Set<string>([
  ReachabilityVerdict.REACHABLE,
  ReachabilityVerdict.CONFIRMED_REACHABLE,
  ReachabilityVerdict.CONDITION_MET,
]);

const POTENTIAL_VERDICTS = new Set<string>([
  ReachabilityVerdict.POTENTIALLY_REACHABLE,
  ReachabilityVerdict.CONDITION_POSSIBLY_MET,
]);

const NO_PATH_VERDICTS = new Set<string>([
  ReachabilityVerdict.NO_PATH_FOUND,
  ReachabilityVerdict.CONDITION_NOT_MET,
]);

export function isPathFoundVerdict(verdict?: string | null): boolean {
  return PATH_FOUND_VERDICTS.has(verdict ?? '');
}

export function isQuietReachabilityVerdict(verdict?: string | null): boolean {
  return !verdict || QUIET_VERDICTS.has(verdict);
}

export function shouldShowReachabilityDetail(
  finding?: SbomReachabilityFinding | null
): boolean {
  if (!finding) {
    return false;
  }

  if (finding.target || finding.witness_path?.length) {
    return true;
  }

  if (!isQuietReachabilityVerdict(finding.verdict)) {
    return true;
  }

  const blockers = finding.blockers ?? [];

  return blockers.length > 0;
}

const CHIP_COLORS: Partial<Record<ReachabilityTone, AkChipColor>> = {
  reachable: 'error',
  potential: 'warn',
};

export function reachabilityChipColor(verdict?: string | null): AkChipColor {
  return CHIP_COLORS[reachabilityTone(verdict)] ?? 'default';
}

export type ReachabilityTone =
  'reachable' | 'potential' | 'inconclusive' | 'no-path' | 'unsupported';

export function reachabilityTone(verdict?: string | null): ReachabilityTone {
  if (isPathFoundVerdict(verdict)) {
    return 'reachable';
  }

  if (POTENTIAL_VERDICTS.has(verdict ?? '')) {
    return 'potential';
  }

  if (NO_PATH_VERDICTS.has(verdict ?? '')) {
    return 'no-path';
  }

  return verdict === ReachabilityVerdict.UNSUPPORTED
    ? 'unsupported'
    : 'inconclusive';
}

export type ReachabilityChipVariant = 'filled' | 'semi-filled';

/** Reachable is the only solid badge; every other verdict stays semi-filled. */
export function reachabilityChipVariant(
  verdict?: string | null
): ReachabilityChipVariant {
  return reachabilityTone(verdict) === 'reachable' ? 'filled' : 'semi-filled';
}

const LABEL_KEYS: Record<ReachabilityTone, string> = {
  reachable: 'sbomModule.reachability.pathFound',
  potential: 'sbomModule.reachability.potential',
  'no-path': 'sbomModule.reachability.noPathFound',
  unsupported: 'sbomModule.reachability.unsupported',
  inconclusive: 'sbomModule.reachability.inconclusive',
};

export function reachabilityLabelKey(verdict?: string | null): string {
  return LABEL_KEYS[reachabilityTone(verdict)];
}

/** Maps the engine's folded exposure back to a verdict family so label/color/copy stay single-sourced. */
const EXPOSURE_TO_VERDICT: Record<string, ReachabilityVerdictValue> = {
  [FindingExposure.CONFIRMED]: ReachabilityVerdict.CONFIRMED_REACHABLE,
  [FindingExposure.POTENTIAL]: ReachabilityVerdict.POTENTIALLY_REACHABLE,
  [FindingExposure.NONE_OBSERVED]: ReachabilityVerdict.NO_PATH_FOUND,
  [FindingExposure.UNSUPPORTED]: ReachabilityVerdict.UNSUPPORTED,
  [FindingExposure.UNKNOWN]: ReachabilityVerdict.UNKNOWN,
};

export function verdictForExposure(
  exposure?: string | null
): ReachabilityVerdictValue | null {
  if (!exposure) {
    return null;
  }

  return EXPOSURE_TO_VERDICT[exposure] ?? ReachabilityVerdict.UNKNOWN;
}

const EXPLANATION_KEYS: Record<ReachabilityTone, string> = {
  reachable: 'sbomModule.reachability.explanation.reachable',
  potential: 'sbomModule.reachability.explanation.potential',
  'no-path': 'sbomModule.reachability.explanation.noPathFound',
  unsupported: 'sbomModule.reachability.explanation.unsupported',
  inconclusive: 'sbomModule.reachability.explanation.inconclusive',
};

export function reachabilityExplanationKey(verdict?: string | null): string {
  return EXPLANATION_KEYS[reachabilityTone(verdict)];
}

/** Engine codes are grouped into customer-facing categories; the raw code stays as a tooltip. */
const BLOCKER_CATEGORY_KEYS: [pattern: RegExp, key: string][] = [
  [
    /INSUFFICIENT_MEMORY|MEMORY_ADMISSION_DEFERRED|DEX_PARSER_MEMORY_PRESSURE|_LIMIT_EXCEEDED$|_TIMEOUT$/,
    'resourceLimit',
  ],
  [/TARGET_DATA_MISSING/, 'noTargetData'],
  [/^IOS_TARGET_SYMBOL_NOT_OBSERVED$/, 'notInBinary'],
  [/^IOS_TARGET_SYMBOL_AMBIGUOUS$/, 'ambiguousSymbol'],
  [/^IOS_ENTRY_ROOT_NOT_OBSERVED$/, 'iosEntryPoint'],
  [
    /^IOS_(?:DIRECT_CALL_PATH_NOT_FOUND|INDIRECT_DISPATCH_UNMODELED)$/,
    'iosIndirectCalls',
  ],
  [/TARGET_NOT_OBSERVED|COMPONENT_CODE_NOT_OBSERVED/, 'notInBinary'],
  [/^R8_/, 'obfuscation'],
  [
    /REFLECTION_|METHOD_HANDLE_|INVOKE_CUSTOM_|DYNAMIC_CODE_LOADING|NESTED_DEX_|PACKAGED_DEX_|DYNAMIC_CLASS_LOADERS/,
    'dynamicCode',
  ],
  [/^JNI_/, 'nativeBoundary'],
  [/FLUTTER_|DART_|HERMES|REACT_NATIVE_|REACT_METHOD_/, 'framework'],
  [/TARGET_CAPABILITY_/, 'limitedEvidence'],
  [/ARTIFACT_|INSTALLED_SPLIT_|AAB_|ANDROID_DELIVERY_VIEW_/, 'artifact'],
];

export function blockerCategoryKey(blocker: string): string {
  const found = BLOCKER_CATEGORY_KEYS.find(([pattern]) =>
    pattern.test(blocker)
  );

  return `sbomModule.reachability.blockerCategories.${found?.[1] ?? 'other'}`;
}

const DEX_PRIMITIVE_NAMES: Record<string, string> = {
  V: 'void',
  Z: 'boolean',
  B: 'byte',
  S: 'short',
  C: 'char',
  I: 'int',
  J: 'long',
  F: 'float',
  D: 'double',
};

function formatDexType(descriptor: string, offset: number): [string, number] {
  let index = offset;
  let arrays = 0;

  while (descriptor[index] === '[') {
    arrays += 1;
    index += 1;
  }

  let type: string;
  const char = descriptor[index] ?? '';

  if (char === 'L') {
    const end = descriptor.indexOf(';', index);
    type = descriptor
      .slice(index + 1, end === -1 ? undefined : end)
      .replaceAll('/', '.')
      .replaceAll('$', '.');
    index = end === -1 ? descriptor.length : end + 1;
  } else {
    type = DEX_PRIMITIVE_NAMES[char] ?? char;
    index += 1;
  }

  return [`${type}${'[]'.repeat(arrays)}`, index];
}

const DEX_SIGNATURE_PATTERN = /^L([^;]+);->([^()]+)(\(.*)?$/;

/** Non-DEX signatures pass through unchanged. */
export function formatDexSignature(signature: string): string {
  const match = DEX_SIGNATURE_PATTERN.exec(signature);

  if (!match) {
    return signature;
  }

  const [, rawOwner = '', name = '', params] = match;

  const owner = rawOwner.replaceAll('/', '.').replaceAll('$', '.');

  const simpleName = owner.split('.').pop() ?? name;
  const method = name === '<init>' ? simpleName : name;

  if (!params) {
    return `${owner}.${method}`;
  }

  const paramTypes: string[] = [];
  let index = 1;

  while (index < params.length && params[index] !== ')') {
    const [type, next] = formatDexType(params, index);
    paramTypes.push(type);
    index = next;
  }

  return `${owner}.${method}(${paramTypes.join(', ')})`;
}

/** DEX signatures are read raw so `$` nested-class markers survive; dotless (Swift) symbols pass through whole. */
export function shortSignature(signature: string): {
  packageName: string | null;
  display: string;
} {
  const dex = DEX_SIGNATURE_PATTERN.exec(signature);

  if (dex) {
    const [, rawOwner = '', name = ''] = dex;
    const segments = rawOwner.split('/');
    const className = segments.pop() ?? '';
    const method = name === '<init>' ? className : name;

    return {
      packageName: segments.join('.') || null,
      display: `${className}.${method}()`,
    };
  }

  const segments = (signature.split('(')[0] ?? signature).split('.');

  if (segments.length < 2) {
    return { packageName: null, display: signature };
  }

  const method = segments.pop() as string;
  const className = segments.pop() as string;

  return {
    packageName: segments.join('.') || null,
    display: `${className}.${method}()`,
  };
}

export interface SbomReachabilityWitnessItem {
  display: string;
  shortDisplay: string;
  packageName: string | null;
  signature: string;
  edgeType?: string;
  note?: string | null;
  owner?: SbomReachabilityWitnessOwner | null;
}

function toWitnessItem(
  node: SbomReachabilityWitnessNode
): SbomReachabilityWitnessItem {
  const short = shortSignature(node.signature);

  return {
    signature: node.signature,
    display: formatDexSignature(node.signature),
    shortDisplay: short.display,
    packageName: short.packageName,
    edgeType:
      node.edge_type && node.edge_type !== 'DIRECT'
        ? node.edge_type
        : undefined,
    note: node.note ?? null,
    owner: node.owner ?? null,
  };
}

export function witnessNodesFromPath(
  path?: SbomReachabilityWitnessEdge[] | null
): SbomReachabilityWitnessNode[] {
  if (!path?.length) {
    return [];
  }

  const [first, ...rest] = path;

  if (!first) {
    return [];
  }

  return [
    { signature: first.caller },
    { signature: first.callee, edge_type: first.edge_type },
    ...rest.map((edge) => ({
      signature: edge.callee,
      edge_type: edge.edge_type,
    })),
  ].filter((node) => node.signature);
}

/** Without `witness_nodes` the path is derived from the edges and renders unannotated. */
export function reachabilityWitnessPathItems(
  finding?: SbomReachabilityFinding | null
): SbomReachabilityWitnessItem[] {
  const nodes = finding?.witness_nodes?.length
    ? finding.witness_nodes
    : witnessNodesFromPath(finding?.witness_path);

  return nodes.filter((node) => node.signature).map(toWitnessItem);
}

export interface SbomReachabilityWitnessGroup<
  T extends SbomReachabilityWitnessItem = SbomReachabilityWitnessItem,
> {
  kind: WitnessOwnerKindValue | null;
  label: string | null;
  componentRef: string | null;
  items: T[];
}

/** Unowned paths return a single anonymous group and render flat. */
export function groupWitnessByOwner<T extends SbomReachabilityWitnessItem>(
  items: T[]
): SbomReachabilityWitnessGroup<T>[] {
  const groups: SbomReachabilityWitnessGroup<T>[] = [];

  for (const item of items) {
    const kind = item.owner?.kind ?? null;
    const label = item.owner?.label ?? null;
    const last = groups.at(-1);

    if (last?.kind === kind && last?.label === label) {
      last?.items.push(item);
      continue;
    }

    groups.push({
      kind,
      label,
      componentRef: item.owner?.component_ref ?? null,
      items: [item],
    });
  }

  return groups;
}

/** Last app-owned frame before control leaves the app; -1 when ownership is unknown. */
export function fixHereWitnessIndex(
  items: SbomReachabilityWitnessItem[]
): number {
  for (let index = items.length - 1; index >= 0; index -= 1) {
    const current = items[index];
    const next = items[index + 1];

    if (
      current?.owner?.kind === WitnessOwnerKind.APP &&
      next &&
      next.owner?.kind !== WitnessOwnerKind.APP
    ) {
      return index;
    }
  }

  return -1;
}

/** The explanation is two parts (App behavior, Analyst assessment); the second quotes raw signatures, so it stays behind a disclosure. */
const NARRATIVE_BEHAVIOR_PREFIX = 'App behavior:';
const NARRATIVE_DETAIL_PREFIX = 'Analyst assessment:';

export interface SbomReachabilityNarrative {
  behavior: string;
  detail: string | null;
}

export function splitWitnessNarrative(
  narrative?: string | null
): SbomReachabilityNarrative | null {
  const raw = narrative?.trim();

  if (!raw) {
    return null;
  }

  const behavior: string[] = [];
  const detail: string[] = [];

  for (const block of raw.split(/\n\s*\n/)) {
    const text = block.trim();

    if (!text) {
      continue;
    }

    if (text.startsWith(NARRATIVE_DETAIL_PREFIX)) {
      detail.push(text.slice(NARRATIVE_DETAIL_PREFIX.length).trim());
    } else if (text.startsWith(NARRATIVE_BEHAVIOR_PREFIX)) {
      behavior.push(text.slice(NARRATIVE_BEHAVIOR_PREFIX.length).trim());
    } else {
      behavior.push(text);
    }
  }

  return {
    behavior: behavior.join('\n\n'),
    detail: detail.join('\n\n') || null,
  };
}

export interface SbomReachabilityTargetSplit {
  called: SbomReachabilityTarget[];
  alsoAffected: SbomReachabilityTarget[];
}

/** Payloads predating `has_witness` fall back to the serializer's rule: it promotes the first witness-bearing target. */
export function splitFindingTargets(
  finding?: SbomReachabilityFinding | null
): SbomReachabilityTargetSplit {
  const targets = finding?.targets ?? [];

  if (!targets.length) {
    return { called: [], alsoAffected: [] };
  }

  if (targets.some((target) => target.has_witness !== undefined)) {
    return {
      called: targets.filter((target) => target.has_witness),
      alsoAffected: targets.filter((target) => !target.has_witness),
    };
  }

  const [first, ...rest] = targets;

  return finding?.witness_path?.length && first
    ? { called: [first], alsoAffected: rest }
    : { called: [], alsoAffected: targets };
}

export function findingDisplayVerdict(
  finding?: SbomReachabilityFinding | null
): string | null {
  return verdictForExposure(finding?.exposure) ?? finding?.verdict ?? null;
}

export function isConfirmedFinding(
  finding?: SbomReachabilityFinding | null
): boolean {
  return isPathFoundVerdict(findingDisplayVerdict(finding));
}

export function isReachableOrPotentialFinding(
  finding?: SbomReachabilityFinding | null
): boolean {
  const verdict = findingDisplayVerdict(finding);

  return isPathFoundVerdict(verdict) || POTENTIAL_VERDICTS.has(verdict ?? '');
}

/** A not-reachable verdict is a proven absence so it still splits; inconclusive or untraced does not. */
export function isTargetCallStatusUnknown(
  finding?: SbomReachabilityFinding | null
): boolean {
  if (!finding) {
    return false;
  }

  const verdict = findingDisplayVerdict(finding);

  if (verdict === ReachabilityVerdict.UNKNOWN) {
    return true;
  }

  if (NO_PATH_VERDICTS.has(verdict ?? '')) {
    return false;
  }

  const hasWitness =
    reachabilityWitnessPathItems(finding).length > 0 ||
    (finding.targets ?? []).some((target) => target.has_witness);

  return !hasWitness;
}

export type SbomReasoningSegment =
  | { kind: 'text'; text: string }
  | { kind: 'verdict'; verdict: string; raw: string };

const REASONING_TOKEN_VERDICTS: Record<string, string> = {
  REACHABLE: ReachabilityVerdict.REACHABLE,
  CONFIRMED_REACHABLE: ReachabilityVerdict.CONFIRMED_REACHABLE,
  POTENTIALLY_REACHABLE: ReachabilityVerdict.POTENTIALLY_REACHABLE,
  NOT_REACHABLE: ReachabilityVerdict.NO_PATH_FOUND,
  NO_PATH_FOUND: ReachabilityVerdict.NO_PATH_FOUND,
  INCONCLUSIVE: ReachabilityVerdict.UNKNOWN,
};

const KNOWN_VERDICTS = new Set<string>(Object.values(ReachabilityVerdict));

const LEADING_VERDICT_TOKEN = /^([A-Z][A-Z_]{3,})[.:](?=\s|$)/;

/** Case-sensitive so plain-English "reachable" and Title Case advisory names stay prose. */
const TRAILING_TITLE_WORD = String.raw`(?!\s+[A-Z])`;

const INLINE_VERDICT_PATTERNS = [
  String.raw`\b(?:(?:CONFIRMED|POTENTIALLY|NOT|[Nn]ot)[_ ])?REACHABLE\b`,
  String.raw`\bNO[_ ]PATH[_ ]FOUND\b`,
  String.raw`\bINCONCLUSIVE\b`,
  String.raw`\b(?:[Pp]otentially|[Nn]ot) Reachable\b${TRAILING_TITLE_WORD}`,
  String.raw`\b(?:Potentially|Not) reachable\b${TRAILING_TITLE_WORD}`,
  String.raw`\bReachable\b${TRAILING_TITLE_WORD}`,
  String.raw`\bInconclusive\b${TRAILING_TITLE_WORD}`,
];

const INLINE_VERDICT_SOURCE = INLINE_VERDICT_PATTERNS.join('|');

function reasoningTokenVerdict(raw: string): string | null {
  const token = raw.toUpperCase().replace(/\s+/g, '_');
  const mapped = REASONING_TOKEN_VERDICTS[token];

  if (mapped) {
    return mapped;
  }

  return KNOWN_VERDICTS.has(token) ? token : null;
}

function splitInlineVerdicts(text: string): SbomReasoningSegment[] {
  const segments: SbomReasoningSegment[] = [];
  const pattern = new RegExp(INLINE_VERDICT_SOURCE, 'g');
  let cursor = 0;
  let match = pattern.exec(text);

  while (match) {
    const raw = match[0];
    const verdict = reasoningTokenVerdict(raw) as string;

    if (match.index > cursor) {
      segments.push({ kind: 'text', text: text.slice(cursor, match.index) });
    }

    segments.push({ kind: 'verdict', verdict, raw });
    cursor = match.index + raw.length;
    match = pattern.exec(text);
  }

  if (cursor < text.length) {
    segments.push({ kind: 'text', text: text.slice(cursor) });
  }

  return segments;
}

/** Splits a reasoning paragraph into prose and verdict runs; a leading raw token is consumed with its punctuation. */
export function tokenizeReasoning(
  text?: string | null
): SbomReasoningSegment[] {
  if (!text) {
    return [];
  }

  const leading = LEADING_VERDICT_TOKEN.exec(text);
  const leadingVerdict = leading
    ? reasoningTokenVerdict(leading[1] ?? '')
    : null;

  if (!leading || !leadingVerdict) {
    return splitInlineVerdicts(text);
  }

  return [
    { kind: 'verdict', verdict: leadingVerdict, raw: leading[1] ?? '' },
    ...splitInlineVerdicts(text.slice(leading[0].length)),
  ];
}
