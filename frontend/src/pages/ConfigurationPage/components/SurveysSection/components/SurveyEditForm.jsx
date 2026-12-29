import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import AddIcon from '@mui/icons-material/Add';
import { Box, Button, Switch, TextField, Tooltip, Typography } from '@mui/material';

import { RESTORE_DISABLED_TOOLTIP } from '@/pages/ConfigurationPage/components/SurveysSection/constants/surveys.constants';
import {
  buildNpsTemplateQuestions,
  getCharacterLimitError,
  isDefaultState,
  isDefaultSurvey,
  isNpsLayoutOn,
  restoreDefaultSurvey,
} from '@/pages/ConfigurationPage/components/SurveysSection/helpers/npsSurvey.helpers';
import {
  extractSurveySettings,
  getFirstQuestionIndex,
  stableStringify,
} from '@/pages/ConfigurationPage/components/SurveysSection/helpers/surveySettings.helpers';

import PlacementField from './PlacementField';
import QuestionEditor from './QuestionEditor';
import RestoreDefaultDialog from './RestoreDefaultDialog';

const EMPTY_QUESTION = {
  title: '',
  question_type: 'open',
  options: null,
  position: 0,
};

/**
 * Self-contained survey edit form.
 * Manages its own local state and calls onSave(data) on submit.
 */
const SurveyEditForm = memo(props => {
  const { survey, isNew, saving, onSave } = props;

  const styles = surveyEditFormStyles();

  // Placement and the default-survey marker are survey-level fields in the form (see surveySettings.helpers)
  const [local, setLocal] = useState(() => extractSurveySettings(structuredClone(survey)));
  const [restoreOpen, setRestoreOpen] = useState(false);
  const serverRef = useRef(null);

  // Sync when survey prop changes (e.g. after successful save)
  useEffect(() => {
    const normalized = extractSurveySettings(structuredClone(survey));

    serverRef.current = normalized;
    setLocal(structuredClone(normalized));
  }, [survey]);

  const isDirty = useMemo(
    () => stableStringify(local) !== stableStringify(serverRef.current ?? extractSurveySettings(survey)),
    [local, survey],
  );

  const questionList = useMemo(() => local.questions || [], [local.questions]);
  const npsLayoutOn = useMemo(() => isNpsLayoutOn(questionList), [questionList]);
  const firstQuestionIndex = useMemo(() => getFirstQuestionIndex(questionList), [questionList]);
  const showRestore = !isNew && isDefaultSurvey(local);
  const restoreDisabled = useMemo(() => isDefaultState(local), [local]);
  const showTemplateButton = isNew && questionList.length === 0;

  const hasInvalidQuestions = useMemo(() => {
    const questions = local.questions || [];
    if (questions.length === 0) return false;

    // The NPS layout needs its question first
    const hasMisplacedNps = questions.some(
      (q, index) =>
        q.question_type === 'slider' && q.options?.layout === 'nps' && index !== firstQuestionIndex,
    );
    if (hasMisplacedNps) return true;

    if (
      npsLayoutOn &&
      questions.some(
        q => (q.question_type || 'open') === 'open' && getCharacterLimitError(q.options?.max_length),
      )
    ) {
      return true;
    }

    const positions = questions.map(q => q.position ?? 0);
    const hasDuplicatePositions = new Set(positions).size !== positions.length;
    if (hasDuplicatePositions) return true;
    if (positions.some(p => p < 0)) return true;

    return questions.some(q => {
      if (!q.title?.trim()) return true;

      const type = q.question_type || 'open';

      if (type === 'radio' || type === 'checkbox') {
        const choices = q.options?.choices ?? [];

        if (choices.length === 0) return true;
        if (choices.some(c => !c?.trim())) return true;
      }

      if (type === 'slider') {
        if (!q.options?.min_label?.trim()) return true;
        if (!q.options?.max_label?.trim()) return true;
        const { min, max } = q.options ?? {};
        if (min != null && max != null && min >= max) return true;
      }

      return false;
    });
  }, [local.questions, firstQuestionIndex, npsLayoutOn]);

  const handleField = useCallback((field, value) => {
    setLocal(prev => ({ ...prev, [field]: value }));
  }, []);

  const handlePlacementChange = useCallback(value => handleField('placement', value), [handleField]);

  const handleQuestionChange = useCallback((index, updatedQuestion) => {
    setLocal(prev => {
      const questions = [...(prev.questions || [])];
      questions[index] = updatedQuestion;
      return { ...prev, questions };
    });
  }, []);

  const handleQuestionDelete = useCallback(index => {
    setLocal(prev => ({
      ...prev,
      questions: (prev.questions || []).filter((_, i) => i !== index),
    }));
  }, []);

  const handleAddQuestion = useCallback(() => {
    setLocal(prev => {
      const questions = prev.questions || [];
      const maxPosition = questions.reduce((max, q) => Math.max(max, q.position ?? 0), -1);
      return {
        ...prev,
        questions: [...questions, { ...EMPTY_QUESTION, position: maxPosition + 1 }],
      };
    });
  }, []);

  const handleDiscard = useCallback(() => {
    setLocal(structuredClone(serverRef.current));
  }, []);

  // Fills the four default questions; nothing is saved until Create. The marker stays off, so the survey
  // made from the template gets no "Restore default" button.
  const handleUseTemplate = useCallback(() => {
    setLocal(prev => ({ ...prev, dismissible: true, questions: buildNpsTemplateQuestions() }));
  }, []);

  const handleRestoreOpen = useCallback(() => setRestoreOpen(true), []);
  const handleRestoreClose = useCallback(() => setRestoreOpen(false), []);

  const handleRestoreConfirm = useCallback(() => {
    setLocal(prev => restoreDefaultSurvey(prev));
    setRestoreOpen(false);
  }, []);

  const handleSaveClick = useCallback(() => {
    onSave(local);
  }, [local, onSave]);

  return (
    <Box sx={styles.root}>
      <Box sx={styles.scrollArea}>
        <Box sx={styles.fields}>
          <Typography
            variant="body2"
            sx={styles.sectionTitle}
          >
            General
          </Typography>
          <Box sx={styles.detailsCard}>
            <TextField
              size="small"
              label="Survey Name"
              value={local.name || ''}
              onChange={e => handleField('name', e.target.value)}
              fullWidth
              required
              sx={styles.textField}
            />

            <TextField
              size="small"
              label="Description (internal)"
              value={local.description || ''}
              onChange={e => handleField('description', e.target.value)}
              fullWidth
              multiline
              minRows={2}
              maxRows={4}
              sx={styles.textField}
            />

            <Box sx={styles.toggleRow}>
              <Box sx={styles.toggleItem}>
                <Switch
                  size="small"
                  checked={local.enabled ?? false}
                  onChange={e => handleField('enabled', e.target.checked)}
                />
                <Typography
                  variant="body2"
                  sx={styles.toggleLabel}
                >
                  Enabled
                </Typography>
              </Box>
              <Box sx={styles.toggleItem}>
                <Switch
                  size="small"
                  checked={local.dismissible ?? false}
                  onChange={e => handleField('dismissible', e.target.checked)}
                />
                <Typography
                  variant="body2"
                  sx={styles.toggleLabel}
                >
                  Dismissible
                </Typography>
              </Box>
            </Box>

            <PlacementField
              placement={local.placement}
              dismissible={local.dismissible ?? false}
              onChange={handlePlacementChange}
            />
          </Box>

          <Box sx={styles.questionsHeader}>
            <Typography
              variant="body2"
              sx={styles.sectionTitle}
            >
              Questions
            </Typography>
            {showTemplateButton && (
              <Button
                size="small"
                variant="outlined"
                onClick={handleUseTemplate}
                sx={styles.actionBtn}
                data-testid="survey-form-nps-template-button"
              >
                Use NPS template
              </Button>
            )}
          </Box>

          {(local.questions || []).map((question, index) => (
            <QuestionEditor
              key={question.id ?? `new-${index}`}
              question={question}
              index={index}
              allQuestions={local.questions || []}
              isFirst={index === firstQuestionIndex}
              npsLayoutOn={npsLayoutOn}
              onChange={handleQuestionChange}
              onDelete={handleQuestionDelete}
            />
          ))}

          <Button
            size="small"
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={handleAddQuestion}
            sx={styles.addQuestionBtn}
          >
            Add Question
          </Button>
        </Box>
      </Box>

      <Box sx={styles.actionBar}>
        <Button
          size="small"
          variant="outlined"
          onClick={handleDiscard}
          disabled={!isDirty || saving}
          sx={styles.actionBtn}
        >
          Discard
        </Button>
        <Button
          size="small"
          variant="contained"
          onClick={handleSaveClick}
          disabled={!isDirty || saving || !local.name?.trim() || hasInvalidQuestions}
          sx={styles.actionBtn}
        >
          {saving ? 'Saving...' : isNew ? 'Create' : 'Save'}
        </Button>
        {showRestore && (
          <Tooltip title={restoreDisabled ? RESTORE_DISABLED_TOOLTIP : ''}>
            <Box
              component="span"
              sx={styles.restoreWrapper}
            >
              <Button
                size="small"
                variant="outlined"
                onClick={handleRestoreOpen}
                disabled={restoreDisabled || saving}
                sx={styles.actionBtn}
                data-testid="survey-form-restore-default-button"
              >
                Restore default
              </Button>
            </Box>
          </Tooltip>
        )}
      </Box>

      <RestoreDefaultDialog
        open={restoreOpen}
        onClose={handleRestoreClose}
        onConfirm={handleRestoreConfirm}
      />
    </Box>
  );
});

