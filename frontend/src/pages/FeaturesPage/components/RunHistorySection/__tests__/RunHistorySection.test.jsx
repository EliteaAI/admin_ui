import { useCallback, useMemo, useState } from 'react';

import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material/styles';

import { FEATURES_SECTIONS } from '@/pages/FeaturesPage/constants/features.constants';
import store from '@/store';
import getDesignTokens from '@/theme/main.theme';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { RunHistorySection } from '..';

const theme = createTheme(getDesignTokens('dark'));

const RUN_HISTORY_FIELDS = [
  {
    key: 'record_api_runs',
    title: 'Record API and MCP Runs',
    description: 'Adds a Run History row for every agent and pipeline run started over REST or MCP.',
    path: 'record_api_runs',
    type: 'boolean',
    section: 'run_history',
    strict_type: true,
    default: false,
  },
];

const Harness = ({ initialValues = { record_api_runs: false }, onChange }) => {
  const [values, setValues] = useState(initialValues);
  const change = useCallback(
    (key, value) => {
      onChange(key, value);
      setValues(prev => ({ ...prev, [key]: value }));
    },
    [onChange],
  );
  const runHistoryDraft = useMemo(() => ({ values, onChange: change }), [values, change]);
  return (
    <RunHistorySection
      runHistoryDraft={runHistoryDraft}
      runHistoryFields={RUN_HISTORY_FIELDS}
      initialBlock="api_mcp_runs"
    />
  );
};

const renderWithProviders = ui =>
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme}>{ui}</ThemeProvider>
    </Provider>,
  );

const header = () => screen.getByText('API & MCP Runs').closest('[role="button"]');

describe('Run History page', () => {
  it('sits directly after Webhooks and saves the run_history section', () => {
    const ids = FEATURES_SECTIONS.map(section => section.id);
    const runHistory = FEATURES_SECTIONS.find(section => section.id === 'run_history');

    expect(ids.indexOf('run_history')).toBe(ids.indexOf('webhooks') + 1);
    expect(runHistory.title).toBe('Run History');
    expect(runHistory.backendSectionIds).toEqual(['run_history']);
  });

  it('shows the API & MCP Runs card with the recording switch and its warning', () => {
    renderWithProviders(<Harness onChange={vi.fn()} />);

    expect(within(header()).getByText('1 setting')).toBeInTheDocument();
    expect(screen.getByText('Record API and MCP Runs')).toBeInTheDocument();
    expect(screen.getByText(/Adds a Run History row/)).toBeInTheDocument();
    expect(screen.getByRole('switch')).not.toBeChecked();
  });

  it('reports turning recording on', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Harness onChange={onChange} />);

    await user.click(screen.getByRole('switch'));

    expect(onChange).toHaveBeenLastCalledWith('record_api_runs', true);
    expect(screen.getByRole('switch')).toBeChecked();
  });
});
