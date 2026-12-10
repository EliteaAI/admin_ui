import { useCallback, useMemo, useState } from 'react';

import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material/styles';

import store from '@/store';
import getDesignTokens from '@/theme/main.theme';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { ChatConfigurationSection } from '..';

const theme = createTheme(getDesignTokens('dark'));

const GUARDRAILS_FIELDS = [
  {
    key: 'next_input_suggestion_timeout_seconds',
    title: 'Next-input Suggestion Timeout',
    path: 'next_input_suggestion_guardrail.timeout_seconds',
    type: 'integer',
    section: 'guardrails',
    minimum: 1,
    maximum: 60,
  },
  {
    key: 'is_chat_recap_enabled',
    title: 'Enable Chat Recap',
    path: 'chat_recap_guardrail.is_enabled',
    type: 'boolean',
    section: 'guardrails',
  },
  {
    key: 'chat_recap_min_turns',
    title: 'Recap Minimum Turns',
    path: 'chat_recap_guardrail.min_turns',
    type: 'integer',
    section: 'guardrails',
    visible_when: { field: 'is_chat_recap_enabled', value: true },
  },
  {
    key: 'max_conversation_starters',
    title: 'Max Chat Starters per Version',
    path: 'conversation_starters_guardrail.max_per_version',
    description: 'Allowed range: 1–10.',
    type: 'integer',
    section: 'guardrails',
    minimum: 1,
    maximum: 10,
  },
  {
    key: 'artifact_files_enabled',
    title: 'Artifact Files Tool',
    path: 'artifact_files.enabled',
    type: 'boolean',
    section: 'guardrails',
    default: true,
  },
  {
    key: 'artifact_files_max_files',
    title: 'Max Artifact File Tiles per Call',
    path: 'artifact_files.max_files',
    type: 'integer',
    section: 'guardrails',
    default: 4,
    minimum: 1,
    maximum: 50,
    visible_when: { field: 'artifact_files_enabled', value: true },
  },
];

const EMPTY_DRAFT = { values: {}, onChange: () => {} };

const Harness = ({ initialValues, onChange }) => {
  const [values, setValues] = useState(initialValues);
  const change = useCallback(
    (key, value) => {
      onChange(key, value);
      setValues(prev => ({ ...prev, [key]: value }));
    },
    [onChange],
  );
  const guardrailsDraft = useMemo(() => ({ values, onChange: change }), [values, change]);
  return (
    <ChatConfigurationSection
      voiceDraft={EMPTY_DRAFT}
      mentionsDraft={EMPTY_DRAFT}
      sharingDraft={EMPTY_DRAFT}
      guardrailsDraft={guardrailsDraft}
      guardrailsFields={GUARDRAILS_FIELDS}
    />
  );
};

const setup = (initialValues = { max_conversation_starters: 4 }) => {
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

describe('Chat Configuration — Chat Starters block', () => {
  it('shows a collapsed Chat Starters block with only the starters setting', () => {
    setup();

    const block = blockHeader('Chat Starters');
    expect(within(block).getByText('1 setting')).toBeInTheDocument();
    expect(block).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows the saved limit with its 1–10 range and edits it through the guardrails draft', async () => {
    const { onChange, user } = setup();
    const header = blockHeader('Chat Starters');
    await user.click(header);

    // Every block stays mounted, so look inside the Chat Starters content only
    const content = document.getElementById(header.getAttribute('aria-controls'));
    expect(within(content).getByText('Max Chat Starters per Version')).toBeInTheDocument();
    const input = within(content).getByRole('spinbutton');
    expect(input.value).toBe('4');
    expect([input.min, input.max]).toEqual(['1', '10']);

    await user.clear(input);
    await user.type(input, '7');

    expect(onChange).toHaveBeenLastCalledWith('max_conversation_starters', 7);
  });
});

describe('Chat Configuration — Chat Recap block', () => {
  it('shows a collapsed Chat Recap block next to Next-input Suggestions with its toggle inside', async () => {
    const { user } = setup();

    const block = blockHeader('Chat Recap');
    // Dependent settings stay hidden (and uncounted) while the toggle is off
    expect(within(block).getByText('1 setting')).toBeInTheDocument();
    expect(block).toHaveAttribute('aria-expanded', 'false');

    await user.click(block);
    const content = document.getElementById(block.getAttribute('aria-controls'));
    expect(within(content).getByText('Enable Chat Recap')).toBeInTheDocument();
  });

  it('counts the dependent settings once the toggle is on', () => {
    setup({ max_conversation_starters: 4, is_chat_recap_enabled: true });

    expect(within(blockHeader('Chat Recap')).getByText('2 settings')).toBeInTheDocument();
  });
});

describe('Chat Configuration — Artifact Files block', () => {
  const canvasContent = async user => {
    const header = blockHeader('Artifact Files');
    await user.click(header);
    return document.getElementById(header.getAttribute('aria-controls'));
  };

  it('shows a collapsed Artifact Files block holding only the artifact_files settings', () => {
    setup();

    const block = blockHeader('Artifact Files');
    expect(within(block).getByText('2 settings')).toBeInTheDocument();
    expect(block).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows the maximum with its 1–50 range while the tool is enabled and saves a change', async () => {
    const { onChange, user } = setup({ artifact_files_enabled: true, artifact_files_max_files: 20 });
    const content = await canvasContent(user);

    const input = within(content).getByRole('spinbutton');
    expect(input.value).toBe('20');
    expect([input.min, input.max]).toEqual(['1', '50']);

    await user.clear(input);
    await user.type(input, '8');

    expect(onChange).toHaveBeenLastCalledWith('artifact_files_max_files', 8);
  });

  it('hides the maximum when the tool is turned off', async () => {
    const { user } = setup({ artifact_files_enabled: false, artifact_files_max_files: 20 });
    const content = await canvasContent(user);

    expect(within(content).getByText('Artifact Files Tool')).toBeInTheDocument();
    expect(within(content).queryByRole('spinbutton')).not.toBeInTheDocument();
  });
});