SurveyEditForm.displayName = 'SurveyEditForm';

/** @type {MuiSx} */
const surveyEditFormStyles = () => ({
  root: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  scrollArea: {
    flex: 1,
    overflowY: 'auto',
    padding: '1.5rem',
  },
  fields: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    maxWidth: 700,
  },
  detailsCard: ({ palette }) => ({
    border: `0.0625rem solid ${palette.border.table}`,
    borderRadius: '0.5rem',
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    backgroundColor: palette.background.tabPanel,
  }),
  textField: {
    '& .MuiInputBase-input': { fontSize: '0.8125rem' },
    '& .MuiInputLabel-root': { fontSize: '0.8125rem' },
  },
  toggleRow: {
    display: 'flex',
    gap: '1.5rem',
    alignItems: 'center',
  },
  toggleItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  toggleLabel: ({ palette }) => ({
    fontSize: '0.8125rem',
    color: palette.text.secondary,
  }),
  questionsHeader: {
    marginTop: '0.5rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.75rem',
  },
  restoreWrapper: {
    marginLeft: 'auto',
  },
  sectionTitle: ({ palette }) => ({
    fontWeight: 600,
    fontSize: '0.875rem',
    color: palette.text.secondary,
  }),
  addQuestionBtn: {
    alignSelf: 'flex-start',
    fontSize: '0.8125rem',
    textTransform: 'none',
  },
  actionBar: ({ palette }) => ({
    borderTop: `0.0625rem solid ${palette.border.table}`,
    padding: '0.75rem 1.5rem',
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
  }),
  actionBtn: {
    textTransform: 'none',
    fontSize: '0.8125rem',
  },
});

export default SurveyEditForm;
