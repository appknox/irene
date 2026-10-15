import { capitalize } from '@ember/string';
import type IntlService from 'ember-intl/services/intl';

import { cvssFields } from 'irene/utils/offsec-cvss';
import type {
  GoalCredential,
  GoalPath,
  GoalPathStep,
  GoalTechnique,
  GoalTechniqueStatus,
  GoalVerdict,
  PentestFinding,
  PentestGoalResult,
  PentestHypothesis,
  PentestPlan,
  PentestTechnique,
  ResolvedGoalResult,
} from 'irene/models/offsec-scan';

const VERDICTS = new Set<GoalVerdict>([
  'exploited',
  'partial',
  'weakness',
  'untested',
  'held',
]);

/** Returns the goal's verdict when the API sent a known one, so older payloads keep their page. */
export function normalizeGoalVerdict(raw?: string | null): GoalVerdict | null {
  const verdict = (raw || '').toLowerCase() as GoalVerdict;

  return VERDICTS.has(verdict) ? verdict : null;
}

/** The label shown on a technique's pill: its result in the goal verdict's words. */
export function techniqueVerdict(status: GoalTechniqueStatus): GoalVerdict {
  return {
    exploited: 'exploited',
    confirmed: 'weakness',
    safe: 'held',
    not_tested: 'untested',
  }[status] as GoalVerdict;
}

/** The colour of a technique's pill; a confirmed weakness is amber here, though blue on a goal. */
export function techniqueTone(status: GoalTechniqueStatus): GoalVerdict {
  return {
    exploited: 'exploited',
    confirmed: 'partial',
    safe: 'held',
    not_tested: 'untested',
  }[status] as GoalVerdict;
}

export interface GoalTechniqueMetrics {
  exploited: number;
  tested: number;
  testedUnexploited: number;
  safe: number;
  notTested: number;
  total: number;
}

/** How many techniques were exploited, tested, found safe or never run. */
export function goalTechniqueMetrics(
  techniques: GoalTechnique[]
): GoalTechniqueMetrics {
  const count = (status: GoalTechniqueStatus) =>
    techniques.filter((t) => t.status === status).length;

  const tested = techniques.length - count('not_tested');

  return {
    exploited: count('exploited'),
    tested,
    testedUnexploited: tested - count('exploited'),
    safe: count('safe'),
    notTested: count('not_tested'),
    total: techniques.length,
  };
}

const SUCCEEDED_PLAN = new Set(['succeeded', 'achieved']);

/** An API token as words: "credential_assignment" -> "Credential assignment". */
export function humanize(raw?: string): string {
  const text = (raw || '').replace(/[_-]+/g, ' ').trim();

  return capitalize(text);
}

function isSucceeded(plan: PentestPlan): boolean {
  return SUCCEEDED_PLAN.has((plan.status || '').toLowerCase());
}

function sentence(raw?: string): string {
  const text = (raw || '').trim();

  if (!text) {
    return '';
  }

  const capital = capitalize(text);

  return /[.!?]$/.test(capital) ? capital : `${capital}.`;
}

/** The file or target a finding was read from, without the verb that read it ("read_file x" -> "x"). */
function findingTarget(finding: PentestFinding): string {
  return (finding.where ?? finding.places?.[0] ?? '').replace(/^\w+\s+/, '');
}

function isDemonstrated(finding: PentestFinding): boolean {
  return /\b(demonstrated|proven|confirmed|exploited)\b/i.test(
    finding.exploitability ?? ''
  );
}

/** The quote when it shows the secret; when the secret is cut off or garbled in it, the value itself. */
export function secretText(finding: PentestFinding): string | undefined {
  const { quote, value } = finding;

  if (value && !quote?.includes(value)) {
    return value;
  }

  return quote || undefined;
}

function credentialFromFinding(finding: PentestFinding): GoalCredential {
  return {
    quote: secretText(finding),
    exploitability_because:
      sentence(finding.exploitability_because) || undefined,
    severity_because: (finding.severity_because ?? [])
      .map(sentence)
      .filter(Boolean),
  };
}

/** "credential-runtime", "credential_runtime" and "Credential runtime" all read the same. */
function sameName(a?: string, b?: string): boolean {
  const name = humanize(a).toLowerCase();

  return Boolean(name) && name === humanize(b).toLowerCase();
}

