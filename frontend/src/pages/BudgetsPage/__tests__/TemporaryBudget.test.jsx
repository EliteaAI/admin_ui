import { afterEach, describe, expect, it, vi } from 'vitest';

import { PERMISSIONS } from '@/constants/permissions.constants';
import { BudgetsPage } from '@/pages/BudgetsPage';
import {
  formatPeriodEnd,
  formatPeriodLabel,
  getCurrentPeriod,
} from '@/pages/BudgetsPage/helpers/budgetPeriod.helpers';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  fail,
  mockApi,
  ok,
  renderWithProviders,
} from '../../GovernancePage/__tests__/governanceTest.helpers';

const LIST_PATH = '/elitea_core/project_budgets/administration';
const WRITE_PATH = '/elitea_core/project_budget/administration/1/budget';
const CURRENT = getCurrentPeriod();
const EDIT = [PERMISSIONS.budgets.view, PERMISSIONS.budgets.edit];

const makeRow = (overrides = {}) => ({
  project_id: 1,
  name: 'alpha',
  display_name: 'alpha',
  is_personal: false,
  monthly_limit: 100,
  normal_limit: 100,
  temporary_limit: null,
  effective_limit: 100,
  limit_source: 'explicit',
  currency: 'USD',
  enabled: true,
  spend: 40,
  spend_available: true,
  percent_used: 40,
  ...overrides,
});

const RAISED = { temporary_limit: 150, effective_limit: 150, limit_source: 'temporary' };

const setup = async (row, { write = ok({}), permissions = EDIT, props = {} } = {}) => {
  const user = userEvent.setup();
  const calls = mockApi({
    [`GET ${LIST_PATH}`]: ok({ rows: [row], total: 1, counts: { team: 1, personal: 0 }, period: CURRENT }),
    [`PUT ${WRITE_PATH}`]: write,
  });
  renderWithProviders(<BudgetsPage {...props} />, { permissions, route: '/budgets' });
  await screen.findByText('alpha');

  return { user, writes: () => calls.filter(call => call.method === 'PUT') };
};

const actionButton = () => screen.getByTestId('MoreTimeOutlinedIcon').closest('button');

const openDialog = async user => {
  await user.click(actionButton());
  return within(await screen.findByRole('dialog'));
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('temporary budget', () => {
  it('names the month, shows both limits, and says when it ends', async () => {
    const { user } = await setup(makeRow(RAISED));

    const dialog = await openDialog(user);

    expect(dialog.getByText(`Temporary budget for ${formatPeriodLabel(CURRENT)}`)).toBeInTheDocument();
    expect(dialog.getByText('$100.00')).toBeInTheDocument();
    expect(dialog.getByText('$150.00 (temporary)')).toBeInTheDocument();
    expect(dialog.getByText(new RegExp(`Ends ${formatPeriodEnd(CURRENT)}`))).toBeInTheDocument();
  });

  it('sends only the temporary limit and its month, never the normal budget', async () => {
    const { user, writes } = await setup(makeRow());
    const dialog = await openDialog(user);

    await user.type(dialog.getByRole('spinbutton'), '150');
    await user.click(dialog.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ temporary_limit: 150, period: CURRENT });
    expect(await screen.findByText('Temporary budget saved for this month.')).toBeInTheDocument();
  });

  it.each(['100', '50', '-5'])('does not accept %s, which does not raise the normal limit', async value => {
    const { user } = await setup(makeRow());
    const dialog = await openDialog(user);

    await user.type(dialog.getByRole('spinbutton'), value);

    expect(dialog.getByText('Enter more than the normal limit of $100.00.')).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('warns when the raised limit is already spent', async () => {
    const { user } = await setup(makeRow({ spend: 120 }));
    const dialog = await openDialog(user);

    await user.type(dialog.getByRole('spinbutton'), '110');

    expect(dialog.getByText(/calls stay blocked/)).toBeInTheDocument();
  });

  it('offers Remove only when one is set, and sends null', async () => {
    const { user, writes } = await setup(makeRow(RAISED));
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].body).toEqual({ temporary_limit: null, period: CURRENT });
  });

  it('keeps the dialog open with the reason when the server refuses', async () => {
    const { user } = await setup(makeRow(), { write: fail(400, { error: 'The month has changed.' }) });
    const dialog = await openDialog(user);
    expect(dialog.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();

    await user.type(dialog.getByRole('spinbutton'), '150');
    await user.click(dialog.getByRole('button', { name: 'Save' }));

    expect(await dialog.findByText('The month has changed.')).toBeInTheDocument();
  });

  it('is not available for an unlimited project', async () => {
    await setup(makeRow({ effective_limit: null, normal_limit: null, limit_source: 'unlimited' }));
    expect(actionButton()).toBeDisabled();
  });

  it('can still be removed after the project was made unlimited', async () => {
    const { user, writes } = await setup(
      makeRow({ temporary_limit: 150, effective_limit: null, normal_limit: null, limit_source: 'unlimited' }),
    );
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Remove' }));

    await waitFor(() => expect(writes()).toHaveLength(1));
  });

  it('is announced when the normal limit is edited below it', async () => {
    const { user } = await setup(makeRow(RAISED));

    await user.click(screen.getByTestId('EditOutlinedIcon').closest('button'));

    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByText(/A temporary budget of \$150.00 stays active until/)).toBeInTheDocument();
  });

  it('is disabled without the edit permission', async () => {
    await setup(makeRow(), { permissions: [PERMISSIONS.budgets.view] });
    expect(actionButton()).toBeDisabled();
  });

  it('is not offered on a Tool Spend page', async () => {
    await setup(makeRow(), { props: { feature: 'web_search', featureLabel: 'Web search' } });
    expect(screen.queryByTestId('MoreTimeOutlinedIcon')).not.toBeInTheDocument();
  });
});
