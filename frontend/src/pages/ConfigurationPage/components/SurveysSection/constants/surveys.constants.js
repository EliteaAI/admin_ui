// Same values and labels as the banner placement options. They are repeated here on purpose: a section
// module never imports another section's private files.
export const PLACEMENT_OPTIONS = [
  { value: 'top', label: 'Top' },
  { value: 'center', label: 'Center' },
  { value: 'bottom_right', label: 'Bottom-right corner' },
];

export const DEFAULT_PLACEMENT = 'bottom_right';

export const NPS_LAYOUT = 'nps';

// The one-card layout fixes the score scale
export const NPS_SCORE_MIN = 0;
export const NPS_SCORE_MAX = 10;

// Marks the survey for "Restore default"; written to the first question on every save
export const DEFAULT_SURVEY_MARKER = 'nps';

export const DEFAULT_SURVEY_NAME = 'NPS Elitea';

// Title of the only question of the "NPS Elitea" survey created before this release
export const LEGACY_SCORE_TITLE = 'How likely are you to recommend Elitea to a friend or colleague?';

export const MIN_CHARACTER_LIMIT = 1;
export const MAX_CHARACTER_LIMIT = 2000;
export const DEFAULT_CHARACTER_LIMIT = 600;

export const CHARACTER_LIMIT_ERROR = 'Enter a number from 1 to 2000';
export const NPS_MUST_BE_FIRST_ERROR = 'The NPS question must be first';
export const NPS_LAYOUT_HINT = 'Shows all questions in one card. Only the score is required.';
export const NON_DISMISSIBLE_CENTER_WARNING =
  'A non-dismissible centered survey blocks ELITEA for every user until they answer it. If sending the answer fails, the user can close it until the next page load.';
export const RESTORE_DISABLED_TOOLTIP = 'This survey already has the default settings';

// The default survey in the shape the form works with: `placement` and `default_survey` are survey-level
// fields here and move into the first question's options only when the survey is saved.
// social/utils/default_survey.py holds the same definition for the first start; keep both identical.
export const DEFAULT_NPS_SURVEY = {
  name: DEFAULT_SURVEY_NAME,
  description: 'Net Promoter Score survey for Elitea (internal note for POs/Admins).',
  enabled: false,
  dismissible: true,
  placement: DEFAULT_PLACEMENT,
  default_survey: DEFAULT_SURVEY_MARKER,
  questions: [
    {
      position: 0,
      title: 'How likely are you to recommend ELITEA to a friend or colleague?',
      question_type: 'slider',
      options: {
        min: NPS_SCORE_MIN,
        max: NPS_SCORE_MAX,
        min_label: 'Not at all likely',
        max_label: 'Extremely likely',
        layout: NPS_LAYOUT,
        default_key: 'score',
      },
    },
    {
      position: 1,
      title: 'What is the main reason for your score?',
      question_type: 'open',
      options: {
        default_key: 'reason',
        description:
          'Tell us about how ELITEA works for you, or what we should add next. Your words go straight to the product team.',
        placeholder: 'Example: I would like to see token usage per pipeline run...',
        max_length: DEFAULT_CHARACTER_LIMIT,
        score_titles: {
          low: 'We are sorry it has not been great. What went wrong or what is frustrating?',
          mid: 'What would make ELITEA a 9 or 10 for you?',
          high: 'Great to hear. What do you like most, and what should we add next?',
        },
      },
    },
    {
      position: 2,
      title: 'What kind of feedback is it?',
      question_type: 'radio',
      options: {
        default_key: 'type',
        choices: ['Feature idea', 'Something is not working', 'What I like'],
      },
    },
    {
      position: 3,
      title: 'Which area is it about?',
      question_type: 'checkbox',
      options: {
        default_key: 'area',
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
    },
  ],
};
