import { describe, expect, it } from 'vitest';

import {
  DEFAULT_NPS_SURVEY,
  LEGACY_SCORE_TITLE,
} from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import {
  buildNpsTemplateQuestions,
  getCharacterLimitError,
  isDefaultState,
  isDefaultSurvey,
  isNpsLayoutOn,
  restoreDefaultSurvey,
} from '@/pages/ConfigurationPage/components/SurveysSection/helpers/npsSurvey.helpers';
import { extractSurveySettings } from '@/pages/ConfigurationPage/components/SurveysSection/helpers/surveySettings.helpers';

const ERROR = 'Enter a number from 1 to 2000';

// A saved default survey as the form holds it: every default question has an id
const makeSavedDefault = () => {
  const survey = structuredClone(DEFAULT_NPS_SURVEY);
  survey.id = 7;
  survey.questions = survey.questions.map((question, index) => ({ id: 100 + index, ...question }));

  return survey;
};

// What the server returns for the "NPS Elitea" survey of the old seed: no marker, no default key
const makeSurveyOfTheOldSeed = () => ({
  id: 9,
  name: 'NPS Elitea',
  description: 'old',
  enabled: true,
  dismissible: true,
  questions: [
    {
      id: 55,
      position: 0,
      title: LEGACY_SCORE_TITLE,
      question_type: 'slider',
      options: { min: 0, max: 10, min_label: 'Not likely', max_label: 'Very likely', style: 'buttons' },
    },
  ],
});

const questionByKey = (survey, key) =>
  survey.questions.find(question => question.options?.default_key === key);

// The whole default definition. `social` has the same literal in its own tests (test_default_survey.py);
// when the ticket text changes, change both. Here `placement` and `default_survey` are survey-level fields.
const GOLDEN_QUESTIONS = [
  {
    options: {
      default_key: 'score',
      default_survey: 'nps',
      layout: 'nps',
      max: 10,
      max_label: 'Extremely likely',
      min: 0,
      min_label: 'Not at all likely',
      placement: 'bottom_right',
    },
    position: 0,
    question_type: 'slider',
    title: 'How likely are you to recommend ELITEA to a friend or colleague?',
  },
  {
    options: {
      default_key: 'reason',
      description:
        'Tell us about how ELITEA works for you, or what we should add next. Your words go straight to the product team.',
      max_length: 600,
      placeholder: 'Example: I would like to see token usage per pipeline run...',
      score_titles: {
        high: 'Great to hear. What do you like most, and what should we add next?',
        low: 'We are sorry it has not been great. What went wrong or what is frustrating?',
        mid: 'What would make ELITEA a 9 or 10 for you?',
      },
    },
    position: 1,
    question_type: 'open',
    title: 'What is the main reason for your score?',
  },
  {
    options: {
      choices: ['Feature idea', 'Something is not working', 'What I like'],
      default_key: 'type',
    },
    position: 2,
    question_type: 'radio',
    title: 'What kind of feedback is it?',
  },
  {
    options: {
      choices: [
        'Agents',
        'Pipelines',
        'Toolkits and MCP',
        'Models',
        'Usage and limits',
        'Docs and onboarding',
        'Other',
      ],
      default_key: 'area',
    },
    position: 3,
    question_type: 'checkbox',
    title: 'Which area is it about?',
  },
];

describe('default survey definition (ticket section 3)', () => {
  it('matches the shared literal, once the survey-level settings are put back on the first question', () => {
    const questions = structuredClone(DEFAULT_NPS_SURVEY.questions);
    questions[0].options = {
      ...questions[0].options,
      default_survey: DEFAULT_NPS_SURVEY.default_survey,
      placement: DEFAULT_NPS_SURVEY.placement,
    };

    expect(questions).toEqual(GOLDEN_QUESTIONS);
  });

  const [score, reason, type, area] = DEFAULT_NPS_SURVEY.questions;

  it('has the survey settings of the ticket', () => {
    expect(DEFAULT_NPS_SURVEY).toMatchObject({
      name: 'NPS Elitea',
      description: 'Net Promoter Score survey for Elitea (internal note for POs/Admins).',
      enabled: false,
      dismissible: true,
      placement: 'bottom_right',
      default_survey: 'nps',
    });
    expect(DEFAULT_NPS_SURVEY.questions.map(question => question.position)).toEqual([0, 1, 2, 3]);
  });

  it('has the score question', () => {
    expect(score).toMatchObject({
      title: 'How likely are you to recommend ELITEA to a friend or colleague?',
      question_type: 'slider',
      options: {
        min: 0,
        max: 10,
        min_label: 'Not at all likely',
        max_label: 'Extremely likely',
        layout: 'nps',
      },
    });
  });

  it('has the reason question with three titles, helper text, placeholder and limit 600', () => {
    expect(reason.title).toBe('What is the main reason for your score?');
    expect(reason.question_type).toBe('open');
    expect(reason.options).toMatchObject({
      description:
        'Tell us about how ELITEA works for you, or what we should add next. Your words go straight to the product team.',
      placeholder: 'Example: I would like to see token usage per pipeline run...',
      max_length: 600,
      score_titles: {
        low: 'We are sorry it has not been great. What went wrong or what is frustrating?',
        mid: 'What would make ELITEA a 9 or 10 for you?',
        high: 'Great to hear. What do you like most, and what should we add next?',
      },
    });
  });

  it('has the feedback type and area questions with the choices in order', () => {
    expect(type).toMatchObject({
      title: 'What kind of feedback is it?',
      question_type: 'radio',
      options: { choices: ['Feature idea', 'Something is not working', 'What I like'] },
    });
    expect(area).toMatchObject({
      title: 'Which area is it about?',
      question_type: 'checkbox',
      options: {
        choices: [
          'Agents',
          'Pipelines',
          'Toolkits and MCP',
          'Models',
          'Usage and limits',
          'Docs and onboarding',
          'Other',
        ],
      },
    });
  });
});