/**
 * The findings behind a technique the API sent. Its id names one ("credential_assignment-30" is
 * the 30th finding); otherwise those whose redacted value its evidence shows, or, failing that,
 * those of the same kind and pattern.
 */
function findingsForTechnique(
  technique: GoalTechnique,
  findings: PentestFinding[]
): PentestFinding[] {
  const [, pattern, position] = /^(.+)-(\d+)$/.exec(technique.id) ?? [];
  const byId = findings[Number(position) - 1];

  if (pattern && byId?.pattern === pattern) {
    return [byId];
  }

  const evidence = technique.evidence ?? '';

  const byValue = findings.filter(
    // an all-star redaction like "********" would match every line
    (f) => /[^*]/.test(f.redacted ?? '') && evidence.includes(f.redacted ?? '')
  );

  return byValue.length
    ? byValue
    : findings.filter(
        (f) =>
          sameName(f.kind, technique.category) &&
          sameName(f.pattern, technique.name)
      );
}

/**
 * Gives each technique the API sent the credentials of the findings behind it. When it sent no
 * techniques, or no paths and no route in its detail, they are built from the findings instead.
 */
function withCredentials(
  goal: ResolvedGoalResult,
  intl: IntlService
): ResolvedGoalResult {
  const findings = goal.findings ?? [];

  if (!findings.length) {
    return goal;
  }

  if (!goal.techniques?.length) {
    const hasRoute =
      parseGoalDetail(goal.detail, goal.description).route.length > 0;

    return {
      ...goal,
      techniques: findings.map((finding, index) =>
        techniqueFromFinding(finding, index, intl)
      ),
      paths:
        goal.paths?.length || hasRoute
          ? goal.paths
          : pathsFromFindings(findings, intl),
    };
  }

  const claimed = new Set<PentestFinding>();
  // credentials the API filled in itself name no finding, so none can be called left over
  const sentCredentials = goal.techniques.some((t) => t.credentials?.length);

  const techniques = goal.techniques.map((technique) => {
    // a technique that names its findings lists them instead of matched credentials
    if (technique.findings?.length) {
      return { ...technique, ...cvssFields(technique.findings) };
    }

    if (technique.credentials?.length) {
      return technique;
    }

    const matched = findingsForTechnique(technique, findings);

    matched.forEach((finding) => claimed.add(finding));

    return matched.length
      ? {
          ...technique,
          ...cvssFields(matched),
          credentials: matched.map(credentialFromFinding),
        }
      : technique;
  });

  return {
    ...goal,
    techniques,
    unclaimed_findings: sentCredentials
      ? []
      : unclaimedFindings(techniques, findings, claimed),
  };
}

/** The findings no technique lists or was matched to; the goal page shows them on their own, since no card would. */
function unclaimedFindings(
  techniques: GoalTechnique[],
  findings: PentestFinding[],
  claimed: Set<PentestFinding>
): PentestFinding[] {
  const listedIds = new Set(
    techniques.flatMap((t) => (t.findings ?? []).map((f) => f.id))
  );

  return findings.filter(
    (f) => !claimed.has(f) && !(f.id && listedIds.has(f.id))
  );
}

function techniqueFromFinding(
  finding: PentestFinding,
  index: number,
  intl: IntlService
): GoalTechnique {
  const [flaw = '', ...rest] = finding.severity_because ?? [];
  const target = findingTarget(finding);

  const technique: GoalTechnique = {
    id: `finding-${index}`,
    category:
      humanize(finding.kind) ||
      intl.t('offensiveSecurity.goalView.findingFallback'),
    name: humanize(finding.pattern) || humanize(finding.verb),
    flaw,
    status: isDemonstrated(finding) ? 'exploited' : 'confirmed',
    description:
      [flaw, finding.exploitability_because, ...(finding.facts ?? [])]
        .map(sentence)
        .filter(Boolean)
        .join(' ') || undefined,
    location: finding.where ?? finding.places?.join(', '),
    evidence: secretText(finding),
    tried: rest.join(' ') || undefined,
    credentials: [credentialFromFinding(finding)],
    ...cvssFields([finding]),
  };

  if (technique.status === 'exploited') {
    technique.repro = [
      intl.t('offensiveSecurity.goalView.ranAgainst', {
        verb: finding.verb ?? intl.t('offensiveSecurity.goalView.theAgent'),
        target,
      }),
      sentence(finding.exploitability_because),
    ].filter(Boolean);
  }

  return technique;
}

