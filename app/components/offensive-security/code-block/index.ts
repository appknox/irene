import Component from '@glimmer/component';
import { action } from '@ember/object';
import { tracked } from '@glimmer/tracking';
import { guidFor } from '@ember/object/internals';

export interface OffensiveSecurityCodeBlockSignature {
  Element: HTMLDivElement;
  Args: {
    code: string;
    /** Caps the block's height so a long script scrolls inside it. */
    maxHeight?: string;
  };
}

export default class OffensiveSecurityCodeBlockComponent extends Component<OffensiveSecurityCodeBlockSignature> {
  @tracked copied = false;

  copyResetTimer: ReturnType<typeof setTimeout> | null = null;

  get copyTargetId() {
    return `offensive-security-code-block-${guidFor(this)}`;
  }

  @action
  handleCopySuccess() {
    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
    }

    this.copied = true;

    this.copyResetTimer = setTimeout(() => {
      this.copied = false;
    }, 2000);
  }

  willDestroy() {
    super.willDestroy();

    if (this.copyResetTimer) {
      clearTimeout(this.copyResetTimer);
    }
  }
}

declare module '@glint/environment-ember-loose/registry' {
  export default interface Registry {
    'OffensiveSecurity::CodeBlock': typeof OffensiveSecurityCodeBlockComponent;
    'offensive-security/code-block': typeof OffensiveSecurityCodeBlockComponent;
  }
}
