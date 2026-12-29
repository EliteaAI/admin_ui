import {
  DEFAULT_PLACEMENT,
  DEFAULT_SCORE_KEY,
  DEFAULT_SURVEY_MARKER,
  DEFAULT_SURVEY_NAME,
  LEGACY_SCORE_TITLE,
} from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import { PLACEMENT_OPTIONS } from '@/pages/ConfigurationPage/constants/placement.constants';

const PLACEMENT_VALUES = PLACEMENT_OPTIONS.map(option => option.value);

const sortKeys = value => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map(key => [key, sortKeys(value[key])]),
    );
  }
  return value;
};

/** JSON text that does not depend on the order of object keys. */
export const stableStringify = value => JSON.stringify(sortKeys(value));

const toValidPlacement = value => (PLACEMENT_VALUES.includes(value) ? value : DEFAULT_PLACEMENT);

/** Index of the question with the lowest position; a tie goes to the lowest id. -1 when there is none. */
export const getFirstQuestionIndex = (questions = []) => {
  let firstIndex = -1;

  questions.forEach((question, index) => {
    if (firstIndex === -1) {
      firstIndex = index;
      return;
    }

    const first = questions[firstIndex];
    const position = question.position ?? 0;
    const firstPosition = first.position ?? 0;

    if (
      position < firstPosition ||
      (position === firstPosition && (question.id ?? Infinity) < (first.id ?? Infinity))
    ) {
      firstIndex = index;
    }
  });

  return firstIndex;
};

/** Where the survey card appears: the placement stored in the first question, else the corner. */
export const getSurveyPlacement = survey => {
  const questions = survey?.questions ?? [];
  const firstIndex = getFirstQuestionIndex(questions);

  return firstIndex === -1 ? DEFAULT_PLACEMENT : toValidPlacement(questions[firstIndex].options?.placement);
};

const stripSettings = options => {
  if (!options) return null;

  const rest = { ...options };
  delete rest.placement;
  delete rest.default_survey;

  return Object.keys(rest).length > 0 ? rest : null;
};

/**
 * Turns a survey from the server into form state: `placement` and `default_survey` become survey-level
 * fields and are removed from the question options, so a retype or a reorder in the form cannot lose them.
 * A survey named like the default one that has no markers and still has the score question of the old seed
 * (created before this release) counts as the default survey. A survey of the admin's own with the same name
 * does not.
 */
export const extractSurveySettings = survey => {
  const questions = survey?.questions ?? [];
  const hasMarker = questions.some(question => question.options?.default_survey === DEFAULT_SURVEY_MARKER);
  const isLegacyDefault =
    survey?.name === DEFAULT_SURVEY_NAME &&
    !questions.some(question => question.options?.default_key) &&
    questions.some(question => question.question_type === 'slider' && question.title === LEGACY_SCORE_TITLE);

  // The score question of the old seed gets its default key here, so a later edit of its title in the form
  // cannot make Restore default lose it (and delete its answers on save)
  const legacyScoreIndex = isLegacyDefault
    ? questions.findIndex(
        question => question.question_type === 'slider' && question.title === LEGACY_SCORE_TITLE,
      )
    : -1;

  return {
    ...survey,
    placement: getSurveyPlacement(survey),
    default_survey: hasMarker || isLegacyDefault ? DEFAULT_SURVEY_MARKER : null,
    questions: questions.map((question, index) => {
      const options = stripSettings(question.options);

      return {
        ...question,
        options:
          index === legacyScoreIndex ? { ...(options ?? {}), default_key: DEFAULT_SCORE_KEY } : options,
      };
    }),
  };
};

/** The reverse of `extractSurveySettings`: writes the settings into whichever question is first now. */
export const applySurveySettings = formState => {
  const { placement, default_survey: defaultSurvey, ...survey } = formState;
  const questions = formState.questions ?? [];
  const firstIndex = getFirstQuestionIndex(questions);

  return {
    ...survey,
    questions: questions.map((question, index) => {
      const options = stripSettings(question.options);

      if (index !== firstIndex) return { ...question, options };

      return {
        ...question,
        options: {
          ...(options ?? {}),
          placement: toValidPlacement(placement),
          ...(defaultSurvey === DEFAULT_SURVEY_MARKER ? { default_survey: DEFAULT_SURVEY_MARKER } : {}),
        },
      };
    }),
  };
};
