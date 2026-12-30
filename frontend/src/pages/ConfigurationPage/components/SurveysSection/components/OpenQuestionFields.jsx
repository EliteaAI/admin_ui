import { memo, useCallback, useMemo } from 'react';

import { Box, TextField, Typography } from '@mui/material';

import { DEFAULT_CHARACTER_LIMIT } from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import { getCharacterLimitError } from '@/pages/ConfigurationPage/components/SurveysSection/helpers/npsSurvey.helpers';

const SCORE_TITLE_FIELDS = [
  { key: 'low', label: 'Title for scores 0–6' },
  { key: 'mid', label: 'Title for scores 7–8' },
  { key: 'high', label: 'Title for scores 9–10' },
];

/** Settings of an Open question while the survey uses the NPS layout. Empty optional fields are allowed. */
const OpenQuestionFields = memo(props => {
  const { options, onOptionChange } = props;

  const styles = openQuestionFieldsStyles();

  const scoreTitles = useMemo(() => options?.score_titles ?? {}, [options?.score_titles]);
  const limitValue = options?.max_length ?? DEFAULT_CHARACTER_LIMIT;
  const limitError = getCharacterLimitError(limitValue);

  const handleText = useCallback(
    event => {
      onOptionChange(event.target.name, event.target.value);
    },
    [onOptionChange],
  );

  const handleScoreTitle = useCallback(
    event => {
      onOptionChange('score_titles', { ...scoreTitles, [event.target.name]: event.target.value });
    },
    [onOptionChange, scoreTitles],
  );

  // A number once the text is whole digits, otherwise the raw text, so "1.5" or an empty field can be typed
  // and shown as an error instead of being turned into another value
  const handleLimit = useCallback(
    event => {
      const { value } = event.target;

      onOptionChange('max_length', /^\d+$/.test(value) ? Number(value) : value);
    },
    [onOptionChange],
  );

  return (
    <Box sx={styles.root}>
      <Typography
        variant="caption"
        sx={styles.label}
      >
        Open question settings
      </Typography>
      <TextField
        size="small"
        name="description"
        label="Helper text"
        value={options?.description ?? ''}
        onChange={handleText}
        multiline
        maxRows={4}
        fullWidth
        sx={styles.textField}
      />
      <TextField
        size="small"
        name="placeholder"
        label="Placeholder"
        value={options?.placeholder ?? ''}
        onChange={handleText}
        fullWidth
        sx={styles.textField}
      />
      {SCORE_TITLE_FIELDS.map(field => (
        <TextField
          key={field.key}
          size="small"
          name={field.key}
          label={field.label}
          value={scoreTitles[field.key] ?? ''}
          onChange={handleScoreTitle}
          fullWidth
          sx={styles.textField}
        />
      ))}
      <TextField
        size="small"
        name="max_length"
        label="Character limit"
        value={limitValue}
        onChange={handleLimit}
        error={!!limitError}
        helperText={limitError}
        sx={styles.limitField}
        slotProps={{ htmlInput: { inputMode: 'numeric', 'data-testid': 'survey-form-character-limit' } }}
      />
    </Box>
  );
});

OpenQuestionFields.displayName = 'OpenQuestionFields';

/** @type {MuiSx} */
const openQuestionFieldsStyles = () => ({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
    paddingLeft: '0.5rem',
  },
  label: ({ palette }) => ({
    fontWeight: 500,
    color: palette.text.metrics,
  }),
  textField: {
    '& .MuiInputBase-input': { fontSize: '0.8125rem' },
    '& .MuiInputLabel-root': { fontSize: '0.8125rem' },
  },
  limitField: {
    width: '10rem',
    '& .MuiInputBase-input': { fontSize: '0.8125rem' },
    '& .MuiInputLabel-root': { fontSize: '0.8125rem' },
    '& .MuiFormHelperText-root': { fontSize: '0.625rem', margin: '0.125rem 0 0' },
  },
});

export default OpenQuestionFields;
