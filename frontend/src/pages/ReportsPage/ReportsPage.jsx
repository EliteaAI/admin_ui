import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Typography,
} from '@mui/material';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

import { useLazySurveyAnswersQuery, useSurveyListQuery } from '@/api/surveys.api';
import { DrawerPage } from '@/components/DrawerPage';
import { DrawerPageHeader } from '@/components/DrawerPageHeader';
import { usePageTitle } from '@/hooks/usePageTitle.hooks';

import { exportSurveyXlsx } from './helpers/exportSurveyXlsx.helpers';
import { fetchAllAnswerRows } from './helpers/fetchAllAnswerRows.helpers';

const DATE_PRESETS = [
  {
    label: 'Today',
    getRange: () => {
      const from = new Date();
      from.setHours(0, 0, 0, 0);
      const to = new Date();
      to.setHours(23, 59, 59, 999);
      return { from, to };
    },
  },
  {
    label: 'Yesterday',
    getRange: () => {
      const from = new Date();
      from.setDate(from.getDate() - 1);
      from.setHours(0, 0, 0, 0);
      const to = new Date();
      to.setDate(to.getDate() - 1);
      to.setHours(23, 59, 59, 999);
      return { from, to };
    },
  },
  {
    label: '7d',
    getRange: () => {
      const to = new Date();
      to.setHours(23, 59, 59, 999);
      const from = new Date();
      from.setDate(from.getDate() - 7);
      from.setHours(0, 0, 0, 0);
      return { from, to };
    },
  },
  {
    label: '30d',
    getRange: () => {
      const to = new Date();
      to.setHours(23, 59, 59, 999);
      const from = new Date();
      from.setDate(from.getDate() - 30);
      from.setHours(0, 0, 0, 0);
      return { from, to };
    },
  },
];

