import config from 'irene/config/environment';
import { Response, createServer } from 'miragejs';

import {
  discoverEmberDataModels,
  applyEmberDataSerializers,
} from 'ember-cli-mirage';
import Inflector from 'ember-inflector';

import {
  OFFSEC_SAMPLE_LOG,
  OFFSEC_SAMPLE_LOG_LINES,
} from 'irene/utils/offsec-sample-log';

const inflector = Inflector.inflector;
inflector.uncountable('sk-app-metadata');
inflector.uncountable('api-scan-options');
inflector.irregular('asvs', 'asvses');
inflector.irregular('popia', 'popias');

export default function makeServer(config) {
  const finalConfig = {
    ...config,
    trackRequests: true,
    models: {
      ...discoverEmberDataModels(config.store),
      ...config.models,
    },
    serializers: applyEmberDataSerializers(config.serializers),
    routes,
  };

  return createServer(finalConfig);
}

function routes() {
  this.passthrough('/write-coverage');
  this.passthrough('/world.json');

  this.urlPrefix = config.host;

  // NOTE v2 api namespace has to be grouped together
  this.post('/api/v2/sso/check', () => {
    return {
      is_saml: false,
      is_sso_enforced: false,
      token: '',
      is_oidc: false,
    };
  });

  this.get('/api/v2/partnerclients', (schema) => {
    return schema.partnerClients.all();
  });

  this.get('/api/v2/partnerclients/:id', (schema, FakeRequest) => {
    return schema.partnerClients.find({
      id: FakeRequest.queryParams.id,
    });
  });

  this.get('/api/v2/partnerclients/:id/plan', () => {
    return this.db.partnerclientPlans[0];
  });

  this.get('/api/v2/frontend_configuration', () => {
    return {
      hide_poweredby_logo: true,
      images: {
        favicon: '',
        logo_on_darkbg: '',
        logo_on_lightbg: '',
      },
      integrations: {
        crisp_key: '',
        pendo_key: '',
      },
      name: '',
      registration_enabled: true,
      registration_link: '',
      theme: {
        primary_alt_color: '',
        primary_color: '',
        scheme: 'dark',
        secondary_alt_color: '',
        secondary_color: '',
      },
      url: '',
    };
  });

  // ─── Offensive security: scan list ─────────────────────────────────────────
  // Paginated like the real endpoint so the scan-targets table can be driven in
  // `ember s --mirage` without stubbing the route per test.
  this.get('/api/v2/offsec/scans', (schema, request) => {
    const scans = schema.db.offsecScans;
    const limit = Number(request.queryParams.limit ?? 25);
    const offset = Number(request.queryParams.offset ?? 0);

    const completed = scans.filter((s) => s.status === 3).length;
    const inProcessing = scans.filter(
      (s) => s.status === 1 || s.status === 2
    ).length;
    const failed = scans.filter((s) => s.status === 4).length;

    return {
      count: scans.length,
      next: null,
      previous: null,
      results: scans.slice(offset, offset + limit),
      status_counts: {
        completed,
        in_processing: inProcessing,
        failed,
      },
    };
  });

  // ─── Offensive security: scan detail ───────────────────────────────────────
  // The scan page fetches the record itself, so without this the detail request
  // falls through to `passthrough()` and the page cannot render under mirage.
  this.get('/api/v2/offsec/scans/:id', (schema, request) => {
    return schema.db.offsecScans.find(Number(request.params.id));
  });

  this.get('/api/v2/offsec/findings/:id', (schema, request) => {
    return schema.db.offsecFindings.find(Number(request.params.id));
  });

  this.get('/api/v2/offsec/scans/:id/findings', (schema, request) => {
    return schema.db.offsecFindings.where({
      scan_id: Number(request.params.id),
    });
  });

  // ─── Offensive security: agent log ─────────────────────────────────────────
  // The persisted log is a two-hop fetch: the client asks for a presigned URL,
  // then GETs the blob. Mirage points the URL back at itself so the sample
  // transcript renders in the run view.
  this.get('/api/v2/offsec/scans/:id/logstream', () => {
    return {
      lines: OFFSEC_SAMPLE_LOG_LINES,
    };
  });

  const handleScreenStream = (schema, request) => {
    const scan = schema.db.offsecScans.find(Number(request.params.id));
    if (
      scan &&
      (scan.screen_url ||
        scan.vnc_url ||
        scan.screen_token ||
        scan.vnc_token ||
        scan.device_serial)
    ) {
      return {
        url:
          scan.screen_url ||
          scan.vnc_url ||
          'ws://localhost:8091/websockify?token=mock',
        vnc_url:
          scan.vnc_url ||
          scan.screen_url ||
          'ws://localhost:8091/websockify?token=mock',
        token: scan.screen_token || scan.vnc_token || 'mock-token',
        vnc_token: scan.vnc_token || scan.screen_token || 'mock-token',
        password: '1234',
      };
    }

    return new Response(404, {}, { detail: 'Not Found' });
  };

  this.get('/api/v2/offsec/scans/:id/screen/', handleScreenStream);

  this.get(
    '/api/v2/offsec/scans/:id/artifacts/:artifactName/download_url',
    (schema, request) => {
      return {
        url: `${config.host}/api/v2/offsec/scans/${request.params.id}/log`,
      };
    }
  );

  this.get('/api/v2/offsec/scans/:id/log_url', (schema, request) => {
    return {
      url: `${config.host}/api/v2/offsec/scans/${request.params.id}/log`,
    };
  });

  this.get('/api/v2/offsec/scans/:id/log', () => {
    return new Response(
      200,
      { 'Content-Type': 'text/plain' },
      OFFSEC_SAMPLE_LOG
    );
  });

  this.get('/api/hudson-api/reports/:fileId/download_url', () => {
    return {};
  });

  this.put('/api/hudson-api/reports/:fileId', () => {
    return {};
  });

  this.namespace = config.namespace;

  // ─── Regulatory category lists ─────────────────────────────────────────────
  // owasp and pcidss use JSONAPISerializer app-side, so the shorthand (which
  // runs mirage's JSON:API serializer) is correct for them. Every other
  // regulatory model falls back to the DRF application serializer.
  const jsonApiRegulatory = { owasp: 'owasps', pcidss: 'pcidsses' };

  const drfRegulatory = {
    owaspmobile2024: 'owaspmobile2024s',
    owaspapi2023: 'owaspapi2023s',
    pcidss4: 'pcidss4s',
    hipaa: 'hipaas',
    masvs: 'masvses',
    mstg: 'mstgs',
    asvs: 'asvses',
    cwe: 'cwes',
    gdpr: 'gdprs',
    nistsp800171: 'nistsp800171s',
    nistsp80053: 'nistsp80053s',
    sama: 'samas',
    dora: 'doras',
    eucra: 'eucras',
  };

  Object.entries(jsonApiRegulatory).forEach(([modelName, path]) => {
    this.get(`/${path}`, modelName);
    this.get(`/${path}/:id`, modelName);
  });

  Object.entries(drfRegulatory).forEach(([modelName, path]) => {
    this.get(`/${path}`, (schema) => {
      const results = schema.all(modelName).models.map((it) => it.toJSON());

      return { count: results.length, next: null, previous: null, results };
    });

    this.get(`/${path}/:id`, (schema, req) =>
      schema.find(modelName, `${req.params.id}`)?.toJSON()
    );
  });

  // ─── Security dashboard: analysis details ──────────────────────────────────
  // These endpoints are DRF-shaped, so the records are returned flat via
  // toJSON() rather than through mirage's JSON:API serializer.
  this.get('/hudson-api/analyses/:id', (schema, req) =>
    schema['security/analyses'].find(`${req.params.id}`)?.toJSON()
  );

  this.put('/hudson-api/analyses/:id', (schema, req) => {
    schema.db['security/analyses'].update(
      req.params.id,
      JSON.parse(req.requestBody)
    );

    return schema['security/analyses'].find(`${req.params.id}`).toJSON();
  });

  // PUT/DELETE /api/v2/analyses/:id/aeis-override. The backend layers the
  // override over the AI rollup, so mirage merges into exploitability the
  // same way rather than replacing it.
  this.put('/v2/analyses/:id/aeis-override', (schema, req) => {
    const analysis = schema['security/analyses'].find(`${req.params.id}`);
    const override = JSON.parse(req.requestBody);

    analysis.update({
      exploitability: {
        ...analysis.exploitability,
        score: override.score,
        exploitability_likelihood: override.likelihood,
        signals: { ...analysis.exploitability?.signals, ...override.signals },
      },
      exploitability_score: override.score,
    });

    return analysis.toJSON();
  });

  this.delete('/v2/analyses/:id/aeis-override', (schema, req) =>
    schema['security/analyses'].find(`${req.params.id}`).toJSON()
  );

  // KnoxIQ findings. The API reads nested and writes flat, so these routes
  // merge the flat body back into the nested blobs the way
  // KnoxIQFindingSerializer.update does.
  const CONFIDENCE_LABELS = {
    3: 'HIGH',
    2: 'MEDIUM',
    1: 'LOW',
    '-1': 'UNKNOWN',
  };

  const LIKELIHOOD_LABELS = {
    3: 'High',
    2: 'Medium',
    1: 'Low',
    '-1': 'Unknown',
  };

  function mergeFindingContent(finding, body) {
    return {
      validation: {
        ...finding.validation,
        confidence_label:
          CONFIDENCE_LABELS[body.confidence] ??
          finding.validation?.confidence_label,
        finding_summary: body.summary ?? finding.validation?.finding_summary,
        evidence: body.evidence ?? finding.validation?.evidence,
        reasoning: body.reasoning ?? finding.validation?.reasoning,
      },
      remediation: {
        ...finding.remediation,
        steps: body.remediation_steps ?? finding.remediation?.steps,
      },
      poc: {
        ...finding.poc,
        verification_steps: (body.steps_to_reproduce ?? []).map(
          (step, index) => ({
            step_number: index + 1,
            title: step.heading,
            command: '',
            expected_result: step.body,
          })
        ),
      },
      exploitability: {
        ...finding.exploitability,
        exploitability_likelihood:
          LIKELIHOOD_LABELS[body.exploitability_likelihood] ??
          finding.exploitability?.exploitability_likelihood,
        exploitability_analysis: {
          ...finding.exploitability?.exploitability_analysis,
          summary:
            body.exploitability_analysis ??
            finding.exploitability?.exploitability_analysis?.summary,
        },
      },
    };
  }

  this.get('/knoxiq/analyses/:analysisId/findings', (schema) => {
    const results = schema['security/validatedFindings']
      .all()
      .models.map((finding) => finding.toJSON());

    return { count: results.length, next: null, previous: null, results };
  });

  this.post('/knoxiq/analyses/:analysisId/findings', (schema, req) => {
    const body = JSON.parse(req.requestBody);

    const finding = schema['security/validatedFindings'].create({
      finding_id: `manual-${schema['security/validatedFindings'].all().length + 1}`,
      title: '',
      description: '',
      ...mergeFindingContent({}, body),
    });

    return finding.toJSON();
  });

  this.patch('/knoxiq/analyses/:analysisId/findings/:id', (schema, req) => {
    const finding = schema['security/validatedFindings'].find(
      `${req.params.id}`
    );

    finding.update(mergeFindingContent(finding, JSON.parse(req.requestBody)));

    return finding.toJSON();
  });

  this.put('/knoxiq/analyses/:analysisId/findings/:id', (schema, req) => {
    const finding = schema['security/validatedFindings'].find(
      `${req.params.id}`
    );

    finding.update(mergeFindingContent(finding, JSON.parse(req.requestBody)));

    return finding.toJSON();
  });

  this.delete('/knoxiq/analyses/:analysisId/findings/:id', (schema, req) => {
    schema['security/validatedFindings'].find(`${req.params.id}`)?.destroy();

    return new Response(204);
  });

  this.get('/hudson-api/files/:id', (schema, req) =>
    schema['security/files'].find(`${req.params.id}`)?.toJSON()
  );

  // Like the server: a file with nothing saved reads as empty.
  this.get('/hudson-api/files/:id/manual_scan_details', (schema, req) => {
    const detail = schema['security/manualScanDetails'].find(
      `${req.params.id}`
    );

    return (
      detail?.toJSON() ?? {
        id: req.params.id,
        testers: [],
        reviewers: [],
        covered_scope: '',
        exempted_scope: '',
        covered_api_endpoints: [],
        exempted_api_endpoints: [],
      }
    );
  });

  this.put('/hudson-api/files/:id/manual_scan_details', (schema, req) => {
    const fields = JSON.parse(req.requestBody);
    const details = schema['security/manualScanDetails'];
    const record = details.find(`${req.params.id}`);

    return (
      record
        ? record.update(fields)
        : details.create({ id: req.params.id, ...fields })
    ).toJSON();
  });

  this.get('/hudson-api/projects/:id', (schema, req) =>
    schema['security/projects'].find(`${req.params.id}`)?.toJSON()
  );

  this.get('/knoxiq/project/:projectId/autofix_prs/', (schema, request) => {
    const { file_id: fileId, limit = 10, offset = 0 } = request.queryParams;
    const projectId = Number(request.params.projectId);
    const records = schema.autofixPrs.all().models.filter((record) => {
      const belongsToProject = Number(record.attrs.project) === projectId;

      if (!fileId) {
        return belongsToProject;
      }

      return (
        belongsToProject &&
        record.attrs.commits.some(
          (commit) => Number(commit.file) === Number(fileId)
        )
      );
    });
    const filteredRecords = records.map((record) => ({
      ...record.attrs,
      commits: fileId
        ? record.attrs.commits.filter(
            (commit) => Number(commit.file) === Number(fileId)
          )
        : record.attrs.commits,
    }));
    const start = Number(offset);
    const end = start + Number(limit);

    return {
      count: filteredRecords.length,
      next: null,
      previous: null,
      results: filteredRecords.slice(start, end),
    };
  });

  this.get('/organizations/:id/projects', (schema) => {
    return schema.projects.all().models;
  });

  this.get('/organizations/:id/registered-devices', (schema) => {
    const results = schema.organizationCyodRegisteredDevices
      .all()
      .models.map((d) => d.toJSON());

    return { count: results.length, next: null, previous: null, results };
  });

  this.get('/organizations/:id/signing-certificates/', (schema) =>
    schema.signingCertificates.all().models.map((c) => c.toJSON())
  );

  this.post('/organizations/:id/signing-certificates/', (schema) =>
    schema.signingCertificates.create({}).toJSON()
  );

  this.del(
    '/organizations/:id/signing-certificates/:certId/',
    (schema, req) => {
      schema.signingCertificates.find(req.params.certId)?.destroy();

      return new Response(204);
    }
  );

  this.post(
    '/organizations/:id/signing-certificates/:certId/activate/',
    (schema, req) => {
      schema.signingCertificates.all().models.forEach((c) => {
        c.update({ is_active: c.id === req.params.certId });
      });

      return schema.signingCertificates.find(req.params.certId).toJSON();
    }
  );

  this.get(
    '/organizations/:id/projects/:projectId/signing-certificate/',
    (schema) => {
      // No scope field on the mirage model, so by convention the first
      // certificate stands in for the project's own, the rest for the org's.
      const [projectCert, ...orgCerts] =
        schema.signingCertificates.all().models;

      const activeOrgCert = orgCerts.find((c) => c.is_active);

      return {
        project_certificate: projectCert ? projectCert.toJSON() : null,
        organization_certificates: activeOrgCert
          ? [activeOrgCert.toJSON()]
          : [],
      };
    }
  );

  this.post(
    '/organizations/:id/projects/:projectId/signing-certificate/',
    (schema, req) => {
      // A fresh upload replaces whatever the project's own cert was, same as
      // the real endpoint's update_or_create, and becomes active immediately.
      const { name } = JSON.parse(req.requestBody);
      const existing = schema.signingCertificates.first();

      const cert = existing
        ? existing.update({ name, is_active: true })
        : schema.signingCertificates.create({ name, is_active: true });

      return cert.toJSON();
    }
  );

  this.patch(
    '/organizations/:id/projects/:projectId/signing-certificate/',
    (schema, req) => {
      const cert = schema.signingCertificates.first();

      if (!cert) {
        return new Response(404, {}, { detail: 'Not found.' });
      }

      const { is_active } = JSON.parse(req.requestBody);

      cert.update({ is_active });

      return cert.toJSON();
    }
  );

  this.del(
    '/organizations/:id/projects/:projectId/signing-certificate/',
    (schema) => {
      schema.signingCertificates.first()?.destroy();

      return new Response(204);
    }
  );

  this.put('/organizations/:id', (schema, req) => {
    const organization = schema.organizations.find(req.params.id);

    if (!organization) {
      return {};
    }

    organization.update(JSON.parse(req.requestBody));

    return organization.toJSON();
  });

  this.get('/organizations/:id/preference', () => {
    return {};
  });

  this.get('/v2/analyses/:id/sla', () => ({
    enabled: false,
    remediation_deadline: null,
  }));

  this.get('/v3/projects/:id/overdue_vulnerabilities_count', () => ({
    count: 0,
  }));

  this.get('/organizations/:id/vulnerability-sla', (schema) =>
    (
      schema.organizationVulnerabilitySlas.first() ??
      this.create('organization-vulnerability-sla')
    ).toJSON()
  );

  this.get('/organizations/:id/sso/saml2', () => {
    return {};
  });

  this.put('/organizations/:id/sso/saml2', () => {
    return {};
  });

  this.get('/v2/sso/saml2/metadata', () => {
    return {};
  });

  this.get('/organizations/:id/sso/saml2/idp_metadata', () => {
    return {};
  });

  this.delete('/organizations/:id/sso/saml2/idp_metadata', () => {
    return {};
  });

  this.get('/organizations/:id/archives', () => {
    return [];
  });

  this.post('/organizations/:id/archives', () => {
    return {};
  });

  this.get('/organizations/:id/email_domains', () => {
    return [];
  });

  this.get('/organizations/:id/teams', (schema) => {
    return schema.organizationTeams.all().models;
  });

  this.post('/organizations/:id/teams', () => {
    return {};
  });

  this.get('/organizations/:id/teams/:teamId', () => {
    return {};
  });

  this.post('/organizations/:id/teams/:teamId', () => {
    return {};
  });

  this.delete('/organizations/:id/teams/:teamId', () => {
    return {};
  });

  this.get('/organizations/:id/teams/:teamId/members', (schema) => {
    return schema.organizationUsers.all().models;
  });

  this.get('/organizations/:id/teams/:teamId/projects', (schema) => {
    return schema.organizationProjects.all().models;
  });

  this.put('/organizations/:id/teams/:teamId/projects/:projectId', () => {
    return {};
  });

  this.get('/organizations/:id/teams/:teamId/invitations', (schema) => {
    return schema.organizationInvitations.all().models;
  });

  this.get('/organizations/:id/namespaces', function (schema, request) {
    const data = schema.organizationNamespaces.all();
    let limit = data.length;
    let offset = 0;
    if (request.queryParams.limit) {
      limit = request.queryParams.limit;
    }
    if (request.queryParams.offset) {
      offset = request.queryParams.offset;
    }

    const retdata = data.slice(offset, offset + limit);

    return {
      count: data.length,
      next: null,
      previous: null,
      results: this.serialize(retdata).organizationNamespaces,
    };
  });

  this.get(
    '/organizations/:id/namespaces/:namespaceId',
    function (schema, request) {
      const namespace = schema.organizationNamespaces.find(
        request.params.namespaceId
      );
      if (!namespace) {
        return new Response(
          404,
          {},
          {
            detail: 'Not found.',
          }
        );
      }

      return this.serialize(namespace).organizationNamespace;
    }
  );

  this.put(
    '/organizations/:id/namespaces/:namespaceId',
    function (schema, request) {
      const namespace = schema.organizationNamespaces.find(
        request.params.namespaceId
      );
      if (!namespace) {
        return new Response(
          404,
          {},
          {
            detail: 'Not found.',
          }
        );
      }
      const currentUser = schema.currentUsers.first();
      let orgUser = schema.organizationUsers.find(currentUser.id);
      if (!orgUser) {
        orgUser = this.server.create('organization-user', {
          id: currentUser.id,
          username: 'appknox_requester',
          email: 'appknox_requester@test.com',
          isActive: true,
        });
      }
      const body = JSON.parse(request.requestBody);
      let updateObject = { isApproved: body.is_approved };

      if (updateObject.isApproved) {
        updateObject = {
          ...updateObject,
          approvedBy: orgUser,
          approvedOn: new Date(),
        };
      }
      namespace.update(updateObject);

      return this.serialize(namespace).organizationNamespace;
    }
  );

  this.delete(
    '/organizations/:id/namespaces/:namespaceId',
    function (schema, request) {
      const namespace = schema.organizationNamespaces.find(
        request.params.namespaceId
      );
      if (!namespace) {
        return new Response(
          404,
          {},
          {
            detail: 'Not found.',
          }
        );
      }
      namespace.destroy();

      return new Response(204, {}, '');
    }
  );

  this.get('/organizations/:id/users', (schema) => {
    return schema.organizationUsers.all().models;
  });

  this.get('/organizations/:id/users/:userId', function (schema, request) {
    const orgUser = schema.organizationUsers.find(request.params.userId);
    if (!orgUser) {
      return new Response(
        404,
        {},
        {
          detail: 'Not found.',
        }
      );
    }

    return this.serialize(orgUser).organizationUser;
  });

  this.put('/organizations/:id/users/:userId', () => {
    return {};
  });

  this.get('/organizations/:id/integrate_jira', () => {
    return {};
  });

  this.delete('/organizations/:id/integrate_jira', () => {
    return {};
  });

  this.post('/organizations/:id/integrate_jira', () => {
    return {};
  });

  this.get('/organizations/:id/github/redirect', () => {
    return {};
  });

  this.delete('/organizations/:id/github', () => {
    return {};
  });

  this.get('/profiles/:id/unknown_analysis_status', 'unknown-analysis-status');
  this.get('/users/:id', 'user');
  this.get('/users', 'user');
  this.get('/projects/:id', 'project');
  this.get('/projects', 'project');
  this.get('/pricings', 'pricing');
  this.get('/plans', 'plan');
  this.get('/pricings/:id', 'pricing');
  this.get('/teams', 'team');
  this.get('/organizations', (schema) => {
    const results = schema.organizations
      .all()
      .models.map((organization) => organization.toJSON());

    return { count: results.length, next: null, previous: null, results };
  });
  this.get('/teams/:id', 'team');
  this.get('/submissions/:id', 'submission');
  this.get('/submissions', 'submission');
  this.get('/files/:id', 'file');
  this.get('/vulnerabilities/:id', 'vulnerability');
  this.get('/vulnerabilities', 'vulnerability');
  this.get('/invitations/:id', 'invitation');
  this.get('/devices', 'device');
  this.get('/invoices', 'invoice');
  this.get('/invoices/:id', 'invoice');
  this.get('/attachments/:id', 'attachment');
  this.get('/invitations/', 'invitation');
  this.get('/subscriptions/', 'subscription');
  this.get('/profiles/:id/github_integration');
  this.get('/profiles/:id/jira_integration');
  this.get(
    '/profiles/:id/vulnerability_preferences',
    'vulnerability-preference'
  );
  this.get('/available_devices/', 'available-device');
  this.get('/subscriptions/', 'subscription');
  this.get('/organization/:id/analytics', 'analytics');
  this.get('/personaltokens', 'personaltoken');
  this.get('/manualscans/:id', 'manualscan');

  this.get('/github_repos', () => {
    return {};
  });

  this.get('/signed_url/', () => {
    return {};
  });

  this.get('/signed_pdf_url/:id', () => {
    return {};
  });

  this.get('/jira_projects', () => {
    return {};
  });

  this.get('/files/', (schema, FakeRequest) => {
    return schema.files.find({
      id: FakeRequest.queryParams.projectId,
    });
  });

  this.post('/signup', () => {
    return {
      user_id: '1',
      token: 'secret',
    };
  });

  this.post('/login', () => {
    return {
      user_id: '1',
      token: 'secret',
    };
  });

  this.post('/check', () => {
    return {
      user_id: '1',
      token: 'secret',
    };
  });

  this.post('/logout', () => {
    return {};
  });

  this.post('/set_github/:id', () => {
    return {};
  });

  this.put('/manualscans/:id', () => {
    return {};
  });

  this.put('/files/:id/vulnerability_preferences/:id/risk', () => {
    return {};
  });

  this.delete('/files/:id/vulnerability_preferences/:id/risk', () => {
    return {};
  });

  this.put('/files/:id/vulnerability_preferences/:id/ignore', () => {
    return {};
  });

  this.put('/profiles/:id/vulnerability_preferences/:id', () => {
    return {};
  });

  this.put('/profiles/:id/unknown_analysis_status', () => {
    return {};
  });

  this.put('/profiles/:id/report_preference', () => {
    return {};
  });

  this.post('/personaltokens', () => {
    return {};
  });

  this.get('/v2/dynamicscans/:id', () => {
    return {};
  });

  this.delete('/v2/dynamicscans/:id', () => {
    return {};
  });

  this.put('/v2/dynamicscans/:id/extend', () => {
    return {};
  });

  this.post('/integrate_jira', () => {
    return {};
  });

  this.delete('/personaltokens/:id', () => {
    return {};
  });

  this.get('/organizations/:id', () => {
    return {};
  });

  this.put('/organizations/:id/teams/:id/members', () => {
    return {};
  });

  this.delete('/organizations/:id/teams/:id/members/:member', () => {
    return {};
  });

  this.post('/set_jira/:id', () => {
    return {};
  });

  this.post('/lang', () => {
    return {};
  });

  this.post('/namespace_add', () => {
    return {};
  });

  this.post('/apply_coupon', () => {
    return {};
  });

  this.post('/unauthorize_github', () => {
    return {};
  });

  this.post('/unauthorize_jira', () => {
    return {};
  });

  this.post('/change_password', () => {
    return {};
  });

  this.post('/recover', () => {
    return {};
  });

  this.post('/invitations', () => {
    return {};
  });

  this.post('/reset', () => {
    return {};
  });

  this.post('/setup', () => {
    return {};
  });

  this.delete('/delete_github_repo/:id', () => {
    return {};
  });

  this.delete('/delete_jira_project/:id', () => {
    return {};
  });

  this.put('/profiles/:id/api_scan_options', () => {
    return {};
  });

  this.post('/api_scan_options/:id', () => {
    return {};
  });

  this.get('/profiles/:id/apiscanautomation_preference', (_, req) => {
    return {
      id: req.params.id,
      api_scan_automation_enabled: false,
    };
  });

  this.put('/profiles/:id/apiscanautomation_preference', (_, req) => {
    return { id: req.params.id, ...JSON.parse(req.requestBody) };
  });

  this.get('/invoices/:id/download_url', () => {
    return {};
  });

  this.get('/attachments/:id/download_url', () => {
    return {};
  });

  this.get('/user_search?q=yash', () => {
    return {};
  });

  this.post('/chargebee/callback', () => {
    return {};
  });

  this.post('/mfa/enable', () => {
    return {};
  });

  this.post('mfa/disable', () => {
    return {};
  });

  this.post('/teams', () => {
    return;
  });

  this.post('/rescan', () => {
    return;
  });

  this.post('/teams/:id', () => {
    return;
  });

  this.post('/teams/:id/members', () => {
    return;
  });

  this.put('/teams/:id/members', () => {
    return;
  });

  this.delete('/teams/:id/members/yash', () => {
    return;
  });

  this.delete('/teams/:id', () => {
    return;
  });

  this.delete('/teams', () => {
    return;
  });

  this.delete('/subscriptions/:id', () => {
    return {};
  });

  this.get('/example/download_url', () => {
    return {};
  });

  this.get('/organizations/:id/members', (schema) => {
    const results = schema.organizationMembers
      .all()
      .models.map((member) => member.toJSON());

    return { count: results.length, next: null, previous: null, results };
  });

  this.get('/organizations/:orgId/members/:memId', (schema, request) =>
    schema.organizationMembers.find(request.params.memId)?.toJSON()
  );

  this.put('/organizations/:orgId/members/:memId', () => {
    return {};
  });

  this.post('/organizations/:orgId/members/:memId', () => {
    return {};
  });

  this.get('/organizations/:id/invitations', (schema) => {
    return schema.organizationInvitations.all().models;
  });

  this.post('/organizations/:id/invitations', () => {
    return {};
  });

  this.post('/organizations/:id/invitations/:inviteId/resend', () => {
    return {};
  });

  this.delete('/organizations/:id/invitations/:inviteId', () => {
    return {};
  });

  this.get('/organizations/:id/me', function (schema, req) {
    const currentUser = schema.currentUsers
      .all()
      .models.find((user) => user.organizationId === req.params.id);

    // The default scenario seeds no current-user, so fall back to the first
    // organization-me rather than throwing on an undefined lookup.
    const me = currentUser
      ? schema.organizationMes.find(currentUser.id)
      : schema.organizationMes.all().models[0];

    return me ? this.serialize(me).organizationMe : {};
  });

  this.put('/v2/am_configurations/:id', () => {
    return {};
  });

  this.get('/v2/am_apps', () => {
    return {};
  });

  this.get('/v2/am_apps/:id', () => {
    return {};
  });

  this.get('/v2/am_apps_syncs/:id', () => {
    return {};
  });

  this.get('/v2/am_apps_versions/:id', () => {
    return {};
  });

  this.get('v2/nf_in_app_notifications', function (schema, request) {
    let data = schema.nfInAppNotifications.all();
    if (request.queryParams.has_read) {
      data = schema.nfInAppNotifications.where({
        hasRead: request.queryParams.has_read == 'true',
      });
    }
    let limit = data.length;
    let offset = 0;
    if (request.queryParams.limit) {
      limit = request.queryParams.limit;
    }
    if (request.queryParams.offset) {
      offset = request.queryParams.offset;
    }

    const retdata = data.slice(offset, offset + limit);

    return {
      count: data.length,
      next: null,
      previous: null,
      results: this.serialize(retdata).nfInAppNotifications,
    };
  });

  this.post('v2/nf_in_app_notifications/mark_all_as_read', function (schema) {
    const notifications = schema.nfInAppNotifications.all();
    notifications.update('hasRead', true);

    return new Response(204, {}, {});
  });

  this.get('v2/sk_nf_in_app_notifications', function (schema, request) {
    let data = schema.skNfInAppNotifications.all();

    if (request.queryParams.has_read) {
      data = schema.skNfInAppNotifications.where({
        hasRead: request.queryParams.has_read == 'true',
      });
    }

    let limit = data.length;
    let offset = 0;

    if (request.queryParams.limit) {
      limit = request.queryParams.limit;
    }

    if (request.queryParams.offset) {
      offset = request.queryParams.offset;
    }

    const retdata = data.slice(offset, offset + limit);

    return {
      count: data.length,
      next: null,
      previous: null,
      results: this.serialize(retdata).skNfInAppNotifications,
    };
  });

  this.post(
    'v2/sk_nf_in_app_notifications/mark_all_as_read',
    function (schema) {
      const notifications = schema.skNfInAppNotifications.all();

      notifications.update('hasRead', true);

      return new Response(204, {}, {});
    }
  );

  this.passthrough();
}
