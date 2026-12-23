import { describe, expect, it } from 'vitest';

import {
  defaultCredentialTypes,
  emptyForm,
  formScopes,
  noScopesHint,
  parseScopes,
  projectChoices,
  providerKindHint,
  providerOf,
  refreshScopeLabel,
  scopesFieldText,
  supportsCheckConnection,
  toForm,
  typesMissingScopes,
  usesDiscoveryEndpoint,
  usesScopes,
} from '@/pages/ConfigurationPage/components/OAuthAppsSection/helpers/oauthApps.helpers';

// A catalog as the backend builds it from the credential schemas
const PROVIDER = {
  id: 'provider_a',
  label: 'Provider A',
  default_discovery_endpoint: 'https://login.example.com/organizations',
  credential_types: [
    {
      type: 'chat',
      label: 'Chat',
      opt_in: false,
      default_scopes: ['Chat.Read'],
      options: [
        { value: 'Chat.Read', label: 'Chat.Read', description: 'read' },
        {
          value: 'Channel.Read.All',
          label: 'Channel.Read.All',
          description: 'channels',
        },
      ],
    },
    {
      type: 'files',
      label: 'Files',
      opt_in: false,
      default_scopes: ['Files.ReadWrite.All'],
      options: [{ value: 'Files.ReadWrite.All', label: 'Files.ReadWrite.All' }],
    },
    { type: 'raw', label: 'Raw API', opt_in: true, default_scopes: ['User.Read'], options: null },
  ],
};

describe('oauthApps helpers', () => {
  it('falls back to the first provider for apps saved without one', () => {
    expect(providerOf([PROVIDER], undefined)).toBe(PROVIDER);
    expect(providerOf([], 'provider_a')).toBeNull();
  });

  it('starts new apps with the non-opt-in types and the schema default scopes', () => {
    const form = emptyForm(PROVIDER);
    expect(form.credential_types).toEqual(['chat', 'files']);
    expect(form.scopes).toEqual({ chat: ['Chat.Read'], files: ['Files.ReadWrite.All'], raw: ['User.Read'] });
    expect(form.oauth_discovery_endpoint).toBe(PROVIDER.default_discovery_endpoint);
    expect(defaultCredentialTypes(PROVIDER)).toEqual(['chat', 'files']);
  });

  it('keeps saved scopes the schema still offers and drops the rest', () => {
    expect(formScopes(PROVIDER, { chat: ['Channel.Read.All', 'Legacy.Scope'], raw: ['Mail.Read'] })).toEqual({
      chat: ['Channel.Read.All'],
      files: ['Files.ReadWrite.All'],
      raw: ['Mail.Read'],
    });
  });

  it('loads a saved app without exposing its secret', () => {
    const form = toForm([PROVIDER], { id: 'a', name: 'A', client_secret_set: true, scopes: { files: [] } });
    expect(form.client_secret).toBe('');
    expect(form.provider).toBe('provider_a');
    expect(form.credential_types).toEqual(['chat', 'files']);
    expect(form.scopes.files).toEqual([]);
  });

  it('reports switched-on types with a scope list and no scope', () => {
    const form = { ...emptyForm(PROVIDER), scopes: { chat: [], files: [], raw: [] } };
    expect(typesMissingScopes(PROVIDER, form)).toEqual(['chat', 'files']);
    expect(typesMissingScopes(PROVIDER, { ...form, credential_types: ['files', 'raw'] })).toEqual(['files']);
  });
});

describe('free-text scope field', () => {
  it('splits on spaces and commas', () => {
    expect(parseScopes(' User.Read,  Mail.Read  Files.Read ')).toEqual([
      'User.Read',
      'Mail.Read',
      'Files.Read',
    ]);
  });

  it('keeps the space or comma typed before the next scope', () => {
    expect(scopesFieldText('User.Read ', ['User.Read'])).toBe('User.Read ');
    expect(scopesFieldText('User.Read,', ['User.Read'])).toBe('User.Read,');
  });

  it('shows the form scopes when nothing was typed or they changed elsewhere', () => {
    expect(scopesFieldText(undefined, ['User.Read'])).toBe('User.Read');
    expect(scopesFieldText('', ['User.Read', 'Mail.Read'])).toBe('User.Read Mail.Read');
  });
});

