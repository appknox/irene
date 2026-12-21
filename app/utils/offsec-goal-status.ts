import type IntlService from 'ember-intl/services/intl';

export type OffsecGoalStatusClass =
  'budget-exhausted' | 'completed' | 'failed' | 'in-progress' | 'neutral';

/** Maps a raw pentest goal status from the agent to its display tone. */
export function offsecGoalStatusClass(status?: string): OffsecGoalStatusClass {
  const raw = (status || '').toLowerCase();

  if (raw === 'budget_exhausted') {
    return 'budget-exhausted';
  }

  if (raw === 'completed' || raw === 'success' || raw === 'achieved') {
    return 'completed';
  }

  if (raw === 'failed' || raw === 'error') {
    return 'failed';
  }

  if (raw === 'in_progress' || raw === 'running') {
    return 'in-progress';
  }

  return 'neutral';
}

/** Maps a raw pentest goal status from the agent to a readable label. */
export function offsecGoalStatusLabel(
  intl: IntlService,
  status?: string | null
): string {
  switch (offsecGoalStatusClass(status ?? undefined)) {
    case 'budget-exhausted':
      return intl.t('offensiveSecurity.goalStatusBudgetExhausted');
    case 'completed':
      return intl.t('offensiveSecurity.status.completed');
    case 'failed':
      return intl.t('offensiveSecurity.status.failed');
    case 'in-progress':
      return intl.t('offensiveSecurity.status.running');
    default:
      return (
        (status ?? '')
          .replaceAll('_', ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase()) ||
        intl.t('offensiveSecurity.goalStatusFinished')
      );
  }
}
