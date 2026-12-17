import Model, { attr } from '@ember-data/model';

export interface AutofixPRCommit {
  id: number;
  file: number;
  commit_sha: string | null;
  patched_files: string[];
  // False when the autofix session committed nothing new and only points at
  // a commit an earlier session of the same PR pushed.
  has_new_changes?: boolean;
  created_on: string;
}

export default class AutofixPRModel extends Model {
  @attr('number')
  declare project: number;

  @attr('string')
  declare repo: string;

  @attr('string')
  declare baseBranch: string;

  @attr('string')
  declare branch: string;

  @attr('string')
  declare prUrl: string;

  @attr()
  declare commits: AutofixPRCommit[];

  @attr('date')
  declare createdOn: Date;

  @attr('date')
  declare updatedOn: Date;
}

declare module 'ember-data/types/registries/model' {
  export default interface ModelRegistry {
    'autofix-pr': AutofixPRModel;
  }
}
