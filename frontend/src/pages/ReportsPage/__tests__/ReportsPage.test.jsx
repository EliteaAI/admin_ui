import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV3';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';

import { ReportsPage } from '@/pages/ReportsPage';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi, ok, renderWithProviders } from '../../GovernancePage/__tests__/governanceTest.helpers';

const LIST_PATH = '/social/surveys/administration';
const ANSWERS_PATH = '/social/survey_answers/administration/1';

const SURVEY = {
  id: 1,
  name: 'NPS Elitea',
  questions: [{ id: 11, title: 'Score', question_type: 'slider', position: 0 }],
};

const ANSWER_ROW = {
  id: 1,
  user_id: 5,
  user_email: 'ann@example.com',
  question_id: 11,
  answer: { value: 9 },
};

const answersPage = () =>
  ok({ result: { total: 1, rows: [ANSWER_ROW], head_cursor: null, next_cursor: null } });

const renderPage = () =>
  // ThemeWrapper provides the date pickers' localization in the app
  renderWithProviders(
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <ReportsPage />
    </LocalizationProvider>,
  );

const chooseSurvey = async user => {
  const select = await screen.findByRole('combobox');
  // The dropdown stays disabled until the survey list has loaded
  await waitFor(() => expect(select).not.toHaveAttribute('aria-disabled', 'true'));
  await user.click(select);
  await user.click(await screen.findByRole('option', { name: 'NPS Elitea' }));
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ReportsPage', () => {
  it('shows the result of a finished report', async () => {
    const user = userEvent.setup();
    mockApi({ [`GET ${LIST_PATH}`]: ok({ result: [SURVEY] }), [`GET ${ANSWERS_PATH}`]: answersPage() });
    renderPage();

    await chooseSurvey(user);
    await user.click(screen.getByRole('button', { name: '7d' }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByText('ann@example.com')).toBeInTheDocument();
  });

  it('drops a report that is still loading when the date range changes', async () => {
    const user = userEvent.setup();
    let release;
    const held = new Promise(resolve => {
      release = resolve;
    });
    const calls = mockApi({
      [`GET ${LIST_PATH}`]: ok({ result: [SURVEY] }),
      [`GET ${ANSWERS_PATH}`]: () => held.then(answersPage),
    });
    renderPage();

    await chooseSurvey(user);
    await user.click(screen.getByRole('button', { name: '7d' }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));
    await waitFor(() => expect(calls.some(call => call.path === ANSWERS_PATH)).toBe(true));

    // A new range makes the running load stale: the button is free again at once
    await user.click(screen.getByRole('button', { name: 'Today' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Generate' })).toBeEnabled());

    release();
    await waitFor(() => expect(calls.filter(call => call.path === ANSWERS_PATH)).toHaveLength(1));

    // The answers of the old range never appear under the new one
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(screen.queryByText('ann@example.com')).not.toBeInTheDocument();
    expect(within(document.body).queryByRole('button', { name: 'Download XLSX' })).not.toBeInTheDocument();
  });

  it('clears a shown result when the date range changes', async () => {
    const user = userEvent.setup();
    mockApi({ [`GET ${LIST_PATH}`]: ok({ result: [SURVEY] }), [`GET ${ANSWERS_PATH}`]: answersPage() });
    renderPage();

    await chooseSurvey(user);
    await user.click(screen.getByRole('button', { name: '7d' }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));
    await screen.findByText('ann@example.com');

    await user.click(screen.getByRole('button', { name: '30d' }));

    expect(screen.queryByText('ann@example.com')).not.toBeInTheDocument();
  });

  it('cancels the request in flight when the date range changes', async () => {
    const user = userEvent.setup();
    const signals = [];
    const realFetch = () => globalThis.fetch;
    const calls = mockApi({
      [`GET ${LIST_PATH}`]: ok({ result: [SURVEY] }),
      [`GET ${ANSWERS_PATH}`]: () => new Promise(() => {}),
    });
    const stub = realFetch();
    vi.stubGlobal(
      'fetch',
      vi.fn(request => {
        if (request.url.includes('survey_answers')) signals.push(request.signal);
        return stub(request);
      }),
    );
    renderPage();

    await chooseSurvey(user);
    await user.click(screen.getByRole('button', { name: '7d' }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));
    await waitFor(() => expect(signals).toHaveLength(1));
    expect(signals[0].aborted).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Today' }));

    await waitFor(() => expect(signals[0].aborted).toBe(true));
    expect(calls.filter(call => call.path === ANSWERS_PATH)).toHaveLength(1);
  });

  it('cancels the request in flight when the page is left', async () => {
    const user = userEvent.setup();
    const signals = [];
    mockApi({
      [`GET ${LIST_PATH}`]: ok({ result: [SURVEY] }),
      [`GET ${ANSWERS_PATH}`]: () => new Promise(() => {}),
    });
    const stub = globalThis.fetch;
    vi.stubGlobal(
      'fetch',
      vi.fn(request => {
        if (request.url.includes('survey_answers')) signals.push(request.signal);
        return stub(request);
      }),
    );
    const { unmount } = renderPage();

    await chooseSurvey(user);
    await user.click(screen.getByRole('button', { name: '7d' }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));
    await waitFor(() => expect(signals).toHaveLength(1));
    expect(signals[0].aborted).toBe(false);

    unmount();

    await waitFor(() => expect(signals[0].aborted).toBe(true));
  });

  it('still loads the whole report from an older server that does not know cursors', async () => {
    const user = userEvent.setup();
    const all = Array.from({ length: 1500 }, (_, index) => ({
      id: index + 1,
      user_id: index + 1,
      user_email: `user${index + 1}@example.com`,
      question_id: 11,
      answer: { value: 8 },
    }));
    const calls = mockApi({
      [`GET ${LIST_PATH}`]: ok({ result: [SURVEY] }),
      // an older social: `total` and `rows`, no cursor fields, and it pages by offset
      [`GET ${ANSWERS_PATH}`]: ({ params }) => {
        const offset = Number(params.offset ?? 0);
        const limit = Number(params.limit);
        return ok({ result: { total: all.length, rows: all.slice(offset, offset + limit) } });
      },
    });
    renderPage();

    await chooseSurvey(user);
    await user.click(screen.getByRole('button', { name: '7d' }));
    await user.click(screen.getByRole('button', { name: 'Generate' }));

    expect(await screen.findByText('1500 responses')).toBeInTheDocument();
    const answerCalls = calls.filter(call => call.path === ANSWERS_PATH);
    expect(answerCalls.map(call => call.params.offset)).toEqual([undefined, '1000']);
    expect(answerCalls.every(call => call.params.cursor === undefined)).toBe(true);
  });
});
