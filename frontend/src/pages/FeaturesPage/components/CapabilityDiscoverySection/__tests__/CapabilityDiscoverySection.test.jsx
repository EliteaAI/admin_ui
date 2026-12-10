import { useCallback, useMemo, useState } from 'react';

import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material/styles';

import { FEATURES_SECTIONS } from '@/pages/FeaturesPage/constants/features.constants';
import store from '@/store';
import getDesignTokens from '@/theme/main.theme';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CapabilityDiscoverySection } from '..';

const theme = createTheme(getDesignTokens('dark'));

const FIELDS = [
  {
    key: 'capability_discovery_available',
    title: 'Allow automatic discovery of skills, agents, pipelines and toolkits',
    path: 'skills.project_skills_in_chat.available',
    description: 'Off until it is turned on here.',
    type: 'boolean',
    section: 'capability_discovery',
    default: false,
  },
  {
    key: 'capability_discovery_ranking',
    title: 'Discovery Ranking',
    path: 'capability_discovery.ranking',
    description: 'How suggestions and searches are ranked.',
    type: 'string',
    section: 'capability_discovery',
    default: 'keywords',
    enum: ['keywords', 'embeddings'],
  },
];

const Harness = ({ onChange }) => {
  const [values, setValues] = useState({});
  const change = useCallback(
    (key, value) => {
      onChange(key, value);
      setValues(prev => ({ ...prev, [key]: value }));
    },
    [onChange],
  );
  const capabilityDiscoveryDraft = useMemo(() => ({ values, onChange: change }), [values, change]);
  return (
    <CapabilityDiscoverySection
      capabilityDiscoveryDraft={capabilityDiscoveryDraft}
      capabilityDiscoveryFields={FIELDS}
    />
  );
};

const setup = () => {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <Harness onChange={onChange} />
      </ThemeProvider>
    </Provider>,
  );
  return { onChange, user };
};

const blockHeader = title => screen.getByText(title).closest('[role="button"]');

describe('Capability Discovery page (EL-6748)', () => {
  it('has its own entry in the Features navigation, right after Skills, saving its own section', () => {
    const ids = FEATURES_SECTIONS.map(section => section.id);
    const page = FEATURES_SECTIONS.find(section => section.id === 'capability_discovery');

    expect(ids.indexOf('capability_discovery')).toBe(ids.indexOf('skills') + 1);
    expect(page.title).toBe('Capability Discovery');
    expect(page.backendSectionIds).toEqual(['capability_discovery']);
  });

  it('shows the switch and the ranking in one collapsed block', () => {
    setup();

    const block = blockHeader('Capability Discovery');

    expect(within(block).getByText('2 settings')).toBeInTheDocument();
    expect(block).toHaveAttribute('aria-expanded', 'false');
  });

  it('turns discovery on through its own draft', async () => {
    const { onChange, user } = setup();
    await user.click(blockHeader('Capability Discovery'));

    await user.click(screen.getByRole('switch'));

    expect(onChange).toHaveBeenLastCalledWith('capability_discovery_available', true);
  });
});
