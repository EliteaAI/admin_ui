// The OAuth app dialog is driven by the provider catalog from the backend: credential types, their labels,
// offered scopes, defaults and flags come from the credential schemas, never from this code.

// Apps saved before the provider field existed belong to the provider the backend lists first
export const providerOf = (providers, providerId) =>
  providers.find(provider => provider.id === providerId) ?? providers[0] ?? null;

// Types an app serves when it has no saved list, and the ones a new app starts with: opt-in types are off
export const defaultCredentialTypes = provider =>
  (provider?.credential_types ?? []).filter(type => !type.opt_in).map(type => type.type);

export const credentialTypeLabels = (provider, types) =>
  (provider?.credential_types ?? []).filter(type => types.includes(type.type)).map(type => type.label);

const offeredScopes = (type, scopes) =>
  type.options ? scopes.filter(scope => type.options.some(option => option.value === scope)) : scopes;

// Scopes per credential type: the saved ones (only values the schema still offers), else the schema default
export const formScopes = (provider, savedScopes = {}) =>
  Object.fromEntries(
    (provider?.credential_types ?? []).map(type => [
      type.type,
      offeredScopes(type, savedScopes[type.type] ?? type.default_scopes ?? []),
    ]),
  );

// Switched-on types with a scope list need at least one scope (free-text types fall back to the default)
export const typesMissingScopes = (provider, form) =>
  (provider?.credential_types ?? [])
    .filter(type => type.options && form.credential_types.includes(type.type))
    .filter(type => !(form.scopes[type.type] ?? []).length)
    .map(type => type.type);

export const parseScopes = text => text.split(/[\s,]+/).filter(Boolean);

// The free-text scope field shows what was typed while it still parses to the form's scopes, so a space or
// comma before the next scope is kept; once the scopes change elsewhere (load, defaults) it shows them instead
export const scopesFieldText = (typed, scopes) =>
  typed != null && parseScopes(typed).join(' ') === scopes.join(' ') ? typed : scopes.join(' ');

export const emptyForm = provider => ({
  provider: provider?.id ?? '',
  name: '',
  client_id: '',
  client_secret: '',
  oauth_discovery_endpoint: provider?.default_discovery_endpoint ?? '',
  instance_url: '',
  scopes: formScopes(provider),
  credential_types: defaultCredentialTypes(provider),
  auto_refresh_token: true,
  is_default: false,
  enabled: true,
  allowed_project_ids: [],
});

export const toForm = (providers, app) => {
  const provider = providerOf(providers, app?.provider);
  if (!app) return emptyForm(provider);
  return {
    ...emptyForm(provider),
    ...app,
    provider: provider?.id ?? app.provider,
    // Write-only: the stored secret is never sent to the browser
    client_secret: '',
    oauth_discovery_endpoint: app.oauth_discovery_endpoint ?? '',
    instance_url: app.instance_url ?? '',
    scopes: formScopes(provider, app.scopes),
    // Unset on saved apps means the provider's default types (opt-in types off)
    credential_types: app.credential_types ?? defaultCredentialTypes(provider),
  };
};

// An older backend sends neither flag: keep the Entra behaviour (endpoint and test), opt out only on false
export const usesDiscoveryEndpoint = provider =>
  Boolean(provider) && provider.uses_discovery_endpoint !== false;

export const supportsCheckConnection = provider =>
  Boolean(provider) && provider.supports_check_connection !== false;

// GitHub Apps grant access through the App's permissions: no scope list to edit (#7923)
export const usesScopes = provider => Boolean(provider) && provider.uses_scopes !== false;

// The scope that yields a refresh token, when the provider has one (offline_access); older backends: Entra's
export const refreshScopeLabel = provider =>
  provider?.refresh_scope === '' ? null : provider?.refresh_scope || 'offline_access';

// D12: which kind of app the admin registers, shown under the provider picker
const GITHUB_KIND_HINTS = {
  github: 'OAuth App: users reach every repo they can access, limited by the scopes below.',
  github_enterprise: 'OAuth App: users reach every repo they can access, limited by the scopes below.',
  github_app: 'GitHub App: users reach only repos where this App is installed.',
  github_enterprise_app: 'GitHub App: users reach only repos where this App is installed.',
  gitlab:
    'OAuth application (user, group or instance owned): users reach every project they can access, limited by the scopes below.',
  atlassian_dc:
    'Application link of one Jira, Confluence or Bitbucket instance: switch on only the credential types of that instance.',
  bitbucket_cloud:
    'OAuth client of a Bitbucket workspace (Workspace settings > OAuth clients): allow the Authorization code and Refresh token grants.',
  figma:
    'Figma OAuth app: a private app serves only its own team or organization, a public app serves everyone after a Figma review. Select the same scopes in the Figma app.',
  gitlab_self_managed:
    'OAuth application on your instance (Admin area > Applications): users reach every project they can access, limited by the scopes below.',
};
// Providers whose access is set on their own side, so there are no scopes to choose here
const NO_SCOPES_HINTS = {
  bitbucket_cloud: 'Access comes from the scopes set on the OAuth client in Bitbucket. There are no scopes to choose here.',
};
export const noScopesHint = provider =>
  NO_SCOPES_HINTS[provider?.id] ||
  'Access comes from the permissions set on the GitHub App registration and the repos it is installed on. There are no scopes to choose.';

export const providerKindHint = provider => GITHUB_KIND_HINTS[provider?.id] || '';

// The public project first, as "Public — all projects": its apps apply in every project
export const projectChoices = (values = [], labels = {}, publicId = null) => {
  const label = id =>
    id === publicId ? 'Public — all projects' : (labels[id] ?? labels[String(id)] ?? String(id));
  const ordered =
    publicId != null && values.includes(publicId)
      ? [publicId, ...values.filter(v => v !== publicId)]
      : values;
  return { options: ordered, label };
};