describe('buildNpsTemplateQuestions', () => {
  it('returns the four default questions without ids and without the default survey marker', () => {
    const questions = buildNpsTemplateQuestions();

    expect(questions).toHaveLength(4);
    expect(questions.every(question => !('id' in question))).toBe(true);
    expect(questions.every(question => !('default_survey' in question.options))).toBe(true);
    expect(questions).toEqual(DEFAULT_NPS_SURVEY.questions);
  });

  it('returns a copy, so editing it cannot change the default', () => {
    buildNpsTemplateQuestions()[0].title = 'changed';

    expect(DEFAULT_NPS_SURVEY.questions[0].title).not.toBe('changed');
  });
});

describe('isNpsLayoutOn', () => {
  it('is true only when the first question is a slider with the layout', () => {
    expect(isNpsLayoutOn(DEFAULT_NPS_SURVEY.questions)).toBe(true);
    expect(isNpsLayoutOn([])).toBe(false);
    expect(isNpsLayoutOn([{ position: 0, question_type: 'open', options: { layout: 'nps' } }])).toBe(false);
  });

  it('is false when the scale is not 0-10', () => {
    const questions = structuredClone(DEFAULT_NPS_SURVEY.questions);
    questions[0].options.max = 5;

    expect(isNpsLayoutOn(questions)).toBe(false);
  });

  it('is false when the layout question is not first', () => {
    const questions = structuredClone(DEFAULT_NPS_SURVEY.questions);
    questions[0].position = 5;

    expect(isNpsLayoutOn(questions)).toBe(false);
  });
});

describe('getCharacterLimitError', () => {
  it.each([
    ['', ERROR],
    [1.5, ERROR],
    ['1.5', ERROR],
    [0, ERROR],
    ['0', ERROR],
    [2001, ERROR],
    ['abc', ERROR],
    [1, undefined],
    [600, undefined],
    [2000, undefined],
    ['2000', undefined],
  ])('value %j gives %j', (value, expected) => {
    expect(getCharacterLimitError(value)).toBe(expected);
  });

  it('has no error when the limit is not saved yet, because 600 applies', () => {
    expect(getCharacterLimitError(undefined)).toBeUndefined();
    expect(getCharacterLimitError(null)).toBeUndefined();
  });
});

describe('isDefaultState', () => {
  it('is true for the default survey, with or without question ids', () => {
    expect(isDefaultState(DEFAULT_NPS_SURVEY)).toBe(true);
    expect(isDefaultState(makeSavedDefault())).toBe(true);
  });

  it('ignores the order questions are listed in', () => {
    const survey = makeSavedDefault();
    survey.questions.reverse();

    expect(isDefaultState(survey)).toBe(true);
  });

  it.each([
    ['name', survey => (survey.name = 'Renamed')],
    ['description', survey => (survey.description = 'x')],
    ['enabled', survey => (survey.enabled = true)],
    ['dismissible', survey => (survey.dismissible = false)],
    ['placement', survey => (survey.placement = 'center')],
    ['a question title', survey => (survey.questions[1].title = 'Other')],
    ['a choice', survey => (survey.questions[2].options.choices[0] = 'Idea')],
    ['a label', survey => (survey.questions[0].options.min_label = 'Never')],
    ['the character limit', survey => (survey.questions[1].options.max_length = 500)],
    ['a question order', survey => (survey.questions[0].position = 9)],
    ['a deleted question', survey => survey.questions.pop()],
  ])('is false after a change of %s', (_name, change) => {
    const survey = makeSavedDefault();
    change(survey);

    expect(isDefaultState(survey)).toBe(false);
  });
});

describe('isDefaultSurvey', () => {
  it('follows the marker, also after a rename', () => {
    expect(isDefaultSurvey({ ...makeSavedDefault(), name: 'Renamed' })).toBe(true);
    expect(isDefaultSurvey({ name: 'NPS Elitea', default_survey: null })).toBe(false);
    expect(isDefaultSurvey(undefined)).toBe(false);
  });
});

