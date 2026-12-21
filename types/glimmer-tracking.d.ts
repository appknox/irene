import '@glimmer/tracking';

// ember-source ships `cached` from `@glimmer/tracking` at runtime, but the
// installed @glimmer/tracking types only declare `tracked`.
declare module '@glimmer/tracking' {
  export function cached(
    target: object,
    key: string | symbol,
    descriptor: PropertyDescriptor
  ): void;
}
