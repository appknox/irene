import { module, test } from 'qunit';
import { sbomAdvisoryLinks } from 'irene/utils/sbom-advisory-links';

const github = (id) => ({
  name: 'GitHub Security Advisory',
  label: id,
  url: `https://github.com/advisories/${id}`,
});

const nvd = (id) => ({
  name: 'NVD',
  label: id,
  url: `https://nvd.nist.gov/vuln/detail/${id}`,
});

module('Unit | Utility | sbom-advisory-links', function () {
  test('a GitHub advisory with a CVE id links to GitHub, then NVD', function (assert) {
    assert.deepEqual(
      sbomAdvisoryLinks({
        vulnerabilityId: 'GHSA-qr3x-v97p-42xw',
        sourceUrl: 'https://github.com/advisories',
        advisories: [
          { title: 'CVE: CVE-2013-4437', url: 'CVE: CVE-2013-4437' },
        ],
      }),
      [github('GHSA-qr3x-v97p-42xw'), nvd('CVE-2013-4437')]
    );
  });

  test('a GitHub advisory without a CVE id links only to GitHub', function (assert) {
    assert.expect(4);

    for (const advisories of [[], null, undefined, [{ title: null }]]) {
      assert.deepEqual(
        sbomAdvisoryLinks({
          vulnerabilityId: 'GHSA-qr3x-v97p-42xw',
          advisories,
        }),
        [github('GHSA-qr3x-v97p-42xw')]
      );
    }
  });

  test('an NVD-only advisory links only to NVD', function (assert) {
    assert.deepEqual(
      sbomAdvisoryLinks({
        vulnerabilityId: 'CVE-2012-2969',
        sourceName: 'NVD',
        sourceUrl: 'https://nvd.nist.gov',
        advisories: [],
      }),
      [nvd('CVE-2012-2969')]
    );
  });

  test('an id from another source keeps the link sent by the backend', function (assert) {
    assert.expect(2);

    for (const vulnerabilityId of ['PYSEC-2013-27', 'CVE-2011-31-30-123']) {
      assert.deepEqual(
        sbomAdvisoryLinks({
          vulnerabilityId,
          sourceName: 'OSV',
          sourceUrl: 'https://osv.dev',
          advisories: [],
        }),
        [{ name: 'OSV', label: 'https://osv.dev', url: 'https://osv.dev' }]
      );
    }
  });

  test('nothing is returned when there is no id and no source link', function (assert) {
    assert.deepEqual(sbomAdvisoryLinks({}), []);
  });
});
