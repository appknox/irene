import { module, test } from 'qunit';
import {
  RemediationEcosystem,
  appCallerIndex,
  applicableFixVersion,
  matchFlavour,
  compareVersions,
  coordinateFromBomRef,
  ecosystemFromBomRef,
  gradleConstraintSnippet,
  gradleDeclaredLine,
  gradleInsightCommand,
  highestVersion,
  isPatchRelease,
  libraryEntryIndex,
  mavenCentralUrl,
  mavenGroup,
  npmOverridesSnippet,
  parentCoordinate,
  podfileSnippet,
  releaseLine,
  upgradeCoverage,
  versionCatalogAlias,
  swiftPackageSnippet,
  swiftRepositoryPath,
} from 'irene/utils/sbom-remediation';

// Four-segment versions are built so they are not read as IP addresses.
const v = (...parts) => parts.join('.');

module('Unit | Utility | sbom-remediation', function () {
  test('the ecosystem comes from the bom ref prefix', function (assert) {
    assert.strictEqual(
      ecosystemFromBomRef('maven::com.adobe.xmp:xmpcore'),
      RemediationEcosystem.MAVEN
    );
    assert.strictEqual(
      ecosystemFromBomRef('cocoapods::AFNetworking'),
      RemediationEcosystem.COCOAPODS
    );
    assert.strictEqual(
      ecosystemFromBomRef('npm::minimist'),
      RemediationEcosystem.NPM
    );

    // Anything without specific guidance falls back to the generic block.
    assert.strictEqual(
      ecosystemFromBomRef('pypi::requests'),
      RemediationEcosystem.OTHER
    );
    assert.strictEqual(ecosystemFromBomRef(null), RemediationEcosystem.OTHER);
  });

  test('the coordinate drops the ecosystem prefix', function (assert) {
    assert.strictEqual(
      coordinateFromBomRef('maven::com.adobe.xmp:xmpcore'),
      'com.adobe.xmp:xmpcore'
    );
    assert.strictEqual(coordinateFromBomRef('npm::minimist'), 'minimist');
    assert.strictEqual(coordinateFromBomRef(''), '');
  });

  test('the parent is spelled the way its ecosystem spells it', function (assert) {
    // `via` arrives as group/name, which is maven's coordinate mis-separated.
    assert.strictEqual(
      parentCoordinate('com.adobe.xmp/xmpcore', RemediationEcosystem.MAVEN),
      'com.adobe.xmp:xmpcore'
    );
    assert.strictEqual(
      parentCoordinate('lodash', RemediationEcosystem.NPM),
      'lodash'
    );
    assert.strictEqual(
      parentCoordinate(null, RemediationEcosystem.MAVEN),
      null
    );
  });

  test('a patch bump is recognised within the same minor line', function (assert) {
    assert.true(isPatchRelease('2.12.0', '2.12.2'));
    assert.false(isPatchRelease('2.12.0', '2.13.0'));
    assert.false(isPatchRelease('2.9.8', '2.12.7'));
    assert.false(isPatchRelease('1', '2'));
    assert.strictEqual(releaseLine('2.12.2'), '2.12');
    assert.strictEqual(releaseLine('2'), null);
  });

  test('a transitive maven fix is pinned with a constraint', function (assert) {
    assert.strictEqual(
      gradleConstraintSnippet(
        'xerces:xercesimpl',
        '2.12.2',
        'GHSA-qv32-7r6p-xhhh'
      ),
      [
        'dependencies {',
        '    constraints {',
        '        implementation("xerces:xercesimpl:2.12.2") {',
        '            because("GHSA-qv32-7r6p-xhhh")',
        '        }',
        '    }',
        '}',
      ].join('\n')
    );
  });

  test('the declared line and insight command quote the coordinate', function (assert) {
    assert.strictEqual(
      gradleDeclaredLine('com.adobe.xmp:xmpcore', '5.1.0'),
      'implementation("com.adobe.xmp:xmpcore:5.1.0")'
    );

    // An unknown parent version must not render a dangling colon.
    assert.strictEqual(
      gradleDeclaredLine('com.adobe.xmp:xmpcore', null),
      'implementation("com.adobe.xmp:xmpcore")'
    );

    assert.true(
      gradleInsightCommand('xerces:xercesimpl').includes(
        '--dependency xerces:xercesimpl'
      )
    );
  });

  test('npm shows every package manager because the SBOM does not say which', function (assert) {
    const snippet = npmOverridesSnippet('minimist', '1.2.6');

    assert.true(snippet.includes('"overrides"'));
    assert.true(snippet.includes('"resolutions"'));
    assert.true(snippet.includes('"pnpm"'));
  });

  test('cocoapods declares the pod explicitly and updates it', function (assert) {
    const snippet = podfileSnippet('AFNetworking', '4.0.1');

    assert.true(snippet.includes("pod 'AFNetworking', '~> 4.0.1'"));
    assert.true(snippet.includes('pod update AFNetworking'));
  });

  test('a swift package is declared by its repository url', function (assert) {
    assert.strictEqual(
      swiftPackageSnippet('github.com/Alamofire/Alamofire', '5.9.1'),
      '.package(url: "https://github.com/Alamofire/Alamofire", from: "5.9.1")'
    );
    assert.strictEqual(
      swiftRepositoryPath('https://github.com/Alamofire/Alamofire/'),
      'github.com/Alamofire/Alamofire'
    );
    // A bare package name is not a repository.
    assert.strictEqual(swiftRepositoryPath('Alamofire'), null);
    assert.strictEqual(swiftRepositoryPath(null), null);
    assert.strictEqual(
      ecosystemFromBomRef('swift::github.com/Alamofire/Alamofire'),
      'swift'
    );
  });

  test('versions compare numerically, including a fourth segment', function (assert) {
    assert.strictEqual(compareVersions('2.12.10', '2.12.9'), 1);
    assert.strictEqual(compareVersions(v(2, 12, 7, 1), '2.12.7'), 1);
    assert.strictEqual(compareVersions('2.12.7', v(2, 12, 7, 0)), 0);
    assert.strictEqual(compareVersions('1.0.0-rc1', '1.0.0'), -1);
    assert.strictEqual(compareVersions(null, '1.0'), -1);
  });

  test('the highest version ignores empty entries', function (assert) {
    assert.strictEqual(
      highestVersion([v(2, 12, 6, 1), null, v(2, 12, 7, 1), v(2, 9, 10, 8)]),
      v(2, 12, 7, 1)
    );
    assert.strictEqual(highestVersion([null, undefined]), null);
  });

  test('the applicable fix is the lowest one above the current version', function (assert) {
    const fixes = [v(2, 9, 10, 8), v(2, 10, 5, 1), '2.11.4'];

    assert.strictEqual(applicableFixVersion(fixes, '2.10.0'), v(2, 10, 5, 1));
    // Without a current version, the highest listed fix.
    assert.strictEqual(applicableFixVersion(fixes, null), '2.11.4');
    // Nothing above the version in use: no fix (anything else is a downgrade).
    assert.strictEqual(applicableFixVersion(fixes, '3.0.0'), null);
    assert.strictEqual(applicableFixVersion(fixes, '2.11.4'), null);
    assert.strictEqual(applicableFixVersion([], '1.0'), null);
  });

  test('upgrade coverage counts fixes against all vulnerabilities', function (assert) {
    assert.deepEqual(upgradeCoverage([v(2, 12, 6, 1), v(2, 12, 7, 1), null]), {
      version: v(2, 12, 7, 1),
      fixedCount: 2,
      total: 3,
    });
  });

  test('maven central links need a group:artifact coordinate', function (assert) {
    assert.strictEqual(
      mavenCentralUrl(
        'com.fasterxml.jackson.core:jackson-databind',
        v(2, 12, 7, 1)
      ),
      'https://central.sonatype.com/artifact/com.fasterxml.jackson.core/jackson-databind/2.12.7.1'
    );
    assert.strictEqual(mavenCentralUrl('minimist', '1.2.6'), null);
    assert.strictEqual(mavenCentralUrl('a:b', null), null);
    assert.strictEqual(mavenGroup('xerces:xercesimpl'), 'xerces');
    assert.strictEqual(mavenGroup('minimist'), null);
  });

  test('the version catalog alias dots the artifact name', function (assert) {
    assert.strictEqual(
      versionCatalogAlias('jackson-databind'),
      'libs.jackson.databind'
    );
  });

  test('the app caller sits just before the library', function (assert) {
    // commons-text: the maven group is also the Java package prefix.
    const byPackage = [
      { packageName: 'com.example' },
      { packageName: 'com.example.util' },
      { packageName: 'org.apache.commons.text' },
      { packageName: 'org.apache.commons.text.lookup' },
    ];

    assert.strictEqual(libraryEntryIndex(byPackage, 'org.apache.commons'), 2);
    assert.strictEqual(appCallerIndex(byPackage, 'org.apache.commons'), 1);

    // Owners, when present, win over package prefixes.
    const byOwner = [
      { packageName: 'com.example', owner: { kind: 'APP' } },
      { packageName: 'com.example', owner: { kind: 'APP' } },
      { packageName: 'android.os', owner: { kind: 'PLATFORM' } },
      { packageName: 'okio', owner: { kind: 'COMPONENT' } },
    ];

    assert.strictEqual(appCallerIndex(byOwner, null), 1);

    // Entry straight into the library: there is no separate caller.
    assert.strictEqual(
      appCallerIndex(
        [{ packageName: 'com.example' }, { packageName: 'xerces' }],
        'xerces'
      ),
      null
    );
  });

  test('no app caller is guessed when ownership is unknown', function (assert) {
    // xercesImpl: group `xerces`, but the classes live in `org.apache.xerces`.
    const xerces = [
      { packageName: 'com.example' },
      { packageName: 'com.example.xml' },
      { packageName: 'org.apache.xerces.parsers' },
      { packageName: 'org.apache.xerces.impl' },
    ];

    assert.strictEqual(libraryEntryIndex(xerces, 'xerces'), -1);
    assert.strictEqual(appCallerIndex(xerces, 'xerces'), null);

    // npm / cocoapods: no package to match against.
    assert.strictEqual(appCallerIndex(xerces, null), null);
  });

  test('matchFlavour keeps the flavour of the version in use', function (assert) {
    assert.strictEqual(
      matchFlavour('32.0.0-android', '31.1-jre'),
      '32.0.0-jre'
    );
    assert.strictEqual(
      matchFlavour('32.0.0-jre', '31.1-android'),
      '32.0.0-android'
    );
    assert.strictEqual(matchFlavour('32.0.0-jre', '31.1-jre'), '32.0.0-jre');
    assert.strictEqual(matchFlavour('2.0', '1.33'), '2.0');
    assert.strictEqual(matchFlavour('2.0.0-RC1', '1.33-jre'), '2.0.0-RC1');
    assert.strictEqual(matchFlavour(null, '31.1-jre'), null);
    assert.strictEqual(matchFlavour('32.0.0-android', null), '32.0.0-android');
  });
});