describe('restoreDefaultSurvey (AC-52 to AC-55)', () => {
  it('brings back the full default state, with the survey turned off', () => {
    const edited = {
      ...makeSavedDefault(),
      name: 'Renamed',
      enabled: true,
      dismissible: false,
      placement: 'center',
    };

    const restored = restoreDefaultSurvey(edited);

    expect(restored).toMatchObject({ id: 7, enabled: false, dismissible: true, placement: 'bottom_right' });
    expect(isDefaultState(restored)).toBe(true);
    expect(restored.default_survey).toBe('nps');
  });

  it('keeps the id of every default question that is still there, so its answers stay', () => {
    const edited = makeSavedDefault();
    edited.questions[1].title = 'Changed title';
    edited.questions[2].options.choices = ['Only one'];

    const restored = restoreDefaultSurvey(edited);

    expect(restored.questions.map(question => question.id)).toEqual([100, 101, 102, 103]);
    expect(isDefaultState(restored)).toBe(true);
  });

  it('adds a deleted default question without an id', () => {
    const edited = makeSavedDefault();
    edited.questions = edited.questions.filter(question => question.options.default_key !== 'type');

    const restored = restoreDefaultSurvey(edited);

    expect(restored.questions).toHaveLength(4);
    expect(questionByKey(restored, 'type')).not.toHaveProperty('id');
    expect(questionByKey(restored, 'score').id).toBe(100);
  });

  it('leaves out questions the admin added, so their answers are deleted on save', () => {
    const edited = makeSavedDefault();
    edited.questions.push({
      id: 200,
      position: 4,
      title: 'Extra',
      question_type: 'open',
      options: null,
    });

    const restored = restoreDefaultSurvey(edited);

    expect(restored.questions.map(question => question.id)).toEqual([100, 101, 102, 103]);
  });

  it('works when a default question was retyped (its key is gone with its options)', () => {
    const edited = makeSavedDefault();
    edited.questions[2] = { id: 102, position: 2, title: 'Type', question_type: 'open', options: null };

    const restored = restoreDefaultSurvey(edited);

    expect(questionByKey(restored, 'type')).not.toHaveProperty('id');
    expect(restored.questions.map(question => question.id)).not.toContain(102);
    expect(isDefaultState(restored)).toBe(true);
  });

  it('works after the order was changed', () => {
    const edited = makeSavedDefault();
    edited.questions[0].position = 3;
    edited.questions[3].position = 0;

    const restored = restoreDefaultSurvey(edited);

    expect(restored.questions.map(question => question.position)).toEqual([0, 1, 2, 3]);
    expect(questionByKey(restored, 'score').id).toBe(100);
  });

  it('works when all questions were deleted', () => {
    const restored = restoreDefaultSurvey({ ...makeSavedDefault(), questions: [] });

    expect(restored.questions).toHaveLength(4);
    expect(restored.questions.every(question => !('id' in question))).toBe(true);
    expect(isDefaultState(restored)).toBe(true);
  });

  it('can be used any number of times', () => {
    const once = restoreDefaultSurvey({ ...makeSavedDefault(), name: 'x' });
    const twice = restoreDefaultSurvey({ ...once, name: 'y', enabled: true });

    expect(isDefaultState(twice)).toBe(true);
  });

  it('keeps the first question of a duplicate default key and drops the other', () => {
    const edited = makeSavedDefault();
    edited.questions.push({ ...structuredClone(edited.questions[1]), id: 300, position: 4 });

    const restored = restoreDefaultSurvey(edited);

    expect(questionByKey(restored, 'reason').id).toBe(101);
    expect(restored.questions.map(question => question.id)).not.toContain(300);
  });

  it('recognizes the original question of a survey saved before this release as the score question', () => {
    const legacy = {
      id: 9,
      name: 'NPS Elitea',
      description: 'old',
      enabled: false,
      dismissible: true,
      placement: 'bottom_right',
      default_survey: 'nps',
      questions: [
        {
          id: 55,
          position: 0,
          title: LEGACY_SCORE_TITLE,
          question_type: 'slider',
          options: { min: 0, max: 10, min_label: 'Not likely', max_label: 'Very likely', style: 'buttons' },
        },
      ],
    };

    const restored = restoreDefaultSurvey(legacy);

    expect(questionByKey(restored, 'score').id).toBe(55);
    expect(restored.questions).toHaveLength(4);
    expect(isDefaultState(restored)).toBe(true);
  });

  it('keeps the score question of the old seed when its title was edited in the form (AC-55)', () => {
    const old = makeSurveyOfTheOldSeed();
    const form = extractSurveySettings(old);
    form.questions[0].title = 'Reworded score question';

    const restored = restoreDefaultSurvey(form);

    expect(questionByKey(restored, 'score').id).toBe(55);
  });

  it('does not reuse a legacy-looking question once the survey has default keys', () => {
    const survey = makeSavedDefault();
    survey.questions[0] = {
      id: 55,
      position: 0,
      title: LEGACY_SCORE_TITLE,
      question_type: 'slider',
      options: { min: 0, max: 10 },
    };

    expect(questionByKey(restoreDefaultSurvey(survey), 'score')).not.toHaveProperty('id');
  });
});