/** One path per file the secrets were read from, each step being one secret recovered there. */
function pathsFromFindings(
  findings: PentestFinding[],
  intl: IntlService
): GoalPath[] {
  const byTarget = new Map<string, { finding: PentestFinding; id: string }[]>();

  findings.forEach((finding, index) => {
    if (!isDemonstrated(finding)) {
      return;
    }

    const target = findingTarget(finding);
    const group = byTarget.get(target) ?? [];

    group.push({ finding, id: `finding-${index}` });
    byTarget.set(target, group);
  });

  return [...byTarget.entries()].map(([target, group]) => ({
    type: 'individual',
    steps: group.map(({ finding, id }) => ({
      label: id,
      text: `${humanize(finding.pattern)} — ${
        secretText(finding) ?? finding.redacted ?? ''
      }`,
    })),
    outcome: intl.t('offensiveSecurity.goalView.secretsRecovered', {
      count: group.length,
      target,
    }),
    summary: sentence(group[0]?.finding.exploitability_because),
  }));
}

/** The plan's observations as "verb: note" lines, the closest thing to evidence a plan has. */
function planEvidence(plan: PentestPlan, goal: PentestGoalResult): string {
  const byId = new Map((goal.observations ?? []).map((o) => [o.id, o]));

  return (plan.observations ?? [])
    .map((id) => byId.get(id))
    .filter((o): o is NonNullable<typeof o> => Boolean(o))
    .map((o) => `${o.verb}: ${o.note}`)
    .join('\n');
}

function techniqueFromPlan(
  plan: PentestPlan,
  goal: PentestGoalResult,
  intl: IntlService
): GoalTechnique {
  const status = (plan.status || '').toLowerCase();

  const base = {
    id: `plan-${plan.number}`,
    category:
      humanize(plan.steps[0]) ||
      intl.t('offensiveSecurity.goalView.planCategory', {
        number: plan.number,
      }),
    name: plan.hypothesis,
    flaw: plan.expected,
  };

  if (isSucceeded(plan)) {
    return {
      ...base,
      status: 'exploited',
      description: plan.reasoning,
      repro: plan.steps.map(humanize),
      evidence: planEvidence(plan, goal) || undefined,
    };
  }

  return {
    ...base,
    status: status === 'spent' ? 'safe' : 'not_tested',
    tried: plan.reasoning,
    safe_result: plan.reason,
  };
}

function pathFromPlan(plan: PentestPlan): GoalPath {
  return {
    type: plan.steps.length > 1 ? 'chain' : 'individual',
    steps: plan.steps.map((text, index) => ({
      text,
      // the first step carries the technique, so the path has an exploit card under it
      label: index === 0 ? `plan-${plan.number}` : undefined,
    })),
    outcome: plan.expected || plan.hypothesis,
    summary: plan.hypothesis,
  };
}

const AGENT_STATUSES = new Set(['worked', 'failed', 'unproven']);

function isAgentTechnique(
  technique: GoalTechnique | PentestTechnique
): technique is PentestTechnique {
  return AGENT_STATUSES.has(technique.status);
}

/** A technique that worked is exploited on a goal the agent exploited, a weakness on any other. */
function agentTechniqueStatus(
  technique: PentestTechnique,
  exploitedGoal: boolean
): GoalTechniqueStatus {
  if (technique.status === 'worked') {
    return exploitedGoal ? 'exploited' : 'confirmed';
  }

  // unproven: the agent saw the weakness but never carried it through
  return technique.status === 'failed' ? 'safe' : 'confirmed';
}

/** One "Pattern: value" line per value the agent recovered, each value once. */
function agentEvidence(
  technique: PentestTechnique,
  intl: IntlService
): string | undefined {
  const lines = (technique.evidence ?? [])
    .filter((e) => e.value)
    .map(
      (e) =>
        `${humanize(e.pattern) || intl.t('offensiveSecurity.goalView.valueFallback')}: ${e.value}`
    );

  return [...new Set(lines)].join('\n') || undefined;
}

/** The hypotheses sent in full; a bare id has nothing to show. */
function fullHypotheses(
  raw?: (PentestHypothesis | string)[]
): PentestHypothesis[] | undefined {
  const list = (raw ?? []).filter(
    (h): h is PentestHypothesis => typeof h === 'object' && h !== null
  );

  return list.length ? list : undefined;
}