describe('self-hosted providers (#7914)', () => {
  const DC = {
    id: 'atlassian_dc',
    label: 'Atlassian Data Center',
    default_discovery_endpoint: '',
    self_hosted: true,
    credential_types: [
      { type: 'jira', label: 'Jira', options: [{ value: 'WRITE' }], default_scopes: ['WRITE'] },
    ],
  };

  it('starts with an empty instance URL and the provider default scopes', () => {
    const form = emptyForm(DC);
    expect(form.instance_url).toBe('');
    expect(form.oauth_discovery_endpoint).toBe('');
    expect(form.scopes).toEqual({ jira: ['WRITE'] });
  });

  it('loads the saved instance URL and tolerates a null discovery endpoint', () => {
    const form = toForm([DC], {
      provider: 'atlassian_dc',
      instance_url: 'https://jira.corp.test',
      oauth_discovery_endpoint: null,
    });
    expect(form.instance_url).toBe('https://jira.corp.test');
    expect(form.oauth_discovery_endpoint).toBe('');
  });
});

describe('provider flags with an older backend', () => {
  it('keeps the discovery endpoint and Test connection when the flags are missing', () => {
    expect(usesDiscoveryEndpoint(PROVIDER)).toBe(true);
    expect(supportsCheckConnection(PROVIDER)).toBe(true);
  });

  it('opts out only on an explicit false', () => {
    const atlassian = { ...PROVIDER, uses_discovery_endpoint: false, supports_check_connection: false };
    expect(usesDiscoveryEndpoint(atlassian)).toBe(false);
    expect(supportsCheckConnection(atlassian)).toBe(false);
  });

  it('is off when no provider is loaded', () => {
    expect(usesDiscoveryEndpoint(null)).toBe(false);
    expect(supportsCheckConnection(null)).toBe(false);
  });
});

describe('GitHub providers (#7923)', () => {
  const github = {
    id: 'github',
    uses_scopes: false,
    refresh_scope: 'offline_access',
    supports_check_connection: true,
  };

  it('have no scope list but can test the app and ask for a refresh token', () => {
    expect(usesScopes(github)).toBe(false);
    expect(supportsCheckConnection(github)).toBe(true);
    expect(refreshScopeLabel(github)).toBe('offline_access');
  });

  it('keep the old behaviour for providers that send no flags', () => {
    expect(usesScopes({ id: 'microsoft_entra' })).toBe(true);
    expect(refreshScopeLabel({ id: 'microsoft_entra' })).toBe('offline_access');
    expect(refreshScopeLabel({ id: 'atlassian_dc', refresh_scope: '' })).toBeNull();
  });
});

describe('providerKindHint (#7923 D12)', () => {
  it('tells OAuth Apps from GitHub Apps', () => {
    expect(providerKindHint({ id: 'github' })).toContain('OAuth App');
    expect(providerKindHint({ id: 'github_enterprise_app' })).toContain('installed');
    expect(providerKindHint({ id: 'gitlab_self_managed' })).toContain('Admin area');
    expect(providerKindHint({ id: 'bitbucket_cloud' })).toContain('Refresh token');
    expect(noScopesHint({ id: 'bitbucket_cloud' })).toContain('Bitbucket');
    expect(noScopesHint({ id: 'github_app' })).toContain('GitHub App');
    expect(providerKindHint({ id: 'figma' })).toContain('private app');
    expect(providerKindHint({ id: 'microsoft_entra' })).toBe('');
  });
});

describe('projectChoices (#7923)', () => {
  it('puts the public project first as "Public — all projects"', () => {
    const { options, label } = projectChoices(
      [3, 1, 25],
      { 1: 'promptlib_public (ID: 1)', 3: 'p3 (ID: 3)' },
      1,
    );
    expect(options).toEqual([1, 3, 25]);
    expect(label(1)).toBe('Public — all projects');
    expect(label(3)).toBe('p3 (ID: 3)');
    expect(label(25)).toBe('25');
  });
});