const ReportsPage = memo(() => {
  const styles = reportsPageStyles();

  usePageTitle('Survey Reports');

  const { data: surveys = [], isLoading: surveysLoading } = useSurveyListQuery();
  const [triggerAnswers] = useLazySurveyAnswersQuery();

  const [selectedSurveyId, setSelectedSurveyId] = useState('');
  const [dateFrom, setDateFrom] = useState(null);
  const [dateTo, setDateTo] = useState(null);
  const [activePreset, setActivePreset] = useState(null);
  const [error, setError] = useState('');
  const [errorSeverity, setErrorSeverity] = useState('info');
  const [tableData, setTableData] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const requestIdRef = useRef(0);
  const abortRef = useRef(null);

  const selectedSurvey = surveys.find(s => s.id === selectedSurveyId) ?? null;

  const canGenerate = !!selectedSurveyId && !!dateFrom && !!dateTo;

  // Leaving the page stops a running load: the sequential loader would keep requesting pages in the background
  useEffect(
    () => () => {
      requestIdRef.current += 1;
      abortRef.current?.abort();
    },
    [],
  );

  // A change of any filter drops the running load and the shown result: neither belongs to the new filters
  const resetReport = useCallback(() => {
    requestIdRef.current += 1;
    abortRef.current?.abort();
    setIsGenerating(false);
    setError('');
    setTableData(null);
  }, []);

  const handlePresetClick = useCallback(
    presetLabel => {
      const preset = DATE_PRESETS.find(p => p.label === presetLabel);
      if (!preset) return;
      const { from, to } = preset.getRange();
      resetReport();
      setDateFrom(from);
      setDateTo(to);
      setActivePreset(presetLabel);
    },
    [resetReport],
  );

  const handleDateFromChange = useCallback(
    value => {
      resetReport();
      setDateFrom(value);
      setActivePreset(null);
    },
    [resetReport],
  );

  const handleDateToChange = useCallback(
    value => {
      resetReport();
      setDateTo(value);
      setActivePreset(null);
    },
    [resetReport],
  );

  const handleSurveyChange = useCallback(
    event => {
      resetReport();
      setSelectedSurveyId(event.target.value);
    },
    [resetReport],
  );

  const handleGenerate = useCallback(async () => {
    if (!selectedSurveyId) return;

    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setError('');
    setTableData(null);
    setIsGenerating(true);

    try {
      const baseParams = { surveyId: selectedSurveyId };
      if (dateFrom) baseParams.dateFrom = dateFrom.toISOString();
      if (dateTo) baseParams.dateTo = dateTo.toISOString();

      const rows = await fetchAllAnswerRows({
        signal: controller.signal,
        fetchPage: ({ cursor, direction, offset, limit }) => {
          const request = triggerAnswers({ ...baseParams, limit, offset, cursor, direction });
          const abortRequest = () => request.abort();

          controller.signal.addEventListener('abort', abortRequest, { once: true });

          return request.unwrap().finally(() => controller.signal.removeEventListener('abort', abortRequest));
        },
      });

      if (requestId !== requestIdRef.current) return;

      if (rows.length === 0) {
        setErrorSeverity('info');
        setError(`No responses for "${selectedSurvey?.name ?? 'survey'}" in the selected period.`);
        return;
      }

      setTableData(rows);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      setErrorSeverity('error');
      setError(err?.data?.message ?? err?.data?.error ?? err?.message ?? 'Failed to generate report');
    } finally {
      if (requestId === requestIdRef.current) setIsGenerating(false);
    }
  }, [selectedSurveyId, dateFrom, dateTo, triggerAnswers, selectedSurvey]);

  const handleDownload = useCallback(async () => {
    if (!tableData || !selectedSurvey) return;
    await exportSurveyXlsx({
      surveyName: selectedSurvey.name ?? 'survey',
      questions: selectedSurvey.questions ?? [],
      rows: tableData,
    });
  }, [tableData, selectedSurvey]);

  // Build table columns from survey questions
  const columns = useMemo(() => {
    if (!selectedSurvey?.questions?.length) return [];
    return selectedSurvey.questions.slice().sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  }, [selectedSurvey]);

  const groupedRows = useMemo(() => {
    if (!tableData) return [];

    const map = new Map();

    for (const row of tableData) {
      const key = row.user_id ?? row.session_id ?? `anon-${Math.random()}`;
      if (!map.has(key)) {
        map.set(key, {
          userId: row.user_id,
          email: row.user_email ?? '',
          answers: {},
        });
      }
      const entry = map.get(key);
      const value = row.answer?.value ?? row.answer ?? '';
      entry.answers[row.question_id] = Array.isArray(value) ? value.join(', ') : String(value);
    }
    return Array.from(map.values());
  }, [tableData]);

  const generateButton = (
    <Button
      variant="contained"
      size="small"
      startIcon={
        isGenerating ? (
          <CircularProgress
            size={14}
            color="inherit"
          />
        ) : (
          <SearchOutlined />
        )
      }
      onClick={handleGenerate}
      disabled={!canGenerate || isGenerating}
      sx={styles.generateButton}
    >
      Generate
    </Button>
  );

  return (
    <DrawerPage>
      <DrawerPageHeader
        title="Survey Reports"
        showBorder
        extraContent={generateButton}
      />

      <Box sx={styles.content}>
        <Typography
          variant="body2"
          sx={styles.sectionTitle}
        >
          Filters
        </Typography>
        <Box sx={styles.filtersCard}>
          <FormControl
            size="small"
            fullWidth
          >
            <InputLabel sx={styles.inputLabel}>Survey</InputLabel>
            <Select
              value={selectedSurveyId}
              label="Survey"
              onChange={handleSurveyChange}
              disabled={surveysLoading}
              sx={styles.selectInput}
            >
              {surveys.map(s => (
                <MenuItem
                  key={s.id}
                  value={s.id}
                >
                  {s.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box sx={styles.dateRow}>
            <Box sx={styles.presetsRow}>
              {DATE_PRESETS.map(preset => (
                <Chip
                  key={preset.label}
                  label={preset.label}
                  size="small"
                  variant={activePreset === preset.label ? 'filled' : 'outlined'}
                  color={activePreset === preset.label ? 'primary' : 'default'}
                  onClick={() => handlePresetClick(preset.label)}
                  sx={styles.presetChip}
                />
              ))}
            </Box>

            <DateTimePicker
              label="From"
              value={dateFrom}
              onChange={handleDateFromChange}
              slotProps={{
                textField: { size: 'small', sx: styles.dateField },
                actionBar: { actions: ['clear', 'accept'] },
              }}
              maxDateTime={dateTo || undefined}
              ampm={false}
            />
            <DateTimePicker
              label="To"
              value={dateTo}
              onChange={handleDateToChange}
              slotProps={{
                textField: { size: 'small', sx: styles.dateField },
                actionBar: { actions: ['clear', 'accept'] },
              }}
              minDateTime={dateFrom || undefined}
              ampm={false}
            />
          </Box>
        </Box>

        {error && (
          <Alert
            severity={errorSeverity}
            onClose={() => setError('')}
            sx={styles.gapBelow}
          >
            {error}
          </Alert>
        )}

        {!selectedSurveyId && !tableData && (
          <Typography
            variant="body2"
            color="text.secondary"
          >
            Select a survey and date range, then click Generate to view responses.
          </Typography>
        )}

        {tableData && groupedRows.length > 0 && (
          <Box sx={styles.tableSection}>
            <Box sx={styles.tableToolbar}>
              <Typography
                variant="body2"
                sx={styles.resultCount}
              >
                {groupedRows.length} response
                {groupedRows.length !== 1 ? 's' : ''}
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={<DownloadOutlinedIcon />}
                onClick={handleDownload}
                sx={styles.downloadBtn}
              >
                Download XLSX
              </Button>
            </Box>
            <Box sx={styles.tableWrapper}>
              <Box
                component="table"
                sx={styles.table}
              >
                <Box component="thead">
                  <Box component="tr">
                    <Box
                      component="th"
                      sx={styles.th}
                    >
                      User Email
                    </Box>
                    <Box
                      component="th"
                      sx={styles.th}
                    >
                      User ID
                    </Box>
                    {columns.map(q => (
                      <Box
                        component="th"
                        key={q.id}
                        sx={styles.th}
                      >
                        {q.title}
                      </Box>
                    ))}
                  </Box>
                </Box>
                <Box component="tbody">
                  {groupedRows.map((row, idx) => (
                    <Box
                      component="tr"
                      key={idx}
                    >
                      <Box
                        component="td"
                        sx={styles.td}
                      >
                        {row.email || '-'}
                      </Box>
                      <Box
                        component="td"
                        sx={styles.td}
                      >
                        {row.userId ?? '-'}
                      </Box>
                      {columns.map(q => (
                        <Box
                          component="td"
                          key={q.id}
                          sx={styles.td}
                        >
                          {row.answers[q.id] || '-'}
                        </Box>
                      ))}
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
          </Box>
        )}
      </Box>
    </DrawerPage>
  );
});

/** @type {MuiSx} */
const reportsPageStyles = () => ({
  generateButton: {
    fontSize: '0.75rem',
    textTransform: 'none',
    minWidth: 'auto',
    padding: '0.25rem 0.75rem',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1.5rem',
  },
  filtersCard: ({ palette }) => ({
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    padding: '1rem',
    border: `0.0625rem solid ${palette.border.table}`,
    borderRadius: '0.5rem',
    backgroundColor: palette.background.tabPanel,
  }),
  sectionTitle: ({ palette }) => ({
    fontWeight: 600,
    fontSize: '0.875rem',
    color: palette.text.secondary,
  }),
  dateRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.625rem',
    flexWrap: 'wrap',
  },
  selectInput: {
    fontSize: '0.8125rem',
  },
  inputLabel: {
    fontSize: '0.8125rem',
  },
  presetsRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.25rem',
  },
  presetChip: {
    fontSize: '0.6875rem',
    height: '1.5rem',
  },
  dateField: {
    width: '13rem',
    '& input': { fontSize: '0.8125rem' },
    '& label': { fontSize: '0.8125rem' },
  },
  tableSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0.75rem',
  },
  tableToolbar: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  resultCount: ({ palette }) => ({
    fontSize: '0.8125rem',
    color: palette.text.secondary,
  }),
  downloadBtn: {
    fontSize: '0.75rem',
    textTransform: 'none',
  },
  tableWrapper: {
    overflow: 'auto',
    maxHeight: 'calc(100vh - 16rem)',
  },
  table: ({ palette }) => ({
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.8125rem',
    '& th, & td': {
      border: `0.0625rem solid ${palette.border.table}`,
      padding: '0.5rem 0.75rem',
      textAlign: 'left',
      whiteSpace: 'nowrap',
    },
  }),
  th: ({ palette }) => ({
    fontWeight: 600,
    fontSize: '0.75rem',
    color: palette.text.secondary,
    backgroundColor: palette.background.tabPanel || palette.background.default,
    position: 'sticky',
    top: 0,
    zIndex: 1,
  }),
  td: {
    fontSize: '0.8125rem',
    maxWidth: '20rem',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  gapBelow: {
    marginBottom: '1rem',
  },
});

ReportsPage.displayName = 'ReportsPage';

export default ReportsPage;
