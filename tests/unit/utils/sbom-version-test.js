import { module, test } from 'qunit';

import { isOutdatedVersion } from 'irene/utils/sbom-version';

module('Unit | Utility | sbom-version', function () {
  test.each(
    'it flags only versions that are certainly older',
    [
      // Three segments, unchanged semver behaviour.
      ['1.17.5', '3.9.0', true],
      ['3.9.0', '3.9.0', false],
      ['4.0.0', '3.9.0', false],
      ['1.0.0-beta', '1.0.0', true],

      // Two segments on either or both sides.
      ['1.30', '2.6', true],
      ['1.9', '1.15.0', true],
      ['3.2.1', '3.3', true],
      ['2.6', '2.6', false],
      ['2.6', '2.6.0', false],
      ['2.7', '2.6', false],

      // Suffixes are not pre-releases.
      ['31.1-jre', '33.4.8-android', true],
      ['31.1-android', '31.1-jre', false],

      // Not comparable, so never flagged.
      ['1.2.3.4', '2.0.0', false],
      ['20231013', '20240303', false],
      ['a1b2c3d', '1.0.0', false],
      ['1.30', '', false],
      ['', '2.6', false],
      [null, undefined, false],
    ],
    function (assert, [version, latest, expected]) {
      assert.strictEqual(isOutdatedVersion(version, latest), expected);
    }
  );
});
