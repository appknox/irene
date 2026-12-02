import { module, test } from 'qunit';

import ENUMS from 'irene/enums';
import platformIconClass from 'irene/utils/platform-icon-class';

module('Unit | Utility | platform-icon-class', function () {
  test.each(
    'maps each platform to its icon name',
    [
      [ENUMS.PLATFORM.ANDROID, 'android'],
      [ENUMS.PLATFORM.IOS, 'apple'],
      [ENUMS.PLATFORM.WINDOWS, 'windows'],
      [ENUMS.PLATFORM.BLACKBERRY, 'mobile'],
      [null, 'mobile'],
      [undefined, 'mobile'],
    ],
    function (assert, [platform, expected]) {
      assert.strictEqual(platformIconClass(platform), expected);
    }
  );
});
