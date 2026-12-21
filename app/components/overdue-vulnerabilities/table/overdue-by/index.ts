import Component from '@glimmer/component';

import { calendarDaysFromToday } from 'irene/utils/vulnerability-sla';
import type ProjectOverdueVulnerabilityModel from 'irene/models/project-overdue-vulnerability';

export interface OverdueVulnerabilitiesTableOverdueBySignature {
  Args: { overdueVulnerability: ProjectOverdueVulnerabilityModel };
}

export default class OverdueVulnerabilitiesTableOverdueByComponent extends Component<OverdueVulnerabilitiesTableOverdueBySignature> {
  get overdueDays() {
    return calendarDaysFromToday(
      this.args.overdueVulnerability.remediationDeadline
    );
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OverdueVulnerabilities::Table::OverdueBy': typeof OverdueVulnerabilitiesTableOverdueByComponent;
    'overdue-vulnerabilities/table/overdue-by': typeof OverdueVulnerabilitiesTableOverdueByComponent;
  }
}
