import { module, test } from 'qunit';
import { componentTitle, parseBomRef, purlLabel } from 'irene/utils/bom-ref';

module('Unit | Utility | bom-ref', function () {
  test.each(
    'it splits a bom-ref and builds its labels',
    [
      {
        bomRef: 'maven::com.google.guava:guava',
        name: 'guava',
        version: '31.1',
        group: 'com.google.guava',
        label: 'pkg:maven/com.google.guava/guava@31.1',
        title: 'maven::com.google.guava : guava',
      },
      {
        bomRef: 'cocoapods::Zip',
        name: 'Zip',
        version: '1.1.0',
        group: '',
        label: 'pkg:cocoapods/Zip@1.1.0',
        title: 'cocoapods : Zip',
      },
      {
        bomRef: 'swift::github.com/apollographql/apollo-ios',
        name: 'apollo-ios',
        version: '',
        group: 'github.com/apollographql',
        label: 'pkg:swift/github.com/apollographql/apollo-ios',
        title: 'swift::github.com/apollographql : apollo-ios',
      },
      {
        bomRef: 'swift::CocoaMQTT',
        name: 'CocoaMQTT',
        version: '',
        group: '',
        label: 'pkg:swift/CocoaMQTT',
        title: 'swift : CocoaMQTT',
      },
      {
        bomRef: 'generic::runtime-model::example.com/a.mlmodel',
        name: 'runtime-model::example.com/a.mlmodel',
        version: '',
        group: '',
        label: 'pkg:generic/runtime-model::example.com/a.mlmodel',
        title: 'generic : runtime-model::example.com/a.mlmodel',
      },
    ],
    function (assert, { bomRef, name, version, group, label, title }) {
      assert.strictEqual(parseBomRef(bomRef).group, group);
      assert.strictEqual(purlLabel({ bomRef, name, version }), label);
      assert.strictEqual(componentTitle({ bomRef, name }), title);
    }
  );

  test('it falls back to the name when there is no bom-ref', function (assert) {
    assert.strictEqual(componentTitle({ bomRef: null, name: 'Zip' }), 'Zip');
    assert.strictEqual(purlLabel({ name: 'Zip' }), 'pkg:generic/Zip');
  });
});
