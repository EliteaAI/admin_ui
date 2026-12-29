import { describe, expect, it } from 'vitest';

import { LEGACY_SCORE_TITLE } from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import {
  applySurveySettings,
  extractSurveySettings,
  getSurveyPlacement,
} from '@/pages/ConfigurationPage/components/SurveysSection/helpers/surveySettings.helpers';

const makeSurvey = (overrides = {}) => ({
  id: 1,
  name: 'Quarterly',
  description: '',
  enabled: true,
  dismissible: true,
  questions: [
    { id: 11, title: 'Score', question_type: 'slider', position: 0, options: { min: 0, max: 10 } },
    { id: 12, title: 'Why', question_type: 'open', position: 1, options: null },
  ],
  ...overrides,
});

const withSettings = (survey, options) => ({
  ...survey,
  questions: survey.questions.map((question, index) =>
    index === 0 ? { ...question, options: { ...question.options, ...options } } : question,
  ),
});

describe('getSurveyPlacement', () => {
  it('reads the placement of the first question', () => {
    expect(getSurveyPlacement(withSettings(makeSurvey(), { placement: 'center' }))).toBe('center');
  });

  it('uses the corner when the placement is missing, unknown, or the survey has no questions', () => {
    expect(getSurveyPlacement(makeSurvey())).toBe('bottom_right');
    expect(getSurveyPlacement(withSettings(makeSurvey(), { placement: 'left' }))).toBe('bottom_right');
    expect(getSurveyPlacement(makeSurvey({ questions: [] }))).toBe('bottom_right');
  });

  it('takes the first question by position, not by list order', () => {
    const survey = makeSurvey({
      questions: [
        { id: 2, title: 'B', question_type: 'open', position: 1, options: null },
        { id: 3, title: 'A', question_type: 'open', position: 0, options: { placement: 'top' } },
      ],
    });

    expect(getSurveyPlacement(survey)).toBe('top');
  });
});

describe('extractSurveySettings', () => {
  it('moves placement out of the question options into a survey field', () => {
    const form = extractSurveySettings(withSettings(makeSurvey(), { placement: 'top' }));

    expect(form.placement).toBe('top');
    expect(form.default_survey).toBeNull();
    expect(form.questions[0].options).toEqual({ min: 0, max: 10 });
  });

  it('turns empty options into null so a saved survey does not look changed', () => {
    const form = extractSurveySettings(
      makeSurvey({
        questions: [{ id: 1, title: 'Q', question_type: 'open', position: 0, options: { placement: 'top' } }],
      }),
    );

    expect(form.questions[0].options).toBeNull();
  });

  it('shows the corner for a survey saved before this release', () => {
    expect(extractSurveySettings(makeSurvey()).placement).toBe('bottom_right');
  });

  it('keeps the default survey marker', () => {
    const form = extractSurveySettings(withSettings(makeSurvey(), { default_survey: 'nps' }));

    expect(form.default_survey).toBe('nps');
    expect(form.questions[0].options).not.toHaveProperty('default_survey');
  });

  it('counts the old seed (named NPS Elitea, with its score question, no marker) as the default survey', () => {
    const survey = makeSurvey({ name: 'NPS Elitea' });
    survey.questions[0].title = LEGACY_SCORE_TITLE;

    expect(extractSurveySettings(survey).default_survey).toBe('nps');
  });

  it('gives the score question of the old seed its default key, so a title edit cannot lose it', () => {
    const survey = makeSurvey({ name: 'NPS Elitea' });
    survey.questions[0].title = LEGACY_SCORE_TITLE;

    const form = extractSurveySettings(survey);

    expect(form.questions[0].options).toEqual({ min: 0, max: 10, default_key: 'score' });
    expect(form.questions[1].options).toBeNull();
  });

  it('adds no default key to a question that is not the old score question', () => {
    const form = extractSurveySettings(makeSurvey({ name: 'NPS Elitea' }));

    expect(form.questions[0].options).toEqual({ min: 0, max: 10 });
  });

  it('counts a survey named NPS Elitea without markers as the default survey, also when its question was reworded', () => {
    const form = extractSurveySettings(makeSurvey({ name: 'NPS Elitea' }));

    expect(form.default_survey).toBe('nps');
  });

  it('does not count a renamed survey that has default keys but no marker', () => {
    const survey = makeSurvey({ name: 'NPS Elitea' });
    survey.questions[0].options = { ...survey.questions[0].options, default_key: 'score' };

    expect(extractSurveySettings(survey).default_survey).toBeNull();
  });
});

describe('applySurveySettings', () => {
  it('writes placement into the first question and removes the survey-level fields', () => {
    const saved = applySurveySettings({ ...extractSurveySettings(makeSurvey()), placement: 'center' });

    expect(saved).not.toHaveProperty('placement');
    expect(saved).not.toHaveProperty('default_survey');
    expect(saved.questions[0].options).toEqual({ min: 0, max: 10, placement: 'center' });
    expect(saved.questions[1].options).toBeNull();
  });

  it('is the reverse of extract', () => {
    const original = withSettings(makeSurvey(), { placement: 'top', default_survey: 'nps' });

    expect(applySurveySettings(extractSurveySettings(original))).toEqual(original);
  });

  it('moves the settings to the new first question after a reorder', () => {
    const form = { ...extractSurveySettings(makeSurvey()), placement: 'top', default_survey: 'nps' };
    form.questions = [
      { ...form.questions[0], position: 1 },
      { ...form.questions[1], position: 0 },
    ];

    const saved = applySurveySettings(form);

    // The question with id 12 now has position 0, so it is the first one and carries the settings
    expect(saved.questions[1]).toMatchObject({ id: 12 });
    expect(saved.questions[1].options).toEqual({ placement: 'top', default_survey: 'nps' });
    expect(saved.questions[0].options).toEqual({ min: 0, max: 10 });
  });

  it('keeps the settings when the first question is retyped (its options were reset)', () => {
    const form = { ...extractSurveySettings(makeSurvey()), placement: 'center', default_survey: 'nps' };
    form.questions[0] = { ...form.questions[0], question_type: 'open', options: null };

    expect(applySurveySettings(form).questions[0].options).toEqual({
      placement: 'center',
      default_survey: 'nps',
    });
  });

  it('moves the settings to the next question when the first one is deleted', () => {
    const form = { ...extractSurveySettings(makeSurvey()), placement: 'top' };
    form.questions = form.questions.slice(1);

    expect(applySurveySettings(form).questions[0].options).toEqual({ placement: 'top' });
  });

  it('does not touch a survey without questions', () => {
    const saved = applySurveySettings({ ...extractSurveySettings(makeSurvey({ questions: [] })) });

    expect(saved.questions).toEqual([]);
  });

  it('never writes an unknown placement', () => {
    const form = { ...extractSurveySettings(makeSurvey()), placement: 'left' };

    expect(applySurveySettings(form).questions[0].options.placement).toBe('bottom_right');
  });
});
