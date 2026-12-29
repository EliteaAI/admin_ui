import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider, createTheme } from '@mui/material/styles';

import SurveyEditForm from '@/pages/ConfigurationPage/components/SurveysSection/components/SurveyEditForm';
import { DEFAULT_NPS_SURVEY } from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import { applySurveySettings } from '@/pages/ConfigurationPage/components/SurveysSection/helpers/surveySettings.helpers';
import getDesignTokens from '@/theme/main.theme';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const theme = createTheme(getDesignTokens('dark'));

const NEW_SURVEY = {
  name: '',
  description: '',
  enabled: false,
  dismissible: false,
  placement: 'bottom_right',
  questions: [],
};

// A survey as the server returns it: settings are inside the first question's options
const makeServerDefault = () => ({
  id: 7,
  ...applySurveySettings(structuredClone(DEFAULT_NPS_SURVEY)),
  questions: applySurveySettings(structuredClone(DEFAULT_NPS_SURVEY)).questions.map((question, index) => ({
    id: 100 + index,
    ...question,
  })),
});

const renderForm = (props = {}) => {
  const onSave = vi.fn();

  render(
    <ThemeProvider theme={theme}>
      <SurveyEditForm
        survey={NEW_SURVEY}
        isNew
        saving={false}
        onSave={onSave}
        {...props}
      />
    </ThemeProvider>,
  );

  return { onSave };
};

describe('SurveyEditForm', () => {
  it('shows the placement field with the corner selected for a new survey', () => {
    renderForm();

    expect(screen.getByTestId('survey-form-placement-select')).toHaveTextContent('Bottom-right corner');
  });

  it('warns about a non-dismissible centered survey but keeps Save available', async () => {
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByRole('textbox', { name: /survey name/i }), 'Poll');
    await user.click(within(screen.getByTestId('survey-form-placement-select')).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Center' }));

    expect(
      screen.getByText(
        'A non-dismissible centered survey blocks ELITEA for every user until they answer it. If sending the answer fails, the user can close it until the next page load.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create' })).toBeEnabled();
  });

  it('fills the four template questions and turns Dismissible on, saving nothing', async () => {
    const user = userEvent.setup();
    const { onSave } = renderForm();

    await user.click(screen.getByTestId('survey-form-nps-template-button'));

    expect(
      screen.getByDisplayValue('How likely are you to recommend ELITEA to a friend or colleague?'),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^Question \d$/)).toHaveLength(4);
    expect(screen.queryByTestId('survey-form-nps-template-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('survey-form-restore-default-button')).not.toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('hides the template button for an existing survey', () => {
    renderForm({ survey: { ...NEW_SURVEY, id: 3, name: 'Existing' }, isNew: false });

    expect(screen.queryByTestId('survey-form-nps-template-button')).not.toBeInTheDocument();
  });

  it('opens the unchanged default survey with nothing to save and Restore default disabled', () => {
    renderForm({ survey: makeServerDefault(), isNew: false });

    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(screen.getByTestId('survey-form-restore-default-button')).toBeDisabled();
    expect(screen.getAllByText(/^Question \d$/)).toHaveLength(4);
  });

  // The default survey as an admin left it: renamed and saved, so Restore default has something to restore
  const makeEditedDefault = () => ({ ...makeServerDefault(), name: 'Our feedback' });

  it('restores the default state after a change', async () => {
    const user = userEvent.setup();
    renderForm({ survey: makeEditedDefault(), isNew: false });

    const restoreButton = screen.getByTestId('survey-form-restore-default-button');
    expect(restoreButton).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await user.click(restoreButton);
    expect(screen.getByText('Restore default survey')).toBeInTheDocument();
    expect(
      screen.getByText(
        'This brings back the default name, description, settings and questions, and turns the survey off. Answers to questions that you added are deleted when you save.',
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByTestId('survey-restore-confirm-button'));

    await waitFor(() => expect(screen.queryByText('Restore default survey')).not.toBeInTheDocument());

    expect(screen.getByRole('textbox', { name: /survey name/i })).toHaveValue('NPS Elitea');
    // The restored form differs from the saved survey, so it can be saved
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('brings the saved version back when Discard is selected after Restore default', async () => {
    const user = userEvent.setup();
    const { onSave } = renderForm({ survey: makeEditedDefault(), isNew: false });

    await user.click(screen.getByTestId('survey-form-restore-default-button'));
    await user.click(screen.getByTestId('survey-restore-confirm-button'));
    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: /survey name/i })).toHaveValue('NPS Elitea'),
    );

    await user.click(screen.getByRole('button', { name: 'Discard' }));

    expect(screen.getByRole('textbox', { name: /survey name/i })).toHaveValue('Our feedback');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a restored survey with the settings written into the first question', async () => {
    const user = userEvent.setup();
    const { onSave } = renderForm({ survey: makeEditedDefault(), isNew: false });

    await user.click(screen.getByTestId('survey-form-restore-default-button'));
    await user.click(screen.getByTestId('survey-restore-confirm-button'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSave).toHaveBeenCalledTimes(1);
    // The form hands over its own state, where placement and the marker are survey-level fields
    expect(onSave.mock.calls[0][0]).toMatchObject({
      name: 'NPS Elitea',
      enabled: false,
      placement: 'bottom_right',
      default_survey: 'nps',
    });
    // The section writes them into the first question before sending
    const [first] = applySurveySettings(onSave.mock.calls[0][0]).questions;
    expect(first.options).toMatchObject({
      placement: 'bottom_right',
      default_survey: 'nps',
      default_key: 'score',
    });
    // The questions of the default survey that were saved keep their ids, so their answers are kept
    expect(first.id).toBe(100);
  });

  it('does not show Restore default for a survey without the default marker', () => {
    renderForm({ survey: { ...NEW_SURVEY, id: 3, name: 'Poll' }, isNew: false });

    expect(screen.queryByTestId('survey-form-restore-default-button')).not.toBeInTheDocument();
  });

  it('disables Save with a bad character limit and shows the error text', async () => {
    const user = userEvent.setup();
    renderForm({ survey: makeServerDefault(), isNew: false });

    const limit = screen.getByTestId('survey-form-character-limit');
    await user.clear(limit);

    expect(screen.getByText('Enter a number from 1 to 2000')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await user.type(limit, '2001');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    await user.clear(limit);
    await user.type(limit, '2000');
    expect(screen.queryByText('Enter a number from 1 to 2000')).not.toBeInTheDocument();
  });

  it('says the NPS question must be first and disables Save when it is not', async () => {
    const user = userEvent.setup();
    renderForm({ survey: makeServerDefault(), isNew: false });

    const positionFields = screen.getAllByRole('spinbutton', { name: 'Position' });
    await user.clear(positionFields[0]);
    await user.type(positionFields[0], '9');

    expect(screen.getByTestId('survey-form-nps-order-error')).toHaveTextContent(
      'The NPS question must be first',
    );
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });
});
