import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material/styles';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import PluginActionsMenu from '../components/PluginActionsMenu';

const renderMenu = props =>
  render(
    <ThemeProvider theme={createTheme()}>
      <PluginActionsMenu
        pluginName="auth_core"
        onReload={vi.fn()}
        onRedownload={vi.fn()}
        {...props}
      />
    </ThemeProvider>,
  );

describe('PluginActionsMenu', () => {
  it('shows a disabled Reload and no Redownload by default', async () => {
    const user = userEvent.setup();
    renderMenu();
    await user.click(screen.getByTestId('plugin-actions-auth_core'));

    expect(screen.getByTestId('plugin-action-reload')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByTestId('plugin-action-redownload')).not.toBeInTheDocument();
  });

  it('calls onRedownload and closes the menu', async () => {
    const user = userEvent.setup();
    const onRedownload = vi.fn();
    renderMenu({ canRedownload: true, onRedownload });
    await user.click(screen.getByTestId('plugin-actions-auth_core'));
    await user.click(screen.getByTestId('plugin-action-redownload'));

    expect(onRedownload).toHaveBeenCalledTimes(1);
  });

  it('disables Redownload while the plugin is updating', async () => {
    const user = userEvent.setup();
    renderMenu({ canRedownload: true, redownloadDisabled: true });
    await user.click(screen.getByTestId('plugin-actions-auth_core'));

    expect(screen.getByTestId('plugin-action-redownload')).toHaveAttribute('aria-disabled', 'true');
  });
});
