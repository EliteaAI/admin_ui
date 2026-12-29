import {
  CHARACTER_LIMIT_ERROR,
  DEFAULT_NPS_SURVEY,
  LEGACY_SCORE_TITLE,
  MAX_CHARACTER_LIMIT,
  MIN_CHARACTER_LIMIT,
  NPS_LAYOUT,
  NPS_SCORE_MAX,
  NPS_SCORE_MIN,
} from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';

import { getFirstQuestionIndex, stableStringify } from './surveySettings.helpers';

const byPosition = (a, b) => (a.position ?? 0) - (b.position ?? 0);

/** The four questions of the default survey, without ids. */
export const buildNpsTemplateQuestions = () => structuredClone(DEFAULT_NPS_SURVEY.questions);

/** True when the first question is a slider that turns on the one-card layout. */
export const isNpsLayoutOn = questions => {
  const firstIndex = getFirstQuestionIndex(questions);

  if (firstIndex === -1) return false;

  const first = questions[firstIndex];

  return (
    first.question_type === 'slider' &&
    first.options?.layout === NPS_LAYOUT &&
    first.options?.min === NPS_SCORE_MIN &&
    first.options?.max === NPS_SCORE_MAX
  );
};

/** Error text for a Character limit value; undefined when the value is fine or not saved yet (600 applies). */
export const getCharacterLimitError = value => {
  if (value === undefined || value === null) return undefined;

  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  const isValid =
    typeof number === 'number' &&
    Number.isInteger(number) &&
    number >= MIN_CHARACTER_LIMIT &&
    number <= MAX_CHARACTER_LIMIT;

  return isValid ? undefined : CHARACTER_LIMIT_ERROR;
};

const toNullIfEmpty = options => (options && Object.keys(options).length > 0 ? options : null);

const toComparable = survey => ({
  name: survey.name ?? '',
  description: survey.description ?? '',
  enabled: !!survey.enabled,
  dismissible: !!survey.dismissible,
  placement: survey.placement,
  questions: [...(survey.questions ?? [])].sort(byPosition).map(question => ({
    position: question.position ?? 0,
    title: question.title ?? '',
    question_type: question.question_type,
    options: toNullIfEmpty(question.options),
  })),
});

/** True when the form already equals the default survey (ids are ignored). */
export const isDefaultState = survey =>
  stableStringify(toComparable(survey)) === stableStringify(toComparable(DEFAULT_NPS_SURVEY));

/** The form shows "Restore default" for the default survey, also after a rename. */
export const isDefaultSurvey = survey => survey?.default_survey === DEFAULT_NPS_SURVEY.default_survey;

/**
 * The full default state. A question that matches a default question keeps its id, so its answers stay;
 * missing ones are added without an id and every other question is left out (its answers go on save).
 */
export const restoreDefaultSurvey = survey => {
  const current = [...(survey.questions ?? [])].sort(byPosition);
  const hasDefaultKeys = current.some(question => question.options?.default_key);

  const findCurrent = defaultQuestion => {
    const key = defaultQuestion.options.default_key;
    const byKey = current.find(question => question.options?.default_key === key);

    if (byKey) return byKey;

    // The only question of the survey created before this release counts as the score question
    if (key === 'score' && !hasDefaultKeys) {
      return current.find(
        question => question.question_type === 'slider' && question.title === LEGACY_SCORE_TITLE,
      );
    }

    return undefined;
  };

  const { questions: defaultQuestions, ...defaultFields } = structuredClone(DEFAULT_NPS_SURVEY);

  const questions = defaultQuestions.map(defaultQuestion => {
    const existing = findCurrent(defaultQuestion);

    return existing?.id ? { id: existing.id, ...defaultQuestion } : defaultQuestion;
  });

  return { ...survey, ...defaultFields, questions };
};
