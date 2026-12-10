import { useCallback, useMemo, useState } from 'react';

import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material/styles';

import { FEATURES_SECTIONS } from '@/pages/FeaturesPage/constants/features.constants';
import store from '@/store';
import getDesignTokens from '@/theme/main.theme';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { SkillsConfigurationSection } from '..';

const theme = createTheme(getDesignTokens('dark'));

const integerField = (key, title, path, maximum) => ({
  key,
  title,
  path,
  description: `${title} description. Allowed range: 1–${maximum}.`,
  type: 'integer',
  section: 'skills',
  minimum: 1,
  maximum,
});

// The schema order differs from the display order on purpose
const SKILLS_FIELDS = [
  integerField(
    'max_instructions_length',
    'Skill Content Max Length',
    'skills.max_instructions_length',
    200000,
  ),
  integerField('max_skills_per_agent', 'Max Skills Per Agent', 'skills.max_skills_per_agent', 200),
  integerField(
    'max_invoked_skills_per_turn',
    'Max ~Skill Invocations Per Message',
    'skills.max_invoked_skills_per_turn',
    50,
  ),
];

const DISCOVERY_FIELDS = [
  {
    key: 'capability_discovery_available',
    title: 'Allow automatic discovery of skills, agents, pipelines and toolkits',
    path: 'skills.project_skills_in_chat.available',
    description: 'Off until it is turned on here.',
    type: 'boolean',
    section: 'skills',
    default: false,
  },
  {
    ...integerField(
      'capability_discovery_list_max_entries',
      'Discovery List Max Entries',
      'capability_discovery.list_max_entries',
      2000,
    ),
    minimum: 0,
  },
];

const SAVED_VALUES = {
  max_skills_per_agent: 40,
  max_invoked_skills_per_turn: 3,
  max_instructions_length: 12000,
};

const Harness = ({ initialValues, onChange }) => {
  const [values, setValues] = useState(initialValues);
  const change = useCallback(
    (key, value) => {
      onChange(key, value);
      setValues(prev => ({ ...prev, [key]: value }));
    },
    [onChange],
  );
  const skillsDraft = useMemo(() => ({ values, onChange: change }), [values, change]);
  return (
    <SkillsConfigurationSection
      skillsDraft={skillsDraft}
      skillsFields={[...SKILLS_FIELDS, ...DISCOVERY_FIELDS]}
    />
  );
};

const setup = (initialValues = SAVED_VALUES) => {
  const onChange = vi.fn();
  const user = userEvent.setup();
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>
        <Harness
          initialValues={initialValues}
          onChange={onChange}
        />
      </ThemeProvider>
    </Provider>,
  );
  return { onChange, user };
};

const blockHeader = title => screen.getByText(title).closest('[role="button"]');

describe('Skills Configuration page', () => {
  it('sits directly after Chat in the Features navigation', () => {
    const ids = FEATURES_SECTIONS.map(section => section.id);
    const skills = FEATURES_SECTIONS.find(section => section.id === 'skills');

    expect(ids.indexOf('skills')).toBe(ids.indexOf('chat_configuration') + 1);
    expect(skills.title).toBe('Skills');
    expect(skills.backendSectionIds).toEqual(['skills']);
  });

  it('shows the limits as a collapsed block holding only the skill limits, with their count', () => {
    setup();

    const limits = blockHeader('Skill Limits');

    expect(within(limits).getByText('3 settings')).toBeInTheDocument();
    expect(limits).toHaveAttribute('aria-expanded', 'false');
  });

  it('no longer offers a project skill switch: capability discovery decides it (EL-6748)', () => {
    setup();

    expect(screen.queryByText('Project Skill Access')).not.toBeInTheDocument();
  });

  it('lists capability discovery above the limits, with every setting stored under its path (EL-6748)', () => {
    setup();

    const titles = screen.getAllByRole('button').map(header => header.textContent);
    const discovery = blockHeader('Capability Discovery');

    expect(titles.findIndex(title => title.includes('Capability Discovery'))).toBeLessThan(
      titles.findIndex(title => title.includes('Skill Limits')),
    );
    expect(within(discovery).getByText('2 settings')).toBeInTheDocument();
    expect(discovery).toHaveAttribute('aria-expanded', 'false');
  });

  it('turns capability discovery on through the skills draft (EL-6748)', async () => {
    const { onChange, user } = setup();
    await user.click(blockHeader('Capability Discovery'));

    const available = screen.getByRole('switch');
    expect(available).not.toBeChecked();
    await user.click(available);

    expect(onChange).toHaveBeenLastCalledWith('capability_discovery_available', true);
    expect(
      screen.getByText('Allow automatic discovery of skills, agents, pipelines and toolkits'),
    ).toBeInTheDocument();
  });

  it('expands and collapses the limits block', async () => {
    const { user } = setup();

    await user.click(blockHeader('Skill Limits'));
    expect(blockHeader('Skill Limits')).toHaveAttribute('aria-expanded', 'true');

    await user.click(blockHeader('Skill Limits'));
    expect(blockHeader('Skill Limits')).toHaveAttribute('aria-expanded', 'false');
  });

  it('lists the three limits in order with their saved values, helper text and range', async () => {
    const { user } = setup();
    await user.click(blockHeader('Skill Limits'));

    const inputs = screen.getAllByRole('spinbutton');
    expect(inputs.map(input => input.value)).toEqual(['40', '3', '12000']);
    expect(inputs.map(input => [input.min, input.max])).toEqual([
      ['1', '200'],
      ['1', '50'],
      ['1', '200000'],
    ]);
    expect(screen.getByText('Max Skills Per Agent description. Allowed range: 1–200.')).toBeInTheDocument();
  });

  it('edits a limit through the skills draft', async () => {
    const { onChange, user } = setup();
    await user.click(blockHeader('Skill Limits'));

    const [maxSkills] = screen.getAllByRole('spinbutton');
    await user.clear(maxSkills);
    await user.type(maxSkills, '25');

    expect(onChange).toHaveBeenLastCalledWith('max_skills_per_agent', 25);
  });
});
