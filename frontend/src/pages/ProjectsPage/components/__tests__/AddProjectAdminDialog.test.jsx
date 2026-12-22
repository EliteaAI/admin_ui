import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  fail,
  mockApi,
  ok,
  renderWithProviders,
} from '@/pages/GovernancePage/__tests__/governanceTest.helpers';
import AddProjectAdminDialog from '@/pages/ProjectsPage/components/AddProjectAdminDialog';
import { fireEvent, screen } from '@testing-library/react';

const USERS_PATH = '/admin/users/administration/4';

const submitWithResponse = response => {
  const calls = mockApi({
    [`GET ${USERS_PATH}`]: ok({ total: 0, rows: [] }),
    [`POST ${USERS_PATH}`]: response,
  });
  renderWithProviders(
    <AddProjectAdminDialog
      open
      onClose={vi.fn()}
      project={{ id: 4, name: 'project_user_1' }}
    />,
  );
  fireEvent.change(screen.getByLabelText('User Email'), { target: { value: 'alice@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add User' }));
  return calls;
};

describe('AddProjectAdminDialog', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the reason the server gives when the user was not added', async () => {
    const msg = 'user alice@example.com was not added to project 4';
    submitWithResponse(fail(400, [{ msg, status: 'error' }]));

    expect(await screen.findByRole('alert')).toHaveTextContent(msg);
  });

  it('falls back to a generic message when the server gives no reason', async () => {
    submitWithResponse(fail(500, { message: 'Internal Server Error' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to add user.');
  });

  it('adds the user with the selected role and confirms it', async () => {
    const calls = submitWithResponse(ok([{ status: 'ok' }]));

    expect(await screen.findByRole('alert')).toHaveTextContent('User added with "admin" role successfully.');
    expect(calls.find(({ method }) => method === 'POST').body).toEqual({
      emails: ['alice@example.com'],
      roles: ['admin'],
    });
  });
});
