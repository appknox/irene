/**
 * Query params for opening a scan from a listing. Ember remembers the last
 * params per scan, so without this a reopened scan would restore the old tab
 * and filters instead of landing on Reachability insights.
 *
 * Values match the scan-details controller defaults, which keeps the URL clean.
 */
export const SBOM_SCAN_LANDING_QUERY = {
  tab: null,
  view_type: 'tree',
  component_query: '',
  component_type: -1,
  component_offset: 0,
  is_dependency: null,
  is_ai_component: null,
  ai_artifact_class: null,
  ai_confidence: null,
  ordering: null,
  reachability: null,
} as const;