/** The agent sometimes leaves "..." where it wrote nothing; that reads as no text at all. */
function agentText(raw?: string): string {
  const text = (raw ?? '').trim();

  return /^[.…\s]*$/.test(text) ? '' : text;
}

function techniqueFromAgent(
  technique: PentestTechnique,
  exploitedGoal: boolean,
  intl: IntlService
): GoalTechnique {
  const status = agentTechniqueStatus(technique, exploitedGoal);
  const how = sentence(agentText(technique.how)) || undefined;

  return {
    id: technique.id,
    category: humanize(technique.category),
    name: technique.name,
    flaw: '',
    status,
    impact: agentText(technique.impact) || undefined,
    evidence: agentEvidence(technique, intl),
    tried: how,
    repro: technique.status === 'worked' && how ? [how] : undefined,
    safe_result: sentence(agentText(technique.why_failed)) || undefined,
    fix: agentText(technique.fix) || undefined,
    paths: technique.paths ?? [],
    findings: technique.findings?.length ? technique.findings : undefined,
    hypotheses: fullHypotheses(technique.hypotheses),
  };
}

/** The reviewer judged it not a real issue; such findings are left out everywhere. */
export function isFalsePositive(finding: PentestFinding): boolean {
  return finding.audit?.status === 'fp';
}

/** The findings the reviewer kept. */
export function keptFindings(findings?: PentestFinding[]): PentestFinding[] {
  return (findings ?? []).filter((f) => !isFalsePositive(f));
}

/** The goal without the findings the reviewer marked false positives, on the goal and on each technique. */
function withoutFalsePositives(goal: PentestGoalResult): PentestGoalResult {
  const hasFalsePositive = [
    ...(goal.findings ?? []),
    ...(goal.techniques ?? []).flatMap((t) => t.findings ?? []),
  ].some(isFalsePositive);

  if (!hasFalsePositive) {
    return goal;
  }

  return {
    ...goal,
    findings: goal.findings && keptFindings(goal.findings),
    techniques: goal.techniques?.map((technique) =>
      technique.findings
        ? { ...technique, findings: keptFindings(technique.findings) }
        : technique
    ),
  };
}

/** The goal with each technique the agent reported in the shape the goal page reads. */
function withAgentTechniques(
  goal: PentestGoalResult,
  intl: IntlService
): ResolvedGoalResult {
  // without an agent technique every technique already has the goal page's shape
  if (!goal.techniques?.some(isAgentTechnique)) {
    return goal as ResolvedGoalResult;
  }

  const verdict = normalizeGoalVerdict(goal.verdict);
  const exploitedGoal = verdict === 'exploited' || verdict === 'partial';

  return {
    ...goal,
    techniques: goal.techniques.map((technique) =>
      isAgentTechnique(technique)
        ? techniqueFromAgent(technique, exploitedGoal, intl)
        : technique
    ),
  };
}

/**
 * The goal as the single-card page needs it. Fields the API sent win; the rest are built from the
 * findings and attack plans every goal already has, so older payloads open the same page.
 */
export function resolveGoalView(
  raw: PentestGoalResult,
  intl: IntlService
): ResolvedGoalResult {
  const goal = withAgentTechniques(withoutFalsePositives(raw), intl);

  if (normalizeGoalVerdict(goal.verdict) || goal.goal_id === 'login') {
    return withCredentials(goal, intl);
  }

  const findingTechniques = (goal.findings ?? []).map((finding, index) =>
    techniqueFromFinding(finding, index, intl)
  );
  const plans = goal.plans ?? [];
  const paths = [
    ...plans.filter(isSucceeded).map(pathFromPlan),
    ...pathsFromFindings(goal.findings ?? [], intl),
  ];

  const techniques = [
    ...plans.map((plan) => techniqueFromPlan(plan, goal, intl)),
    ...findingTechniques,
  ];

  const exploited = techniques.some((t) => t.status === 'exploited');

  let verdict: GoalVerdict = 'untested';

  if (exploited) {
    verdict = goal.status === 'completed' ? 'exploited' : 'partial';
  } else if (findingTechniques.length > 0) {
    verdict = 'weakness';
  } else if (goal.status === 'completed') {
    verdict = 'held';
  }

  return {
    ...goal,
    verdict,
    description: goal.description ?? goal.reason,
    detail: goal.detail ?? goal.reason,
    paths: goal.paths ?? paths,
    techniques: goal.techniques ?? techniques,
  };
}

