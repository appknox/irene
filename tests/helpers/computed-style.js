/**
 * Returns the value the current browser reports through getComputedStyle for
 * `value` on `property`. Browsers differ in the keyword they report for the
 * same declaration: Chrome 158 reports `flex-start` as `flow-start`.
 *
 * @param {string} property CSS property name, e.g. `align-items`
 * @param {string} value Declared value, e.g. `flex-start`
 * @returns {string} The computed value for that declaration
 */
export function computedStyleValue(property, value) {
  const probe = document.createElement('div');

  probe.style.display = 'flex';
  probe.style.setProperty(property, value);
  document.body.append(probe);

  const computed = window.getComputedStyle(probe).getPropertyValue(property);

  probe.remove();

  return computed;
}
