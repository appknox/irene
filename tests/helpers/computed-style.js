/**
 * Chrome 159+ reports a computed `flex-start` / `flex-end` as `flow-start` /
 * `flow-end`. Maps those back so alignment assertions read the same on every
 * Chrome version.
 *
 * @param {string} value - a computed `align-items` / `justify-content` value
 * @returns {string} the value with `flow-*` mapped to `flex-*`
 */
export function normalizeFlexAlignment(value) {
  return value.replace(/^flow-(start|end)$/, 'flex-$1');
}

/**
 * The element's computed alignment, normalized across Chrome versions.
 *
 * @param {Element} element
 * @param {'alignItems' | 'justifyContent'} property
 * @returns {string}
 */
export function computedFlexAlignment(element, property) {
  return normalizeFlexAlignment(window.getComputedStyle(element)[property]);
}