export interface GoalDetail {
  /** What is left of the detail once the description, route and ruled-out list are taken out. */
  intro: string;
  route: GoalPathStep[];
  ruledOut: string[];
}

// "{{obs:12:credential_assignment}}" points at an observation; only its name reads as text
const OBS_PLACEHOLDER = /\{\{obs:\d+:([^}]+)\}\}/g;

const WORD = /^\w+$/;
const STEP_NUMBER = /^\d+\./;

function splitOnce(text: string, marker: string): [string, string] {
  const index = text.indexOf(marker);

  return index === -1
    ? [text, '']
    : [text.slice(0, index), text.slice(index + marker.length)];
}

/** Reads "read_file(2. read the cache sidecar)" or "list_files(target=x, 1. list Caches)". */
function routeStep(raw: string): GoalPathStep {
  const open = raw.indexOf('(');
  const verb = raw.slice(0, open);

  if (open < 1 || !raw.endsWith(')') || !WORD.test(verb)) {
    return { text: raw };
  }

  let args = raw.slice(open + 1, -1);
  const comma = args.indexOf(',');

  if (args.startsWith('target=') && comma !== -1) {
    args = args.slice(comma + 1).trimStart();
  }

  args = args.replace(STEP_NUMBER, '').trimStart();

  return { verb, text: sentence(args) || verb };
}

/** Splits a goal's detail into its intro, the "Route: a → b" steps and the "Ruled out: x; y" list. */
export function parseGoalDetail(
  detail?: string,
  description?: string
): GoalDetail {
  let text = (detail ?? '')
    .replace(OBS_PLACEHOLDER, (_, name: string) => name.replaceAll('_', ' '))
    .trim();

  const lead = (description ?? '').trim();

  if (lead && text.startsWith(lead)) {
    text = text.slice(lead.length).trim();
  }

  const [beforeRuledOut, ruledOut] = splitOnce(text, 'Ruled out:');
  const [intro, route] = splitOnce(beforeRuledOut, 'Route:');

  return {
    intro: intro.trim(),
    route: route
      .split('→')
      .map((step) => step.trim())
      .filter(Boolean)
      .map(routeStep),
    ruledOut: ruledOut
      .split(/;\s+/)
      .map((item) => item.trim().replace(/;$/, ''))
      .filter(Boolean),
  };
}

// ", obs:8" inside a parenthesis, or a whole "(obs:51)" / "(obs #29)"
const OBS_IN_PARENS = /,\s*obs\s*[:#]\s*\d+/gi;
const OBS_PARENS = /\(\s*obs\s*[:#]\s*\d+\s*\)/gi;
// "(inspect_strings)" left behind once its observation is gone
const VERB_PARENS = /\(([a-z]+(?:_[a-z]+)+)\)/g;

/**
 * Agent prose without the observation ids it cites, which mean nothing on the page:
 * "1 finding: x (inspect_strings, obs:8)." -> "1 finding: x (Inspect strings).".
 */
export function readableAgentText(text?: string): string {
  // Each "(obs:51)" goes with the spaces before it
  const withoutObsParens = (text ?? '')
    .replace(OBS_IN_PARENS, '')
    .split(OBS_PARENS)
    .map((part, index, parts) =>
      index < parts.length - 1 ? part.trimEnd() : part
    )
    .join('');

  return withoutObsParens
    .replace(VERB_PARENS, (_, verb: string) => `(${humanize(verb)})`)
    .trim();
}

/** A tool the agent called, as words: "inspect_strings" -> "Inspect strings". */
export function verbName(verb?: string): string {
  return humanize(verb);
}

/**
 * A path named by what it did, step by step ("Read defaults → Read keychain → List files"), so the
 * page never shows its internal number. Repeated steps in a row read once.
 */
export function goalPathName(path: GoalPath): string {
  const names = path.steps
    .map((step) => verbName(step.verb) || step.text)
    .filter((name, index, all) => name && name !== all[index - 1]);

  return names.join(' → ') || path.summary || path.outcome;
}

/** The description without the route it repeats ("X was reached via: a → b" -> "X was reached."). */
export function goalDescriptionText(description?: string): string {
  const text = (description ?? '').trim();
  const index = text.search(/\svia:/);

  return index === -1 ? text : `${text.slice(0, index).trimEnd()}.`;
}
